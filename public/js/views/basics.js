import { h, fill, icon, toast, plural } from '../dom.js';
import { lang, lessons, addCard, hasCard, remember, NAMES } from '../store.js';
import { page, chips, tl, speaker, saver } from '../ui.js';
import { toWords, sumInWords, makeSum, MAX_NUMBER } from '../numbers.js';

const PARTS = [['numbers', 'Numbers'], ['maths', 'Maths'], ['symbols', 'Symbols'], ['measures', 'Units'], ['days', 'Days and months'], ['colours', 'Colours'], ['alphabet', 'Alphabet']];
const HINT = {
  numbers: 'Tap the speaker once for normal speed and again for slow.', maths: 'How to read sums aloud.', symbols: 'What to say for each sign, in prices, emails and web addresses.',
  measures: 'Length, weight, volume, time and temperature.', days: 'Days, months and seasons.', colours: 'Most colours change to match the thing they describe.', alphabet: 'The name of each letter, for spelling things out.',
};
let part = 'numbers';

// Type any number and hear it.
function numberTool() {
  const out = h('div.said', { 'aria-live': 'polite' });
  const draw = () => {
    const v = box.value.trim(); if (!v) return fill(out);
    const w = toWords(v, lang());
    fill(out, w ? h('p.big', tl(w), ' ', speaker(w)) : h('p.muted', `Type digits, up to ${MAX_NUMBER.toLocaleString('en')}. For decimals use a comma: 3,5.`));
  };
  const box = h('input', { type: 'text', inputmode: 'decimal', id: 'anynumber', maxlength: '16', autocomplete: 'off', value: '2026', oninput: draw });
  draw();
  return h('div.tool', h('label', { for: 'anynumber' }, 'Hear any number'), box, out);
}
function sumTool() {
  const out = h('div.said', { 'aria-live': 'polite' });
  const next = () => { const s = makeSum(); const w = sumInWords(s, lang()); fill(out, h('p.sum', `${s.a} ${s.op} ${s.b} = ${s.answer}`), h('p.big', tl(w), ' ', speaker(w))); };
  next();
  return h('div.tool', h('b', 'Hear a sum'), out, h('button.btn', { type: 'button', onclick: next }, 'Another sum'));
}

export function basics() {
  remember('Basics');
  const out = h('div.basics');
  const draw = () => {
    const words = lessons().vocab.filter((v) => v.topic === part);
    const left = words.filter((v) => !hasCard(v.text)).length;
    fill(out, h('p.muted', HINT[part]), part === 'numbers' && numberTool(), part === 'maths' && sumTool(),
      h('ul.signs', { class: words[0]?.sym ? '' : 'plain' }, words.map((v) => h('li', v.sym && h('b.sym', { 'aria-hidden': 'true', class: v.sym.length > 4 ? 'long' : '' }, v.sym),
        h('div', h('p.name', tl(v.text)), h('p.say', v.say), h('p', v.en)), h('div.do', speaker(v.text), saver(v)),
        h('details', h('summary', 'Example'), h('p', tl(v.ex.text), ' ', speaker(v.ex.text)), h('p.muted', v.ex.en), v.note && h('p.small', v.note))))),
      left > 0 && h('button.btn', { type: 'button', onclick: () => { words.forEach(addCard); toast(`Added ${plural(left, 'word')} to your flashcards`); draw(); } }, `Add all ${left} to my flashcards`));
  };
  draw();
  return page('Basics', `Numbers, sums, signs and units: the everyday ${NAMES[lang()]} you need from day one.`,
    h('div.actions', h('a.btn.primary', { href: '#/practice/round/basics' }, icon('target'), 'Practise the basics')),
    chips(PARTS, part, (k) => { part = k; draw(); }, 'Basics section'), out);
}

// Ten questions: numbers by ear, sums, signs and units. New ones every time.
export function basicsRound(random = Math.random, n = 10) {
  const l = lang(); const all = lessons().vocab;
  const pick = (list) => list[Math.floor(random() * list.length)];
  const mix = (a) => a.map((v) => [random(), v]).sort((x, y) => x[0] - y[0]).map(([, v]) => v);
  const near = (v, make) => { const s = new Set([v]); while (s.size < 4) s.add(make()); return mix([...s]); };
  const num = () => { const v = Math.floor(random() * pick([20, 100, 100, 1000])); const w = toWords(v, l); const span = v < 20 ? 20 : v < 100 ? 100 : 1000; return { v, w, opts: near(v, () => Math.floor(random() * span)).map(String) }; };
  const kinds = [
    () => { const { v, w, opts } = num(); return { listen: w, prompt: 'Which number do you hear?', options: opts, answer: String(v), explain: `${w} is ${v}.` }; },
    () => { const { v, w, opts } = num(); return { prompt: `Which number is **${w}**?`, options: opts, answer: String(v), explain: `${w} is ${v}.` }; },
    () => { const s = makeSum(random); const say = (x) => toWords(x, l); const w = sumInWords(s, l); return { prompt: `**${w.slice(0, w.length - say(s.answer).length).trim()}** …`, options: near(s.answer, () => Math.max(0, s.answer + Math.floor(random() * 13) - 6)).map(say), answer: say(s.answer), explain: `${s.a} ${s.op} ${s.b} = ${s.answer}: ${w}.` }; },
    () => sign('symbols'), () => sign('maths'), () => sign('measures'),
    () => { const pool = all.filter((v) => ['days', 'colours'].includes(v.topic)); const v = pick(pool); return { prompt: `Which one means **${v.en}**?`, options: near(v.text, () => pick(pool.filter((x) => x.topic === v.topic && x.en !== v.en)).text), answer: v.text, explain: `${v.text} means "${v.en}". ${v.ex.text}` }; },
  ];
  const sign = (topic) => {
    const pool = all.filter((v) => v.topic === topic); const v = pick(pool);
    // Two entries can share a sign (+ is both "plus" and "to add"), so only offer names for other signs.
    return { prompt: `How do you say **${v.sym}** (${v.en})?`, options: near(v.text, () => pick(pool.filter((x) => x.sym !== v.sym && x.en !== v.en)).text), answer: v.text, explain: `${v.sym} is "${v.text}". ${v.ex.text}` };
  };
  return Array.from({ length: n }, (_, i) => ({ type: 'choice', area: 'vocabulary', ...kinds[i % kinds.length]() }));
}
