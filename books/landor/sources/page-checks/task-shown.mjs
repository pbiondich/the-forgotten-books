// Where the next step ("Speak with Mesron" for a new hero) is on the screen, on three layouts and five screens.
// A text counts as shown when an element whose own text is the task has a size, is not hidden or faded out,
// lies inside the window and, if it is in the panel, inside the part of the panel that is in view.
// Run from a clone of the game:  QWEB=$PWD/web QSHOTS=/tmp/ux-shots node task-shown.mjs
import { start } from './boot.mjs';
const { out, open, done } = await start(420000);
const WANT = (process.env.LAYOUTS || 'd,p,w').split(',');
const TASK = process.env.TASK || 'Speak with Mesron';
const seen = (p) => p.evaluate((task) => {
  const pn = document.getElementById('panel'), pr = pn.getBoundingClientRect();
  const hits = [];
  for (const e of document.querySelectorAll('body *')) {
    const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim().replace(/\s+/g, ' ');
    if (!own.includes(task)) continue;
    const b = e.getBoundingClientRect(); let shown = b.width > 0 && b.height > 0, why = shown ? '' : 'no size';
    for (let a = e; a && a !== document.body && shown; a = a.parentElement) { const c = getComputedStyle(a); if (c.display === 'none' || c.visibility === 'hidden' || Number(c.opacity) < 0.05 || a.hidden) { shown = false; why = 'hidden at ' + (a.id ? '#' + a.id : a.className || a.tagName); } }
    if (shown && (b.bottom <= 0 || b.top >= innerHeight || b.right <= 0 || b.left >= innerWidth)) { shown = false; why = 'outside the window'; }
    if (shown && pn.contains(e) && (b.bottom <= pr.top + 1 || b.top >= pr.bottom - 1)) { shown = false; why = 'scrolled out of the panel'; }
    const home = e.closest('#panel') ? 'panel' : e.closest('#stage') ? 'picture' : e.closest('#status') ? 'status' : e.closest('#bar') ? 'bar' : e.closest('[role="dialog"]') ? 'window' : 'elsewhere';
    hits.push({ tag: e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).join('.') : ''), home, shown, why, box: shown ? [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)] : null });
  }
  return { shown: hits.some((h) => h.shown), where: hits.filter((h) => h.shown).map((h) => `${h.home}: ${h.tag} at ${h.box.join(',')}`), hidden: hits.filter((h) => !h.shown).map((h) => `${h.home}: ${h.tag} (${h.why})`) };
}, TASK);
try {
  for (const [name, vp, touch] of [['d', { width: 1280, height: 800 }, false], ['p', { width: 390, height: 844 }, true], ['w', { width: 844, height: 390 }, true]]) {
    if (!WANT.includes(name)) continue;
    const o = out[name] = {}; const p = await open(vp, touch);
    const tapBtn = async (re, scope = '') => { const c = await p.evaluate(([src, scope]) => { const r = new RegExp(src); const b = [...document.querySelectorAll((scope ? scope + ' ' : '') + 'button')].filter((x) => x.offsetParent && !x.disabled).find((x) => r.test((x.getAttribute('aria-label') || x.textContent).trim().replace(/\s+/g, ' ')) || r.test(x.textContent.trim().replace(/\s+/g, ' '))); if (!b) return null; b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }, [re, scope]); if (c) { if (touch) await p.touchscreen.tap(c[0], c[1]); else await p.mouse.click(c[0], c[1]); } return !!c; };
    await tapBtn('^New game'); await p.waitForTimeout(1000); await tapBtn('^Begin'); await p.waitForTimeout(2500); await p.old();
    for (let i = 0; i < 8; i++) { if (!(await tapBtn('^Skip')) && !(await tapBtn('^Step ashore'))) break; await p.waitForTimeout(1800); }
    await p.waitForTimeout(2500); await p.old(); await p.waitForTimeout(400);
    o.shore = await seen(p); await p.shot(`task-${name}-01-shore`);
    await tapBtn('^I know my way'); await p.waitForTimeout(600);
    o.road = await seen(p); await p.shot(`task-${name}-02-road`);
    // a first fight, then out of it again
    let met = false; for (let i = 0; i < 4 && !met; i++) { await p.evaluate(() => window.questron.act(() => { const g = window.questron.game; for (let k = 0; k < 8000 && !g.s.fight; k++) { if (g.meets(2, 0) && (g.s.fight.stranger || g.s.fight.foes.length > 1)) { g.s.fight = null; g.events.length = 0; } } })); await p.waitForTimeout(3500); met = await p.evaluate(() => !!window.questron.game.s.fight); }
    await p.old(); await p.waitForTimeout(800);
    o.met = met; o.fight = await seen(p); await p.shot(`task-${name}-03-fight`);
    await p.evaluate(() => { const g = window.questron.game; g.s.fight = null; g.events.length = 0; window.questron.act(() => {}); }); await p.waitForTimeout(900);
    // one step north into Folman
    const hero = await p.evaluate(() => { const c = document.getElementById('view').getBoundingClientRect(); return [c.x + c.width / 2, c.y + c.height / 2]; });
    for (let i = 0; i < 6; i++) { if (await p.evaluate(() => !!window.questron.game.s.town)) break; if (touch) await p.touchscreen.tap(hero[0], hero[1] - 40 - i * 6); else await p.keyboard.press('ArrowUp'); await p.waitForTimeout(2200); }
    await p.old(); await p.waitForTimeout(600);
    o.town = await p.evaluate(() => window.questron.game.townDef?.name ?? null);
    o.inTown = await seen(p); await p.shot(`task-${name}-04-town`);
    await tapBtn('^Armour'); let w = null; for (let i = 0; i < 40; i++) { await p.waitForTimeout(300); w = await p.win(); if (w) break; } await p.waitForTimeout(800);
    o.window = !!w; await tapBtn('^Step away'); await p.waitForTimeout(900);
    o.counter = await seen(p); await p.shot(`task-${name}-05-counter`);
    // the Journal is one press away on every layout: does it open on the task?
    if (touch) await tapBtn('^Journal'); else await p.keyboard.press('q'); await p.waitForTimeout(900);
    o.journal = await seen(p); await p.shot(`task-${name}-06-journal`);
    o.faults = p.faults; await p.context().close();
  }
} catch (e) { out.failed = String(e.stack || e).slice(0, 700); }
await done();
