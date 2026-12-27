// The original maps, decoded: Landor and the Realm of Sorcerers, their towns, and the halls and tombs between.
import { DATA } from './data.ts';
import { DATA2 } from './data2.ts';
import { LAST } from './citadel-data.ts';
import { terrainOf, TOWN, WATER } from './rules.ts';

const unpack = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export interface Grid { w: number; h: number; cells: Uint8Array; out: number; x: number; y: number; facing: number; walk: number }
export interface Shop { x1: number; y1: number; x2: number; y2: number; kx: number; ky: number; type: number; name: string; stock?: readonly number[]; park?: readonly number[]; games?: number }
export type Room = 'visions' | 'elfron' | 'maps';
export interface Door { x1: number; y1: number; x2: number; y2: number; key: number; upright: boolean }
export type Zone = readonly [x1: number, y1: number, x2: number, y2: number];
/** What sort of place it is: a town if not said, and if not a town then what may be done there is in src/places.ts. */
export type Kind = 'castle' | 'cathedral' | 'tomb' | 'dungeon' | 'fortress' | 'conclave';
export interface Town { id: number; name: string; mod: number; floor: number; shops: Shop[]; map: Grid; land: number; kind?: Kind; ruined?: boolean; doors?: Door[]; rooms?: Record<Room, readonly [number, number, number, number]> }

const grid = (m: any): Grid => ({ w: m.w, h: m.h, cells: unpack(m.grid), out: m.out, x: m.x, y: m.y, facing: m.facing, walk: m.walk });
export const TOWNS: Record<number, Town> = {};
for (const [land, all] of [DATA.towns, DATA2.towns].entries()) for (const [id, t] of Object.entries(all) as [string, any][]) TOWNS[+id] = { id: +id, name: t.name, mod: t.mod, floor: t.floor, shops: t.shops, map: grid(t.map), land };
/** Redstone Castle works like a town, with locked doors, chests and rooms in place of shops. */
export const CASTLE = 16;
{ const c = DATA.castle as any; TOWNS[CASTLE] = { id: CASTLE, land: 0, kind: 'castle', name: c.name, mod: c.mod, floor: c.floor, shops: [], map: grid(c.map), rooms: c.rooms, doors: c.doors.map(([x1, y1, x2, y2, key, up]: number[]) => ({ x1, y1, x2, y2, key, upright: !!up })) }; }

/** The four cathedrals. You arrive in the doorway, not out on the grass where the original map begins. */
export const RIVERCREST = 14, TWILIGHT = 25, RIVER_TOMB = 29, TWILIGHT_TOMB = 30;
const PORCH: Record<number, readonly [number, number]> = { 13: [2, 10], 14: [5, 14], 15: [13, 17], 25: [21, 9] };
for (const [id, t] of Object.entries(DATA2.halls) as [string, any][]) { const m = grid(t.map); [m.x, m.y] = PORCH[+id]; TOWNS[+id] = { id: +id, land: +id > 16 ? 1 : 0, kind: 'cathedral', name: t.name, mod: 0, floor: t.floor, shops: [], map: m }; }
/** The tombs are stored as a drawing, one bit to a square: open floor or rock. A thin place in the rock with floor on both sides is a door. */
export const STAIR = 92, DOOR_NS = 94, DOOR_EW = 97;
for (const [id, t] of Object.entries(DATA2.tombs) as [string, any][]) {
  const w = t.w as number, h = t.h as number, bits = unpack(t.bits), cells = new Uint8Array(w * h), open = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && !!((bits[y * (w >> 3) + (x >> 3)] >> (7 - (x & 7))) & 1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) cells[y * w + x] = open(x, y) ? 87 + ((x + y) & 1) : open(x, y - 1) && open(x, y + 1) ? DOOR_NS : open(x - 1, y) && open(x + 1, y) ? DOOR_EW : 0;
  for (const [x, y, k] of t.things) cells[y * w + x] = k; const [sx, sy] = t.things.find((q: number[]) => q[2] === STAIR)!;
  TOWNS[+id] = { id: +id, land: +id === TWILIGHT_TOMB ? 1 : 0, kind: 'tomb', name: +id === TWILIGHT_TOMB ? 'Twilight Tomb' : 'Rivercrest Tomb', mod: 0, floor: 87, shops: [], map: { w, h, cells, out: 0, x: sx, y: sy, facing: 2, walk: 87 } };
}
/** King Kelfar's fortress and the sorcerers' Conclave. Their rules are in src/fortress.ts and src/conclave.ts, their rooms in src/citadel3d.ts. */
export const FORTRESS = 28, CONCLAVE = 31;
for (const [id, kind] of [[FORTRESS, 'fortress'], [CONCLAVE, 'conclave']] as const) { const c = LAST[kind]; TOWNS[id] = { id, land: 1, kind, name: c.name, mod: 0, floor: c.floor, shops: [], map: grid(c.map), ...(c.doors.length && { doors: c.doors.map(([x1, y1, x2, y2, key, up]) => ({ x1, y1, x2, y2, key, upright: !!up })) }) }; }
/** What Mantor leaves behind: the same streets, with nobody in them. */
export const RUINS = 100, SEACREST = 10, CRAMFORD = 12;
for (const id of [SEACREST, CRAMFORD]) TOWNS[id + RUINS] = { ...TOWNS[id], id: id + RUINS, name: `The ruins of ${TOWNS[id].name}`, shops: [], ruined: true };

