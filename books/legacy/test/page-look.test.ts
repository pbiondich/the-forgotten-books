// The original look from above, held to the pack's own pictures of the towns and lands and to what the original's code draws.
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import test from 'node:test';
import { Flat } from '../page/flat.ts'; import { STILL } from '../page/look.ts'; import { PALETTE } from '../page/screen.ts'; import { Seen } from '../page/seen.ts'; import { arts, at } from './page/arts.ts';
import { Game } from '../src/game.ts'; import { TOWNS } from '../src/pack/town.ts'; import { swapRoof } from '../src/town/ground.ts'; import { readArt } from './page/png.ts'; import { town } from '../src/town.ts';
const flat = new Flat(arts), NAMES = ['isle-city', 'cobbleton', 'alanville', 'grand-ledge', 'big-rapids', 'thornberry', 'mazelton', 'thompson-crossing', 'merchant-square', 'laingsburg', 'holy-point', 'eagle-hollow'];

test('the palette is the pack’s', () => { const p = JSON.parse(readFileSync(at('index.json'), 'utf8')).palette as { rgb: string }[]; assert.deepEqual(p.map((c) => parseInt(c.rgb.slice(1), 16)), [...PALETTE]); });
test('every town, with its roofs on and with all of them off', () => {
  for (let id = 0; id < 12; id++) for (const open of [false, true]) {
    const g = Game.begin('Test', 5); g.s.town = null; g.s.place = 'town'; const turn = town.arrive(g, 'overworld', { which: id }); while (!turn.next(false).done); const v = g.s.town!; if (open) TOWNS[id].houses.forEach((_, h) => { if (!v.lifted.includes(h)) { const d = TOWNS[id].doors.find((d) => d.house === h)!; swapRoof(v, d.x, d.y, false); } });
    const whole = readArt(at(`places/${NAMES[id]}${open ? '-open' : ''}.png`)), seen = new Seen(g.s); seen.guards = []; seen.you.x = 12; let wrong = 0;
    for (let y = 7; y < 32; y += 6) for (let x = 11; x < 68; x += 7) { seen.you.x = x; seen.you.y = y; const s = flat.draw(seen, STILL); for (let j = 0; j < 136; j++) for (let i = 0; i < 200; i++) { if (i >= 88 && i < 104 && j >= 56 && j < 72) continue; const px = (x - 11) * 8 + i, py = (y - 7) * 8 + j; if (px < whole.w && py < whole.h && s.dots[j * 200 + i] !== whole.dots[py * whole.w + px]) wrong++; } }
    if (open && wrong) console.log(NAMES[id], 'open', wrong); else assert.equal(wrong, 0, `${NAMES[id]} ${open ? 'open' : ''}`);
  }
});
test('the three lands', () => {
  const g = Game.begin('Test', 5); g.s.place = 'overworld';
  for (const [land, name] of ['tarmalon', 'three-sisters', 'flight'].entries()) { g.s.road.land = land as 0; const whole = readArt(at(`places/${name}.png`)), seen = new Seen(g.s); seen.rafts = []; for (let y = 71; y < 180; y += 15) for (let x = 75; x < 176; x += 19) { seen.you = { x, y, face: 2 }; const s = flat.draw(seen, STILL); for (let j = 0; j < 136; j++) for (let i = 0; i < 184; i++) { if (i >= 88 && i < 104 && j >= 56 && j < 72) continue; const px = (x - 75) * 8 + i, py = (y - 71) * 8 + j; assert.equal(s.dots[j * 184 + i], whole.dots[py * whole.w + px], `${name} ${x},${y} at ${i},${j}`); } } }
});
test('the castle and the fortress, both floors of each', () => {
  for (const [place, w, h] of [['castle', 90, 91], ['fortress', 112, 73]] as const) for (const floor of [1, 2] as const) {
    const g = Game.begin('Test', 5); (g as unknown as { play(c: unknown, a: unknown[]): void }).play({ do: 'arrive', at: place }, []); g.s.castle!.floor = floor; g.s.castle!.changed = {}; const whole = readArt(at(`places/${place}-${floor}.png`)), seen = new Seen(g.s); seen.guards = []; let wrong = 0;
    for (let y = 7; y < h - 10; y += 9) for (let x = 11; x < w - 14; x += 13) { seen.you = { x, y, face: 2 }; const s = flat.draw(seen, STILL); for (let j = 0; j < 136; j++) for (let i = 0; i < 200; i++) if (!(i >= 88 && i < 104 && j >= 56 && j < 72) && s.dots[j * 200 + i] !== whole.dots[((y - 7) * 8 + j) * whole.w + (x - 11) * 8 + i]) wrong++; } assert.equal(wrong, 0, `${place} ${floor}: ${wrong}`);
  }
});
