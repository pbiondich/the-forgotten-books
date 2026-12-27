// A town as something to build: what every square of the original's map is, with the roofs on and with them off. Whatever is said here to stand (`stands`) is what the rules
// will not let anybody walk through, and nothing else (test/solid.test.ts holds the two together). No drawing here.
import { TOWNS, WIDTH, HEIGHT } from '../../src/pack/town.ts';
import type { House } from '../../src/pack/town.ts';

export type Thing = 'floor' | 'wall' | 'hatch' | 'counter' | 'check' | 'shelf' | 'goods' | 'table' | 'stools' | 'ball' | 'bars' | 'keeper' | 'outer' | 'post' | 'tree' | 'hedge' | 'flowers' | 'turret' | 'fence' | 'grave' | 'stream' | 'flue' | 'porch' | 'desk' | 'bed' | 'pool' | 'rim' | 'stone' | 'well' | 'roof' | 'other';
/** What is underfoot out of doors. */
export type Soil = 'lawn' | 'rough' | 'earth' | 'paved' | 'mat' | 'sill' | 'boards' | 'stream' | 'deck' | 'meadow' | 'mown';
const inside = (t: number, ...r: [number, number][]) => r.some(([a, b]) => t >= a && t <= b);
/** The rules' own line: from 45 to 191 nobody walks (src/guards.ts). */
export const stands = (t: number) => t >= 45 && t < 192;
/** The brick set (data/pictures/sheets/tiles-town-brick.png), under the open sky. */
export function outdoors(t: number): Thing { return !stands(t) ? 'floor' : t === 85 || t === 126 || t === 127 ? 'outer' : t === 125 ? 'post' : inside(t, [105, 112]) ? 'tree' : inside(t, [113, 117]) ? 'flowers' : t === 96 || inside(t, [118, 124]) ? 'stream' : inside(t, [128, 135]) ? 'fence' : t === 150 ? 'grave' : t === 75 || t === 80 ? 'porch' : inside(t, [58, 61], [89, 90]) ? 'flue' : inside(t, [76, 78]) ? 'turret' : t === 62 ? 'pool' : inside(t, [140, 143], [145, 148]) ? 'rim' : t === 144 || t === 149 || t === 79 ? 'stone' : inside(t, [136, 139]) ? 'well' : 'other'; }
/** What any inner wall may be drawn with; a house may have two kinds. */
const WALLED = new Set([47, 72, 91, 164, 165, 167, 168, 169, 177]);
/** The same set under a roof; `wall` is what the walls of this house are drawn with. */
export function indoors(t: number, wall: number): Thing { return t === wall || (WALLED.has(t) && t !== wall) ? 'wall' : t >= 151 && t <= 153 || t === 96 ? 'shelf' : t === 163 ? 'desk' : t === 89 || t === 90 ? 'flue' : t >= 76 && t <= 78 ? 'turret' : !stands(t) ? (t >= 28 && t <= 31 ? 'goods' : 'floor') : t === 166 ? 'hatch' : t === 52 ? 'counter' : t === 79 ? 'shelf' : t === 162 ? 'goods' : t === 156 ? 'table' : t === 157 ? 'stools' : t >= 159 && t <= 161 ? 'ball' : t === 154 || t === 155 ? 'bars' : t >= 178 && t <= 182 ? 'keeper' : t === 49 || t === 62 || t === 158 ? 'bed' : 'other'; }
export function soil(t: number): Soil | null { if (t === 5) return 'mown'; if (t >= 32 && t <= 39 && t !== 35) return t === 34 ? 'sill' : 'mat'; if (t === 13 || t === 44) return 'meadow'; if (t >= 40 && t <= 44) return t === 42 ? 'paved' : t === 41 ? 'lawn' : t === 44 ? 'rough' : t === 43 ? 'earth' : null; if (t === 34) return 'sill'; if (t === 2) return 'paved'; if (t >= 20 && t <= 22) return 'deck'; if (t === 24 || t === 25 || t === 35) return 'sill'; if ([3, 9, 10, 11, 27].includes(t)) return 'lawn'; if (inside(t, [16, 19]) || [4, 5, 6, 8, 13].includes(t)) return 'rough'; if ([1, 14, 26].includes(t)) return 'earth'; return null; }

