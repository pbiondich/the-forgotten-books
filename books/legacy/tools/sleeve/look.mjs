// Takes pictures of a page in a real Chrome, for judging the sleeve. Nothing to install: it speaks to Chrome over its debugging port.
//   node tools/sleeve/look.mjs <folder to serve> <plan.json> <folder for the pictures>
// The plan: [{ "url": "/sleeve.html", "w": 1280, "h": 800, "dpr": 1, "mobile": false, "calm": false, "steps": [{ "wait": 500 } | { "js": "..." } | { "shot": "name" }] }]
// CHROME names another browser. One browser is used at a time.
import { spawn } from 'node:child_process'; import { createServer } from 'node:http'; import { mkdtemp, readFile, rm, writeFile, mkdir } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { extname, join, resolve } from 'node:path';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
export async function serve(...roots) {
  const server = createServer(async (q, r) => { const p = decodeURIComponent(new URL(q.url, 'http://x').pathname); for (const root of roots) { try { const f = await readFile(join(resolve(root), p.endsWith('/') ? p + 'index.html' : p)); r.writeHead(200, { 'content-type': TYPES[extname(p) || '.html'] ?? 'application/octet-stream', 'cache-control': 'no-store' }); r.end(f); return; } catch { /* the next folder */ } } r.writeHead(404); r.end(); });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok)); return { port: server.address().port, close: () => server.close() };
}
export async function chrome() {
  const home = await mkdtemp(join(tmpdir(), 'look-')), bin = process.env.CHROME ?? '/usr/bin/google-chrome';
  const p = spawn(bin, ['--headless=new', '--no-sandbox', '--remote-debugging-port=0', `--user-data-dir=${home}`, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars', '--force-color-profile=srgb', '--no-first-run', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const at = await new Promise((ok, no) => { let s = ''; p.stderr.on('data', (d) => { s += d; const m = s.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); p.on('exit', () => no(new Error('Chrome went away: ' + s.slice(-400)))); });
  const port = new URL(at).port, list = await (await fetch(`http://127.0.0.1:${port}/json`)).json(), ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((ok) => { ws.onopen = ok; });
  let id = 0; const calls = new Map(), heard = []; ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { const c = calls.get(m.id); calls.delete(m.id); if (m.error) c[1](new Error(m.error.message)); else c[0](m.result); } else if (m.method === 'Runtime.consoleAPICalled') heard.push(m.params.type + ': ' + m.params.args.map((a) => a.value ?? a.description).join(' ')); else if (m.method === 'Runtime.exceptionThrown') heard.push('error: ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text)); };
  const send = (method, params = {}) => new Promise((ok, no) => { calls.set(++id, [ok, no]); ws.send(JSON.stringify({ id, method, params })); }); await send('Runtime.enable'); await send('Page.enable');
  const js = async (code) => { const r = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
  return { send, js, heard, size: (w, h, dpr = 1, mobile = false) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile }), go: async (url) => { await send('Page.navigate', { url }); for (let i = 0; i < 200; i++) { await new Promise((r) => setTimeout(r, 50)); if (await js('document.readyState === "complete" && location.href !== "about:blank"').catch(() => false)) return; } },
    shot: async (clip, clear = false) => { if (clear) await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } }); const r = await send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { scale: 1, ...clip } } : {}) }); return Buffer.from(r.data, 'base64'); },
    close: async () => { try { await send('Browser.close'); } catch { p.kill(); } await new Promise((ok) => { if (p.exitCode !== null) ok(); p.on('exit', ok); setTimeout(ok, 3000); }); await rm(home, { recursive: true, force: true }).catch(() => {}); } };
}
if (process.argv[1] && resolve(process.argv[1]) === new URL(import.meta.url).pathname) {
  const [root, plan, out] = process.argv.slice(2), s = await serve(root), c = await chrome(); await mkdir(out, { recursive: true });
  try { for (const p of JSON.parse(await readFile(plan, 'utf8'))) {
    await c.size(p.w ?? 1280, p.h ?? 800, p.dpr ?? 1, !!p.mobile); await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: p.calm ? 'reduce' : 'no-preference' }] }); await c.go(`http://127.0.0.1:${s.port}${p.url}`);
    for (const q of p.steps) { if (q.wait) await new Promise((r) => setTimeout(r, q.wait)); if (q.js) { const v = await c.js(q.js); if (v !== undefined && v !== null) console.log(JSON.stringify(v)); } if (q.shot) { await writeFile(join(out, q.shot + '.png'), await c.shot(q.clip)); console.log(q.shot); } }
  } } finally { if (c.heard.length) console.log([...new Set(c.heard)].join('\n')); await c.close(); s.close(); }
}
