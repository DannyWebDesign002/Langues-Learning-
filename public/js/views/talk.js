import { h, fill, icon, plural, toast, tile } from '../dom.js';
import { state, ai, lang, lessons, me, markToday, record, remember, save, weak, NAMES, PARTNER } from '../store.js';
import { api } from '../api.js';
import { page, tl, speaker, saver, failure, aiNeeded, atOrBelow, INTERESTS, TOPIC_ICONS } from '../ui.js';
import { ofTheDay, CHAT_IDEAS } from '../daily.js';
import { todayScene } from './today.js';
import { accentKeys, diffLine } from '../exercise.js';
import { canListen, listen, speak, stopSpeaking } from '../speech.js';
import { AREA_NAMES } from '../stats.js';

// Without a key you can still answer a friend or a waiter and compare with a model reply.
function offline() {
  const list = lessons().scenarios.filter((s) => atOrBelow(s.level)); const day = todayScene();
  const link = (s) => h('a', { href: `#/practice/scenario/${s.id}` }, h('b', s.title), h('span', s.setup));
  const friends = list.filter((s) => s.topic === 'friends');
  return [h('section', h('h2', 'Conversation of the day'), h('p.muted', 'No key needed: reply in your own words, then compare with a good answer.'), h('div.linklist', link(day))),
    friends.length > 0 && h('section', h('h2', 'Casual conversation with a friend'), h('div.linklist', friends.map(link))),
    h('section', h('h2', 'Other situations'), h('div.linklist', list.filter((s) => s.topic !== 'friends' && s !== day).map(link)))];
}

export function talk() {
  const name = PARTNER[lang()];
  if (!ai.configured) return page('Talk', `Real conversation in ${NAMES[lang()]} with ${name}, your AI partner.`, aiNeeded('Conversation'), offline());
  const note = h('div', { 'aria-live': 'polite' });
  let busy = false;
  const start = async (body) => {
    if (busy) return;
    busy = true; fill(note, h('p.notice', `${name} is joining…`)); note.scrollIntoView({ block: 'nearest' });
    try { const c = await api('POST', '/api/chats', { lang: lang(), weak: weak(), ...body }); location.hash = `/talk/${c.id}`; }
    catch (e) { fill(note, failure(e, () => start(body))); }
    busy = false;
  };
  const mine = state.profile.interests;
  const topics = ['General conversation', ...mine, ...INTERESTS.filter((i) => !mine.includes(i))];
  const own = h('input', { type: 'text', maxlength: '120', id: 'own', placeholder: 'My weekend plans' });
  const past = h('div', h('p.muted', 'Loading…'));
  const plays = lessons().scenarios.filter((s) => atOrBelow(s.level)).slice(-6).reverse();
  const listPast = () => api('GET', `/api/chats?lang=${lang()}`).then((list) => fill(past, list.length ? h('ul.pastlist', list.map((c) => h('li', h('a', { href: `#/talk/${c.id}` }, h('b', c.topic), h('span', `${plural(c.turns, 'message')}, ${new Date(c.updated).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`)),
    h('button.iconbtn', { type: 'button', 'aria-label': `Delete conversation: ${c.topic}`, onclick: async () => { if (!confirm(`Delete the conversation "${c.topic}"? This cannot be undone.`)) return; await api('DELETE', `/api/chats/${c.id}`); if (me().last?.hash === `#/talk/${c.id}`) { me().last = null; save(); } listPast(); } }, icon('trash'))))) : h('p.empty', 'Your conversations will be kept here so you can pick them up again.'))).catch((e) => fill(past, failure(e, listPast)));
  listPast();
  return page('Talk', `Chat with ${name}, an AI partner who speaks at your level, keeps the conversation going and helps you fix mistakes after you have had your say.`,
    note,
    h('section', h('h2', 'Ideas for today'), h('div.topicgrid', ofTheDay(CHAT_IDEAS, `${lang()}:ideas`, 4).map((t) => h('button', { type: 'button', onclick: () => start({ topic: t }) }, icon('fresh'), t)))),
    h('section', h('h2', 'Pick a topic'), h('div.topicgrid', topics.map((t) => h('button', { type: 'button', onclick: () => start({ topic: t }) }, icon(TOPIC_ICONS[t] || 'talk'), t))),
      h('form.inline', { onsubmit: (e) => { e.preventDefault(); if (own.value.trim()) start({ topic: own.value.trim() }); } }, h('label', { for: 'own' }, 'Or something else'), own, h('button.btn', { type: 'submit' }, 'Start'))),
    h('section', h('h2', 'Act out a situation'), h('div.linklist', plays.map((s) => h('button', { type: 'button', onclick: () => start({ topic: s.title, scenarioId: s.id }) }, h('b', s.title), h('span', s.setup))))),
    h('section', h('h2', 'Earlier conversations'), past));
}

