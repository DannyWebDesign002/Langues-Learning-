import { h, plural, plate } from '../dom.js';
import { me, lang, lessons, setLang, NAMES, PARTNER } from '../store.js';
import { LEVELS, LEVEL_NAMES, lessonDone } from '../stats.js';
import { dueCards } from '../srs.js';
import { atOrBelow, levelPicker, saver, speaker, tl } from '../ui.js';
import { wall } from './home.js';
import { topicList } from './grammar.js';
import { show } from '../app.js';
import { ofTheDay } from '../daily.js';

export function area(name) {
  const l = name === 'spanish' ? 'es' : 'it';
  if (l !== lang()) setLang(l);
  const m = me(); const c = lessons();
  const pool = c.phrases.filter((p) => atOrBelow(p.level) && p.cat !== 'swearing');
  const [phrase] = ofTheDay(pool.filter((p) => p.cat !== 'slang'), `${l}:phrase`);
  const [slang] = ofTheDay(c.phrases.filter((p) => p.cat === 'slang'), `${l}:slang`);
  const daily = (p, title) => p && h('section.daily', h('h2', title), h('p.big', tl(p.text), speaker(p.text), saver({ ...p, topic: p.cat === 'slang' ? 'slang' : 'phrases' })), h('p.say', p.say), h('p', p.en), h('p.muted', tl(p.ex.text), h('br'), p.ex.en), p.region && h('p.small', `${p.region[0].toUpperCase()}${p.region.slice(1)}. ${p.note}`));
  const done = c.grammar.filter((g) => lessonDone(m.lessons[g.id])).length;
  const links = [
    ['#/basics', 'Basics', 'Numbers, sums, signs, units, days and colours', 'numbers'],
    ['#/grammar', 'Grammar', `${done} of ${c.grammar.length} lessons finished`, 'book'],
    ['#/phrases', 'Phrases', `${pool.length} at your level or below`, 'phrases'],
    ['#/talk', 'Talk', `Chat with ${PARTNER[l]} on any topic`, 'talk'],
    ['#/vocabulary', 'Vocabulary', `${plural(m.cards.length, 'word')} saved, ${dueCards(m.cards).length} due`, 'cards'],
    ['#/practice', 'Practice', 'Translate, build sentences, handle real situations', 'target'],
    ['#/progress', 'Progress', 'Results over time and what to work on', 'progress'],
  ];
  return h('div.page', h('header.pagehead.arearow', h('div', h('h1', NAMES[l]), h('p.lede', `You are at ${m.level}, ${LEVEL_NAMES[m.level].toLowerCase()}. Lessons and exercises follow this level.`), levelPicker(() => show())), wall(l, 'small')),
    h('div.dailies', daily(phrase, 'Phrase of the day'), daily(slang, 'Slang of the day')),
    h('nav.linklist', { 'aria-label': `${NAMES[l]} sections` }, links.map(([href, t, d, ic]) => h('a.withplate', { href }, plate(ic), h('b', t), h('span', d)))),
    h('section', h('h2', `Lessons for ${m.level}`), topicList(c.grammar.filter((g) => g.level === m.level)),
      LEVELS.indexOf(m.level) < 4 && h('p', h('a', { href: '#/grammar' }, 'See every level'))));
}
