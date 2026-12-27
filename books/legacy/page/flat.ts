// The original look: everything as the Commodore drew it in 1987, dot for dot, from the pictures in data/pictures. Outdoors and in the first person the
// picture is 23 characters wide, in towns and castles 25, always 17 high, and the hero covers the twelfth and thirteenth across and the eighth and ninth down.
// test/page-look.test.ts holds towns and lands to the pack's own pictures of them, and test/page-original.test.ts to what the original's code draws.
//
// Not the original's: the ground slides from square to square by whole dots where it used to jump, and so do guards; a card gives way when it is struck and sinks
// when it falls. With less motion asked for, none of it does.
import { shown } from '../src/land.ts';
import views from './pack/views.json' with { type: 'json' };
import meanings from '../data/maps/meanings.json' with { type: 'json' };
import type { Arts } from './art.ts';
import { displayView, dungeonView, flicker, H, museumView, sight, W, WINDOW, type Lurker } from './corridor.ts';
import { fightView } from './fight.ts';
import type { Look, Motion } from './look.ts';
import { Screen, WHITE, YELLOW, type Art } from './screen.ts';
import { ARENA, arenaView, BOARD, boardView } from './boards.ts';
import { tableView } from './table.ts';
import type { Figure, Seen } from './seen.ts';

const CELL = 8, HIGH = 17, LEFT = 11, ABOVE = 7, FIGURE = { w: 16, h: 14, down: 1 }; // a figure begins one dot down in its squares
const FIRST_SEA = 37, LAST_SEA = 52, STRICKEN = 255;
/** The towns that are built of stone; the others are of brick [154:960]. */
export const STONE = new Set([0, 4, 7, 8, 11]);
const DRAW = { town: meanings.kinds.town.draw as number[], castle: meanings.kinds.castle.draw as number[], fortress: meanings.kinds.fortress.draw as number[] };
/** The hero's and guards' figures, by the way they look [data/pictures/index.json, hero]. */
const STEPS = [[0, 1, 0, 2], [6, 7, 8, 7], [0, 1, 0, 2], [3, 4, 5, 4]], STANDS = [0, 10, 0, 9], SAIL = [[14, 15, 16, 15], [14, 15, 16, 15], [11, 12, 13, 12], [11, 12, 13, 12]], RAFT = [17, 18, 19];
/** Where a card stands, by the side its creature came from [SYS 11297]. A creature that was never seen coming stands in the west. */
const CARD_AT = [[80, 34], [96, 52], [80, 69], [64, 52]], CARD = { w: 26, h: 23 };
/** One dot in a sixteenth of the machine's own colours for each guise. */
const GUISE = { none: WHITE, invisible: 11, uniform: YELLOW };

export class Flat implements Look {
  private a: Arts; private wide = new Screen(25 * CELL, HIGH * CELL); private narrow = new Screen(W, H); private near = new Screen(W, H); private board = new Screen(BOARD.w, BOARD.h); private slim = new Screen(BOARD.w - BOARD.column, BOARD.h); private arena = new Screen(ARENA.w, ARENA.h); private sea = new Sea();
  constructor(a: Arts) { this.a = a; }
  draw(v: Seen, m: Motion) { if (v.table?.game === 'flipflop' && v.board) { const s = v.board.narrow ? this.slim : this.board; boardView(s, this.a, v.board); return s; } if (v.table?.game === 'stadium' && v.arena) { arenaView(this.arena, this.a, v.arena); return this.arena; } if (v.table) { tableView(this.wide, this.a, v.table, v.name); return this.wide; } switch (v.place) { case 'overworld': return this.land(v, m); case 'museum': return this.museum(v, m); case 'dungeon': return this.dungeon(v, m); default: return this.town(v, m); } }
  under(v: Seen, x: number, y: number) { return v.above ? { x: v.you.x - LEFT + Math.floor(x / CELL), y: v.you.y - ABOVE + Math.floor(y / CELL) } : null; }