export function chat(id) {
  const name = PARTNER[lang()];
  const root = h('div.chat'); const log = h('div.chatlog', { role: 'log', 'aria-label': 'Conversation' });
  let conv = null; let sending = false; let stop = null; let retry = false; let live = true;
  const showEn = () => state.profile.showEnglish;
  const atEnd = state.profile.corrections === 'end';

  const input = h('textarea.tl', { rows: 2, lang: lang(), 'aria-label': 'Your message', placeholder: lang() === 'es' ? 'Escribe o habla…' : 'Scrivi o parla…', maxlength: '2000', oninput: () => { sendBtn.disabled = sending || !input.value.trim(); }, onkeydown: (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } } });
  const sendBtn = h('button.btn.primary', { type: 'submit', disabled: true }, icon('send'), h('span.label', 'Send'));
  const mic = canListen && h('button.iconbtn.mic', { type: 'button', 'aria-label': 'Speak your message', 'aria-pressed': 'false', title: 'Speak your message', onclick: () => {
    if (stop) return stop();
    stopSpeaking();
    const before = input.value.trim();
    stop = listen({ onText: (t) => { input.value = `${before} ${t}`.trim(); input.dispatchEvent(new Event('input')); }, onEnd: () => { stop = null; mic.setAttribute('aria-pressed', 'false'); } });
    mic.setAttribute('aria-pressed', 'true');
  } }, icon('mic'));
  const hintBox = h('div.hintbox', { 'aria-live': 'polite' });
  const hintBtn = h('button.btn.quiet', { type: 'button', onclick: async () => {
    hintBtn.disabled = true; fill(hintBox, h('p.muted', 'Thinking of a nudge…'));
    try {
      const t = await api('POST', `/api/chats/${id}/hint`, { weak: weak() });
      fill(hintBox, h('p', t.idea), h('p', h('b', 'Start with: '), tl(t.starter)), h('p', t.words.map((w, i) => [i > 0 && ', ', tl(w.text), ` (${w.en})`])));
    } catch (e) { fill(hintBox, h('p', e.message)); }
    hintBtn.disabled = false; toEnd();
  } }, icon('hint'), 'Help me answer');

  const correction = (m) => {
    const c = m.correction;
    return h('div.correction',
      h('h3', 'Polish this one'),
      h('dl', h('dt', 'You wrote'), h('dd.tl', { lang: lang() }, m.text), h('dt', 'Corrected'), h('dd', diffLine(m.text, c.corrected), speaker(c.corrected)), c.natural && c.natural !== c.corrected && [h('dt', 'More natural'), h('dd', tl(c.natural), ' ', speaker(c.natural))]),
      h('ul', c.mistakes.map((x) => h('li', h('p', tl(x.wrong, 'del'), ' ', tl(x.right, 'ins')), h('p', x.why)))),
      c.encouragement && h('p.cheer', c.encouragement),
      h('button.btn', { type: 'button', onclick: () => { retry = true; input.value = ''; input.placeholder = 'Say it again in your own words…'; input.focus(); } }, 'Try it again'));
  };
  const bubble = (m) => {
    if (m.role === 'user') return h('div.turn.mine', h('div.bubble.tl', { lang: lang() }, m.text), m.correction && (atEnd ? h('details', h('summary', plural(m.correction.mistakes.length, 'thing') + ' to polish'), correction(m)) : correction(m)), m.natural && h('p.nicely', 'Correct. A native might say: ', tl(m.natural)));
    const en = h('p.en', { hidden: !showEn() }, m.en);
    return h('div.turn.theirs', h('div.bubble', tl(m.text, 'p'), en, h('div.tools', speaker(m.text), h('button.link', { type: 'button', onclick: (e) => { en.hidden = !en.hidden; e.target.textContent = en.hidden ? 'Show English' : 'Hide English'; } }, showEn() ? 'Hide English' : 'Show English'))),
      m.words?.length > 0 && h('div.words', m.words.map((w) => h('span.wordchip', tl(w.text), ` ${w.en}`, saver({ ...w, topic: 'from chats' })))));
  };
  const toEnd = () => requestAnimationFrame(() => window.scrollTo(0, document.documentElement.scrollHeight));

  async function send() {
    const text = input.value.trim();
    if (!text || sending || !conv) return;
    stop?.();
    sending = true; sendBtn.disabled = true; hintBtn.disabled = true;
    const pending = h('div.turn.mine', h('div.bubble.tl', { lang: lang() }, text));
    const typing = h('div.turn.theirs', h('div.bubble.typing', { 'aria-label': `${name} is typing` }, h('i'), h('i'), h('i')));
    log.append(pending, typing); input.value = ''; fill(hintBox); toEnd();
    try {
      const { mine, reply } = await api('POST', `/api/chats/${id}/messages`, { text, retry, weak: weak() });
      retry = false; input.placeholder = '';
      record({ src: 'chat', ok: !mine.correction }); markToday('chat', true);
      for (const x of mine.correction?.mistakes || []) record({ src: 'chat-slip', area: x.area, ok: false, q: text, best: mine.correction.corrected });
      if (!live) return;
      conv.messages.push(mine, reply);
      const said = bubble(mine); said.classList.add('settled'); // already on screen: only the correction fades in
      pending.replaceWith(said); typing.replaceWith(bubble(reply));
      if (autoplay.checked) speak(reply.text);
      toEnd();
    } catch (e) {
      if (!live) return;
      // Nothing was stored, so give the text back.
      pending.remove(); typing.remove(); if (!input.value) input.value = text; toast(e.message);
    } finally { sending = false; hintBtn.disabled = false; sendBtn.disabled = !input.value.trim(); }
  }
  const autoplay = h('input', { type: 'checkbox', checked: localStorage.getItem('autoplay') === '1', onchange: (e) => localStorage.setItem('autoplay', e.target.checked ? '1' : '0') });
  const review = () => {
    const all = conv.messages.filter((m) => m.correction);
    const areas = {}; all.forEach((m) => m.correction.mistakes.forEach((x) => { areas[x.area] = (areas[x.area] || 0) + 1; }));
    const top = Object.entries(areas).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const d = h('dialog.sheet', h('button.iconbtn.x', { type: 'button', 'aria-label': 'Close', onclick: () => d.close() }, icon('close')), h('h2', 'Review of this conversation'),
      all.length ? [top.length > 0 && h('p', 'Most to gain from: ', top.map(([a], i) => [i > 0 && ', ', h('a', { href: `#/practice/round/area-${a}`, onclick: () => d.close() }, AREA_NAMES[a])]), '.'), all.map((m) => { const c = correction(m); c.querySelector('button.btn')?.remove(); return c; })] : h('p', conv.messages.some((m) => m.role === 'user') ? 'No mistakes so far. Try longer sentences or a harder topic.' : 'Say something first, then come back here.'));
    d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal();
  };

  const loadConv = () => api('GET', `/api/chats/${id}`).then((c) => {
    if (!live) return;
    if (c.lang !== lang()) { location.hash = '/talk'; return; }
    conv = c; remember(`${c.topic} with ${name}`);
    fill(root,
      h('header.chathead', h('a.iconbtn', { href: '#/talk', 'aria-label': 'All conversations', title: 'All conversations' }, icon('back')), tile(lang(), 0, 'done'), h('div', h('h1', name), h('p', `${c.topic}. AI partner, level ${me().level}`)), h('label.check', autoplay, 'Read aloud'), h('button.btn', { type: 'button', onclick: review }, icon('review'), h('span.label', 'Review'))),
      log, h('form.composer', { onsubmit: (e) => { e.preventDefault(); send(); } }, hintBox, h('div.row', input, mic, sendBtn), !canListen && matchMedia('(pointer: coarse)').matches && h('p.small', 'To speak, use the microphone key on your keyboard.'), h('div.under', accentKeys(input), hintBtn)));
    fill(log, c.messages.map(bubble)); requestAnimationFrame(() => log.classList.add('ready')); if (c.messages.length > 1) toEnd();
    if (c.messages.length === 1 && autoplay.checked) speak(c.messages[0].text);
  }).catch((e) => fill(root, failure(e, e.status === 404 ? null : loadConv), h('a.btn', { href: '#/talk' }, 'All conversations')));
  fill(root, h('p.muted', 'Opening conversation…'));
  loadConv();
  root.cleanup = () => { live = false; stop?.(); };
  return root;
}
