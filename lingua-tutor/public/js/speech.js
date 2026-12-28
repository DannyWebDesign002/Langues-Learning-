// Listening and speaking through the browser's built-in voices. No key needed.
import { state, lang as current } from './store.js';
import { toast } from './dom.js';

const CODE = { es: 'es-ES', it: 'it-IT' };
let voices = [];
const synth = window.speechSynthesis;
const refresh = () => { voices = synth?.getVoices() || []; };
refresh();
synth?.addEventListener?.('voiceschanged', refresh);

export function speak(text, lang = current()) {
  if (!synth) return toast('This browser cannot read text aloud.');
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = CODE[lang];
  u.rate = state.profile.rate;
  const match = voices.filter((v) => v.lang.replace('_', '-').startsWith(lang));
  u.voice = match.find((v) => /premium|enhanced|google/i.test(v.name)) || match.find((v) => /Mónica|Alice/.test(v.name)) || match.find((v) => v.lang.replace('_', '-') === CODE[lang]) || match[0] || null;
  if (voices.length && !match.length) toast('No voice for this language is installed on this computer, so pronunciation may sound wrong.');
  synth.speak(u);
}

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canListen = !!Recognition;
export function listen({ onText, onEnd, lang = current() }) {
  const r = new Recognition();
  r.lang = CODE[lang];
  r.interimResults = true;
  r.continuous = true;
  r.onresult = (e) => onText([...e.results].map((x) => x[0].transcript).join(' ').replace(/\s+/g, ' ').trim());
  r.onerror = (e) => {
    if (e.error === 'not-allowed') toast('Microphone access is blocked. Allow it in your browser\'s site settings.');
    else if (e.error !== 'aborted' && e.error !== 'no-speech') toast('Could not hear you. Check your microphone and connection.');
  };
  r.onend = onEnd;
  r.start();
  return () => r.stop();
}
