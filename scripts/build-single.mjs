// Packs the whole tutor into one file, github/index.html, that needs no server: `npm run build`.
// Your progress, chats and .env are never read, so nothing private can end up in it.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, relative, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadContent } from '../lib/content.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (...p) => readFileSync(join(ROOT, ...p), 'utf8');
const base64 = (s) => Buffer.from(s, 'utf8').toString('base64');

// Every script gets a name such as "lt/public/js/dom.js"; an import map tells the browser where each one is.
const files = [
  ...readdirSync(join(ROOT, 'public/js'), { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => posix.join('public/js', f.split('\\').join('/'))),
  ...['ai', 'browser-api', 'prompts', 'routes', 'state', 'validate'].map((n) => `lib/${n}.mjs`),
].filter((f) => f !== 'public/js/api.js');
const imports = {};
for (const file of files) {
  const code = read(file).replace(/(\bfrom\s+)'(\.[^']+)'/g, (_, from, path) => {
    let target = posix.join(posix.dirname(file), path);
    if (target === 'public/js/api.js') target = 'lib/browser-api.mjs';
    if (!files.includes(target)) throw new Error(`${file} imports ${path}, which is not in the page`);
    return `${from}'lt/${target}'`;
  });
  imports[`lt/${file}`] = `data:text/javascript;charset=utf-8;base64,${base64(code)}`;
}
const json = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
const csp = "default-src 'none'; script-src 'unsafe-inline' data:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src data:; connect-src https://openrouter.ai; base-uri 'none'";
const swap = (html, from, to) => { if (!html.includes(from)) throw new Error(`public/index.html no longer contains ${from}`); return html.replace(from, () => to); };

let html = read('public/index.html');
html = swap(html, '<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${csp}">`);
html = swap(html, 'href="favicon.svg"', `href="data:image/svg+xml;base64,${base64(read('public/favicon.svg'))}"`);
html = swap(html, '<link rel="stylesheet" href="css/app.css">', `<style>\n${read('public/css/app.css')}\n</style>`);
html = swap(html, '<script type="module" src="js/app.js"></script>', `<script type="importmap">${json({ imports })}</script>`);
html = swap(html, '</body>', `<script type="application/json" id="content">${json(loadContent())}</script>\n<script type="module">import 'lt/public/js/app.js';</script>\n</body>`);

const out = join(ROOT, 'github/index.html');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(`${relative(process.cwd(), out)}: ${(html.length / 1024).toFixed(0)} KB, ${files.length} scripts packed`);
