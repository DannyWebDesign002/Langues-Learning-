import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toWords, sumInWords, makeSum } from '../public/js/numbers.js';
import { ofTheDay, dailyRandom } from '../public/js/daily.js';
import { pickRound, exercisePool } from '../public/js/stats.js';
import { loadContent } from '../lib/content.mjs';

test('Spanish numbers', () => {
  const t = { 0: 'cero', 16: 'dieciséis', 21: 'veintiuno', 31: 'treinta y uno', 100: 'cien', 101: 'ciento uno', 555: 'quinientos cincuenta y cinco', 1000: 'mil', 2026: 'dos mil veintiséis', 21000: 'veintiún mil', 31000: 'treinta y un mil', 1000000: 'un millón', 2500000: 'dos millones quinientos mil', 21000001: 'veintiún millones uno', '-7': 'menos siete', '3,5': 'tres coma cinco', '3.05': 'tres coma cero cinco' };
  for (const [n, w] of Object.entries(t)) assert.equal(toWords(n, 'es'), w);
});
test('Italian numbers', () => {
  const t = { 0: 'zero', 17: 'diciassette', 21: 'ventuno', 23: 'ventitré', 28: 'ventotto', 38: 'trentotto', 100: 'cento', 103: 'centotré', 108: 'centotto', 113: 'centotredici', 180: 'centottanta', 1000: 'mille', 2026: 'duemilaventisei', 21000: 'ventunomila', 23000: 'ventitremila', 1000000: 'un milione', 2500000: 'due milioni cinquecentomila', '-7': 'meno sette', '3,5': 'tre virgola cinque' };
  for (const [n, w] of Object.entries(t)) assert.equal(toWords(n, 'it'), w);
  for (const bad of ['', 'abc', '1e5', '9999999999']) assert.equal(toWords(bad, 'it'), null);
});
test('number words agree with the lessons', () => {
  const c = loadContent();
  for (const l of ['es', 'it']) for (const v of c[l].vocab.filter((x) => x.topic === 'numbers' && /^[\d.]+$/.test(x.sym))) assert.equal(v.text, toWords(v.sym.replaceAll('.', ''), l), v.id);
});
test('sums are right and read correctly', () => {
  assert.equal(sumInWords({ a: 7, op: '+', b: 5, answer: 12 }, 'es'), 'siete más cinco son doce');
  assert.equal(sumInWords({ a: 10, op: '÷', b: 2, answer: 5 }, 'it'), 'dieci diviso due fa cinque');
  const f = { '+': (a, b) => a + b, '−': (a, b) => a - b, '×': (a, b) => a * b, '÷': (a, b) => a / b };
  for (let i = 0; i < 300; i++) { const s = makeSum(); assert.equal(f[s.op](s.a, s.b), s.answer); assert.ok(s.answer > 0); }
});
test('daily picks hold all day, change overnight and do not repeat early', () => {
  const list = Array.from({ length: 15 }, (_, i) => i); const t0 = new Date(2027, 0, 5, 0, 5).getTime(); const DAY = 86_400_000;
  assert.deepEqual(ofTheDay(list, 'x', 1, t0), ofTheDay(list, 'x', 1, new Date(2027, 0, 5, 23, 55).getTime()));
  let changes = 0; for (let i = 0; i < 60; i++) if (ofTheDay(list, 'x', 1, t0 + i * DAY)[0] !== ofTheDay(list, 'x', 1, t0 + (i + 1) * DAY)[0]) changes++;
  assert.ok(changes >= 57);
  const pool = exercisePool(loadContent().es); const refs = (d) => pickRound(pool, { level: 'A1', random: dailyRandom('es:daily', t0 + d * DAY) }).map((x) => x.ref).join();
  assert.equal(refs(0), refs(0)); assert.notEqual(refs(0), refs(1));
});
