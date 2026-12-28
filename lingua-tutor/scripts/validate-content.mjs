// npm run validate            -> check everything
// npm run validate es/grammar -> check one part
import { loadContent, validate, LANGS, KINDS } from '../lib/content.mjs';

const only = process.argv[2] || '';
const content = loadContent();
const errors = validate(content).filter((e) => e.startsWith(only));
for (const lang of LANGS) console.log(lang, KINDS.map((k) => `${k}: ${content[lang][k].length}`).join('  '));
if (errors.length) {
  console.error(`\n${errors.length} problem(s):\n` + errors.join('\n'));
  process.exit(1);
}
console.log(only ? `${only}: OK` : 'All content OK');
