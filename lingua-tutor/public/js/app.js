// Router and page frame. To add a section: write js/views/<name>.js and add one line to ROUTES and NAV.
import { h, fill, icon, tile, toast } from './dom.js';
import * as store from './store.js';
import { home, onboarding } from './views/home.js';
import { area } from './views/area.js';
import { grammar, topic } from './views/grammar.js';
import { phrases } from './views/phrases.js';
import { talk, chat } from './views/talk.js';
import { vocab, flashcards, wordQuiz } from './views/vocab.js';
import { practice, round, scenario } from './views/practice.js';
import { progress } from './views/progress.js';
import { settings } from './views/settings.js';

const ROUTES = [
  [/^\/$/, home, 'Home'],
  [/^\/(spanish|italian)$/, area, 'Learning area'],
  [/^\/grammar$/, grammar, 'Grammar'],
  [/^\/grammar\/([\w-]+)$/, topic, 'Grammar'],
  [/^\/phrases$/, phrases, 'Phrases'],
  [/^\/talk$/, talk, 'Talk'],
  [/^\/talk\/([a-f0-9]+)$/, chat, 'Talk'],
  [/^\/vocabulary$/, vocab, 'Vocabulary'],
  [/^\/vocabulary\/review$/, flashcards, 'Flashcards'],
  [/^\/vocabulary\/quiz$/, wordQuiz, 'Vocabulary quiz'],
  [/^\/practice$/, practice, 'Practice'],
  [/^\/practice\/round\/([\w-]+)$/, round, 'Practice'],
  [/^\/practice\/scenario\/([\w-]+)$/, scenario, 'Real-life practice'],
  [/^\/progress$/, progress, 'Progress'],
  [/^\/settings$/, settings, 'Settings'],
];
// [path, name, icon]. Icons are in icons.js; 'es' and 'it' show that language's tile instead.
const NAV = [['/', 'Home', 'home'], ['/spanish', 'Spanish', 'es'], ['/italian', 'Italian', 'it'], ['/grammar', 'Grammar', 'book'], ['/phrases', 'Phrases', 'phrases'], ['/talk', 'Talk', 'talk'], ['/vocabulary', 'Vocabulary', 'cards'], ['/practice', 'Practice', 'target'], ['/progress', 'Progress', 'progress'], ['/settings', 'Settings', 'settings']];
const TABS = [['/', 'Home', 'home'], ['/grammar', 'Grammar', 'book'], ['/talk', 'Talk', 'talk'], ['/vocabulary', 'Words', 'cards'], ['/practice', 'Practice', 'target']];

const app = document.getElementById('app');
const main = h('main', { id: 'main', tabindex: '-1' });
const side = h('nav.side', { 'aria-label': 'Main' });
const tabs = h('nav.tabs', { 'aria-label': 'Quick' });
const top = h('header.top');
let cleanup = null;

function switcher() {
  return h('div.switch', { role: 'group', 'aria-label': 'Language you are practising' }, ['es', 'it'].map((l) => h('button', {
    type: 'button', 'aria-pressed': String(l === store.lang()), 'data-lang': l,
    onclick: () => {
      if (l === store.lang()) return;
      store.setLang(l);
      const p = location.hash.slice(1);
      // Lessons, chats and scenarios belong to one language, so step back to their list.
      const parent = p.match(/^\/(grammar|talk)\/./) ? p.split('/').slice(0, 2).join('/') : p.startsWith('/practice/') ? '/practice' : /^\/(spanish|italian)$/.test(p) ? (l === 'es' ? '/spanish' : '/italian') : null;
      if (parent) location.hash = parent; else show();
    },
  }, tile(l, 0, 'done'), store.NAMES[l])));
}
const isCurrent = (path, now) => (path === '/' ? now === '/' : now === path || now.startsWith(`${path}/`));

function frame(now) {
  const links = (list, make) => list.map(([p, name, ic]) => h('a', { href: `#${p}`, 'aria-current': isCurrent(p, now) ? 'page' : null }, make(name, ic)));
  fill(top, h('button.iconbtn.burger', { type: 'button', 'aria-label': 'Menu', 'aria-expanded': 'false', onclick: () => menu() }, icon('menu')), switcher());
  fill(side, h('a.brand', { href: '#/' }, 'Lingua Tutor'), switcher(), h('div.links', links(NAV, (n, ic) => [ic === 'es' || ic === 'it' ? tile(ic, 0, 'done') : icon(ic), h('span', n)])));
  fill(tabs, links(TABS, (n, ic) => [icon(ic), h('span', n)]));
}
function menu(open = !document.body.classList.contains('menu')) {
  document.body.classList.toggle('menu', open);
  top.querySelector('.burger')?.setAttribute('aria-expanded', String(open));
}

export function show() {
  cleanup?.(); cleanup = null;
  window.speechSynthesis?.cancel();
  menu(false);
  document.body.dataset.lang = store.lang();
  if (!store.state.profile.onboarded) { app.classList.add('bare'); fill(app, onboarding(() => { build(); location.hash = '/'; show(); })); document.title = 'Welcome | Lingua Tutor'; return; }
  const now = location.hash.slice(1) || '/';
  for (const [re, view, title] of ROUTES) {
    const m = now.match(re);
    if (!m) continue;
    const el = view(...m.slice(1));
    cleanup = el.cleanup || null;
    frame(location.hash.slice(1) || '/');
    fill(main, el);
    document.title = `${title} | ${store.NAMES[store.lang()]} | Lingua Tutor`;
    window.scrollTo(0, 0);
    return;
  }
  location.hash = '/';
}
function build() { app.classList.remove('bare'); fill(app, side, h('div.body', top, h('p.offline-bar', { role: 'status' }, store.ai.local ? 'Not saved yet: this browser is not storing data. Its storage may be full or blocked.' : 'Not saved yet: the tutor is not running. Your changes will be saved once it is back.'), main), tabs, h('div.scrim', { onclick: () => menu(false) })); }

addEventListener('hashchange', show);
addEventListener('state-replaced', show);
addEventListener('keydown', (e) => { if (e.key === 'Escape') menu(false); });
addEventListener('unhandledrejection', (e) => { console.error(e.reason); toast(e.reason?.message || 'Something went wrong.'); });
document.querySelector('.skip').addEventListener('click', (e) => { e.preventDefault(); main.focus(); });

store.load().then(() => { build(); show(); }).catch((e) => fill(app, h('p.loading', e.message)));
