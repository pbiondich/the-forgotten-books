// Walking about in towns, the castle and the fortress, and the guards who do the same: town.ts and castle.ts both use this.
// From the original's machine code at $1700 (its file 10F), SYS 6157 to 6205; test/guards.test.ts runs that code beside this on the real maps.
//
// Everybody covers two by two squares, and (x, y) is the one at the top left. A guard who is gone stands at 255, 255.
import { byte, type Dice } from './dice.ts';
import type { Dir, Spot } from './state.ts';

/** The map of the place, as it is now. `kind` decides what is solid: towns go by other tiles than the castle and the fortress. */
export interface Ground { kind: 'town' | 'castle' | 'fortress'; width: number; height: number; tile(x: number, y: number): number; put(x: number, y: number, tile: number): void }
export const GONE = 255;
const at = (g: Ground, x: number, y: number) => [g.tile(x, y), g.tile(x + 1, y), g.tile(x, y + 1), g.tile(x + 1, y + 1)]; // top left, top right, bottom left, bottom right
const solid = (g: Ground, t: number, guard: boolean) => (g.kind === 'town' ? t >= 0x2d && t < 0xc0 : (t >= 0x20 && t < 0xc0) || (guard && t === 0xc0)); // one kind of closed door stops guards and not you
const touches = (a: number, b: number) => a === b || ((a + 1) & 255) === b || ((a - 1) & 255) === b; // in bytes, as the original has it
/** The last in the list, of those who take part, who would be in the way of somebody at a square; -1 for nobody. */
function inTheWay(guards: Spot[], acting: number, x: number, y: number, self = -1) { for (let i = acting - 1; i >= 0; i--) if (i !== self && touches(guards[i].y, y) && touches(guards[i].x, x)) return i; return -1; }

/** How many take part [SYS 6154]: as many as have a place on the map. The number is also where the list is cut, so in two towns (Thornberry
 *  and Laingsburg) a gap in the list hides those at its end. Reckon it on arriving and keep it; it does not fall when a guard does. */
export const howMany = (guards: Spot[]) => guards.filter((v) => v.y < 128).length;

/** The highest of the four tiles somebody stands on: all questions of "where am I" go by it [SYS 6202]. */
export const under = (g: Ground, x: number, y: number) => Math.max(...at(g, x, y));
/** Whether anybody is within two squares, to be spoken to [SYS 6205]. On the very left of a map the original also looks one row further down; kept. */
export const anyoneNear = (guards: Spot[], acting: number, x: number, y: number) => { for (let b = -1; b <= (x ? 1 : 2); b++) for (let a = -1; a <= 1; a++) if (inTheWay(guards, acting, (x + a) & 255, (y + b) & 255) >= 0) return true; return false; };

/** What a step comes to [SYS 6199]. 4 and up is a special tile that was stepped on: which one decides what happens. */
export const TREAD = { fine: 0, wall: 1, guard: 2, out: 3 } as const;
const SPECIAL = [0xe3, 0xd9, 0xca, 0xc8, 0xcc, 0xcd, 0xca, 0xcb, 0xc1, 0xff, 0xc4, 0xc5, 0xdd, 0xc7, 0xc8, 0xc9]; // results 4 to 7 in the castle, 8 to 19 in the fortress
/** `floor` is for towns: 1 if the new square is indoors, 2 if it is a doorstep, 0 otherwise; also when the step could not be taken. */
export function tryStep(g: Ground, guards: Spot[], acting: number, x: number, y: number, way: Dir): { x: number; y: number; tread: number; floor: 0 | 1 | 2 } {
  const to = { x: x + (way === 1 ? 1 : way === 3 ? -1 : 0), y: y + (way === 0 ? -1 : way === 2 ? 1 : 0) }, stay = { x, y }; if (to.x < 0 || to.y < 0 || to.x > g.width - 2 || to.y > g.height - 2) return { ...stay, tread: TREAD.out, floor: 0 };
  const t = at(g, to.x, to.y), floor = g.kind !== 'town' ? 0 : t.some((v) => v >= 0x20 && v <= 0x27) ? 1 : t.some((v) => v >= 0x28 && v <= 0x2c) ? 2 : 0; if (g.kind === 'town' && t.includes(0xda)) return { ...stay, tread: TREAD.out, floor };
  if (inTheWay(guards, acting, to.x, to.y) >= 0) return { ...stay, tread: TREAD.guard, floor }; if (t.some((v) => solid(g, v, false))) return { ...stay, tread: TREAD.wall, floor };
  const [from, end] = g.kind === 'castle' ? [0, 3] : [4, 15]; if (g.kind !== 'town') for (const v of [t[3], t[2], t[1], t[0]]) for (let i = end; i >= from; i--) if (SPECIAL[i] === v) return { ...to, tread: i + 4, floor };
  return { ...to, tread: TREAD.fine, floor };
}

