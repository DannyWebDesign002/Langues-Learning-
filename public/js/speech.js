// Listening and speaking through the browser's built-in voices. No key needed.
import { state, lang as current } from './store.js';
import { toast } from './dom.js';

const CODE = { es: 'es-ES', it: 'it-IT' };
const synth = window.speechSynthesis;
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const ANDROID = /Android/.test(navigator.userAgent);
export const PHONE = IOS || ANDROID;
export const canSpeak = !!synth && !!window.SpeechSynthesisUtterance;
const NO_SPEECH = 'This browser cannot read text aloud. Open this page in Safari or Chrome instead of inside another app.';
const NO_SOUND = IOS
  ? 'No sound? Turn off Silent Mode, turn the volume up, then tap again.'
  : ANDROID ? 'No sound? Turn up the media volume, and check that Spanish and Italian voices are installed under Text-to-speech in your phone\'s settings.'
    : 'No sound? Check the volume, then try again. Another browser may have better voices.';

let voices = [];
const refresh = () => { voices = synth?.getVoices() || []; };
refresh();
synth?.addEventListener?.('voiceschanged', refresh);

// On iPhone this asks for media-style playback, which is less likely to be muted than an alert sound.
const session = (type) => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch { /* not supported */ } };

// Texting shorthand is read out as the words it stands for.
const SHORT = { es: { xq: 'porque', tqm: 'te quiero mucho', ntp: 'no te preocupes' }, it: { cmq: 'comunque', tvb: 'ti voglio bene', nn: 'non' } };
const full = (text, lang) => text.replace(/[a-z]+/gi, (w) => SHORT[lang][w.toLowerCase()] || w);

const code = (v) => v.lang.replace('_', '-');
function pickVoice(lang) {
  const match = voices.filter((v) => code(v).startsWith(lang));
  return match.find((v) => /premium|enhanced|google/i.test(v.name)) || match.find((v) => /Mónica|Alice/.test(v.name)) || match.find((v) => code(v) === CODE[lang]) || match[0] || null;
}

let live = null; // the utterance is kept here, or some browsers drop it before it is spoken
let turn = 0;
const busy = () => synth.speaking || synth.pending;

// Stops the current words and runs `then` once the browser confirms they have stopped. Safari reports that late, and
// anything spoken before the report is thrown away with the old words.
let stopping = null;
function hush(then) {
  if (!stopping) {
    if (!live && !busy()) return then?.();
    const old = live;
    stopping = new Promise((done) => {
      if (!old) return setTimeout(done, 200);
      old.addEventListener('end', done); old.addEventListener('error', done); setTimeout(done, 1500);
    }).then(() => new Promise((r) => setTimeout(r, 60))).then(() => { stopping = null; if (live === old) live = null; });
    synth.cancel();
  }
  if (then) stopping.then(then);
}
export function stopSpeaking() {
  turn++; last = null;
  if (synth) hush();
}

export function speak(text, lang = current(), { slow = false } = {}) {
  if (!canSpeak) return toast(NO_SPEECH);
  const mine = ++turn;
  session('playback');
  const base = state.profile.rate;
  const attempt = (plain) => {
    if (mine !== turn) return;
    const u = new SpeechSynthesisUtterance(full(text, lang));
    u.lang = CODE[lang];
    u.rate = slow ? Math.max(0.4, base * 0.55) : base;
    if (!plain) { const v = pickVoice(lang); if (v) u.voice = v; }
    let started = false;
    const again = () => {
      if (mine !== turn || started) return;
      started = true; // this attempt is over
      if (plain) return toast(NO_SOUND);
      hush(() => attempt(true));
    };
    u.onend = () => { started = true; if (live === u) live = null; };
    u.onstart = () => { started = true; };
    u.onerror = (e) => { if (live === u) live = null; if (e.error !== 'canceled' && e.error !== 'interrupted') again(); };
    live = u;
    synth.speak(u);
    if (synth.paused) synth.resume();
    setTimeout(() => { if (live === u && !synth.speaking) again(); }, 3500); // some phones never report the start
  };
  // When nothing is playing this speaks at once: phones only allow the first sound directly inside a tap.
  hush(() => attempt(false));
  if (voices.length && !pickVoice(lang)) toast('No voice for this language is installed on this device, so pronunciation may sound wrong.');
  if (IOS && !localStorage.getItem('sound-tip')) { localStorage.setItem('sound-tip', '1'); toast(NO_SOUND); }
}

// Speaker buttons: the first tap is normal speed, the next tap on the same words is slow, then normal again.
let last = null;
export function speakTurn(text, lang = current()) {
  const key = `${lang}:${text}`;
  const slow = last?.key === key && !last.slow;
  speak(text, lang, { slow });
  last = { key, slow };
  return slow;
}

// Phones block sound that does not come from a tap. A silent word on the first tap opens the door for "Read aloud" in chat.
if (canSpeak && PHONE) addEventListener('pointerup', () => { if (!busy()) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); } }, { once: true, capture: true });

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canListen = !!Recognition;
export function listen({ onText, onEnd, lang = current() }) {
  stopSpeaking(); session('play-and-record');
  const r = new Recognition();
  r.lang = CODE[lang];
  r.interimResults = true;
  r.continuous = !ANDROID; // Android repeats every phrase when this is on
  r.onresult = (e) => onText([...e.results].map((x) => x[0].transcript).join(' ').replace(/\s+/g, ' ').trim());
  r.onerror = (e) => {
    if (e.error === 'not-allowed') toast('Microphone access is blocked. Allow it for this site in your browser\'s settings.');
    else if (e.error === 'service-not-allowed') toast(IOS ? 'Speech recognition is off. Turn on Siri or Dictation in Settings, or use the microphone key on your keyboard.' : 'Speech recognition is not available here. Use the microphone key on your keyboard.');
    else if (e.error !== 'aborted' && e.error !== 'no-speech') toast('Could not hear you. Check your microphone and connection.');
  };
  const done = () => { session('auto'); onEnd(); };
  r.onend = done;
  try { r.start(); } catch { toast('The microphone is busy. Try again in a moment.'); done(); }
  return () => r.stop();
}
