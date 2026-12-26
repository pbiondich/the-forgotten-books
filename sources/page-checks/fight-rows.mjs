// The fight's first rows for a Knight, in a fight settled on the map and in a full scene, with a short, a middling and the longest weapon name.
// For Attack, Fight it out and Run: the size of the button, how many lines its words take, and whether the small note fits inside the button.
// Run from a clone of the game:  QWEB=$PWD/web QSHOTS=/tmp/ux-shots node fight-rows.mjs      LAYOUTS=w for the sideways phone only
import { start } from './boot.mjs';
const { out, open, done } = await start(520000);
const WANT = (process.env.LAYOUTS || 'd,p,w').split(',');
const rows = (p) => p.evaluate(() => {
  const pn = document.getElementById('panel'), pr = pn.getBoundingClientRect();
  const st = [...pn.querySelectorAll('.stack')].find((s) => s.querySelector('[data-k="auto"]')); if (!st) return null;
  const R = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.left - pr.left), Math.round(b.top - pr.top), Math.round(b.width), Math.round(b.height)]; };
  const btns = [...st.querySelectorAll('button')].map((b) => {
    const r = b.getBoundingClientRect(), cs = getComputedStyle(b), sm = b.querySelector('small'), sr = sm && sm.getBoundingClientRect(), sc = sm && getComputedStyle(sm);
    // the note's own words, measured by a range so that a nowrap line that is wider than its box still counts in full
    let words = null; if (sm) { const g = document.createRange(); g.selectNodeContents(sm); const q = g.getBoundingClientRect(); words = [Math.round(q.left - r.left), Math.round(r.right - q.right), Math.round(q.width), Math.round(q.height)]; }
    return { k: b.dataset.k, gold: b.classList.contains('main'), text: b.textContent.trim().replace(/\s+/g, ' '), box: R(b), pad: cs.padding, note: sm && sm.textContent.trim(), noteSize: sc && sc.fontSize, noteLines: sm ? Math.round(sr.height / (parseFloat(sc.lineHeight) || parseFloat(sc.fontSize) * 1.15)) : null,
      noteInside: words ? { left: words[0], right: words[1], width: words[2] } : null, noteSpills: words ? words[0] < 0 || words[1] < 0 : false, cut: b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1, overflow: cs.overflow };
  });
  const tops = [...new Set(btns.map((b) => b.box[1]))].sort((a, b) => a - b);
  return { panel: [pn.scrollHeight, pn.clientHeight], more: pn.dataset.more, rowsTall: tops.map((t) => Math.max(...btns.filter((b) => b.box[1] === t).map((b) => b.box[3]))), btns };
});
try {
  for (const [name, vp, touch] of [['d', { width: 1280, height: 800 }, false], ['p', { width: 390, height: 844 }, true], ['w', { width: 844, height: 390 }, true]]) {
    if (!WANT.includes(name)) continue;
    const o = out[name] = {}; const p = await open(vp, touch);
    const tapBtn = async (re) => { const c = await p.evaluate((src) => { const r = new RegExp(src); const b = [...document.querySelectorAll('button')].filter((x) => x.offsetParent && !x.disabled).find((x) => r.test((x.getAttribute('aria-label') || x.textContent).trim().replace(/\s+/g, ' ')) || r.test(x.textContent.trim().replace(/\s+/g, ' '))); if (!b) return null; b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }, re); if (c) { if (touch) await p.touchscreen.tap(c[0], c[1]); else await p.mouse.click(c[0], c[1]); } return !!c; };
    await tapBtn('^New game'); await p.waitForTimeout(1000); await tapBtn('^Begin'); await p.waitForTimeout(2500); await p.old();
    for (let i = 0; i < 8; i++) { if (!(await tapBtn('^Skip')) && !(await tapBtn('^Step ashore'))) break; await p.waitForTimeout(1800); }
    await p.waitForTimeout(2500); await p.old(); await p.waitForTimeout(400); await tapBtn('^I know my way'); await p.waitForTimeout(600);
    await tapBtn('^Menu'); await p.waitForTimeout(700); await tapBtn('Visit any place'); await p.waitForTimeout(700); o.visit = await tapBtn('^The heath by Big Oak$'); await p.waitForTimeout(3500); await p.old(); await p.waitForTimeout(600);
    const meet = async () => { let met = false; for (let i = 0; i < 4 && !met; i++) { await p.evaluate(() => window.questron.act(() => { const g = window.questron.game; for (let k = 0; k < 8000 && !g.s.fight; k++) { if (g.meets(2, 1) && (g.s.fight.stranger || g.s.fight.foes.length > 1)) { g.s.fight = null; g.events.length = 0; } } })); await p.waitForTimeout(3500); met = await p.evaluate(() => !!window.questron.game.s.fight); } await p.old(); await p.waitForTimeout(800); return met; };
    const endFight = async () => { await p.evaluate(() => { const g = window.questron.game; g.s.fight = null; g.events.length = 0; window.questron.act(() => {}); }); await p.waitForTimeout(900); };
    for (const kind of ['none', 'all']) {            // 'none': every fight is settled on the map.  'all': every fight has its full scene
      await p.evaluate((kind) => { window.questronSky.sky.meet = kind; }, kind);
      for (const w of [12, 9, 0]) {                  // Broadsword, Weighted Spear (the longest name), Dagger
        await p.evaluate((w) => { const h = window.questron.game.s.hero; h.weapons[w] = h.weapons[w] || 1; h.weapon = w; window.questron.act(() => {}); }, w);
        const met = await meet(); const key = `${kind === 'none' ? 'onMap' : 'scene'}-${w}`;
        o[key] = met ? await rows(p) : 'no fight'; await p.shot(`rows-${name}-${key}`); await endFight();
      }
    }
    o.faults = p.faults; await p.context().close();
  }
} catch (e) { out.failed = String(e.stack || e).slice(0, 700); }
await done();
