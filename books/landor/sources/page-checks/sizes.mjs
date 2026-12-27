import { start } from './boot.mjs';
const { out, open, done } = await start(230000);
const small = (p) => p.evaluate(() => { const seen = {}; for (const e of document.querySelectorAll('body *')) { if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') continue; const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none') continue; const own = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(' '); if (!own) continue; const b = e.getBoundingClientRect(); if (b.width < 2 || b.height < 2) continue; if (e.closest('[inert]') && false) continue; const f = Math.round(parseFloat(cs.fontSize) * (parseFloat(cs.zoom) || 1) * 10) / 10; if (f < 15) { (seen[f] ??= []).push(own.slice(0, 28) + ' <' + (e.className || e.tagName).toString().slice(0, 16) + '>'); } } const o = {}; for (const k of Object.keys(seen).sort((a, b) => a - b)) o[k] = [...new Set(seen[k])].slice(0, 8); return o; });
try {
  for (const [name, vp, touch] of [['d', { width: 1280, height: 800 }, false], ['p', { width: 390, height: 844 }, true], ['w', { width: 844, height: 390 }, true]]) {
    const o = out[name] = {}; const p = await open(vp, touch);
    await p.newGame(); await p.ashore(); await p.tapOn('^I know my way'); await p.waitForTimeout(400);
    o.road = await small(p);
    await p.tapOn('^Menu'); await p.waitForTimeout(700); o.menu = await small(p);
    await p.evaluate(() => [...document.querySelectorAll('button')].find((b) => /Visit any place/.test(b.textContent))?.click()); await p.waitForTimeout(700);
    await p.evaluate(() => [...document.querySelectorAll('button')].find((b) => /^Santor$/.test(b.textContent.trim()))?.click()); await p.waitForTimeout(3500); await p.old(); await p.waitForTimeout(500);
    await p.evaluate(() => { const h = window.questron.game.s.hero; h.rank = 1; h.hp = 65; h.food = 30; h.bank = 1200; h.gold = 6000; window.questron.act(() => window.questron.game.wait()); }); await p.waitForTimeout(900);
    o.santor = await small(p); await p.shot(`r5-${name}-04-santor-hurt`);
    o.notes = await p.evaluate(() => [...document.querySelectorAll('#panel button small, #panel button .note, #deeds button small, #panel button kbd, #deeds button kbd')].filter((e) => e.offsetParent).map((e) => e.textContent.trim() + ' ' + getComputedStyle(e).fontSize + ' ' + getComputedStyle(e).color).slice(0, 14));
    // a shop window
    await p.evaluate(() => [...document.querySelectorAll('#panel button')].find((b) => /^Weapons/.test(b.textContent.trim()))?.click()); let w = null; for (let i = 0; i < 50; i++) { await p.waitForTimeout(300); w = await p.win(); if (w) break; } await p.waitForTimeout(700);
    o.weapons = await small(p);
    await p.tapOn('^Step away'); await p.waitForTimeout(800);
    await p.evaluate(() => [...document.querySelectorAll('#bar button')].find((b) => /^Satchel/.test(b.textContent.trim()))?.click()); await p.waitForTimeout(800);
    o.satchel = await small(p);
    await p.evaluate(() => [...document.querySelectorAll('[role=tab]')].find((b) => /^Journal/.test(b.textContent.trim()))?.click()); await p.waitForTimeout(600);
    o.journal = await small(p);
    await p.evaluate(() => [...document.querySelectorAll('[role=tab]')].find((b) => /^Map/.test(b.textContent.trim()))?.click()); await p.waitForTimeout(900);
    o.map = await small(p);
    o.faults = p.faults; await p.context().close();
  }
} catch (e) { out.failed = String(e.stack || e).slice(0, 700); }
await done();
