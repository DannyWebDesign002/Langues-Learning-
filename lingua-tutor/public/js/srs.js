// Spaced repetition (a small SM-2 variant). Struggled words come back sooner and
// their "ease" drops, so every later gap is shorter too.
const DAY = 86_400_000;
export const LEARNED_AFTER = 21; // days between reviews at which a word counts as learned

export const newCard = (fields, now = Date.now()) => ({
  id: `c${now.toString(36)}${Math.random().toString(36).slice(2, 7)}`,
  topic: 'my words', added: now, due: now, gap: 0, ease: 2.5, reps: 0, lapses: 0, status: 'new', ...fields,
});

// grade: "again" | "hard" | "good" | "easy"
export function review(card, grade, now = Date.now()) {
  const c = { ...card };
  if (grade === 'again') {
    c.lapses++; c.reps = 0; c.gap = 0; c.ease = Math.max(1.3, c.ease - 0.2); c.due = now + 60_000;
  } else {
    const first = c.reps === 0;
    if (grade === 'hard') { c.gap = first ? 1 : Math.max(1, c.gap * 1.2); c.ease = Math.max(1.3, c.ease - 0.15); }
    if (grade === 'good') c.gap = first ? 2 : c.gap * c.ease;
    if (grade === 'easy') { c.gap = first ? 4 : c.gap * c.ease * 1.3; c.ease = Math.min(3, c.ease + 0.1); }
    c.gap = Math.min(365, Math.round(c.gap * 10) / 10);
    c.reps++;
    c.due = now + c.gap * DAY;
  }
  c.status = c.gap >= LEARNED_AFTER ? 'learned' : 'learning';
  c.last = now;
  return c;
}

// Marking by hand overrides the schedule.
export const markLearned = (c, now = Date.now()) => ({ ...c, status: 'learned', gap: LEARNED_AFTER, reps: Math.max(2, c.reps), due: now + LEARNED_AFTER * DAY });
export const markPractice = (c, now = Date.now()) => ({ ...c, status: 'learning', gap: 0, reps: 0, due: now });

export const dueCards = (cards, now = Date.now()) =>
  cards.filter((c) => c.due <= now).sort((a, b) => b.lapses - a.lapses || a.due - b.due);

export function gapLabel(card, grade, now = Date.now()) {
  if (grade === 'again') return 'soon';
  const d = Math.max(1, Math.round((review(card, grade, now).due - now) / DAY));
  return d === 1 ? '1 day' : d < 30 ? `${d} days` : `${Math.round(d / 30)} mo`;
}
