// Builds web/game.js. Pictures go in as lossless WebP from packed/ when that copy matches its PNG (see tools/pack.py), or else as the PNG. The tape of recorded sounds goes in whole.
import { build } from 'esbuild'; import { readFile } from 'node:fs/promises'; import { createHash } from 'node:crypto'; import { basename } from 'node:path';
const index = JSON.parse(await readFile('packed/index.json', 'utf8').catch(() => '{}')), stale = [];
const pictures = { name: 'pictures', setup(b) { b.onLoad({ filter: /\.png$/ }, async ({ path }) => {
  const png = await readFile(path), name = basename(path), fresh = index[name] === createHash('sha256').update(png).digest('hex'), webp = fresh ? await readFile(`packed/${name.replace('.png', '.webp')}`).catch(() => null) : null;
  if (!webp && index[name]) stale.push(name); return { contents: `export default "data:image/${webp ? 'webp' : 'png'};base64,${(webp ?? png).toString('base64')}"`, loader: 'js' }; }); } };
await build({ entryPoints: ['src/ui.ts'], bundle: true, minify: true, format: 'esm', charset: 'utf8', outfile: 'web/game.js', plugins: [pictures], loader: { '.mp3': 'base64' }, logLevel: 'info' });
if (stale.length) console.log(`Changed since they were packed, so sent as PNG: ${stale.join(', ')}. Run python3 tools/pack.py to shrink them.`);
