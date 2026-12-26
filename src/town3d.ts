// A town as a solid place you walk through: houses with roofs that lift away as you step inside.
// The plan is the original map, square for square: every wall, counter, sign, pond, fence and tree
// stands where it puts them. Roofs, windows, lanterns, wares, chimneys, flags and small creatures are
// invented, and so are the differences between towns (townstyle.ts). Units are map tiles, floor at 0.
//
// To reuse it for another set of tiles, pass a `look` that says what each tile is, and a style.
import * as T from 'three';
import { dyed, lawn } from './sprout.ts';
import type { Grove } from './world3d.ts';
import { A, DIRT, FLOOR, Field, GRASS, ROCK, SAND, SPAN, Slab, clamp, hash, hex, noise, pick, ramp, sward, type RGB } from './redraw.ts';
import { Slowly, pieces } from './slowly.ts';
import { NOISE, brick, finish, loop, step, swatch, type Ink, type V } from './mason.ts';
import { FLAME_F, FLAME_V, GLOW, Works, type GlowUniforms } from './keep3d.ts';
import { inside, type Grid, type Shop } from './world.ts';
import { Shelter, type Roof } from './shelter.ts';
import type { Style } from './townstyle.ts';
import { carve, lettered, letters, wordAt } from './signs.ts';

export type Kind = 'wall' | 'pillar' | 'counter' | 'fence' | 'block' | 'tree' | 'water' | 'bridgeH' | 'bridgeV' | 'floor' | 'sign' | 'road' | 'person' | 'land';
const within = (t: number, ...r: [number, number][]) => r.some(([a, b]) => t >= a && t <= b);
/** What the tiles of the eleven towns of Landor are. */
export const townLook = (t: number): Kind =>
  t === 6 ? 'pillar' : t <= 15 ? 'wall' : t === 28 || within(t, [49, 50], [65, 66], [79, 79]) ? 'tree' : t <= 48 ? 'water' : within(t, [51, 56], [67, 68], [84, 85]) ? 'counter' : within(t, [57, 64]) ? 'fence'
    : within(t, [70, 78]) ? 'block' : within(t, [80, 83], [91, 91]) ? 'person' : within(t, [86, 90], [96, 97]) ? 'floor' : within(t, [92, 93]) ? 'bridgeH' : within(t, [94, 95]) ? 'bridgeV' : within(t, [126, 159], [170, 173], [175, 181]) ? 'sign' : within(t, [182, 186]) ? 'road' : 'land';

export interface Plan { id: number; grid: Grid; shops: readonly Shop[]; look: (tile: number) => Kind; style: Style }
/** The town's own tiles: at 16 dots marked for water, and enlarged to 48 for the paths. */
export interface TownArt { stuff: HTMLCanvasElement; big: HTMLCanvasElement }
export interface Critter { kind: number; x: number; y: number; flip: boolean; high: number; size: number }

const H = 0.72, THICK = 0.62, FINE = 6, EDGE = 2, PAD = 8, BLUE = -0.13; // wall height (the same as in the castle) and thickness, light dots a tile, margin of the light map, margin of the ground, level of the water
const BOARD = [2.92, 0.92, 0.04], INK = 96; // a word sign's length, depth and height, and its dots to a square: as fine as the figures
const N = 1, E = 2, S = 4, W = 8, ARMS = [E, E | W, W, S, N | S, N, 0, 15, 15, 15, W | E | S, N | E | W, E | S, N | W, W | S, N | E], WAYS = [[0, -1, N, S], [1, 0, E, W], [0, 1, S, N], [-1, 0, W, E]] as const;
type Stuff = 'wall' | 'cap' | 'wood' | 'stone' | 'paint' | 'cloth' | 'roof' | 'glass' | 'board' | 'word' | 'house';
interface House extends Roof { cells: Set<number>; mesh: T.Group; fade: { value: number }; solid: boolean }

// ---- small pictures drawn here: shop signs and creatures ------------------------------------------------
const DYE: Record<string, string> = { k: '2a1a16', w: 'f6efe0', s: 'b9c2cc', S: '7f8a98', g: 'f2c14a', G: 'b67f22', r: 'c8382e', R: '8a2020', b: '4f86c8', B: '2f5a94', n: '9a6236', N: '6a3f22', l: '7fb04a', L: '4b7a30', p: '9a6ac0', P: '6a4090', o: 'e8853a', y: 'f7e08a', c: '7fd0d8' };
const SIGNS: Record<number, string> = {
  1: '.....y...../....yyy..../.....y...y./..y.......//....ppp..../...pPPPp.../..ppwppPp../..pwpppPp../..ppppPPp../...pPPPp.../....ppp....',
  2: '.........ss/........sSs/.......sSs./......sSs../.....sSs.../.G..sSs..../.gGsSs...../..gGs....../..nggG...../.nn..gG..../nn........./',
  3: 'sssssssssss/sbbbbsrrrrs/sbbbbsrrrrs/sbbbbsrrrrs/sssssgsssss/srrrrsbbbbs/srrrrsbbbbs/.srrrsbbbs./..srrsbbs../...srsbs.../....sss....',
  4: '..n..n...../..nnnnn..../.nnknnnn.../.nnnnnnnn../nnnnnnnnNN./nnn.nnnnnNN/.n..nnnnnNN/....nnnnnnN/...nnnnnnnN/..nnnnnnnnn/.gggggggggg',
  5: '...ggggg.../..gyyyyyg../.gyyGGGyyg./gyyGyyyGyyg/gyyGyyyyyyg/gyyyGGGyyyg/gyyyyyyGyyg/gyyGyyyGyyg/.gyyGGGyyg./..gyyyyyg../...ggggg...',
  6: '...........//..oooooo.../.onnonnonn./onnnnnnnnnn/onwnnwnnwnn/nnnnnnnnnnn/nnnnnnnnnnN/.NNNNNNNNN.//...........',
  7: '...........//n........../n........../nwww......./nwwwrrrrrrr/nrrrrrrrrrr/nrrrrrrrrrr/nNNNNNNNNNn/n.........n/...........',
  8: 's.........s/ss.......ss/.ss.....ss./..ss...ss../...ss.ss.../....sSs..../...rr.rr.../..r..r..r../.r..r.r..r./.r..r.r..r./..rr...rr..',
  9: '...ccccc.../..cwwcccc../.cwwcccccb./.cwccppccb./.cccppppcb./.ccccppcbb./..cccccbb../...cbbbb.../..NnnnnnN../.NnnnnnnnN./...........',
  10: '..www.ww.../.wwwwwwww../.wwwwwwww../.gyygyyg.nn/.gyygyyg..n/.gyygyyg..n/.gyygyyg..n/.gyygyyg.nn/.gyygyyg.../.GGGGGGG.../...........',
  11: '.wwwwwww.../wwwwwwwww../wkwwwwwkw../wwwwwwwww../wwwwkwwww../wwwwwwwrrr./wkwwwwrrrrr/wwwwwrrwrrr/.wwwwrrrrrr/.....rrrwrr/......rrrr.',
  18: '....nnn..../....nnn..../....www..../....www..../...wwwww.../..wwwwwww../.wrrrrrrrw./.wrrwwwrrw./.wrrrrrrrw./.wrrrrrrrw./..wwwwwww..',
};
const BEASTS = [
  '................/................/................/................/................/.....rr........./.....www......../....owkww......./......www....w../......wwww.www../......wwwwwwww../.......wwwwww.../........www...../.........o....../........oo....../................', // hen
  '................/................/................/................/................/................/................/.....rr........./.....wkw.....w../....owwwwwwwww../......wwwwwwww../.......wwwwww.../........www...../.........o....../........oo....../................', // hen, pecking
  '................/................/................/................/................/................/....LLL........./....LkL........./...ooLL......N../.....w....nNN.../....nnnnnnnnN.../....nnnnnNNN..../.....nnnnnN...../................/................/................', // duck
  '................/................/................/................/...k..k........./...kkkk......k../...ykyk......k../...kkkk......k../....kkkkkkkkk.../....kkkkkkkkk.../....kkkkkkkkk.../....kk.kk.kk..../....k..k..k...../....w..w..w...../................/................', // cat
];
function paintDots(g: CanvasRenderingContext2D, art: string, x: number, y: number) { art.split('/').forEach((row, j) => [...row].forEach((c, i) => { if (DYE[c]) { g.fillStyle = '#' + DYE[c]; g.fillRect(x + i, y + j, 1, 1); } })); }
let zoo: HTMLCanvasElement | null = null;
/** The small creatures, side by side, for the page to draw as figures. */
export function creatures(): HTMLCanvasElement { if (zoo) return zoo; zoo = document.createElement('canvas'); zoo.width = 16 * BEASTS.length; zoo.height = 16; const g = zoo.getContext('2d')!; BEASTS.forEach((b, i) => paintDots(g, b, i * 16, 0)); return zoo; }

// ---- surfaces -------------------------------------------------------------------------------------------
const WALLS: Record<Style['wall'], () => Ink> = {
  field: () => { const at: [number, number, number][] = []; for (let i = 0; i < 40; i++) at.push([hash(i, 1, 400) * 48, hash(i, 2, 400) * 48, hash(i, 3, 400)]); return (x, y) => { let a = 99, b = 99, k = 0; for (const [u, v, w] of at) { const dx = Math.abs(((x - u + 72) % 48) - 24), dy = Math.abs(((y - v + 72) % 48) - 24) * 1.35, d = Math.hypot(dx, dy); if (d < a) { b = a; a = d; k = w; } else if (d < b) b = d; } return step(['3e3f42', '5c5d5e', '77776f', '8f8e82', 'a8a698', 'bdbaa8'], clamp(b - a < 1.1 ? 0.06 : 0.34 + k * 0.42 + (y % 3 ? 0 : 0.03) - a * 0.012), x, y, 0.5); }; },
  stone: () => brick(['68626e', '7c7683', '938d99', 'aaa4ab', 'bcb6b9'], 12, 8, 401),
  brick: () => brick(['5a2a24', '74362c', '8d4636', '9f5643', 'b2684f'], 8, 4, 402),
  sand: () => brick(['9c7048', 'b2855a', 'c89c6c', 'd8b080', 'e6c396'], 16, 8, 403),
  white: () => (x, y) => step(['c8c2b4', 'dcd7ca', 'ebe7dc', 'f7f4ec'], clamp(0.62 + (loop(x, y, 48, 11, 9, 404) - 0.5) * 0.8 - (hash(x >> 1, y, 405) > 0.97 ? 0.3 : 0) - (y < 7 ? 0.35 : 0)), x, y, 0.4),
  timber: () => (x, y) => { const post = x < 5 || x >= 45, rail = y < 6 || y >= 43 || (y >= 24 && y < 28), slant = Math.abs((x - 5) * 0.45 + 28 - y) < 2.4 && y > 27; if (post || rail || slant) return step(['3a2417', '4d3120', '61402a', '75502f'], clamp(0.5 + (loop(x, y, 48, rail ? 14 : 2, rail ? 2 : 14, 406) - 0.5) * 0.9 - (x === 4 || y === 5 || y === 27 ? 0.25 : 0)), x, y, 0.3); return step(['c9b48c', 'dac7a0', 'e8d8b6', 'f3e8cd'], clamp(0.6 + (loop(x, y, 48, 8, 7, 407) - 0.5) * 0.8), x, y, 0.4); },
  log: () => (x, y) => { const q = y % 8, r = Math.floor(y / 8); return step(['3b2415', '573820', '754d2c', '8f643b', 'a87b4c'], clamp(0.16 + Math.sin(((q + 0.5) / 8) * Math.PI) * 0.62 + (loop(x + r * 13, y, 48, 13, 1.6, 408) - 0.5) * 0.4), x, y, 0.35); },
};
const ROOFS: Record<Style['roof'], () => Ink> = {
  tile: () => (x, y) => { const row = Math.floor(y / 6), u = (x + (row % 2) * 3) % 6, v = y % 6; return step(['868686', 'a4a4a4', 'c4c4c4', 'dedede', 'f4f4f4'], clamp(0.32 + Math.sin(((u + 0.5) / 6) * Math.PI) * 0.4 + v * 0.045 - (v === 5 ? 0.36 : 0) + (hash(Math.floor((x + (row % 2) * 3) / 6) % 8, row, 410) - 0.5) * 0.3), x, y, 0.2); },
  slate: () => (x, y) => { const row = Math.floor(y / 6), u = (x + (row % 2) * 4) % 8, v = y % 6; return step(['7a7a7a', '9a9a9a', 'bababa', 'd4d4d4', 'eeeeee'], clamp(0.56 - (u === 0 ? 0.3 : 0) - (v === 5 ? 0.36 : 0) + (hash(Math.floor((x + (row % 2) * 4) / 8) % 6, row, 411) - 0.5) * 0.5), x, y, 0.2); },
  shingle: () => (x, y) => { const row = Math.floor(y / 8), i = Math.floor((x + (row % 2) * 2) / 4) % 12, v = y % 8, ragged = v > 5 + hash(i, row, 412) * 2.6; return step(['707070', '909090', 'b4b4b4', 'd0d0d0', 'ececec'], clamp(0.55 - ((x + (row % 2) * 2) % 4 === 0 ? 0.22 : 0) - (ragged ? 0.38 : 0) + (hash(i, row, 413) - 0.5) * 0.55), x, y, 0.3); },
  thatch: () => (x, y) => step(['8a8a8a', 'a8a8a8', 'c4c4c4', 'dcdcdc', 'f4f4f4'], clamp(0.5 + (loop(x, y, 48, 1.4, 11, 414) - 0.5) * 1.1 - (y % 24 > 20 ? 0.32 : 0) + (hash(x, y, 415) - 0.5) * 0.2), x, y, 0.5),
};
const speck = (r: string[], sx: number, sy: number, k: number): Ink => (x, y) => step(r, clamp(0.55 + (loop(x, y, 48, sx, sy, k) - 0.5) * 0.85), x, y);
const plank: Ink = (x, y) => step(['8a6a50', 'a88464', 'c8a27c', 'e0bc94'], clamp(0.55 - (x % 8 === 0 ? 0.4 : 0) + (loop(x, y, 48, 3, 19, 416) - 0.5) * 0.7), x, y);
const skins = new Map<string, T.Texture>(), skin = (k: string, make: () => T.Texture) => { let t = skins.get(k); if (!t) skins.set(k, (t = make())); return t; };
function signboards(): T.Texture { const c = document.createElement('canvas'); c.width = 256; c.height = 16; const g = c.getContext('2d')!; Object.keys(SIGNS).forEach((k, i) => { g.fillStyle = '#4a2f1c'; g.fillRect(i * 16, 0, 16, 16); g.fillStyle = '#e9d9b2'; g.fillRect(i * 16 + 1, 1, 14, 14); g.fillStyle = '#f7ecd0'; g.fillRect(i * 16 + 1, 1, 14, 2); paintDots(g, SIGNS[+k], i * 16 + 2, 3); }); return finish(new T.CanvasTexture(c), false, false); }

