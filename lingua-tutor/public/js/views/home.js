import { h, tile, icon, plate, plural } from '../dom.js';
import { state, content, me, lang, lessons, save, setLang, weak, NAMES, PARTNER } from '../store.js';
import { AREA_NAMES, LEVELS, LEVEL_NAMES, dayKey, lastDays, lessonDone, nextTopic, streak } from '../stats.js';
import { dueCards } from '../srs.js';
import { chips, multiChips, INTERESTS, tl } from '../ui.js';

const hello = () => { const t = new Date().getHours(); const i = t < 13 ? 0 : t < 19 ? 1 : 2; return { es: ['Buenos días', 'Buenas tardes', 'Buenas noches'], it: ['Buongiorno', 'Buon pomeriggio', 'Buonasera'] }[lang()][i]; };

export const wall = (l, size) => h('div.wall', { class: size, role: 'img', 'aria-label': `${content[l].grammar.filter((g) => lessonDone(state[l].lessons[g.id])).length} of ${content[l].grammar.length} ${NAMES[l]} lessons finished` },
  content[l].grammar.map((g, i) => { const s = state[l].lessons[g.id]; return tile(l, i * 2 + Math.floor(i / 6), lessonDone(s) ? 'done' : s ? 'started' : 'empty', g.title); }));

