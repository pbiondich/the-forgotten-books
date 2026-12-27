// Hands for a page in a real Chrome: press keys, tap, look, wait until the game has said its piece. Uses the browser of tools/sleeve/look.mjs.
import { chrome, serve } from '../sleeve/look.mjs'; import { mkdir, writeFile } from 'node:fs/promises'; import { join } from 'node:path';
export const rest = (ms) => new Promise((r) => setTimeout(r, ms));
const CODES = { ' ': ['Space', 32], Enter: ['Enter', 13], Escape: ['Escape', 27], ArrowUp: ['ArrowUp', 38], ArrowRight: ['ArrowRight', 39], ArrowDown: ['ArrowDown', 40], ArrowLeft: ['ArrowLeft', 37] };
export async function hands(out, { w = 1280, h = 800, dpr = 1, mobile = false, calm = false, root = new URL('../../web', import.meta.url).pathname, before } = {}) {
  const s = await serve(root), c = await chrome(); await mkdir(out, { recursive: true }); let n = 0;
  const size = async (W, H, D = 1, M = false) => { await c.size(W, H, D, M); if (M) await c.send('Emulation.setTouchEmulationEnabled', { enabled: true }); }; await size(w, h, dpr, mobile);
  await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: calm ? 'reduce' : 'no-preference' }, ...(mobile ? [{ name: 'pointer', value: 'coarse' }] : [])] }); if (before) await c.send('Page.addScriptToEvaluateOnNewDocument', { source: before });
  const go = async () => { await c.go(`http://127.0.0.1:${s.port}/index.html`); for (let i = 0; i < 100; i++) { if (await c.js('!!window.page').catch(() => false)) break; await rest(50); } await rest(300); }; await go();
  const ev = (type, k, x = {}) => c.send('Input.dispatchKeyEvent', { type, key: k, code: CODES[k]?.[0] ?? (/[a-z]/i.test(k) ? 'Key' + k.toUpperCase() : ''), windowsVirtualKeyCode: CODES[k]?.[1] ?? k.toUpperCase().charCodeAt(0), ...x });
  const me = {
    c, js: c.js, heard: c.heard, go, size, rest,
    async down(k) { await ev(k.length === 1 ? 'keyDown' : 'rawKeyDown', k, k.length === 1 ? { text: k } : k === 'Enter' ? { type: 'keyDown', text: '\r' } : {}); }, up: (k) => ev('keyUp', k),
    async key(k, hold = 20) { await me.down(k); await rest(hold); await me.up(k); },
    async type(t) { for (const k of t) await me.key(k, 5); },
    async tap(x, y) { if (mobile) { await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await rest(40); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); } else for (const type of ['mousePressed', 'mouseReleased']) await c.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: 1, clickCount: 1 }); },
    /** Press what carries these words, where it stands. */ async press(words) { const at = await c.js(`(() => { const b = [...document.querySelectorAll('button')].filter((b) => b.offsetParent && !b.closest('[inert]') && !b.disabled).find((b) => b.innerText.replace(/\\s+/g, ' ').trim().startsWith(${JSON.stringify(words)})); if (!b) return null; b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`); if (!at) throw new Error(`no button “${words}”: ` + (await c.js(`[...document.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => b.innerText.replace(/\\s+/g, ' ')).join('; ')`))); await me.tap(...at); await rest(60); },
    async shot(name, clip) { const f = join(out, `${String(++n).padStart(2, '0')}-${name}.png`); await writeFile(f, await c.shot(clip)); return f; },
    /** Where the game is just now. */ state: () => c.js(`(() => { const p = window.page, g = p.game, s = g?.s; if (!s) return null; const q = g.question; return { playing: p.playing, busy: p.busy || !!p.strolls, waiting: !!p.waiting, typing: !!p.typing, q: q && { ask: q.ask, id: q.id, text: q.text, choices: q.choices, most: q.most }, place: s.place, hp: s.hero.hp, gold: s.hero.gold, food: s.hero.food, x: s[s.place === 'overworld' ? 'road' : s.place]?.x, y: s[s.place === 'overworld' ? 'road' : s.place]?.y, facing: s[s.place]?.facing, meeting: s.road.meeting && s.road.meeting.stage, town: s.town && s.town.id, turns: s.turns, over: s.over }; })()`),
    /** Until the turn has been shown, pressing on whenever the page waits to be read. */ async settle(most = 60000) { const t0 = Date.now(); for (;;) { const q = await me.state(); if (q && q.playing && !q.busy) return q; if (q?.waiting || q?.typing) await me.key('Enter'); await rest(40); if (Date.now() - t0 > most) throw new Error('never settled: ' + JSON.stringify(q)); } },
    async close() { const h = [...new Set(c.heard)]; if (h.length) console.log(h.join('\n').slice(0, 3000)); await c.close(); s.close(); },
  };
  process.once('uncaughtException', async (e) => { console.error(e); await c.close(); process.exit(1); }); // this browser goes with a script that fails; other people's stay
  return me;
}
/** Past the title and the opening's words to the first step. */
export async function begin(me, name = 'Paul') { await me.press('New game'); await rest(700); await me.c.js(`document.querySelector('#heroname').value = ''`); await me.type(name); await me.press('Begin'); for (let i = 0; i < 400; i++) { if (await me.js('page.playing')) break; await me.key('Enter'); await rest(120); } return me.settle(); }
