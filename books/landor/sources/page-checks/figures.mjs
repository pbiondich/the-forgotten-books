// Composes the document's figures from the screenshots: one white card per figure, labels above each screen, saved as JPEG at twice the sharpness.
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
const { chromium } = createRequire(import.meta.url)('playwright');
const DIR = process.env.QSHOTS || '/tmp/ux-shots'; // the folder pictures.mjs wrote to; the figures go to its figs/ folder, which must exist
const lab = (a, b) => `<figcaption><b>${a}</b>${b ? ` <span>${b}</span>` : ''}</figcaption>`;
const shotOf = (file, w, a, b) => `<figure>${lab(a, b)}<img src="${file}" width="${w}"></figure>`;
const BEFORE = 'the game called clunky, 08:08 UTC', NOW = 'as reviewed, 11:41 UTC';
const figs = {
  'fig1-three-screens': `<div class="row"><div class="col">${shotOf('after-d-02-road.png', 760, 'Computer', '1280 by 800')}${shotOf('after-w-02-road.png', 760, 'Phone held sideways', '844 by 390')}</div>${shotOf('after-p-02-road.png', 403, 'Phone held upright', '390 by 844')}</div>`,
  'fig2-road-phone': `<div class="row">${shotOf('before-p-02-road.png', 390, 'Before', BEFORE)}${shotOf('after-p-02-road.png', 390, 'Now', NOW)}</div>`,
  'fig3-fight-phone': `<div class="row">${shotOf('before-p-03-fight.png', 390, 'Before', BEFORE)}${shotOf('after-p-03-fight.png', 390, 'Now', NOW)}</div>`,
  'fig4-fight-computer': `<div class="col">${shotOf('before-d-03-fight.png', 1000, 'Before', BEFORE)}${shotOf('after-d-03-fight.png', 1000, 'Now', NOW)}</div>`,
  'fig5-book-open': `<div class="row">${shotOf('after-p-04-fight-book.png', 390, 'Upright, the Book of Magic open', 'the foe’s name and Attack have scrolled away')}<div class="col">${shotOf('after-w-03-fight.png', 844, 'Sideways, the Book closed', 'everything fits')}${shotOf('after-w-04-fight-book.png', 844, 'Sideways, the Book open', 'Attack, Fight it out, Run and the Book’s own button have scrolled away')}</div></div>`,
  'fig6-chest-question': `<div class="col">${shotOf('after-d-06-chest-ask.png', 1100, 'The question at a castle’s chest', 'the gold button that raised it stays lit under the picture')}</div>`,
};
const css = `body{margin:0;background:#fff}#fig{display:inline-block;padding:22px;background:#fff;font:17px/1.3 "DejaVu Sans",system-ui,sans-serif;color:#1c1b2e}.row{display:flex;gap:28px;align-items:flex-start}.col{display:flex;flex-direction:column;gap:22px}figure{margin:0;display:table}figcaption{display:table-caption;caption-side:top;margin:0 0 9px}figcaption span{color:#5a5870;margin-left:6px}img{display:block;border-radius:8px;outline:1px solid #b9b7c9}`;
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 2 });
const out = {};
for (const [name, body] of Object.entries(figs)) {
  await writeFile(`${DIR}/${name}.html`, `<!doctype html><meta charset="utf-8"><style>${css}</style><div id="fig">${body}</div>`);
  const p = await ctx.newPage(); await p.goto(`file://${DIR}/${name}.html`); await p.waitForLoadState('load'); await p.waitForTimeout(300);
  const el = p.locator('#fig'); const box = await el.boundingBox();
  await el.screenshot({ path: `${DIR}/figs/${name}.jpg`, type: 'jpeg', quality: 88 });
  out[name] = [Math.round(box.width), Math.round(box.height), await p.evaluate(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0))];
  await p.close();
}
await browser.close(); console.log(JSON.stringify(out));
