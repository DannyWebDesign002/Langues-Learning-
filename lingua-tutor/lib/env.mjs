// Minimal .env reader. Values in the .env file win over the shell environment,
// so the file you edit is always the one that counts.
import { existsSync, readFileSync } from 'node:fs';

export function loadEnv(file, env = process.env) {
  if (!existsSync(file)) return env;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m) continue;
    const value = m[2].replace(/^(['"])(.*)\1$/, '$2');
    if (value) env[m[1]] = value;
  }
  return env;
}
