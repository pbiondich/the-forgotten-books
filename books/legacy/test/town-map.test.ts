// The map of a town, its houses and its shelves beside the original's files and machine code.
import test from 'node:test'; import assert from 'node:assert/strict';
import { HEIGHT, TOWNS, WIDTH } from '../src/pack/town.ts'; import { shelves } from '../src/town/shops.ts'; import { thinStock } from '../src/town.ts'; import { clear, find, houseAt, healerGone, swapRoof, tileOf } from '../src/town/ground.ts';
import { GONE, howMany } from '../src/guards.ts'; import type { TownVisit } from '../src/state.ts'; import { commodore, CommodoreDice } from '../src/dice.ts'; import { bestInStock } from '../src/rules.ts';
import { Tape } from './original/beside.ts'; import { file } from './original/cpu.ts'; import { putVisit, townMachine, unlike } from './original/town.ts';

const TIMES = process.env.FULL ? 400 : 40;
const fresh = (id: number): TownVisit => { const t = TOWNS[id], guards = t.people.map((p) => ({ x: p?.x ?? GONE, y: p?.y ?? GONE, hp: t.guardHp })); return { id, ...t.entry, alarm: false, guards, acting: howMany(guards), guardsLeft: 0, close: 0, indoors: false, changed: {}, opened: [], lifted: [], house: null, behind: {}, stock: [...t.stock], cell: false, theft: 0, mailOnArrival: null, fortunes: 0, taken: { food: 0, bank: 0, weapons: 0, armor: 0, other: 0, mint: false }, lenderWaits: false }; };

test('the twelve towns are the original’s files, byte for byte', () => { for (let id = 0; id < 12; id++) {
  const m = townMachine(id), whole = m.m.slice(), t = TOWNS[id], v = fresh(id); m.sys(6175); assert.deepEqual(unlike(m, v), [], `town ${id} as the original loads it`); assert.equal(m.sys(6154, 0)[0], v.acting); putVisit(m, v); for (let a = 0x8200; a < 0xbf00; a++) if (m.m[a] !== whole[a]) assert.fail(`town ${id}: ${a.toString(16)}`);
  const at = (a: number) => whole[a]; assert.deepEqual([t.entry.x, t.entry.y, t.guardHp, Math.round(t.guard * 99), Math.round(t.might * 99), Math.round(t.rate * 99), t.outside], [at(36480), at(36481), at(36560), at(36561), at(36562), at(36563), at(36546)]);
  const store = file((0x155 + 2 * id).toString(16).toUpperCase()); t.doors.forEach((d, i) => assert.deepEqual([store[4 * i], store[4 * i + 1]], [d.x, d.y])); // the list ends where the first house begins
} });
test('roofs come off and go on as in the original, wherever you stand', () => { for (let id = 0; id < 12; id++) {
  const m = townMachine(id), t = new Tape(id + 1); let v = fresh(id), done = 0; m.sys(6175);
  for (let k = 0; k < TIMES * 5; k++) {
    if (k % 60 === 0) { v = fresh(id); putVisit(m, v); } const d = TOWNS[id].doors[Math.floor(t.rnd() * TOWNS[id].doors.length)], x = Math.max(0, Math.min(WIDTH - 2, d.x + Math.floor(t.rnd() * 11) - 5)), y = Math.max(0, Math.min(HEIGHT - 2, d.y + Math.floor(t.rnd() * 11) - 5)), good = t.rnd() < 0.1; if (houseAt(v, x, y) === null) continue;
    m.m[0x2188] = x; m.m[0x2189] = y; m.sys(6187, +good); if (swapRoof(v, x, y, good)) done++; if (t.rnd() < 0.1) { const cells = clear(v, [154, 155, 180]); for (const c of cells) m.m[0x8200 + c] = 0; } assert.deepEqual(unlike(m, v), [], `town ${id}, ${k}`);
  } assert.ok(done > 5);
} });
test('at the few floors where there is no house to open, nothing happens in the original either, though it looks past the end of its list', () => { let none = 0; for (let id = 0; id < 12; id++) { const v = fresh(id); for (const d of TOWNS[id].doors) if (!v.lifted.includes(d.house)) swapRoof(v, d.x, d.y, true); for (const map of [fresh(id), v]) for (let y = 0; y < HEIGHT - 1; y++) for (let x = 0; x < WIDTH - 1; x++) {
  const near = [tileOf(map, x, y), tileOf(map, x + 1, y), tileOf(map, x, y + 1), tileOf(map, x + 1, y + 1)]; if (near.some((c) => c >= 0x2d && c < 0xc0) || !near.some((c) => c >= 0x20 && c < 0x2d) || houseAt(v, x, y) !== null) continue; const m = townMachine(id), was = m.m.slice(0x8200, 0xbf00); m.m[0x2188] = x; m.m[0x2189] = y; m.sys(6187, 1); assert.deepEqual(m.m.slice(0x8200, 0xbf00), was, `town ${id}: ${x}, ${y}`); none++;
} } assert.equal(none, 7); });
test('the jail is there to be found once its house is open, in every town that has one', () => { for (let id = 0; id < 12; id++) { const v = fresh(id), j = TOWNS[id].jail; assert.equal(find(v, 215), null, 'under its roof at first'); if (!j) continue; swapRoof(v, j.x, j.y, true); assert.ok(find(v, 215), `town ${id}`); } });
test('what is on the shelves', () => { for (let id = 0; id < 12; id++) for (let k = 0; k < TIMES; k++) {
  const m = townMachine(id), mine = new CommodoreDice({ commodore: commodore(k + 100 * id) }), before = structuredClone(mine.s); mine.restart(); m.m[0xa2] = mine.s.commodore.small[0]; mine.s = before; m.p &= 0xfe; /* loading the town's file, just before, leaves the carry clear [$F7C4] */ m.sys(6223); const stock = thinStock(mine, TOWNS[id].stock); assert.deepEqual(mine.s.commodore.small.slice(0, 3), [...m.m.slice(0x393, 0x396)], 'the generator itself ran, and stands in the same place'); assert.deepEqual(stock.slice(1), [...m.m.slice(0x8ec3, 0x8ed0)]); const turns = Math.floor(new Tape(k).rnd() * 25000);
  for (const armor of [false, true]) { const best = bestInStock(armor, turns), theirs: number[][] = []; m.sys(6217, armor ? 8 : 0, best.kind, best.quality); for (let n = 0; n < 9; n++) { const s = m.sys(6220); if (!s[1]) break; theirs.push([s[1], s[2]]); } assert.deepEqual(shelves(stock, armor, turns).map((a) => [a.kind, a.quality]), theirs); assert.ok(theirs.length, 'never empty: the original could not cope with that'); }
} });
test('the healer who has vanished leaves no trace but the walls', () => { for (const id of [4, 9, 10]) { const v = fresh(id); assert.ok(v); healerGone(v); for (const d of TOWNS[id].doors) if (!v.lifted.includes(d.house)) swapRoof(v, d.x, d.y, true); assert.equal(find(v, 206), null); const w = fresh(id); for (const d of TOWNS[id].doors) if (!w.lifted.includes(d.house)) swapRoof(w, d.x, d.y, true); assert.ok(find(w, 206)); } });
