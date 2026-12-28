import { h, plural, plate } from '../dom.js';
import { me, lang, lessons, setLang, NAMES, PARTNER } from '../store.js';
import { LEVELS, LEVEL_NAMES, lessonDone, dayKey } from '../stats.js';
import { dueCards } from '../srs.js';
import { atOrBelow, levelPicker, saver, speaker, tl } from '../ui.js';
import { wall } from './home.js';
import { topicList } from './grammar.js';
import { show } from '../app.js';

export function area(name) {
  const l = name === 'spanish' ? 'es' : 'it';
  if (l !== lang()) setLang(l);
  const m = me(); const c = lessons();
  const pool = c.phrases.filter((p) => atOrBelow(p.level) && p.cat !== 'swearing');
  const day = [...dayKey()].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 9973, 7);
  const phrase = pool[day % pool.length];
  const done = c.grammar.filter((g) => lessonDone(m.lessons[g.id])).length;
  const links = [
    ['#/grammar', 'Grammar', `${done} of ${c.grammar.length} lessons finished`, 'book'],
    ['#/phrases', 'Phrases', `${pool.length} at your level or below`, 'phrases'],
    ['#/talk', 'Talk', `Chat with ${PARTNER[l]} on any topic`, 'talk'],
    ['#/vocabulary', 'Vocabulary', `${plural(m.cards.length, 'word')} saved, ${dueCards(m.cards).length} due`, 'cards'],
    ['#/practice', 'Practice', 'Translate, build sentences, handle real situations', 'target'],
    ['#/progress', 'Progress', 'Results over time and what to work on', 'progress'],
  ];
  return h('div.page', h('header.pagehead.arearow', h('div', h('h1', NAMES[l]), h('p.lede', `You are at ${m.level}, ${LEVEL_NAMES[m.level].toLowerCase()}. Lessons and exercises follow this level.`), levelPicker(() => show())), wall(l, 'small')),
    phrase && h('section.daily', h('h2', 'Phrase of the day'), h('p.big', tl(phrase.text), speaker(phrase.text), saver({ ...phrase, topic: 'phrases' })), h('p.say', phrase.say), h('p', phrase.en), h('p.muted', tl(phrase.ex.text), h('br'), phrase.ex.en)),
    h('nav.linklist', { 'aria-label': `${NAMES[l]} sections` }, links.map(([href, t, d, ic]) => h('a.withplate', { href }, plate(ic), h('b', t), h('span', d)))),
    h('section', h('h2', `Lessons for ${m.level}`), topicList(c.grammar.filter((g) => g.level === m.level)),
      LEVELS.indexOf(m.level) < 4 && h('p', h('a', { href: '#/grammar' }, 'See every level'))));
}