/** The guards' turn [SYS 6157]: each one near enough takes a step toward a square, one axis at a time, and how many can reach whoever stands
 *  there is returned. `closing` (the fortress only) keeps those who touch by a corner moving. Call it only when they are after somebody: they
 *  throw dice for the side they would go round by, even when they are far off. */
export function guardsStep(d: Dice, g: Ground, guards: Spot[], acting: number, target: Spot, closing: boolean): number {
  const left = Math.max(0, target.x - 11), right = Math.min(g.width, target.x + 13); let close = 0;
  const side = (n: number) => { if (n) return Math.sign(n); let b = byte(d, 1); while (!b) b = byte(d); return b < 128 ? 1 : -1; }; // the subtraction that came to 0 leaves the carry set [$1DA3 to $1FCD]
  for (let i = 0; i < acting; i++) {
    const v = guards[i]; if (v.y >= 128) continue; const dx = target.x - v.x, dy = target.y - v.y, sx = side(dx), sy = side(dy), ax = Math.max(0, Math.abs(dx) - 1), ay = Math.max(0, Math.abs(dy) - 1); if (ax > 16 || ay > 16) continue;
    if (ax <= 1 && ay <= 1) { close++; if (ax + ay === 1 || !closing) continue; }
    const free = (x: number, y: number) => x >= 0 && y >= 0 /* the original lets them out at the top, where they are gone */ && inTheWay(guards, acting, x, y, i) < 0 && !at(g, x, y).some((t) => solid(g, t, true)), go = (x: number, y: number) => { if (x !== g.width && y !== g.height) { v.x = x; v.y = y; } };
    const across = () => { if (!free(v.x + sx, v.y)) return false; go(v.x + sx, v.y); return true; }, down = () => { if (guards.filter((o) => o.y === v.y + sy && o.x >= left && o.x < right).length >= 3 || !free(v.x, v.y + sy)) return false; go(v.x, v.y + sy); return true; }; // three in a row is all the original could draw
    if (ay >= ax) down() || across(); else across() || down();
  }
  return close;
}

/** What a blow, an arrow or a spell meets first [SYS 6166]. `range` is 1 for a blow, 10 for a bow, 9 or 10 for magic: the callers have it. `away` is how
 *  many squares off. A merchant who is hit is taken off the map; `pieces` counts his tiles there, 0 when the other side of him had been hit. */
export type Met = { what: 'guard'; at: number; away: number } | { what: 'merchant'; pieces: number; away: number } | { what: 'wall'; tile: number; away: number } | { what: 'nothing'; away: number };
export function trace(g: Ground, guards: Spot[], acting: number, x: number, y: number, way: Dir, range: number): Met {
  const floor = under(g, x, y), [sx, sy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][way], sides = [[3, 2], [2, 0], [0, 1], [1, 3]][way]; let away = 1;
  for (;; away++) {
    x += sx; y += sy; if (x < 0 || y < 0 || x + 1 >= g.width || y + 1 >= g.height) return { what: 'nothing', away };
    if (away <= range) { const i = inTheWay(guards, acting, x, y); if (i >= 0) return { what: 'guard', at: i, away }; }
    const t = at(g, x, y); for (const k of sides) {
      if (g.kind === 'town' && t[k] >= 0xb2 && t[k] < 0xc0) { let pieces = 0; for (let j = y - 1; j <= y + 2; j++) for (let i = x - 1; i <= x + 3; i++) { const v = g.tile(i, j); if (v === 0xb2) pieces++; if (v >= 0xb2 && v < 0xb7) g.put(i, j, floor >= 0xc0 ? floor : 0); } return { what: 'merchant', pieces, away }; }
      if (g.kind === 'town' ? t[k] >= 0x2d && t[k] < 0xb2 : t[k] >= 0x20 && t[k] < 0xc0) return { what: 'wall', tile: t[k], away };
    }
    if (away > range) return { what: 'nothing', away };
  }
}
