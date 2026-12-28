// Marks answers without the AI. Pure functions, shared by the page and the tests.
const CONTRACTIONS = [
  [/\bwon't\b/g, 'will not'], [/\bcan't\b|\bcannot\b/g, 'can not'], [/n't\b/g, ' not'], [/\bi'm\b/g, 'i am'],
  [/'re\b/g, ' are'], [/'ll\b/g, ' will'], [/'ve\b/g, ' have'], [/\blet's\b/g, 'let us'],
  [/\b(it|that|what|where|who|how|he|she|there|here)'s\b/g, '$1 is'],
];

export function normalise(s, { english = false } = {}) {
  let t = s.normalize('NFC').toLowerCase().replace(/[’‘`´]/g, "'");
  if (english) for (const [re, to] of CONTRACTIONS) t = t.replace(re, to);
  return t.replace(/[¿?¡!.,;:"“”«»()…\-–—/]/g, ' ').replace(/'\s*/g, "' ").replace(/\s+/g, ' ').trim();
}
export const unaccent = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/' /g, ' ').replace(/'$/, '');

export function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    row = next;
  }
  return row[b.length];
}

// result: "correct" | "accent" (right except for accents) | "wrong"; best: the closest accepted answer.
export function checkAnswer(given, answers, opts = {}) {
  const g = normalise(given, opts);
  const list = answers.map((a) => ({ a, n: normalise(a, opts) }));
  const exact = list.find((x) => x.n === g);
  if (exact) return { result: 'correct', best: exact.a };
  const folded = list.find((x) => unaccent(x.n) === unaccent(g));
  if (folded) return { result: 'accent', best: folded.a };
  let best = list[0]; let d = Infinity;
  for (const x of list) { const k = distance(g, x.n); if (k < d) { d = k; best = x; } }
  return { result: 'wrong', best: best.a, close: d <= Math.max(1, Math.floor(best.n.length / 10)) };
}

export function checkExercise(x, given) {
  if (x.type === 'choice') return { ok: given === x.answer, best: x.answer };
  if (x.type === 'build') {
    const r = checkAnswer(given, [x.answer, ...(x.alts || [])]);
    return { ok: r.result === 'correct', best: r.best };
  }
  const r = checkAnswer(given, x.answers, { english: x.type === 'translate_from' });
  // In a gap-fill the accent can be the whole point (hablo / habló, e / è).
  const ok = r.result === 'correct' || (r.result === 'accent' && x.type !== 'fill');
  return { ok, best: r.best, accent: r.result === 'accent', close: r.close };
}

// Word-by-word comparison for showing a correction: [{ word, kind: same|gone|new }]
export function diffWords(from, to) {
  const a = from.trim().split(/\s+/); const b = to.trim().split(/\s+/);
  const key = (w) => normalise(w) || w;
  const t = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) t[i][j] = key(a[i]) === key(b[j]) ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const out = []; let i = 0; let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && key(a[i]) === key(b[j])) { out.push({ word: b[j], kind: 'same' }); i++; j++; }
    else if (i < a.length && (j >= b.length || t[i + 1][j] >= t[i][j + 1])) out.push({ word: a[i++], kind: 'gone' });
    else out.push({ word: b[j++], kind: 'new' });
  }
  return out;
}

export function buildTiles(x, random = Math.random) {
  const clean = (w) => w.replace(/^[¿¡"«(]+|[?!.,;:"»)]+$/g, '');
  const first = x.answer.trim().split(/\s+/).map(clean).filter(Boolean);
  // Lower-case the first word so the capital does not give the order away (keep acronyms and names short of guessing).
  first[0] = first[0].charAt(0).toLowerCase() + first[0].slice(1);
  return shuffle([...first, ...(x.distractors || [])], random);
}
export function shuffle(list, random = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
