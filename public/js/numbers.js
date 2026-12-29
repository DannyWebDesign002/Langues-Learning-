// Writes numbers and sums out in words. Pure functions, shared by the Basics page and the tests.
const ES = 'cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve'.split(' ');
const ES10 = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const ES100 = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];
const IT = 'zero uno due tre quattro cinque sei sette otto nove dieci undici dodici tredici quattordici quindici sedici diciassette diciotto diciannove'.split(' ');
const IT10 = ['', '', 'venti', 'trenta', 'quaranta', 'cinquanta', 'sessanta', 'settanta', 'ottanta', 'novanta'];
export const MAX_NUMBER = 999_999_999;

function es(n) {
  if (n < 30) return ES[n];
  if (n < 100) return ES10[Math.floor(n / 10)] + (n % 10 ? ` y ${ES[n % 10]}` : '');
  if (n === 100) return 'cien';
  if (n < 1000) return ES100[Math.floor(n / 100)] + (n % 100 ? ` ${es(n % 100)}` : '');
  const short = (x) => es(x).replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un'); // before mil and millones
  const [size, one, many] = n < 1e6 ? [1000, 'mil', 'mil'] : [1e6, 'un millón', 'millones'];
  const k = Math.floor(n / size); const rest = n % size;
  return (k === 1 ? one : `${short(k)} ${many}`) + (rest ? ` ${es(rest)}` : '');
}
function itRaw(n) {
  if (n < 20) return IT[n];
  if (n < 100) { const t = IT10[Math.floor(n / 10)]; const u = n % 10; return u ? (u === 1 || u === 8 ? t.slice(0, -1) : t) + IT[u] : t; }
  if (n < 1000) { const c = Math.floor(n / 100); const r = n % 100; const head = (c > 1 ? IT[c] : '') + 'cento'; return r ? (r === 8 || (r >= 80 && r < 90) ? head.slice(0, -1) : head) + itRaw(r) : head; }
  const k = Math.floor(n / 1000); const r = n % 1000;
  return (k === 1 ? 'mille' : `${itRaw(k)}mila`) + (r ? itRaw(r) : '');
}
function it(n) {
  if (n >= 1e6) { const m = Math.floor(n / 1e6); const r = n % 1e6; return (m === 1 ? 'un milione' : `${it(m)} milioni`) + (r ? ` ${it(r)}` : ''); }
  const w = itRaw(n);
  return n > 20 && n % 10 === 3 && n % 100 !== 13 ? w.replace(/tre$/, 'tré') : w; // ventitré, centotré
}
const write = { es, it };

// Accepts 1234, "1234,5" or "-7". Gives null for anything it cannot say.
export function toWords(value, lang) {
  const s = String(value).trim().replace(/\s/g, '').replace(/^−/, '-');
  const m = s.match(/^(-?)(\d+)(?:[.,](\d{1,6}))?$/);
  if (!m || Number(m[2]) > MAX_NUMBER) return null;
  const whole = write[lang](Number(m[2]));
  let out = (m[1] ? (lang === 'es' ? 'menos ' : 'meno ') : '') + whole;
  if (m[3]) {
    const zeros = m[3].match(/^0*/)[0].length; const rest = m[3].slice(zeros);
    out += ` ${lang === 'es' ? 'coma' : 'virgola'} ${[...Array(zeros).fill(lang === 'es' ? 'cero' : 'zero'), ...(rest ? [write[lang](Number(rest))] : [])].join(' ')}`;
  }
  return out;
}

const OPS = { es: { '+': 'más', '−': 'menos', '×': 'por', '÷': 'entre' }, it: { '+': 'più', '−': 'meno', '×': 'per', '÷': 'diviso' } };
export function sumInWords({ a, op, b, answer }, lang) {
  const say = (n) => toWords(n, lang);
  const eq = lang === 'es' ? (answer === 1 ? 'es' : 'son') : 'fa';
  return `${say(a)} ${OPS[lang][op]} ${say(b)} ${eq} ${say(answer)}`;
}
export function makeSum(random = Math.random, max = 20) {
  const r = (lo, hi) => lo + Math.floor(random() * (hi - lo + 1));
  const op = ['+', '−', '×', '÷'][r(0, 3)];
  if (op === '+') { const a = r(1, max); const b = r(1, max); return { a, op, b, answer: a + b }; }
  if (op === '−') { const a = r(2, max * 2); const b = r(1, a - 1); return { a, op, b, answer: a - b }; }
  const a = r(2, 10); const b = r(2, 10);
  return op === '×' ? { a, op, b, answer: a * b } : { a: a * b, op, b, answer: a };
}
