// Plays the whole story in the real page with the automatic player. node test/page.mjs <desktop|phone|wide> [seconds] [shot folder]
import { createServer } from 'node:http'; import { readFile, mkdir } from 'node:fs/promises'; import { extname, join } from 'node:path'; import { createRequire } from 'node:module'; import { build } from 'esbuild';
const { chromium } = createRequire(import.meta.url)('playwright'), root = new URL('..', import.meta.url).pathname;
const SIZES = { desktop: [1280, 800], phone: [390, 844], wide: [844, 390] }, size = process.argv[2] ?? 'desktop', secs = +(process.argv[3] ?? 50), out = process.argv[4] ?? '/tmp/shots';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
let bytes = 0; await mkdir(out, { recursive: true });
const server = createServer(async (q, r) => { try { const f = await readFile(join(root, 'web', decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'))); bytes += f.length; r.writeHead(200, { 'content-type': TYPES[extname(q.url)] ?? 'text/html' }); r.end(f); } catch { r.writeHead(404); r.end(); } });
await new Promise((ok) => server.listen(0, ok));
const bot = (await build({ stdin: { contents: "import { Bot } from './bot.ts'; import { setLand } from '../src/world.ts'; window.Bot = Bot; window.botLand = setLand;", resolveDir: join(root, 'test'), loader: 'ts' }, bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), [width, height] = SIZES[size], touch = size !== 'desktop';
const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch })).newPage(), faults = [];
page.on('pageerror', (e) => faults.push('error: ' + e.message)); page.on('console', (m) => m.type() === 'error' && faults.push('console: ' + m.text())); page.on('response', (r) => r.status() >= 400 && faults.push(r.status() + ' ' + r.url()));
await page.goto(`http://localhost:${server.address().port}/`); await page.waitForTimeout(2500); console.log(`${size}: ${(bytes / 1e6).toFixed(1)} MB before the title is ready`); await page.screenshot({ path: `${out}/${size}-00-title.png` });
await page.getByRole('button', { name: /New game/ }).click(); await page.locator('#heroname').fill('Tester'); await page.getByRole('button', { name: 'Begin' }).click(); await page.waitForTimeout(1500);
await page.evaluate(bot); await page.evaluate(() => { window.questronSky.sky.look = 'old'; window.bot = new window.Bot(window.questron.game); });
await page.getByRole('button', { name: 'I know my way' }).click({ timeout: 3000 }).catch(() => {});
const t0 = Date.now(), seen = new Set(); let n = 0, last = '', told = Date.now(), mark = { mins: -1, t: Date.now() };
while (Date.now() - t0 < secs * 1000) {
  const at = await page.evaluate(async () => { const q = window.questron, b = window.bot; let go = true; const where = b.where().replace(/ [-\d,]+$/, '') + (q.game.s.fight ? ' fight' : '') + (q.game.s.over ?? ''); for (let i = 0; i < 60 && go; i++) { window.botLand(q.game.s.land); q.act(() => { go = b.tick(); }); const w = b.where().replace(/ [-\d,]+$/, '') + (q.game.s.fight ? ' fight' : '') + (q.game.s.over ?? ''); if (w !== where) break; } await new Promise((r) => setTimeout(r, 30));
    const s = q.game.s, spill = [...document.querySelectorAll('button,p,h1,h2,h3,li,label')].filter((e) => e.offsetParent && (e.getBoundingClientRect().right > innerWidth + 2 || e.scrollWidth > e.clientWidth + 3) && getComputedStyle(e).overflowX !== 'auto').slice(0, 4).map((e) => e.tagName + ':' + e.textContent.slice(0, 50)); return { where: b.where().replace(/ [-\d,]+$/, '') + (s.fight ? ' fight' : ''), stage: s.quest.stage, mins: b.secs / 60, done: b.done, go, over: s.over, won: s.quest.won, raw: b.where() + ' ' + b.ticks + ' ' + s.log.at(-1)?.t, spill }; });
  for (const x of at.spill) if (!seen.has(x)) { seen.add(x); console.log(`  runs over in ${at.where}: ${x}`); }
  for (let i = 0; i < 6; i++) { const on = page.getByRole('button', { name: /^(Go on|Continue)$/ }); if (!(await on.count()) || !(await on.first().isVisible())) break; if (i === 0) await page.screenshot({ path: `${out}/${size}-scene-${String(n).padStart(2, '0')}-${Math.round(at.mins)}.png` }); await on.first().click({ timeout: 3000 }).catch(() => {}); }
  if (at.where !== last && !seen.has(at.where)) { seen.add(at.where); last = at.where; await page.evaluate(() => { window.questronSky.sky.look = 'deep'; }); await page.waitForTimeout(2200); await page.screenshot({ path: `${out}/${size}-${String(++n).padStart(2, '0')}-${at.where.replace(/\W+/g, '_')}.png` }); await page.evaluate(() => { window.questronSky.sky.look = 'old'; }); console.log(`  ${at.mins.toFixed(0)}m stage ${at.stage} ${at.where}`); }
  if (at.mins !== mark.mins) mark = { mins: at.mins, t: Date.now() }; else if (Date.now() - mark.t > 15000) { console.log('stalled:', at.raw); await page.screenshot({ path: `${out}/${size}-stalled.png` }); break; }
  if (process.env.LOUD || Date.now() - told > 20000) { told = Date.now(); console.log('   ', at.mins.toFixed(1), at.raw); }
  if (!at.go) { console.log('ended:', at.done, 'won', at.won); await page.waitForTimeout(3000); await page.screenshot({ path: `${out}/${size}-99-end.png` }); break; }
}
console.log(size, 'faults:', [...new Set(faults)].slice(0, 12)); await browser.close(); server.close();
