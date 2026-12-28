import { h, plural } from '../dom.js';
import { me, lang, lessons, NAMES } from '../store.js';
import { AREA_NAMES, LEVELS, areaStats, chatSlips, dayKey, lastDays, lessonDone, streak, weakAreas } from '../stats.js';
import { dueCards } from '../srs.js';
import { page, tl } from '../ui.js';

export function progress() {
  const m = me(); const c = lessons();
  if (!m.log.length && !m.cards.length) return page('Progress', `Your ${NAMES[lang()]} results will build up here.`, h('div.empty', h('p', 'Answer a few questions and this page will show what is going well and what needs work.'), h('a.btn.primary', { href: '#/practice/round/mixed' }, 'Start a round')));
  const days = lastDays(m.activity, 14).map((d) => { const e = m.log.filter((x) => x.src !== 'chat-slip' && dayKey(x.t) === d.key); return { ...d, ok: e.filter((x) => x.ok).length, n: e.length }; });
  const max = Math.max(10, ...days.map((d) => d.n)); const areas = areaStats(m.log); const weak = new Set(weakAreas(m.log)); const slips = chatSlips(m.log);
  const answered = m.log.filter((e) => e.src !== 'chat-slip'); const right = answered.filter((e) => e.ok).length;
  const wrong = m.log.filter((e) => !e.ok && e.q && e.best).slice(-12).reverse();
  const learned = m.cards.filter((x) => x.status === 'learned').length;
  return page('Progress', `${NAMES[lang()]} only. Your other language is tracked separately.`,
    h('dl.figures', [[c.grammar.filter((g) => lessonDone(m.lessons[g.id])).length, `of ${c.grammar.length} lessons finished`], [learned, `of ${m.cards.length} saved words learned`], [answered.length ? `${Math.round((100 * right) / answered.length)}%` : 'None', `right, of ${answered.length} answers and messages`], [streak(m.activity), 'day streak']].map(([n, t]) => h('div', h('dd', String(n)), h('dt', t)))),
    h('section', h('h2', 'Last 14 days'), h('p.legend', h('i.k1'), 'Right', h('i.k2'), 'To improve'),
      h('div.days', { role: 'img', 'aria-label': `Answers per day: ${days.filter((d) => d.n).map((d) => `${d.key}, ${d.ok} of ${d.n} right`).join('; ') || 'none'}` }, days.map((d) => h('div', { title: `${new Date(d.t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}: ${d.ok} of ${d.n} right` }, h('b', d.n ? String(d.n) : ''), h('span', { style: `height:${(100 * d.n) / max}%` }, h('i', { style: `height:${d.n ? 100 - (100 * d.ok) / d.n : 0}%` })), h('small', new Date(d.t).toLocaleDateString(undefined, { day: 'numeric' })))))),
    areas.length > 0 && h('section', h('h2', 'Grammar and vocabulary'), h('p.muted', 'Based on your latest 20 answers in each area. Select one to practise it.'), h('ul.bars', areas.map((a) => h('li', h('a', { href: `#/practice/round/area-${a.area}` }, h('span', AREA_NAMES[a.area], weak.has(a.area) && h('span.tag.warn', 'needs work')), h('span.bar', h('i', { style: `width:${a.pct}%` })), h('b', `${a.pct}%`), h('small', plural(a.n, 'answer'))))))),
    slips.length > 0 && h('section', h('h2', 'Slips in conversation, last 14 days'), h('div.chips', slips.map((s) => h('a.chip', { href: `#/practice/round/area-${s.area}` }, `${AREA_NAMES[s.area] || s.area} (${s.n})`)))),
    h('section', h('h2', 'Lessons by level'), h('ul.bars', LEVELS.map((l) => { const g = c.grammar.filter((x) => x.level === l); const n = g.filter((x) => lessonDone(m.lessons[x.id])).length; return h('li', h('a', { href: '#/grammar' }, h('span', l), h('span.bar', h('i', { style: `width:${g.length ? (100 * n) / g.length : 0}%` })), h('b', `${n}/${g.length}`))); }))),
    h('section', h('h2', 'Vocabulary'), h('p', `${learned} learned, ${m.cards.length - learned} in practice, ${dueCards(m.cards).length} due now.`), m.cards.some((x) => x.lapses) && h('p', 'Trickiest words: ', [...m.cards].filter((x) => x.lapses).sort((a, b) => b.lapses - a.lapses).slice(0, 6).map((x, i) => [i > 0 && ', ', tl(x.text)]))),
    wrong.length > 0 && h('section', h('h2', 'Recent mistakes'), h('ul.missed', wrong.map((e) => h('li', h('p.muted', e.q), e.given && h('p', 'You: ', h('del', e.given)), h('p', 'Better: ', h('b', e.best))))), h('a.btn', { href: '#/practice/round/mistakes' }, 'Practise my mistakes')));
}
