import { h, fill, plural, toast, icon, searchBox } from '../dom.js';
import { me, lang, lessons, ai, save, addCard, hasCard, record, remember, NAMES } from '../store.js';
import { api } from '../api.js';
import { page, chips, tl, speaker, atOrBelow } from '../ui.js';
import { dueCards, review, markLearned, markPractice, gapLabel } from '../srs.js';
import { shuffle, unaccent } from '../check.js';
import { runRound } from '../exercise.js';

const cap = (s) => s[0].toUpperCase() + s.slice(1);
const STATUS = { new: 'New', learning: 'Practising', learned: 'Learned' };
let tab = 'mine';
export function vocab() {
  const body = h('div'); const count = h('p.lede');
  const head = () => { const c = me().cards; fill(count, c.length ? `${plural(c.length, 'word')}: ${c.filter((x) => x.status === 'learned').length} learned, ${dueCards(c).length} due for review.` : 'Collect words from phrases, chats and starter decks, or add your own.'); };
  const views = { mine, decks, add: adder };
  const go = (k) => { tab = k; head(); fill(body, views[k]()); };

  function mine() {
    let topic = 'all'; let status = 'all'; let q = '';
    const list = h('ul.cards');
    const topics = [...new Set(me().cards.map((c) => c.topic))].sort();
    const draw = () => {
      const n = unaccent(q.toLowerCase());
      const rows = me().cards.filter((c) => (topic === 'all' || c.topic === topic) && (status === 'all' || (status === 'practice' ? c.status !== 'learned' : c.status === 'learned')) && (!n || unaccent(`${c.text} ${c.en}`.toLowerCase()).includes(n)));
      fill(list, rows.map(row), !rows.length && h('li.empty', 'No words match.'));
    };
    const swap = (c, next) => { const a = me().cards; a[a.findIndex((x) => x.id === c.id)] = next; save(); head(); draw(); };
    const row = (c) => h('li', h('div.w', h('p', tl(c.text), ' ', speaker(c.text)), c.say && h('p.say', c.say)), h('div', h('p', c.en), c.ex && h('p.small', tl(c.ex.text)), c.note && h('p.small', c.note)),
      h('div.meta', h('select', { 'aria-label': `Topic for ${c.text}`, onchange: (e) => { let t = e.target.value; if (t === '+') t = (prompt('Name of the new topic') || c.topic).trim().toLowerCase().slice(0, 40) || c.topic; swap(c, { ...c, topic: t }); go('mine'); } }, [...new Set([...topics, c.topic, ...lessons().vocab.map((v) => v.topic)])].sort().map((t) => h('option', { value: t, selected: t === c.topic }, cap(t))), h('option', { value: '+' }, 'New topic…')), h(`span.tag.${c.status}`, STATUS[c.status])),
      h('div.do', h('button.link', { type: 'button', onclick: () => swap(c, c.status === 'learned' ? markPractice(c) : markLearned(c)) }, c.status === 'learned' ? 'Needs practice' : 'Mark learned'), h('button.iconbtn', { type: 'button', 'aria-label': `Remove ${c.text}`, onclick: () => { const a = me().cards; const at = a.findIndex((x) => x.id === c.id); a.splice(at, 1); save(); head(); draw(); toast(`Removed "${c.text}"`); } }, icon('trash'))));
    if (!me().cards.length) return h('div.empty', h('p', 'No words yet.'), h('button.btn.primary', { type: 'button', onclick: () => { paintTabs('decks'); } }, 'Browse starter decks'));
    draw();
    return [h('div.toolbar', searchBox({ placeholder: 'Search your words', 'aria-label': 'Search your words', oninput: (e) => { q = e.target.value.trim(); draw(); } }),
      h('select', { 'aria-label': 'Topic', onchange: (e) => { topic = e.target.value; draw(); } }, h('option', { value: 'all' }, 'All topics'), topics.map((t) => h('option', { value: t }, cap(t)))),
      h('select', { 'aria-label': 'Status', onchange: (e) => { status = e.target.value; draw(); } }, [['all', 'Any status'], ['practice', 'Needs practice'], ['learned', 'Learned']].map(([k, t]) => h('option', { value: k }, t)))), list];
  }
  function decks() {
    const by = Object.groupBy ? Object.groupBy(lessons().vocab, (v) => v.topic) : lessons().vocab.reduce((o, v) => ((o[v.topic] ||= []).push(v), o), {});
    return Object.entries(by).map(([t, all]) => {
      const words = all.filter((v) => atOrBelow(v.level)); const above = all.length - words.length; const left = words.filter((v) => !hasCard(v.text));
      return h('details.deck', h('summary', h('b', cap(t)), h('span', left.length ? `${left.length} new for you` : 'All saved')),
        left.length > 0 && h('button.btn', { type: 'button', onclick: () => { left.forEach(addCard); toast(`Added ${plural(left.length, 'word')} to your vocabulary`); go('decks'); } }, `Add all ${left.length}`),
        h('ul.cards.simple', words.map((v) => h('li', h('div.w', h('p', tl(v.text), ' ', speaker(v.text)), h('p.say', v.say)), h('div', h('p', v.en), h('p.small', tl(v.ex.text)), v.note && h('p.small', v.note)), h('div.do', hasCard(v.text) ? h('span.tag', 'Saved') : h('button.link', { type: 'button', onclick: (e) => { addCard(v); head(); e.target.replaceWith(h('span.tag', 'Saved')); } }, 'Add'))))),
        above > 0 && h('p.small', `${plural(above, 'more word')} unlock when you raise your level.`));
    });
  }
  function adder() {
    const f = (id, label, props) => { const i = h('input', { id, type: 'text', maxlength: '120', autocomplete: 'off', ...props }); return [i, h('div.field', h('label', { for: id }, label), i)]; };
    const [text, a] = f('w-text', `${NAMES[lang()]} word or phrase`, { class: 'tl', lang: lang() }); const [en, b] = f('w-en', 'English'); const [say, c] = f('w-say', 'How it sounds (optional)'); const [topic, d] = f('w-topic', 'Topic', { value: 'my words' }); const [ex, e1] = f('w-ex', 'Example sentence (optional)', { class: 'tl', lang: lang(), maxlength: '300' });
    let exEn = '';
    ex.addEventListener('input', () => { exEn = ''; });
    const auto = ai.configured && h('button.btn', { type: 'button', onclick: async () => {
      const q = text.value.trim() || en.value.trim();
      if (!q) return toast('Type the word in either language first.');
      auto.disabled = true; auto.textContent = 'Looking it up…';
      try { const r = await api('POST', '/api/lookup', { lang: lang(), text: q }); if (!r.found) toast(`Could not find "${q}". Check the spelling.`); else { text.value = r.text; en.value = r.en; say.value = r.say; topic.value = r.topic; ex.value = r.example; exEn = r.example_en; } } catch (err) { toast(err.message); }
      auto.disabled = false; auto.textContent = 'Fill in the rest for me';
    } }, 'Fill in the rest for me');
    return h('form.addform', { onsubmit: (e) => { e.preventDefault(); if (!text.value.trim() || !en.value.trim()) return toast('Add both the word and its English meaning.');
      const ok = addCard({ text: text.value.trim(), en: en.value.trim(), say: say.value.trim(), topic: topic.value.trim().toLowerCase() || 'my words', ...(ex.value.trim() && { ex: { text: ex.value.trim(), en: exEn } }) });
      toast(ok ? `Saved "${text.value.trim()}"` : 'Already in your vocabulary'); if (ok) { go('add'); body.querySelector('input').focus(); } } }, a, b, auto && h('p', auto, h('span.small', ' Type the word in either language first.')), c, d, e1, h('button.btn.primary', { type: 'submit' }, 'Save word'));
  }
  const tabsBox = h('div'); const paintTabs = (k) => { fill(tabsBox, chips([['mine', 'My words', 'saved'], ['decks', 'Starter decks', 'cards'], ['add', 'Add a word', 'edit']], k, go, 'Vocabulary view')); go(k); };
  paintTabs(tab === 'mine' && !me().cards.length ? 'decks' : tab);
  return h('div.page', h('header.pagehead', h('h1', 'Vocabulary'), count, h('div.actions', h('a.btn.primary', { href: '#/vocabulary/review' }, 'Review flashcards'), h('a.btn', { href: '#/vocabulary/quiz' }, 'Take a quiz'))), tabsBox, body);
}

