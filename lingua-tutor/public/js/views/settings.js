import { h, toast } from '../dom.js';
import { state, ai, me, lang, save, flush, NAMES, PARTNER } from '../store.js';
import { api } from '../api.js';
import { page, chips, multiChips, levelPicker, INTERESTS } from '../ui.js';
import { AREA_NAMES } from '../stats.js';
import { speak } from '../speech.js';

export function settings() {
  const p = state.profile; const out = h('p', { role: 'status' });
  const row = (title, note, control) => h('fieldset', h('legend', title), note && h('p.muted', note), control);
  const name = h('input', { type: 'text', maxlength: '40', value: p.name, 'aria-label': 'Your name', oninput: (e) => { p.name = e.target.value.trim(); save(); } });
  const test = h('button.btn', { type: 'button', onclick: async () => { test.disabled = true; out.textContent = 'Testing…'; try { await api('POST', '/api/ai/test'); out.textContent = 'It works. Your tutor is ready to talk.'; } catch (e) { out.textContent = e.message; } test.disabled = false; } }, 'Test the connection');
  return page('Settings', 'Changes save as you make them.',
    h('section', h('h2', 'You'), row('Name', null, name), row('Daily goal', 'Counts answers, flashcards and chat messages, for each language.', chips([[10, '10, light'], [20, '20, steady'], [40, '40, serious'], [80, '80, intense']], p.goal, (v) => { p.goal = v; save(); }, 'Daily goal')),
      row('Topics you enjoy', 'Your conversation partner brings these up.', multiChips(INTERESTS.map((i) => [i, i]), p.interests, (v) => { p.interests = v; save(); }, 'Topics you enjoy'))),
    h('section', h('h2', `Your ${NAMES[lang()]}`), row('Level', 'Sets the difficulty of lessons, practice and conversation.', levelPicker()), row('What you find difficult', 'You will meet these more often in practice and chat.', multiChips(Object.entries(AREA_NAMES), me().difficulties, (v) => { me().difficulties = v; save(); }, 'Difficult areas'))),
    h('section', h('h2', 'Conversation'), row('Corrections', `${PARTNER[lang()]} always replies to what you said first.`, chips([['each', 'Show after each message'], ['end', 'Keep folded until I ask']], p.corrections, (v) => { p.corrections = v; save(); }, 'Corrections')), row('English under replies', null, chips([[false, 'Hidden until I ask'], [true, 'Always shown']], p.showEnglish, (v) => { p.showEnglish = v; save(); }, 'English translation')), row('Speaking speed', null, chips([[0.65, 'Slow'], [0.9, 'Relaxed'], [1, 'Natural']], p.rate, (v) => { p.rate = v; save(); speak(lang() === 'es' ? '¿Qué tal? Así hablo yo.' : 'Come va? Io parlo così.'); }, 'Speaking speed'))),
    h('section', h('h2', 'AI connection'), h('p', ai.configured ? `Connected through ${ai.service}, using ${ai.model}.` : 'Not connected yet. Lessons, phrases, flashcards and practice work without it; conversation needs it.'),
      ai.configured && [test, out],
      ai.local ? keyForm() : envSteps()),
    h('section', h('h2', 'Your data'), h('p', ai.local ? 'Progress and chats are stored in this browser only. Clearing its data erases them, and other devices start empty, so download a copy now and then.' : ['Progress is stored in the ', h('code', 'data'), ' folder on this computer.'], ' What you write in chat, scenarios and AI-checked answers is sent to the AI service. The microphone uses your browser\'s own speech service.'),
      h('div.actions', h('button.btn', { type: 'button', onclick: () => { const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })), download: 'lingua-tutor-progress.json' }); a.click(); URL.revokeObjectURL(a.href); } }, 'Download a copy of my progress'), restore())));
}

const link = (href, text) => h('a', { href, target: '_blank', rel: 'noopener' }, text);
// With the server: the key lives in the .env file.
const envSteps = () => h('details', { open: !ai.configured }, h('summary', 'How to set up or change the key'), h('ol', h('li', 'Create a key at ', h('a', { href: 'https://openrouter.ai/keys', target: '_blank', rel: 'noopener' }, 'openrouter.ai/keys'), ' and add a little credit.'), h('li', 'In the lingua-tutor folder, copy the file ', h('code', '.env.example'), ' and name the copy ', h('code', '.env'), '.'), h('li', 'Paste your key after ', h('code', 'OPENROUTER_API_KEY='), ' and save.'), h('li', 'Stop the tutor and start it again.')), h('p', 'Conversation costs a little per message. To spend about 20 times less, with less careful corrections, add the line ', h('code', 'AI_MODEL=anthropic/claude-haiku-5.5'), ' to the same file.'), h('p.muted', 'The key stays on this computer and is never sent to the web page.'));

// Single-file version: the learner pastes their own key, and it stays in this browser.
function keyForm() {
  const key = h('input', { type: 'password', id: 'ai-key', autocomplete: 'off', spellcheck: 'false', placeholder: ai.configured ? 'Saved. Paste a new one to replace it' : 'sk-or-…' });
  const model = h('input', { type: 'text', id: 'ai-model', autocomplete: 'off', spellcheck: 'false', value: ai.model });
  const put = async (body) => { await api('PUT', '/api/ai', body); await flush(); location.reload(); };
  return h('details', { open: !ai.configured }, h('summary', 'Set up or change the key'),
    h('form.addform', { onsubmit: (e) => { e.preventDefault(); if (!key.value.trim()) return toast('Paste your key first.'); put({ key: key.value.trim(), model: model.value.trim() }).catch((x) => toast(x.message)); } },
      h('p', 'Create a key at ', link('https://openrouter.ai/keys', 'openrouter.ai/keys'), ', give it a small spending limit, and add a little credit.'),
      h('div.field', h('label', { for: 'ai-key' }, 'OpenRouter key'), key),
      h('div.field', h('label', { for: 'ai-model' }, 'Model'), model, h('p.small', 'For about 20 times less cost, with less careful corrections: ', h('code', 'anthropic/claude-haiku-5.5'))),
      h('div.actions', h('button.btn.primary', { type: 'submit' }, 'Save key'), ai.configured && h('button.btn', { type: 'button', onclick: () => put({}) }, 'Remove key')),
      h('p.muted', 'The key is kept in this browser and sent only to OpenRouter. Do not save it on a shared computer. Other pages on the same web address, such as your other GitHub Pages sites, could read it.')));
}

function restore() {
  const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, 'aria-label': 'Progress file', onchange: async () => {
    try {
      const v = JSON.parse(await file.files[0].text());
      if (!v.profile || !Array.isArray(v.es?.cards) || !Array.isArray(v.it?.cards)) throw 0;
      if (!confirm('Replace the progress here with the copy in this file?')) return;
      Object.assign(state, { profile: v.profile, es: v.es, it: v.it }); save(); await flush(); location.reload();
    } catch { toast('That is not a progress file from this tutor.'); }
    file.value = '';
  } });
  return [h('button.btn', { type: 'button', onclick: () => file.click() }, 'Load a copy'), file];
}