/** Nothing ever changes height. Where a house or a roof stands between the camera and the hero, a round window opens in it. */
export const PEEK = `uniform float peek, fade; ${NOISE} void part(vec3 at) { if (fade > 0. && hash2(floor(at.xz * 14.) + floor(at.y * 14.) * 3.) < fade * 1.05) discard; if (peek > 0.) { vec3 h = hero + vec3(0., .55, .1), d = h - cameraPosition; float l = length(d), t = dot(at - cameraPosition, d) / l; float off = length(at - cameraPosition - d / l * t); if (t < l - .3 && off + (hash2(floor(gl_FragCoord.xy / 2.)) - .5) * .5 < peek) discard; } }`;

const AROUND = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
interface Piece { group: T.Group; skin: T.Texture; tufts: Float32Array; free: () => void }
export class Town3D {
  readonly group = new T.Group(); /** Where the light of its lamps falls. */ private lamp!: T.DataTexture; private lampSize = new T.Vector2();
  /** Where it stays dry when it rains or snows. */ readonly shelter: Shelter;
  private hero = { value: new T.Vector3() }; private houses: House[] = []; private mats: T.Material[] = []; private chunks = new Map<string, Piece>(); private digging = new Slowly<Piece>(); private lay!: Int16Array; private water: Field | null = null; private dirt: Field | null = null; private ink!: (t: number, x: number, y: number) => RGB;
  private dusk = { value: 0 }; private indoor = { value: 0 }; private seaU: Record<string, T.IUniform> | null = null; private last = 0; ready = 0; /** How far under a roof the hero is, 0 to 1. */ under = 0; readonly lamps: { x: number; z: number }[] = []; /** Beasts standing in the fenced pens: 0 to 2 for which kind. */ readonly herd: { x: number; z: number; k: number; r: number }[] = []; /** Bones lying about. */ readonly bones: { x: number; z: number }[] = []; private pens: { x: number; z: number; r: number; k: number; wet: boolean }[] = []; private g: Grid;

  constructor(readonly plan: Plan, art: TownArt, private glow: GlowUniforms, trees: Grove, sea: { vertexShader: string; fragmentShader: string }) {
    const g = (this.g = plan.grid), st = plan.style, ruin = st.ruined ?? 0, kinds: Kind[] = Array.from(g.cells, plan.look), kind = (x: number, z: number): Kind => (inside(g, x, z) ? kinds[z * g.w + x] : 'land'), tile = (x: number, z: number) => g.cells[z * g.w + x], key = (x: number, z: number) => z * 1000 + x;
    const r = (x: number, z: number, k: number) => hash(x + plan.id * 71, z, 500 + k), eachCell = (f: (x: number, z: number) => void) => { for (let z = 0; z < g.h; z++) for (let x = 0; x < g.w; x++) f(x, z); };
    { const d = art.big.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, art.big.width, art.big.height), a = d.data; this.ink = (n, x, y) => { const i = (((n >> 4) * A + y) * d.width + (n % 16) * A + x) * 4; return [a[i], a[i + 1], a[i + 2]]; }; }
    this.survey(kind, art); const dry = (this.shelter = new Shelter(g.w, g.h));
    const floorAt = (x: number, z: number) => (inside(g, x, z) ? this.lay[z * 2 * g.w * 2 + x * 2] : -1), paved = (x: number, z: number) => { const k = kind(x, z); return (k === 'floor' || k === 'sign' || k === 'person' || k === 'counter' || k === 'pillar') && floorAt(x, z) >= 0 && floorAt(x, z) < 180; };

    // ---- which squares make up each building: a run of floor and the walls that touch it
    const w = new Works<Stuff>(), roofs: { cells: [number, number][]; set: Set<number>; floor: Set<number> }[] = [], done = new Set<number>(), regionOf = new Map<number, number>();
    eachCell((x, z) => {
      if (done.has(key(x, z)) || !paved(x, z)) return; const floor: [number, number][] = [], q: [number, number][] = [[x, z]]; done.add(key(x, z));
      while (q.length) { const [a, b] = q.pop()!; floor.push([a, b]); for (const [i, j] of WAYS) { const n = key(a + i, b + j); if (!done.has(n) && paved(a + i, b + j)) { done.add(n); q.push([a + i, b + j]); } } }
      const set = new Set(floor.map(([a, b]) => key(a, b))), cells = [...floor]; let walls = 0; for (const [a, b] of floor) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (kind(a + i, b + j) === 'wall' && !set.has(key(a + i, b + j))) { set.add(key(a + i, b + j)); cells.push([a + i, b + j]); walls++; }
      if (floor.length < 4 || floor.length > 190 || walls < 7 || ruin) { // too big for a roof: with walls round it, it is a hall, and as dry as any room; without, it is a square that drains
        if (!ruin && floor.length > 190) for (const [a, b] of cells) if (walls * 6 > floor.length) dry.hall(a, b); else dry.pave(a, b); return;
      }
      for (const [a, b] of floor) regionOf.set(key(a, b), roofs.length); roofs.push({ cells, set, floor: new Set(floor.map(([a, b]) => key(a, b))) });
    });
    const roofed = (x: number, z: number) => regionOf.has(key(x, z));
    for (const q of roofs) if (q.cells.some(([x, z]) => dry.inHall(x, z))) for (const [x, z] of q.cells) dry.hall(x, z); // a room built onto a hall is as dry as the hall, roof and all

    // ---- walls
    const isWall = (x: number, z: number) => kind(x, z) === 'wall', arms = (x: number, z: number) => { const c = ARMS[tile(x, z)] ?? 15; let a = 0; for (const [i, j, me, you] of WAYS) if (c & me && (!inside(g, x + i, z + j) || (isWall(x + i, z + j) && (ARMS[tile(x + i, z + j)] ?? 15) & you))) a |= me; return a; };
    const E0 = (1 - THICK) / 2, bar = (m: Stuff, x: number, z: number, a: number, y: number, h: number, thick: number, color: number, top: Stuff = m, topColor = color) => { const e = (1 - thick) / 2; w.box(m, x + (a & W ? 0 : e), y, z + e, 1 - (a & W ? 0 : e) - (a & E ? 0 : e), h, thick, color, top, topColor); if (a & N) w.box(m, x + e, y, z, thick, h, e, color, top, topColor); if (a & S) w.box(m, x + e, y, z + 1 - e, thick, h, e, color, top, topColor); };
    const foot = { field: 0x9a988e, stone: 0xa8a2aa, brick: 0xa89c94, sand: 0xc8a880, white: 0xb8b0a4, timber: 0x9c948c, log: 0x8c867e }[st.wall], capTint = { field: 0xb4b2a6, stone: 0xc4bec6, brick: 0xd0a08c, sand: 0xf0d2a4, white: 0xf4efe4, timber: 0xa07850, log: 0xa87c50 }[st.wall];
    const cap = st.soot ? new T.Color(capTint).multiply(new T.Color(st.soot)).getHex() : capTint;
    const tall = new Float32Array(g.w * g.h); eachCell((x, z) => { if (!isWall(x, z)) return; const h = ruin ? H * (0.3 + 0.8 * r(x, z, 1) * (1.2 - ruin * 0.5)) : H; tall[z * g.w + x] = h; const a = arms(x, z); bar('wall', x, z, a, 0, h, THICK, st.soot ?? 0xffffff, 'cap', cap); bar('stone', x, z, a, 0, 0.1, THICK + 0.07, foot); if (!ruin) bar('cap', x, z, a, h, 0.05, THICK + 0.06, cap); });
    

