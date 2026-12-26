// Seventh check, at bdbd467: the Book of Magic for a new hero: in the first fight, by its key, and in the Satchel. Three layouts.
import { start } from './boot.mjs';
const { out, open, done } = await start(285000);
const survey = (p, sel = '#panel') => p.evaluate((sel) => {
  const vis = (e) => { const b = e.getBoundingClientRect(), cs = getComputedStyle(e); return b.width > 0 && b.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const root = document.querySelector(sel); if (!root || !vis(root)) return null; const rr = root.getBoundingClientRect();
  const btn = [...root.querySelectorAll('button')].filter(vis).map((b) => { const q = b.getBoundingClientRect(); const k = b.querySelector('kbd'); return { t: (b.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 70), aria: b.getAttribute('aria-label'), exp: b.getAttribute('aria-expanded'), key: k && vis(k) ? k.textContent.trim() : (k ? '(hidden ' + k.textContent.trim() + ')' : null), cls: b.className, off: !!b.disabled, box: [Math.round(q.x), Math.round(q.y), Math.round(q.width), Math.round(q.height)], inView: q.top >= 0 && q.bottom <= innerHeight }; });
  const sealed = [...root.querySelectorAll('.sealed')].filter(vis).map((e) => e.textContent.trim().replace(/\s+/g, ' '));
  const tome = root.querySelector('.tome'); const tp = tome && tome.querySelector(':scope > p');
  const small = []; const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = tw.nextNode())) { const t = n.textContent.trim(); if (!t) continue; const e = n.parentElement; if (!vis(e)) continue; const fs = parseFloat(getComputedStyle(e).fontSize); if (fs < 15) small.push(`${t.slice(0, 24)} ${fs}px <${e.tagName.toLowerCase()}.${e.className}>`); }
  const st = document.getElementById('status').getBoundingClientRect(); const L = document.getElementById('last'); const lb = L && !L.hidden && getComputedStyle(L).display !== 'none' ? L.getBoundingClientRect() : null; const under = lb ? btn.filter((b) => b.box[1] < lb.bottom && b.box[1] + b.box[3] > lb.top && b.box[0] < lb.right && b.box[0] + b.box[2] > lb.left).map((b) => b.t.slice(0, 30)) : []; const gold = [...document.querySelectorAll('#panel .btn.main:not(:disabled), #deeds .btn.main:not(:disabled)')].filter(vis).map((b) => b.textContent.trim().replace(/\s+/g, ' ').slice(0, 30));
  return { strip: lb && [Math.round(lb.x), Math.round(lb.y), Math.round(lb.width), Math.round(lb.height)], under, gold, statusH: Math.round(st.height), box: [Math.round(rr.x), Math.round(rr.y), Math.round(rr.width), Math.round(rr.height)], scroll: [root.scrollHeight, root.clientHeight], picture: Math.round(rr.top - st.bottom), tomeText: tp && tp.textContent, tomeBox: tome && (() => { const q = tome.getBoundingClientRect(); return [Math.round(q.y), Math.round(q.height), q.bottom <= innerHeight]; })(), buttons: btn, sealed, small: small.slice(0, 10) };
}, sel);
const state = (p) => p.evaluate(() => { const g = window.questron.game, s = g.s; return { hp: s.hero.hp, fight: s.fight && { n: s.fight.foes.length, hp: s.fight.foes.map((q) => q.hp), monster: s.fight.monster }, log: s.log.slice(-5).map((l) => l.t), spells: [...s.hero.spells], town: g.townDef?.name ?? null }; });
try {
  for (const [name, vp, touch] of [['d', { width: 1280, height: 800 }, false], ['p', { width: 390, height: 844 }, true], ['w', { width: 844, height: 390 }, true]]) {
    const o = out[name] = {}; const p = await open(vp, touch);
    const tapBtn = async (re, scope = '') => { const c = await p.evaluate(([src, scope]) => { const r = new RegExp(src); const b = [...document.querySelectorAll((scope ? scope + ' ' : '') + 'button')].filter((x) => x.offsetParent && !x.disabled).find((x) => r.test((x.getAttribute('aria-label') || x.textContent).trim().replace(/\s+/g, ' ')) || r.test(x.textContent.trim().replace(/\s+/g, ' '))); if (!b) return null; b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }, [re, scope]); if (c) { if (touch) await p.touchscreen.tap(c[0], c[1]); else await p.mouse.click(c[0], c[1]); } return !!c; };
    await tapBtn('^New game'); await p.waitForTimeout(1000); await tapBtn('^Begin'); await p.waitForTimeout(2500); await p.old();
    for (let i = 0; i < 8; i++) { if (!(await tapBtn('^Skip')) && !(await tapBtn('^Step ashore'))) break; await p.waitForTimeout(1800); }
    await p.waitForTimeout(2500); await p.old(); await p.waitForTimeout(400); await tapBtn('^I know my way'); await p.waitForTimeout(600);
    o.start = await state(p);
    // ---- on the road, before any fight: the key, or the Satchel
    if (!touch) { await p.keyboard.press('b'); await p.waitForTimeout(900); o.roadKeyB = { focus: await p.focusNow(), menu: await survey(p, '#menu') }; await p.shot(`r8-${name}-01-road-book`); await p.keyboard.press('Escape'); await p.waitForTimeout(600); o.afterEsc = { focus: await p.focusNow(), open: await p.evaluate(() => !document.getElementById('menu').hidden) }; if (o.afterEsc.open) { await p.keyboard.press('Escape'); await p.waitForTimeout(500); } }
    else { await tapBtn('^Satchel'); await p.waitForTimeout(900); o.satchelRead = await tapBtn('^Read the Book of Magic'); await p.waitForTimeout(700); o.roadSatchel = await survey(p, '#menu'); await p.shot(`r8-${name}-01-road-book`); await tapBtn('^Close the Book of Magic'); await p.waitForTimeout(400); await p.evaluate(() => { const b = [...document.querySelectorAll('#menu button')].find((x) => /Back to the game|Close$/.test((x.getAttribute('aria-label') || x.textContent).trim())); if (b) b.click(); }); await p.waitForTimeout(600); await p.evaluate(() => { if (!document.getElementById('menu').hidden) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); }); await p.waitForTimeout(400); o.menuStillOpen = await p.evaluate(() => !document.getElementById('menu').hidden); }
    // ---- the first fight
    let met = false; for (let i = 0; i < 3 && !met; i++) { await p.evaluate(() => window.questron.act(() => { const g = window.questron.game; for (let k = 0; k < 3000 && !g.s.fight; k++) { if (g.meets(2, 0) && (g.s.fight.stranger || g.s.fight.foes.length > 1)) { g.s.fight = null; g.events.length = 0; } } })); await p.waitForTimeout(3500); met = await p.evaluate(() => !!window.questron.game.s.fight); }
    await p.old(); await p.waitForTimeout(800);
    o.fight = await state(p); o.fightPanel = await survey(p); await p.shot(`r8-${name}-02-fight`);
    if (!touch) await p.keyboard.press('b'); else await tapBtn('^Book of Magic'); await p.waitForTimeout(900);
    o.bookOpen = await survey(p); o.bookFocus = await p.focusNow(); await p.shot(`r8-${name}-03-fight-book`);
    if (!touch) { o.tabs = []; for (let i = 0; i < 7; i++) { await p.keyboard.press('Tab'); o.tabs.push(await p.focusNow()); } }
    const before = await state(p);
    o.readTap = await tapBtn('^Magic Missile', '#panel .tome'); await p.waitForTimeout(2500);
    const after = await state(p); o.read = { before: { hp: before.hp, foe: before.fight?.hp }, after: { hp: after.hp, foe: after.fight?.hp, log: after.log }, stillOpen: await p.evaluate(() => !!document.querySelector('#panel .tome')), strip: await p.evaluate(() => { const e = document.getElementById('last'); return e && !e.hidden ? e.innerText.replace(/\n+/g, ' | ').slice(0, 200) : null; }) };
    await p.shot(`r8-${name}-04-after-read`);
    // too few hit points: what the list says
    o.poor = await p.evaluate(() => { const g = window.questron.game; if (!g.s.fight) return null; g.s.hero.hp = 60; window.questron.act(() => {}); return [0, 1, 2, 3].map((i) => g.unread(i)); });
    if (o.poor) { if (!touch) await p.keyboard.press('b'); else await tapBtn('^Book of Magic'); await p.waitForTimeout(800); o.poorOpen = await survey(p); await p.shot(`r8-${name}-05-book-poor`); }
    // digits with the Book open, and several foes at once
    if (!touch && o.poor) { const b6 = await state(p); await p.keyboard.press('1'); await p.waitForTimeout(1200); const a6 = await state(p); o.digitBookOpen = { before: { hp: b6.hp, foe: b6.fight?.hp }, after: { hp: a6.hp, foe: a6.fight?.hp, log: a6.log } }; }
    await p.evaluate(() => { const g = window.questron.game; g.s.fight = null; g.events.length = 0; g.s.hero.hp = 200; window.questron.act(() => {}); }); await p.waitForTimeout(900);
    let many = false; for (let i = 0; i < 4 && !many; i++) { await p.evaluate(() => window.questron.act(() => { const g = window.questron.game; for (let k = 0; k < 6000 && !g.s.fight; k++) { if (g.meets(2, 0) && (g.s.fight.stranger || g.s.fight.foes.length < 3)) { g.s.fight = null; g.events.length = 0; } } })); await p.waitForTimeout(3500); many = await p.evaluate(() => !!window.questron.game.s.fight); }
    await p.old(); await p.waitForTimeout(800); o.many = await state(p); o.manyPanel = await survey(p); await p.shot(`r8-${name}-10-many`);
    o.faults = p.faults; await p.context().close();
  }
} catch (e) { out.failed = String(e.stack || e).slice(0, 900); }
await done();