export function flashcards() {
  remember('Flashcards');
  const root = h('div.flash'); let done = 0; const m = me();
  let queue = dueCards(m.cards).slice(0, 30).map((c) => c.id); const total = queue.length; let reveal = null;
  const get = (id) => m.cards.find((c) => c.id === id);
  const finish = (early) => fill(root, h('div.summary', h('p.score', h('b', String(done)), h('span', done === 1 ? 'card reviewed' : 'cards reviewed')), h('p', early || 'Words you found hard will come back sooner.'), h('div.actions', h('a.btn.primary', { href: '#/vocabulary/quiz' }, 'Quiz me on these'), h('a.btn', { href: '#/vocabulary' }, 'Back to vocabulary'))));
  const next = () => {
    const c = get(queue[0]);
    if (!c) return finish();
    const flip = Math.floor(c.reps) % 2 === 1; // alternate direction as the word matures
    const back = h('div.back', { hidden: true });
    const btn = h('button.btn.primary', { type: 'button', onclick: () => reveal() }, 'Show answer');
    const grades = h('div.grades', { hidden: true }, [['again', 'Again'], ['hard', 'Hard'], ['good', 'Good'], ['easy', 'Easy']].map(([g, t], i) => h(`button.${g}`, { type: 'button', onclick: () => grade(g) }, h('b', t), h('span', gapLabel(c, g)), h('kbd', String(i + 1)))));
    reveal = () => { back.hidden = false; btn.hidden = true; grades.hidden = false; reveal = null; grades.children[2].focus({ preventScroll: true }); };
    const grade = (g) => { m.cards[m.cards.findIndex((x) => x.id === c.id)] = review(c, g); record({ src: 'vocab', area: 'vocabulary', ref: `card:${c.id}`, ok: g !== 'again' }); done++; queue.shift(); if (g === 'again') queue.splice(Math.min(3, queue.length), 0, c.id); next(); };
    root.grade = grade;
    const front = flip ? h('p.big', c.en) : h('p.big', tl(c.text), speaker(c.text));
    fill(back, flip ? h('p.big', tl(c.text), speaker(c.text)) : h('p.big', c.en), c.say && h('p.say', c.say), c.ex && h('p', tl(c.ex.text), c.ex.en && [h('br'), h('span.muted', c.ex.en)]), c.note && h('p.small', c.note));
    fill(root, h('p.count', `${plural(queue.length, 'card')} left`), h('article.card', h('p.ask', flip ? `How do you say this in ${NAMES[lang()]}?` : 'What does this mean?'), front, back), btn, grades);
    btn.focus({ preventScroll: true });
  };
  const keys = (e) => { if (e.target.matches('input,textarea,select')) return; const i = '1234'.indexOf(e.key); if (!reveal && i >= 0 && root.querySelector('.grades:not([hidden])')) root.grade(['again', 'hard', 'good', 'easy'][i]); };
  addEventListener('keydown', keys);
  if (!total) {
    const soon = m.cards.length && Math.min(...m.cards.map((c) => c.due));
    fill(root, h('div.empty', h('p', m.cards.length ? `Nothing is due. Your next review is ${new Date(soon).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}.` : 'Save some words first, then review them here.'), m.cards.length ? h('button.btn', { type: 'button', onclick: () => { queue = shuffle(m.cards).slice(0, 15).map((c) => c.id); next(); } }, 'Practise anyway') : h('a.btn.primary', { href: '#/vocabulary' }, 'Choose words')));
  } else next();
  const el = h('div.page.narrow', h('p.crumb', h('a', { href: '#/vocabulary' }, 'Vocabulary'), ' / Flashcards'), h('h1.sr', 'Flashcards'), root);
  el.cleanup = () => removeEventListener('keydown', keys);
  return el;
}

