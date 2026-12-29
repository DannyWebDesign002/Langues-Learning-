// Checks one exercise. Kept free of file access so the page can use it too.
const words = (s) => s.toLowerCase().normalize('NFC').replace(/[¿?¡!.,;:"«»]/g, ' ').split(/\s+/).filter(Boolean);

export function validateExercise(x, at, err) {
  const need = (k) => { if (typeof x[k] !== 'string' || !x[k].trim()) err(`${at}: missing "${k}"`); };
  const list = (k) => { if (!Array.isArray(x[k]) || !x[k].length || x[k].some((a) => typeof a !== 'string' || !a.trim())) err(`${at}: "${k}" must be a non-empty array of strings`); };
  need('explain');
  switch (x.type) {
    case 'choice':
      need('prompt'); list('options');
      if (Array.isArray(x.options)) {
        if (new Set(x.options).size !== x.options.length) err(`${at}: duplicate options`);
        if (x.options.length < 3 || x.options.length > 4) err(`${at}: needs 3-4 options`);
        if (!x.options.includes(x.answer)) err(`${at}: answer is not one of the options`);
      }
      break;
    case 'fill':
      need('prompt'); need('en'); list('answers');
      if ((String(x.prompt).match(/_+/g) || []).length !== 1 || !String(x.prompt).includes('___')) err(`${at}: prompt needs exactly one ___`);
      break;
    case 'translate_to': case 'translate_from':
      need('prompt'); list('answers'); break;
    case 'build':
      need('en'); need('answer');
      for (const alt of x.alts || []) {
        if (words(alt).sort().join(' ') !== words(x.answer || '').sort().join(' ')) err(`${at}: alt uses different words: "${alt}"`);
      }
      if (x.distractors && (!Array.isArray(x.distractors) || x.distractors.length > 3)) err(`${at}: 0-3 distractors`);
      if (words(x.answer || '').length < 3) err(`${at}: build sentence too short`);
      break;
    default: err(`${at}: unknown type "${x.type}"`);
  }
}
