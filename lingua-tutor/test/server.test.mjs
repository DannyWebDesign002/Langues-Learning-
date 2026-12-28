// Runs the real server against a stand-in AI service, so no key or credit is needed.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp, toExercise } from '../server.mjs';
import { loadContent, validate, LANGS, KINDS } from '../lib/content.mjs';
import { checkExercise } from '../public/js/check.js';

let ai; let app; let base; let dir; const seen = []; let next = null;
const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(s.address().port)));
const turn = (over = {}) => ({ corrected: '', mistakes: [], natural: '', encouragement: '', reply: '¡Hola! ¿Qué te gusta comer?', reply_en: 'Hi! What do you like to eat?', words: [], ...over });
const call = async (method, path, body, headers = {}) => {
  const r = await fetch(base + path, { method, headers: { ...(body && { 'content-type': 'application/json' }), ...headers }, body: body && JSON.stringify(body) });
  return { status: r.status, data: await r.json().catch(() => null) };
};
before(async () => {
  ai = http.createServer(async (req, res) => {
    let b = ''; for await (const c of req) b += c;
    seen.push(JSON.parse(b));
    const { status = 200, content } = next?.() || { content: JSON.stringify(turn()) };
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(status === 200 ? { choices: [{ message: { content } }] } : { error: { message: 'no' } }));
  });
  const aiPort = await listen(ai);
  dir = mkdtempSync(join(tmpdir(), 'lingua-'));
  app = createApp({ dataDir: dir, env: { AI_API_KEY: 'test', AI_BASE_URL: `http://127.0.0.1:${aiPort}` } });
  base = `http://127.0.0.1:${await listen(app)}`;
});
after(() => { app.closeAllConnections(); app.close(); ai.closeAllConnections(); ai.close(); rmSync(dir, { recursive: true, force: true }); });

test('all lesson content is valid and both languages are complete', () => {
  const c = loadContent();
  assert.deepEqual(validate(c), []);
  for (const l of LANGS) for (const k of KINDS) assert.ok(c[l][k].length, `${l}/${k} is empty`);
});
test('every exercise accepts its own answer', () => {
  const c = loadContent();
  for (const l of LANGS) for (const x of [...c[l].practice, ...c[l].grammar.flatMap((g) => [...g.exercises, ...g.quiz])]) {
    for (const a of x.answers || [x.answer, ...(x.alts || [])]) assert.ok(checkExercise(x, a).ok, `${l} ${x.id || x.prompt || x.en}: "${a}"`);
  }
});
test('progress survives a restart and stale tabs cannot overwrite it', async () => {
  const { data: s } = await call('GET', '/api/state');
  s.es.level = 'B1'; s.es.cards.push({ id: 'c1', text: 'pan' });
  assert.equal((await call('PUT', '/api/state', s)).data.rev, 1);
  assert.equal((await call('PUT', '/api/state', s)).status, 409);
  const again = createApp({ dataDir: dir, env: {} }); const p = await listen(again);
  const fresh = await (await fetch(`http://127.0.0.1:${p}/api/state`)).json(); again.closeAllConnections(); again.close();
  assert.equal(fresh.es.level, 'B1'); assert.equal(fresh.es.cards.length, 1); assert.equal(fresh.it.level, 'A1');
});
test('conversation: context, level, corrections and history', async () => {
  const { data: chat } = await call('POST', '/api/chats', { lang: 'es', topic: 'Food', weak: ['past'] });
  assert.equal(chat.messages.length, 1);
  next = () => ({ content: '```json\n' + JSON.stringify(turn({ corrected: 'Yo soy de Perth', mistakes: [{ wrong: 'es', right: 'soy', why: 'ser with yo', area: 'irregular' }], natural: 'Soy de Perth', encouragement: 'Nice.' })) + '\n```' });
  const r = await call('POST', `/api/chats/${chat.id}/messages`, { text: 'Yo es de Perth' }); next = null;
  assert.equal(r.data.mine.correction.corrected, 'Yo soy de Perth');
  await call('POST', `/api/chats/${chat.id}/messages`, { text: 'Yo soy de Perth', retry: true });
  const sent = seen.at(-1);
  assert.match(sent.messages[0].content, /B1/); assert.match(sent.messages[0].content, /Food/);
  assert.ok(sent.messages.some((m) => m.content === 'Yo es de Perth'), 'earlier messages are included');
  assert.equal(sent.messages.at(-1).content, '[RETRY] Yo soy de Perth');
  assert.equal((await call('GET', `/api/chats/${chat.id}`)).data.messages.length, 5);
  assert.equal((await call('GET', '/api/chats?lang=es')).data[0].turns, 2); assert.equal((await call('GET', '/api/chats?lang=it')).data.length, 0);
});
test('a failed AI call gives a clear message and does not damage the conversation', async () => {
  const { data: chat } = await call('POST', '/api/chats', { lang: 'it', topic: 'Travel' });
  next = () => ({ status: 401 }); let r = await call('POST', `/api/chats/${chat.id}/messages`, { text: 'Ciao' });
  assert.equal(r.status, 502); assert.match(r.data.error, /API key/);
  next = () => ({ content: 'not json' }); r = await call('POST', `/api/chats/${chat.id}/messages`, { text: 'Ciao' }); next = null;
  assert.match(r.data.error, /could not be read/);
  assert.equal((await call('GET', `/api/chats/${chat.id}`)).data.messages.length, 1);
  assert.equal((await call('POST', `/api/chats/${chat.id}/messages`, { text: 'Ciao' })).status, 200);
  assert.equal((await call('DELETE', `/api/chats/${chat.id}`, {})).status, 200); assert.equal((await call('GET', `/api/chats/${chat.id}`)).status, 404);
});
test('AI-written exercises are filtered through the content rules', async () => {
  const flat = { area: 'past', prompt: '', en: '', hint: '', options: [], answers: [], explain: 'x' };
  next = () => ({ content: JSON.stringify({ exercises: [{ ...flat, type: 'fill', prompt: 'Ayer ___ al cine.', en: 'I went', answers: ['fui'] }, { ...flat, type: 'choice', prompt: 'q', options: ['a', 'b', 'c'], answers: ['z'] }] }) });
  const r = await call('POST', '/api/generate', { lang: 'es', areas: ['past'] }); next = null;
  assert.equal(r.data.length, 1); assert.equal(r.data[0].type, 'fill');
  assert.deepEqual(toExercise({ ...flat, type: 'build', en: 'e', answers: ['Voy al cine hoy.', 'Hoy voy al cine', 'Voy a casa'] }).alts, ['Hoy voy al cine']);
});
test('without a key the site works and AI features say what to do', async () => {
  const s = createApp({ dataDir: dir, env: {} }); const p = await listen(s);
  const r = await fetch(`http://127.0.0.1:${p}/api/chats`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"lang":"es","topic":"x"}' });
  assert.equal(r.status, 503); assert.match((await r.json()).error, /Settings/); s.closeAllConnections(); s.close();
});
test('other websites and odd paths are refused', async () => {
  assert.equal((await call('POST', '/api/chats', { lang: 'es', topic: 'x' }, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await fetch(`${base}/api/chats`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{}' })).status, 415);
  assert.equal((await fetch(`${base}/..%2f.env.example`)).status, 404); assert.equal((await fetch(`${base}/%2e%2e%2fpackage.json`)).status, 404);
  assert.equal((await call('GET', '/api/chats/..')).status, 404);
  const host = await new Promise((r) => http.get({ port: new URL(base).port, host: '127.0.0.1', headers: { host: 'evil.example' } }, (x) => r(x.statusCode))); assert.equal(host, 403);
});
