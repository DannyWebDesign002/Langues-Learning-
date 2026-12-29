import { h, fill, icon, toast } from '../dom.js';
import { state, ai, save, flush, savedAt } from '../store.js';
import { page } from '../ui.js';
import { listSaves, addSave, removeSave, looksRight } from '../saves.js';

const when = (t) => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const summary = (d) => ['es', 'it'].map((l) => `${l === 'es' ? 'Spanish' : 'Italian'} ${d[l].level}, ${d[l].cards.length} words, ${Object.keys(d[l].lessons).length} lessons`).join('. ');

async function putBack(data) {
  Object.assign(state, { profile: data.profile, es: data.es, it: data.it });
  save(); await flush(); location.reload();
}
// Phones open their share sheet (Files, Messages, email); computers download.
async function toFile() {
  const name = `lingua-tutor-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([JSON.stringify(state)], name, { type: 'application/json' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Lingua Tutor progress' }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(file); const a = h('a', { href: url, download: name, hidden: true });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000); // Safari on iPhone still needs the link after the click
}

export function saves() {
  const list = h('div'); const auto = h('p', { role: 'status' });
  const status = () => fill(auto, icon('review'), savedAt() ? ` Saved automatically at ${new Date(savedAt()).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}.` : ' Every answer is saved automatically.');
  const draw = () => {
    const all = listSaves();
    fill(list, all.length ? h('ul.pastlist.saves', all.map((s) => h('li', h('div', h('b', s.name), h('span', `${when(s.t)}. ${summary(s.data)}`)),
      h('button.btn', { type: 'button', onclick: () => { if (confirm(`Go back to "${s.name}"? What you have done since then will be replaced.`)) putBack(s.data); } }, 'Restore'),
      !s.auto && h('button.iconbtn', { type: 'button', 'aria-label': `Delete save point: ${s.name}`, onclick: () => { if (confirm(`Delete the save point "${s.name}"?`)) { removeSave(s.id); draw(); } } }, icon('trash'))))) : h('p.empty', 'No save points yet.'));
  };
  const name = h('input', { type: 'text', id: 'savename', maxlength: '40', placeholder: 'Before my trip' });
  const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, 'aria-label': 'Progress file', onchange: async () => {
    let v = null; try { v = JSON.parse(await file.files[0].text()); } catch { /* handled below */ }
    file.value = '';
    if (!looksRight(v)) return toast('That is not a progress file from this tutor.');
    if (confirm('Replace the progress here with the copy in this file?')) putBack(v);
  } });
  draw(); status();
  const el = page('Save progress', 'Your work saves itself. Here you can also keep points to go back to, or move to another device.',
    h('div.notice.autosave', auto, h('p.muted', ai.local ? 'It stays in this browser. Clearing the browser\'s data erases it, so keep a file as well.' : 'It is kept in the data folder on this computer.')),
    h('section', h('h2', 'Save points'),
      h('form.inline', { onsubmit: (e) => { e.preventDefault(); try { addSave(name.value.trim() || `Saved ${when(Date.now())}`, state); name.value = ''; toast('Save point added'); draw(); } catch (x) { toast(x.message); } } }, h('label', { for: 'savename' }, 'Name (optional)'), name, h('button.btn.primary', { type: 'submit' }, icon('save'), 'Save now')),
      h('p.muted', 'Up to 5, kept in this browser. The tutor also keeps one from the start of each day you study.'), list),
    h('section', h('h2', 'Move to another device'), h('p.muted', 'Save to a file here, send it to your other device, then load it there. The file holds your progress, words and settings. Chats and your AI key are not in it.'),
      h('div.actions', h('button.btn', { type: 'button', onclick: toFile }, 'Save to a file'), h('button.btn', { type: 'button', onclick: () => file.click() }, 'Load a file'), file)));
  addEventListener('progress-saved', status);
  el.cleanup = () => removeEventListener('progress-saved', status);
  return el;
}
