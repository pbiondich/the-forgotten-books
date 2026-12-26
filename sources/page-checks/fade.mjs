// Ninth check, at 7760ded: the fade at the foot of a panel that holds more than fits (A23). Three layouts.
// For each screen: how much lies below, whether #panel says data-more, the mask it is drawn with, and which buttons lie in the faded band or below it.
// Then the panel is scrolled to its end, where the fade should be gone, and back.
// The fade is 22 pixels deep since 63b6a58 (it was 44 at 7760ded), and the band this check calls 'in the fade' is the same 22.
import { start } from './boot.mjs';
const { out, open, done } = await start(540000);
const WANT = (process.env.LAYOUTS || 'd,p,w').split(',');
const more = (p) => p.evaluate(() => {
  const pn = document.getElementById('panel'), cs = getComputedStyle(pn), r = pn.getBoundingClientRect();
  const vis = (e) => { const b = e.getBoundingClientRect(), c = getComputedStyle(e); return b.width > 0 && b.height > 0 && c.visibility !== 'hidden' && c.display !== 'none'; };
  const foot = Math.min(r.bottom, innerHeight);
  const btns = [...pn.querySelectorAll('button')].filter(vis).map((b) => { const q = b.getBoundingClientRect(); return { t: b.textContent.trim().replace(/\s+/g, ' ').slice(0, 26), top: Math.round(q.top - r.top), bottom: Math.round(q.bottom - r.top), where: q.top >= foot ? 'below' : q.bottom > foot + 1 ? 'cut' : q.bottom > foot - 22 ? 'in the fade' : 'clear' }; });
  const mask = cs.maskImage && cs.maskImage !== 'none' ? cs.maskImage : (cs.webkitMaskImage || 'none');
  return { holds: pn.scrollHeight, fits: pn.clientHeight, at: Math.round(pn.scrollTop), below: pn.scrollHeight - pn.clientHeight - Math.round(pn.scrollTop), more: pn.dataset.more, mask: mask.slice(0, 70), box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], overflowY: cs.overflowY, notClear: btns.filter((b) => b.where !== 'clear').map((b) => `${b.t} [${b.where} ${b.top}-${b.bottom}]`), buttons: btns.length };
});
const toEnd = async (p) => { await p.evaluate(() => { const pn = document.getElementById('panel'); pn.scrollTop = pn.scrollHeight; }); await p.waitForTimeout(350); };
const toTop = async (p) => { await p.evaluate(() => { document.getElementById('panel').scrollTop = 0; }); await p.waitForTimeout(350); };
const both = async (p, o, key, shot) => { o[key] = await more(p); await p.shot(shot); if (o[key].below > 0) { await toEnd(p); o[key + 'AtEnd'] = await more(p); await p.shot(shot + '-end'); await toTop(p); o[key + 'Back'] = (await more(p)).more; } };
try {
  for (const [name, vp, touch] of [['d', { width: 1280, height: 800 }, false], ['p', { width: 390, height: 844 }, true], ['w', { width: 844, height: 390 }, true]]) {
    if (!WANT.includes(name)) continue;
    const o = out[name] = {}; const p = await open(vp, touch);
    const tapBtn = async (re, scope = '') => { const c = await p.evaluate(([src, scope]) => { const r = new RegExp(src); const b = [...document.querySelectorAll((scope ? scope + ' ' : '') + 'button')].filter((x) => x.offsetParent && !x.disabled).find((x) => r.test((x.getAttribute('aria-label') || x.textContent).trim().replace(/\s+/g, ' ')) || r.test(x.textContent.trim().replace(/\s+/g, ' '))); if (!b) return null; b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }, [re, scope]); if (c) { if (touch) await p.touchscreen.tap(c[0], c[1]); else await p.mouse.click(c[0], c[1]); } return !!c; };
    await tapBtn('^New game'); await p.waitForTimeout(1000); await tapBtn('^Begin'); await p.waitForTimeout(2500); await p.old();
    for (let i = 0; i < 8; i++) { if (!(await tapBtn('^Skip')) && !(await tapBtn('^Step ashore'))) break; await p.waitForTimeout(1800); }
    await p.waitForTimeout(2500); await p.old(); await p.waitForTimeout(400); await tapBtn('^I know my way'); await p.waitForTimeout(600);
    const meet = async (land, want) => { let met = false; for (let i = 0; i < 4 && !met; i++) { await p.evaluate(([land, want]) => window.questron.act(() => { const g = window.questron.game; for (let k = 0; k < 8000 && !g.s.fight; k++) { if (g.meets(2, land) && (g.s.fight.stranger || (want === 1 ? g.s.fight.foes.length > 1 : g.s.fight.foes.length < want))) { g.s.fight = null; g.events.length = 0; } } }), [land, want]); await p.waitForTimeout(3500); met = await p.evaluate(() => !!window.questron.game.s.fight); } await p.old(); await p.waitForTimeout(800); return met; };
    const endFight = async () => { await p.evaluate(() => { const g = window.questron.game; g.s.fight = null; g.events.length = 0; window.questron.act(() => {}); }); await p.waitForTimeout(900); };
    const book = async () => { if (!touch) await p.keyboard.press('b'); else await tapBtn('^Book of Magic'); await p.waitForTimeout(900); };
    const visit = async (re) => { await tapBtn('^Menu'); await p.waitForTimeout(700); await tapBtn('Visit any place'); await p.waitForTimeout(700); const ok = await tapBtn(re); await p.waitForTimeout(3500); await p.old(); await p.waitForTimeout(600); return ok; };
    // ---- a new hero: the road, a first fight, the Book open, and the Book open with half his hit points gone
    await both(p, o, 'road', `r13-${name}-01-road`);
    o.met = await meet(0, 1); await both(p, o, 'heroFight', `r13-${name}-02-hero-fight`);
    await book(); await both(p, o, 'heroBook', `r13-${name}-03-hero-book`);
    await p.evaluate(() => { window.questron.game.s.hero.hp = 40; window.questron.act(() => {}); }); await p.waitForTimeout(500);
    await both(p, o, 'weakBook', `r13-${name}-04-weak-book`);
    await book(); await endFight(); await p.evaluate(() => { window.questron.game.s.hero.hp = 200; window.questron.act(() => {}); });
    // ---- a Knight with everything: one foe, the Book open, four foes or more
    o.visit = await visit('^The heath by Big Oak$');
    o.metKnight = await meet(1, 1); await both(p, o, 'knightFight', `r13-${name}-05-knight-fight`);
    await book(); await both(p, o, 'knightBook', `r13-${name}-06-knight-book`); await book();
    await endFight(); await p.evaluate(() => { const g = window.questron.game; g.s.hero.spells = [25, 25, 25, 25]; window.questron.act(() => {}); }); await p.waitForTimeout(400);
    o.metMany = await meet(1, 4); o.foes = await p.evaluate(() => window.questron.game.s.fight?.foes.length ?? 0); await both(p, o, 'knightMany', `r13-${name}-07-knight-many`);
    await endFight();
    // ---- a town with many counters, and one counter
    o.santorVisit = await visit('^Santor$'); await both(p, o, 'santor', `r13-${name}-08-santor`);
    await tapBtn('^Armour'); let w = null; for (let i = 0; i < 40; i++) { await p.waitForTimeout(300); w = await p.win(); if (w) break; } await p.waitForTimeout(800); o.window = w && w.name;
    await tapBtn('^Step away'); await p.waitForTimeout(900); await both(p, o, 'counter', `r13-${name}-09-counter`);
    o.faults = p.faults; await p.context().close();
  }
} catch (e) { out.failed = String(e.stack || e).slice(0, 900); }
await done();
