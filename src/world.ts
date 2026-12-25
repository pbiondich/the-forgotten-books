// The original maps, decoded: Landor and its eleven towns.
import { DATA } from './data.ts';
import { terrainOf, TOWN, WATER } from './rules.ts';

const unpack = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export interface Grid { w: number; h: number; cells: Uint8Array; out: number; x: number; y: number; facing: number; walk: number }
export interface Shop { x1: number; y1: number; x2: number; y2: number; kx: number; ky: number; type: number; name: string; stock?: readonly number[]; park?: readonly number[]; games?: number }
export type Room = 'visions' | 'elfron' | 'maps';
export interface Door { x1: number; y1: number; x2: number; y2: number; key: number; upright: boolean }
export interface Town { id: number; name: string; mod: number; floor: number; shops: Shop[]; map: Grid; doors?: Door[]; rooms?: Record<Room, readonly [number, number, number, number]> }

const grid = (m: any): Grid => ({ w: m.w, h: m.h, cells: unpack(m.grid), out: m.out, x: m.x, y: m.y, facing: m.facing, walk: m.walk });
export const ISLE = grid(DATA.isle);
export const TOWNS: Record<number, Town> = {};
for (const [id, t] of Object.entries(DATA.towns) as [string, any][]) TOWNS[+id] = { id: +id, name: t.name, mod: t.mod, floor: t.floor, shops: t.shops, map: grid(t.map) };
/** Redstone Castle works like a town, with locked doors, chests and rooms in place of shops. */
export const CASTLE = 16;
{ const c = DATA.castle as any; TOWNS[CASTLE] = { id: CASTLE, name: c.name, mod: c.mod, floor: c.floor, shops: [], map: grid(c.map), rooms: c.rooms, doors: c.doors.map(([x1, y1, x2, y2, key, up]: number[]) => ({ x1, y1, x2, y2, key, upright: !!up })) }; }

export interface Entrance { x: number; y: number; w: number; h: number; id: number; name: string }
export const ENTRANCES: Entrance[] = ([
  [2, 74, 9, 2], [2, 53, 36, 3], [2, 71, 42, 4], [2, 66, 53, 5], [2, 67, 72, 6], [2, 48, 79, 7], [2, 33, 44, 8], [2, 24, 52, 9],
  [2, 22, 35, 10], [2, 9, 3, 11], [2, 33, 15, 12], [4, 59, 59, 13], [4, 11, 12, 14], [4, 51, 8, 15], [4, 17, 73, 16],
] as const).map(([k, x, y, id]) => ({
  x, y, w: 2, h: k === 4 ? 2 : 1, id,
  name: TOWNS[id]?.name ?? ({ 13: 'Sanctuary Cathedral', 14: 'Rivercrest Cathedral', 15: 'Great Plains Cathedral' } as Record<number, string>)[id],
}));
export const entranceAt = (x: number, y: number) => ENTRANCES.find((e) => x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h);
export const inside = (g: Grid, x: number, y: number) => x >= 0 && y >= 0 && x < g.w && y < g.h;
export const tileAt = (g: Grid, x: number, y: number) => (inside(g, x, y) ? g.cells[y * g.w + x] : g.out);
export const isleTerrain = (x: number, y: number) => {
  if (!inside(ISLE, x, y)) return WATER;
  return entranceAt(x, y) ? TOWN : terrainOf(tileAt(ISLE, x, y));
};

/** Breadth-first path, four directions. Returns the steps after the start, or null. */
export function findPath(w: number, h: number, sx: number, sy: number, tx: number, ty: number, open: (x: number, y: number) => boolean, limit = 6000): [number, number][] | null {
  if (sx === tx && sy === ty) return [];
  const prev = new Int32Array(w * h).fill(-1), queue = [sy * w + sx]; prev[queue[0]] = queue[0];
  for (let i = 0; i < queue.length && i < limit; i++) {
    const at = queue[i], x = at % w, y = (at / w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const n = ny * w + nx; if (prev[n] !== -1) continue;
      const goal = nx === tx && ny === ty;
      if (!goal && !open(nx, ny)) continue;
      prev[n] = at;
      if (goal) { const path: [number, number][] = []; for (let p = n; p !== queue[0]; p = prev[p]) path.unshift([p % w, (p / w) | 0]); return path; }
      queue.push(n);
    }
  }
  return null;
}
