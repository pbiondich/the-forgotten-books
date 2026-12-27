// The three lands beside the original's own machine code for them.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as L from '../src/land.ts'; import { PACK } from '../src/pack.ts';
import type { Road, Spot } from '../src/state.ts';
import { Machine64, file } from './original/cpu.ts';
import { ListDice, StateDice } from '../src/dice.ts';

const MAPS = ['14F', '150', '151'], STEP = 11264, COST = 11273, ADD = 11270, EMPTY = 11276, TAKE = 11279, TOWN = 11294, TILE = 11303, SLOT = 11309, LAST = 0x2f64;
const machine = (land: number) => { const m = new Machine64([['109', 0x33c], ['10D', 0x2c00], ['10B', 0xa000]]); m.m.fill(0, 0xe000, 0xf000); m.m.set(file(MAPS[land]), 0xe000); return m; };
const rafts = (m: Machine64) => Array.from({ length: 5 }, (_, i) => { const s = m.sys(SLOT, i); return s[0] === 255 ? null : { x: s[0], y: s[1] }; });
const at = (o: Partial<Road>): Road => ({ land: 0, aboard: false, rafts: Array(5).fill(null), lastStep: 0, ...o }) as Road;
// The original's code draws the whole view for every step, which is slow here. `FULL=1 npm test` tries every square (about two minutes; all
// 46,128 agreed on 26 December 2026); otherwise one in seventeen, spread over the map.
const EVERY = process.env.FULL ? 1 : 17;
const IT = { walk: 0, climb: 2, any: 255 } as const;

for (const land of [0, 1, 2] as const) test(`${PACK.lands[land].name}: every square on foot and afloat, as the original has it`, () => {
  const m = machine(land); let squares = 0, dear = 0;
  for (let y = 66; y < 190; y++) for (let x = 66; x < 190; x++) {
    if ((x * 31 + y * 7) % EVERY) continue;
    const aboard = (x + y) % 3 === 0, can = (['walk', 'climb', 'any'] as const)[(x * 7 + y) % 3], last = (x * 5 + y * 3) % 9; // each third square afloat; what is held and the step before go round
    m.m[LAST] = last; const s = { ...m.sys(STEP, x, y, aboard ? 1 : 0, IT[can], land, 1) }, t = L.tryStep(at({ land, aboard, lastStep: last }), x, y, can);
    assert.deepEqual([t.terrain, t.step], [s[0], s[1]], `(${x}, ${y}) ${aboard ? 'afloat' : can} after ${last}`); squares++;
    assert.equal(m.m[LAST], t.step, 'lastStep');
    if (s[1] === 1) continue; const c = m.sys(COST); assert.equal(L.costOf(land, aboard, t.terrain, x, y), c[0], `cost at (${x}, ${y}) ${aboard}`); if (c[0] === 15) dear++;
  }
  assert.ok(squares >= Math.floor((124 * 124) / EVERY) - 20, String(squares)); if (!land) assert.ok(dear > 0, 'some mountains far from the sea were among them');
});

test('the storm runs its course at every edge, whatever came before', () => {
  for (const land of [0, 1, 2] as const) { const m = machine(land);
    for (let k = 0; k < 6000; k += EVERY) { const x = (k * 53) % 256, y = (k * 97 + (k >> 8)) % 256, last = k % 9; m.m[LAST] = last; if (x < 12 || y < 12 || x > 240 || y > 240) continue;
      const s = m.sys(STEP, x, y, 1, 0, land, 1), t = L.tryStep(at({ land, aboard: true, lastStep: last }), x, y, 'walk'); assert.deepEqual([t.terrain, t.step], [s[0], s[1]], `${land}: (${x}, ${y}) after ${last}`); } }
});

test('the storm’s edges, square by square', () => {
  const xs = [32, 33, 40, 41, 42, 43, 44, 50, 51, 205, 206, 212, 213, 214, 215, 216, 223, 224], ys = [32, 33, 41, 42, 43, 44, 50, 51, 130, 131, 137, 138, 139, 215, 216];
  for (const land of [0, 1] as const) { const m = machine(land); xs.forEach((x, i) => ys.forEach((y, j) => { const last = (i + j * 2) % 9; m.m[LAST] = last; const s = m.sys(STEP, x, y, 1, 0, land, 1), t = L.tryStep(at({ land, aboard: true, lastStep: last }), x, y, 'walk'); assert.deepEqual([t.terrain, t.step], [s[0], s[1]], `${land}: (${x}, ${y}) after ${last}`); })); }
});

test('rafts are left, found, stepped on and forgotten as in the original', () => {
  const m = machine(0), d = new StateDice({ dice: 11 }); for (let i = 0; i < 5; i++) m.sys(EMPTY, i); const mine: (Spot | null)[] = Array(5).fill(null);
  const sea: Spot[] = []; for (let y = 70; y < 180; y++) for (let x = 70; x < 180; x++) if (L.groundAt(0, x, y) === 7) sea.push({ x, y });
  for (let k = 0; k < 150; k++) {
    const s = sea[Math.floor(d.rnd() * 60)], what = d.rnd();
    if (what < 0.5) { m.sys(ADD, s.x, s.y); L.leaveRaft(mine, s.x, s.y); } else if (what < 0.8) { m.sys(TAKE, s.x, s.y); L.takeRaft(mine, s.x, s.y); } else { const i = Math.floor(d.rnd() * 7); m.sys(EMPTY, i); if (i < 5) mine[i] = null; }
    assert.deepEqual(mine, rafts(m)); const t = sea[Math.floor(d.rnd() * 60)], can = d.rnd() < 0.5 ? 'any' : 'walk'; m.m[LAST] = 0;
    const o = m.sys(STEP, t.x, t.y, 0, IT[can], 0, 1), w = L.tryStep(at({ rafts: mine }), t.x, t.y, can); assert.deepEqual([w.terrain, w.step], [o[0], o[1]], `(${t.x}, ${t.y}) with ${JSON.stringify(mine)}`);
  }
});

test('every town stands where the original looks for it', () => {
  const m = machine(0); PACK.townSquares.forEach(([x, y], i) => { assert.equal(m.sys(TOWN, x, y)[0], i); assert.equal(L.townAt(x, y), i); assert.equal(L.groundAt(i === 11 ? 1 : 0, x, y), L.TERRAIN.town, PACK.towns[i]); });
  assert.equal(L.townAt(100, 100), null); assert.equal(m.sys(TOWN, 100, 100)[0], 99);
});
test('the tile under a square, for waking somewhere after a death', () => { const m = machine(0); for (let y = 74; y < 178; y += 2) for (let x = 74; x < 178; x += 2) assert.equal(L.tileAt(0, x, y), m.sys(TILE, x, y)[0]); });
test('the dice of a list say when a rule throws too often', () => { const d = new ListDice(0.5); d.rnd(); assert.throws(() => d.rnd(), /too many/); });
