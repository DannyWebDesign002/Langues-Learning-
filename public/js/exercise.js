// The exercise widget and the round runner used by grammar, practice and vocabulary quizzes.
import { h, fill, rich, icon } from './dom.js';
import { checkExercise, diffWords, buildTiles, shuffle } from './check.js';
import { lang, me, ai, record, NAMES } from './store.js';
import { api } from './api.js';
import { tl, speaker } from './ui.js';
import { canListen, listen } from './speech.js';

const ACCENTS = { es: 'áéíóúñü¿¡', it: 'àèéìòù' };
export function accentKeys(input) {
  return h('div.accents', { 'aria-label': 'Accented letters', role: 'group' }, [...ACCENTS[lang()]].map((c) => h('button', {
    type: 'button', 'aria-label': `Insert ${c}`,
    onclick: () => { const { selectionStart: a, selectionEnd: b } = input; input.setRangeText(c, a, b, 'end'); input.focus(); input.dispatchEvent(new Event('input')); },
  }, c)));
}
// Speak instead of typing. Returns nothing where the browser has no speech recognition.
export function dictate(input) {
  if (!canListen) return null;
  let stop = null;
  const b = h('button.iconbtn.mic', { type: 'button', 'aria-label': 'Speak your answer', title: 'Speak your answer', 'aria-pressed': 'false', onclick: () => {
    if (stop) return stop();
    const before = input.value.trim(); b.setAttribute('aria-pressed', 'true');
    stop = listen({ onText: (t) => { if (input.readOnly || !input.isConnected) return stop?.(); input.value = `${before} ${t}`.trim(); input.dispatchEvent(new Event('input')); }, onEnd: () => { stop = null; b.setAttribute('aria-pressed', 'false'); } });
  } }, icon('mic'));
  return b;
}
export const diffLine = (from, to) => h('p.diff.tl', { lang: lang() }, diffWords(from, to).map((d) => [h(d.kind === 'gone' ? 'del' : d.kind === 'new' ? 'ins' : 'span', d.word), ' ']));

const ASK = {
  choice: 'Choose the right answer', fill: 'Fill in the missing word', build: 'Put the words in order',
  translate_to: () => `Say it in ${NAMES[lang()]}`, translate_from: 'What does this mean in English?',
};
export const solution = (x) => x.type === 'choice' ? x.answer : x.type === 'build' ? x.answer : x.type === 'fill' ? x.prompt.replace('___', x.answers[0]) : x.answers[0];

