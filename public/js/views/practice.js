import { h, fill, plural, plate } from '../dom.js';
import { me, lang, lessons, ai, record, remember, weak, save, markToday, todayDone, NAMES } from '../store.js';
import { api } from '../api.js';
import { page, tl, speaker, failure, atOrBelow } from '../ui.js';
import { AREA_NAMES, dayKey, exercisePool, openMistakes, pickRound, LEVELS } from '../stats.js';
import { accentKeys, dictate, diffLine, runRound } from '../exercise.js';
import { basicsRound } from './basics.js';
import { dailyRandom } from '../daily.js';
import { todayLinks } from './today.js';

// [name, description, icon]
const MODES = {
  mixed: ['Mixed round', 'Ten questions picked for your level and weak spots'],
  translate_to: [() => `English into ${NAMES[lang()]}`, 'Say it yourself, the best test of all', 'translate'],
  translate_from: [() => `${NAMES[lang()]} into English`, 'Check that you really understand', 'read'],
  fill: ['Missing words', 'Complete the sentence', 'edit'],
  conjugation: ['Verb forms', 'Choose the right conjugation', 'verbs'],
  build: ['Build a sentence', 'Put the words in order', 'build'],
  grammar: ['Grammar quiz', 'Questions from the lessons at your level', 'book'],
  basics: ['Numbers and signs', 'Numbers by ear, sums, symbols and units', 'numbers'],
};
const label = (k) => (typeof MODES[k][0] === 'function' ? MODES[k][0]() : MODES[k][0]);

export function practice() {
  const m = me(); const missed = openMistakes(m.log).filter((r) => !r.startsWith('card:') && !r.startsWith('ai')).length;
  const link = (href, t, d, ic) => h('a', { href, class: ic ? 'withplate' : '' }, ic && plate(ic), h('b', t), h('span', d));
  const sc = lessons().scenarios.filter((s) => atOrBelow(s.level)).sort((a, b) => LEVELS.indexOf(b.level) - LEVELS.indexOf(a.level));
  return page('Practice', `Everything here is matched to your ${NAMES[lang()]} level, ${m.level}. Each answer is explained.`,
    h('div.actions', h('a.btn.primary', { href: '#/practice/round/mixed' }, 'Start a mixed round'), missed > 0 && h('a.btn', { href: '#/practice/round/mistakes' }, `Fix ${plural(missed, 'past mistake')}`)),
    todayLinks(),
    h('section', h('h2', 'Choose a skill'), h('div.linklist', Object.keys(MODES).slice(1).map((k) => link(`#/practice/round/${k}`, label(k), MODES[k][1], MODES[k][2])),
      ai.configured && link('#/practice/round/fresh', 'Fresh from your tutor', 'New questions written by AI for your weak spots', 'fresh'))),
    h('section', h('h2', 'Real-life situations'), h('p.muted', 'Read what someone says to you, then answer in your own words.'),
      h('div.linklist', sc.map((s) => { const done = m.log.some((e) => e.ref === s.id && e.ok); return link(`#/practice/scenario/${s.id}`, s.title, `${s.level}${done ? ', done' : ''}. ${s.setup}`); }))));
}

