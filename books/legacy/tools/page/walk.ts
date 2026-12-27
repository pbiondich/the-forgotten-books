// Finds the way for the page's hands, by the same maps the game has: through the museum and dungeons by steps and turns, over land and through towns by the arrows.
// It decides which keys a person would press; what they do is the game's business.
import { groundAt, WAYS } from '../../src/land.ts'; import { MAPS } from '../../src/pack/dungeon.ts'; import { TOWNS } from '../../src/pack/town.ts';
type Me = { js(code: string): Promise<any>; key(k: string, hold?: number): Promise<void>; settle(): Promise<any>; rest(ms: number): Promise<void> };
const ARROWS = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];
function route(from: number, to: (n: number) => boolean, next: (n: number) => number[]): number[] | null { const was = new Map<number, number>([[from, -1]]), q = [from]; for (let n; (n = q.shift()) !== undefined; ) { if (to(n)) { const out = []; for (let c = n; c !== -1; c = was.get(c)!) out.unshift(c); return out; } for (const m of next(n)) if (!was.has(m)) { was.set(m, n); q.push(m); } } return null; }
/** In the first person, to a square, and then to look a way. */
export async function corridor(me: Me, x: number, y: number, facing?: number) {
  for (let n = 0; n < 400; n++) {
    const s = await me.js(`(() => { const v = page.seen; return { x: v.you.x, y: v.you.y, f: v.you.face, place: v.place, floor: v.floor, t: [...v.corridor] }; })()`); if (s.x === x && s.y === y) break; const W = s.place === 'museum' ? 24 : 16, H = s.place === 'museum' ? 32 : 16, off = s.place === 'museum' ? 0 : (s.floor - 1) * 256;
    const p = route(s.x + s.y * W, (c) => c === x + y * W, (c) => WAYS.map(([dx, dy]) => ((((c % W) + dx + W) % W) + ((Math.floor(c / W) + dy + H) % H) * W)).filter((d) => s.t[off + d] < (s.place === 'museum' ? 128 : 16) && ![2, 4, 1, 3].includes(s.place === 'dungeon' ? s.t[off + d] : 0))); if (!p) throw new Error(`no way to ${x},${y} from ${s.x},${s.y}`);
    const d = p[1], want = WAYS.findIndex(([dx, dy]) => (((s.x + dx + W) % W) + ((s.y + dy + H) % H) * W) === d), by = (want - s.f + 4) & 3; await me.key(by === 0 ? 'ArrowUp' : by === 3 ? 'ArrowLeft' : 'ArrowRight'); const q = await me.settle(); if (q.q || q.place !== s.place) return q;
  }
  if (facing !== undefined) for (;;) { const f = await me.js('page.seen.you.face'); if (f === facing) break; await me.key(((facing - f + 4) & 3) === 3 ? 'ArrowLeft' : 'ArrowRight'); await me.settle(); } return me.settle();
}
/** Over land, on foot, to a square. Stops when something is asked, or somebody stands there. */
export async function land(me: Me, x: number, y: number, each?: () => Promise<void>) {
  for (let n = 0; n < 900; n++) {
    const s = await me.settle(); if (s.q || s.place !== 'overworld' || (s.x === x && s.y === y)) return s; if (s.meeting === 'hostile' || s.meeting === 'friendly') return s; const land = await me.js('page.game.s.road.land');
    const p = route(s.x + s.y * 256, (c) => c === x + y * 256, (c) => WAYS.map(([dx, dy]) => c + dx + dy * 256).filter((d) => { const g = groundAt(land, d % 256, Math.floor(d / 256)); return d === x + y * 256 || g < 6; })); if (!p) throw new Error(`no way over land to ${x},${y}`); await me.key(ARROWS[WAYS.findIndex(([dx, dy]) => s.x + dx + (s.y + dy) * 256 === p[1])]); if (each) await each();
  }
}
/** In a town, to a square whose floor has this number (a counter, a door, the way out). */
export async function street(me: Me, tile: number, each?: () => Promise<void>) {
  for (let n = 0; n < 400; n++) {
    const s = await me.settle(); if (s.q || s.place !== 'town') return s; const v = await me.js('({ t: [...page.seen.ground.tiles], g: page.seen.guards.map((g) => [g.x, g.y]) })'), t = TOWNS[s.town], at = (c: number) => v.t[c]; /* what lies under a roof is known to whoever has been there before */
    const inside = new Map<number, number>(); for (const h of t.houses) h.squares.forEach((c, i) => inside.set(c, h.inside[i])); const best = (c: number) => { const m = at(c), i = inside.get(c); return i !== undefined && m >= 45 && m < 192 ? i : m; }, four = (c: number) => [c, c + 1, c + 80, c + 81].map(best); if (Math.max(...four(s.x + s.y * 80).filter((q) => q >= 192 || q < 45), 0) === tile && four(s.x + s.y * 80).every((q) => q < 45 || q >= 192)) return s;
    const p = route(s.x + s.y * 80, (c) => four(c).every((q) => q < 45 || q >= 192) && four(c).includes(tile), (c) => WAYS.map(([dx, dy]) => c + dx + dy * 80).filter((d) => d >= 0 && d < 3119 && d % 80 < 79 && four(d).every((q) => (q < 45 || q >= 192) && (q !== 218 || tile === 218)) && !v.g.some(([gx, gy]: number[]) => Math.abs(gx - (d % 80)) < 2 && Math.abs(gy - Math.floor(d / 80)) < 2))); if (!p) throw new Error(`no way in town ${s.town} to ${tile}`);
    await me.key(ARROWS[WAYS.findIndex(([dx, dy]) => s.x + dx + (s.y + dy) * 80 === p[1])]); if (each) await each();
  }
}
export { MAPS };
/** Before one of the museum's displays, looking at it. */
export async function display(me: Me, d: number) {
  const t: number[] = await me.js('[...page.seen.corridor]'), at = t.indexOf(224 + d); for (const [f, [dx, dy]] of WAYS.entries()) { const c = at - dx - dy * 24; if (t[c] >= 64 && t[c] < 80) return corridor(me, c % 24, Math.floor(c / 24), f); } throw new Error(`nowhere to stand before display ${d}`);
}
