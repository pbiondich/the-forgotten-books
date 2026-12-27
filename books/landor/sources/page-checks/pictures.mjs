// Pictures for the review document, at twice the screen's sharpness and in the game's default look.
// BUILD=after (the clone) or BUILD=before (QWEB set to an older web folder, for example from `git archive <commit> web | tar -x -C <folder>`).
// LAYOUTS=d,p,w picks the sizes. Pictures go to QSHOTS as <BUILD>-<layout>-<nn>-<name>.png. About one minute a phone layout, two for the computer.
import { start, SHOTS } from './boot.mjs';
const BUILD = process.env.BUILD || 'after';
const WANT = (process.env.LAYOUTS || 'd,p,w').split(',');
const { out, open, done } = await start(Number(process.env.LIMIT || 560000));
const ALL = [['d', { width: 1280, height: 800 }, false], ['p', { width: 390, height: 844 }, true], ['w', { width: 844, height: 390 }, true]];
const t0 = Date.now(); const at = () => Math.round((Date.now() - t0) / 1000);
try {
  for (const [name, vp, touch] of ALL.filter((l) => WANT.includes(l[0]))) {
    const o = out[name] = {}; const p = await open(vp, touch, { deviceScaleFactor: 2 });
    const shot = (n) => p.screenshot({ path: `${SHOTS}/${BUILD}-${name}-${n}.png` });
    const tapBtn = async (re, scope = '') => { const c = await p.evaluate(([src, scope]) => { const r = new RegExp(src); const b = [...document.querySelectorAll((scope ? scope + ' ' : '') + 'button')].filter((x) => x.offsetParent && !x.disabled).find((x) => r.test((x.getAttribute('aria-label') || x.textContent).trim().replace(/\s+/g, ' ')) || r.test(x.textContent.trim().replace(/\s+/g, ' '))); if (!b) return null; b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }, [re, scope]); if (c) { if (touch) await p.touchscreen.tap(c[0], c[1]); else await p.mouse.click(c[0], c[1]); } return !!c; };
    const day = () => p.evaluate(() => { const s = window.questronSky?.sky; if (s) { s.hour = 'day'; s.weather = 'clear'; } return s ? s.look : null; });
    const texts = () => p.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => (b.getAttribute('aria-label') || b.textContent).trim().replace(/\s+/g, ' ').slice(0, 28)).slice(0, 40));
    o.title = await texts(); await shot('00-title');
    await tapBtn('^New game'); await p.waitForTimeout(1200); o.sheet = await texts(); await tapBtn('^Begin'); await p.waitForTimeout(3000);
    for (let i = 0; i < 8; i++) { if (!(await tapBtn('^Skip')) && !(await tapBtn('^Step ashore'))) break; await p.waitForTimeout(1800); }
    o.look = await day(); await p.waitForTimeout(7000); o.ashoreAt = at();
    o.ashore = await texts(); await shot('01-road-tip');
    (await tapBtn('^I know my way')) || (await tapBtn('^Hide')); await p.waitForTimeout(1500);
    o.road = await texts(); await shot('02-road');
    // a fight with one foe
    let met = false; for (let i = 0; i < 3 && !met; i++) { await p.evaluate(() => window.questron.act(() => { const g = window.questron.game; for (let k = 0; k < 3000 && !g.s.fight; k++) { g.meets(2, 0); if (g.s.fight && (g.s.fight.stranger || (g.s.fight.foes && g.s.fight.foes.length > 1))) { g.s.fight = null; if (g.events) g.events.length = 0; } } })); await p.waitForTimeout(4000); met = await p.evaluate(() => !!window.questron.game.s.fight); }
    for (let i = 0; i < 20; i++) { if (await p.evaluate(() => [...document.querySelectorAll('#panel button')].some((b) => b.offsetParent && /^Attack/.test(b.textContent.trim())))) break; await p.waitForTimeout(1000); }
    await day(); await p.waitForTimeout(6000); o.fightAt = at();
    o.fight = await texts(); await shot('03-fight');
    if (BUILD === 'after') {
      o.bookTap = await tapBtn('^Book of Magic'); await p.waitForTimeout(1500); o.book = await texts(); await shot('04-fight-book');
      if (name === 'd') {
        await p.evaluate(() => { const g = window.questron.game; g.s.fight = null; if (g.events) g.events.length = 0; window.questron.act(() => {}); }); await p.waitForTimeout(1500);
        await tapBtn('^Menu'); await p.waitForTimeout(900); await tapBtn('Visit any place'); await p.waitForTimeout(900); o.castleVisit = await tapBtn('^Redstone Castle$'); await p.waitForTimeout(6000); await day();
        o.castleSet = await p.evaluate(() => {
          const g = window.questron.game, s = g.s, h = s.hero, q = s.quest; Object.assign(h, { hp: 221, rank: 1, gold: 2402, spells: [0, 0, 0, 0] }); h.weapons = h.weapons.map((n, i) => (i === 0 || i === 3 ? 1 : 0)); h.weapon = 3; q.stage = 1; q.has = [0]; q.wand = 0;
          const def = g.townDef, m = def.map, D = [[0, -1], [1, 0], [0, 1], [-1, 0]]; let found = null;
          for (let y = 0; y < m.h && !found; y++) for (let x = 0; x < m.w && !found; x++) { const t = g.cell(x, y); if (t < 74 || t > 77) continue; for (let d = 0; d < 4; d++) { const hx = x - D[d][0], hy = y - D[d][1]; if (hx < 0 || hy < 0 || hx >= m.w || hy >= m.h) continue; const ht = g.cell(hx, hy); if (ht >= m.walk && !s.town.people.some((pp) => pp.x === hx && pp.y === hy)) { found = { chest: [x, y, t], at: [hx, hy], dir: d }; break; } } }
          if (!found) return { none: true };
          s.x = found.at[0]; s.y = found.at[1]; s.dir = found.dir; window.questron.act(() => {}); return { ...found, town: def.name };
        });
        await p.waitForTimeout(4000); await shot('05-chest-before');
        o.chestTap = await tapBtn('^Open the chest'); await p.waitForTimeout(2500); o.ask = await texts(); await shot('06-chest-ask');
      }
    }
    o.doneAt = at(); o.faults = p.faults; await p.context().close();
  }
} catch (e) { out.failed = String(e.stack || e).slice(0, 900); }
await done();
