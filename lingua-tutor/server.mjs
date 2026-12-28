// Lingua Tutor server. No dependencies: `node server.mjs`, then open the address it prints.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, dirname, normalize, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from './lib/env.mjs';
import { loadContent, validateExercise } from './lib/content.mjs';
import { openStore } from './lib/store.mjs';
import { aiConfig, askJSON, AIError } from './lib/ai.mjs';
import * as P from './lib/prompts.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const PUBLIC = join(ROOT, 'public');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json' };
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];

class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const text = (v, max, what) => {
  const t = typeof v === 'string' ? v.trim() : '';
  if (!t) throw new HttpError(400, `${what} is empty.`);
  if (t.length > max) throw new HttpError(400, `${what} is too long (max ${max} characters).`);
  return t;
};
const strings = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 12).map((x) => x.slice(0, 60)) : []);

export function createApp({ dataDir, env = process.env, content = loadContent() }) {
  const store = openStore(dataDir);
  const ai = aiConfig(env);
  const busy = new Set(); // chats waiting for a reply

  // The learner's level and preferences always come from saved progress.
  const context = (body) => {
    const lang = body.lang;
    if (lang !== 'es' && lang !== 'it') throw new HttpError(400, 'Unknown language.');
    const state = store.getState();
    const level = LEVELS.includes(state[lang].level) ? state[lang].level : 'A1';
    return { lang, level, profile: state.profile, difficulties: state[lang].difficulties, weak: strings(body.weak) };
  };

  const chatReply = async (chat, body) => {
    const out = await askJSON(ai, {
      system: P.chatSystem({ ...context({ lang: chat.lang, weak: body.weak }), topic: chat.topic, scenario: chat.scenario }),
      messages: [
        { role: 'user', content: P.OPENING },
        ...chat.messages.slice(-40).map((m) => ({ role: m.role, content: (m.retry ? '[RETRY] ' : '') + m.text })),
      ],
      schema: P.chatSchema, name: 'chat_turn',
    });
    if (typeof out.reply !== 'string' || !out.reply.trim()) throw new AIError('The AI sent an empty reply. Try again.');
    return out;
  };
  const assistantMessage = (out) => ({ role: 'assistant', text: out.reply, en: out.reply_en, words: out.words || [], at: Date.now() });

  const routes = {
    'GET /api/content/:id': ([lang]) => {
      if (!content[lang]) throw new HttpError(404, 'Unknown language.');
      return content[lang];
    },
    'GET /api/state': () => store.getState(),
    'PUT /api/state': (_, body) => {
      if (!body.profile || !body.es || !body.it || typeof body.rev !== 'number') throw new HttpError(400, 'Incomplete progress data.');
      const rev = store.putState(body);
      if (rev === null) throw new HttpError(409, 'Progress was updated in another tab.');
      return { rev };
    },

    'GET /api/ai': () => ({ configured: !!ai.key, model: ai.model, service: new URL(ai.baseUrl).host }),
    'POST /api/ai/test': async () => {
      const out = await askJSON(ai, {
        system: 'You are a connection test.', messages: [{ role: 'user', content: 'Set ok to true.' }],
        schema: { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'], additionalProperties: false }, name: 'ping', maxTokens: 300,
      });
      return { ok: !!out.ok };
    },

    'GET /api/chats': (_, __, query) => store.listChats(query.get('lang')),
    'POST /api/chats': async (_, body) => {
      const { lang } = context(body);
      const topic = text(body.topic, 200, 'Topic');
      const sc = body.scenarioId ? content[lang].scenarios.find((x) => x.id === body.scenarioId) : null;
      const chat = store.newChat({
        lang, topic,
        scenario: sc && `${sc.setup} You play the other person. Learner's goals: ${sc.goals.join('; ')}. Open with something like: "${sc.line}"`,
      });
      chat.messages.push(assistantMessage(await chatReply(chat, body)));
      store.saveChat(chat);
      return chat;
    },
    'GET /api/chats/:id': ([id]) => store.getChat(id) || missing(),
    'DELETE /api/chats/:id': ([id]) => (store.deleteChat(id) ? { ok: true } : missing()),
    'POST /api/chats/:id/messages': async ([id], body) => {
      const said = text(body.text, 2000, 'Your message');
      const chat = store.getChat(id) || missing();
      if (busy.has(id)) throw new HttpError(409, 'Still answering your last message.');
      busy.add(id);
      try {
        const mine = { role: 'user', text: said, at: Date.now(), ...(body.retry && { retry: true }) };
        chat.messages.push(mine);
        const out = await chatReply(chat, body);
        if (out.mistakes?.length) {
          mine.correction = { corrected: out.corrected, mistakes: out.mistakes, natural: out.natural, encouragement: out.encouragement };
        } else if (out.natural) mine.natural = out.natural;
        const reply = assistantMessage(out);
        chat.messages.push(reply);
        store.saveChat(chat); // saved only once both halves exist, so a failure can simply be re-sent
        return { mine, reply };
      } finally { busy.delete(id); }
    },
    'POST /api/chats/:id/hint': ([id], body) => {
      const chat = store.getChat(id) || missing();
      const said = chat.messages.slice(-8).map((m) => `${m.role === 'user' ? 'Learner' : 'Partner'}: ${m.text}`).join('\n');
      return askJSON(ai, { system: P.hintSystem(context({ lang: chat.lang, weak: body.weak })), messages: [{ role: 'user', content: said }], schema: P.hintSchema, name: 'hint', maxTokens: 500 });
    },

    'POST /api/grade': (_, body) => {
      const payload = { exercise: text(body.type, 30, 'Type'), question: text(body.prompt, 600, 'Question'), reference_answers: strings(body.answers), learner_answer: text(body.given, 600, 'Your answer') };
      return askJSON(ai, { system: P.gradeSystem(context(body)), messages: [{ role: 'user', content: JSON.stringify(payload) }], schema: P.gradeSchema, name: 'grade', maxTokens: 600 });
    },
    'POST /api/scenario': (_, body) => {
      const ctx = context(body);
      const sc = content[ctx.lang].scenarios.find((x) => x.id === body.id) || missing();
      const payload = { situation: sc.setup, they_said: sc.line, goals: sc.goals, learner_reply: text(body.given, 1500, 'Your reply') };
      return askJSON(ai, { system: P.scenarioSystem(ctx), messages: [{ role: 'user', content: JSON.stringify(payload) }], schema: P.scenarioSchema, name: 'assessment' });
    },
    'POST /api/lookup': (_, body) =>
      askJSON(ai, { system: P.lookupSystem(context(body)), messages: [{ role: 'user', content: text(body.text, 120, 'Word') }], schema: P.lookupSchema, name: 'card', maxTokens: 500 }),
    'POST /api/generate': async (_, body) => {
      const areas = strings(body.areas);
      const out = await askJSON(ai, {
        system: P.generateSystem(context(body)),
        messages: [{ role: 'user', content: `Write 8 fresh exercises.${areas.length ? ` Concentrate on: ${areas.join(', ')}.` : ' Mix the areas that suit this level.'}` }],
        schema: P.generateSchema, name: 'exercises', maxTokens: 3000,
      });
      const good = (out.exercises || []).map(toExercise).filter((x) => { let ok = true; validateExercise(x, 'ai', () => { ok = false; }); return ok; });
      if (!good.length) throw new AIError('The AI could not write usable exercises this time. Try again.');
      return good;
    },
  };
  const missing = () => { throw new HttpError(404, 'Not found.'); };

  const table = Object.entries(routes).map(([key, run]) => {
    const [method, path] = key.split(' ');
    return { method, run, re: new RegExp(`^${path.replace(':id', '([\\w-]+)')}$`) };
  });

  return http.createServer(async (req, res) => {
    const send = (status, value) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(value)); };
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('content-security-policy', "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; frame-ancestors 'none'");
    try {
      // Only this computer may talk to the server, and only from its own page:
      // otherwise any website open in the browser could spend your AI credit.
      const host = (req.headers.host || '').replace(/:\d+$/, '');
      if (!['localhost', '127.0.0.1', '[::1]'].includes(host)) throw new HttpError(403, 'Open this site through localhost.');
      const origin = req.headers.origin;
      if (origin && origin !== `http://${req.headers.host}`) throw new HttpError(403, 'Requests from other sites are not allowed.');

      const url = new URL(req.url, 'http://localhost');
      if (url.pathname.startsWith('/api/')) {
        for (const r of table) {
          const m = r.method === req.method && url.pathname.match(r.re);
          if (!m) continue;
          return send(200, await r.run(m.slice(1), req.method === 'GET' ? {} : await readBody(req), url.searchParams));
        }
        throw new HttpError(404, 'Not found.');
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Method not allowed.');
      let path;
      try { path = decodeURIComponent(url.pathname); } catch { throw new HttpError(400, 'Bad address.'); }
      const file = normalize(join(PUBLIC, path === '/' ? 'index.html' : path));
      if (!file.startsWith(PUBLIC + sep)) throw new HttpError(404, 'Not found.');
      const data = await readFile(file).catch(() => { throw new HttpError(404, 'Not found.'); });
      res.writeHead(200, { 'content-type': `${MIME[extname(file)] || 'application/octet-stream'}; charset=utf-8`, 'cache-control': 'no-cache' });
      res.end(data);
    } catch (e) {
      const known = e instanceof HttpError || e instanceof AIError;
      if (!known) console.error(e);
      send(known ? e.status : 500, { error: known ? e.message : 'Something went wrong on the server. See its window for details.' });
    }
  });
}

