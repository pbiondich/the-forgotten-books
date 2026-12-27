// The museum as something to build: which squares are floor, which way each is vaulted, and what is on every piece of wall. Worked out from the same map the
// rules walk by and from nothing else, so what is built and what can be walked are one thing (test/solid.test.ts). No drawing here.
import { hash } from './kit.ts';

export const ACROSS = 24, DOWN = 32;
const DOOR = 129, TORCH = 130, CASE = 224, SOLID = 128;
/** North, east, south, west, as everywhere in the game. */
export const WAYS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
export type On = 'brick' | 'torch' | 'door' | 'case';
export interface Side { /** The square it belongs to, and the way one looks at it from there. */ x: number; y: number; way: number; on: On; display: number }
export interface Room { x: number; y: number; /** Which sides are open. */ open: boolean[]; /** How the vault runs: one way, or crossing. */ vault: 'x' | 'z' | 'cross' }
export interface Plan { rooms: Room[]; sides: Side[] }
export const tileOf = (map: ArrayLike<number>, x: number, y: number) => (x < 0 || x >= ACROSS ? SOLID : map[x + ((y + DOWN) % DOWN) * ACROSS] ?? SOLID);
export const isOpen = (map: ArrayLike<number>, x: number, y: number) => tileOf(map, x, y) < SOLID;
export function plan(map: ArrayLike<number>): Plan {
  const rooms: Room[] = [], sides: Side[] = [];
  for (let y = 0; y < DOWN; y++) for (let x = 0; x < ACROSS; x++) {
    if (!isOpen(map, x, y)) continue; const open = WAYS.map(([a, b]) => isOpen(map, x + a, y + b)), ns = open[0] || open[2], ew = open[1] || open[3]; rooms.push({ x, y, open, vault: ns && ew ? 'cross' : ew ? 'x' : 'z' });
    WAYS.forEach(([a, b], way) => { if (open[way]) return; const t = tileOf(map, x + a, y + b); sides.push({ x, y, way, on: t === DOOR ? 'door' : t === TORCH ? 'torch' : t >= CASE ? 'case' : 'brick', display: t >= CASE ? t - CASE : -1 }); });
  }
  return { rooms, sides };
}
// ---- the dungeons ----
/** The passage in the first level of the second dungeon that goes on round the edge of the map. The original lets you walk it and draws a wall there. Paul has been asked which it is to be:
 *  'wall' is the original's, 'way' shows it open. Everything here follows this one word. */
export const ROUND_THE_EDGE: 'wall' | 'way' = 'wall';
export const LEVEL = 16, ROCK = 255;
/** What stands on a square of a level, as it is to be built: beyond the edge there is rock, or the other side. `map` is the whole dungeon, eight levels one after another. */
export const below = (map: ArrayLike<number>, floor: number, x: number, y: number) => { if (y < 0 || y > 15) return ROCK; if (x < 0 || x > 15) { if (ROUND_THE_EDGE === 'wall' || x < -6 || x > 21) return ROCK; x &= 15; } return map[(floor - 1) * 256 + y * LEVEL + x] ?? ROCK; };
/** What can be seen to lie on a square: 9 to 15, or 0. What is hidden (1 to 7) is not in the picture, and nothing gives it away. */
export const lies = (map: ArrayLike<number>, floor: number, x: number, y: number) => { const t = below(map, floor, x, y); return t > 8 && t < 16 ? t : 0; };
export function levelPlan(map: ArrayLike<number>, floor: number): Plan {
  const rooms: Room[] = [], sides: Side[] = [], open = (x: number, y: number) => below(map, floor, x, y) !== ROCK, more = ROUND_THE_EDGE === 'way' ? 6 : 0; for (let y = 0; y < LEVEL; y++) for (let x = -more; x < LEVEL + more; x++) { if (!open(x, y) || ((x < 0 || x > 15) && !(open(0, y) && open(15, y)))) continue; const o = WAYS.map(([a, b]) => open(x + a, y + b)), ns = o[0] || o[2], ew = o[1] || o[3]; rooms.push({ x, y, open: o, vault: ns && ew ? 'cross' : ew ? 'x' : 'z' }); WAYS.forEach((_, way) => { if (!o[way]) sides.push({ x, y, way, on: 'brick', display: -1 }); }); }
  return { rooms, sides };
}
/** What makes one crossing unlike the next. The page's own, and never a hint: none stands on or beside a square on which anything is hidden or lies (test/solid.test.ts). */
export type MarkKind = 'rib' | 'block' | 'roots' | 'niche' | 'stain';
export interface Landmark { x: number; y: number; kind: MarkKind; /** The wall it is on, for a niche or a stain. */ way: number; seed: number }
/** `map` is the dungeon as it was made, not as it has been changed, so that a mark never comes or goes. */
export function landmarks(map: ArrayLike<number>, floor: number, which: number): Landmark[] {
  const out: Landmark[] = []; for (const r of levelPlan(map, floor).rooms) { const ways = r.open.filter(Boolean).length, seed = hash(r.x + floor * 37, r.y + which * 53, 77); if (ways < 3 || seed > 0.45 || r.x < 0 || r.x > 15) continue; let clear = true; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const t = below(map, floor, r.x + a, r.y + b); if (t !== 0 && t !== ROCK) clear = false; } if (!clear) continue;
    const way = r.open.indexOf(false), kinds: MarkKind[] = way < 0 ? ['rib', 'block', 'roots'] : ['rib', 'block', 'roots', 'niche', 'stain']; out.push({ x: r.x, y: r.y, kind: kinds[Math.floor(hash(r.x, r.y, 78 + floor + which * 8) * kinds.length)], way, seed }); } return out;
}
/** The way from one square to another by steps, first the one you are on; null if there is none. */
export function route(from: { x: number; y: number }, to: { x: number; y: number }, free: (x: number, y: number) => boolean, wide: number, high: number, most = 4000): { x: number; y: number }[] | null {
  const key = (x: number, y: number) => x + y * wide, was = new Map<number, number>([[key(from.x, from.y), -1]]), q = [key(from.x, from.y)], goal = key(to.x, to.y);
  for (let c: number | undefined; (c = q.shift()) !== undefined; ) { if (c === goal) { const out: { x: number; y: number }[] = []; for (let k = c; k !== -1; k = was.get(k)!) out.unshift({ x: k % wide, y: Math.floor(k / wide) }); return out; } if (was.size > most) return null; const x = c % wide, y = Math.floor(c / wide); for (const [a, b] of WAYS) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= wide || Y >= high || was.has(key(X, Y)) || !(free(X, Y) || key(X, Y) === goal)) continue; was.set(key(X, Y), c); q.push(key(X, Y)); } }
  return null;
}
