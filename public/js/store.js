// The learner's progress, kept in memory and saved to the server after every change.
import { api } from './api.js';
import { toast } from './dom.js';
import { dayKey, weakAreas } from './stats.js';
import { dailySave } from './saves.js';
import { newCard } from './srs.js';

export let state;
export const content = {};
export let ai = { configured: false };
export const NAMES = { es: 'Spanish', it: 'Italian' };
export const PARTNER = { es: 'Inés', it: 'Giulia' };
const LOG_MAX = 3000;

export async function load() {
  [state, ai, content.es, content.it] = await Promise.all([api('GET', '/api/state'), api('GET', '/api/ai'), api('GET', '/api/content/es'), api('GET', '/api/content/it')]);
  dailySave(state);
}
export const lang = () => state.profile.lang;
export const me = () => state[lang()];
export const lessons = () => content[lang()];
export const weak = () => [...new Set([...me().difficulties, ...weakAreas(me().log)])];

let timer; let saving = null; let dirty = false; let at = 0;
export const savedAt = () => at;
export function save() {
  dirty = true;
  clearTimeout(timer);
  timer = setTimeout(flush, 250);
}
export async function flush() {
  clearTimeout(timer);
  if (saving) { await saving; }
  if (!dirty) return;
  dirty = false;
  saving = api('PUT', '/api/state', state).then(({ rev }) => { state.rev = rev; at = Date.now(); setOffline(false); dispatchEvent(new Event('progress-saved')); }).catch(async (e) => {
    if (e.status === 409) {
      state = await api('GET', '/api/state');
      toast('Your progress changed in another tab, so this page was refreshed.');
      dispatchEvent(new Event('state-replaced'));
    } else { dirty = true; setOffline(true); timer = setTimeout(flush, 4000); }
  }).finally(() => { saving = null; });
  await saving;
}
function setOffline(on) { document.body.classList.toggle('offline', on); }
addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
addEventListener('beforeunload', (e) => { if (dirty || saving) { flush(); e.preventDefault(); } });

// Record one answer, review or message. `src: 'chat-slip'` entries inform weak areas but are not activity.
export function record(entry) {
  const m = me();
  m.log.push({ t: Date.now(), ...entry });
  if (m.log.length > LOG_MAX) m.log.splice(0, m.log.length - LOG_MAX);
  if (entry.src !== 'chat-slip') m.activity[dayKey()] = (m.activity[dayKey()] || 0) + 1;
  save();
}
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
export const hasCard = (text) => me().cards.find((c) => same(c.text, text));
export function addCard({ text, en, say = '', topic = 'my words', ex, note }) {
  if (hasCard(text)) return false;
  me().cards.push(newCard({ text, en, say, topic, ...(ex && { ex }), ...(note && { note }) }));
  save();
  return true;
}
// Today's set, test and chat: { day, done: { daily: 80, test: 70, chat: true } }
export const todayDone = () => (me().daily?.day === dayKey() ? me().daily.done : {});
export function markToday(key, value) { me().daily = { day: dayKey(), done: { ...todayDone(), [key]: value } }; save(); }
export function remember(label) { me().last = { hash: location.hash, label, t: Date.now() }; save(); }
export function setLang(l) { state.profile.lang = l; document.body.dataset.lang = l; save(); }