  // ---- from above ----
  private tiles(s: Screen, sheet: Art, v: Seen, m: Motion, tile: (x: number, y: number) => number) {
    const sx = Math.round(m.dx * (1 - m.step) * CELL), sy = Math.round(m.dy * (1 - m.step) * CELL), cols = s.w / CELL, lively = m.calm ? undefined : FLOORS[v.place]; // the ground lags behind the hero, who has arrived already
    for (let j = -1; j <= HIGH; j++) for (let i = -1; i <= cols; i++) { const n = tile(v.you.x - LEFT + i, v.you.y - ABOVE + j), o = lively?.[n]; if (o) s.put(i * CELL + sx, j * CELL + sy, this.a.moving, undefined, { x: (Math.floor(m.clock / o.every) & 15) * CELL, y: DOWN + o.row * CELL, w: CELL, h: CELL }); else s.put(i * CELL + sx, j * CELL + sy, sheet, undefined, { x: (n & 15) * CELL, y: (n >> 4) * CELL, w: CELL, h: CELL }); }
    return [sx, sy];
  }
  private figure(s: Screen, sheet: Art, n: number, x: number, y: number, colour: number) { s.put(x, y + FIGURE.down, sheet, colour, { x: (n % 10) * FIGURE.w, y: Math.floor(n / 10) * FIGURE.h, w: FIGURE.w, h: FIGURE.h }); }
  private walks(f: Figure, m: Motion, moving: boolean) { return moving && m.step < 1 ? STEPS[f.face][Math.min(3, Math.floor(m.step * 2) + ((f.x + f.y) & 1) * 2)] : STANDS[f.face]; }
  private land(v: Seen, m: Motion) {
    const s = this.narrow, map = Math.min(v.land, 2), y = v.you; if (!m.calm) this.sea.run(m.clock, v, map); const [sx, sy] = this.tiles(s, this.a.overworld, v, m, (x, y) => this.sea.on(map, x, y));
    const waits = v.land === 2 ? this.a.pegasus : this.a.figures; // on the Warlord's island every raft is Pegasus
    for (const r of v.rafts) if (r) this.figure(s, waits, RAFT[Math.floor(m.clock / (3 * PACE[v.water].every)) % 3], (r.x - y.x + LEFT) * CELL + sx, (r.y - y.y + ABOVE) * CELL + sy, WHITE);
    if (v.fight) { fightView(this.near, this.a, v.fight, s, v.aboard ? SAIL[y.face][0] : STANDS[1], m); return this.near; }
    const boat = v.flying ? this.a.pegasus : this.a.figures; if (v.aboard || v.flying) this.figure(s, boat, SAIL[y.face][Math.floor(m.clock / 8) & 3], LEFT * CELL, ABOVE * CELL, WHITE); else this.figure(s, this.a.figures, this.walks(y, m, !!(m.dx || m.dy)), LEFT * CELL, ABOVE * CELL, WHITE);
    if (v.card) { const [x, up] = CARD_AT[v.card.from ?? 3], k = v.card.kind, h = Math.max(0, Math.round(CARD.h * m.fall)); s.put(x + m.card[0], up + m.card[1] + CARD.h - h, this.a.creatures, undefined, { x: (k % 8) * CARD.w, y: Math.floor(k / 8) * CARD.h, w: CARD.w, h }); }
    return s;
  }
  private town(v: Seen, m: Motion) {
    const s = this.wide, g = v.ground; if (!g) { s.fill(0); return s; } const draw = DRAW[g.kind], sheet = g.kind !== 'town' ? this.a[g.kind] : STONE.has(v.which) ? this.a['town-stone'] : this.a['town-brick'];
    const [sx, sy] = this.tiles(s, sheet, v, m, (x, y) => (x < 0 || y < 0 || x >= g.width || y >= g.height ? (draw[g.outside] ?? 0) : draw[g.tiles[x + y * g.width]]));
    v.guards.forEach((o, i) => { if (o.x === STRICKEN) return; const [gx, gy] = m.guards.get(i) ?? [0, 0], back = 1 - m.step; this.figure(s, this.a.figures, this.walks(o, m, m.guards.has(i)), (o.x - v.you.x + LEFT) * CELL + sx - Math.round(gx * back * CELL), (o.y - v.you.y + ABOVE) * CELL + sy - Math.round(gy * back * CELL), YELLOW); });
    this.figure(s, this.a.figures, this.walks(v.you, m, !!(m.dx || m.dy)), LEFT * CELL, ABOVE * CELL, GUISE[v.guise]); return s;
  }

