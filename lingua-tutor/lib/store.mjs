// Persistence: plain JSON files in data/. Writes go to a temp file first and are
// then renamed, so a crash can never leave a half-written file behind.
import { mkdirSync, existsSync, readFileSync, writeFileSync, renameSync, readdirSync, unlinkSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';

const langState = () => ({ level: 'A1', difficulties: [], lessons: {}, cards: [], log: [], activity: {}, last: null });

export const defaultState = () => ({
  rev: 0,
  profile: { name: '', lang: 'es', goal: 20, interests: [], corrections: 'each', showEnglish: false, rate: 0.9, onboarded: false },
  es: langState(),
  it: langState(),
});

export function openStore(dir) {
  const chatsDir = join(dir, 'chats');
  const stateFile = join(dir, 'progress.json');
  mkdirSync(chatsDir, { recursive: true });

  const write = (file, value) => {
    const tmp = `${file}.${randomBytes(4).toString('hex')}.tmp`;
    writeFileSync(tmp, JSON.stringify(value, null, 1));
    renameSync(tmp, file);
  };
  const chatFile = (id) => {
    if (!/^[a-f0-9]{16}$/.test(id)) return null;
    return join(chatsDir, `${id}.json`);
  };

  function getState() {
    const base = defaultState();
    if (!existsSync(stateFile)) return base;
    let saved;
    try {
      saved = JSON.parse(readFileSync(stateFile, 'utf8'));
    } catch {
      // Keep the damaged file for rescue instead of overwriting it.
      copyFileSync(stateFile, `${stateFile}.damaged-${Date.now()}`);
      return base;
    }
    return {
      rev: saved.rev || 0,
      profile: { ...base.profile, ...saved.profile },
      es: { ...base.es, ...saved.es },
      it: { ...base.it, ...saved.it },
    };
  }

  return {
    getState,
    // Returns the new revision, or null when another tab saved first.
    putState(next) {
      const current = getState();
      if (next.rev !== current.rev) return null;
      const rev = current.rev + 1;
      write(stateFile, { ...next, rev });
      return rev;
    },
    newChat(fields) {
      const now = Date.now();
      const chat = { id: randomBytes(8).toString('hex'), created: now, updated: now, messages: [], ...fields };
      return chat;
    },
    saveChat(chat) {
      chat.updated = Date.now();
      write(chatFile(chat.id), chat);
    },
    getChat(id) {
      const f = chatFile(id);
      return f && existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
    },
    deleteChat(id) {
      const f = chatFile(id);
      if (!f || !existsSync(f)) return false;
      unlinkSync(f);
      return true;
    },
    listChats(lang) {
      return readdirSync(chatsDir)
        .filter((f) => f.endsWith('.json'))
        .flatMap((f) => { try { return [JSON.parse(readFileSync(join(chatsDir, f), 'utf8'))]; } catch { return []; } })
        .filter((c) => c.lang === lang)
        .sort((a, b) => b.updated - a.updated)
        .map((c) => ({
          id: c.id, topic: c.topic, updated: c.updated,
          turns: c.messages.filter((m) => m.role === 'user').length,
          preview: c.messages.at(-1)?.text || '',
        }));
    },
  };
}
