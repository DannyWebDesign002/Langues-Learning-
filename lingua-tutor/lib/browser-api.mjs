// Stands in for public/js/api.js in the single-file version: same calls, no server.
// Progress, chats and the AI key live in this browser's localStorage.
import { createRoutes } from './routes.mjs';
import { aiConfig } from './ai.mjs';
import { defaultState, complete, chatSummary } from './state.mjs';

const PRE = 'lingua-tutor:';
const read = (k) => { try { return JSON.parse(localStorage.getItem(PRE + k)); } catch { return null; } };
const write = (k, v) => {
  try { localStorage.setItem(PRE + k, JSON.stringify(v)); }
  catch { throw Object.assign(new Error('This browser could not save. Its storage may be full or blocked (private window?).'), { status: 507 }); }
};
const chatKeys = () => Object.keys(localStorage).filter((k) => k.startsWith(`${PRE}chat:`)).map((k) => k.slice(PRE.length));

const store = {
  getState: () => { const s = read('progress'); return s ? complete(s) : defaultState(); },
  putState(next) {
    const now = store.getState();
    if (next.rev !== now.rev) return null;
    write('progress', { ...next, rev: now.rev + 1 });
    return now.rev + 1;
  },
  newChat(fields) {
    const id = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
    return { id, created: Date.now(), updated: Date.now(), messages: [], ...fields };
  },
  saveChat(chat) { chat.updated = Date.now(); write(`chat:${chat.id}`, chat); },
  getChat: (id) => read(`chat:${id}`),
  deleteChat(id) { const had = !!store.getChat(id); localStorage.removeItem(`${PRE}chat:${id}`); return had; },
  listChats: (lang) => chatKeys().map(read).filter((c) => c?.lang === lang).sort((a, b) => b.updated - a.updated).map(chatSummary),
};

const saved = read('ai') || {};
const ai = aiConfig({ OPENROUTER_API_KEY: saved.key, AI_MODEL: saved.model });
const find = createRoutes({ store, ai, content: JSON.parse(document.getElementById('content').textContent) });
const copy = (v) => JSON.parse(JSON.stringify(v));

export async function api(method, path, body) {
  const url = new URL(path, 'http://page');
  if (url.pathname === '/api/ai' && method === 'PUT') {
    Object.assign(ai, aiConfig({ OPENROUTER_API_KEY: body.key, AI_MODEL: body.model }));
    if (body.key) write('ai', { key: body.key, model: ai.model }); else localStorage.removeItem(`${PRE}ai`);
    return { ok: true };
  }
  const out = copy(await find(method, url.pathname)(copy(body || {}), url.searchParams));
  return url.pathname === '/api/ai' ? { ...out, local: true } : out;
}
