import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkAnswer, checkExercise, diffWords, buildTiles, normalise } from '../public/js/check.js';
import { newCard, review, dueCards, markLearned, markPractice, LEARNED_AFTER } from '../public/js/srs.js';
import * as S from '../public/js/stats.js';

const DAY = 86_400_000;
test('answers ignore case, punctuation and curly quotes', () => {
  assert.equal(checkAnswer('como estas', ['¿Cómo estás?']).result, 'accent');
  assert.equal(checkAnswer('cómo estás', ['¿Cómo estás?']).result, 'correct');
  assert.equal(checkAnswer('L’amico  è qui', ["L'amico è qui."]).result, 'correct');
  assert.equal(checkAnswer("l' amico", ["l'amico"]).result, 'correct');
});
test('English contractions match their long forms', () => {
  assert.equal(checkAnswer("I'm tired and I don't know", ['I am tired and I do not know.'], { english: true }).result, 'correct');
  assert.equal(checkAnswer("It's late", ['It is late'], { english: true }).result, 'correct');
});
test('accents are forgiven in translations but not in gap-fills', () => {
  assert.equal(checkExercise({ type: 'translate_to', answers: ['El café'] }, 'el cafe').ok, true);
  assert.equal(checkExercise({ type: 'fill', answers: ['habló'] }, 'hablo').ok, false);
  assert.equal(checkExercise({ type: 'fill', answers: ['è'] }, 'e').ok, false);
});
test('wrong answers point at the nearest accepted one', () => {
  const r = checkAnswer('Yo vivo en Madrit', ['Resido en Madrid', 'Yo vivo en Madrid']);
  assert.equal(r.result, 'wrong'); assert.equal(r.best, 'Yo vivo en Madrid'); assert.equal(r.close, true);
});
test('sentence building accepts alternative orders and its tiles rebuild the answer', () => {
  const x = { type: 'build', answer: 'Mañana voy al cine.', alts: ['Voy al cine mañana.'], distractors: ['a'] };
  assert.equal(checkExercise(x, 'voy al cine mañana').ok, true);
  assert.equal(checkExercise(x, 'voy cine al mañana').ok, false);
  assert.deepEqual(buildTiles(x).sort(), ['a', 'al', 'cine', 'mañana', 'voy']);
});
test('diff marks removed and added words', () => {
  assert.deepEqual(diffWords('yo es alto', 'yo soy alto').map((d) => d.kind), ['same', 'gone', 'new', 'same']);
  assert.equal(normalise('¡Hola!'), 'hola');
});

test('spaced repetition: good answers stretch the gap, struggles shrink it', () => {
  const now = 1e12; let c = newCard({ text: 'pan', en: 'bread' }, now);
  assert.equal(dueCards([c], now).length, 1);
  const gaps = []; let t = now;
  for (let i = 0; i < 5; i++) { c = review(c, 'good', t); gaps.push(c.gap); t = c.due; }
  assert.deepEqual(gaps, [...gaps].sort((a, b) => a - b)); assert.ok(gaps[4] >= LEARNED_AFTER); assert.equal(c.status, 'learned');
  const failed = review(c, 'again', t);
  assert.equal(failed.status, 'learning'); assert.ok(failed.due - t < DAY); assert.ok(failed.ease < c.ease);
});
test('words that were missed are shown first', () => {
  const now = 1e12; const a = { ...newCard({ text: 'a' }, now), lapses: 0 }; const b = { ...newCard({ text: 'b' }, now), lapses: 3 };
  assert.deepEqual(dueCards([a, b], now).map((c) => c.text), ['b', 'a']);
});
test('marking a word by hand', () => {
  const c = newCard({ text: 'x' }, 0);
  assert.equal(markLearned(c, 0).status, 'learned'); assert.equal(dueCards([markLearned(c, 0)], DAY).length, 0);
  assert.equal(dueCards([markPractice(markLearned(c, 0), DAY)], DAY).length, 1);
});

const pool = S.LEVELS.flatMap((level) => ['past', 'nouns'].flatMap((area) => Array.from({ length: 10 }, (_, i) => ({ ref: `${level}${area}${i}`, level, area, skill: 'fill' }))));
test('rounds never go above the learner level and have no repeats', () => {
  const r = S.pickRound(pool, { level: 'A2', n: 15 });
  assert.equal(r.length, 15); assert.equal(new Set(r.map((x) => x.ref)).size, 15);
  assert.ok(r.every((x) => ['A1', 'A2'].includes(x.level)));
});
test('rounds lean towards weak areas', () => {
  let past = 0; for (let i = 0; i < 300; i++) past += S.pickRound(pool, { level: 'A1', focus: ['past'], n: 1 })[0].area === 'past';
  assert.ok(past > 180, `picked ${past} of 300`);
});
test('weak areas come from results and chat slips', () => {
  const e = (area, ok, src = 'practice') => ({ t: Date.now(), area, ok, src });
  assert.deepEqual(S.weakAreas([e('past', false), e('past', false), e('past', true), e('nouns', true), e('nouns', true), e('nouns', true)]), ['past']);
  assert.deepEqual(S.weakAreas([1, 2, 3].map(() => e('pronouns', false, 'chat-slip'))), ['pronouns']);
});
test('streak survives until the end of the next day', () => {
  const now = new Date(2026, 2, 30, 9).getTime(); const k = (n) => S.dayKey(new Date(2026, 2, 30 - n, 9).getTime());
  assert.equal(S.streak({ [k(1)]: 3, [k(2)]: 1 }, now), 2); assert.equal(S.streak({ [k(0)]: 1, [k(1)]: 3 }, now), 2); assert.equal(S.streak({ [k(2)]: 1 }, now), 0);
});
test('a corrected mistake leaves the mistakes list', () => {
  assert.deepEqual(S.openMistakes([{ ref: 'a', ok: false }, { ref: 'b', ok: false }, { ref: 'a', ok: true }]), ['b']);
});
test('next topic starts at the chosen level', () => {
  const g = [{ id: '1', level: 'A1' }, { id: '2', level: 'B1' }, { id: '3', level: 'B1' }];
  assert.equal(S.nextTopic(g, { 2: { quizBest: 80 } }, 'B1').id, '3'); assert.equal(S.nextTopic(g, { 2: { quizBest: 80 }, 3: { quizBest: 60 } }, 'B1').id, '1');
});