function exercise(x, { onResult, onNext, last }) {
  const target = x.type !== 'translate_from';
  const box = h('form.exercise', { onsubmit: (e) => { e.preventDefault(); state === 'done' ? onNext() : check(); } });
  let state = 'open'; let read = () => ''; let lock = () => {}; let field;
  const ask = ASK[x.type];
  const body = h('div.exbody');
  const go = h('button.btn.primary', { type: 'submit', disabled: true }, 'Check');
  const skip = h('button.btn.quiet', { type: 'button', onclick: () => finish({ ok: false, best: solution(x) }, '') }, 'Show me');
  const feedback = h('div.feedback', { 'aria-live': 'polite' });
  const ready = () => { go.disabled = !read().trim(); };

  if (x.type === 'choice') {
    let picked = '';
    const btns = shuffle(x.options).map((o) => h('button.option', { type: 'button', 'aria-pressed': 'false', onclick: () => { picked = o; btns.forEach((b) => b.setAttribute('aria-pressed', String(b.value === o))); ready(); }, value: o }, o));
    read = () => picked;
    lock = () => btns.forEach((b) => { b.disabled = true; if (b.value === x.answer) b.classList.add('right'); else if (b.value === picked) b.classList.add('wrong'); });
    body.append(h('p.prompt', rich(x.prompt), x.listen && [' ', speaker(x.listen)]), h('div.options', btns));
  } else if (x.type === 'build') {
    const bank = h('div.bank', { 'aria-label': 'Available words' }); const line = h('div.line.tl', { 'aria-label': 'Your sentence', lang: lang() });
    const move = (b) => { (b.parentNode === bank ? line : bank).append(b); ready(); };
    const words = buildTiles(x).map((w) => h('button.word.tl', { type: 'button', onclick: (e) => move(e.currentTarget) }, w));
    bank.append(...words);
    read = () => [...line.children].map((b) => b.textContent).join(' ');
    lock = () => words.forEach((b) => { b.disabled = true; });
    body.append(h('p.prompt', x.en), line, bank);
  } else {
    field = h(x.type === 'fill' ? 'input' : 'textarea', { rows: 2, class: target ? 'tl' : '', lang: target ? lang() : 'en', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Your answer', oninput: ready, onkeydown: (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!go.disabled) box.requestSubmit(); } } });
    read = () => field.value;
    lock = () => { field.readOnly = true; };
    if (x.type === 'fill') {
      const [a, b] = x.prompt.split('___');
      body.append(h('p.prompt.tl.gap', { lang: lang() }, a, field, b), h('p.muted', x.en, x.hint && [' ', h('span.hint', `(${x.hint})`)]));
    } else body.append(h('p.prompt', x.type === 'translate_from' ? [tl(x.prompt), ' ', speaker(x.prompt)] : x.prompt), field);
    if (target) body.append(h('div.keys', accentKeys(field), x.type === 'translate_to' && dictate(field)));
  }

  async function check() {
    const given = read().trim();
    if (!given || state !== 'open') return;
    const r = checkExercise(x, given);
    if (!r.ok && x.local) r.best = solution(x); // vocabulary: show the word with its article
    const canJudge = ai.configured && !r.ok && !x.local && ['translate_to', 'translate_from', 'build'].includes(x.type);
    if (!canJudge) return finish(r, given);
    // The answer may still be right in a way the list does not cover, so ask the tutor.
    state = 'checking'; go.disabled = true; skip.disabled = true; lock(); fill(feedback, h('p.muted', 'Checking with your tutor…'));
    try {
      const g = await askTutor(x, given);
      finish({ ok: g.correct, best: g.correct ? given : g.corrected || r.best, explain: g.explanation, natural: g.natural }, given);
    } catch { finish(r, given); }
  }
  function finish(r, given) {
    state = 'done'; lock();
    const title = r.ok ? (r.accent ? 'Right, but watch the accents' : 'Correct') : !given ? 'Here is the answer' : r.accent ? 'Nearly. The accent changes the word' : r.close ? 'Nearly there' : /^translate/.test(x.type) && !r.explain && !x.local ? 'Compare with this' : 'Not quite';
    const answer = x.type === 'fill' ? x.prompt.replace('___', r.best) : r.best;
    const more = h('div');
    fill(feedback, h(`div.verdict.${r.ok ? 'ok' : 'bad'}`,
      h('h3', title),
      !r.ok && given && target && ['translate_to', 'build'].includes(x.type) && diffLine(given, r.best),
      h('p.answer', target ? tl(answer) : answer, target && x.type !== 'choice' && [' ', speaker(answer)]),
      h('p', rich(r.explain || x.explain)),
      r.natural && r.natural !== r.best && h('p', h('b', 'More natural: '), target ? tl(r.natural) : r.natural),
      more,
      !r.ok && given && ai.configured && !r.explain && h('button.btn.quiet', { type: 'button', onclick: async (e) => {
        e.target.disabled = true; e.target.textContent = 'Asking…';
        try { fill(more, h('p', (await askTutor(x, given)).explanation)); e.target.remove(); } catch (err) { fill(more, h('p', err.message)); e.target.disabled = false; e.target.textContent = 'Why was mine wrong?'; }
      } }, 'Why was mine wrong?')));
    skip.remove(); go.disabled = false; go.textContent = last ? 'See results' : 'Next'; go.focus({ preventScroll: true });
    onResult(r.ok, given, r.best);
    go.scrollIntoView({ block: 'nearest' });
  }
  add2(box, h('p.ask', typeof ask === 'function' ? ask() : ask), body, feedback, h('div.actions', go, skip));
  queueMicrotask(() => field?.focus({ preventScroll: true }));
  return box;
}
const add2 = (el, ...k) => el.append(...k);
const askTutor = (x, given) => api('POST', '/api/grade', { lang: lang(), type: x.type, prompt: x.prompt || x.en, answers: x.answers || [x.answer], given });

// Runs a list of exercises one at a time inside `root`, then shows the score.
// `results` holds answers from an earlier visit, so a round can carry on; `onStep` runs after each answer.
export function runRound(root, items, { src, onFinish, onAnswer, onStep, again, results: earlier = [] }) {
  const results = earlier.map((r, i) => ({ ...r, x: items[i] }));
  const step = (i) => {
    if (i >= items.length) return finish();
    const x = items[i];
    fill(root, h('div.round',
      h('div.roundbar', { role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': String(items.length), 'aria-valuenow': String(i), 'aria-label': 'Round progress' }, items.map((_, n) => h('i', { class: n < i ? (results[n].ok ? 'ok' : 'bad') : n === i ? 'now' : '' }))),
      h('p.count', `${i + 1} of ${items.length}`),
      exercise(x, {
        last: i === items.length - 1,
        onResult: (ok, given, best) => { results.push({ x, ok, given, best }); record({ src, area: x.area, ref: x.ref, ok, ...(!ok && { q: x.prompt || x.en, given, best: x.type === 'fill' ? x.prompt.replace('___', best) : best }) }); onAnswer?.(x, ok); onStep?.(results); },
        onNext: () => step(i + 1),
      })));
  };
  const finish = () => {
    const ok = results.filter((r) => r.ok).length;
    const pct = Math.round((100 * ok) / results.length);
    const missed = results.filter((r) => !r.ok);
    const extra = onFinish?.(pct, results);
    fill(root, h('div.summary',
      h('p.score', { tabindex: '-1' }, h('b', `${ok} / ${results.length}`), h('span', pct === 100 ? 'Perfect round.' : pct >= 80 ? 'Strong work.' : pct >= 60 ? 'Good. A second round will lock it in.' : 'This one needs more practice, and that is normal.')),
      extra,
      missed.length > 0 && h('div', h('h3', 'Worth another look'), h('ul.missed', missed.map(({ x, best }) => h('li', h('p.muted', x.prompt && x.type !== 'fill' ? rich(x.prompt) : x.en), h('p', x.type === 'translate_from' ? best : tl(x.type === 'fill' ? x.prompt.replace('___', best) : best)), h('p.small', x.explain))))),
      h('div.actions', missed.length > 0 && h('button.btn', { type: 'button', onclick: () => runRound(root, missed.map((m) => m.x), { src, onAnswer, again }) }, 'Retry the ones I missed'), again && h('button.btn.primary', { type: 'button', onclick: again }, 'New round'))));
    root.querySelector('.score').focus({ preventScroll: true });
    root.scrollIntoView({ block: 'start' });
  };
  if (!items.length) return fill(root, h('p.empty', 'Nothing here yet.'));
  step(results.length);
}
export { icon };
