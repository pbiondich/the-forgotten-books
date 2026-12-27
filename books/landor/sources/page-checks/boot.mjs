// Shared start-up for one-off checks. Each check ends by itself: it closes the browser and the little server when it is done.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
// QWEB is the web folder of a clone of the game. QSHOTS is where pictures go; it must exist.
const WEB = process.env.QWEB || process.cwd() + '/web'; export const SHOTS = process.env.QSHOTS || '/tmp/ux-shots';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
export async function start(limit = 170000) {
  const server = createServer(async (q, r) => { try { const p = decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'); const f = await readFile(join(WEB, p)); r.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'text/html', 'cache-control': 'no-store' }); r.end(f); } catch { r.writeHead(404); r.end(); } }).listen(8771);
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const out = {};
  const done = async (code = 0) => { clearTimeout(killer); try { await browser.close(); } catch {} server.close(); console.log(JSON.stringify(out, null, 1)); process.exit(code); };
  const killer = setTimeout(() => { out.timedOut = true; done(2); }, limit);
  const open = async (vp, touch = false, extra = {}) => {
    const ctx = await browser.newContext({ viewport: vp, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1, ...extra });
    const p = await ctx.newPage(); p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message));
    await p.goto('http://localhost:8771/'); await p.waitForTimeout(2500);
    p.tapOn = (re) => p.evaluate((src) => { const r = new RegExp(src); const b = [...document.querySelectorAll('button')].filter((x) => x.offsetParent && !x.disabled).find((x) => r.test(x.textContent.trim().replace(/\s+/g, ' '))); if (b) b.click(); return !!b; }, re);
    p.old = () => p.evaluate(() => { if (window.questronSky?.sky) window.questronSky.sky.look = 'old'; });
    p.focusNow = () => p.evaluate(() => { const a = document.activeElement; return a ? a.tagName + ':' + (a.getAttribute('aria-label') || a.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 50) + (a.matches(':focus-visible') ? ' (ring)' : ' (no ring)') : null; });
    p.btns = (sel) => p.evaluate((sel) => [...document.querySelectorAll(sel + ' button')].filter((b) => b.offsetParent).map((b) => { const k = b.querySelector('kbd'); const t = b.textContent.trim().replace(/\s+/g, ' '); return (b.classList.contains('main') ? '[gold] ' : '') + (b.getAttribute('aria-checked') === 'true' || b.getAttribute('aria-pressed') === 'true' ? '[chosen] ' : '') + t + (k ? ` {key ${k.textContent.trim()}}` : ''); }), sel);
    p.win = () => p.evaluate(() => { const w = [...document.querySelectorAll('[role="dialog"]')].filter((e) => e.offsetParent || getComputedStyle(e).position === 'fixed').filter((e) => !e.hidden && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0 && e.id !== 'talk')[0]; if (!w) return null; const r = w.getBoundingClientRect(); return { name: w.getAttribute('aria-label') || w.id, size: Math.round(r.width) + 'x' + Math.round(r.height) + '@' + Math.round(r.x) + ',' + Math.round(r.y), text: w.innerText.replace(/\n+/g, ' | ').slice(0, 520) }; });
    p.newGame = async () => { await p.tapOn('^New game'); await p.waitForTimeout(900); await p.tapOn('^Begin'); await p.waitForTimeout(2500); await p.old(); };
    p.ashore = async () => { for (let i = 0; i < 8; i++) { const any = await p.evaluate(() => [...document.querySelectorAll('button')].some((b) => b.offsetParent && !b.closest('#game') && /^Next$|^Skip|^Step ashore/.test(b.textContent.trim()))); if (!any) break; (await p.tapOn('^Skip')) || (await p.tapOn('^Step ashore')) || (await p.tapOn('^Next$')); await p.waitForTimeout(1800); } await p.waitForTimeout(2500); await p.old(); await p.waitForTimeout(400); };
    p.shot = (name) => p.screenshot({ path: `${SHOTS}/${name}.png` });
    return p;
  };
  return { browser, out, open, done };
}