export function wordQuiz() {
  const root = h('div'); const m = me();
  const build = () => {
    const rank = (c) => (c.status === 'learned' ? 0 : 1) + Math.min(3, c.lapses) + (c.due <= Date.now() ? 1 : 0) + Math.random() * 2;
    const picked = m.cards.map((c) => [rank(c), c]).sort((a, b) => b[0] - a[0]).slice(0, 10).map(([, c]) => c);
    const others = [...m.cards, ...lessons().vocab];
    return picked.map((c, i) => {
      const base = { area: 'vocabulary', ref: `card:${c.id}`, card: c.id, local: true, explain: `${c.text} means "${c.en}".${c.ex ? ` ${c.ex.text}` : ''}` };
      if (i % 2) return { ...base, type: 'translate_to', prompt: c.en, answers: [c.text, c.text.replace(/^(el|la|los|las|il|lo|i|gli|le|un|una|uno) |^l'/i, '')] };
      const wrong = [...new Set(shuffle(others.filter((o) => o.en !== c.en && o.text !== c.text)).map((o) => o.text))].slice(0, 3);
      return { ...base, type: 'choice', prompt: `Which one means "${c.en}"?`, options: [c.text, ...wrong], answer: c.text };
    });
  };
  const start = () => runRound(root, build(), { src: 'vocab', again: start, onAnswer: (x, ok) => {
    const at = m.cards.findIndex((c) => c.id === x.card); if (at < 0) return;
    // A wrong answer always brings the word back; a right one only counts if it was due.
    if (!ok || m.cards[at].due <= Date.now()) { m.cards[at] = review(m.cards[at], ok ? 'good' : 'again'); save(); }
  } });
  if (m.cards.length < 4) fill(root, h('div.empty', h('p', 'Save at least four words to unlock the quiz.'), h('a.btn.primary', { href: '#/vocabulary' }, 'Choose words'))); else start();
  return h('div.page.narrow', h('p.crumb', h('a', { href: '#/vocabulary' }, 'Vocabulary'), ' / Quiz'), h('h1.sr', 'Vocabulary quiz'), root);
}