  // ---- through the hero's eyes ----
  private museum(v: Seen, m: Motion) {
    const s = this.narrow, at = (x: number, y: number) => v.corridor[x + ((y + 32) & 31) * 24] ?? 128, f = m.calm ? flicker(0) : flicker(Math.floor(m.clock), Math.floor(m.since)); museumView(s, sight(v.you.x, v.you.y, v.you.face, at), v.dim, f, this.a.torches);
    if (v.ending) displayView(s, v.plaque ?? 0, false, f, cell(this.a.ending, 'ending', v.ending - 1)); else if (v.plaque !== null) { displayView(s, v.plaque, v.dim, f, v.open && this.behind(v.open.display, v.open.second, m), m.reveal); if (m.gate > 1 && v.open) through(s, this.behind(v.open.display, v.open.second, m), m.gate); } return s;
  }
  private behind(d: number, second: boolean, m: Motion): Art { const o = SHOWS[d ? String(d) : second ? '0b' : '']; return !o || m.calm ? exhibit(this.a.exhibits, d, second) : cell(this.a.moving, 'moving', o.frames[Math.floor(m.clock / o.every) % o.frames.length]); }
  private dungeon(v: Seen, m: Motion) {
    const s = this.narrow, at = (x: number, y: number) => { const t = v.corridor[(x & 15) + (y & 15) * 16 + (v.floor - 1) * 256]; return t > 0 && t < 8 ? 0 : t; }; // what is hidden is not drawn
    const see = sight(v.you.x, v.you.y, v.you.face, at); dungeonView(s, see, v.which === 2, lurker(v, see.on), this.a.beasts, m.card, m.fall); return s;
  }
}
/** You go into the picture: it comes nearer by whole steps until there is nothing else. */
function through(s: Screen, p: Art, n: number) { const x0 = WINDOW.x + WINDOW.w / 2 - (p.w * n) / 2, y0 = WINDOW.y + WINDOW.h / 2 - (p.h * n) / 2; for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const i = Math.floor((x - x0) / n), j = Math.floor((y - y0) / n); if (i >= 0 && j >= 0 && i < p.w && j < p.h) s.dots[y * s.w + x] = p.dots[j * p.w + i]; } }
/** The nearest creature straight ahead, if there is no wall before it. */
function lurker(v: Seen, on: number[]): Lurker | null {
  const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][v.you.face]; for (let away = 1; away <= 5; away++) { if (on[away] === 255) return null; const b = v.beasts.find((o) => o && o.x === ((v.you.x + dx * away) & 15) && o.y === ((v.you.y + dy * away) & 15)); if (b) return { kind: b.kind, away }; } return null;
}
/** One picture out of a sheet of them, six to a row or as many as are in it. */
const cells = new Map<string, Art>();
function cell(sheet: Art, name: string, n: number): Art { const k = name + n, had = cells.get(k); if (had) return had; const { w, h } = WINDOW, row = Math.floor(sheet.w / w), x = (n % row) * w, y = Math.floor(n / row) * h, dots = new Uint8Array(w * h); for (let j = 0; j < h; j++) dots.set(sheet.dots.subarray((y + j) * sheet.w + x, (y + j) * sheet.w + x + w), j * w); const a = { w, h, dots }; cells.set(k, a); return a; }
/** What is behind the glass, in the order of the sheet: 0 twice, 1 twice, then one each. */
const exhibit = (sheet: Art, d: number, second: boolean) => cell(sheet, 'exhibit', d > 1 ? d + 2 : d * 2 + (second ? 1 : 0));
/** Six of the pictures move (the Compendium's lights, Thornberry's smoke, the fountain...), and so do some tiles of the castle and the fortress: water, gas, floors [13B $75CD; file 123]. */
const SHOWS = views.moving.shows as Record<string, { every: number; frames: number[] }>, FLOORS = views.moving.floors as Record<string, Record<string, { every: number; row: number }>>, DOWN = views.moving.down;

// ---- the sea ----
/** How the water moves in each weather: how many of its squares in 256 take a glint at a time, and sixtieths between two times [SYS 11285]. */
const PACE = { calm: { glints: 3, every: 6 }, storm: { glints: 18, every: 3 }, outer: { glints: 190, every: 2 } };
/** Glints on the water: a square of sea is given one of its brighter tiles now and then, which then fades a tile at a time [10D $313C]. It runs on whether or not anybody walks, and keeps to its squares, so that nothing flickers as the ground slides. */
class Sea {
  private at = new Map<number, number>(); private map = -1; private last = 0;
  on(map: number, x: number, y: number) { const t = shown(map, x, y); return t >= FIRST_SEA && t <= LAST_SEA && this.map === map ? (this.at.get(x * 512 + y) ?? t) : t; }
  run(clock: number, v: Seen, map: number) {
    if (map !== this.map) { this.at.clear(); this.map = map; } const p = PACE[v.water]; if (clock - this.last > 60) this.last = clock - p.every;
    for (; this.last + p.every <= clock; this.last += p.every) for (let y = v.you.y - ABOVE - 1; y <= v.you.y + HIGH - ABOVE; y++) for (let x = v.you.x - LEFT - 1; x <= v.you.x + 23 - LEFT; x++) {
      const t = this.on(map, x, y); if (t < FIRST_SEA || t > LAST_SEA) continue; if (t !== 37 && t !== 45) this.at.set(x * 512 + y, t - 1); else if (Math.random() * 256 < p.glints) this.at.set(x * 512 + y, 41 + (Math.floor(Math.random() * 256) & 11)); // looks only: the game's dice are not touched
    }
    if (this.at.size > 4000) this.at.clear();
  }
}