export function round(mode) {
  const root = h('div'); const m = me();
  const area = mode.startsWith('area-') && AREA_NAMES[mode.slice(5)] ? mode.slice(5) : null;
  const title = area ? AREA_NAMES[area] : mode === 'mistakes' ? 'Past mistakes' : mode === 'fresh' ? 'Fresh from your tutor' : mode === 'daily' ? 'Questions of the day' : mode === 'test' ? 'Test of the day' : mode === 'focus' ? 'Your weak spots' : MODES[mode] ? label(mode) : null;
  if (!title) return page('Round not found', null, h('a.btn', { href: '#/practice' }, 'All practice'));
  remember(title);
  const rounds = (m.rounds ||= {});
  const today = mode === 'daily' || mode === 'test';
  const start = async (_, fromStart) => {
    const pool = exercisePool(lessons());
    // Unfinished rounds are kept for a week, so leaving halfway loses nothing. Daily ones last until midnight.
    for (const [k, r] of Object.entries(rounds)) if (Date.now() - r.t > 7 * 86_400_000) delete rounds[k];
    const kept = !fromStart && rounds[mode];
    if (kept && kept.results.length && (!today || kept.day === dayKey())) {
      const by = new Map(pool.map((x) => [x.ref, x])); const items = kept.refs.map((r) => by.get(r));
      if (items.every(Boolean)) return play(items, kept.results);
    }
    const opts = { level: m.level, log: m.log, focus: m.difficulties };
    let items;
    if (mode === 'basics') items = basicsRound();
    else if (mode === 'daily') items = pickRound(pool, { ...opts, random: dailyRandom(`${lang()}:daily`) });
    else if (mode === 'test') items = pickRound(pool.filter((x) => x.ref.includes('#q')), { ...opts, random: dailyRandom(`${lang()}:test`) });
    else if (mode === 'fresh') {
      fill(root, h('p.notice', { role: 'status' }, 'Your tutor is writing new questions. This can take up to half a minute…'));
      try { items = (await api('POST', '/api/generate', { lang: lang(), weak: weak(), areas: weak().slice(0, 4) })).map((x) => ({ ...x, ref: `ai${Date.now()}${Math.random()}` })); }
      catch (e) { return fill(root, failure(e, start)); }
    } else if (mode === 'mistakes') { const open = new Set(openMistakes(m.log)); items = pool.filter((x) => open.has(x.ref)).slice(-10); }
    else if (area) {
      items = pickRound(pool.filter((x) => x.area === area), opts);
      // Nothing at this level yet: use the easiest available instead of an empty page.
      if (!items.length) items = pool.filter((x) => x.area === area).sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level)).slice(0, 10);
    } else if (mode === 'focus') { const w = weak(); items = pickRound(pool.filter((x) => w.includes(x.area)), opts); if (items.length < 5) items = pickRound(pool, opts); }
    else items = pickRound(pool, { ...opts, skill: mode === 'mixed' ? null : mode });
    if (!root.isConnected && mode === 'fresh') return;
    if (!items.length) return fill(root, h('div.empty', h('p', mode === 'mistakes' ? 'No open mistakes. Everything you missed has been put right.' : 'No questions here for your level yet.'), h('a.btn', { href: '#/practice' }, 'All practice')));
    play(items, []);
  };
  const play = (items, results) => {
    const keep = items.every((x) => x.ref && !x.ref.startsWith('ai'));
    runRound(root, items, {
      src: 'practice', again: today ? null : start, results,
      onStep: (r) => { if (keep) { rounds[mode] = { t: Date.now(), day: dayKey(), refs: items.map((x) => x.ref), results: r.map(({ ok, given, best }) => ({ ok, given, best })) }; save(); } },
      onFinish: (pct) => { delete rounds[mode]; if (today) markToday(mode, pct); save(); return today && h('p', 'New questions arrive tomorrow. ', h('a', { href: '#/practice' }, 'Keep practising')); },
    });
    if (results.length) root.prepend(h('p.resume', `Picking up at question ${results.length + 1}. `, h('button.link', { type: 'button', onclick: () => { delete rounds[mode]; save(); start(null, true); } }, 'Start again')));
  };
  if (today && todayDone()[mode] !== undefined && !rounds[mode]) fill(root, h('div.summary', h('p.score', h('b', `${todayDone()[mode]}%`), h('span', 'Done for today. New questions arrive at midnight.')), h('div.actions', h('button.btn', { type: 'button', onclick: () => start() }, 'Do it again'), h('a.btn.primary', { href: '#/practice/round/mixed' }, 'Start a mixed round'))));
  else start();
  return h('div.page.narrow', h('p.crumb', h('a', { href: '#/practice' }, 'Practice'), ` / ${title}`), h('h1.sr', title), root);
}