// The AI fills one flat shape for every type; turn it into the content contract's shapes.
export function toExercise(x) {
  const base = { type: x.type, area: x.area, explain: x.explain };
  const answers = x.answers || [];
  if (x.type === 'choice') return { ...base, prompt: x.prompt, options: x.options, answer: answers[0] };
  if (x.type === 'fill') return { ...base, prompt: x.prompt, en: x.en, answers, ...(x.hint && { hint: x.hint }) };
  if (x.type === 'build') {
    const bag = (s) => s.toLowerCase().replace(/[^\p{L}\s']/gu, '').split(/\s+/).filter(Boolean).sort().join(' ');
    return { ...base, en: x.en, answer: answers[0], alts: answers.slice(1).filter((a) => bag(a) === bag(answers[0] || '')) };
  }
  return { ...base, prompt: x.prompt, answers };
}

async function readBody(req) {
  if (!/^application\/json\b/.test(req.headers['content-type'] || '')) throw new HttpError(415, 'Expected JSON.');
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    if ((size += c.length) > 8e6) throw new HttpError(413, 'Too much data.');
    chunks.push(c);
  }
  try {
    const v = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
    if (!v || typeof v !== 'object') throw 0;
    return v;
  } catch { throw new HttpError(400, 'Could not read the request.'); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  loadEnv(join(ROOT, '.env'));
  const port = Number(process.env.PORT) || 4321;
  const server = createApp({ dataDir: process.env.DATA_DIR || join(ROOT, 'data') });
  server.on('error', (e) => {
    console.error(e.code === 'EADDRINUSE' ? `Port ${port} is already in use. The tutor may already be running at http://localhost:${port}` : e);
    process.exit(1);
  });
  server.listen(port, '127.0.0.1', () => {
    console.log(`Your tutor is ready: http://localhost:${port}`);
    console.log(aiConfig().key ? `AI conversation: on (${aiConfig().model})` : 'AI conversation: off. Add your key to .env (see README.md).');
  });
}
