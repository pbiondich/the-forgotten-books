// A stand-in controller in a new hero's first fight: the way to the Book of Magic, A opens it on its first spell, A reads it, and what B does while the list is open.
// Then the first tips as a controller is told them. Computer size only. The controller is the browser's gamepad interface fed by this script: no real one has been tried.
// At fcb3163 (2026-12-25): cross down three times reaches the Book, A opens it with the outline on Magic Missile, A reads it, and B does nothing while the list is open.
import { start } from './boot.mjs';
const { out, open, done } = await start(420000);
const st = (p) => p.evaluate(() => { const a = document.activeElement, g = window.questron.game, s = g.s; const bar = document.getElementById('pads'); return { focus: a ? a.tagName + ':' + (a.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 44) : null, hp: s.hero.hp, foes: s.fight ? s.fight.foes.map((q) => q.hp) : null, book: document.body.dataset.book, tome: !!document.querySelector('#panel .tome'), pads: bar && getComputedStyle(bar).display !== 'none' ? bar.innerText.replace(/\n+/g, ' ').replace(/\s+/g, ' ') : null, panel: [...document.querySelectorAll('#panel button')].filter((b) => b.offsetParent).map((b) => b.textContent.trim().replace(/\s+/g, ' ').slice(0, 30)) }; });
const tip = (p) => p.evaluate(() => { const c = document.getElementById('coach'); if (!c || c.hidden) return null; const r = c.getBoundingClientRect(); return { id: c.dataset.tip, text: c.querySelector('p')?.textContent, box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] }; });
const mkpad = (p) => p.evaluate(() => { const pad = { id: 'Stand-in', index: 0, mapping: 'standard', connected: true, timestamp: 1, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; window.fakePad = pad; navigator.getGamepads = () => [pad]; const e = new Event('gamepadconnected'); e.gamepad = pad; window.dispatchEvent(e); });
const mkhit = (p) => async (b, hold = 130, rest = 300) => { await p.evaluate((b) => { fakePad.timestamp++; fakePad.buttons[b] = { pressed: true, value: 1 }; }, b); await p.waitForTimeout(hold); await p.evaluate((b) => { fakePad.timestamp++; fakePad.buttons[b] = { pressed: false, value: 0 }; }, b); await p.waitForTimeout(rest); };
const meet = async (p) => { let met = false; for (let i = 0; i < 3 && !met; i++) { await p.evaluate(() => window.questron.act(() => { const g = window.questron.game; for (let k = 0; k < 3000 && !g.s.fight; k++) { if (g.meets(2, 0) && (g.s.fight.stranger || g.s.fight.foes.length > 1)) { g.s.fight = null; g.events.length = 0; } } })); await p.waitForTimeout(3500); met = await p.evaluate(() => !!window.questron.game.s.fight); } await p.old(); await p.waitForTimeout(800); return met; };
try {
  { // ---- a new hero's first fight
    const o = out.hero = {}; const p = await open({ width: 1280, height: 800 }, false); const hit = mkhit(p);
    await p.newGame(); await p.ashore(); await p.tapOn('^I know my way'); await p.waitForTimeout(600);
    await mkpad(p); await p.waitForTimeout(500); await hit(9); await p.waitForTimeout(700); await hit(1); await p.waitForTimeout(700);
    o.road = await st(p);
    o.met = await meet(p); o.fight = await st(p); await p.shot('r12-pad-21-fight');
    o.trail = []; for (let i = 0; i < 6; i++) { await hit(13, 90); const s = await st(p); o.trail.push(s.focus); if (/Book of Magic/.test(s.focus)) break; }
    await hit(0); await p.waitForTimeout(900); o.bookOpened = await st(p); await p.shot('r12-pad-22-book-open');
    o.inList = []; for (let i = 0; i < 3; i++) { await hit(13, 90); o.inList.push((await st(p)).focus); }
    // go to the first spell of the list and read it
    const toSpell = await p.evaluate(() => { const b = document.querySelector('#panel .tome button:not(:disabled)'); return b ? b.textContent.trim().replace(/\s+/g, ' ').slice(0, 30) : null; }); o.firstSpell = toSpell;
    o.seek = []; for (let i = 0; i < 8; i++) { const f = (await st(p)).focus; if (toSpell && f.includes(toSpell.slice(0, 12))) break; await hit(12, 90); o.seek.push((await st(p)).focus); }
    const before = await st(p); await hit(0); await p.waitForTimeout(2600); const after = await st(p);
    o.read = { on: before.focus, hp: [before.hp, after.hp], foes: [before.foes, after.foes], tomeAfter: after.tome, focusAfter: after.focus };
    await p.shot('r12-pad-23-after-read');
    // B in a fight, with the list open
    if (!(await st(p)).tome) { for (let i = 0; i < 6; i++) { const f = (await st(p)).focus; if (/Book of Magic/.test(f)) break; await hit(13, 90); } await hit(0); await p.waitForTimeout(800); }
    o.openAgain = await st(p); await hit(1); await p.waitForTimeout(800); o.afterB = await st(p);
    o.faults = p.faults; await p.context().close();
  }
  { // ---- the two new tips, as a controller is told them
    const o = out.tips = {}; const p = await open({ width: 1280, height: 800 }, false); const hit = mkhit(p);
    await p.newGame(); await p.ashore(); await p.tapOn('^Show me'); await p.waitForTimeout(900);
    await mkpad(p); await p.waitForTimeout(500); await hit(9); await p.waitForTimeout(700); await hit(1); await p.waitForTimeout(900);
    o.first = { tip: await tip(p), st: await st(p) };
    // walk three squares so the first tip is done, then make the hero a winner who is hurt
    await p.evaluate(() => { const g = window.questron.game; g.s.hero.wins = 1; g.s.hero.hp = 140; window.questron.act(() => {}); });
    for (let i = 0; i < 4; i++) { await hit(15, 200, 500); }
    await p.waitForTimeout(2500); o.second = { tip: await tip(p), pads: (await st(p)).pads }; await p.shot('r12-pad-31-tip');
    const seen = []; for (let i = 0; i < 6; i++) { const t = await tip(p); if (t) { seen.push(t.id + ': ' + t.text); await hit(2); await p.waitForTimeout(2200); } else { await p.waitForTimeout(1200); } }
    o.seen = seen; o.after = { tip: await tip(p), pads: (await st(p)).pads, where: await p.evaluate(() => ({ x: window.questron.game.s.x, y: window.questron.game.s.y, town: window.questron.game.townDef?.name ?? null })) };
    o.faults = p.faults; await p.context().close();
  }
} catch (e) { out.failed = String(e.stack || e).slice(0, 900); }
await done();
