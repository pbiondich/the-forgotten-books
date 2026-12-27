import { start } from './boot.mjs';
const { out, open, done } = await start(230000);
const tiny = (p) => p.evaluate(() => { const res = []; let n = 0; for (const e of document.querySelectorAll('button, input, [role=button], [role=tab], [role=radio], a[href]')) { if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') continue; const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || e.disabled) continue; if (e.closest('[inert]')) continue; const b = e.getBoundingClientRect(); if (b.width < 2 || b.height < 2) continue; if (b.bottom < 0 || b.top > innerHeight) continue; n++; if (b.width < 43.5 || b.height < 43.5) res.push(((e.getAttribute('aria-label') || e.textContent || e.type || '').trim().replace(/\s+/g, ' ').slice(0, 30) || e.tagName) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height)); } return { controls: n, under44: res }; });
try {
  for (const [name, vp] of [['p', { width: 390, height: 844 }], ['w', { width: 844, height: 390 }]]) {
    const o = out[name] = {}; const p = await open(vp, true);
    const tapBtn = async (re) => { const c = await p.evaluate((src) => { const r = new RegExp(src); const b = [...document.querySelectorAll('button')].filter((x) => x.offsetParent && !x.disabled).find((x) => r.test(x.textContent.trim().replace(/\s+/g, ' '))); if (!b) return null; b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }, re); if (c) await p.touchscreen.tap(c[0], c[1]); return !!c; };
    o.title = await tiny(p);
    await tapBtn('^New game'); await p.waitForTimeout(1000); o.newGame = await tiny(p); await tapBtn('^Begin'); await p.waitForTimeout(2500); await p.old();
    o.opening = await tiny(p);
    for (let i = 0; i < 8; i++) { if (!(await tapBtn('^Skip')) && !(await tapBtn('^Step ashore'))) break; await p.waitForTimeout(1800); }
    await p.waitForTimeout(2500); await p.old(); await p.waitForTimeout(400);
    o.shore = await tiny(p);
    await tapBtn('^I know my way'); await p.waitForTimeout(600); o.road = await tiny(p);
    await tapBtn('^Menu'); await p.waitForTimeout(700); o.menu = await tiny(p);
    await tapBtn('^Settings'); await p.waitForTimeout(700); o.settings = await tiny(p);
    await p.evaluate(() => [...document.querySelectorAll('button')].find((b) => /^Back$|^Menu$/.test(b.textContent.trim()) && b.closest('[role=dialog]') && !b.closest('[role=tablist]'))?.click()); await p.waitForTimeout(500);
    await p.evaluate(() => [...document.querySelectorAll('[role=tab]')].find((b) => /^Menu/.test(b.textContent.trim()))?.click()); await p.waitForTimeout(500);
    await tapBtn('Visit any place'); await p.waitForTimeout(700); await tapBtn('^Santor$'); await p.waitForTimeout(3500); await p.old(); await p.waitForTimeout(600);
    o.where = await p.evaluate(() => window.questron.game.townDef?.name ?? null);
    await p.evaluate(() => { const h = window.questron.game.s.hero; h.rank = 1; h.hp = 65; h.food = 30; h.bank = 1200; h.gold = 6000; window.questron.act(() => window.questron.game.wait()); }); await p.waitForTimeout(900);
    o.santor = await tiny(p);
    const shop = async (re, key) => { await tapBtn(re); let w = null; for (let i = 0; i < 50; i++) { await p.waitForTimeout(300); w = await p.win(); if (w) break; } await p.waitForTimeout(800); o[key] = await tiny(p); await tapBtn('^Step away'); await p.waitForTimeout(900); };
    await shop('^Weapons', 'weapons'); o.counter = await tiny(p);
    await tapBtn('^Elsewhere in town'); await p.waitForTimeout(500);
    await shop('^Healer', 'healer'); await tapBtn('^Elsewhere in town'); await p.waitForTimeout(500);
    await shop('^Bank', 'bank');
    await tapBtn('^Satchel'); await p.waitForTimeout(800); o.satchel = await tiny(p);
    await p.evaluate(() => [...document.querySelectorAll('[role=tab]')].find((b) => /^Journal/.test(b.textContent.trim()))?.click()); await p.waitForTimeout(600); o.journal = await tiny(p);
    await p.evaluate(() => [...document.querySelectorAll('[role=tab]')].find((b) => /^Map/.test(b.textContent.trim()))?.click()); await p.waitForTimeout(900); o.map = await tiny(p);
    o.faults = p.faults; await p.context().close();
  }
} catch (e) { out.failed = String(e.stack || e).slice(0, 700); }
await done();
