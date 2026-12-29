import { h, fill, rich, tile } from '../dom.js';
import { me, lang, lessons, save, remember, NAMES } from '../store.js';
import { LEVELS, LEVEL_NAMES, lessonDone, nextTopic } from '../stats.js';
import { page, speaker, tl } from '../ui.js';
import { runRound } from '../exercise.js';

const status = (s) => (lessonDone(s) ? `Finished, best quiz ${s.quizBest}%` : s?.quizBest !== undefined ? `Best quiz ${s.quizBest}%, 60% to finish` : s?.practised ? 'Practised, quiz to go' : s ? 'Started' : 'Not started');
export const topicList = (list) => h('ol.topics', list.map((g) => {
  const s = me().lessons[g.id];
  return h('li', h('a', { href: `#/grammar/${g.id}` }, tile(lang(), lessons().grammar.indexOf(g) * 2 + Math.floor(lessons().grammar.indexOf(g) / 6), lessonDone(s) ? 'done' : s ? 'started' : 'empty'), h('span', h('b', g.title), h('span', g.summary)), h('span.status', status(s))));
}));

export function grammar() {
  const c = lessons().grammar; const m = me();
  const next = nextTopic(c, m.lessons, m.level);
  const order = [...LEVELS.slice(LEVELS.indexOf(m.level)), ...LEVELS.slice(0, LEVELS.indexOf(m.level)).reverse()];
  return page('Grammar', `Short ${NAMES[lang()]} lessons: a rule in plain English, examples, common mistakes, practice, then a quiz.`,
    next && h('a.btn.primary', { href: `#/grammar/${next.id}` }, `${m.lessons[next.id] ? 'Continue' : 'Start'}: ${next.title}`),
    order.map((l) => { const list = c.filter((g) => g.level === l); return list.length > 0 && h('section', h('h2', `${l} ${LEVEL_NAMES[l]}`, l === m.level && h('span.tag', 'your level')), topicList(list)); }));
}

export function topic(id) {
  const list = lessons().grammar;
  const g = list.find((x) => x.id === id);
  if (!g) return page('Lesson not found', 'It may belong to the other language.', h('a.btn', { href: '#/grammar' }, 'All lessons'));
  const m = me();
  if (!m.lessons[id]) m.lessons[id] = { started: Date.now() };
  remember(g.title);
  const L = m.lessons[id];
  const area = h('div.lesson');
  const steps = h('div.steps', { role: 'tablist', 'aria-label': 'Lesson steps' });
  const items = (k) => g[k].map((x, i) => ({ ...x, area: g.area, ref: `${g.id}#${k[0]}${i}` }));
  const following = () => nextTopic(list, m.lessons, m.level);

  const views = {
    learn: () => fill(area,
      g.sections.map((s) => h('section', h('h2', s.heading), s.body.split('\n').filter(Boolean).map((p) => h('p', rich(p))), s.table && h('div.tablewrap', { tabindex: '0' }, h('table', h('thead', h('tr', s.table.head.map((c) => h('th', { scope: 'col' }, c)))), h('tbody', s.table.rows.map((r) => h('tr', r.map((c, i) => (i ? h('td.tl', rich(c)) : h('th', { scope: 'row' }, rich(c))))))))))),
      h('section', h('h2', 'Examples'), h('ul.pairs', g.examples.map((e) => h('li', speaker(e.text), h('div', tl(e.text, 'p'), h('p.muted', e.en)))))),
      h('section', h('h2', 'Common mistakes'), h('ul.mistakes', g.mistakes.map((x) => h('li', h('p.tl', h('del', x.wrong), ' ', h('ins', x.right)), h('p', rich(x.why)))))),
      h('button.btn.primary', { type: 'button', onclick: () => go('practise') }, 'Practise this')),
    practise: () => { fill(area); runRound(area, items('exercises'), { src: 'grammar', onFinish: () => { L.practised = true; save(); return h('button.btn.primary', { type: 'button', onclick: () => go('quiz') }, 'Take the quiz'); } }); },
    quiz: () => { fill(area); runRound(area, items('quiz'), { src: 'quiz', onFinish: (pct) => {
      const was = lessonDone(L);
      L.quizBest = Math.max(L.quizBest || 0, pct);
      if (lessonDone(L) && !was) L.done = Date.now();
      save();
      const n = following();
      return h('div.finish', lessonDone(L) && tile(lang(), list.indexOf(g) * 2 + Math.floor(list.indexOf(g) / 6), 'done'), h('p', lessonDone(L) ? (was ? 'This lesson is already on your wall.' : 'Lesson finished. A new tile is on your wall.') : 'Reach 60% to finish the lesson. Look over the rule and try again.'), lessonDone(L) && n && h('a.btn.primary', { href: `#/grammar/${n.id}` }, `Next: ${n.title}`));
    } }); },
  };
  function go(k) {
    fill(steps, [['learn', 'Learn'], ['practise', 'Practise'], ['quiz', 'Quiz']].map(([key, name]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(key === k), onclick: () => go(key) }, name)));
    views[k]();
    if (k !== 'learn' || steps.isConnected) window.scrollTo(0, 0);
  }
  go('learn');
  return h('div.page', h('p.crumb', h('a', { href: '#/grammar' }, 'Grammar'), ` / ${g.level}`), h('header.pagehead', h('h1', g.title), h('p.lede', g.summary)), steps, area);
}