export interface Entrance { x: number; y: number; w: number; h: number; id: number; name: string }
const NAMES: Record<number, string> = { 26: 'A Dungeon', 27: 'The Dungeon of Despair', 28: 'A Great Fortress', 31: 'The Conclave of Sorcerers' };
const gates = (all: readonly (readonly [number, number, number, number])[]): Entrance[] => all.map(([k, x, y, id]) => ({ x, y, w: 2, h: k === 4 ? 2 : 1, id, name: TOWNS[id]?.name ?? NAMES[id] }));
export interface Land { name: string; grid: Grid; gates: Entrance[] }
export const LANDS: readonly Land[] = [
  { name: 'Landor', grid: grid(DATA.isle), gates: gates([
    [2, 74, 9, 2], [2, 53, 36, 3], [2, 71, 42, 4], [2, 66, 53, 5], [2, 67, 72, 6], [2, 48, 79, 7], [2, 33, 44, 8], [2, 24, 52, 9],
    [2, 22, 35, 10], [2, 9, 3, 11], [2, 33, 15, 12], [4, 59, 59, 13], [4, 11, 12, 14], [4, 51, 8, 15], [4, 17, 73, 16]]) },
  { name: 'The Realm of Sorcerers', grid: grid(DATA2.realm), gates: gates([
    [2, 6, 57, 28], [4, 7, 10, 25], [2, 10, 34, 23], [2, 13, 86, 22], [2, 20, 9, 24], [2, 39, 46, 27],
    [2, 48, 47, 20], [2, 55, 6, 18], [2, 57, 23, 19], [2, 67, 66, 21], [2, 78, 35, 17], [2, 84, 45, 26]]) },
];
/** The land underfoot. These three change together when you cross the sea, so read them afresh rather than keeping a copy. */
export let LAND = 0, ISLE = LANDS[0].grid, ENTRANCES = LANDS[0].gates;
export function setLand(n: number) { LAND = n; ISLE = LANDS[n].grid; ENTRANCES = LANDS[n].gates; }
export const entranceAt = (x: number, y: number) => ENTRANCES.find((e) => x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h);
/** Where a place stands in the open, and in which land. */
export const whereIs = (id: number) => { for (const [land, l] of LANDS.entries()) { const e = l.gates.find((q) => q.id === id); if (e) return { land, x: e.x, y: e.y }; } return null; };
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

/** How many steps a square of rough ground is worth going round. More creatures live there, and worse ones: in 300 walks from Santor to the castle by a new hero, the straight way cost 118 hit points and one that goes round 69. Swamps count for 8 because at 4 the way from Santor to the castle still crossed six squares of them (84 hit points in 250 walks, against 71). */
export const roughness = (x: number, y: number) => [1, 1, 2, 8, 4, 1][isleTerrain(x, y)] ?? 1;
/** The way over open country that a sensible walker takes: short, but round the forests and swamps where that is not far. `cost` is a whole number, 1 or more. */
export function findRoute(w: number, h: number, sx: number, sy: number, tx: number, ty: number, open: (x: number, y: number) => boolean, cost: (x: number, y: number) => number): { path: [number, number][]; cost: number } | null {
  const best = new Int32Array(w * h).fill(-1), prev = new Int32Array(w * h), start = sy * w + sx, end = ty * w + tx, shelf: number[][] = [[start]]; best[start] = 0; prev[start] = start;
  for (let far = 0; far < shelf.length; far++) for (const at of shelf[far] ?? []) {
    if (best[at] !== far) continue; const x = at % w, y = (at / w) | 0;
    if (at === end) { const path: [number, number][] = []; for (let p = at; p !== start; p = prev[p]) path.unshift([p % w, (p / w) | 0]); return { path, cost: far }; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, n = ny * w + nx; if (nx < 0 || ny < 0 || nx >= w || ny >= h || (n !== end && !open(nx, ny))) continue;
      const to = far + cost(nx, ny); if (best[n] >= 0 && best[n] <= to) continue; best[n] = to; prev[n] = at; (shelf[to] ??= []).push(n);
    }
  }
  return null;
}
