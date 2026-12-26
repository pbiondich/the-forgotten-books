// The way out of a town. Many towns are open to the wood at every gap between the trees, and any gap will do to leave by,
// but a gap looks like a dead end. So the Leave button walks to a real gate: where you came in, or where a street runs out.
import type { Game } from './game.ts';
import { findPath, inside } from './world.ts';

/** A square at the edge of the map and the direction that leads out from it: 0 north, 1 east, 2 south, 3 west. */
export type Gate = readonly [number, number, number];
const ROAD = (t: number) => t >= 182 && t <= 186, BESIDE = [[1, 0], [0, 1], [1, 0], [0, 1]] as const;

export function gates(g: Game): Gate[] {
  const m = g.townDef!.map, walk = (x: number, y: number) => inside(m, x, y) && g.cell(x, y) >= m.walk, out: Gate[] = [], back = (m.facing + 2) & 3, rim = (x: number, y: number, d: number): Gate => (d === 0 ? [x, 0, 0] : d === 1 ? [m.w - 1, y, 1] : d === 2 ? [x, m.h - 1, 2] : [0, y, 3]);
  const [gx, gy] = rim(m.x, m.y, back), [i, j] = BESIDE[back]; for (const s of [1, -1]) for (let k = s > 0 ? 0 : 1; k < 3 && walk(gx + i * k * s, gy + j * k * s); k++) out.push([gx + i * k * s, gy + j * k * s, back]);
  for (let d = 0; d < 4; d++) for (let k = 0; k < (d & 1 ? m.h : m.w); k++) { const q = rim(k, k, d); if (ROAD(g.cell(q[0], q[1]))) out.push(q); }
  return out;
}
/** The shortest walk to a gate, or null if people or walls shut you in. With `any`, every open edge will do. */
export function wayOut(g: Game, any = false): { path: [number, number][]; dir: number } | null {
  const m = g.townDef!.map, s = g.s, best = (list: readonly Gate[]) => { let found: { path: [number, number][]; dir: number } | null = null; for (const [x, y, dir] of list) if (g.townOpen(x, y) || (x === s.x && y === s.y)) { const path = findPath(m.w, m.h, s.x, s.y, x, y, (a, b) => g.open(a, b)); if (path && (!found || path.length < found.path.length)) found = { path, dir }; } return found; };
  if (!any) return best(gates(g));
  const edge: Gate[] = []; for (let k = 0; k < m.w; k++) edge.push([k, 0, 0], [k, m.h - 1, 2]); for (let k = 0; k < m.h; k++) edge.push([m.w - 1, k, 1], [0, k, 3]);
  return best(edge);
}
