// Lingua Tutor server. No dependencies: `node server.mjs`, then open the address it prints.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, dirname, normalize, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from './lib/env.mjs';
import { loadContent } from './lib/content.mjs';
import { openStore } from './lib/store.mjs';
import { aiConfig, AIError } from './lib/ai.mjs';
import { createRoutes, HttpError, toExercise } from './lib/routes.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const PUBLIC = join(ROOT, 'public');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json' };
export { toExercise };

export function createApp({ dataDir, env = process.env, content = loadContent() }) {
  const find = createRoutes({ store: openStore(dataDir), ai: aiConfig(env), content });

  return http.createServer(async (req, res) => {
    const send = (status, value) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(value)); };
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('content-security-policy', "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; frame-ancestors 'none'");
    try {
      // Only this computer may talk to the server, and only from its own page:
      // otherwise any website open in the browser could spend your AI credit.
      const host = (req.headers.host || '').replace(/:\d+$/, '');
      if (!['localhost', '127.0.0.1', '[::1]'].includes(host)) throw new HttpError(403, 'Open this site through localhost.');
      const origin = req.headers.origin;
      if (origin && origin !== `http://${req.headers.host}`) throw new HttpError(403, 'Requests from other sites are not allowed.');

      const url = new URL(req.url, 'http://localhost');
      if (url.pathname.startsWith('/api/')) {
        const run = find(req.method, url.pathname);
        return send(200, await run(req.method === 'GET' ? {} : await readBody(req), url.searchParams));
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Method not allowed.');
      let path;
      try { path = decodeURIComponent(url.pathname); } catch { throw new HttpError(400, 'Bad address.'); }
      const file = normalize(join(PUBLIC, path === '/' ? 'index.html' : path));
      if (!file.startsWith(PUBLIC + sep)) throw new HttpError(404, 'Not found.');
      const data = await readFile(file).catch(() => { throw new HttpError(404, 'Not found.'); });
      res.writeHead(200, { 'content-type': `${MIME[extname(file)] || 'application/octet-stream'}; charset=utf-8`, 'cache-control': 'no-cache' });
      res.end(data);
    } catch (e) {
      const known = e instanceof HttpError || e instanceof AIError;
      if (!known) console.error(e);
      send(known ? e.status : 500, { error: known ? e.message : 'Something went wrong on the server. See its window for details.' });
    }
  });
}

async function readBody(req) {
  if (!/^application\/json\b/.test(req.headers['content-type'] || '')) throw new HttpError(415, 'Expected JSON.');
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    if ((size += c.length) > 8e6) throw new HttpError(413, 'Too much data.');
    chunks.push(c);
  }
  try {
    const v = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
    if (!v || typeof v !== 'object') throw 0;
    return v;
  } catch { throw new HttpError(400, 'Could not read the request.'); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  loadEnv(join(ROOT, '.env'));
  const port = Number(process.env.PORT) || 4321;
  const server = createApp({ dataDir: process.env.DATA_DIR || join(ROOT, 'data') });
  server.on('error', (e) => {
    console.error(e.code === 'EADDRINUSE' ? `Port ${port} is already in use. The tutor may already be running at http://localhost:${port}` : e);
    process.exit(1);
  });
  server.listen(port, '127.0.0.1', () => {
    console.log(`Your tutor is ready: http://localhost:${port}`);
    console.log(aiConfig().key ? `AI conversation: on (${aiConfig().model})` : 'AI conversation: off. Add your key to .env (see README.md).');
  });
}
