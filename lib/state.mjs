// What a new learner's progress looks like.
const langState = () => ({ level: 'A1', difficulties: [], lessons: {}, cards: [], log: [], activity: {}, last: null, daily: null, rounds: {} });

export const defaultState = () => ({
  rev: 0,
  profile: { name: '', lang: 'es', goal: 20, interests: [], corrections: 'each', showEnglish: false, rate: 0.9 },
  es: langState(),
  it: langState(),
});

// Saved progress, with anything a newer version added filled in.
export function complete(saved) {
  const base = defaultState();
  return {
    rev: saved.rev || 0,
    profile: { ...base.profile, ...saved.profile },
    es: { ...base.es, ...saved.es },
    it: { ...base.it, ...saved.it },
  };
}
export const chatSummary = (c) => ({
  id: c.id, topic: c.topic, updated: c.updated,
  turns: c.messages.filter((m) => m.role === 'user').length,
  preview: c.messages.at(-1)?.text || '',
});
