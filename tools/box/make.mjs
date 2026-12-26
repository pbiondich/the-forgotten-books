// Prints the faces of the title's box: web/art/box-*.webp. Needs Playwright with Chromium, like test/page.mjs.
// Paul's copies are in /mnt/project-files/art-guide/box/.
//   node tools/box/make.mjs <folder with letters.png (tools/box/lettering.py), logo.png (Paul's plain logo, cropped), back-land.png, back-fight.png, back-cards.png and back-pit.png, and fonts/ with Barlow Condensed, Cinzel and Libre Baskerville>
import { createServer } from 'node:http'; import { readFile, writeFile } from 'node:fs/promises'; import { extname, join } from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), root = new URL('../..', import.meta.url).pathname, from = process.argv[2];
const TYPES = { '.html': 'text/html', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const server = createServer(async (q, r) => { const p = q.url; try { const f = await readFile(p === '/' ? join(root, 'tools/box/faces.html') : p.startsWith('/web/') ? join(root, p) : join(from, p)); r.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'text/html' }); r.end(f); } catch { r.writeHead(404); r.end(); } }); await new Promise((ok) => server.listen(0, ok));
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1600, height: 1600 }, deviceScaleFactor: 1.5 }); await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'networkidle' }); await page.evaluate(() => document.fonts.ready);
let seed = 11; /* the back is printed finer than the rest, for its small type */ for (const [name, much, fine = 1] of [['front', 1], ['back', 1, 1.5], ['side', 0.6], ['top', 0.6], ['disk', 0]]) {
  const el = page.locator('#' + name), png = await el.screenshot({ omitBackground: true, style: 'body { background: none !important; }' }), box = await el.boundingBox();
  const url = await page.evaluate(async ([b, w, h, seed, much, fine]) => { const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode(); return window.wear(i, w, h, seed, much, fine); }, [png.toString('base64'), box.width, box.height, seed += 97, much, fine]);
  const out = Buffer.from(url.split(',')[1], 'base64'); await writeFile(join(root, `web/art/box-${name}.webp`), out); console.log(name, `${box.width}x${box.height}`, (out.length / 1000).toFixed(0) + ' KB');
}
await browser.close(); server.close();
