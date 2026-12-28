import { h, fill } from '../dom.js';
import { state, ai, me, lang, save, NAMES, PARTNER } from '../store.js';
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
      h('details', { open: !ai.configured }, h('summary', 'How to set up or change the key'), h('ol', h('li', 'Create a key at ', h('a', { href: 'https://openrouter.ai/keys', target: '_blank', rel: 'noopener' }, 'openrouter.ai/keys'), ' and add a little credit.'), h('li', 'In the lingua-tutor folder, copy the file ', h('code', '.env.example'), ' and name the copy ', h('code', '.env'), '.'), h('li', 'Paste your key after ', h('code', 'OPENROUTER_API_KEY='), ' and save.'), h('li', 'Stop the tutor and start it again.')), h('p', 'Conversation costs a little per message. To spend about 20 times less, with less careful corrections, add the line ', h('code', 'AI_MODEL=anthropic/claude-haiku-5.5'), ' to the same file.'), h('p.muted', 'The key stays on this computer and is never sent to the web page.'))),
    h('section', h('h2', 'Your data'), h('p', 'Progress is stored in the ', h('code', 'data'), ' folder on this computer. What you write in chat, scenarios and AI-checked answers is sent to the AI service. The microphone uses your browser\'s own speech service.'),
      h('button.btn', { type: 'button', onclick: () => { const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })), download: 'lingua-tutor-progress.json' }); a.click(); URL.revokeObjectURL(a.href); } }, 'Download a copy of my progress')));
}
