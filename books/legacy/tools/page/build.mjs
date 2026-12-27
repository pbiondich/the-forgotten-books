// Builds the page: web/game.js out of page/main.ts, and web/voice.js, the sound chip that runs beside it, out of page/sound/voice.ts. Both are committed.
//   node tools/page/build.mjs            write them
//   node tools/page/build.mjs --check    say whether the committed ones are what the sources make now (test/page-built.test.ts asks this too)
import { build } from 'esbuild'; import { existsSync, readFileSync } from 'node:fs'; import { copyFile, mkdir, readdir } from 'node:fs/promises';
process.chdir(new URL('../..', import.meta.url).pathname);
const check = process.argv.includes('--check'), common = { bundle: true, minify: true, format: 'esm', charset: 'utf8', target: 'es2022', loader: { '.png': 'dataurl' }, legalComments: 'none', write: false, logLevel: 'warning' };
const out = (await Promise.all([build({ ...common, entryPoints: ['page/main.ts'], outfile: 'web/game.js' }), ...(existsSync('page/sound/voice.ts') ? [build({ ...common, entryPoints: ['page/sound/voice.ts'], outfile: 'web/voice.js' })] : [])])).flatMap((r) => r.outputFiles);
let stale = 0; const { writeFileSync } = await import('node:fs');
for (const f of out) { const same = existsSync(f.path) && Buffer.from(f.contents).equals(readFileSync(f.path)); if (check) { if (!same) { stale++; console.log(`${f.path} is stale: npm run build`); } } else { writeFileSync(f.path, f.contents); console.log(`${f.path.split('/').slice(-2).join('/')} ${(f.contents.length / 1024).toFixed(0)} KB`); } }
if (!check) { await mkdir('web/sound', { recursive: true }); for (const n of await readdir('data/sounds')) if (n.endsWith('.sid')) await copyFile(`data/sounds/${n}`, `web/sound/${n}`); }
process.exit(stale ? 1 : 0);
