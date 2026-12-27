// The museum's corridors and the dungeons, seen through the hero's eyes: the original's own way of drawing them, from its own pieces
// (page/pack/views.json, written by tools/page/views.py). After file 119 [SYS 27776] and file 13B [SYS 30048, 30054, 30057].
// test/page-views.test.ts draws every square of both, each way, here and with that code, and compares every dot.
//
// A view is 23 by 17 characters. First the far end of a passage, then from near to far on the left, on the right and ahead: a wall, an opening,
// or an opening before a corner. It stops at the first wall ahead. Then what is in the passage is laid over it.
import type { Dir } from '../src/state.ts';
import views from './pack/views.json' with { type: 'json' };
import { bytes, Screen, type Art, type Ground, CLEAR, grain } from './screen.ts';

export const WIDE = 23, TALL = 17, W = WIDE * 8, H = TALL * 8;
interface Piece { at: number; w: number; codes: Uint8Array }
interface Own extends Piece { shapes: Uint8Array; colours: number[] }
interface Kit { shapes: Uint8Array; colours: number[]; end: Piece[]; wall: (Piece | null)[]; shut: (Piece | null)[]; turning: (Piece | null)[]; open: (Piece | null)[] }
type Raw = { at: number; w: number; codes: string } | null;
const piece = <T extends Raw>(p: T) => p && ({ ...p, codes: bytes(p!.codes) } as unknown as Piece), all = (l: Raw[]) => l.map(piece);
const kit = (k: typeof views.dungeon | typeof views.museum): Kit => ({ shapes: bytes(k.shapes), colours: k.colours, end: all(k.end) as Piece[], wall: all(k.wall), shut: all(k.shut), turning: all(k.turning), open: all(k.open) });
const DUNGEON = kit(views.dungeon), MUSEUM = kit(views.museum), DOORS = all(views.museum.door), LETTERS = bytes(views.letters);
const own = (p: (Raw & { shapes?: string }) | null) => p && ({ ...piece(p), shapes: bytes(p.shapes!) } as unknown as Own);
const THINGS = views.dungeon.things.map(own), CASES = views.museum.cases.map((c) => c && { ...own(c)!, flecks: c.flecks.map(bytes) });
/** Left, ahead, right: where each side's pieces begin in the lists, five to a side. */
const LEFT = 0, AHEAD = 5, RIGHT = 10, FAR = 5;

/** What can be seen from a square: three rows of six, to the left, straight on and to the right, each beginning beside you. */
export interface Sight { left: number[]; on: number[]; right: number[] }
const STEP = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
export function sight(x: number, y: number, facing: Dir, at: (x: number, y: number) => number): Sight {
  const [dx, dy] = STEP[facing], [sx, sy] = STEP[(facing + 1) & 3], row = (side: number) => Array.from({ length: 6 }, (_, i) => at(x + dx * i + sx * side, y + dy * i + sy * side)); return { left: row(-1), on: row(0), right: row(1) };
}

const cells = (s: Screen, p: Piece, draw: (x: number, y: number, code: number) => void) => p.codes.forEach((c, i) => draw(((p.at % WIDE) + (i % p.w)) * 8, (Math.floor(p.at / WIDE) + Math.floor(i / p.w)) * 8, c));
/** Walls and openings. `solid` says what a wall is, and `wall` may put something on one. */
function walls(s: Screen, k: Kit, ground: Ground, v: Sight, solid: (t: number) => boolean, wall?: (t: number, side: number, far: number) => void) {
  const lay = (p: Piece | null) => { if (p) cells(s, p, (x, y, c) => s.glyph(x, y, k.shapes, c, k.colours[c], ground)); };
  for (const p of k.end) lay(p);
  for (let far = 0; far < FAR; far++) for (const [side, row, here] of [[LEFT, v.left, far], [RIGHT, v.right, far], [AHEAD, v.on, far + 1]] as const) {
    const t = row[here], i = side + far; if (solid(t)) { lay(k.wall[i]); wall?.(t, side, far); } else lay(solid(v.on[far + 1]) ? (solid(side === AHEAD ? v.on[far + 2] ?? v.right[0] : row[here + 1]) ? k.shut[i] : k.turning[i]) : k.open[i]);
    if (side === AHEAD && solid(t)) return;
  }
}

// ---- the dungeons ---------------------------------------------------------------------------------------
/** A creature in the passage: which of the twelve, and how many squares off. */
export interface Lurker { kind: number; away: number }
export const BEASTS_AT = views.dungeon.beasts, BEAST_CELL = { across: 5 };
const WALL = 255, SEEN = 8, CHEST = 14;
/** `v` has the map's numbers, and what is hidden must have been taken out of it by whoever calls. The second dungeon is brown. */
/** What the original looks at when it draws a dungeon: it goes on by one or by sixteen from byte to byte and never comes round at the edge of the map [file 119, $6E72]. Walking does come
 *  round [118:1300]. It shows in one place, the row 14 of the second dungeon's first level, where you can walk through what looks like the end of the passage. A slip, and kept. */
