// The corridors of the page beside the original's own drawing code: every dot of what is seen from every square, each way. FULL=1 for all of them.
import assert from 'node:assert/strict'; import test from 'node:test';
import { displayView, dungeonAt, dungeonView, flicker, museumView, sight } from '../page/corridor.ts'; import { Screen } from '../page/screen.ts';
import { MAPS } from '../src/pack/dungeon.ts'; import { MAP } from '../src/pack/museum.ts'; import type { Dir } from '../src/state.ts';
import { apart, develop, dungeonMachine, fresh, museumMachine } from './page/darkroom.ts'; import { readArt } from './page/png.ts';
const FULL = !!process.env.FULL, here = (p: string) => new URL(p, import.meta.url), torches = readArt(here('../page/art/torches.png')), beasts = readArt(here('../data/pictures/sheets/dungeon-creatures.png')), s = new Screen(184, 136);

test('the museum, from every square', () => {
  const m = museumMachine(), wrong: string[] = []; let seen = 0;
  for (let c = 0; c < MAP.length; c++) if (MAP[c] < 128) for (let f = 0; f < 4; f++) {
    if (!FULL && (c * 4 + f) % 5) continue; const x = c % 24, y = Math.floor(c / 24); m.sys(0x7560, x, y, f); museumView(s, sight(x, y, f as Dir, (a, b) => MAP[a + b * 24] ?? m.m[0x8100 + a + b * 24]), false, flicker(0), torches); const d = apart(develop(m), s); if (d) wrong.push(`${x},${y} facing ${f}: ${d}`); seen++;
  }
  assert.deepEqual(wrong.slice(0, 8), [], `${wrong.length} of ${seen}`);
});
test('its light, its glass and its flames, for ten seconds', () => {
  for (const [x, y, f] of [[8, 3, 2], [7, 5, 3], [20, 1, 1]] as const) { const m = museumMachine(); m.sys(0x7560, x, y, f); m.m[0xd023] = 11; for (let t = 0; t < 600; t++) { m.sys(0x7563); if (t % 7) continue; museumView(s, sight(x, y, f, (a, b) => MAP[a + b * 24] ?? 0), true, flicker(t + 1), torches); assert.equal(apart(develop(m), s), '', `${x},${y} after ${t + 1} sixtieths`); } }
});
test('the dungeons, and all that lies about in them', () => {
  for (const id of [1, 2, 3]) {
    const m = dungeonMachine(id, false), map = MAPS[id - 1], wrong: string[] = []; let seen = 0;
    for (let c = 0; c < 2048; c++) if (map[c] < 16) for (let f = 0; f < 4; f++) {
      if (!FULL && (c * 4 + f) % 61 && !(id === 2 && c >> 4 === 14)) continue; /* the one row that comes round at the edge is always looked at */ const x = c & 15, y = (c >> 4) & 15, l = c >> 8; m.sys(0x6c80, l + 1, x, y, f);
      dungeonView(s, sight(x, y, f as Dir, dungeonAt(map, l + 1)), id === 2, null, beasts); const d = apart(develop(m), s); if (d) wrong.push(`level ${l + 1} ${x},${y} facing ${f}: ${d}`); seen++;
    }
    assert.deepEqual(wrong.slice(0, 8), [], `dungeon ${id}: ${wrong.length} of ${seen}`);
  }
});
test('every thing and every creature, at every distance', () => {
  for (const deep of [false, true]) { const again = fresh(dungeonMachine(1, deep)); for (let kind = 0; kind < 6; kind++) for (let away = 1; away <= 5; away++) for (const thing of [0, 9 + ((kind + away) % 7)]) {
    const m = again(); m.m.fill(255, 0x2200, 0x2300); for (let x = 1; x < 9; x++) m.m[0x2200 + 16 + x] = 0; m.m[0x2200 + 17 + away] = thing; m.sys(0x6c8c, 1 + away, 1, kind); m.sys(0x6c80, 1, 1, 1, 1);
    dungeonView(s, sight(1, 1, 1, (a, b) => { const t = b === 1 && a > 0 && a < 9 ? 0 : 255; return b === 1 && a === 1 + away ? thing : t; }), false, { kind: kind + (deep ? 6 : 0), away }, beasts); assert.equal(apart(develop(m), s), '', `kind ${kind + (deep ? 6 : 0)}, ${away} off, on ${thing}`);
  } }
});
test('close before a display: its title, the floor, and every other character one that the original might have laid there', () => {
  for (const d of [0, 4, 7, 13]) {
    const m = museumMachine(), at = (a: number, b: number) => MAP[a + b * 24] ?? 0, ways: Screen[] = [1, 2, 3].map((r) => { m.sys(0x7560, 8, 3, 2); m.m[0xdc04] = r; m.sys(0x7566, d); return develop(m, 'none'); }); museumView(s, sight(8, 3, 2, at), false, flicker(0), torches); displayView(s, d, false, flicker(0), null);
    for (let y = 0; y < 17; y++) for (let x = 0; x < 23; x++) { const cell = (o: Screen) => Array.from({ length: 64 }, (_, i) => o.dots[(y * 8 + (i >> 3)) * 184 + x * 8 + (i & 7)]).join(); assert.ok(ways.some((w) => cell(w) === cell(s)), `display ${d}, character ${x},${y}`); }
  }
});
