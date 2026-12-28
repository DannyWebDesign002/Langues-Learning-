// Everything the tutor can be asked to do, without any server or file access.
// server.mjs runs it over HTTP; browser-api.mjs runs it inside the page (the single-file version).
import { validateExercise } from './validate.mjs';
import { askJSON, AIError } from './ai.mjs';
import * as P from './prompts.mjs';

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];

export class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const text = (v, max, what) => {
  const t = typeof v === 'string' ? v.trim() : '';
  if (!t) throw new HttpError(400, `${what} is empty.`);
  if (t.length > max) throw new HttpError(400, `${what} is too long (max ${max} characters).`);
  return t;
};
const strings = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 12).map((x) => x.slice(0, 60)) : []);

export function createRoutes({ store, ai, content }) {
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
  // Finds the route for a request, or gives a 404.
  return (method, path) => {
    for (const r of table) {
      const m = r.method === method && path.match(r.re);
      if (m) return (body, query) => r.run(m.slice(1), body, query);
    }
    return missing();
  };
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
