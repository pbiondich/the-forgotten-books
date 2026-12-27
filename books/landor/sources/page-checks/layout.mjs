import { start } from './boot.mjs';
const { out, open, done } = await start(230000);
const lay = (p) => p.evaluate(() => {
  const box = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height), w: Math.round(b.width), shown: b.width > 0 && cs.visibility !== 'hidden' && cs.display !== 'none', text: (e.innerText || '').replace(/\s+/g, ' ').slice(0, 90) }; };
  const pn = document.getElementById('panel');
  const s = box('#status'), pa = box('#panel'), bar = box('#bar'), last = box('#last');
  const span = document.querySelector('#last > span > span'); let lines = null; if (span) { const lh = parseFloat(getComputedStyle(span).lineHeight) || 20; lines = Math.round(span.getBoundingClientRect().height / lh); }
  return { hands: document.documentElement.dataset.hands || document.body.dataset.hands || null, status: s && s.h, panelTop: pa && pa.top, panelH: pa && pa.h, picture: pa && s ? pa.top - s.bottom : null, bar: bar && bar.h, last: last && { h: last.h, lines, text: last.text }, panelScroll: [pn.scrollHeight, pn.clientHeight], task: box('#panel .task h2'), pill: box('.pill'), chart: box('#chart'), kbd: [...document.querySelectorAll('#bar kbd')].filter((k) => k.offsetParent && getComputedStyle(k).display !== 'none').length };
});
try {
  for (const [name, vp] of [['p', { width: 390, height: 844 }], ['w', { width: 844, height: 390 }]]) {
    const o = out[name] = {}; const p = await open(vp, true);
    const tapBtn = async (re) => { const c = await p.evaluate((src) => { const r = new RegExp(src); const b = [...document.querySelectorAll('button')].filter((x) => x.offsetParent && !x.disabled).find((x) => r.test(x.textContent.trim().replace(/\s+/g, ' '))); if (!b) return null; b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }, re); if (c) await p.touchscreen.tap(c[0], c[1]); return !!c; };
    await tapBtn('^New game'); await p.waitForTimeout(1000); await tapBtn('^Begin'); await p.waitForTimeout(2500); await p.old();
    for (let i = 0; i < 8; i++) { if (!(await tapBtn('^Skip')) && !(await tapBtn('^Step ashore'))) break; await p.waitForTimeout(1800); }
    await p.waitForTimeout(2500); await p.old(); await p.waitForTimeout(400);
    o.shore = await lay(p);
    await tapBtn('^I know my way'); await p.waitForTimeout(600);
    o.road = await lay(p);
    // walk north into Folman by the game's own walking hook if there is one, else by a tap on the ground north of the hero
    const hero = await p.evaluate(() => { const c = document.getElementById('view').getBoundingClientRect(); return [c.x + c.width / 2, c.y + c.height / 2, c.width, c.height]; });
    for (let i = 0; i < 6; i++) { if (await p.evaluate(() => !!window.questron.game.s.town)) break; await p.evaluate(() => window.questron.act && window.questron.game.step ? null : null); await p.touchscreen.tap(hero[0], hero[1] - 40 - i * 6); await p.waitForTimeout(2200); }
    await p.old(); await p.waitForTimeout(600);
    o.town = await p.evaluate(() => window.questron.game.townDef?.name ?? null);
    o.folman = await lay(p); await p.shot(`r5-${name}-01-folman`);
    await tapBtn('^Armour'); let w = null; for (let i = 0; i < 40; i++) { await p.waitForTimeout(300); w = await p.win(); if (w) break; } await p.waitForTimeout(800);
    o.armourWin = w && w.size; o.armourFocus = await p.focusNow();
    await tapBtn('^Step away'); await p.waitForTimeout(900);
    o.counter = await lay(p); o.counterPanel = await p.btns('#panel'); await p.shot(`r5-${name}-02-counter`);
    await tapBtn('^Menu'); await p.waitForTimeout(700); await tapBtn('Visit any place'); await p.waitForTimeout(700); await tapBtn('^Santor$'); await p.waitForTimeout(3500); await p.old(); await p.waitForTimeout(600);
    o.santor = await lay(p); o.santorPanel = await p.btns('#panel'); await p.shot(`r5-${name}-03-santor`);
    o.faults = p.faults; await p.context().close();
  }
} catch (e) { out.failed = String(e.stack || e).slice(0, 700); }
await done();
