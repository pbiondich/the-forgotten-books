// The way to a place that was pressed on the picture: by steps the rules will take, through squares they let one stand on. It only plans; every step is asked of the rules as if a key had been pressed.
import { groundAt, seaAt } from '../../src/land.ts';
import { TOWNS, WIDTH, HEIGHT } from '../../src/pack/town.ts';
import type { Dir, State } from '../../src/state.ts';
import type { Seen } from '../seen.ts';
import { route, WAYS } from './museum-plan.ts';
import { stands } from './town-plan.ts';

export interface Trip { road: Dir[]; /** What to do on arrival. */ then: 'speak' | null; /** The middle of where he will stand. */ at: { x: number; z: number } }
const asWays = (cells: { x: number; y: number }[]): Dir[] => cells.slice(1).map((c, i) => WAYS.findIndex(([a, b]) => cells[i].x + a === c.x && cells[i].y + b === c.y) as Dir);
/** To the ground at (x, z), in the world's own measure: the hero's middle comes to stand there, or as near as he can. */
export function way(v: Seen, s: State, x: number, z: number): Trip | null {
  if (v.place === 'overworld') {
    const land = Math.min(v.land, 2), goal = { x: Math.round(x - 1), y: Math.round(z - 1) }, open = (a: number, b: number) => { if (v.aboard) return seaAt(land, a, b) === 7; const g = groundAt(land, a, b); return g < 6; }; let to = goal;
    if (!v.aboard) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (groundAt(land, goal.x + i, goal.y + j) >= 8) to = { x: goal.x + i, y: goal.y + j }; const place = to !== goal; if (!place && !open(to.x, to.y)) { const n = nearest(to, 5, open); if (!n) return null; to = n; }
    const p = route(v.you, to, open, 256, 256, 6000); return p && fair(p, v.you, goal) ? { road: asWays(p), then: null, at: { x: to.x + 1, z: to.y + 1 } } : null;
  }
  if (v.place !== 'town' || !v.ground) return null; const t = v.ground.tiles, town = TOWNS[v.which], cx = Math.floor(x), cy = Math.floor(z), four = (a: number, b: number) => [t[a + b * WIDTH], t[a + 1 + b * WIDTH], t[a + (b + 1) * WIDTH], t[a + 1 + (b + 1) * WIDTH]];
  const open = (a: number, b: number) => a >= 0 && b >= 0 && a < WIDTH - 1 && b < HEIGHT - 1 && !four(a, b).some((q) => stands(q) || q === 218) && !v.guards.some((g) => Math.abs(g.x - a) < 2 && Math.abs(g.y - b) < 2);
  let to = { x: Math.round(x - 1), y: Math.round(z - 1.3) }, then: Trip['then'] = null, near_: { x: number; y: number } | null = null; const here = t[cx + cy * WIDTH];
  const c = cx + cy * WIDTH, h = town.houses.findIndex((q) => q.squares.includes(c)), shut = h >= 0 && town.houses[h].squares.every((q) => t[q] === town.tiles[q]), can = reach(v.you, open, WIDTH, HEIGHT);
  if (shut && stands(here)) { let best = 99; for (const q of town.doors.filter((d) => d.house === h)) { const e = Math.hypot(q.x - cx, q.y - cy); if (e < best) { best = e; const n = nearest({ x: q.x, y: q.y }, 5, open); if (n) to = n; } } }
  else if ((here >= 178 && here <= 182) || here === 52) { let best = 99, near = 99; for (const k of can) { const a = k % WIDTH, b = Math.floor(k / WIDTH), d = Math.hypot(a + 1 - cx - 0.5, b + 1 - cy - 0.5) + (here === 52 || across(t, cx, cy, a + 1, b + 1) ? 0 : 3), at = four(a, b).some((q) => q >= 200 && q <= 216 && q !== 211); if (at && d < 9 && d < best) { best = d; to = { x: a, y: b }; then = 'speak'; } else if (best > 90 && d < near) { near = d; to = { x: a, y: b }; } } } // before his counter; and to the jailer, whom nobody can come up to, as near as may be
  else if (h >= 0 && !can.has(to.x + to.y * WIDTH)) { let best = 5; for (const k of can) { const d = Math.hypot((k % WIDTH) - to.x, Math.floor(k / WIDTH) - to.y); if (d < best) { best = d; near_ = { x: k % WIDTH, y: Math.floor(k / WIDTH) }; } } if (near_) to = near_; }
  if (!open(to.x, to.y)) { const n = nearest(to, 6, open); if (!n) return null; to = n; } const p = route(v.you, to, open, WIDTH, HEIGHT, 5000); void s; return p && (then || h >= 0 || fair(p, v.you, { x: Math.round(x - 1), y: Math.round(z - 1.3) })) ? { road: asWays(p), then, at: { x: to.x + 1, z: to.y + 1.35 } } : null;
}
/** Whether a counter lies between two spots: he should stand where customers do. */
const across = (t: ArrayLike<number>, x: number, y: number, a: number, b: number) => { for (let i = 1; i < 12; i++) if (t[Math.floor(x + 0.5 + ((a - x - 0.5) * i) / 12) + Math.floor(y + 0.5 + ((b - y - 0.5) * i) / 12) * WIDTH] === 52) return true; return false; };
/** Of all who stand in the picture and mean something, the nearest one that a spot of it lies on; -1 for none. This is asked before the ground is. */
export function among(all: readonly { x: number; y: number; wide: number; tall: number; near: number }[], X: number, Y: number): number { let best = -1; all.forEach((p, i) => { if (Math.abs(X - p.x) <= p.wide && Y >= p.y - 3 && Y <= p.y + p.tall && (best < 0 || p.near > all[best].near)) best = i; }); return best; }
/** Every square he can walk to. */
function reach(from: { x: number; y: number }, open: (x: number, y: number) => boolean, wide: number, high: number) { const was = new Set([from.x + from.y * wide]), q = [...was]; for (let i = 0; i < q.length; i++) for (const [a, b] of WAYS) { const x = (q[i] % wide) + a, y = Math.floor(q[i] / wide) + b, k = x + y * wide; if (x < 0 || y < 0 || x >= wide || y >= high || was.has(k) || !open(x, y)) continue; was.add(k); q.push(k); } return was; }
/** Whether a road is what a press on that spot can have meant: not much longer than it looks, and ending near it. */
const fair = (p: readonly unknown[], from: { x: number; y: number }, to: { x: number; y: number }) => p.length - 1 <= 7 + 2.4 * (Math.abs(to.x - from.x) + Math.abs(to.y - from.y));
function nearest(to: { x: number; y: number }, far: number, open: (x: number, y: number) => boolean) { let best = 99, out: { x: number; y: number } | null = null; for (let j = -far; j <= far; j++) for (let i = -far; i <= far; i++) { const d = Math.hypot(i, j); if (d < best && open(to.x + i, to.y + j)) { best = d; out = { x: to.x + i, y: to.y + j }; } } return out; }
