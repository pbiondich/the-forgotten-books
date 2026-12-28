// Builds the page: web/game.js out of page/main.ts, and web/voice.js, the sound chip that runs beside it, out of page/sound/voice.ts. Both are committed.
//   node tools/page/build.mjs            write them
//   node tools/page/build.mjs --check    say whether the committed ones are what the sources make now (test/page-built.test.ts asks this too)
import { build } from 'esbuild'; import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
process.chdir(new URL('../..', import.meta.url).pathname);
const check = process.argv.includes('--check'), common = { bundle: true, minify: true, format: 'esm', charset: 'utf8', target: 'es2022', loader: { '.png': 'dataurl', '.sid': 'binary' }, legalComments: 'none', write: false, logLevel: 'warning' };
const out = (await Promise.all([build({ ...common, entryPoints: ['page/main.ts'], outfile: 'web/game.js' }), ...(existsSync('page/sound/voice.ts') ? [build({ ...common, entryPoints: ['page/sound/voice.ts'], outfile: 'web/voice.js' })] : [])])).flatMap((r) => r.outputFiles);
let stale = 0; const { writeFileSync } = await import('node:fs');
for (const f of out) { const same = existsSync(f.path) && Buffer.from(f.contents).equals(readFileSync(f.path)); if (check) { if (!same) { stale++; console.log(`${f.path} is stale: npm run build`); } } else { writeFileSync(f.path, f.contents); console.log(`${f.path.split('/').slice(-2).join('/')} ${(f.contents.length / 1024).toFixed(0)} KB`); } }
/** The band's recorded notes, one tape for an instrument: page/music/takes/ is their one source, and the page fetches them from web/music/. */
const from = 'page/music/takes/', to = 'web/music/'; if (!check) mkdirSync(to, { recursive: true }); const tapes = readdirSync(from).filter((f) => f.endsWith('.mp3'));
for (const f of tapes) if (!existsSync(to + f) || !readFileSync(from + f).equals(readFileSync(to + f))) { if (check) { stale++; console.log(`${to}${f} is stale: npm run build`); } else copyFileSync(from + f, to + f); }
for (const f of existsSync(to) ? readdirSync(to) : []) if (!tapes.includes(f)) { if (check) { stale++; console.log(`${to}${f} is not wanted any more: npm run build`); } else rmSync(to + f); }
process.exit(stale ? 1 : 0);
