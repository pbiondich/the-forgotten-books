// Which answer "Are you sure?" opens on, for every kind of hands: a stand-in controller, the keyboard, the mouse, and touch on both phone layouts.
// Asked at a chest in Redstone Castle, of a visiting hero given a first hour's hit points and gold. It should open on "Never mind" everywhere.
// At fcb3163 (2026-12-25) the controller opened on "Open it", the answer that cannot be undone, and touch left the focus on the picture.
// Read in the output: pad.afterA.focus, keys.asked.focus, keys.byMouse.focus, p.asked.focus and w.asked.focus, and the `ring` beside each (touch and mouse should show none).
import { start } from './boot.mjs';
const { out, open, done } = await start(300000);
const setChest = (p) => p.evaluate(() => {
  const g = window.questron.game, s = g.s, h = s.hero, q = s.quest; Object.assign(h, { hp: 221, rank: 1, gold: 2402, spells: [0, 0, 0, 0] }); h.weapons = h.weapons.map((n, i) => (i === 0 || i === 3 ? 1 : 0)); h.weapon = 3; q.stage = 1; q.has = [0]; q.wand = 0;
  const def = g.townDef, m = def.map, D = [[0, -1], [1, 0], [0, 1], [-1, 0]]; let found = null;
  for (let y = 0; y < m.h && !found; y++) for (let x = 0; x < m.w && !found; x++) { const t = g.cell(x, y); if (t < 74 || t > 77) continue; for (let d = 0; d < 4; d++) { const hx = x - D[d][0], hy = y - D[d][1]; if (hx < 0 || hy < 0 || hx >= m.w || hy >= m.h) continue; const ht = g.cell(hx, hy); if (ht >= m.walk && !s.town.people.some((pp) => pp.x === hx && pp.y === hy)) { found = { chest: [x, y, t], at: [hx, hy], dir: d }; break; } } }
  if (!found) return { none: true };
  s.x = found.at[0]; s.y = found.at[1]; s.dir = found.dir; window.questron.act(() => {}); return { ...found, town: def.name, hostile: !!s.town.hostile };
});
const state = (p) => p.evaluate(() => { const a = document.activeElement, g = window.questron.game; return { ask: document.body.dataset.ask, hands: document.documentElement.dataset.hands || document.body.dataset.hands || null, focus: a ? a.tagName + ':' + (a.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40) : null, ring: a ? a.matches(':focus-visible') : null, outline: a ? getComputedStyle(a).outlineStyle : null, describedby: a?.getAttribute('aria-describedby') || null, hostile: !!g.s.town?.hostile, gold: g.s.hero.gold, panel: [...document.querySelectorAll('#panel button')].filter((b) => b.offsetParent).map((b) => b.textContent.trim().replace(/\s+/g, ' ')) }; });
const prep = async (p, tap) => { await tap('^New game'); await p.waitForTimeout(1000); await tap('^Begin'); await p.waitForTimeout(2500); await p.old(); for (let i = 0; i < 8; i++) { if (!(await tap('^Skip')) && !(await tap('^Step ashore'))) break; await p.waitForTimeout(1800); } await p.waitForTimeout(2500); await p.old(); await p.waitForTimeout(400); await tap('^I know my way'); await p.waitForTimeout(600); await tap('^Menu'); await p.waitForTimeout(700); await tap('Visit any place'); await p.waitForTimeout(700); const v = await tap('^Redstone Castle$'); await p.waitForTimeout(3500); await p.old(); await p.waitForTimeout(600); const s = await setChest(p); await p.waitForTimeout(900); await p.old(); await p.waitForTimeout(400); return { v, s }; };
try {
  {
    const o = out.pad = {}; const p = await open({ width: 1280, height: 800 }, false);
    o.prep = await prep(p, p.tapOn);
    await p.evaluate(() => { const pad = { id: 'Stand-in', index: 0, mapping: 'standard', connected: true, timestamp: 1, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; window.fakePad = pad; navigator.getGamepads = () => [pad]; const e = new Event('gamepadconnected'); e.gamepad = pad; window.dispatchEvent(e); });
    const hit = async (b, hold = 130) => { await p.evaluate((b) => { fakePad.timestamp++; fakePad.buttons[b] = { pressed: true, value: 1 }; }, b); await p.waitForTimeout(hold); await p.evaluate((b) => { fakePad.timestamp++; fakePad.buttons[b] = { pressed: false, value: 0 }; }, b); await p.waitForTimeout(260); };
    await p.waitForTimeout(600); await hit(9); await p.waitForTimeout(700); await hit(1); await p.waitForTimeout(700);
    o.atChest = await state(p);
    await hit(0); await p.waitForTimeout(800); o.afterA = await state(p); await p.shot('r12-trial-pad-01-asked');
    await hit(0); await p.waitForTimeout(1200); o.afterAA = await state(p);
    await hit(0); await p.waitForTimeout(800); o.askedAgain = await state(p);
    await hit(1); await p.waitForTimeout(800); o.afterB = await state(p);
    await hit(0); await p.waitForTimeout(800); await hit(14, 90); await p.waitForTimeout(400); o.afterLeft = await state(p);
    await hit(0); await p.waitForTimeout(1500); o.afterYes = await state(p);
    o.faults = p.faults; await p.context().close();
  }
  {
    const o = out.keys = {}; const p = await open({ width: 1280, height: 800 }, false);
    o.prep = await prep(p, p.tapOn);
    await p.keyboard.press('o'); await p.waitForTimeout(800); o.asked = await state(p);
    await p.keyboard.press('Enter'); await p.waitForTimeout(800); o.afterEnter = await state(p);
    await p.keyboard.press('o'); await p.waitForTimeout(800); await p.keyboard.press('Escape'); await p.waitForTimeout(600); o.afterEsc = await state(p);
    // by mouse: the question, and no ring on the answer
    const c = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].filter((x) => x.offsetParent).find((x) => /^Open the chest/.test(x.textContent.trim())); const q = b.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }); await p.mouse.click(c[0], c[1]); await p.waitForTimeout(800); o.byMouse = await state(p); await p.shot('r12-trial-mouse-01-asked');
    o.faults = p.faults; await p.context().close();
  }
  for (const [name, vp] of [['p', { width: 390, height: 844 }], ['w', { width: 844, height: 390 }]]) {
    const o = out[name] = {}; const p = await open(vp, true);
    const tapBtn = async (re) => { const c = await p.evaluate((src) => { const r = new RegExp(src); const b = [...document.querySelectorAll('button')].filter((x) => x.offsetParent && !x.disabled).find((x) => r.test(x.textContent.trim().replace(/\s+/g, ' '))); if (!b) return null; b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }, re); if (c) await p.touchscreen.tap(c[0], c[1]); return !!c; };
    o.prep = await prep(p, tapBtn);
    await tapBtn('^Open the chest'); await p.waitForTimeout(900); o.asked = await state(p); await p.shot(`r12-trial-${name}-01-asked`);
    await tapBtn('^Never mind'); await p.waitForTimeout(700); o.afterNo = await state(p);
    await tapBtn('^Open the chest'); await p.waitForTimeout(900); await tapBtn('^Open it'); await p.waitForTimeout(1200); o.afterYes = await state(p);
    o.faults = p.faults; await p.context().close();
  }
} catch (e) { out.failed = String(e.stack || e).slice(0, 900); }
await done();