/** A roof on its way off, from 0 to 1: how high and how far north it is, and how much of it has gone in grains. The same `gone` goes to the picture and to its shadow. It stays whole for most of the way. */
export function lifted(t: number) { const k = Math.max(0, Math.min(1, (t - 0.6) / 0.4)); return { y: 9.5 * t ** 1.7, z: -3.2 * t ** 2.4, gone: k * k * (3 - 2 * k), there: t < 0.999 }; }
/** What does not hide him sinks to: walls that stand between him and whoever looks, while he is under a roof. */
export const CUT = 0.5;
/** How far down a wall is at a spot, 0 to 1, when he stands at `hx, hz`: three squares to his south and four to each side. The shader has the same line (`SINK`, town3d.ts). */
export const sunk = (x: number, z: number, hx: number, hz: number) => (Math.abs(Math.floor(x) + 0.5 - hx) < 4.6 && Math.abs(Math.floor(z) + 0.5 - hz - 2.1) < 2.2 ? 1 : 0);
export interface Keeper { /** The top left of his two by two squares. */ x: number; y: number; /** What is done at his counter: the number of the squares before it. */ trade: number; face: 0 | 1 | 2 | 3 }
export interface Rooms { house: number; wall: number; squares: readonly number[]; what: Map<number, Thing>; tiles: Map<number, number>; keepers: Keeper[]; /** Every square the house covers when it is shut. */ cover: Set<number> }
/** What is under each roof. */
export function rooms(town: number): Rooms[] {
  const t = TOWNS[town]; return t.houses.map((h: House, house) => {
    const tiles = new Map(h.squares.map((c, i) => [c, h.inside[i]])), count = new Map<number, number>(), xs = h.squares.map((c) => c % WIDTH), ys = h.squares.map((c) => Math.floor(c / WIDTH)), x0 = Math.min(...xs), y0 = Math.min(...ys); void x0; void y0;
    for (const [c, v] of tiles) if (stands(v) && [c - 1, c + 1, c - WIDTH, c + WIDTH].some((n) => !tiles.has(n))) count.set(v, (count.get(v) ?? 0) + 1); const wall = [...count].filter(([v]) => v !== 166).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 169;
    const what = new Map([...tiles].map(([c, v]) => [c, indoors(v, wall)] as const)), keepers: Keeper[] = [], cover = new Set(h.squares.filter((c) => stands(t.tiles[c]) || stands(tiles.get(c)!)));
    for (const [c, v] of tiles) if ((v === 179 || v === 178) && what.get(c - 1) !== 'keeper' && what.get(c - WIDTH) !== 'keeper') { let trade = 0, sx = 0, sy = 0, n = 0, best = 99; const x = c % WIDTH, y = Math.floor(c / WIDTH); for (const [d, w] of tiles) if (w >= 200 && w <= 216) { const dx = (d % WIDTH) - x - 0.5, dy = Math.floor(d / WIDTH) - y - 0.5, far = Math.hypot(dx, dy); if (far > 5.5) continue; if (far < best) { best = far; trade = w; } } for (const [d, w] of tiles) if (w === trade) { const dx = (d % WIDTH) - x - 0.5, dy = Math.floor(d / WIDTH) - y - 0.5; if (Math.hypot(dx, dy) < 6) { sx += dx; sy += dy; n++; } } keepers.push({ x, y, trade, face: !n || Math.abs(sy) * 1.1 >= Math.abs(sx) ? (sy < 0 ? 0 : 2) : sx > 0 ? 1 : 3 }); }
    return { house, wall, squares: h.squares, what, tiles, keepers, cover };
  });
}
/** What lies underfoot everywhere, also under what stands there and in its painted shadow: that takes after the nearest ground that says what it is. */
export function soils(town: number): Soil[] {
  const { tiles, houses } = TOWNS[town], roofed = new Set(houses.flatMap((h) => h.squares)), out: (Soil | null)[] = Array.from(tiles, (t) => (stands(t) ? null : soil(t))); let left = out.map((s, i) => (s ? -1 : i)).filter((i) => i >= 0);
  for (let n = 0; n < 60 && left.length; n++) { const next: [number, Soil][] = []; left = left.filter((c) => { const x = c % WIDTH, y = Math.floor(c / WIDTH), near = [x ? c - 1 : -1, x < WIDTH - 1 ? c + 1 : -1, y ? c - WIDTH : -1, y < HEIGHT - 1 ? c + WIDTH : -1].map((d) => (d < 0 ? null : out[d])).filter((s): s is Soil => !!s && s !== 'mat' && s !== 'sill'); if (!near.length) return true; const own = near.sort((a, b) => near.filter((s) => s === b).length - near.filter((s) => s === a).length)[0]; next.push([c, own]); return false; }); for (const [c, s] of next) out[c] = s; }
  void roofed; return out.map((s) => s ?? 'earth');
}
/** Trees, from the squares they are drawn on: one to a clump, two to a wide one. A clump with nothing in it but the three plain squares of leaves is a hedge: its squares go to `hedges`. */
export function trees(town: number, hedges = new Set<number>()): { x: number; z: number; r: number }[] {
  const { tiles } = TOWNS[town], done = new Set<number>(), out: { x: number; z: number; r: number }[] = [];
  tiles.forEach((t, c) => { if (done.has(c) || outdoors(t) !== 'tree') return; const q = [c], all: number[] = []; done.add(c); while (q.length) { const d = q.pop()!; all.push(d); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = (d % WIDTH) + a, y = Math.floor(d / WIDTH) + b, e = x + y * WIDTH; if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT || done.has(e) || outdoors(tiles[e]) !== 'tree') continue; done.add(e); q.push(e); } } if (all.every((d) => tiles[d] < 108)) { for (const d of all) hedges.add(d); return; } const xs = all.map((d) => d % WIDTH), ys = all.map((d) => Math.floor(d / WIDTH)), x0 = Math.min(...xs), x1 = Math.max(...xs) + 1, y0 = Math.min(...ys), y1 = Math.max(...ys) + 1, w = x1 - x0, h = y1 - y0; if (w > 3 && h > 3) out.push({ x: x0 + 1.4, z: y0 + 1.7, r: 1.5 }, { x: x1 - 1.4, z: y1 - 1.1, r: 1.5 }); else if (w > 3) out.push({ x: x0 + 1.4, z: (y0 + y1) / 2 + 0.3, r: 1.45 }, { x: x1 - 1.3, z: (y0 + y1) / 2 + 0.1, r: 1.35 }); else out.push({ x: (x0 + x1) / 2, z: (y0 + y1) / 2 + 0.35, r: Math.max(w, h) / 2 + 0.1 }); }); return out;
}