// The hero shows the real wall lying down: finished lessons stand up as glazed tiles, the next one hovers over its gap.
let entered = false;
function floor(next) {
  const list = lessons().grammar; const m = me();
  const plane = h('div.plane', { class: entered ? '' : 'enter' }, list.map((g, i) => {
    const up = g === next; const s = m.lessons[g.id];
    const t = tile(lang(), i * 2 + Math.floor(i / 5), up || lessonDone(s) ? 'done' : s ? 'started' : 'empty');
    if (up) t.classList.add('is-next');
    t.style.setProperty('--i', (i % 5) + Math.floor(i / 5));
    return t;
  }));
  entered = true;
  return h('div.herotiles', { 'aria-hidden': 'true' }, plane);
}
// The floor leans a few degrees towards the pointer. CSS eases it, so it follows with some weight.
function lean(hero) {
  if (!matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return hero;
  const el = hero.querySelector('.herotiles');
  hero.addEventListener('pointermove', (e) => { const r = hero.getBoundingClientRect(); el.style.transform = `rotateX(${(0.5 - (e.clientY - r.top) / r.height) * 7}deg) rotateY(${((e.clientX - r.left) / r.width - 0.5) * 9}deg)`; });
  hero.addEventListener('pointerleave', () => { el.style.transform = ''; });
  return hero;
}

export function home() {
  const m = me(); const p = state.profile;
  const today = m.activity[dayKey()] || 0;
  const due = dueCards(m.cards).length;
  const next = nextTopic(lessons().grammar, m.lessons, m.level);
  const days = streak(m.activity);
  const need = weak().slice(0, 4);
  const plan = [
    due > 0 && ['#/vocabulary/review', `Review ${plural(due, 'word')}`, 'They are due today, hardest first.', 'cards'],
    next && [`#/grammar/${next.id}`, next.title, m.lessons[next.id] ? 'Finish this lesson with the quiz.' : next.summary, 'book'],
    ['#/talk', `Chat with ${PARTNER[lang()]}`, 'Five minutes of real conversation does more than an hour of rules.', 'talk'],
    [need.length ? '#/practice/round/focus' : '#/practice/round/mixed', need.length ? 'Work on your weak spots' : 'Do a mixed round', need.length ? need.map((a) => AREA_NAMES[a]).join(', ') : 'Ten questions picked for your level.', 'target'],
    !m.cards.length && ['#/vocabulary', 'Start your word collection', 'Pick a starter deck and review it with flashcards.', 'cards'],
  ].filter(Boolean);
  return h('div.page.home',
    lean(h('section.hero', { 'data-lang': lang() },
      h('div.herotext',
        h('h1', tl(`${hello()}${p.name ? `, ${p.name}` : ''}`)),
        h('p', today >= p.goal ? `Goal reached: ${today} of ${p.goal} today.` : today ? `${today} of ${p.goal} done today.` : `Today's goal: ${p.goal} answers, reviews or messages.`, days > 1 && ` ${days} days in a row.`),
        h('div.goal', { role: 'progressbar', 'aria-valuenow': String(Math.min(today, p.goal)), 'aria-valuemin': '0', 'aria-valuemax': String(p.goal), 'aria-label': 'Daily goal' }, h('i', { style: `width:${Math.min(100, (100 * today) / p.goal)}%` })),
        m.last && m.last.hash !== '#/' && h('a.btn.light', { href: m.last.hash }, `Continue: ${m.last.label}`)),
      floor(next))),
    h('section', h('h2', 'Do next'), h('ol.plan', { style: `--rest:${plan.length - 1}` }, plan.map(([href, t, d, ic]) => h('li', h('a', { href }, plate(ic), h('b', t), h('span', d), icon('next')))))),
    need.length > 0 && h('section', h('h2', 'Needs work'), h('p.muted', 'From your recent answers, your chats and what you told us is hard.'), h('div.chips', need.map((a) => h('a.chip', { href: `#/practice/round/area-${a}` }, AREA_NAMES[a])))),
    h('section', h('h2', 'Your two walls'), h('p.muted', 'Every lesson you finish glazes a tile.'),
      h('div.walls', ['es', 'it'].map((l) => {
        const s = state[l]; const done = content[l].grammar.filter((g) => lessonDone(s.lessons[g.id])).length;
        return h('a.wallcard', { href: l === 'es' ? '#/spanish' : '#/italian', 'data-lang': l }, h('header', h('h3', NAMES[l]), h('span', `${s.level} ${LEVEL_NAMES[s.level]}`)), wall(l),
          h('dl', [[`${done}/${content[l].grammar.length}`, 'lessons'], [s.cards.filter((c) => c.status === 'learned').length, 'words learned'], [s.cards.length, 'words saved'], [lastDays(s.activity, 7).reduce((n, d) => n + d.count, 0), 'this week']].map(([n, t]) => h('div', h('dd', String(n)), h('dt', t)))));
      }))));
}

export function onboarding(done) {
  const p = state.profile;
  const name = h('input', { type: 'text', id: 'name', maxlength: '40', autocomplete: 'given-name', value: p.name });
  const levels = (l) => h('fieldset', h('legend', `Your ${NAMES[l]} level`), chips(LEVELS.map((x) => [x, h('span', h('b', x), ` ${LEVEL_NAMES[x]}`)]), state[l].level, (x) => { state[l].level = x; }, `${NAMES[l]} level`));
  return h('div.onboard', h('div.onboardtiles', { 'aria-hidden': 'true' }, Array.from({ length: 36 }, (_, i) => { const t = tile(i % 2 ? 'it' : 'es', i, 'done'); t.style.setProperty('--i', Math.min(i, 14)); return t; })),
    h('form', { onsubmit: (e) => { e.preventDefault(); p.name = name.value.trim(); p.onboarded = true; save(); done(); } },
      h('h1', tl('¡Hola!', 'span', 'es'), ' ', tl('Ciao!', 'span', 'it')),
      h('p.lede', 'A few choices so your tutor can start at the right place. You can change all of them later.'),
      h('div.field', h('label', { for: 'name' }, 'What should your tutor call you?'), name),
      h('fieldset', h('legend', 'Start with'), chips([['es', 'Spanish'], ['it', 'Italian']], p.lang, (l) => setLang(l), 'Start with')),
      levels('es'), levels('it'),
      h('fieldset', h('legend', 'What do you enjoy talking about?'), multiChips(INTERESTS.map((i) => [i, i]), p.interests, (v) => { p.interests = v; }, 'Interests')),
      h('fieldset', h('legend', 'Daily goal'), chips([[10, '10, light'], [20, '20, steady'], [40, '40, serious']], p.goal, (g) => { p.goal = g; }, 'Daily goal')),
      h('button.btn.primary', { type: 'submit' }, 'Start learning')));
}
