// The built page is what its sources make, and the words the page adds keep to the style.
import assert from 'node:assert/strict'; import { execFileSync } from 'node:child_process'; import { readdirSync, readFileSync } from 'node:fs'; import test from 'node:test'; import { W } from '../page/words.ts';
const root = new URL('..', import.meta.url).pathname;
test('web/game.js and web/voice.js are not stale (npm run build)', () => { execFileSync('node', ['tools/page/build.mjs', '--check'], { cwd: root, stdio: 'pipe' }); });
test('the page fetches nothing from another host', () => { for (const f of ['web/index.html', 'web/style.css', 'web/sleeve.css']) assert.doesNotMatch(readFileSync(root + f, 'utf8'), /https?:\/\//, f); });
test('the words of the page: curly quotes, one ellipsis, no em-dash', () => {
  const look = (v: unknown, at: string): void => { if (typeof v === 'string') { assert.doesNotMatch(v, /['"]|\.\.\.|—/, `${at}: ${v}`); } else if (typeof v === 'function') look((v as (...a: unknown[]) => unknown)(2, 3, 4), at + '()'); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) look(x, `${at}.${k}`); }; look(W, 'W');
});
test('no words outside page/words.ts', () => { // what stands between quotes with a space and a capital in the page's own code
  for (const f of readdirSync(root + 'page').filter((f) => f.endsWith('.ts') && !/^(words|sleeve|sleeve-demo|corridor|badges)\.ts$/.test(f))) for (const line of readFileSync(`${root}page/${f}`, 'utf8').split('\n')) { if (/^\s*(\/\/|\/?\*)/.test(line)) continue; for (const m of line.replace(/\/\*.*?\*\/|\/\/ .*$/g, '').matchAll(/'([A-Z][a-z]+ [a-z][^'\n]*)'/g)) assert.fail(`${f}: “${m[1]}”`); }
});
