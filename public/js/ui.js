// Shared pieces used by several views.
import { h, icon, toast } from './dom.js';
import { ai, lang, me, save, addCard, hasCard, NAMES } from './store.js';
import { speakTurn } from './speech.js';
import { LEVELS, LEVEL_NAMES } from './stats.js';

// Text in the language being learned: always the reading serif, always tagged for screen readers.
export const tl = (text, tag = 'span', l = lang()) => h(`${tag}.tl`, { lang: l }, text);
export const speaker = (text, l = lang()) =>
  h('button.iconbtn', { type: 'button', 'aria-label': `Listen to "${text}". Press again for slow`, title: 'Listen. Press again for slow', onclick: (e) => {
    e.stopPropagation();
    document.querySelectorAll('.iconbtn.slow').forEach((b) => b.classList.remove('slow'));
    e.currentTarget.classList.toggle('slow', speakTurn(text, l));
  } }, icon('speak'));

export function saver(card) {
  const b = h('button.iconbtn.save', { type: 'button' }, icon('save'));
  const paint = () => { const on = !!hasCard(card.text); b.replaceChildren(icon(on ? 'saved' : 'save')); b.classList.toggle('on', on); b.title = on ? 'In your vocabulary' : 'Save to vocabulary'; b.setAttribute('aria-label', `${b.title}: ${card.text}`); };
  b.onclick = () => { toast(addCard(card) ? `Saved "${card.text}"` : 'Already in your vocabulary'); paint(); };
  paint();
  return b;
}
export function chips(options, value, onpick, label) {
  const box = h('div.chips', { role: 'group', 'aria-label': label });
  const paint = (v) => box.replaceChildren(...options.map(([k, name, ic]) => h('button.chip', { type: 'button', 'aria-pressed': String(k === v), onclick: () => { paint(k); onpick(k); } }, ic && icon(ic), name)));
  paint(value);
  return box;
}
export function multiChips(options, values, onchange, label) {
  const set = new Set(values);
  return h('div.chips', { role: 'group', 'aria-label': label }, options.map(([k, name]) => {
    const b = h('button.chip', { type: 'button', 'aria-pressed': String(set.has(k)) }, name);
    b.onclick = () => { set.has(k) ? set.delete(k) : set.add(k); b.setAttribute('aria-pressed', String(set.has(k))); onchange([...set]); };
    return b;
  }));
}
export const levelPicker = (onpick) => chips(LEVELS.map((l) => [l, h('span', h('b', l), ` ${LEVEL_NAMES[l]}`)]), me().level, (l) => { me().level = l; save(); onpick?.(l); }, `Your ${NAMES[lang()]} level`);
export const atOrBelow = (level) => LEVELS.indexOf(level) <= LEVELS.indexOf(me().level);
export const page = (title, intro, ...kids) => h('div.page', h('header.pagehead', h('h1', title), intro && h('p.lede', intro)), ...kids);
export const failure = (e, retry) => h('div.notice.bad', { role: 'alert' }, h('p', e.message), retry && h('button.btn', { type: 'button', onclick: retry }, 'Try again'));
export const aiNeeded = (what) => h('div.notice', h('p', `${what} needs an AI key. It takes about two minutes to set up.`), ai.local && h('p.small', 'Already set it up on another device? Each browser keeps its own, so paste the key here too.'), h('a.btn', { href: '#/settings' }, 'See the steps'));
export const FRIEND = 'Casual conversation with a friend';
export const TOPIC_ICONS = { [FRIEND]: 'casual', 'General conversation': 'talk', Travel: 'travel', 'Food and cooking': 'food', 'Daily life': 'house', Hobbies: 'game', Work: 'work', Relationships: 'heart', Music: 'music', 'Films and TV': 'film', Sport: 'sport', Family: 'people', Health: 'health', 'News and ideas': 'news' };
export const INTERESTS = [FRIEND, 'Travel', 'Food and cooking', 'Daily life', 'Hobbies', 'Work', 'Relationships', 'Music', 'Films and TV', 'Sport', 'Family', 'Health', 'News and ideas'];
