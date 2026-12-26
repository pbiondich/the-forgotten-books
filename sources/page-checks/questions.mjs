// Fifth check, at 001030c: the question at a castle chest and the warning at Rivercrest Tomb's stairs, on three layouts.
import { start } from './boot.mjs';
const { out, open, done } = await start(280000);
const lay = (p) => p.evaluate(() => {
  const vis = (e) => { if (!e) return false; const b = e.getBoundingClientRect(), cs = getComputedStyle(e); return b.width > 0 && b.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const pn = document.getElementById('panel'), side = document.getElementById('side'), last = document.getElementById('last'), st = document.getElementById('status'), bar = document.getElementById('bar');
  const btn = [...pn.querySelectorAll('button')].filter(vis).map((b) => { const r = b.getBoundingClientRect(); return { t: b.textContent.trim().replace(/\s+/g, ' ').slice(0, 40), cls: b.className, box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], inView: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, font: getComputedStyle(b).fontSize }; });
  const p = pn.querySelector('p'), h2 = pn.querySelector('h2');
  const pr = pn.getBoundingClientRect(), sr = st.getBoundingClientRect();
  return { ask: document.body.dataset.ask, hands: document.documentElement.dataset.hands || document.body.dataset.hands || null, h2: h2 && h2.textContent, text: p && p.textContent, textFont: p && getComputedStyle(p).fontSize, textBox: p && (() => { const r = p.getBoundingClientRect(); return [Math.round(r.y), Math.round(r.height)]; })(), panel: { top: Math.round(pr.top), h: Math.round(pr.height), scroll: [pn.scrollHeight, pn.clientHeight] }, side: side && [side.scrollHeight, side.clientHeight, side.scrollTop], picture: Math.round(pr.top - sr.bottom), status: Math.round(sr.height), bar: bar && Math.round(bar.getBoundingClientRect().height), lastShown: vis(last), buttons: btn };
});
try {
  for (const [name, vp, touch] of [['d', { width: 1280, height: 800 }, false], ['p', { width: 390, height: 844 }, true], ['w', { width: 844, height: 390 }, true]]) {
    const o = out[name] = {}; const p = await open(vp, touch);
    const tapBtn = async (re) => { const c = await p.evaluate((src) => { const r = new RegExp(src); const b = [...document.querySelectorAll('button')].filter((x) => x.offsetParent && !x.disabled).find((x) => r.test(x.textContent.trim().replace(/\s+/g, ' '))); if (!b) return null; b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }, re); if (c) { if (touch) await p.touchscreen.tap(c[0], c[1]); else await p.mouse.click(c[0], c[1]); } return !!c; };
    await tapBtn('^New game'); await p.waitForTimeout(1000); await tapBtn('^Begin'); await p.waitForTimeout(2500); await p.old();
    for (let i = 0; i < 8; i++) { if (!(await tapBtn('^Skip')) && !(await tapBtn('^Step ashore'))) break; await p.waitForTimeout(1800); }
    await p.waitForTimeout(2500); await p.old(); await p.waitForTimeout(400); await tapBtn('^I know my way'); await p.waitForTimeout(600);
    const visit = async (re) => { await tapBtn('^Menu'); await p.waitForTimeout(700); await tapBtn('Visit any place'); await p.waitForTimeout(700); const ok = await tapBtn(re); await p.waitForTimeout(3500); await p.old(); await p.waitForTimeout(600); return ok; };
    // ---- the castle's chest, as a hero of the first hour: rank 1, 221 of 400 hit points, 2,402 gold, a Staff, no magic
    o.castleVisit = await visit('^Redstone Castle$');
    o.castleSet = await p.evaluate(() => {
      const g = window.questron.game, s = g.s, h = s.hero, q = s.quest; Object.assign(h, { hp: 221, rank: 1, gold: 2402, spells: [0, 0, 0, 0] }); h.weapons = h.weapons.map((n, i) => (i === 0 || i === 3 ? 1 : 0)); h.weapon = 3; q.stage = 1; q.has = [0]; q.wand = 0;
      const def = g.townDef, m = def.map, D = [[0, -1], [1, 0], [0, 1], [-1, 0]]; let found = null;
      for (let y = 0; y < m.h && !found; y++) for (let x = 0; x < m.w && !found; x++) { const t = g.cell(x, y); if (t < 74 || t > 77) continue; for (let d = 0; d < 4; d++) { const hx = x - D[d][0], hy = y - D[d][1]; if (hx < 0 || hy < 0 || hx >= m.w || hy >= m.h) continue; const ht = g.cell(hx, hy); if (ht >= m.walk && !s.town.people.some((pp) => pp.x === hx && pp.y === hy)) { found = { chest: [x, y, t], at: [hx, hy], dir: d }; break; } } }
      if (!found) return { none: true, w: m.w, h: m.h, walk: m.walk };
      s.x = found.at[0]; s.y = found.at[1]; s.dir = found.dir; window.questron.act(() => {}); return { ...found, ahead: g.ahead && { label: g.ahead.label, ask: g.ahead.ask }, town: def.name, hostile: !!s.town.hostile };
    });
    await p.waitForTimeout(900); await p.old(); await p.waitForTimeout(500);
    o.castleBefore = { panel: await p.btns('#panel'), over: await p.btns('#here'), all: await p.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.offsetParent && /chest/i.test(b.textContent)).map((b) => { const r = b.getBoundingClientRect(); return { t: b.textContent.trim().replace(/\s+/g, ' '), cls: b.className, in: b.closest('[id]')?.id, box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] }; })) };
    await p.shot(`r6-${name}-01-chest-before`);
    if (touch) await tapBtn('^Open the chest'); else { await p.keyboard.press('o'); }
    await p.waitForTimeout(900);
    o.castleAsk = await lay(p); o.castleFocus = await p.focusNow(); await p.shot(`r6-${name}-02-chest-ask`);
    // the same question for the visiting Knight's kind of hero: ten Fireballs or more
    o.castleAskRich = await p.evaluate(() => { const g = window.questron.game; g.s.hero.spells = [0, 10, 0, 0]; return g.ahead && g.ahead.ask && g.ahead.ask.text; });
    o.castleAskGentle = await p.evaluate(() => { const g = window.questron.game; g.s.hero.spells = [0, 0, 0, 0]; const was = g.s.ease; g.s.ease = 'story'; const t = g.ahead && g.ahead.ask && g.ahead.ask.text; g.s.ease = was; return t; });
    if (touch) await tapBtn('^Never mind'); else await p.keyboard.press('Enter');
    await p.waitForTimeout(700); o.castleAfterNo = { ask: await p.evaluate(() => document.body.dataset.ask), hostile: await p.evaluate(() => !!window.questron.game.s.town.hostile), focus: await p.focusNow() };
    // ---- Rivercrest Tomb's stairs, as the same hero with the Emerald Key
    o.cathVisit = await visit('^Rivercrest Cathedral$');
    o.cathSet = await p.evaluate(() => {
      const g = window.questron.game, s = g.s, h = s.hero, q = s.quest; Object.assign(h, { hp: 221, rank: 1, gold: 2402, spells: [0, 0, 0, 0], food: 900 }); q.stage = 1; q.has = [0, 6]; q.wand = 0;
      const m = g.townDef.map, D = [[0, -1], [1, 0], [0, 1], [-1, 0]]; let found = null;
      for (const [cx, cy] of [[18, 4], [19, 4], [18, 3], [19, 3]]) { for (let d = 0; d < 4 && !found; d++) { const hx = cx - D[d][0], hy = cy - D[d][1]; if (hx >= 18 && hx <= 19 && hy >= 3 && hy <= 4) continue; const ht = g.cell(hx, hy); if (ht >= m.walk && !s.town.people.some((pp) => pp.x === hx && pp.y === hy)) found = { to: [cx, cy], at: [hx, hy], dir: d }; } if (found) break; }
      if (!found) return { none: true, town: g.townDef.name };
      s.x = found.at[0]; s.y = found.at[1]; s.dir = found.dir; window.questron.act(() => {}); return { ...found, town: g.townDef.name };
    });
    await p.waitForTimeout(700);
    if (o.cathSet && !o.cathSet.none) { await p.evaluate((d) => window.questron.act(() => window.questron.game.step(d)), o.cathSet.dir); await p.waitForTimeout(900); }
    o.tombAsk = await lay(p); o.tombFocus = await p.focusNow(); o.where = await p.evaluate(() => window.questron.game.townDef?.name); await p.shot(`r6-${name}-03-tomb-ask`);
    o.tombReady = await p.evaluate(() => { const g = window.questron.game, h = g.s.hero; h.hp = 400; h.spells = [0, 5, 0, 0]; g['dared'] = 0; const ev = g.events.length; window.questron.act(() => g.step(g.s.dir)); return { town: g.townDef?.name, ask: document.body.dataset.ask }; });
    await p.waitForTimeout(1500);
    o.afterReady = await p.evaluate(() => ({ town: window.questron.game.townDef?.name, ask: document.body.dataset.ask, panelText: document.getElementById('panel').innerText.replace(/\n+/g, ' | ').slice(0, 300) }));
    o.faults = p.faults; await p.context().close();
  }
} catch (e) { out.failed = String(e.stack || e).slice(0, 900); }
await done();
