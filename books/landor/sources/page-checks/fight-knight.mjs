// Seventh check, at bdbd467: the Book of Magic for a hero who has weapons and spells (a Knight on a visit), and in a castle with the guards roused. Three layouts.
import { start } from './boot.mjs';
const { out, open, done } = await start(285000);
const survey = (p, sel = '#panel') => p.evaluate((sel) => {
  const vis = (e) => { const b = e.getBoundingClientRect(), cs = getComputedStyle(e); return b.width > 0 && b.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const root = document.querySelector(sel); if (!root || !vis(root)) return null; const rr = root.getBoundingClientRect();
  const btn = [...root.querySelectorAll('button')].filter(vis).map((b) => { const q = b.getBoundingClientRect(); const k = b.querySelector('kbd'); return { t: (b.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 70), exp: b.getAttribute('aria-expanded'), key: k && vis(k) ? k.textContent.trim() : (k ? '(hidden ' + k.textContent.trim() + ')' : null), cls: b.className, off: !!b.disabled, box: [Math.round(q.x), Math.round(q.y), Math.round(q.width), Math.round(q.height)], inView: q.top >= rr.top - 1 && q.bottom <= Math.min(innerHeight, rr.bottom) + 1 }; });
  const sealed = [...root.querySelectorAll('.sealed')].filter(vis).map((e) => e.textContent.trim().replace(/\s+/g, ' '));
  const small = []; const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = tw.nextNode())) { const t = n.textContent.trim(); if (!t) continue; const e = n.parentElement; if (!vis(e)) continue; const fs = parseFloat(getComputedStyle(e).fontSize); if (fs < 15) small.push(`${t.slice(0, 24)} ${fs}px`); }
  const st = document.getElementById('status').getBoundingClientRect(); const L = document.getElementById('last'); const lb = L && !L.hidden && getComputedStyle(L).display !== 'none' ? L.getBoundingClientRect() : null; const under = lb ? btn.filter((b) => b.box[1] < lb.bottom && b.box[1] + b.box[3] > lb.top && b.box[0] < lb.right && b.box[0] + b.box[2] > lb.left).map((b) => b.t.slice(0, 30)) : []; const gold = [...document.querySelectorAll('#panel .btn.main:not(:disabled), #deeds .btn.main:not(:disabled)')].filter(vis).map((b) => b.textContent.trim().replace(/\s+/g, ' ').slice(0, 30));
  return { strip: lb && [Math.round(lb.x), Math.round(lb.y), Math.round(lb.width), Math.round(lb.height)], under, gold, statusH: Math.round(st.height), box: [Math.round(rr.x), Math.round(rr.y), Math.round(rr.width), Math.round(rr.height)], scroll: [root.scrollHeight, root.clientHeight], picture: Math.round(rr.top - st.bottom), buttons: btn, sealed, small: [...new Set(small)].slice(0, 8) };
}, sel);
const state = (p) => p.evaluate(() => { const g = window.questron.game, s = g.s; return { hp: s.hero.hp, fight: s.fight && { n: s.fight.foes.length, hp: s.fight.foes.map((q) => q.hp), monster: s.fight.monster }, log: s.log.slice(-4).map((l) => l.t), spells: [...s.hero.spells], town: g.townDef?.name ?? null }; });
try {
  for (const [name, vp, touch] of [['d', { width: 1280, height: 800 }, false], ['p', { width: 390, height: 844 }, true], ['w', { width: 844, height: 390 }, true]]) {
    const o = out[name] = {}; const p = await open(vp, touch);
    const tapBtn = async (re, scope = '') => { const c = await p.evaluate(([src, scope]) => { const r = new RegExp(src); const b = [...document.querySelectorAll((scope ? scope + ' ' : '') + 'button')].filter((x) => x.offsetParent && !x.disabled).find((x) => r.test((x.getAttribute('aria-label') || x.textContent).trim().replace(/\s+/g, ' ')) || r.test(x.textContent.trim().replace(/\s+/g, ' '))); if (!b) return null; b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }, [re, scope]); if (c) { if (touch) await p.touchscreen.tap(c[0], c[1]); else await p.mouse.click(c[0], c[1]); } return !!c; };
    await tapBtn('^New game'); await p.waitForTimeout(1000); await tapBtn('^Begin'); await p.waitForTimeout(2500); await p.old();
    for (let i = 0; i < 8; i++) { if (!(await tapBtn('^Skip')) && !(await tapBtn('^Step ashore'))) break; await p.waitForTimeout(1800); }
    await p.waitForTimeout(2500); await p.old(); await p.waitForTimeout(400); await tapBtn('^I know my way'); await p.waitForTimeout(600);
    const visit = async (re) => { await tapBtn('^Menu'); await p.waitForTimeout(700); await tapBtn('Visit any place'); await p.waitForTimeout(700); const ok = await tapBtn(re); await p.waitForTimeout(3500); await p.old(); await p.waitForTimeout(600); return ok; };
    // ---- a Knight with fourteen weapons and every spell, in a fight on the heath
    o.visit = await visit('^The heath by Big Oak$');
    let met = false; for (let i = 0; i < 3 && !met; i++) { await p.evaluate(() => window.questron.act(() => { const g = window.questron.game; for (let k = 0; k < 3000 && !g.s.fight; k++) { if (g.meets(2, 1) && g.s.fight.stranger) { g.s.fight = null; g.events.length = 0; } } })); await p.waitForTimeout(3500); met = await p.evaluate(() => !!window.questron.game.s.fight); }
    await p.old(); await p.waitForTimeout(800);
    o.fight = await state(p); o.fightPanel = await survey(p); await p.shot(`r8-${name}-06-knight-fight`);
    if (!touch) await p.keyboard.press('b'); else await tapBtn('^Book of Magic'); await p.waitForTimeout(900);
    o.bookOpen = await survey(p); await p.shot(`r8-${name}-07-knight-book`);
    if (!touch) { await p.keyboard.press('b'); await p.waitForTimeout(500); o.closedByB = await p.evaluate(() => !document.querySelector('#panel .tome')); }
    else { await tapBtn('^Book of Magic'); await p.waitForTimeout(500); }
    // with no spell of his own: what a digit does
    if (!touch) { await p.evaluate(() => { window.questron.game.s.hero.spells = [0, 0, 0, 0]; window.questron.act(() => {}); }); await p.waitForTimeout(400); const b4 = await state(p); await p.keyboard.press('1'); await p.waitForTimeout(1200); const a4 = await state(p); o.digitNoSpell = { before: { hp: b4.hp, foe: b4.fight?.hp }, after: { hp: a4.hp, foe: a4.fight?.hp, log: a4.log } };
      await p.keyboard.press('b'); await p.waitForTimeout(600); const b5 = await state(p); await p.keyboard.press('1'); await p.waitForTimeout(1200); const a5 = await state(p); o.digitBookOpen = { before: { hp: b5.hp, foe: b5.fight?.hp }, after: { hp: a5.hp, foe: a5.fight?.hp, log: a5.log }, open: await p.evaluate(() => !!document.querySelector('#panel .tome')) }; }
    // out of the fight
    await p.evaluate(() => { const g = window.questron.game; g.s.fight = null; g.events.length = 0; window.questron.act(() => {}); }); await p.waitForTimeout(900);
    // ---- several foes at once, with every spell again
    await p.evaluate(() => { const g = window.questron.game; g.s.hero.spells = [25, 25, 25, 25]; window.questron.act(() => {}); }); await p.waitForTimeout(400);
    let many = false; for (let i = 0; i < 4 && !many; i++) { await p.evaluate(() => window.questron.act(() => { const g = window.questron.game; for (let k = 0; k < 8000 && !g.s.fight; k++) { if (g.meets(2, 1) && (g.s.fight.stranger || g.s.fight.foes.length < 4)) { g.s.fight = null; g.events.length = 0; } } })); await p.waitForTimeout(3500); many = await p.evaluate(() => !!window.questron.game.s.fight); }
    await p.old(); await p.waitForTimeout(800); o.many = await state(p); o.manyPanel = await survey(p); await p.shot(`r8-${name}-10-many`);
    await p.evaluate(() => { const g = window.questron.game; g.s.fight = null; g.events.length = 0; window.questron.act(() => {}); }); await p.waitForTimeout(900);
    // ---- a castle with the guards roused and no spell to cast
    o.castle = await visit('^Redstone Castle$');
    await p.evaluate(() => { const g = window.questron.game; g.s.hero.spells = [0, 0, 0, 0]; g.s.town.hostile = true; window.questron.act(() => {}); }); await p.waitForTimeout(900); await p.old(); await p.waitForTimeout(400);
    o.castleDeeds = await survey(p, '#deeds'); o.castlePanel = (await survey(p))?.buttons.map((b) => b.t + (b.key ? ` {${b.key}}` : '')); await p.shot(`r8-${name}-08-castle-roused`);
    if (!touch) await p.keyboard.press('b'); else await tapBtn('^Book of Magic'); await p.waitForTimeout(900);
    o.castleBook = await survey(p, '#menu'); o.castleBookFocus = await p.focusNow(); await p.shot(`r8-${name}-09-castle-book`);
    o.faults = p.faults; await p.context().close();
  }
} catch (e) { out.failed = String(e.stack || e).slice(0, 900); }
await done();
