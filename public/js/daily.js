// Everything that changes at midnight. The same day always gives the same picks, so a reload changes nothing.
import { dayKey } from './stats.js';
import { shuffle } from './check.js';

// Small repeatable random generator seeded from text.
export function seeded(seed) {
  let a = [...seed].reduce((n, c) => Math.imul(n ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const dayNumber = (now) => { const d = new Date(now); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000); };

// Goes through the whole list before anything comes round again.
export function ofTheDay(list, salt, count = 1, now = Date.now()) {
  if (!list.length) return [];
  const n = Math.min(count, list.length); const steps = Math.floor(list.length / n);
  const day = dayNumber(now); const order = shuffle(list, seeded(`${salt}:${Math.floor(day / steps)}`));
  const at = (day % steps) * n;
  return order.slice(at, at + n);
}
export const dailyRandom = (salt, now = Date.now()) => seeded(`${salt}:${dayKey(now)}`);

export const CHAT_IDEAS = [
  'The best thing that happened this week', 'A meal you would eat every day', 'Plans for the weekend', 'Something that annoyed you today', 'A place you want to go back to',
  'What you are watching or reading', 'A friend who makes you laugh', 'Your morning, step by step', 'Something you want to buy', 'The weather and your mood',
  'A job you would love to have', 'A song you cannot stop playing', 'Your neighbourhood', 'A bad date or an awkward moment', 'Something you learned recently',
  'What you do when you cannot sleep', 'Coffee, tea or something stronger', 'A trip that went wrong', 'Your family at the dinner table', 'A habit you want to change',
  'Money: saving it or spending it', 'The last party you went to', 'A small thing that makes you happy', 'Phones: could you live without yours?', 'A film everyone loves except you',
  'What you cooked, or ordered, last night', 'Your perfect day off', 'Cats, dogs or neither', 'A lie people tell all the time', 'What you were like at school',
  'A sport you enjoy or hate', 'City life or village life', 'Something you are proud of', 'The strangest thing you have eaten', 'Gossip: a story about someone you know',
  'What you would do with a million', 'A present you still remember', 'Being late, and people who are', 'Your plans for next month', 'Advice you would give your younger self',
];