    // ---- light, windows and things that hang on walls
    const lights: { x: number; z: number; r: number; c: V }[] = [], flames: [number, number, number, number][] = [], WARM: V = [1.35, 0.78, 0.34];
    const face = (x: number, z: number) => isWall(x, z) && !isWall(x, z + 1) && kind(x, z + 1) !== 'counter' && (arms(x, z) & (E | W)) === (E | W), nearest = (x: number, z: number, far: number) => { let best: Shop | null = null, d = far; for (const q of plan.shops) { const e = Math.max(Math.abs(q.kx - x), Math.abs(q.ky - z)); if (e < d) { d = e; best = q; } } return best; };
    const torch = (x: number, z: number, lantern: boolean) => { const Z = z + 0.5 + THICK / 2; if (lantern) { w.box('paint', x + 0.48, 0.6, Z, 0.04, 0.03, 0.16, 0x2c262b); w.box('glass', x + 0.445, 0.43, Z + 0.07, 0.11, 0.14, 0.1, 0xffffff); w.box('paint', x + 0.43, 0.57, Z + 0.055, 0.14, 0.03, 0.13, 0x2c262b); w.box('paint', x + 0.43, 0.405, Z + 0.055, 0.14, 0.025, 0.13, 0x2c262b); } else { w.box('paint', x + 0.46, 0.4, Z, 0.08, 0.08, 0.1, 0x3a3338); w.box('paint', x + 0.44, 0.44, Z + 0.05, 0.12, 0.13, 0.12, 0x57412e); flames.push([x + 0.5, 0.58, Z + 0.11, 0.27]); } lights.push({ x: x + 0.5, z: Z + 0.25, r: 5.2, c: WARM }); this.lamps.push({ x: x + 0.5, z: Z + 0.3 }); };
    const window = (put: Works<Stuff>, x: number, y: number, Z: number, wide = 0.34, high = 0.3) => { put.box('paint', x - wide / 2 - 0.035, y - 0.035, Z, wide + 0.07, high + 0.07, 0.03, st.trim); put.face('glass', [[x - wide / 2, y, Z + 0.034], [x + wide / 2, y, Z + 0.034], [x + wide / 2, y + high, Z + 0.034], [x - wide / 2, y + high, Z + 0.034]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]); put.box('paint', x - 0.012, y, Z + 0.02, 0.024, high, 0.025, st.trim); put.box('paint', x - wide / 2, y + high / 2 - 0.012, Z + 0.02, wide, 0.024, 0.025, st.trim); for (const s of [-1, 1]) put.box('paint', x + s * (wide / 2 + 0.1) - 0.065, y - 0.02, Z, 0.13, high + 0.04, 0.035, st.shutter); };
    const flowers = (put: Works<Stuff>, x: number, y: number, Z: number, k: number) => { put.box('paint', x - 0.22, y, Z, 0.44, 0.08, 0.12, 0x7a4e2c); for (let i = 0; i < 7; i++) { const u = x - 0.2 + i * 0.06; put.box('paint', u, y + 0.08, Z + 0.02 + (i % 2) * 0.04, 0.05, 0.04 + hash(k, i, 510) * 0.03, 0.05, 0x4f8038); if (hash(k, i, 511) < 0.7) put.box('paint', u, y + 0.13 + hash(k, i, 512) * 0.02, Z + 0.04, 0.045, 0.04, 0.045, [0xe8483c, 0xf6cf4a, 0xf4f0ea, 0xe07ac0][(hash(k, 3, 513) * 4 + (i % 2)) & 3]); } };
    const shelf = (x: number, z: number, type: number, k: number) => { // two shelves of what the shop sells
      const Z = z + 0.5 + THICK / 2, c = (n: number, a: number[]) => a[Math.floor(hash(k, n, 520) * a.length)];
      if (type === 2) { w.box('wood', x + 0.08, 0.26, Z, 0.84, 0.05, 0.05, 0x9a6a48); w.box('wood', x + 0.08, 0.54, Z, 0.84, 0.05, 0.05, 0x9a6a48); for (let i = 0; i < 4; i++) { const u = x + 0.18 + i * 0.2; if (hash(k, i, 521) < 0.65) { w.box('paint', u, 0.14, Z + 0.05, 0.035, 0.36, 0.02, 0xd4dae2); w.box('paint', u - 0.045, 0.48, Z + 0.045, 0.125, 0.035, 0.035, 0xe0a63a); w.box('paint', u + 0.003, 0.5, Z + 0.05, 0.03, 0.12, 0.025, 0x6a3f22); } else { w.box('paint', u, 0.08, Z + 0.05, 0.03, 0.58, 0.025, 0x8a5a38); w.box('paint', u - 0.06, 0.52, Z + 0.05, 0.14, 0.13, 0.02, 0xb9c2cc); } } }
      else if (type === 3) for (let i = 0; i < 2; i++) { const u = x + 0.28 + i * 0.44, d = c(i, [0xa83a34, 0x3a5f98, 0x3f7a44, 0xc09030]); w.face('paint', [[u - 0.16, 0.66, Z + 0.05], [u + 0.16, 0.66, Z + 0.05], [u + 0.16, 0.38, Z + 0.05], [u, 0.2, Z + 0.05], [u - 0.16, 0.38, Z + 0.05]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0.5, 1], [0, 1]], 0xc9ced6); w.face('paint', [[u - 0.125, 0.63, Z + 0.056], [u + 0.125, 0.63, Z + 0.056], [u + 0.125, 0.395, Z + 0.056], [u, 0.25, Z + 0.056], [u - 0.125, 0.395, Z + 0.056]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0.5, 1], [0, 1]], d); w.box('paint', u - 0.02, 0.28, Z + 0.05, 0.04, 0.34, 0.015, 0xe9d9a2); }
      else for (const y of [0.2, 0.44]) { w.box('wood', x + 0.06, y, Z, 0.88, 0.035, 0.17, 0x9a6a48); for (let i = 0; i < 6; i++) { const n = i + (y > 0.3 ? 10 : 0), u = x + 0.1 + i * 0.14, h = 0.09 + hash(k, n, 522) * 0.08; if (hash(k, n, 523) < 0.14) continue; if (type === 1 || type === 9) { if (hash(k, n, 524) < 0.6) w.box('paint', u, y + 0.035, Z + 0.03, 0.05, h + 0.07, 0.11, c(n, [0x7c2430, 0x2f4f7a, 0x3c6b3a, 0x6a4090])); else { w.drum('paint', u + 0.05, y + 0.035, Z + 0.09, 0.045, h, c(n, [0x9a6ac0, 0x5fb0c8, 0xd85a5a, 0x7fc060]), 6); w.drum('paint', u + 0.05, y + 0.035 + h, Z + 0.09, 0.018, 0.05, 0xe9d9b2, 5); } } else if (type === 6) w.box('paint', u, y + 0.035, Z + 0.03, 0.11, h, 0.12, c(n, [0xd8a050, 0xc8782c, 0xb8402c, 0x7fa040, 0xe8d49a])); else if (type === 10 || type === 7) { w.drum('paint', u + 0.05, y + 0.035, Z + 0.09, 0.045, h, c(n, [0x3c6b3a, 0x7c4a28, 0xd8c49a, 0x8a2a2a]), 6); w.drum('paint', u + 0.05, y + 0.035 + h, Z + 0.09, 0.018, 0.05, 0x3a2a20, 5); } else w.drum('paint', u + 0.05, y + 0.035, Z + 0.09, 0.05, h * 0.8, c(n, [0xf0ece0, 0x9fc0b0, 0xd8b0a0, 0xa0b8d0]), 7); } }
      
    };
    const faces: [number, number][] = [], lit: [number, number][] = [], far = (x: number, z: number, all: [number, number][], d: number) => all.every(([a, b]) => Math.hypot(a - x, b - z) >= d); eachCell((x, z) => { if (face(x, z)) faces.push([x, z]); }); faces.sort((a, b) => r(a[0], a[1], 2) - r(b[0], b[1], 2));
    // a lantern either side of every way in
    eachCell((x, z) => { if (!isWall(x, z) || kind(x, z + 1) === 'counter' || paved(x, z + 1) || ruin) return; for (const s of [-1, 1]) if (paved(x + s, z) && !paved(x + s, z + 1) && isWall(x - s, z)) if (far(x, z, lit, 1.5)) { lit.push([x, z]); torch(x, z, true); return; } });
    for (const [x, z] of faces) {
      if (paved(x, z + 1)) { const q = nearest(x, z, 6), behind = q && Math.max(Math.abs(q.kx - x), Math.abs(q.ky - z)) <= 3; if (ruin) continue; if (behind && r(x, z, 3) < 0.8 && far(x, z, lit, 0.5)) { shelf(x, z, q.type, x * 57 + z); continue; } if (far(x, z, lit, 4.6)) { lit.push([x, z]); torch(x, z, false); } else if (r(x, z, 4) < 0.3) { const Z = z + 0.5 + THICK / 2 + 0.03, c = st.cloth[0]; w.box('paint', x + 0.24, 0.66, Z - 0.01, 0.52, 0.03, 0.03, 0xe0a63a); w.face('cloth', [[x + 0.28, 0.66, Z + 0.01], [x + 0.72, 0.66, Z + 0.01], [x + 0.72, 0.24, Z + 0.01], [x + 0.5, 0.12, Z + 0.01], [x + 0.28, 0.24, Z + 0.01]], [0, 0, 1], [[0, 0], [0.5, 0], [0.5, 0.5], [0.25, 0.7], [0, 0.5]], c); } }
      else if (!ruin && far(x, z, lit, 0.5)) { const v = (x + z) % 2 === 0; if (v && (roofed(x, z - 1) || roofed(x - 1, z - 1) || roofed(x + 1, z - 1))) { window(w, x + 0.5, 0.3, z + 0.5 + THICK / 2); if (r(x, z, 5) < 0.6) flowers(w, x + 0.5, 0.17, z + 0.5 + THICK / 2 + 0.02, x * 31 + z); } else if (r(x, z, 6) < 0.34) this.clutter(w, x + 0.5, z + 0.5 + THICK / 2 + 0.17, r(x, z, 7)); }
    }

    const smoke: V[] = []; if (ruin) { // fires still burning among the walls
      const spots: [number, number][] = []; eachCell((x, z) => { if ((kind(x, z) === 'floor' || kind(x, z) === 'land') && WAYS.some(([a, b]) => isWall(x + a, z + b) || kind(x + a, z + b) === 'block')) spots.push([x, z]); });
      const burning: [number, number][] = []; for (const [x, z] of spots.sort((a, b) => r(a[0], a[1], 90) - r(b[0], b[1], 90))) if (burning.length < 14 && far(x, z, burning, 7)) burning.push([x, z]);
      for (const [x, z] of burning) { for (let i = 0; i < 4; i++) w.box('wood', x + 0.2 + r(x, z, 91 + i) * 0.4, 0.01 + i * 0.03, z + 0.3 + i * 0.09, 0.42 - i * 0.05, 0.06, 0.08, 0x2a201c); for (let i = 0; i < 3; i++) flames.push([x + 0.32 + i * 0.18, 0.2 + (i % 2) * 0.1, z + 0.5 + (i % 2) * 0.08, 0.3 + r(x, z, 95 + i) * 0.16]); smoke.push([x + 0.5, 0.5, z + 0.4]); lights.push({ x: x + 0.5, z: z + 0.6, r: 5, c: [1.6, 0.7, 0.24] }); }
    }

    // ---- the word signs, each on the three squares where the original has its letters. A wall or a counter just in front would hide the foot of the letters, so there the board lies a little further back
    const words: [x: number, z: number, word: string][] = []; eachCell((x, z) => {
      const s = kind(x, z) === 'sign' && wordAt(tile(x, z)), row = (j: number, f: (k: Kind) => number) => [0, 1, 2].map((i) => f(kind(x + i, z + j))); if (!s) return;
      const need = Math.max(...row(1, (k) => (k === 'wall' || k === 'block' || k === 'pillar' ? 0.38 : k === 'counter' ? 0.24 : 0))), room = Math.min(...row(-1, (k) => (k === 'pillar' || k === 'water' || k === 'tree' || k === 'sign' ? 0.1 : k === 'wall' || k === 'block' || k === 'counter' ? 0.2 : 0.4))); words.push([x, z - Math.min(need, room), s]);
    });
    /** Would something of this width, seen from the hero's side, hide the letters of a word? It hides the ground between the lines from the camera through its top and through its lower edge, and those lean between 0.8 and 1.25 squares for each square of height as the hero walks about. */
    const veils = (x: number, wide: number, low: [z: number, y: number], top: [z: number, y: number]) => words.some(([a, b]) => x + wide > a + 0.35 && x < a + 2.65 && top[0] - top[1] * 1.25 < b + 0.78 && low[0] - low[1] * 0.8 > b + 0.22);
    if (words.length) this.boards(w, words);

    // ---- counters and what lies on them; tables, pillars, fences, bridges
    const isCounter = (x: number, z: number) => kind(x, z) === 'counter';
    eachCell((x, z) => {
      const k = kind(x, z);
      if (k === 'counter') { const c = (n: number) => r(x, z, 20 + n); w.joined('wood', x, z, 0, 0.4, 0.7, isCounter, 0xb07a52); w.joined('wood', x, z, 0.4, 0.055, 0.84, isCounter, 0xe8b888); w.joined('paint', x, z, 0, 0.06, 0.74, isCounter, st.trim); const q = nearest(x, z, 5); if (!ruin) this.wares(w, q?.type ?? 0, x, z, c); if (q && !ruin && c(9) < 0.3) { w.drum('paint', x + 0.3, 0.455, z + 0.36, 0.05, 0.015, 0xe0a63a, 8); w.drum('paint', x + 0.3, 0.47, z + 0.36, 0.022, 0.1, 0xf6ead0, 6); flames.push([x + 0.3, 0.57, z + 0.38, 0.08]); } }
      else if (k === 'pillar') { const q = nearest(x, z, 40), Z = z + (words.some(([a, b]) => Math.ceil(b) === z - 1 && x >= a && x < a + 3) ? 0.3 : 0); // a little nearer the camera, clear of the word behind it
        if (q && [6, 7, 10].includes(q.type)) { w.drum('wood', x + 0.5, 0, Z + 0.5, 0.17, 0.05, 0x7a5238, 8); w.drum('wood', x + 0.5, 0.05, Z + 0.5, 0.06, 0.34, 0x7a5238, 6); w.drum('wood', x + 0.5, 0.39, Z + 0.5, 0.42, 0.05, 0xe0b080, 12); this.wares(w, 10, x, Z, (n) => r(x, z, 20 + n)); } else { w.box('stone', x + 0.16, 0, Z + 0.16, 0.68, 0.12, 0.68, 0xc4bcc4); w.drum('stone', x + 0.5, 0.12, Z + 0.5, 0.25, ruin ? 0.3 + r(x, z, 8) * 0.5 : 0.6, 0xdcd4da, 12, 0.21); if (!ruin) { w.box('stone', x + 0.2, 0.72, Z + 0.2, 0.6, 0.12, 0.6, 0xc4bcc4); } } }
      else if (k === 'fence') { const f = (a: number, b: number) => kind(a, b) === 'fence' || !inside(g, a, b), c = st.wall === 'white' || st.wall === 'stone' ? 0xf4efe4 : 0xb98a5e; if (ruin && r(x, z, 9) < 0.5) return; w.box('wood', x + 0.44, 0, z + 0.44, 0.12, 0.56, 0.12, c); w.box('wood', x + 0.42, 0.56, z + 0.42, 0.16, 0.04, 0.16, c); const a = [f(x, z - 1), f(x + 1, z), f(x, z + 1), f(x - 1, z)]; for (const y of [0.18, 0.38]) { if (a[1]) w.box('wood', x + 0.5, y, z + 0.475, 0.5, 0.075, 0.05, c); if (a[3]) w.box('wood', x, y, z + 0.475, 0.5, 0.075, 0.05, c); if (a[0]) w.box('wood', x + 0.475, y, z, 0.05, 0.075, 0.5, c); if (a[2]) w.box('wood', x + 0.475, y, z + 0.5, 0.05, 0.075, 0.5, c); } }
      else if (k === 'bridgeH' || k === 'bridgeV') {
        const up = k === 'bridgeV', rail = (o: number) => { if (up) { w.box('wood', x + o, 0.34, z, 0.07, 0.06, 1, 0xb98a5e); w.box('wood', x + o, 0.15, z, 0.05, 0.05, 1, 0xa67a50); w.box('wood', x + o - 0.02, -0.4, z + 0.42, 0.12, 0.86, 0.12, 0x9a6a48); } else { w.box('wood', x, 0.34, z + o, 1, 0.06, 0.07, 0xb98a5e); w.box('wood', x, 0.15, z + o, 1, 0.05, 0.05, 0xa67a50); w.box('wood', x + 0.42, -0.4, z + o - 0.02, 0.12, 0.86, 0.12, 0x9a6a48); } };
        for (let i = 0; i < 5; i++) { const c = [0xc89a6c, 0xb8895c, 0xd2a678][Math.floor(r(x, z, 30 + i) * 3)]; if (ruin && r(x, z, 40 + i) < 0.2) continue; if (up) w.box('wood', x, -0.05, z + i * 0.2, 1, 0.055, 0.185, c); else w.box('wood', x + i * 0.2, -0.05, z, 0.185, 0.055, 1, c); }
        const same = (a: number, b: number) => kind(a, b) === k; if (up) { if (!same(x - 1, z)) rail(0.02); if (!same(x + 1, z)) rail(0.9); } else { if (!same(x, z - 1)) rail(0.02); if (!same(x, z + 1)) rail(0.9); }
      }
    });

    // ---- shop signs on poles beside the ways in, and awnings over stalls that stand in the open
    const posted = new Set<number>(), types = Object.keys(SIGNS).map(Number), board = (x: number, y: number, z: number, type: number) => { const i = types.indexOf(type); if (i < 0) return; const s = 0.5; w.box('paint', x - 0.03, 0, z - 0.03, 0.06, y + s + 0.08, 0.06, st.trim); w.box('paint', x - s / 2 - 0.03, y - 0.03, z + 0.03, s + 0.06, s + 0.06, 0.04, st.trim); w.face('board', [[x - s / 2, y, z + 0.075], [x + s / 2, y, z + 0.075], [x + s / 2, y + s, z + 0.075], [x - s / 2, y + s, z + 0.075]], [0, 0, 1], [[i / 16, 0], [(i + 1) / 16, 0], [(i + 1) / 16, 1], [i / 16, 1]]); };
    const doors: [number, number, number][] = []; eachCell((x, z) => { if (isWall(x, z)) for (const [i, j] of WAYS) if (paved(x + i, z + j)) { const out = WAYS.some(([a, b]) => (a || b) && a * i + b * j === 0 && !paved(x + i + a, z + j + b) && !isWall(x + i + a, z + j + b) && kind(x + i + a, z + j + b) !== 'counter'); if (out) { doors.push([x, z, regionOf.get(key(x + i, z + j)) ?? -1]); break; } } });
    // where a sign on a pole can go: how high it must hang to show over a roof in front of it, and how poor the place is. One that would hide a word moves along the wall, or gives way to another
    const posts = doors.flatMap(([x, z0, home]) => [[0, 0], [1, 0], [-1, 0], [0, 1], [1, 1], [-1, 1]].filter(([i, j]) => isWall(x + i, z0 + j)).map(([i, j]) => { const X = x + i, z = z0 + j, y = [1, 2, 3].every((n) => roofed(X, z + n) || roofed(X + 1, z + n) || roofed(X - 1, z + n)) ? 1.75 : 1.02; return { X, z, home, y, poor: (Math.abs(i) + j) * 0.9 - z * 0.2 + (veils(X + 0.2, 0.6, [z + 0.5, y], [z + 0.5, y + 0.58]) ? 4 : 0) }; }));
    if (!ruin) for (const q of plan.shops) {
      const home = regionOf.get(key(q.kx, q.ky)) ?? -1;
      if (home >= 0) { const cost = (p: (typeof posts)[number]) => Math.hypot(p.X - q.kx, p.z - q.ky) + p.poor, near = posts.filter((p) => p.home === home && !posted.has(key(p.X, p.z))).sort((a, b) => cost(a) - cost(b))[0]; if (near) { posted.add(key(near.X, near.z)); board(near.X + 0.5, near.y, near.z + 0.5, q.type); } }
      else if (!paved(q.kx, q.ky) || floorAt(q.kx, q.ky) >= 0) { // a stall: poles, and striped cloth set back so that the keeper shows
        let x0 = q.kx, x1 = q.kx; while (isCounter(x0 - 1, q.ky) || (x0 > q.kx - 2 && [-1, 1].some((j) => isCounter(x0 - 1, q.ky + j)))) x0--; while (isCounter(x1 + 1, q.ky) || (x1 < q.kx + 2 && [-1, 1].some((j) => isCounter(x1 + 1, q.ky + j)))) x1++; if (x1 === x0) { x0 -= 0.6; x1 += 0.6; }
        const X = x0 + 0.08, X2 = x1 + 0.92, zb = q.ky - 0.92, zf = q.ky + 0.16, yb = 1.5, yf = 1.24, hung = veils(X, X2 - X, [zf, yf - 0.15], [zb, yb]), bare = hung || (isCounter(q.kx, q.ky - 1) && !isCounter(q.kx, q.ky + 1)), n = Math.round((X2 - X) / 0.25), l = Math.hypot(zf - zb, yb - yf); if (!bare) for (const [a, b, h] of [[X + 0.02, zb + 0.05, yb], [X2 - 0.07, zb + 0.05, yb], [X + 0.02, zf - 0.1, yf], [X2 - 0.07, zf - 0.1, yf]]) w.box('wood', a, 0, b, 0.055, h - 0.02, 0.055, 0xb98a5e);
        if (!bare) for (let a = Math.floor(x0); a <= x1; a++) dry.cover(a, q.ky - 1, 1, 1.2);
        if (!bare) for (let i = 0; i < n; i++) { const a = X + ((X2 - X) * i) / n, b = X + ((X2 - X) * (i + 1)) / n, c = i % 2 ? st.cloth[1] : st.cloth[0]; w.face('cloth', [[a, yb, zb], [b, yb, zb], [b, yf, zf], [a, yf, zf]], [0, (zf - zb) / l, (yb - yf) / l], [[a, 0], [b, 0], [b, l], [a, l]], c); w.face('cloth', [[a, yf, zf + 0.004], [b, yf, zf + 0.004], [b, yf - 0.1, zf + 0.004], [(a + b) / 2, yf - 0.15, zf + 0.004], [a, yf - 0.1, zf + 0.004]], [0, 0, 1], [[a, 0], [b, 0], [b, 0.1], [(a + b) / 2, 0.15], [a, 0.1]], c); }
        if (hung) for (let i = 0; i < n; i++) { const a = X + ((X2 - X) * i) / n, b = X + ((X2 - X) * (i + 1)) / n, c = i % 2 ? st.cloth[1] : st.cloth[0], z = q.ky + 1.93; if (isCounter(Math.floor((a + b) / 2), q.ky + 1)) w.face('cloth', [[a, 0.44, z], [b, 0.44, z], [b, 0.2, z], [(a + b) / 2, 0.13, z], [a, 0.2, z]], [0, 0, 1], [[a, 0], [b, 0], [b, 0.24], [(a + b) / 2, 0.31], [a, 0.24]], c); } // an awning would hang before the word on the floor, so the cloth is on the front of the counter
        board(bare ? X2 - 0.1 : X2 - 0.25, bare ? 1.02 : 1.5, bare ? q.ky + 0.95 : q.ky - 0.8, q.type); lights.push({ x: q.kx + 0.5, z: q.ky + 0.9, r: 5, c: WARM }); if (!bare) w.box('glass', X + 0.1, 0.98, zf - 0.1, 0.1, 0.14, 0.1, 0xffffff); this.lamps.push({ x: q.kx + 0.5, z: q.ky + 1.2 });
      }
      lights.push({ x: q.kx + 0.5, z: q.ky + 0.7, r: 4.4, c: [0.95, 0.6, 0.3] });
    }
    // ---- lamps along the roads
    if (!ruin) { const poles: [number, number][] = []; eachCell((x, z) => { if (kind(x, z) !== 'land') return; const road = WAYS.find(([i, j]) => kind(x + i, z + j) === 'road'); if (!road || !far(x, z, poles, 6.5) || WAYS.some(([i, j]) => paved(x + i, z + j))) return; poles.push([x, z]); const X = x + 0.5 + road[0] * 0.4, Z = z + 0.5 + road[1] * 0.4 - (road[1] > 0 ? 0.1 : 0); w.drum('paint', X, 0, Z, 0.09, 0.06, 0x2c2a30, 8); w.drum('paint', X, 0.06, Z, 0.03, 1.12, 0x3a383f, 6); w.box('glass', X - 0.07, 1.18, Z - 0.07, 0.14, 0.18, 0.14, 0xffffff); w.box('paint', X - 0.09, 1.16, Z - 0.09, 0.18, 0.025, 0.18, 0x2c2a30); w.drum('paint', X, 1.36, Z, 0.13, 0.09, 0x2c2a30, 6, 0.02); lights.push({ x: X, z: Z + 0.1, r: 5.4, c: WARM }); this.lamps.push({ x: X, z: Z }); }); }

    // ---- roofs that lift, and houses that stay shut

    // every way in, as runs of squares along one side of a building: [first square, how many, which way is out, whose]
    const ways: { x: number; z: number; n: number; i: number; j: number; home: number }[] = [];
    roofs.forEach((q, home) => { for (const [i, j] of WAYS) { const open = (x: number, z: number) => q.floor.has(key(x, z)) && kind(x, z) !== 'counter' && !q.set.has(key(x + i, z + j)) && ['land', 'road', 'sign', 'person', 'floor', 'bridgeH', 'bridgeV'].includes(kind(x + i, z + j)), a = Math.abs(j), b = Math.abs(i); for (const k of q.floor) { const x = k % 1000, z = Math.floor(k / 1000); if (!open(x, z) || open(x - a, z - b)) continue; let n = 1; while (open(x + a * n, z + b * n)) n++; ways.push({ x, z, n, i, j, home }); } } });
    for (const d of ways.filter((d) => d.n === 1 && ways.some((e) => e.home === d.home && e.n > 1 && Math.hypot(e.x - d.x, e.z - d.z) < 3.5))) ways.splice(ways.indexOf(d), 1); // a stepped corner is one way in
    for (const d of ways) lights.push({ x: d.x + 0.5 + d.i * 0.9 + (d.j ? (d.n - 1) / 2 : 0), z: d.z + 0.5 + d.j * 0.9 + (d.i ? (d.n - 1) / 2 : 0), r: 3.4, c: WARM });
    roofs.forEach((q, i) => {
      const h = new Works<Stuff>(), tint = st.roofs[(i + (plan.id % 3)) % st.roofs.length], top = this.roofer(h, q.cells, q.set, H + 0.05, 0.6, tint, st.trim);
      for (const k of q.floor) { const x = k % 1000, z = Math.floor(k / 1000); if (kind(x, z) === 'counter') continue; for (const [a, b] of WAYS) { if (q.set.has(key(x + a, z + b)) || isWall(x + a, z + b)) continue; if (a) h.box('wood', x + (a > 0 ? 0.86 : 0), H - 0.1, z, 0.14, 0.15, 1, st.trim); else h.box('wood', x, H - 0.1, z + (b > 0 ? 0.72 : 0.14), 1, 0.15, 0.14, st.trim); } }
      const spots = q.cells.filter(([x, z]) => top(x + 0.5, z + 0.5) > 0.35).sort((a, b) => a[1] - b[1] || r(a[0], a[1], 50) - r(b[0], b[1], 50)); if (spots.length) { const [x, z] = spots[Math.floor(spots.length * 0.3)]; this.chimney(h, x + 0.5, z + 0.35, H + top(x + 0.5, z + 0.5) - 0.3, smoke); }
      const south = q.cells.filter(([x, z]) => q.set.has(key(x, z + 1)) && !q.set.has(key(x, z + 2)) && [-1, 1].every((s) => q.set.has(key(x + s, z + 1)) && !q.set.has(key(x + s, z + 2)) && q.set.has(key(x + s, z)) && q.set.has(key(x + s, z - 1)))); for (const [x, z] of south) if ((x + z + i) % 3 === 0) this.dormer(h, x + 0.5, z + 1.45, H + 0.5, tint);
      const under: [number, number, number][] = q.cells.map(([x, z]) => [x, z, 1]); for (const d of ways) if (d.home === i) { this.porch(h, w, d); const wide = Math.min(d.n, 4), from = (d.n - wide) / 2; for (let k = 0; k < d.n; k++) under.push([d.x + d.i + (d.j ? k : 0), d.z + d.j + (d.i ? k : 0), Math.max(0, Math.min(k + 1, from + wide) - Math.max(k, from))]); }
      this.house(h, q.floor, false, dry.roof(under));
    });
    { const seen = new Set<number>(), h = new Works<Stuff>(); eachCell((x, z) => {
      if (kind(x, z) !== 'block' || seen.has(key(x, z))) return; let x1 = x, z1 = z; while (kind(x1 + 1, z) === 'block') x1++; while (kind(x, z1 + 1) === 'block' && kind(x1, z1 + 1) === 'block') z1++; for (let b = z; b <= z1; b++) for (let a = x; a <= x1; a++) seen.add(key(a, b));
      const penned = [...Array(4).keys()].some((n) => kind(x - 1 - n, z) === 'fence') && [...Array(5).keys()].some((n) => kind(x1 + 1 + n, z) === 'fence'), wide = x1 - x + 1, deep = z1 - z + 1, along = wide >= deep, long = Math.max(wide, deep), parts = penned ? 1 : Math.max(1, Math.round(long / 3.2)); let from = 0;
      for (let i = 0; i < parts; i++) { const to = Math.round((long * (i + 1)) / parts), a = along ? x + from : x, b = along ? z : z + from, wd = along ? to - from : wide, dp = along ? deep : to - from; from = to; this.cottage(h, a, b, wd, dp, penned, plan.id * 97 + a * 13 + b, smoke, window, flowers, ruin); }
    }); if (h.piles.size) this.house(h, new Set(), true, []); }

    // ---- put it together
    for (const m of w.piles.keys()) { const mesh = new T.Mesh(w.geometry(m), this.cover(m, undefined, m === 'cloth' ? 0.85 : 0)); mesh.receiveShadow = true; mesh.castShadow = m !== 'glass' && m !== 'board' && m !== 'word'; mesh.frustumCulled = false; this.group.add(mesh); }
    eachCell((x, z) => { const t = tile(x, z); if (t === 91 && !ruin) this.bones.push({ x, z }); });
    this.fires(flames); if (smoke.length) this.smoke(smoke); this.flutter();
    if (this.water) {
      const f = this.water, k = 6, w2 = (g.w + PAD * 2) * k, h2 = (g.h + PAD * 2) * k, d = new Uint8Array(w2 * h2); for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) d[y * w2 + x] = clamp(0.5 - this.wet((x + 0.5) / k - PAD, (y + 0.5) / k - PAD, f) / 6) * 255; const map = new T.DataTexture(d, w2, h2, T.RedFormat); map.magFilter = map.minFilter = T.LinearFilter; map.unpackAlignment = 1; map.needsUpdate = true;
      this.seaU = { shoreMap: { value: map }, land: { value: new T.Vector2(g.w + PAD * 2, g.h + PAD * 2) }, time: { value: 0 }, night: { value: 0 }, rain: { value: 0 }, amb: { value: new T.Vector3() }, glow: { value: new T.Vector3() }, sunward: { value: new T.Vector3() } };
      const m = new T.ShaderMaterial({ uniforms: this.seaU, vertexShader: sea.vertexShader, fragmentShader: (st.sea ?? []).reduce((q, c, i) => q.replace(['vec3(.012, .06, .16)', 'vec3(.02, .13, .29)', 'vec3(.1, .42, .47)', 'vec3(.75, .88, .88)'][i], `vec3(${c.map((v) => v.toFixed(3)).join()})`), sea.fragmentShader).replace('p / land', `(p + ${PAD}.) / land`), transparent: true }); this.mats.push(m); const pond = new T.Mesh(new T.PlaneGeometry(g.w + PAD * 2, g.h + PAD * 2).rotateX(-Math.PI / 2).translate(g.w / 2, BLUE, g.h / 2), m); pond.renderOrder = 2; this.group.add(pond);
    }
    const pine = (x: number, z: number) => st.trees === 'pine' ? r(x, z, 60) < 0.85 : st.trees === 'mixed' && r(x, z, 60) < 0.4, which = (x: number, z: number) => (pine(x, z) ? 12 + Math.floor(r(x, z, 61) * 6) : Math.floor(r(x, z, 61) * 12));
    const rocks: [number, number][] = []; const wood = trees((add) => {
      eachCell((x, z) => { if (kind(x, z) !== 'tree') return; if (r(x, z, 62) < (st.rocks ?? 0)) { rocks.push([x, z]); return; } const under = [[0, 1], [1, 1], [-1, 1]].some(([a, b]) => paved(x + a, z - b)), young = words.some(([a, b]) => x > a - 2 && x < a + 4 && z > b && z < b + 4); add(x + 0.5 + (r(x, z, 63) - 0.5) * 0.2, z + 0.82, -0.03, ((under ? 1.15 : 1.32) + r(x, z, 64) * 0.42) * (young ? 0.72 : 1), which(x, z)); }); // a tree in front of a word is a young one, so that it can be read over its top
      for (let z = -16; z < g.h + 11; z++) for (let x = -13; x < g.w + 13; x++) { const off = Math.max(-x, x - g.w + 1, -z, z - g.h + 1); if (off < 2 || r(x, z, 65) > (off < 3 ? 0.35 : 0.74)) continue; const a = clamp(x, 0, g.w - 1), b = clamp(z, 0, g.h - 1); if ([-1, 0, 1].some((n) => { const k = off === -x || off === x - g.w + 1 ? kind(a, clamp(b + n, 0, g.h - 1)) : kind(clamp(a + n, 0, g.w - 1), b); return k === 'road' || k === 'water' || this.path(a + 0.5, b + 0.5) > 0; }) && off < PAD) continue; add(x + r(x, z, 66), z + r(x, z, 67), -0.03, 1.35 + r(x, z, 68) * 0.55, which(x, z)); }
    }, st.leaf); this.group.add(wood);
    if (rocks.length) { const b = new Works<Stuff>(); for (const [x, z] of rocks) for (let i = 0; i < 3; i++) { const s = [0.36, 0.22, 0.17][i] * (0.85 + r(x, z, 70 + i) * 0.4), X = x + [0.5, 0.2, 0.8][i], Z = z + [0.5, 0.74, 0.72][i]; b.drum('stone', X, -0.02, Z, s, s * 0.75, 0xaaa69c, 7, s * 0.82); b.drum('stone', X, s * 0.75 - 0.02, Z, s * 0.82, s * 0.45, 0xb6b2a6, 7, s * 0.4); if (r(x, z, 74 + i) < 0.7) b.drum('paint', X - 0.02, s * 1.2 - 0.02, Z - 0.02, s * 0.38, 0.03, 0x6f8a44, 7, s * 0.3); } for (const m of b.piles.keys()) { const mesh = new T.Mesh(b.geometry(m), this.cover(m)); mesh.castShadow = mesh.receiveShadow = true; this.group.add(mesh); } }
    this.bake((x, z) => isWall(x, z) || kind(x, z) === 'block', arms, lights);
    // ---- where the creatures live
    { const seen = new Set<number>(); eachCell((x0, z0) => { // land wholly shut in by fences and walls is a pen, with beasts in it
      if (ruin || kind(x0, z0) !== 'land' || seen.has(key(x0, z0))) return; const pen: [number, number][] = [[x0, z0]]; seen.add(key(x0, z0)); let open = false, rails = 0;
      for (const [x, z] of pen) for (const [a, b] of WAYS) { const X = x + a, Z = z + b, k = kind(X, Z); if (!inside(g, X, Z)) { open = true; continue; } if (k === 'fence') { rails++; continue; } if (k === 'wall' || k === 'block' || k === 'counter' || k === 'water' || seen.has(key(X, Z))) continue; seen.add(key(X, Z)); pen.push([X, Z]); }
      if (open || rails < 4 || pen.length > 60) return; const free = pen.filter(([x, z]) => kind(x, z) === 'land').sort((a, b) => r(a[0], a[1], 82) - r(b[0], b[1], 82)), taken: [number, number][] = [];
      for (const [x, z] of free) if (taken.length < Math.min(4, 1 + free.length / 4) && taken.every(([a, b]) => Math.abs(a - x) + Math.abs(b - z) > 1)) { taken.push([x, z]); this.herd.push({ x, z, k: Math.floor(r(x, z, 83) * 3), r: r(x, z, 84) }); }
    }); }
    const lawn = (x: number, z: number, q: number) => { for (let b = -q; b <= q; b++) for (let a = -q; a <= q; a++) if (!inside(g, x + a, z + b) || kind(x + a, z + b) !== 'land') return false; return true; }, home: [number, number][] = [], ponds: [number, number][] = []; eachCell((x, z) => { if (lawn(x, z, 1)) home.push([x, z]); if (kind(x, z) === 'water' && this.water && this.wet(x + 0.5, z + 0.5, this.water) > 0.8) ponds.push([x, z]); }); const mix = (a: [number, number][], k: number) => a.sort((p, q) => r(p[0], p[1], k) - r(q[0], q[1], k));
    mix(home, 80).slice(0, (st.hens ?? 0) + (st.cats ?? 0)).forEach(([x, z], i) => this.pens.push({ x: x + 0.5, z: z + 0.4, r: 0.9, k: i < (st.hens ?? 0) ? 0 : 3, wet: false })); mix(ponds, 81).slice(0, st.ducks ?? 0).forEach(([x, z]) => this.pens.push({ x: x + 0.5, z: z + 0.5, r: 0.55, k: 2, wet: true }));
  }

  // ---- parts of buildings ------------------------------------------------------------------------------
  /** Goods on one square of counter, by the kind of shop. */
  private wares(w: Works<Stuff>, type: number, x: number, z: number, c: (n: number) => number) {
    const y = 0.455, any = (n: number, a: number[]) => a[Math.floor(c(n) * a.length)], X = x + 0.5 + (c(1) - 0.5) * 0.24, Z = z + 0.5 + (c(2) - 0.5) * 0.1; if (c(3) < 0.18) return;
    if (type === 6) { if (c(4) < 0.4) { w.box('paint', X - 0.17, y, Z - 0.09, 0.34, 0.09, 0.18, 0xc8883c); w.box('paint', X - 0.13, y + 0.09, Z - 0.07, 0.26, 0.04, 0.14, 0xe0a85a); } else if (c(4) < 0.7) { w.drum('paint', X, y, Z, 0.17, 0.05, 0x9a6a3c, 10, 0.2); for (let i = 0; i < 5; i++) w.drum('paint', X + Math.cos(i * 1.26) * 0.09, y + 0.05, Z + Math.sin(i * 1.26) * 0.07, 0.05, 0.07, any(5 + (i % 2), [0xc8382e, 0x8fb04a, 0xe8a03a]), 6, 0.03); } else { w.drum('paint', X, y, Z, 0.14, 0.1, 0xf0cc62, 10); w.box('paint', X, y + 0.1, Z + 0.02, 0.1, 0.002, 0.1, 0xd8a83a); } }
    else if (type === 2) { w.box('paint', X - 0.3, y, Z - 0.03, 0.46, 0.02, 0.06, 0xd4dae2); w.box('paint', X + 0.15, y, Z - 0.09, 0.04, 0.035, 0.18, 0xe0a63a); w.box('paint', X + 0.19, y, Z - 0.02, 0.13, 0.03, 0.04, 0x6a3f22); }
    else if (type === 3) { w.drum('paint', X, y, Z, 0.13, 0.1, 0xb9c2cc, 10, 0.12); w.drum('paint', X, y + 0.1, Z, 0.12, 0.08, 0xc9d0d8, 10, 0.04); w.box('paint', X - 0.015, y + 0.12, Z - 0.13, 0.03, 0.11, 0.26, any(4, [0xc8382e, 0x3a5f98, 0xe0a63a])); }
    else if (type === 5) { for (let i = 0; i < 4; i++) w.drum('paint', X - 0.2 + i * 0.12, y, Z + (i % 2) * 0.08 - 0.04, 0.05, 0.03 + c(5 + (i % 3)) * 0.12, 0xf2c14a, 8); w.box('paint', X - 0.1, y, Z - 0.2, 0.24, 0.03, 0.14, 0xeadbb0); }
    else if (type === 11) { if (c(4) < 0.5) { for (let i = 0; i < 4; i++) w.box('paint', X - 0.22 + i * 0.11, y + i * 0.002, Z - 0.07 + (i % 2) * 0.03, 0.1, 0.006, 0.15, i % 2 ? 0xc8382e : 0xf6efe0); } else { for (const a of [-0.08, 0.06]) w.box('paint', X + a, y, Z + a * 0.6, 0.08, 0.08, 0.08, 0xf6efe0); } for (let i = 0; i < 3; i++) w.drum('paint', X + 0.24, y, Z - 0.1 + i * 0.1, 0.04, 0.03 + c(5 + i) * 0.07, [0xc8382e, 0x2f5a94, 0x3f7a44][i], 8); }
    else if (type === 10) { for (let i = 0; i < 2; i++) if (c(5 + i) < 0.75) { const a = X - 0.13 + i * 0.26; w.drum('paint', a, y, Z, 0.055, 0.12, 0x9a6236, 8); w.drum('paint', a, y + 0.12, Z, 0.06, 0.025, 0xf6efe0, 8); w.box('paint', a + 0.05, y + 0.03, Z - 0.012, 0.045, 0.07, 0.024, 0x9a6236); } }
    else if (type === 9) { w.drum('paint', X, y, Z, 0.09, 0.04, 0xb67f22, 8, 0.06); w.drum('glass', X, y + 0.04, Z, 0.05, 0.05, 0xb0d8ff, 10, 0.1); w.drum('glass', X, y + 0.09, Z, 0.1, 0.05, 0xb0d8ff, 10, 0.06); }
    else if (type === 1 || type === 18 || type === 8) { for (let i = 0; i < 3; i++) if (c(5 + i) < 0.8) { const a = X - 0.18 + i * 0.17, h = 0.08 + c(6 + i) * 0.06; w.drum('paint', a, y, Z + (i % 2) * 0.07, 0.05, h, type === 18 ? [0xf0ece0, 0xd86a5a, 0x7fb08a][i] : type === 8 ? [0xe8eef0, 0x6fa8c8, 0xd8b0a0][i] : [0x9a6ac0, 0x5fb0c8, 0x7fc060][i], 7, 0.035); w.drum('paint', a, y + h, Z + (i % 2) * 0.07, 0.018, 0.035, 0xe9d9b2, 5); } }
    else if (type === 7) { w.box('paint', X - 0.17, y, Z - 0.11, 0.34, 0.03, 0.22, 0x7c2430); w.box('paint', X - 0.15, y + 0.03, Z - 0.1, 0.3, 0.008, 0.2, 0xf0e6cc); }
    else if (type === 4) { if (c(4) < 0.5) { for (let i = 0; i < 3; i++) w.drum('paint', X, y + i * 0.03, Z, 0.13, 0.03, i % 2 ? 0xb98a5e : 0xd2a678, 10); } else { w.box('paint', X - 0.13, y, Z - 0.09, 0.26, 0.07, 0.18, 0x7a4526); w.box('paint', X - 0.13, y + 0.07, Z - 0.09, 0.05, 0.05, 0.18, 0x5a3018); } }
  }
  /** A barrel, crate or sack by a wall. */
  private clutter(w: Works<Stuff>, x: number, z: number, k: number) {
    if (k < 0.45) { w.drum('wood', x, 0, z, 0.13, 0.16, 0xa8744a, 9, 0.16); w.drum('wood', x, 0.16, z, 0.16, 0.16, 0xa8744a, 9, 0.13); for (const y of [0.07, 0.24]) w.drum('paint', x, y, z, 0.158, 0.025, 0x4a4650, 9); } else if (k < 0.75) { w.box('wood', x - 0.17, 0, z - 0.13, 0.32, 0.28, 0.26, 0xc89a6c); w.box('wood', x - 0.19, 0.27, z - 0.14, 0.36, 0.035, 0.28, 0xa8744a); } else { w.drum('paint', x - 0.1, 0, z, 0.12, 0.16, 0xc8b48a, 8, 0.1); w.drum('paint', x - 0.1, 0.16, z, 0.05, 0.06, 0xb8a27a, 6, 0.09); w.drum('paint', x + 0.13, 0, z + 0.02, 0.1, 0.13, 0xbca87e, 8, 0.08); }
  }
  private chimney(h: Works<Stuff>, x: number, z: number, y: number, smoke: V[]) { h.box('stone', x - 0.13, y, z - 0.12, 0.26, 0.62, 0.24, 0xb09a90); h.box('stone', x - 0.17, y + 0.62, z - 0.16, 0.34, 0.07, 0.32, 0xd0beb4); h.drum('paint', x, y + 0.69, z, 0.07, 0.09, 0xa85a3c, 7, 0.055); smoke.push([x, y + 0.8, z]); }
  private dormer(h: Works<Stuff>, x: number, z: number, y: number, tint: number) {
    const a = 0.24, d = 0.5; h.box('paint', x - a, y - 0.2, z - d, a * 2, 0.34, d, 0xeadfc8); h.face('paint', [[x - a, y + 0.14, z], [x + a, y + 0.14, z], [x, y + 0.36, z]], [0, 0, 1], [[0, 0], [1, 0], [0.5, 1]], 0xeadfc8); h.box('paint', x - 0.12, y - 0.1, z, 0.24, 0.22, 0.02, 0x5b4030); h.face('glass', [[x - 0.09, y - 0.07, z + 0.024], [x + 0.09, y - 0.07, z + 0.024], [x + 0.09, y + 0.09, z + 0.024], [x - 0.09, y + 0.09, z + 0.024]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    for (const s of [-1, 1]) h.face('roof', [[x + s * (a + 0.06), y + 0.09, z + 0.07], [x, y + 0.4, z + 0.07], [x, y + 0.4, z - d - 0.2], [x + s * (a + 0.06), y + 0.09, z - d - 0.2]], [s * 0.72, 0.69, 0], [[z, 0], [z, 0.4], [z + 0.7, 0.4], [z + 0.7, 0]], tint);
  }
  /** A striped porch over a way in, standing out from the eaves, with a pale doorstep in front of it. */
  private porch(h: Works<Stuff>, w: Works<Stuff>, d: { x: number; z: number; n: number; i: number; j: number }) {
    const st = this.plan.style, { i, j } = d, along = j ? 1 : 0, half = Math.min(d.n, 4) / 2 + 0.16, mx = d.x + 0.5 + (along ? (d.n - 1) / 2 : 0), mz = d.z + 0.5 + (along ? 0 : (d.n - 1) / 2), P = (u: number, o: number, y: number): V => [mx + (along ? u : 0) + i * o, y, mz + (along ? 0 : u) + j * o];
    const box = (put: Works<Stuff>, m: Stuff, u0: number, u1: number, o0: number, o1: number, y: number, tall: number, c: number) => { const a = P(u0, o0, 0), b = P(u1, o1, 0); put.box(m, Math.min(a[0], b[0]), y, Math.min(a[2], b[2]), Math.abs(a[0] - b[0]), tall, Math.abs(a[2] - b[2]), c); };
    const eave = H + 0.1, ridge = eave + 0.34 + half * 0.36, back = -0.75, front = 1.28, n = 6, l = Math.hypot(half, ridge - eave);
    for (const s of [-1, 1]) { for (let k = 0; k < n; k++) { const o0 = back + ((front - back) * k) / n, o1 = back + ((front - back) * (k + 1)) / n, nx = (s * (ridge - eave)) / l; h.face('cloth', [P(s * half, o0, eave), P(s * half, o1, eave), P(0, o1, ridge), P(0, o0, ridge)], [along ? nx : 0, half / l, along ? 0 : nx], [[o0, 0], [o1, 0], [o1, l], [o0, l]], st.cloth[k & 1]); } box(h, 'paint', s * half - 0.035, s * half + 0.035, front - 0.1, front - 0.03, 0, eave, st.trim); box(h, 'paint', s * half - 0.03, s * half + 0.03, back, front, eave - 0.05, 0.07, st.trim); }
    h.face('paint', [P(-half, front, eave), P(half, front, eave), P(0, front, ridge)], [i, 0, j], [[0, 0], [1, 0], [0.5, 1]], 0xf6ead0); h.face('paint', [P(-0.15, front + 0.01, eave + 0.16), P(0, front + 0.01, eave + 0.02), P(0.15, front + 0.01, eave + 0.16), P(0, front + 0.01, eave + 0.3)], [i, 0, j], [[0, 0], [1, 0], [1, 1], [0, 1]], 0xe0a63a);
    box(h, 'paint', -half, half, front - 0.06, front, eave - 0.05, 0.07, 0xe0a63a); box(w, 'stone', -d.n / 2, d.n / 2, 0.5, 1.32, 0, 0.03, 0xf4e2b8);
  }
  /** A roof over any shape made of squares, sloping up from every edge. Returns how high it stands above the eaves at a spot. */
  private roofer(h: Works<Stuff>, cells: [number, number][], set: Set<number>, y: number, slope: number, tint: number, trim: number): (x: number, z: number) => number {
    const K = 4000, at = (i: number, j: number) => (j + 4) * K + i, has = (i: number, j: number) => set.has((j >> 1) * 1000 + (i >> 1)), d = new Map<number, number>(); let edge: [number, number][] = [];
    for (const [x, z] of cells) for (let j = z * 2; j <= z * 2 + 2; j++) for (let i = x * 2; i <= x * 2 + 2; i++) if (!d.has(at(i, j))) { const rim = !(has(i, j) && has(i - 1, j) && has(i, j - 1) && has(i - 1, j - 1)); d.set(at(i, j), rim ? 0 : -1); if (rim) edge.push([i, j]); }
    for (let n = 1; edge.length; n++) { const next: [number, number][] = []; for (const [i, j] of edge) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (d.get(at(i + a, j + b)) === -1) { d.set(at(i + a, j + b), n); next.push([i + a, j + b]); } edge = next; }
    const rise = (n: number) => { const t = n / 2; return slope * (Math.min(t, 2) + Math.max(0, t - 2) * 0.22); }, up = (i: number, j: number) => rise(d.get(at(i, j)) ?? 0), base = new T.Color(tint), c = new T.Color();
    const tri = (p: V[]) => { const [a, b, q] = p, n = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new T.Vector3(q[0] - a[0], q[1] - a[1], q[2] - a[2])).normalize(); if (n.y < 0) n.negate(); const side = Math.abs(n.x) > Math.abs(n.z), flat = n.y > 0.985, k = Math.hypot(1, slope); h.face('roof', p, [n.x, n.y, n.z], p.map(([x, Y, z]) => (flat ? [x, -z] : [side ? z : x, ((Y - y) / slope) * k])), tone); };
    let tone = tint; for (const [x, z] of cells) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => [x * 2 + a, z * 2 + b])) {
      const P = (a: number, b: number): V => [(i + a) / 2, y + up(i + a, j + b), (j + b) / 2], a = P(0, 0), b = P(1, 0), e = P(1, 1), f = P(0, 1); tone = c.copy(base).multiplyScalar(0.96 + hash(i >> 1, j >> 1, 530) * 0.08).getHex(); if (Math.abs(a[1] - e[1]) >= Math.abs(b[1] - f[1])) { tri([a, b, e]); tri([a, e, f]); } else { tri([a, b, f]); tri([b, e, f]); }
      // a board along the eaves, and a rounded cap along the ridge
      for (const [s, t, X, Z, w, l] of [[-1, 0, 0, 0, 0.03, 0.5], [1, 0, 0.47, 0, 0.03, 0.5], [0, -1, 0, 0, 0.5, 0.03], [0, 1, 0, 0.47, 0.5, 0.03]]) if (!has(i + s, j + t)) h.box('paint', i / 2 + X, y - 0.09, j / 2 + Z, w, 0.095, l, trim);
      const A0 = up(i, j), n = (a2: number, b2: number) => d.get(at(i + a2, j + b2)) ?? -9, me = n(0, 0), cap = c.copy(base).multiplyScalar(0.72).getHex(); if (me > 0 && n(1, 0) === me && n(0, -1) < me && n(1, -1) < me && n(0, 1) < me && n(1, 1) < me) h.box('paint', i / 2 - 0.03, y + A0 - 0.03, j / 2 - 0.045, 0.56, 0.07, 0.09, cap); if (me > 0 && n(0, 1) === me && n(-1, 0) < me && n(-1, 1) < me && n(1, 0) < me && n(1, 1) < me) h.box('paint', i / 2 - 0.045, y + A0 - 0.03, j / 2 - 0.03, 0.09, 0.07, 0.56, cap);
    }
    return (x, z) => up(Math.round(x * 2), Math.round(z * 2));
  }
  /** A house nobody can enter, filling a solid block of the original map. */
  private cottage(h: Works<Stuff>, x: number, z: number, wide: number, deep: number, barn: boolean, k: number, smoke: V[], window: (h: Works<Stuff>, x: number, y: number, Z: number, w?: number, t?: number) => void, flowers: (h: Works<Stuff>, x: number, y: number, Z: number, k: number) => void, ruin: number) {
    const st = this.plan.style, a = 0.14, tall = barn ? 0.84 : 0.8 + hash(k, 1, 540) * 0.22, high = ruin ? tall * (0.3 + hash(k, 2, 540) * 0.5) : tall, tint = barn ? st.roofs[0] : st.roofs[Math.floor(hash(k, 3, 540) * st.roofs.length)], cells: [number, number][] = []; for (let j = 0; j < deep; j++) for (let i = 0; i < wide; i++) cells.push([x + i, z + j]);
    h.box('wall', x + a, 0, z + a, wide - a * 2, high, deep - a * 2, st.soot ?? 0xffffff, 'cap', st.soot ?? 0xffffff); h.box('stone', x + a - 0.04, 0, z + a - 0.04, wide - a * 2 + 0.08, 0.1, deep - a * 2 + 0.08, 0xa8a09a); if (ruin) return;
    const top = this.roofer(h, cells, new Set(cells.map(([p, q]) => q * 1000 + p)), high, barn ? 0.6 : 0.62 + hash(k, 4, 540) * 0.14, tint, st.trim), Z = z + deep - a;
    if (barn) { const m = x + wide / 2; h.box('paint', m - 0.36, 0, Z, 0.72, 0.76, 0.03, st.trim); h.box('wood', m - 0.31, 0, Z + 0.02, 0.62, 0.7, 0.03, 0x8a5a38); for (const s of [-1, 1]) h.face('paint', [[m + s * 0.02, 0.06, Z + 0.055], [m + s * 0.08, 0.06, Z + 0.055], [m + s * 0.29, 0.64, Z + 0.055], [m + s * 0.23, 0.64, Z + 0.055]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], 0xe8dcc0); return; }
    const door = Math.floor(hash(k, 5, 540) * wide); for (let i = 0; i < wide; i++) { const X = x + i + 0.5; if (i === door) { h.box('paint', X - 0.2, 0, Z, 0.4, 0.66, 0.035, st.trim); h.box('wood', X - 0.155, 0, Z + 0.02, 0.31, 0.61, 0.03, 0x9a6038); h.box('paint', X + 0.08, 0.3, Z + 0.05, 0.03, 0.03, 0.02, 0xf2c14a); h.box('stone', X - 0.22, 0, Z + 0.03, 0.44, 0.05, 0.16, 0xc0b8b4); h.box('glass', X + 0.25, 0.5, Z + 0.02, 0.07, 0.1, 0.07, 0xffffff); } else { window(h, X, high * 0.42, Z, 0.32, 0.32); if (hash(k, i, 541) < 0.6) flowers(h, X, high * 0.42 - 0.13, Z + 0.02, k + i); } }
    if (hash(k, 6, 540) < 0.75) this.chimney(h, x + 0.5 + Math.floor(hash(k, 7, 540) * wide), z + deep / 2 - 0.2, high + top(x + wide / 2, z + deep / 2) - 0.34, smoke); if (deep > 1 && wide > 2 && hash(k, 8, 540) < 0.7) this.dormer(h, x + wide / 2, z + deep - 0.42, high + 0.5, tint);
  }
  private house(h: Works<Stuff>, cells: Set<number>, solid: boolean, dry: number[]) {
    const mesh = new T.Group(), fade = { value: 0 }; for (const m of h.piles.keys()) { const q = new T.Mesh(h.geometry(m), this.cover(m, fade, 0.85)); q.userData.clear = m === 'glass'; q.castShadow = m !== 'glass'; q.receiveShadow = true; mesh.add(q); } this.group.add(mesh); this.houses.push({ cells, mesh, fade, now: 0, solid, dry });
  }

  /** The word signs: one sheet of lettering for the town, and a low slab for each board. In a ruin every board is burnt in its own way, and some have snapped. */
  private words: T.CanvasTexture | null = null;
  private boards(w: Works<Stuff>, at: [number, number, string][]) {
    const st = this.plan.style, ruin = st.ruined ?? 0, W2 = Math.round(BOARD[0] * INK), H2 = Math.round(BOARD[1] * INK), row = H2 + 8, names = ruin ? at.map((a) => a[2]) : [...new Set(at.map((a) => a[2]))], c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = W2; c.height = names.length * row;
    const draw = () => { g.fillStyle = '#341f14'; g.fillRect(0, 0, c.width, c.height); names.forEach((n, i) => g.putImageData(new ImageData(carve(n, W2, H2, INK, st.cloth[0], ruin, i).col, W2, H2), 0, i * row + 4)); }; draw(); const tex = (this.words = finish(new T.CanvasTexture(c), false)); if (!lettered()) void letters().then(() => { if (this.words !== tex) return; draw(); tex.needsUpdate = true; });
    at.forEach(([x, z, s], n) => {
      const i = ruin ? n : names.indexOf(s), r = (k: number) => hash(x + this.plan.id * 71, z, 600 + k), snapped = ruin && r(0) < 0.5, cut = 0.34 + r(1) * 0.3, slant = snapped ? 0.03 + r(2) * 0.05 : 0;
      for (const [u0, u1] of snapped ? [[0, cut], [cut, 1]] : [[0, 1]]) { // corners in the board's own measure, turned and set down
        const turn = ruin ? (r(3 + u0) - 0.5) * 0.16 : 0, lift = ruin ? r(5 + u0) * 0.05 : 0, mid = (u0 + u1) / 2, X = x + 1.5 + (mid - 0.5) * BOARD[0] + (snapped ? (u0 ? 0.05 : -0.03) : 0), Z = z + 0.5 + (snapped ? (r(7 + u0) - 0.5) * 0.12 : 0), cos = Math.cos(turn), sin = Math.sin(turn), a = u0 ? slant : 0, b = u1 < 1 ? slant : 0;
        const ends: [number, number][] = [[u0 + a, 0], [u1 + b, 0], [u1 - b, 1], [u0 - a, 1]], place = ([u, v]: [number, number], y: number): V => { const p = (u - mid) * BOARD[0], q = (v - 0.5) * BOARD[1]; return [X + p * cos - q * sin, y + (u > mid ? lift : 0), Z + p * sin + q * cos]; }, top = 1 - (i * row + 4) / c.height, tall = H2 / c.height;
        w.face('word', ends.map((e) => place(e, BOARD[2])), [0, 1, 0], ends.map(([u, v]) => [u, top - v * tall])); ends.forEach((e, k) => { const f = ends[(k + 1) % 4], p = place(e, 0), q = place(f, 0), l = Math.hypot(q[0] - p[0], q[2] - p[2]); w.face('wood', [p, q, place(f, BOARD[2]), place(e, BOARD[2])], [-(q[2] - p[2]) / l, 0, (q[0] - p[0]) / l].map((v) => -v) as V, [[0, 0], [l, 0], [l, BOARD[2]], [0, BOARD[2]]], ruin ? 0x4a3a32 : 0x9a6a48); });
      }
    });
  }

  // ---- materials ---------------------------------------------------------------------------------------
  /** A material that catches lamplight, and can fade away, or open a hole where it would hide the hero. */
  private cover(m: Stuff, fade = { value: 0 }, peek = 0): T.Material {
    const st = this.plan.style, ink: Record<Exclude<Stuff, 'house'>, () => T.Texture | null> = { wall: () => skin('wall' + st.wall, () => swatch(48, WALLS[st.wall]())), roof: () => skin('roof' + st.roof, () => swatch(48, ROOFS[st.roof]())), wood: () => skin('wood', () => swatch(48, plank)), stone: () => skin('stone', () => swatch(48, speck(['8c8890', 'a6a2a8', 'c0bcc0', 'd6d2d4'], 7, 5, 420))), cap: () => skin('cap', () => swatch(48, speck(['a8a8a8', 'c4c4c4', 'dcdcdc', 'f0f0f0'], 6, 6, 421))), paint: () => skin('paint', () => swatch(48, speck(['c8c8c8', 'dedede', 'f0f0f0', 'ffffff'], 5, 4, 422))), cloth: () => skin('cloth', () => swatch(48, (x, y) => step(['c4c4c4', 'dadada', 'f0f0f0', 'ffffff'], clamp(0.6 + ((x + y) % 4 === 0 ? -0.2 : 0) + (loop(x, y, 48, 5, 4, 423) - 0.5) * 0.5), x, y))), board: () => skin('board', signboards), word: () => this.words, glass: () => null };
    const mat = new T.MeshLambertMaterial({ map: ink[m as 'wall'](), vertexColors: true, side: T.DoubleSide }), gilt = m === 'word' && !st.ruined; this.mats.push(mat); // the gold of the word signs still gleams a little where no lamp reaches
    mat.onBeforeCompile = (p) => {
      Object.assign(p.uniforms, this.glow, { hero: this.hero, dusk: this.dusk, fade, peek: { value: peek } });
      p.vertexShader = p.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt, vN; uniform float fade;`).replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed.y += fade * fade * .7; vAt = transformed; vN = normal;`);
      p.fragmentShader = p.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt, vN; uniform vec3 hero; uniform float dusk; ${GLOW} ${PEEK}`).replace('#include <map_fragment>', `part(vAt);\n#include <map_fragment>`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 n = normalize(vN); float up = step(.5, n.y), high = smoothstep(.7, 1.3, vAt.y); vec4 lamp = glowAt(vAt.xz + n.xz * .3); totalEmissiveRadiance += diffuseColor.rgb * lamp.rgb * indoors * (1. - high * .8) * (up > .5 ? .8 : 1.05 - .5 * abs(vAt.y - .5));
        ${m === 'glass' ? 'diffuseColor.rgb *= mix(vec3(.2, .3, .4), vec3(.9, .6, .3), dusk); totalEmissiveRadiance += vec3(2.4, 1.25, .42) * dusk;' : gilt ? 'totalEmissiveRadiance += diffuseColor.rgb * smoothstep(.45, .75, diffuseColor.r - diffuseColor.b) * .3 * dusk;' : ''} }`);
    }; mat.customProgramCacheKey = () => `town${m === 'glass'}${gilt}`; return mat;
  }
  private fires(flames: [number, number, number, number][]) {
    if (!flames.length) return; const F = { p: [] as number[], u: [] as number[], s: [] as number[], i: [] as number[] }; flames.forEach(([x, y, z, s], i) => { for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { F.p.push(x + (u - 0.5) * s, y + v * s * 1.5, z - v * s * 0.4); F.u.push(u, v); F.s.push(hash(i, 9, 350)); } F.i.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
    this.quads(F.p, F.u, F.i, [['seed', F.s, 1]], new T.ShaderMaterial({ uniforms: { beat: this.glow.beat }, vertexShader: FLAME_V, fragmentShader: FLAME_F }), 0);
  }
  private quads(p: number[], u: number[], i: number[], more: [string, number[], number][], mat: T.ShaderMaterial, order: number) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); for (const [n, a, k] of more) g.setAttribute(n, new T.Float32BufferAttribute(a, k)); g.setIndex(i); const m = new T.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = order; this.mats.push(mat); this.group.add(m); }
  private swarm(at: [number, number, number, number][], each: number) { const p: number[] = [], u: number[] = [], s: number[] = [], i: number[] = []; at.forEach(([x, y, z, k]) => { for (let n = 0; n < each; n++) { const b = p.length / 3; for (const [a, c] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { p.push(x, y, z); u.push(a, c); s.push(n / each, hash(k, n, 560), hash(k, n, 561)); } i.push(b, b + 1, b + 2, b, b + 2, b + 3); } }); return { p, u, s, i }; }
  /** Smoke from every chimney. */
  private smoke(at: V[]) {
    const q = this.swarm(at.map(([x, y, z], i) => [x, y, z, i]), 9); this.quads(q.p, q.u, q.i, [['seed', q.s, 3]], new T.ShaderMaterial({ uniforms: { beat: this.glow.beat, dusk: this.dusk, hero: this.hero, indoor: this.indoor }, transparent: true, depthWrite: false, vertexShader: `attribute vec3 seed; varying vec2 uv0; varying float k, id; uniform float beat, indoor; uniform vec3 hero; void main() { uv0 = uv; id = seed.y; float t = fract(seed.x + beat * .11 + position.x * .37); k = t; vec3 p = position + vec3(t * t * .9 + sin(beat * .6 + t * 5. + position.z) * .1 * t, t * 1.7, -t * .2); vec4 v = modelViewMatrix * vec4(p, 1.); v.xy += (uv - .5) * (.14 + t * .5); gl_Position = projectionMatrix * v; if (indoor > .4 && distance(position.xz, hero.xz) < 9.) gl_Position = vec4(2., 2., 2., 1.); }`, fragmentShader: `varying vec2 uv0; varying float k, id; uniform float dusk; ${NOISE} void main() { vec2 p = floor(uv0 * 9.) / 9. + .055, q = p - .5; if (length(q) + (noise2(p * 5. + id * 40.) - .5) * .3 > .42) discard; gl_FragColor = vec4(mix(vec3(.62, .6, .62), vec3(.12, .12, .19), dusk) * (.85 + .3 * p.y), .5 * (1. - k) * smoothstep(0., .12, k)); }` }), 4);
  }
  /** Butterflies by day and fireflies by night. */
  private flutter() {
    const g = this.g, at: [number, number, number, number][] = []; for (let i = 0; i < 900 && at.length < 46; i++) { const x = hash(i, 1, 570) * g.w, z = hash(i, 2, 570) * g.h; if (this.plan.look(g.cells[Math.floor(z) * g.w + Math.floor(x)]) === 'land') at.push([x, 0.35, z, i]); } const q = this.swarm(at, 1);
    this.quads(q.p, q.u, q.i, [['seed', q.s, 3]], new T.ShaderMaterial({ uniforms: { beat: this.glow.beat, dusk: this.dusk }, transparent: true, depthWrite: false, vertexShader: `attribute vec3 seed; varying vec2 uv0; varying float id, night; uniform float beat, dusk; void main() { uv0 = uv; id = seed.y; night = dusk; float t = beat * (.5 + seed.z * .4) + seed.y * 40.; vec3 p = position + vec3(sin(t) * 1.1 + sin(t * 2.3) * .4, .1 + sin(t * 3.1) * .16, cos(t * .8) * .9); vec4 v = modelViewMatrix * vec4(p, 1.); float s = mix(.15, .12, step(.5, dusk)); v.xy += (uv - .5) * vec2(dusk < .5 ? abs(sin(beat * 11. + seed.y * 9.)) * .8 + .2 : 1., 1.) * s; gl_Position = projectionMatrix * v; }`, fragmentShader: `varying vec2 uv0; varying float id, night; uniform float beat; void main() { vec2 p = floor(uv0 * 8.) - 3.5 + vec2(0.); if (night > .5) { float a = .5 + .5 * sin(beat * (1.5 + id) + id * 50.); if (length(p) > 2.6) discard; gl_FragColor = vec4(vec3(1.9, 2.1, .6) * a, a * (length(p) < 1.4 ? 1. : .35)); return; } vec2 q = abs(p); if (night > .3 || q.x < .6 || (p.y > 0. ? length(p - vec2(sign(p.x) * 2., 1.2)) > 1.5 : length(p - vec2(sign(p.x) * 1.5, -1.3)) > 1.1)) discard; vec3 c = id < .33 ? vec3(.95, .9, .75) : id < .66 ? vec3(.9, .6, .12) : vec3(.35, .5, .9); gl_FragColor = vec4(c, 1.); }` }), 5);
  }

  // ---- ground ------------------------------------------------------------------------------------------
  /** Work out what lies underfoot in every half square, and where water and paths run. */
  private survey(kind: (x: number, z: number) => Kind, art: TownArt) {
    const g = this.g, w = g.w * 2, tile = (x: number, z: number) => g.cells[z * g.w + x], lay = (this.lay = new Int16Array(w * g.h * 2).fill(-1)); // -1 is open land, a floor's own tile number, 999 the road
    const own = (x: number, z: number): number | null => { if (!inside(g, x, z)) return -1; const k = kind(x, z); return k === 'floor' ? tile(x, z) : k === 'road' ? 999 : k === 'land' || k === 'tree' || k === 'water' || k === 'fence' || k === 'bridgeH' || k === 'bridgeV' ? -1 : null; };
    const guess = (x: number, z: number) => { let land = 0; const n = new Map<number, number>(); for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { if (!a && !b) continue; if (Math.abs(a) + Math.abs(b) > 1 && kind(x + Math.sign(a) * Math.max(0, Math.abs(a) - 1), z + Math.sign(b) * Math.max(0, Math.abs(b) - 1)) === 'wall') continue; const t = own(x + a, z + b), k = Math.abs(a) + Math.abs(b) === 1 ? 5 : Math.max(Math.abs(a), Math.abs(b)) === 1 ? 2 : 1; if (t === null) continue; if (t === -1) land += k; else n.set(t, (n.get(t) ?? 0) + k); } const best = [...n].sort((p, q) => q[1] - p[1])[0]; return best && best[1] >= land ? best[0] : -1; };
    for (let z = 0; z < g.h; z++) for (let x = 0; x < g.w; x++) { const k = kind(x, z), t = own(x, z), fill = (v: number) => { for (const n of [0, 1, w, w + 1]) lay[z * 2 * w + x * 2 + n] = v; }; if (t !== null) fill(t); else if (k !== 'wall' && k !== 'block') fill(guess(x, z)); }
    for (let z = 0; z < g.h; z++) for (let x = 0; x < g.w; x++) if (kind(x, z) === 'wall') for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const a = i ? 1 : -1, b = j ? 1 : -1, see = (p: number, q: number) => (!inside(g, x + p, z + q) ? -1 : kind(x + p, z + q) === 'wall' ? null : lay[(z + q) * 2 * w + (x + p) * 2]); lay[(z * 2 + j) * w + x * 2 + i] = see(a, b) ?? see(a, 0) ?? see(0, b) ?? -1; }
    // shores and paths, from the original tiles at half their detail, running on past the edge of the map
    const W2 = (g.w + PAD * 2) * 8, H2 = (g.h + PAD * 2) * 8, wet = new Uint8Array(W2 * H2), mud = new Uint8Array(W2 * H2), d = art.stuff.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, 256, 256).data; let anyWet = false, anyMud = false;
    for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
      const X = Math.floor(x / 8) - PAD, Z = Math.floor(y / 8) - PAD, cx = clamp(X, 0, g.w - 1), cz = clamp(Z, 0, g.h - 1), k = kind(cx, cz), t = tile(cx, cz), px = X === cx ? (x % 8) * 2 : cx ? 15 : 0, py = Z === cz ? (y % 8) * 2 : cz ? 15 : 0;
      if (k === 'water' && d[(((t >> 4) * 16 + py) * 256 + (t % 16) * 16 + px) * 4] > 127) { wet[y * W2 + x] = 1; anyWet = true; } else if (k === 'bridgeH' || k === 'bridgeV') { const ends = k === 'bridgeH' ? [[0, -1], [0, 1], [0, -2], [0, 2]] : [[-1, 0], [1, 0], [-2, 0], [2, 0]]; if (ends.some(([a, b]) => kind(cx + a, cz + b) === 'water')) { wet[y * W2 + x] = 1; anyWet = true; } }
      if (k === 'land') { const c = this.ink(t, px * 3 + 1, py * 3 + 1); if (c[0] > 130 && c[1] < 125 && c[2] < 90 && (within(t, [160, 163]) || within(t, [98, 119]))) { mud[y * W2 + x] = 1; anyMud = true; } }
    }
    const trail = this.plan.style.ruined ? [] : this.trail(kind), onto = (x: number, z: number) => kind(clamp(Math.floor(x), 0, g.w - 1), clamp(Math.floor(z), 0, g.h - 1)) === 'land'; // a footpath from the gate, about as wide as a cart
    if (trail.length && !mud[((g.y + PAD) * 8 + 4) * W2 + (g.x + PAD) * 8 + 4]) for (let i = 1; i < trail.length; i++) for (let k = 0; k < 8; k++) { const [a, b] = trail[i - 1], [c, e] = trail[i], x = a + ((c - a) * k) / 8, z = b + ((e - b) * k) / 8, r = 2.7 + (noise(x * 3, z * 3, 97) - 0.5) * 1.4, X = (x + PAD) * 8, Z = (z + PAD) * 8; for (let q = Math.floor(Z - 4); q <= Z + 4; q++) for (let p = Math.floor(X - 4); p <= X + 4; p++) if (p >= 0 && q >= 0 && p < W2 && q < H2 && (p + 0.5 - X) ** 2 + (q + 0.5 - Z) ** 2 < r * r && onto((p + 0.5) / 8 - PAD, (q + 0.5) / 8 - PAD)) { mud[q * W2 + p] = 1; anyMud = true; } }
    if (anyWet) this.water = new Field(W2, H2, wet, 2); if (anyMud) this.dirt = new Field(W2, H2, mud, 2);
  }
  /** The way feet would have worn from outside the gate to the nearest shop, going round trees and buildings: invented, and only a colour on the ground. */
  private trail(kind: (x: number, z: number) => Kind): [number, number][] {
    const g = this.g, n = g.w * g.h, from = g.y * g.w + g.x, cost = new Float32Array(n).fill(1e9), back = new Int32Array(n).fill(-1), todo = new Set([from]), done = new Uint8Array(n); if (!this.plan.shops.length || !inside(g, g.x, g.y) || kind(g.x, g.y) !== 'land') return []; cost[from] = 0;
    while (todo.size) { let at = -1; for (const i of todo) if (at < 0 || cost[i] < cost[at]) at = i; todo.delete(at); done[at] = 1; const x = at % g.w, z = (at / g.w) | 0; for (const [i, j] of WAYS) { const X = x + i, Z = z + j, to = Z * g.w + X; if (!inside(g, X, Z) || done[to]) continue; const k = kind(X, Z); if (k !== 'land' && k !== 'floor' && k !== 'road' && k !== 'sign' && k !== 'person' && k !== 'bridgeH' && k !== 'bridgeV') continue; const c = cost[at] + (k === 'land' || k === 'person' ? 1 + noise(X * 0.6, Z * 0.6, 96) : 0.7); if (c < cost[to]) { cost[to] = c; back[to] = at; todo.add(to); } } }
    let end = -1, best = 1e9; for (let i = 0; i < n; i++) if (done[i]) for (const s of this.plan.shops) { const off = Math.hypot((i % g.w) - s.kx, ((i / g.w) | 0) - s.ky); if (off < 4 && cost[i] + off * 6 < best) { best = cost[i] + off * 6; end = i; } } if (end < 0) return [];
    let way: [number, number][] = []; for (let i = end; i >= 0; i = back[i]) way.unshift([(i % g.w) + 0.5, ((i / g.w) | 0) + 0.5]);
    const gaps = [g.x, g.w - 1 - g.x, g.y, g.h - 1 - g.y], side = gaps.indexOf(Math.min(...gaps)), [ox, oz] = [[-1, 0], [1, 0], [0, -1], [0, 1]][side]; for (let k = 1; k <= gaps[side] + PAD; k++) way.unshift([g.x + 0.5 + ox * k, g.y + 0.5 + oz * k]);
    for (let r = 0; r < 3; r++) way = way.map((p, i) => (i && i < way.length - 1 ? [(way[i - 1][0] + p[0] * 2 + way[i + 1][0]) / 4, (way[i - 1][1] + p[1] * 2 + way[i + 1][1]) / 4] : p)); return way; // corners rounded off
  }
  /** How far a spot is inside a stretch of water or path, in eighths of a tile. It changes by at most a sixth from one dot to the next. */
  private deep(f: Field, x: number, z: number) { return f.get(((x + PAD) * 8 - 0.5) * 3 + 1, ((z + PAD) * 8 - 0.5) * 3 + 1); }
  /** Distance into the water, in tiles; negative on land. */
  private wet(x: number, z: number, f = this.water) { return f ? (this.deep(f, x, z) + (noise(x * 7, z * 7, 89) - 0.5) * 0.5) / 8 : -9; }
  private path(x: number, z: number) { const f = this.dirt; return f ? (this.deep(f, x, z) + (noise(x * 6, z * 6, 90) - 0.5) * 1.2) / 8 : -9; }
  private under_(x: number, z: number): number { const g = this.g; if (x < 0 || z < 0 || x >= g.w || z >= g.h) { const a = this.lay[clamp(Math.floor(z * 2), 0, g.h * 2 - 1) * g.w * 2 + clamp(Math.floor(x * 2), 0, g.w * 2 - 1)]; return a === 999 ? a : -1; } return this.lay[Math.floor(z * 2) * g.w * 2 + Math.floor(x * 2)]; }
  /** Some rows of dots of the ground. */
  private rows(s: Slab, from: number, to: number) {
    const g = this.g, side = SPAN * A, ruin = this.plan.style.ruined ?? 0, ROAD = ramp(...this.plan.style.road), far = -99, open = (t: number) => t === 999 || t === -1; let halfX = far, halfZ = far, torn = false, dry = 0, clean = 0;
    // most dots are nowhere near an edge, a shore or a path, and a look at those would change nothing: `torn` says whether this half square borders on another kind of open ground, `dry` and `clean` how far along the row there can be no water and no path
    for (let y = from; y < to; y++) for (let x = s.x0; x < s.x0 + side; x++) {
      if (x === s.x0) dry = clean = x;
      const X = (x + 0.5) / A, Z = (y + 0.5) / A;
      let t = this.under_(X, Z); { const i = Math.floor(X * 2), j = Math.floor(Z * 2); if (i !== halfX || j !== halfZ) { halfX = i; halfZ = j; torn = open(t) && AROUND.some(([a, b]) => { const q = this.under_((i + a + 0.5) / 2, (j + b + 0.5) / 2); return q !== t && open(q); }); } } if (torn) { const q = this.under_(X + (noise(x / 5, y / 5, 431) - 0.5) * 0.22, Z + (noise(x / 5, y / 5, 432) - 0.5) * 0.22); if (q === 999 || q === -1) t = q; } if (ruin && t >= 0 && noise(x / 26, y / 22, 433) + (noise(x / 6, y / 6, 434) - 0.5) * 0.4 < ruin * 0.55) t = -1;
      if (t === 999) { const row = Math.floor(y / 9), gx = x + (((row % 2) + 2) % 2) * 6 + Math.floor(noise(row, 3, 80) * 3), sx = ((gx % 12) + 12) % 12, sy = ((y % 9) + 9) % 9, gap = sx < 1 || sy < 1, id = hash(Math.floor(gx / 12), row, 81), rim = Math.min(sx - 1, 11 - sx, (sy - 1) * 1.3, (8 - sy) * 1.3); s.put(x, y, gap ? (noise(x / 9, y / 9, 435) > 0.76 ? GRASS[1] : ROAD[0]) : pick(ROAD, clamp(0.3 + id * 0.55 + (rim < 1 ? -0.14 : 0.04) + (noise(x / 3, y / 3, 82) - 0.5) * 0.3), x, y, 0.3)); }
      else if (t >= 0) {
        const [r, line] = ruin ? this.ashen(t) : FLOOR[t] ?? FLOOR[90], wood = t === 90, bar = Math.floor(y / 8), fx = x % 24, fy = y % 24, off = x + (bar % 3) * 16, seam = wood ? y % 8 === 0 || off % 48 === 0 : fx === 0 || fy === 0, gem = !wood && Math.abs(fx - 12) + Math.abs(fy - 12) < 5, alt = wood ? hash(Math.floor(off / 48), bar, 83) : ((Math.floor(x / 24) + Math.floor(y / 24)) & 1) * 0.55 + hash(Math.floor(x / 24), Math.floor(y / 24), 84) * 0.3; s.put(x, y, seam ? line : gem ? pick(r, 0.92, x, y, 0.1) : pick(r, clamp(0.08 + alt + (noise(x / 9, y / (wood ? 1.5 : 9), 85) - 0.5) * 0.4), x, y, 0.25));
      } else {
        let w = -99, e = -99; if (this.water && x >= dry) { const d = this.deep(this.water, X, Z); if (d < -1.6) dry = x + Math.floor((-1.6 - d) * 5); else w = this.wet(X, Z) * 16; } if (this.dirt && x >= clean) { const d = this.deep(this.dirt, X, Z); if (d < -0.7) clean = x + Math.floor((-0.7 - d) * 5); else e = this.path(X, Z) * 16; }
        if (w > -0.6) s.put(x, y, pick(SAND, clamp(0.34 - w / 26 + (noise(x / 9, y / 7, 53) - 0.5) * 0.4), x, y)); else if (w > -2.6) s.put(x, y, pick(SAND, clamp(0.55 - w / 9 + (noise(x / 5, y / 4, 53) - 0.5) * 0.4), x, y)); else if (e > 0) { if (hash(x >> 1, y >> 1, 436) > 0.994) s.put(x, y, ROCK[3]); else s.put(x, y, pick(DIRT, clamp(0.5 + (noise(x / 13, y / 11, 91) - 0.5) * 0.8 + (noise(x / 3, y / 3, 92) - 0.5) * 0.35 - (e < 1.2 ? 0.2 : 0)), x, y)); } else s.put(x, y, sward(x, y));
      }
    }
  }
  private ashes = new Map<number, (typeof FLOOR)[number]>();
  /** A floor's colours under soot. */
  private ashen(t: number) { let q = this.ashes.get(t); if (!q) { const dim = (c: RGB): RGB => { const l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; return c.map((v) => (l + (v - l) * 0.45) * 0.66) as unknown as RGB; }, [r, line] = FLOOR[t] ?? FLOOR[90]; this.ashes.set(t, (q = [r.map(dim), dim(line)] as unknown as (typeof FLOOR)[number])); } return q; }
  /** Turn the painted grass to another colour, keeping its light and shade. */
  private dye(s: Slab) {
    const T1 = this.plan.style.turf; if (!T1) return; const to = ramp(...T1), c = s.col, n = to.length - 1;
    for (let i = 0; i < c.length; i += 4) { const g = c[i + 1]; if (g <= c[i] + 6 || g <= c[i + 2] + 6) continue; const l = clamp((g - 70) / 125) * n, k = Math.min(n - 1, Math.floor(l)), f = l - k, a = to[k], b = to[k + 1]; for (let q = 0; q < 3; q++) c[i + q] = a[q] + (b[q] - a[q]) * f; }
  }
  private at(x: number, z: number) { const g = this.g; return inside(g, Math.floor(x), Math.floor(z)) ? g.cells[Math.floor(z) * g.w + Math.floor(x)] : g.out; }
  private *chunk(i: number, j: number): Generator<void, Piece> {
    const s = new Slab(i, j), side = SPAN * A; for (let y = s.y0; y < s.y0 + side; y += 12) { this.rows(s, y, y + 12); yield; } this.dye(s); yield; const free = (x: number, z: number) => this.under_(x, z) === -1 && (!this.water || this.wet(x, z) < -0.32) && (!this.dirt || this.path(x, z) < -0.07), tufts = lawn(i * SPAN, j * SPAN, (i + 1) * SPAN, (j + 1) * SPAN, (x, z) => { const k = this.plan.look(this.at(x, z)); return (k === 'land' || k === 'tree' || k === 'fence') && free(x, z) && free(x - 0.12, z) && free(x + 0.12, z) && free(x, z - 0.2); }, (x, z) => dyed(s.col, (Math.min(side - 1, Math.floor(z * A) - s.y0) * side + Math.min(side - 1, Math.floor(x * A) - s.x0)) * 4), this.plan.style.ruined ? 0.4 : 1); yield; const c = document.createElement('canvas'); c.width = c.height = side; c.getContext('2d')!.putImageData(new ImageData(s.col as Uint8ClampedArray<ArrayBuffer>, side, side), 0, 0); const tex = finish(new T.CanvasTexture(c), false), mat = new T.MeshLambertMaterial({ map: tex });
    mat.onBeforeCompile = (p) => { Object.assign(p.uniforms, this.glow); p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;'); p.fragmentShader = p.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt; ${GLOW}`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ vec4 lamp = glowAt(vAt.xz); diffuseColor.rgb *= lamp.a; totalEmissiveRadiance += diffuseColor.rgb * lamp.rgb * indoors; }'); }; mat.customProgramCacheKey = () => 'townfloor';
    let wet = false; if (this.water) for (let b = 0; b <= SPAN * 2 && !wet; b++) for (let a = 0; a <= SPAN * 2; a++) if (this.wet(i * SPAN + a / 2, j * SPAN + b / 2) > -0.7) { wet = true; break; }
    const n = wet ? SPAN * 6 : 1, geo = new T.PlaneGeometry(SPAN, SPAN, n, n).rotateX(-Math.PI / 2).translate((i + 0.5) * SPAN, 0, (j + 0.5) * SPAN); if (wet) { const p = geo.attributes.position; for (let k = 0; k < p.count; k++) { const d = this.wet(p.getX(k), p.getZ(k)), t = clamp((d + 0.1) / 0.55); p.setY(k, -0.62 * t * t * (3 - 2 * t)); } geo.computeVertexNormals(); }
    const mesh = new T.Mesh(geo, mat), group = new T.Group(); mesh.receiveShadow = true; group.add(mesh); return { group, skin: tex, tufts, free: () => { geo.dispose(); tex.dispose(); mat.dispose(); } };
  }
  /** A plain sheet in the colour of the grass, seen only where the real ground is still to be laid. */
  private sheet: T.Mesh | null = null;
  private plain() { if (this.sheet) return this.sheet; const m = new T.MeshLambertMaterial({ color: parseInt(this.plan.style.turf?.[2] ?? '588936', 16) }); this.mats.push(m); this.sheet = new T.Mesh(new T.PlaneGeometry(this.g.w + 60, this.g.h + 60).rotateX(-Math.PI / 2), m); this.sheet.position.set(this.g.w / 2, -0.4, this.g.h / 2); this.sheet.receiveShadow = true; this.group.add(this.sheet); return this.sheet; }
  /** The grass of the ground that is in view. */
  tuftKey() { let n = ''; for (const [k, c] of this.chunks) if (c.group.visible) n += k + ';'; return n; }
  tufts() { return [...this.chunks.values()].filter((c) => c.group.visible).map((c) => c.tufts); }
  /** Lay the ground that is in view, nearest first, and after that what lies just beyond it: a little in each picture. */
  stock(x: number, z: number, half: number, spread: number, north: number, south: number, cam: { x: number; z: number; near: number }, until: number, load: (t: T.Texture) => void): boolean {
    // when the camera is away from the hero, everything between the two is laid as well, so that it never flies over bare ground
    const g = this.g, soon = performance.now() + 6, k = Math.max(1, cam.near), X = x + cam.x, Z = z + cam.z, z0 = Math.min(z - north, Z - north * k), z1 = Math.max(z + south, Z + south * k), on = (i: number, j: number) => i * SPAN < g.w + 14 && j * SPAN < g.h + 14 && i >= -3 && j >= -4; let made = false, n = 0;
    const sides = (at: number): [number, number] => { const a = half * (1 + (z - at) * spread) + 1.5, b = half * (k + (Z - at) * spread) + 1.5; return [Math.min(x - a, X - b), Math.max(x + a, X + b)]; };
    const lay = (k: string, by: number) => { let c = this.chunks.get(k); if (!c && performance.now() < by) { const [i, j] = k.split(',').map(Number), q = this.digging.make(k, () => this.chunk(i, j), by); if (q) { this.chunks.set(k, (c = q)); this.group.add(q.group); q.group.visible = false; } } return c; };
    const seen = pieces(SPAN, z0, z1, sides, X, Z, on); for (const c of this.chunks.values()) c.group.visible = false; for (const k of seen) { const had = this.chunks.has(k), c = lay(k, until); if (c) { c.group.visible = true; n++; if (!had) made = true; } } this.ready = seen.length ? n / seen.length : 1; this.plain().visible = this.ready < 1;
    if (this.ready === 1) for (const k of pieces(SPAN, z0 - SPAN, z1 + SPAN, (at) => { const [a, b] = sides(at); return [a - SPAN, b + SPAN]; }, X, Z, on)) { if (this.chunks.has(k)) continue; const c = lay(k, soon); if (!c) break; load(c.skin); } return made;
  }

  // ---- light and movement --------------------------------------------------------------------------------
  /** Work out once where lamplight falls, with walls in its way, and how dark the foot of each wall is. */
  private bake(solid: (x: number, z: number) => boolean, arms: (x: number, z: number) => number, lights: { x: number; z: number; r: number; c: V }[]) {
    const g = this.g, W2 = (g.w + EDGE * 2) * FINE, D = (g.h + EDGE * 2) * FINE, stop = new Uint8Array(W2 * D), lit = new Float32Array(W2 * D * 3), a = (1 - THICK) / 2, isBlock = (x: number, z: number) => this.plan.look(g.cells[z * g.w + x]) === 'block';
    for (let j = 0; j < D; j++) for (let i = 0; i < W2; i++) { const x = (i + 0.5) / FINE - EDGE, z = (j + 0.5) / FINE - EDGE, X = Math.floor(x), Z = Math.floor(z); if (!inside(g, X, Z) || !solid(X, Z)) continue; if (isBlock(X, Z)) { stop[j * W2 + i] = 1; continue; } const u = x - X, v = z - Z, midU = u > a && u < 1 - a, midV = v > a && v < 1 - a, m = arms(X, Z); if ((midU && midV) || (midV && m & (u < 0.5 ? W : E)) || (midU && m & (v < 0.5 ? N : S))) stop[j * W2 + i] = 1; }
    const at = (x: number, z: number) => Math.floor((z + EDGE) * FINE) * W2 + Math.floor((x + EDGE) * FINE);
    for (const l of lights) for (let j = Math.max(0, Math.floor((l.z - l.r + EDGE) * FINE)); j < Math.min(D, (l.z + l.r + EDGE) * FINE); j++) for (let i = Math.max(0, Math.floor((l.x - l.r + EDGE) * FINE)); i < Math.min(W2, (l.x + l.r + EDGE) * FINE); i++) { const x = (i + 0.5) / FINE - EDGE, z = (j + 0.5) / FINE - EDGE, dx = x - l.x, dz = z - l.z, d = Math.hypot(dx, dz); if (d >= l.r || stop[j * W2 + i]) continue; const n = Math.ceil(d * FINE); let clear = true; for (let q = 1; q < n; q++) if (stop[at(l.x + (dx * q) / n, l.z + (dz * q) / n)]) { clear = false; break; } if (!clear) continue; const k = (1 - d / l.r) ** 1.7 / (1 + d * 0.22), o = (j * W2 + i) * 3; for (let c = 0; c < 3; c++) lit[o + c] += l.c[c] * k; }
    const blur = (get: (n: number) => number, q: number) => { const t = new Float32Array(W2 * D), o = new Float32Array(W2 * D); for (let j = 0; j < D; j++) { let s = 0; for (let i = -q; i < W2; i++) { if (i + q < W2) s += get(j * W2 + i + q); if (i - q - 1 >= 0) s -= get(j * W2 + i - q - 1); if (i >= 0) t[j * W2 + i] = s / (2 * q + 1); } } for (let i = 0; i < W2; i++) { let s = 0; for (let j = -q; j < D; j++) { if (j + q < D) s += t[(j + q) * W2 + i]; if (j - q - 1 >= 0) s -= t[(j - q - 1) * W2 + i]; if (j >= 0) o[j * W2 + i] = s / (2 * q + 1); } } return o; };
    const grown = lit.slice(), out = new Uint8Array(W2 * D * 4); for (let j = 1; j < D - 1; j++) for (let i = 1; i < W2 - 1; i++) { const n = j * W2 + i; if (stop[n]) for (let c = 0; c < 3; c++) grown[n * 3 + c] = Math.max(lit[(n - 1) * 3 + c], lit[(n + 1) * 3 + c], lit[(n - W2) * 3 + c], lit[(n + W2) * 3 + c]); }
    for (let c = 0; c < 3; c++) { const b = blur((n) => grown[n * 3 + c], 1); for (let n = 0; n < W2 * D; n++) out[n * 4 + c] = clamp(b[n] / 2) * 255; } const shade = blur((n) => stop[n], 2); for (let j = 0; j < D; j++) for (let i = 0; i < W2; i++) { const n = j * W2 + i, rim = i < 1 || j < 1 || i >= W2 - 1 || j >= D - 1; out[n * 4 + 3] = clamp(1 - shade[n] * 0.8) * 255; if (rim) { out[n * 4] = out[n * 4 + 1] = out[n * 4 + 2] = 0; out[n * 4 + 3] = 255; } } // the light map's edge is stretched over everything beyond it
    const map = new T.DataTexture(out, W2, D, T.RGBAFormat); map.magFilter = map.minFilter = T.LinearFilter; map.needsUpdate = true; this.lamp = map; this.lampSize.set(g.w + EDGE * 2, g.h + EDGE * 2);
  }
  /** Is this square under a roof that has not lifted? */
  hides(x: number, z: number) { const k = Math.round(z) * 1000 + Math.round(x); return this.houses.some((h) => h.now < 0.5 && h.cells.has(k)); }
  /** Move roofs, lamps and water along. Returns true while something that casts a shadow is moving. */
  update(x: number, z: number, at: number, first: boolean, air: { dusk: number; night: number; rain: number; amb: T.Vector3; glow: T.Vector3; sunward: T.Vector3 }, time: number): boolean {
    const dt = clamp((at - this.last) / 1000, 0, 0.1); this.last = at; this.hero.value.set(x, 0, z); let busy = false, under = 0; const X = Math.floor(x), Z = Math.floor(z + 0.2);
    this.glow.glowMap.value = this.lamp; this.glow.glowSize.value.copy(this.lampSize);
    for (const h of this.houses) { if (h.solid) continue; let to = 0; if (h.cells.has(Z * 1000 + X)) { to = 1; under = 1; } else for (const [a, b] of WAYS) if (h.cells.has((Z + b) * 1000 + X + a)) to = 1; if (first) h.now = to; if (h.now !== to) { h.now = to > h.now ? Math.min(to, h.now + dt * 3.2) : Math.max(to, h.now - dt * 2.4); busy = true; } h.fade.value = h.now; h.mesh.visible = h.now < 1; const cast = h.now < 0.5; for (const m of h.mesh.children) m.castShadow = cast && !m.userData.clear; }
    if (busy || first) this.shelter.lift(this.houses);
    this.under = first ? under : this.under + (under - this.under) * Math.min(1, dt * 5); this.indoor.value = this.under; this.dusk.value = air.dusk; this.glow.indoors.value = Math.max((this.plan.style.ruined ? 0.5 : 0.22) + air.dusk * 0.85, this.under * 0.62);
    const U = this.seaU; if (U) { U.time.value = time; U.night.value = air.night; U.rain.value = air.rain; U.amb.value.copy(air.amb); U.glow.value.copy(air.glow); U.sunward.value.copy(air.sunward); } return busy || first;
  }
  /** Where the small creatures are just now. */
  critters(time: number, x: number, z: number): Critter[] {
    const out: Critter[] = []; this.pens.forEach((p, i) => { if (Math.abs(p.x - x) > 11 || Math.abs(p.z - z) > 13) return; const beat = time / (p.wet ? 5 : 3.2) + i * 7.3, n = Math.floor(beat), f = beat - n, spot = (k: number) => [p.x + (hash(i, k, 580) - 0.5) * 2 * p.r, p.z + (hash(i, k, 581) - 0.5) * 2 * p.r] as const, a = spot(n), b = spot(n + 1), walk = p.wet ? f : clamp(f * 2.6), X = a[0] + (b[0] - a[0]) * walk, Z = a[1] + (b[1] - a[1]) * walk, going = walk > 0 && walk < 1; if (p.wet && this.wet(X, Z) < 0.25) return;
      out.push({ kind: p.k === 0 && !going && Math.sin(time * 5 + i) > 0 ? 1 : p.k, x: X - 0.5, y: Z - 0.78, flip: b[0] > a[0], high: p.wet ? BLUE - 0.13 + Math.sin(time * 1.7 + i) * 0.015 : going ? Math.abs(Math.sin(time * 14 + i)) * 0.03 : 0, size: p.k === 3 ? 0.72 : 0.62 }); }); return out;
  }
  free() { this.shelter.map.dispose(); this.group.traverse((o) => { (o as T.Mesh).geometry?.dispose(); }); for (const m of this.mats) m.dispose(); for (const c of this.chunks.values()) c.free(); this.lamp.dispose(); (this.seaU?.shoreMap.value as T.Texture | undefined)?.dispose(); this.words?.dispose(); this.words = null; }
}
