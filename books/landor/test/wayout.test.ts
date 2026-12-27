// The Leave button must reach a real gate and get you outside, from anywhere you can walk to, in every town and castle.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/game.ts'; import { TOWNS, inside, setLand } from '../src/world.ts'; import { gates, wayOut } from '../src/wayout.ts';

const lcg = (seed: number) => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 5;
const start = (id: number, seed: number) => { const land = id >= 17 && id !== 29 ? 1 : 0; setLand(land); const g = new Game(lcg(seed)); Object.assign(g.s.hero, { hp: 3000, food: 3000 }); g.arrive(land, 40, 40); g.enterPlace(id); return g; };

let gap = false, all = 0, gaps = 0;
test('Leave walks to a gate and out of every town', () => {
  for (const id of Object.keys(TOWNS).map(Number)) {
    const kind = TOWNS[id].kind; if (kind && kind !== 'castle') continue;
    const g0 = start(id, 1), m = g0.townDef!.map, seen = new Set([g0.s.y * m.w + g0.s.x]), queue = [[g0.s.x, g0.s.y]], spots: number[][] = [];
    assert.ok(gates(g0).length, TOWNS[id].name + ' has a gate');
    while (queue.length) { const [x, y] = queue.pop()!; spots.push([x, y]); for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (inside(m, a, b) && !seen.has(b * m.w + a) && g0.open(a, b)) { seen.add(b * m.w + a); queue.push([a, b]); } }
    for (let n = 0; n < spots.length; n += 9) {
      const g = start(id, n + 1), s = g.s, where = `${TOWNS[id].name} from ${spots[n]}`; [s.x, s.y] = spots[n]; if (g.personAt(s.x, s.y)) continue;
      const plan = () => { for (let k = 0; k < 6; k++) { const w = wayOut(g); if (w) { gap = false; return w; } g.wait(); } gap = true; return wayOut(g, true); }; // as the button does
      let w = plan(), turns = 0;
      while (s.town && turns++ < 400) {
        assert.ok(w, where + ': no way');
        if (!w.path.length) { all++; if (gap) gaps++; else assert.ok(gates(g).some(([x, y, d]) => x === s.x && y === s.y && d === w!.dir), where + ': not a gate'); g.step(w.dir); assert.ok(!s.town, where + ': still inside'); break; }
        if (g.personAt(...w.path[0])) { w = plan(); continue; }
        const [x, y] = w.path.shift()!; g.step(y < s.y ? 0 : x > s.x ? 1 : y > s.y ? 2 : 3);
      }
      assert.ok(!s.town, where + ': still walking');
    }
  }
  assert.ok(all > 500 && gaps < all / 50, `${gaps} of ${all} had to use a gap`); console.log(`${all} walks, ${gaps} by a gap in the trees`);
});
