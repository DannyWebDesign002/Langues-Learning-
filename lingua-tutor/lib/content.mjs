// Loads and validates everything under content/. See content/CONTRACT.md.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const LANGS = ['es', 'it'];
export const KINDS = ['grammar', 'phrases', 'vocab', 'practice', 'scenarios'];
export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
const AREAS = 'nouns pronouns present past future irregular adjectives adverbs prepositions questions negatives connectors conditional subjunctive vocabulary'.split(' ');
const CATS = 'greetings casual restaurant travel shopping work social questions connectors swearing'.split(' ');
const TOPICS = 'food travel home family work hobbies feelings time body city verbs relationships'.split(' ');
const SKILLS = 'translate_to translate_from fill conjugation build'.split(' ');
const USES = 'reason cause consequence contrast purpose sequence'.split(' ');

export const CONTENT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'content');

export function loadContent(dir = CONTENT_DIR) {
  const out = {};
  for (const lang of LANGS) {
    out[lang] = {};
    for (const kind of KINDS) {
      const folder = join(dir, lang, kind);
      const files = existsSync(folder) ? readdirSync(folder).filter((f) => f.endsWith('.json')).sort() : [];
      out[lang][kind] = files.flatMap((f) => {
        try {
          const items = JSON.parse(readFileSync(join(folder, f), 'utf8'));
          if (!Array.isArray(items)) throw new Error('file must contain an array');
          return items;
        } catch (e) {
          throw new Error(`${lang}/${kind}/${f}: ${e.message}`);
        }
      });
    }
    out[lang].grammar.sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || a.order - b.order);
  }
  return out;
}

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

export function validate(content) {
  const errors = [];
  const err = (m) => errors.push(m);
  const str = (o, keys, at) => { for (const k of keys) if (typeof o?.[k] !== 'string' || !o[k].trim()) err(`${at}: missing "${k}"`); };
  const oneOf = (v, set, k, at) => { if (!set.includes(v)) err(`${at}: bad ${k} "${v}"`); };

  for (const lang of LANGS) {
    const ids = new Set();
    for (const kind of KINDS) {
      for (const [i, x] of content[lang][kind].entries()) {
        const at = `${lang}/${kind}[${x.id || i}]`;
        str(x, ['id'], at);
        if (ids.has(x.id)) err(`${at}: duplicate id`);
        ids.add(x.id);
        if (!String(x.id).startsWith(`${lang}-`)) err(`${at}: id must start with "${lang}-"`);
        oneOf(x.level, LEVELS, 'level', at);

        if (kind === 'grammar') {
          str(x, ['title', 'summary'], at); oneOf(x.area, AREAS, 'area', at);
          if (typeof x.order !== 'number') err(`${at}: order must be a number`);
          for (const [k, min] of [['sections', 2], ['examples', 5], ['mistakes', 3], ['exercises', 6], ['quiz', 5]]) {
            if (!Array.isArray(x[k]) || x[k].length < min) err(`${at}: needs at least ${min} ${k}`);
          }
          for (const s of x.sections || []) {
            str(s, ['heading', 'body'], `${at}.sections`);
            if (s.table && s.table.rows.some((r) => r.length !== s.table.head.length)) err(`${at}: table rows and head differ in length`);
          }
          for (const e of x.examples || []) str(e, ['text', 'en'], `${at}.examples`);
          for (const m of x.mistakes || []) str(m, ['wrong', 'right', 'why'], `${at}.mistakes`);
          (x.exercises || []).forEach((e, n) => validateExercise(e, `${at}.exercises[${n}]`, err));
          (x.quiz || []).forEach((e, n) => validateExercise(e, `${at}.quiz[${n}]`, err));
        }
        if (kind === 'phrases') {
          str(x, ['text', 'en', 'say'], at); str(x.ex, ['text', 'en'], `${at}.ex`);
          oneOf(x.cat, CATS, 'cat', at); oneOf(x.register, ['formal', 'informal', 'conversational'], 'register', at);
          if (x.cat === 'questions' || x.reply) str(x.reply, ['text', 'en'], `${at}.reply`);
          if (x.cat === 'swearing') oneOf(x.strength, ['mild', 'strong', 'very strong'], 'strength', at);
          if (x.cat === 'connectors') oneOf(x.use, USES, 'use', at);
        }
        if (kind === 'vocab') {
          str(x, ['text', 'en', 'say'], at); str(x.ex, ['text', 'en'], `${at}.ex`); oneOf(x.topic, TOPICS, 'topic', at);
        }
        if (kind === 'practice') {
          oneOf(x.area, AREAS, 'area', at); oneOf(x.skill, SKILLS, 'skill', at);
          if (x.type !== (x.skill === 'conjugation' ? 'choice' : x.skill)) err(`${at}: skill "${x.skill}" does not match type "${x.type}"`);
          validateExercise(x, at, err);
        }
        if (kind === 'scenarios') {
          str(x, ['topic', 'title', 'setup', 'line', 'line_en', 'model', 'model_en'], at);
          if (!x.goals?.length) err(`${at}: needs goals`);
          for (const u of x.useful || []) str(u, ['text', 'en'], `${at}.useful`);
        }
      }
    }
  }
  return errors;
}
