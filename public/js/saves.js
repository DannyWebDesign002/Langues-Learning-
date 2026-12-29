// Save points: copies of your progress kept in this browser, next to the automatic saving.
import { dayKey } from './stats.js';

const PRE = 'lingua-tutor:save:';
const MAX = 5;
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
export function listSaves() {
  return Object.keys(localStorage).filter((k) => k.startsWith(PRE)).map((k) => { const s = read(k); return s && { ...s, id: k.slice(PRE.length) }; }).filter(Boolean).sort((a, b) => b.t - a.t);
}
export const removeSave = (id) => localStorage.removeItem(PRE + id);
const slim = ({ profile, es, it }) => ({ profile, es, it });

// Throws a readable error when there is no room or the browser blocks storage.
export function addSave(name, state, { auto = false } = {}) {
  if (!auto && listSaves().filter((s) => !s.auto).length >= MAX) throw new Error(`You can keep ${MAX} save points. Delete one first.`);
  const id = auto ? 'auto' : Date.now().toString(36);
  try { localStorage.setItem(PRE + id, JSON.stringify({ name, t: Date.now(), auto, data: slim(state) })); }
  catch { throw new Error('This browser has no room for another save point. Save to a file instead.'); }
  return id;
}
// Once a day, before anything changes, keep how things stood.
export function dailySave(state) {
  const old = listSaves().find((s) => s.auto);
  if (old && dayKey(old.t) === dayKey()) return;
  if (!state.es.log.length && !state.it.log.length && !state.es.cards.length && !state.it.cards.length) return;
  try { addSave('Automatic, start of the day', state, { auto: true }); } catch { /* normal saving still works */ }
}
export const looksRight = (v) => !!v?.profile && ['es', 'it'].every((l) => Array.isArray(v[l]?.cards) && Array.isArray(v[l]?.log));