export function scenario(id) {
  const s = lessons().scenarios.find((x) => x.id === id);
  if (!s) return page('Situation not found', null, h('a.btn', { href: '#/practice' }, 'All practice'));
  remember(s.title);
  const finished = (ok) => { record({ src: 'scenario', ref: s.id, ok }); markToday('chat', true); };
  const out = h('div', { 'aria-live': 'polite' }); const goals = h('ul.goals', s.goals.map((g) => h('li', g)));
  const input = h('textarea.tl', { rows: 4, lang: lang(), id: 'sc', maxlength: '1500', oninput: () => { btn.disabled = !input.value.trim(); } });
  const btn = h('button.btn.primary', { type: 'submit', disabled: true }, 'Check my reply');
  const model = () => h('details', { open: !ai.configured }, h('summary', 'One good answer'), h('p', tl(s.model), ' ', speaker(s.model)), h('p.muted', s.model_en));
  const check = async (e) => {
    e?.preventDefault(); const given = input.value.trim(); if (!given) return;
    if (!ai.configured) {
      const boxes = s.goals.map((g) => h('input', { type: 'checkbox' }));
      return fill(out, h('div.verdict.ok', h('h3', 'Compare your reply'), model(), h('p', 'Which goals did you manage?'), s.goals.map((g, i) => h('label.check', boxes[i], g)), h('button.btn', { type: 'button', onclick: (ev) => { finished(boxes.every((b) => b.checked)); ev.target.replaceWith(h('p', 'Saved.')); } }, 'Save result')));
    }
    btn.disabled = true; btn.textContent = 'Reading your reply…';
    try {
      const r = await api('POST', '/api/scenario', { lang: lang(), id: s.id, given });
      const met = r.goals.every((g) => g.met);
      record({ src: 'scenario', ref: s.id, ok: met, ...(!met && { q: s.line, given, best: s.model }) });
      markToday('chat', true);
      r.mistakes.forEach((x) => record({ src: 'chat-slip', area: x.area, ok: false, q: given, best: r.corrected }));
      fill(goals, r.goals.map((g) => h('li', { class: g.met ? 'met' : 'unmet' }, g.goal, h('span.sr', g.met ? ' (done)' : ' (not yet)'))));
      fill(out, h(`div.verdict.${met ? 'ok' : 'bad'}`, h('h3', met ? 'That would work in real life' : 'Nearly. Something is missing'), h('p', r.feedback), r.mistakes.length > 0 && [diffLine(given, r.corrected), h('ul', r.mistakes.map((x) => h('li', tl(x.wrong, 'del'), ' ', tl(x.right, 'ins'), h('p', x.why))))], r.natural && h('p', h('b', 'More natural: '), tl(r.natural), ' ', speaker(r.natural)), model(), h('a.btn', { href: '#/practice' }, 'More situations')));
    } catch (err) { fill(out, failure(err, check), model()); }
    btn.disabled = false; btn.textContent = 'Check again';
  };
  return h('div.page.narrow', h('p.crumb', h('a', { href: '#/practice' }, 'Practice'), ` / ${s.level}`), h('header.pagehead', h('h1', s.title), h('p.lede', s.setup)),
    h('blockquote.line', tl(s.line), ' ', speaker(s.line), h('details', h('summary', 'Show English'), s.line_en)), h('h2', 'Your goals'), goals,
    s.useful?.length > 0 && h('details', h('summary', 'Useful words'), h('ul', s.useful.map((u) => h('li', tl(u.text), `: ${u.en}`)))),
    h('form.scform', { onsubmit: check }, h('label', { for: 'sc' }, 'Your reply'), input, h('div.keys', accentKeys(input), dictate(input)), btn), out);
}
