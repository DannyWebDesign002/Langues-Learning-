import { h, fill, plural, searchBox } from '../dom.js';
import { lessons, lang, NAMES } from '../store.js';
import { page, chips, tl, speaker, saver, atOrBelow } from '../ui.js';
import { unaccent } from '../check.js';

const CATS = [['all', 'All', 'all'], ['greetings', 'Greetings', 'hello'], ['casual', 'Casual', 'casual'], ['connectors', 'Why, because, so', 'link'], ['questions', 'Questions', 'question'], ['restaurant', 'Restaurant', 'food'], ['travel', 'Travel', 'travel'], ['shopping', 'Shopping', 'bag'], ['work', 'Work', 'work'], ['social', 'Social', 'people'], ['slang', 'Slang', 'slang'], ['swearing', 'Swearing', 'swear']];
const USES = { reason: 'Giving a reason', cause: 'Saying what caused it', consequence: 'Saying what happened as a result', purpose: 'Saying what it is for', contrast: 'Adding a "but"', sequence: 'Putting things in order' };
const STRENGTH = { mild: 'Mild: annoyed, but still welcome at dinner', strong: 'Strong: close friends only', 'very strong': 'Very strong: know it, rarely say it' };
let filter = { cat: 'all', mine: true };

export function phrases() {
  const out = h('div'); let q = '';
  const item = (p) => h('li.phrase',
    h('div.phead', tl(p.text, 'h3'), speaker(p.text), saver({ text: p.text, en: p.en, say: p.say, topic: p.cat === 'connectors' ? 'connecting words' : p.cat, ex: p.ex })),
    h('p.say', p.say), h('p.en', p.en),
    h('p.tags', p.strength ? h(`span.tag.s-${p.strength.replace(' ', '-')}`, p.strength) : h(`span.tag.${p.register}`, p.register), h('span.tag', p.level), p.region && h('span.tag', p.region)),
    p.reply && h('div.reply', h('span', 'You might hear or say'), h('p', tl(p.reply.text), ' ', speaker(p.reply.text)), h('p.muted', p.reply.en)),
    h('div.ex', h('p', tl(p.ex.text), ' ', speaker(p.ex.text)), h('p.muted', p.ex.en)),
    p.softer && h('p.softer', h('b', 'Safer: '), tl(p.softer), ' ', speaker(p.softer)),
    p.note && h('p.small', p.note));
  const draw = () => {
    const needle = unaccent(q.toLowerCase());
    const base = lessons().phrases.filter((p) => (filter.cat === 'all' ? p.cat !== 'swearing' || needle : p.cat === filter.cat) && (!needle || unaccent(`${p.text} ${p.en}`.toLowerCase()).includes(needle)));
    const list = base.filter((p) => !filter.mine || needle || p.cat === 'swearing' || filter.cat === 'slang' || atOrBelow(p.level));
    const hidden = base.length - list.length;
    const groups = filter.cat === 'connectors' ? Object.entries(USES).map(([u, t]) => [t, list.filter((p) => p.use === u)]) : filter.cat === 'swearing' ? Object.entries(STRENGTH).map(([s, t]) => [t, list.filter((p) => p.strength === s)]) : [[null, list]];
    fill(out, filter.cat === 'swearing' && h('p.notice', 'You will hear these constantly, so it pays to understand them. Swearing in a second language usually lands harder than you expect: listen first, and use the safer version until you know the room.'), groups.filter(([, l]) => l.length).map(([t, l]) => h('section', t && h('h2', t), h('ul.phrases', l.map(item)))),
      !list.length && h('p.empty', needle ? `No phrase matches "${q}".` : 'No phrases here at your level yet.'),
      hidden > 0 && h('button.btn', { type: 'button', onclick: () => { filter.mine = false; box.checked = true; draw(); } }, `Show ${plural(hidden, 'phrase')} above your level`));
  };
  const box = h('input', { type: 'checkbox', checked: !filter.mine, onchange: (e) => { filter.mine = !e.target.checked; draw(); } });
  draw();
  return page('Phrases', `What people really say in ${NAMES[lang()]}, with how to pronounce it and when to use it.`,
    h('div.toolbar', searchBox({ placeholder: 'Search in either language', 'aria-label': 'Search phrases', oninput: (e) => { q = e.target.value.trim(); draw(); } }), h('label.check', box, 'Include harder levels')),
    chips(CATS, filter.cat, (k) => { filter.cat = k; draw(); }, 'Situation'), out);
}
