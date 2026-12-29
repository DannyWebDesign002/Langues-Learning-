// Turns the answer log into progress figures and suggestions. Pure functions.
export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
export const LEVEL_NAMES = { A1: 'Beginner', A2: 'Elementary', B1: 'Intermediate', B2: 'Upper intermediate', C1: 'Advanced' };
export const AREA_NAMES = {
  nouns: 'Nouns and articles', pronouns: 'Pronouns', present: 'Present tense', past: 'Past tenses', future: 'Future tense', irregular: 'Irregular verbs',
  adjectives: 'Adjectives', adverbs: 'Adverbs and comparisons', prepositions: 'Prepositions', questions: 'Questions', negatives: 'Negatives',
  connectors: 'Connecting words', conditional: 'Conditional', subjunctive: 'Subjunctive', vocabulary: 'Vocabulary',
};
export const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const shiftDay = (t, n) => { const d = new Date(t); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d.getTime(); };

// Accuracy per area over the latest 20 answers, so old mistakes fade out.
export function areaStats(log) {
  const by = {};
  for (let i = log.length - 1; i >= 0; i--) {
    const e = log[i];
    if (!e.area || e.src === 'chat-slip') continue;
    const a = (by[e.area] ||= { area: e.area, n: 0, ok: 0 });
    if (a.n < 20) { a.n++; if (e.ok) a.ok++; }
  }
  return Object.values(by).map((a) => ({ ...a, pct: Math.round((100 * a.ok) / a.n) })).sort((a, b) => a.pct - b.pct || b.n - a.n);
}
// Mistakes made while chatting, last 14 days: [{ area, n }]
export function chatSlips(log, now = Date.now()) {
  const by = {};
  for (const e of log) if (e.src === 'chat-slip' && now - e.t < 14 * 86_400_000) by[e.area] = (by[e.area] || 0) + 1;
  return Object.entries(by).map(([area, n]) => ({ area, n })).sort((a, b) => b.n - a.n);
}
export const weakAreas = (log) => [...new Set([
  ...areaStats(log).filter((a) => a.n >= 3 && a.pct < 75).map((a) => a.area),
  ...chatSlips(log).filter((c) => c.n >= 3).map((c) => c.area),
])];

export function streak(activity, now = Date.now()) {
  let n = 0;
  let t = activity[dayKey(now)] ? now : shiftDay(now, -1); // today still counts as open
  while (activity[dayKey(t)]) { n++; t = shiftDay(t, -1); }
  return n;
}
export const lastDays = (activity, n, now = Date.now()) =>
  Array.from({ length: n }, (_, i) => { const t = shiftDay(now, i - n + 1); return { key: dayKey(t), t, count: activity[dayKey(t)] || 0 }; });

export const lessonDone = (l) => !!l && l.quizBest >= 60;

// First unfinished topic at the learner's level, then higher levels, then anything skipped below.
export function nextTopic(grammar, lessons, level) {
  const at = LEVELS.indexOf(level);
  const open = grammar.filter((g) => !lessonDone(lessons[g.id]));
  return open.find((g) => LEVELS.indexOf(g.level) >= at) || open[0] || null;
}

// refs whose most recent answer was wrong
export function openMistakes(log) {
  const last = new Map();
  for (const e of log) if (e.ref) last.set(e.ref, e.ok);
  return [...last].filter(([, ok]) => !ok).map(([ref]) => ref);
}

// Every exercise in one list: the practice bank plus grammar drills, each with a stable ref.
export function exercisePool(content) {
  const skillOf = (x) => (x.type === 'choice' ? 'grammar' : x.type);
  return [
    ...content.practice.map((x) => ({ ...x, ref: x.id })),
    ...content.grammar.flatMap((g) => ['exercises', 'quiz'].flatMap((k) => g[k].map((x, i) => ({ ...x, ref: `${g.id}#${k[0]}${i}`, level: g.level, area: g.area, skill: skillOf(x) })))),
  ];
}

// Picks a round: mostly your level, some revision from below, tilted to weak areas and past mistakes.
export function pickRound(pool, { level, log = [], focus = [], skill = null, n = 10, random = Math.random }) {
  const at = LEVELS.indexOf(level);
  const last = new Map(); for (const e of log) if (e.ref) last.set(e.ref, e);
  const weak = new Set([...focus, ...weakAreas(log)]);
  const weigh = (x) => {
    const gap = at - LEVELS.indexOf(x.level);
    if (gap < 0) return 0;
    let w = gap === 0 ? 6 : gap === 1 ? 1.5 : 0.4;
    if (weak.has(x.area)) w *= 2.5;
    const seen = last.get(x.ref);
    if (seen) w *= seen.ok ? 0.15 : 2;
    return w;
  };
  const items = pool.filter((x) => !skill || x.skill === skill).map((x) => ({ x, w: weigh(x) })).filter((i) => i.w > 0);
  const out = [];
  while (out.length < n && items.length) {
    let r = random() * items.reduce((s, i) => s + i.w, 0);
    let k = items.findIndex((i) => (r -= i.w) <= 0);
    if (k < 0) k = items.length - 1;
    out.push(items.splice(k, 1)[0].x);
  }
  return out;
}
