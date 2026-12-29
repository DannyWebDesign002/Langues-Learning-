import { ICONS } from './icons.js';

// h('button.primary', { onclick }, 'Save') builds an element. Text is always inserted as text, never as HTML.
export function h(spec, props, ...kids) {
  if (props === null || typeof props !== 'object' || props instanceof Node || Array.isArray(props)) { kids.unshift(props); props = {}; }
  const [tag, ...classes] = spec.split('.');
  const el = document.createElement(tag || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = `${el.className} ${v}`.trim();
    else if (k in el && k !== 'list' && !k.includes('-') && typeof v !== 'string') el[k] = v;
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids);
  return el;
}
export function add(el, kids) {
  for (const k of [kids].flat(Infinity)) if (k !== null && k !== undefined && k !== false && k !== '') el.append(k);
  return el;
}
export const fill = (el, ...kids) => { el.replaceChildren(); return add(el, kids); };

// **bold** and *italic* only
export function rich(text) {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).filter(Boolean).map((p) =>
    p.startsWith('**') ? h('strong', p.slice(2, -2)) : p.startsWith('*') && p.length > 2 ? h('em', p.slice(1, -1)) : p);
}
export function svg(markup, cls) {
  const s = h('span', { class: cls, 'aria-hidden': 'true' });
  s.innerHTML = markup; // only ever called with our own drawings
  return s;
}

// One tile of the wall. Finished lessons are glazed; the rest are pencilled outlines.
const PAL = { es: ['#1F46C4', '#FFFFFF', '#E8A317', '#8FB0F2'], it: ['#0E7353', '#F7FBF8', '#D2492A', '#8CC9AE'] };
export function tile(lang, seed = 0, state = 'done', label) {
  const [a, b, c, d] = PAL[lang];
  const v = seed % 3;
  const [bg, fg, mid] = v === 0 ? [a, b, c] : v === 1 ? [b, a, c] : [d, b, a];
  const corner = (col) => [[0, 0], [100, 0], [0, 100], [100, 100]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="24" fill="${col}"/>`).join('');
  const petals = (r, o, attr) => [[50, 50 - o], [50, 50 + o], [50 - o, 50], [50 + o, 50]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" ${attr}/>`).join('');
  let art;
  if (state !== 'done') {
    const line = `fill="none" stroke="${a}" stroke-opacity="${state === 'started' ? 0.75 : 0.22}" stroke-width="${state === 'started' ? 3 : 2}"`;
    art = `<rect x="1" y="1" width="98" height="98" fill="${state === 'started' ? '#fff' : 'transparent'}" stroke="${a}" stroke-opacity=".22" stroke-width="2"/>` + (lang === 'es'
      ? `<rect x="26" y="26" width="48" height="48" ${line}/><rect x="26" y="26" width="48" height="48" transform="rotate(45 50 50)" ${line}/>`
      : petals(17, 17, line));
  } else if (lang === 'es') {
    art = `<rect width="100" height="100" fill="${bg}"/>${corner(mid)}${corner('none').replaceAll('r="24" fill="none"', `r="32" fill="none" stroke="${fg}" stroke-width="3"`)}
      <g fill="${fg}"><rect x="26" y="26" width="48" height="48"/><rect x="26" y="26" width="48" height="48" transform="rotate(45 50 50)"/></g><circle cx="50" cy="50" r="17" fill="${bg}"/><circle cx="50" cy="50" r="8" fill="${mid}"/>`;
  } else {
    art = `<rect width="100" height="100" fill="${bg}"/>${corner(mid)}<path d="M50 4 96 50 50 96 4 50Z" fill="none" stroke="${fg}" stroke-width="3"/>${petals(17, 17, `fill="${fg}"`)}<rect x="40" y="40" width="20" height="20" transform="rotate(45 50 50)" fill="${mid}"/>`;
  }
  const el = svg(`<svg viewBox="0 0 100 100">${art}</svg>`, `tile is-${state}`);
  if (label) el.title = label;
  return el;
}

export const icon = (name) => svg(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`, `icon i-${name}`);
// An icon on a small tile: an eight-pointed star in Spanish, a quatrefoil in Italian (shape set in CSS).
export const plate = (name) => h('span.plate', { 'aria-hidden': 'true' }, icon(name));
export const searchBox = (props) => h('div.search', icon('search'), h('input', { type: 'search', ...props }));

export function toast(message) {
  let box = document.querySelector('.toasts');
  if (!box) document.body.append(box = h('div.toasts', { role: 'status', 'aria-live': 'polite' }));
  const t = h('div.toast', message);
  box.append(t);
  const leave = () => { t.classList.add('leaving'); setTimeout(() => t.remove(), 160); };
  let timer = setTimeout(leave, 4000);
  t.onpointerenter = () => clearTimeout(timer); // keep it while it is being read
  t.onpointerleave = () => { timer = setTimeout(leave, 1500); };
}
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
