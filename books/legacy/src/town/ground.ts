// The map of a town while you are in it: what lies on each square now, and the houses, whose roofs come off when you step in and go on again
// when you step out. From the original's machine code, SYS 6187 and 6193; test/town-map.test.ts runs that code beside this.
//
// The original keeps the inside of every house in a store and exchanges it with the squares of the map, one by one: going in and coming out
// are the same act. So whatever was altered inside while the roof was off goes into the store with it, and comes back the next time. Here
// `visit.changed` is what the map does not have from the pack, and `visit.behind` the same for the store.
import type { Ground } from '../guards.ts';
import { HEIGHT, TOWNS, WIDTH, type Town } from '../pack/town.ts';
import type { TownVisit } from '../state.ts';

export const packOf = (v: TownVisit): Town => TOWNS[v.id];
/** What lies on a square now. A page draws from this. */
export const tileOf = (v: TownVisit, x: number, y: number): number => { const c = x + y * WIDTH; return v.changed[c] ?? TOWNS[v.id].tiles[c]; };
const lay = (v: TownVisit, c: number, tile: number) => { if (TOWNS[v.id].tiles[c] === tile) delete v.changed[c]; else v.changed[c] = tile; };
/** The same as a Ground, for walking, guards and blows (guards.ts). `altered`, if given, gathers the squares that are written to. */
export const groundOf = (v: TownVisit, altered?: number[]): Ground => ({ kind: 'town', width: WIDTH, height: HEIGHT, tile: (x, y) => tileOf(v, x, y), put: (x, y, t) => { const c = x + y * WIDTH; if (tileOf(v, x, y) !== t) altered?.push(c); lay(v, c, t); } });

/** What the store holds for a square of a house: its inside while the roof is on, the roof while it is off. */
export const stored = (v: TownVisit, house: number, k: number): number => { const t = packOf(v), h = t.houses[house]; return v.behind[h.first + k] ?? (v.lifted.includes(house) ? t.tiles[h.squares[k]] : h.inside[k]); };
/** The house whose door you are at: the first in the list less than four squares away each way. */
export const houseAt = (v: TownVisit, x: number, y: number): number | null => packOf(v).doors.find((d) => Math.abs(d.x - x) < 4 && Math.abs(d.y - y) < 4)?.house ?? null;

/** Take the roof off the house here, or put it on again, whichever it is not [SYS 6187]. `forGood`: it is not to change after this. Returns the squares that
 *  look different, or null if nothing happened, because there is no house or it was left open for good before. */
export function swapRoof(v: TownVisit, x: number, y: number, forGood: boolean): { house: number; cells: number[]; off: boolean } | null {
  const house = houseAt(v, x, y); if (house === null) return null; v.house = house; let done = null;
  if (!v.opened.includes(house)) {
    const t = packOf(v), h = t.houses[house], off = !v.lifted.includes(house), cells: number[] = [], was = h.squares.map((_, k) => stored(v, house, k));
    if (off) v.lifted.push(house); else v.lifted.splice(v.lifted.indexOf(house), 1);
    h.squares.forEach((c, k) => { const there = v.changed[c] ?? t.tiles[c]; if (there !== was[k]) cells.push(c); lay(v, c, was[k]); if (there === (off ? t.tiles[c] : h.inside[k])) delete v.behind[h.first + k]; else v.behind[h.first + k] = there; });
    done = { house, cells, off };
  }
  if (forGood) settle(v); return done;
}
/** The house whose roof changed last stays as it is [SYS 6193]. After a fight or a robbery indoors that is the one you are in, open. */
export function settle(v: TownVisit) { if (v.house !== null && !v.opened.includes(v.house)) v.opened.push(v.house); }

/** The first square with a tile on it, or null [SYS 49269 over the map]. */
export function find(v: TownVisit, tile: number): { x: number; y: number } | null { for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) if (tileOf(v, x, y) === tile) return { x, y }; return null; }
/** Every square with one of these tiles becomes bare floor [SYS 49275 over the map]. */
export function clear(v: TownVisit, tiles: readonly number[]): number[] { const cells: number[] = []; for (let c = 0; c < WIDTH * HEIGHT; c++) if (tiles.includes(v.changed[c] ?? TOWNS[v.id].tiles[c])) { lay(v, c, 0); cells.push(c); } return cells; }

/** Beside each of the two tiles that stand to the left of the healer's figure in his house. */
const HEALER_MARK = 219, HEALER_COUNTER = 206;
/** The healer has vanished, as the Caretaker said: his figure and his counter are gone from the store before any roof comes off. 970-971 */
export function healerGone(v: TownVisit) {
  for (let i = 0; i < 2; i++) { const cell = cells(v).find((c) => c.tile === HEALER_MARK); if (!cell) break; for (let s = 0; s < 3; s++) v.behind[cell.at + s] = 0; }
  for (const c of cells(v)) if (c.tile === HEALER_COUNTER) v.behind[c.at] = 0;
}
const cells = (v: TownVisit) => packOf(v).houses.flatMap((h, i) => h.squares.map((_, k) => ({ at: h.first + k, tile: stored(v, i, k) })));
