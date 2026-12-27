// Walking and guards beside the original's own machine code, on its own maps.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as G from '../src/guards.ts'; import { commodore, CommodoreDice } from '../src/dice.ts'; import { smallFrom } from '../src/commodore.ts'; import type { Dir, Spot } from '../src/state.ts';
import { file, Machine64 } from './original/cpu.ts'; import { Tape } from './original/beside.ts';

const X = 0x178a, Y = 0x17ca, KIND = { town: 0, castle: 1, fortress: 2 } as const, TIMES = process.env.FULL ? 6000 : 300;
/** A town, or a floor of the castle or fortress, in the original's memory and as a Ground over the same bytes. */
function place(kind: G.Ground['kind'], map: string, people?: string) {
  const [base, width, height] = kind === 'town' ? [0x8200, 80, 40] : kind === 'castle' ? [0x7000, 90, 91] : [0x7000, 112, 73], m = new Machine64([['109', 0x33c], ['10F', 0x1700], [map, base], ...(people ? [[people, 0x174a] as [string, number]] : [])]); if (kind === 'town') m.sys(6175);
  const g: G.Ground = { kind, width, height, tile: (x, y) => m.m[base + y * width + x], put: (x, y, t) => { m.m[base + y * width + x] = t; } }, guards: Spot[] = Array.from({ length: 64 }, (_, i) => ({ x: m.m[X + i], y: m.m[Y + i] })), acting = m.sys(6154, KIND[kind])[0]; return { m, g, guards, acting, base, size: width * height };
}
const MAPS: [G.Ground['kind'], string, string?][] = [['town', '156'], ['town', '15A'], ['town', '160'], ['town', '168'], ['town', '16C'], ['castle', '124', '125'], ['castle', '126', '127'], ['fortress', '128', '129'], ['fortress', '12A', '12B']];
const guardsOf = (m: Machine64) => Array.from({ length: 64 }, (_, i) => ({ x: m.m[X + i], y: m.m[Y + i] }));

for (const [kind, map, people] of MAPS) test(`${kind} ${map}: steps, blows and what stands where`, () => {
  const p = place(kind, map, people), { m, g, base } = p, t = new Tape(parseInt(map, 16)); assert.equal(G.howMany(p.guards), p.acting); const whole = m.m.slice(base, base + p.size);
  for (let k = 0; k < TIMES; k++) {
    let x = Math.floor(t.rnd() * (g.width - 1)), y = Math.floor(t.rnd() * (g.height - 1)); if (k % 3 === 0) { const v = p.guards[Math.floor(t.rnd() * p.acting)]; x = Math.max(0, Math.min(g.width - 2, v.x + Math.floor(t.rnd() * 9) - 4)); y = Math.max(0, Math.min(g.height - 2, v.y + Math.floor(t.rnd() * 9) - 4)); } if (x > 200) continue; const way = Math.floor(t.rnd() * 4) as Dir, range = [1, 9, 10][Math.floor(t.rnd() * 3)];
    assert.equal(G.under(g, x, y), m.sys(6202, x, y)[0]); assert.equal(G.anyoneNear(p.guards, p.acting, x, y) ? 2 : 0, m.sys(6205, x, y)[1], `near (${x}, ${y})`);
    const s = m.sys(6199, x, y, way), mine = G.tryStep(g, p.guards, p.acting, x, y, way); assert.equal(mine.tread, s[0], `step ${way} from (${x}, ${y})`); assert.deepEqual([mine.x, mine.y], [m.named.X ?? x, m.named.Y ?? y]); if (s[0] !== 3) assert.equal(mine.floor, s[1]);
    m.sys(6202, x, y); const o = m.sys(6166, x, y, way, range), after = m.m.slice(base, base + p.size); m.m.set(whole, base); const w = G.trace(g, p.guards, p.acting, x, y, way, range), here = m.m.slice(base, base + p.size); m.m.set(whole, base);
    assert.deepEqual([w.what === 'guard' ? w.at : w.what === 'merchant' ? 253 : w.what === 'wall' ? 254 : 255, w.away], [o[0], o[2]], `blow ${way} from (${x}, ${y})`); if (w.what === 'wall') assert.equal(w.tile, o[1]); if (w.what === 'merchant') assert.equal(w.pieces, o[1]); assert.deepEqual(here, after, 'the map');
  }
});

for (const [kind, map, people] of MAPS) test(`${kind} ${map}: guards come after you as they do in the original`, () => {
  const p = place(kind, map, people), { m, g } = p, t = new Tape(parseInt(map, 16) + 1); let moved = 0;
  for (let k = 0; k < TIMES / 10; k++) {
    let you = { x: 12 + Math.floor(t.rnd() * (g.width - 14)), y: 13 + Math.floor(t.rnd() * (g.height - 15)) }; const guards = p.guards.map((v) => ({ ...v })); for (let i = 0; i < p.acting; i++) if (t.rnd() < 0.15) guards[i] = { x: G.GONE, y: G.GONE }; else if (t.rnd() < 0.3) guards[i] = { x: Math.max(0, Math.min(g.width - 2, you.x + Math.floor(t.rnd() * 13) - 6)), y: Math.max(0, Math.min(g.height - 2, you.y + Math.floor(t.rnd() * 13) - 6)) }; for (const v of guards) if (v.y < 7 || v.x < 7) v.x = v.y = G.GONE; // away from the top and left, where the original lets them walk off the map
    guards.forEach((v, i) => { m.m[X + i] = v.x; m.m[Y + i] = v.y; }); m.m[0xa2] = Math.floor(t.rnd() * 256); m.call(0x396); const mine = new CommodoreDice({ commodore: { ...commodore(0), small: smallFrom(m.m[0xa2]) } }); // the original's own generator runs, begun as a town begins it
    for (let step = 0; step < 6; step++) { const closing = t.rnd() < 0.5; m.sys(6157, you.x, you.y, closing ? 1 : 0, 1); const theirs = m.v[15], was = JSON.stringify(guards), close = G.guardsStep(mine, g, guards, p.acting, you, closing);
      assert.deepEqual(guards, guardsOf(m), `guards, ${k}.${step}`); assert.equal(close, theirs, `how many are close, ${k}.${step}`); assert.deepEqual(mine.s.commodore.small.slice(0, 3), [...m.m.slice(0x393, 0x396)], 'where the generator stands'); if (JSON.stringify(guards) !== was) moved++; you = { x: Math.max(0, Math.min(g.width - 2, you.x + Math.floor(t.rnd() * 3) - 1)), y: you.y }; }
  }
  assert.ok(moved > TIMES / 10, 'they did move');
});