export const dungeonAt = (map: ArrayLike<number>, floor: number) => (x: number, y: number) => { const t = map[(floor - 1) * 256 + y * 16 + x] ?? WALL; return t > 0 && t < 8 ? 0 : t; }; // what is hidden is not drawn
export function dungeonView(s: Screen, v: Sight, second: boolean, lurker: Lurker | null, beasts: Art, push: readonly [number, number] = [0, 0], left = 1) {
  const ground: Ground = [0, 11, second ? 9 : 6]; walls(s, DUNGEON, ground, v, (t) => t === WALL);
  for (let far = 0; far < FAR; far++) {
    const t = v.on[far]; if (t === WALL) break; if (t < SEEN || t > 15 || (lurker?.away === far && lurker.kind % 6 && t >= CHEST)) continue; // a creature hides the chest it stands on, but for the first of each six
    const p = THINGS[(t - SEEN - 1) * FAR + far]; if (p) cells(s, p, (x, y, c) => s.glyph(x, y, p.shapes, c, p.colours[c], ground));
  }
  if (!lurker) return; const [x, y, w, h] = BEASTS_AT[lurker.kind][lurker.away - 1], cw = beasts.w / BEAST_CELL.across, ch = beasts.h / 12, fx = (lurker.away - 1) * cw, fy = lurker.kind * ch; if (left >= 1) return s.put(x + push[0], y + push[1], beasts, undefined, { x: fx, y: fy, w, h });
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = beasts.dots[(fy + j) * beasts.w + fx + i], X = x + i, Y = y + j; if (c < CLEAR && X >= 0 && X < s.w && Y >= 0 && Y < s.h && grain(X, Y) < left * 16) s.dots[Y * s.w + X] = c; } // it goes by grains
}

// ---- the museum -----------------------------------------------------------------------------------------
const STONE = 128, DOOR = 129, TORCH = 130, CASE = 224;
/** What moves in the museum, by the machine's own clock of sixty to the second: glass in three steps, and four torches in turn, each through 64 flames of its own. */
export interface Flicker { glass: number; flame(n: number): number }
/** `clock` goes on for ever; `since` is how long this view has been up, because each torch begins afresh with it. */
export const flicker = (clock: number, since = clock): Flicker => ({ glass: clock ? (1 + Math.floor((clock - 1) / 3)) % 3 : 2, flame: (n) => { const lit = Math.ceil((Math.ceil(since / 2) - n) / 4); return lit > 0 ? (16 * n + 6 + lit) & 63 : 1; } });
/** The colour of a display's glass: that of the coin that opens it. */
export const glassOf = (display: number) => views.museum.frame.glass[display];
export const TITLES = views.museum.titles;
const T = views.museum.torches, museumGround = (dim: boolean): Ground => [0, 11, dim ? 11 : 8];
export function museumView(s: Screen, v: Sight, dim: boolean, f: Flicker, torches: Art) {
  const ground = museumGround(dim), lit: string[] = []; walls(s, MUSEUM, ground, v, (t) => t >= STONE, (t, side, far) => {
    if (t === DOOR) { const p = DOORS[side + far]; if (p) cells(s, p, (x, y, c) => s.glyph(x, y, MUSEUM.shapes, c, MUSEUM.colours[c], ground)); } else if (t === TORCH && lit.length < 4) lit.push(`${side === LEFT ? 0 : side === AHEAD ? 1 : 2},${far}`);
  });
  for (let far = 0; far < FAR; far++) for (const [side, row, here] of [[LEFT, v.left, far], [RIGHT, v.right, far], [AHEAD, v.on, far + 1]] as const) {
    const t = row[here]; if (t >= CASE) { const p = CASES[side + far], d = t - CASE; if (p) { cells(s, p, (x, y, c) => { const glass = c < 5, colour = p.colours[c] === 15 ? glassOf(d) : p.colours[c]; s.glyph(x, y, glass ? p.flecks[f.glass] : p.shapes, c, colour, ground); }); if (side === AHEAD && !far) title(s, d); } }
    if (side === AHEAD && t >= STONE) far = FAR;
  }
  lit.forEach((k, n) => { const flame = T.order[f.flame(n)], at = T.at[`${k},${flame}` as keyof typeof T.at]; if (at) { const [x, y, w, h, i] = at; s.put(x, y, torches, undefined, { x: (i % 16) * T.cell[0], y: Math.floor(i / 16) * T.cell[1], w, h }); } });
}
/** A line in the original's own letters. */
export function letters(s: Screen, x: number, y: number, text: string, colour: number, ground = 0) { [...text].forEach((c, i) => { const n = c.charCodeAt(0) & 63; s.glyph(x + i * 8, y, LETTERS, n, colour, [ground, 0, 0]); }); }
const title = (s: Screen, d: number) => { const t = TITLES[d]; letters(s, t.col * 8, t.row * 8, t.text, t.colour); };
/** Where the picture of a display hangs once you stand before it. */
export const WINDOW = { x: 32, y: 32, w: 120, h: 64 };
/** Close before a display, its plaque read: bare wall, and the glass, or what is behind it. `picture` is one of the exhibits, or null while the case is shut. */
export function displayView(s: Screen, d: number, dim: boolean, f: Flicker, picture: Art | null, opened = 1) {
  const F = views.museum.frame, ground = museumGround(dim), any = (n: number) => { let h = Math.imul(n + 1, 0x9e3779b1); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); return ((h ^ (h >>> 13)) >>> 0) % 3; }, near = CASES[AHEAD]!;
  for (let r = 0; r < TALL - 1; r++) for (let c = 0; c < WIDE; c++) s.glyph(c * 8, r * 8, MUSEUM.shapes, F.bricks[any(r * WIDE + c)], F.tint, ground);
  if (!picture || opened < 1) for (let r = 0; r < 8; r++) for (let c = 0; c < 15; c++) s.glyph(WINDOW.x + c * 8, WINDOW.y + r * 8, near.flecks[f.glass], any(1000 + r * 15 + c), F.glass[d], ground);
  if (picture) for (let j = 0; j < WINDOW.h; j++) for (let i = 0; i < WINDOW.w; i++) if (opened >= 1 || grain(i, j) < opened * 16) s.dots[(WINDOW.y + j) * s.w + WINDOW.x + i] = picture.dots[j * picture.w + i];
  title(s, d);
}
