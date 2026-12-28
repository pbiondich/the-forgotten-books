// Builds the page: web/game.js out of page/main.ts, and web/voice.js, the sound chip that runs beside it, out of page/sound/voice.ts. Both are committed.
//   node tools/page/build.mjs            write them
//   node tools/page/build.mjs --check    say whether the committed ones are what the sources make now (test/page-built.test.ts asks this too)
import { build } from 'esbuild'; import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
process.chdir(new URL('../..', import.meta.url).pathname);
const check = process.argv.includes('--check'), common = { bundle: true, minify: true, format: 'esm', charset: 'utf8', target: 'es2022', loader: { '.png': 'dataurl', '.sid': 'binary' }, legalComments: 'none', write: false, logLevel: 'warning' };
const out = (await Promise.all([build({ ...common, entryPoints: ['page/main.ts'], outfile: 'web/game.js' }), ...(existsSync('page/sound/voice.ts') ? [build({ ...common, entryPoints: ['page/sound/voice.ts'], outfile: 'web/voice.js' })] : [])])).flatMap((r) => r.outputFiles);
let stale = 0; const { writeFileSync } = await import('node:fs');
for (const f of out) { const same = existsSync(f.path) && Buffer.from(f.contents).equals(readFileSync(f.path)); if (check) { if (!same) { stale++; console.log(`${f.path} is stale: npm run build`); } } else { writeFileSync(f.path, f.contents); console.log(`${f.path.split('/').slice(-2).join('/')} ${(f.contents.length / 1024).toFixed(0)} KB`); } }
/** The theme's recording begins with two seconds of silence. The page's copy leaves out 82 of its frames, 1.97 seconds, untouched otherwise: every frame is 576 bytes long (192000 bits a second, 48000 samples a second), after the label at the front, which stays. */
function sooner(b) { const label = 10 + ((b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9]); if (b.toString('latin1', 0, 3) !== 'ID3' || b.readUInt32BE(label) !== 0xfffbb444 || (b.length - label) % 576) throw new Error('not the recording this was written for'); return Buffer.concat([b.subarray(0, label), b.subarray(label + 82 * 576)]); }
/** The band's recorded notes, one tape for an instrument: page/music/takes/ is their one source, and the page fetches them from web/music/. */
const from = 'page/music/takes/', song = 'medieval-orchestral.mp3', to = 'web/music/'; if (!check) mkdirSync(to, { recursive: true }); const music = new Map(readdirSync(from).filter((f) => f.endsWith('.mp3')).map((f) => [f, readFileSync(from + f)])).set(song, sooner(readFileSync(`page/music/recording/${song}`)));
for (const [f, b] of music) if (!existsSync(to + f) || !b.equals(readFileSync(to + f))) { if (check) { stale++; console.log(`${to}${f} is stale: npm run build`); } else writeFileSync(to + f, b); }
for (const f of existsSync(to) ? readdirSync(to) : []) if (!music.has(f)) { if (check) { stale++; console.log(`${to}${f} is not wanted any more: npm run build`); } else rmSync(to + f); }
process.exit(stale ? 1 : 0);
