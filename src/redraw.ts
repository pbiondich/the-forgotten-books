// The redrawn look: Landor painted afresh at 48 dots to a tile instead of 16.
// Nothing here is a picture file. Coastlines, woods, peaks and streets are worked out from the
// original map and tiles, so every shore and wall stays where the original put it.
import { ENTRANCES, ISLE, LAND, TOWNS, inside, tileAt, type Grid } from './world.ts';
import { FOREST, MOUNTAIN, SWAMP, terrainOf } from './rules.ts';
import { lettered, letters, plate, wordAt, type Board } from './signs.ts';
import { styleOf } from './townstyle.ts';

export const A = 48, SPAN = 6, SIDE = A * SPAN; // dots per tile, tiles per chunk, dots per chunk
export type RGB = readonly [number, number, number];
// What the shader is told about each dot, in the blue channel. Red is water (and how far from land), green is height.
const LEAF = 96, MIST = 128, WINDOW = 204, INDOORS = 255;

export const hash = (x: number, y: number, k = 0) => { let h = (x * 374761393 + y * 668265263 + k * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const KEPT = 512, spot = new Int32Array(KEPT * 3).fill(1 << 30), corner = new Float64Array(KEPT * 4); // for each layer of noise, the cell last asked about: neighbouring dots nearly always share one
export function noise(x: number, y: number, k = 0) {
  const i = Math.floor(x), j = Math.floor(y), n = k & (KEPT - 1), p = n * 3, q = n * 4; let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
  if (spot[p] !== i || spot[p + 1] !== j || spot[p + 2] !== k) { spot[p] = i; spot[p + 1] = j; spot[p + 2] = k; corner[q] = hash(i, j, k); corner[q + 1] = hash(i + 1, j, k); corner[q + 2] = hash(i, j + 1, k); corner[q + 3] = hash(i + 1, j + 1, k); }
  const a = corner[q], b = corner[q + 1], c = corner[q + 2], d = corner[q + 3]; return a + (b - a) * f + (c - a + (a - b - c + d) * f) * g;
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const hex = (s: string): RGB => [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
export const ramp = (...s: string[]) => s.map(hex);
/** Step through a short ramp of colours, with a little grain at the joins, the way a pixel artist would. */
export const pick = (r: RGB[], t: number, x: number, y: number, grain = 0.5) => r[clamp(Math.floor(t * r.length + (hash(x, y, 91) - 0.5) * grain), 0, r.length - 1)];

export const GRASS = ramp('3f6b2c', '4b7a30', '588936', '66963c', '76a345'), BOG = ramp('39432c', '454f32', '525c3a', '606a44'), SAND = ramp('b89a66', 'cbb07b', 'dcc592', 'e8d6a8'), CLIFF = ramp('4a3226', '654433', '80583f', '9b7150');
export const ROCK = ramp('4d4a55', '64606a', '7d7880', '989296', 'b3adae'), EARTH = ramp('5b4a3c', '6f5a47', '856c54', '9c8166'), SNOW = ramp('b9c8dc', 'd6e0ec', 'eef3f7', 'ffffff');
const LEAVES = [ramp('1f3f23', '2a5529', '376b2f', '488238', '5f9a44'), ramp('24452a', '30592f', '417036', '568640', '729c4c'), ramp('2c4420', '3f5c27', '56752f', '6f8d39', '8ba548')], NEEDLES = ramp('16302b', '1f4236', '2a5440', '38684a', '4a7c55');
export const DIRT = ramp('8d6c4a', '9d7b55', 'ad8b62', 'bb9a70'), STONE = ramp('6d6772', '827b86', '989099', 'aea6ac'), ROOF = ramp('7a2a22', '96382b', 'b04a35', 'c76045'), WOOD = ramp('4b2f1d', '66422a', '825737', '9c6d47');

/** The colours a land is painted in. Both lands have the same kinds of country; the Realm of Sorcerers has it in a stranger light. */
interface Paints { grass: RGB[]; heath?: RGB[]; bog: RGB[]; pool: RGB; sand: RGB[]; cliff: RGB[]; rock: RGB[]; earth: RGB[]; snow: RGB[]; leaves: RGB[][]; needles: RGB[]; wood: RGB[]; stone: RGB[]; roof: RGB[]; lead: RGB[]; wall: RGB[]; bloom: RGB[]; heart: RGB; woods?: Stamp[] }
const LANDOR: Paints = { grass: GRASS, bog: BOG, pool: hex('2f4a44'), sand: SAND, cliff: CLIFF, rock: ROCK, earth: EARTH, snow: SNOW, leaves: LEAVES, needles: NEEDLES, wood: WOOD, stone: STONE, roof: ROOF, lead: ramp('2f4552', '3e5a69', '507383', '688e9c'), wall: ramp('a08b6d', 'bca684', 'd3bf9b', 'e4d4b3'), bloom: ramp('e9dfb8', 'd9695a', 'c9a4d8', 'e3bf4b'), heart: hex('f3d774') };
const REALM: Paints = { grass: ramp('2c4a4a', '385a56', '476c62', '5a806f', '749682'), heath: ramp('4a3258', '5c406c', '704f80', '876494', 'a27fac'), bog: ramp('262f2e', '31403a', '3f5344', '55704f'), pool: hex('2c6a5e'), sand: ramp('565064', '6b6478', '827a8c', '9a92a0'), cliff: ramp('241f30', '352d42', '494056', '62576e'),
  rock: ramp('302c40', '443f56', '5b556e', '756e88', '9088a2'), earth: ramp('3b3042', '4d3f52', '625166', '7a677c'), snow: ramp('8f8cbc', 'b3b0d8', 'd6d3f0', 'f2f0ff'), leaves: [ramp('331a3c', '4c2654', '6c366e', '8f4c86', 'b46ea2'), ramp('3e1a20', '5e2624', '823a2a', 'a85636', 'cb7e4c'), ramp('143636', '1d4a48', '2a625a', '3f7f70', '62a08c')], needles: ramp('1a1a3a', '252850', '333c66', '46547e', '60739a'), wood: ramp('231a24', '35272f', '4a383c', '62504e'),
  stone: ramp('4c4860', '605b74', '78728c', '948da4'), roof: ramp('1c3e48', '295662', '3b727c', '579298'), lead: ramp('362a50', '4a3a66', '624f80', '80699c'), wall: ramp('8a8496', 'a49daf', 'beb7c6', 'd6d0da'), bloom: ramp('9fe6d6', 'e58ac8', 'b9a0f0', 'f2e6a0'), heart: hex('f4f0ff') };
const PAINTS = [LANDOR, REALM]; let P = LANDOR; // swapped only while a land is being painted, so towns and castles keep their own colours

/** One square of finished painting: its colours, and what the light should know about them. */
export class Slab {
  col = new Uint8ClampedArray(SIDE * SIDE * 4); mat = new Uint8ClampedArray(SIDE * SIDE * 4);
  x0: number; y0: number;
  constructor(cx: number, cy: number) { this.x0 = cx * SIDE; this.y0 = cy * SIDE; }
  at(x: number, y: number) { const i = x - this.x0, j = y - this.y0; return i < 0 || j < 0 || i >= SIDE || j >= SIDE ? -1 : (j * SIDE + i) * 4; }
  put(x: number, y: number, c: RGB, height = 0, kind = 0, water = 0) { const p = this.at(x, y); if (p < 0) return; const { col, mat } = this; col[p] = c[0]; col[p + 1] = c[1]; col[p + 2] = c[2]; col[p + 3] = 255; mat[p] = water; mat[p + 1] = height; mat[p + 2] = kind; mat[p + 3] = 255; }
  dim(x: number, y: number, f: number) { const p = this.at(x, y); if (p < 0 || this.mat[p] > 127) return; this.col[p] *= f; this.col[p + 1] *= f; this.col[p + 2] *= f; }
  shadow(x: number, y: number, rx: number, ry: number, f = 0.62) { for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) if ((i * i) / (rx * rx) + (j * j) / (ry * ry) <= 1) this.dim(Math.round(x + i), Math.round(y + j), f); }
}

/** A smooth distance field from a mask drawn at the original's resolution: positive inside, negative outside. */
export class Field {
  d: Float32Array; w: number; h: number;
  constructor(w: number, h: number, mask: Uint8Array, soften: number) {
    this.w = w; this.h = h; const far = 60, run = (want: number) => {
      const d = new Float32Array(w * h); for (let i = 0; i < d.length; i++) d[i] = mask[i] === want ? 0 : far;
      const see = (p: number, q: number, c: number) => { if (d[q] + c < d[p]) d[p] = d[q] + c; };
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = y * w + x; if (x) see(p, p - 1, 1); if (y) { see(p, p - w, 1); if (x) see(p, p - w - 1, 1.41); if (x < w - 1) see(p, p - w + 1, 1.41); } }
      for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const p = y * w + x; if (x < w - 1) see(p, p + 1, 1); if (y < h - 1) { see(p, p + w, 1); if (x < w - 1) see(p, p + w + 1, 1.41); if (x) see(p, p + w - 1, 1.41); } }
      return d;
    };
    const inn = run(0), out = run(1); let a = inn.map((v, i) => (v ? v - 0.5 : 0.5 - out[i]));
    for (let k = 0; k < soften; k++) { const b = new Float32Array(a.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += a[clamp(y + j, 0, h - 1) * w + clamp(x + i, 0, w - 1)]; b[y * w + x] = s / 9; } a = b; }
    this.d = a;
  }
  /** Distance in original pixels at a dot of the new painting. */
  get(x: number, y: number) { const u = clamp((x + 0.5) / 3 - 0.5, 0, this.w - 1.001), v = clamp((y + 0.5) / 3 - 0.5, 0, this.h - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, p = j * this.w + i, d = this.d; return (d[p] * (1 - f) + d[p + 1] * f) * (1 - g) + (d[p + this.w] * (1 - f) + d[p + this.w + 1] * f) * g; }
}
function fieldOf(m: Grid, on: (tile: number, x: number, y: number) => boolean, soften: number, edge: boolean) {
  const w = m.w * 16, h = m.h * 16, mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) mask[y * w + x] = on(m.cells[(y >> 4) * m.w + (x >> 4)], x & 15, y & 15) ? 1 : 0;
  void edge; return new Field(w, h, mask, soften);
}

// ---- stamps: trees, made once and used many times --------------------------------------------
export interface Stamp { w: number; h: number; ox: number; oy: number; c: (RGB | null)[]; z: Uint8Array }
export function leafy(k: number): Stamp {
  const w = 34, h = 38, c: (RGB | null)[] = Array(w * h).fill(null), z = new Uint8Array(w * h), r = P.leaves[k % 3], n = 6 + (k % 3), balls = Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.28 + hash(k, i), d = i ? 6.5 : 0; return [17 + Math.cos(a) * d * 1.15, 15 + Math.sin(a) * d * 0.85, 7 + hash(k, i, 5) * 3]; });
  for (let y = 26; y < 34; y++) for (let x = 15; x < 19; x++) { c[y * w + x] = P.wood[x < 16 ? 2 : x > 17 ? 0 : 1]; z[y * w + x] = 20; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let top = 0; for (const [bx, by, br] of balls) { const q = br * br - (x - bx) ** 2 - (y - by) ** 2; if (q > 0) top = Math.max(top, Math.sqrt(q) + (15 - by) * 0.12); }
    if (top < 1.2 + hash(x, y, k) * 1.6) continue; const clump = noise(x / 2.6, y / 2.2, k + 20), t = clamp(0.14 + top / 13 + (17 - y) * 0.018 + (clump - 0.5) * 0.55); c[y * w + x] = pick(r, t, x, y, 0.7); z[y * w + x] = clamp(60 + top * 9 + clump * 26, 0, 255);
  }
  return { w, h, ox: 17, oy: 33, c, z };
}
export function needly(k: number): Stamp {
  const w = 26, h = 46, c: (RGB | null)[] = Array(w * h).fill(null), z = new Uint8Array(w * h), tall = 38 + (k % 4);
  for (let y = 38; y < 43; y++) for (let x = 12; x < 15; x++) c[y * w + x] = P.wood[x === 12 ? 1 : 0];
  for (let y = 0; y < tall; y++) { const q = y / tall, tier = (y % 9) / 9, half = 1 + q * 9.5 + tier * 2.6 - (y % 9 === 0 ? 1.2 : 0); for (let x = 0; x < w; x++) { const dx = Math.abs(x + 0.5 - 13.5); if (dx > half - hash(x, y, k) * 1.4) continue; const t = clamp(0.2 + tier * 0.5 + (x < 13 ? 0.12 : -0.05) + (hash(x, y >> 1, k + 3) - 0.5) * 0.4 - (dx / half) * 0.1); c[y * w + x] = pick(P.needles, t, x, y, 0.4); z[y * w + x] = clamp(170 - dx * 9 - tier * 30, 0, 255); } }
  return { w, h, ox: 13, oy: 42, c, z };
}
/** A toadstool as tall as a tree. Only the Realm has them. */
function toadstool(k: number): Stamp {
  const w = 34, h = 40, c: (RGB | null)[] = Array(w * h).fill(null), z = new Uint8Array(w * h), CAP = k % 2 ? ramp('1d3a5c', '285a7c', '3a8298', '5fb0b4', '97dccc') : ramp('4c1440', '741f56', 'a2346a', 'cc5a80', 'ee92a0'), STEM = ramp('6a5f78', '8d8298', 'b3a9b8', 'd6cfd6'), SPOT = hex(k % 2 ? 'd8fff0' : 'ffe6da'), high = k % 2 ? 15 : 12, wide = k % 2 ? 12.5 : 15.5, sit = k % 2 ? 19 : 16;
  for (let y = sit; y < 35; y++) for (let x = 0; x < w; x++) { const half = 2.4 + ((y - sit) / 16) * 1.8, dx = x + 0.5 - 17 - Math.sin((y - sit) / 7) * 0.9; if (Math.abs(dx) > half) continue; c[y * w + x] = pick(STEM, clamp(0.72 - (dx / half) * 0.38 - (y < sit + 4 ? 0.4 : 0)), x, y, 0.3); z[y * w + x] = 40; }
  for (let y = 0; y < sit + 4; y++) for (let x = 0; x < w; x++) { const dx = (x + 0.5 - 17) / wide, dy = (sit + 0.5 - y) / high, d = dx * dx + dy * dy; if (y <= sit ? d > 1 : Math.abs(dx) > 0.96 - (y - sit) * 0.1) continue;
    if (y > sit + 0.5) { c[y * w + x] = pick(STEM, clamp(0.16 + (x % 3 ? 0.18 : 0)), x, y, 0.1); z[y * w + x] = 60; continue; } const spot = [[-0.5, 0.42, 0.17], [0.1, 0.72, 0.2], [0.52, 0.34, 0.15], [-0.12, 0.22, 0.13], [-0.82, 0.16, 0.1]].some(([a, b, r]) => (dx - a) ** 2 + ((dy - b) * 1.25) ** 2 < r * r); c[y * w + x] = spot ? SPOT : pick(CAP, clamp(0.24 + dy * 0.62 - dx * 0.24 + (noise(x / 3, y / 3, k + 70) - 0.5) * 0.3), x, y, 0.5); z[y * w + x] = clamp(90 + (1 - d) * 120, 0, 255); }
  return { w, h, ox: 17, oy: 35, c, z };
}
/** Every tree a land has, twelve broad and six pointed, in its own colours. */
export function woodsOf(land: number): Stamp[] { const p = PAINTS[land], was = P; if (!p.woods) { P = p; p.woods = Array.from({ length: 18 }, (_, k) => (k > 11 ? needly(k - 12) : land && k > 9 ? toadstool(k) : leafy(k))); P = was; } return p.woods; }
function stamp(s: Slab, t: Stamp, x: number, y: number, kind = LEAF, small = 1) { for (let j = 0; j < t.h; j += small) for (let i = 0; i < t.w; i += small) { const c = t.c[j * t.w + i]; if (c) s.put(Math.round(x - t.ox / small + i / small), Math.round(y - t.oy / small + j / small), c, t.z[j * t.w + i], kind); } }

// ---- the land -----------------------------------------------------------------------------------
type Mask = (tile: number, x: number, y: number) => number; // red channel of the original's material sheet
let wet: Mask | null = null, shore: Field | null = null, shoreOf: Grid | null = null; const shores = new Map<Grid, Field>();
/** Which land is being painted or stood upon. */
const kinds = new Map<Grid, Uint8Array>();
function cellKind(x: number, y: number) {
  let t = kinds.get(ISLE); if (!t) { t = Uint8Array.from(ISLE.cells, (_, i) => { const a = i % ISLE.w, b = Math.floor(i / ISLE.w); return ENTRANCES.some((e) => a >= e.x && a < e.x + e.w && b >= e.y && b < e.y + e.h) ? 0 : terrainOf(tileAt(ISLE, a, b)); }); kinds.set(ISLE, t); }
  return inside(ISLE, x, y) ? t[y * ISLE.w + x] : 0;
}
/** How much of a terrain is around a dot, 0 to 1, blended between tiles so edges come out ragged and natural. */
export function amount(kind: number, x: number, y: number) {
  const u = x / A - 0.5, v = y / A - 0.5, i = Math.floor(u), j = Math.floor(v); if (i !== nearI || j !== nearJ || nearOf !== ISLE) { nearI = i; nearJ = j; nearOf = ISLE; near.set([cellKind(i, j), cellKind(i + 1, j), cellKind(i, j + 1), cellKind(i + 1, j + 1)]); }
  const a = near[0] === kind ? 1 : 0, b = near[1] === kind ? 1 : 0, c = near[2] === kind ? 1 : 0, d = near[3] === kind ? 1 : 0; if (a + b + c + d === 0) return 0; const f = u - i, g = v - j; return (a * (1 - f) + b * f) * (1 - g) + (c * (1 - f) + d * f) * g;
}
const near = new Uint8Array(4); let nearI = 0, nearJ = 0, nearOf: Grid | null = null; // the four squares last asked about

/** The colour of the grass at a dot. */
export function turf(x: number, y: number, bias = 0): RGB {
  const t = clamp(0.5 + (noise(x / 95, y / 95, 1) - 0.5) * 0.9 + (noise(x / 21, y / 17, 2) - 0.5) * 0.45 + (noise(x / 4, y / 3, 3) - 0.5) * 0.34 + bias); return pick(P.heath && noise(x / 88, y / 64, 31) * 0.62 + noise(x / 15, y / 10, 32) * 0.38 > 0.56 ? P.heath : P.grass, t, x, y, 0.35);
}
/** The same meadow for the 3D ground: softer, with a nap to it like cut velvet, because real tufts will stand on it. */
export function sward(x: number, y: number, bias = 0): RGB {
  const t = clamp(0.46 + (noise(x / 95, y / 95, 1) - 0.5) * 0.8 + (noise(x / 26, y / 21, 2) - 0.5) * 0.4 + (noise(x / 1.6, y / 5, 3) - 0.5) * 0.3 + (hash(x, y >> 1, 5) - 0.5) * 0.1 + bias), h = P.heath ? clamp((noise(x / 88, y / 64, 31) * 0.62 + noise(x / 15, y / 10, 32) * 0.38 - 0.5) * 8) : 0, at = (r: RGB[]) => { const q = t * (r.length - 1.001), i = Math.floor(q), f = q - i; return [0, 1, 2].map((k) => mix(r[i][k], r[i + 1][k], f)); };
  const a = at(P.grass); if (!h) return a as unknown as RGB; const b = at(P.heath!); return [0, 1, 2].map((k) => mix(a[k], b[k], h)) as unknown as RGB;
}
export function grass(s: Slab, x: number, y: number, bias = 0, height = 40): void { s.put(x, y, turf(x, y, bias), height + noise(x / 5, y / 4, 4) * 12); }
/** Tufts, flowers and pebbles, scattered by position so neighbouring chunks agree. */
export function scatter(s: Slab, ok: (x: number, y: number) => boolean) {
  for (let j = Math.floor(s.y0 / 9) - 1; j <= (s.y0 + SIDE) / 9; j++) for (let i = Math.floor(s.x0 / 9) - 1; i <= (s.x0 + SIDE) / 9; i++) {
    const r = hash(i, j, 11); if (r > 0.33) continue; const x = i * 9 + ((hash(i, j, 12) * 7) | 0), y = j * 9 + ((hash(i, j, 13) * 7) | 0); if (!ok(x, y)) continue;
    const meadow = noise(x / 130, y / 130, 14);
    if (r < 0.03 && meadow > 0.5) { const c = P.bloom[(hash(i >> 3, j >> 3, 15) * 4) | 0]; for (const [a, b] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) s.put(x + a, y + b, c, 60, LEAF); s.put(x, y, P.heart, 60, LEAF); s.put(x, y + 2, P.grass[0], 40); }
    else if (r < 0.045) { s.put(x, y, P.rock[3], 90); s.put(x + 1, y, P.rock[2], 80); s.put(x, y + 1, P.rock[1], 60); s.put(x + 1, y + 1, P.rock[0], 40); }
    else { s.put(x, y, P.grass[4], 70, LEAF); s.put(x, y - 1, P.grass[4], 70, LEAF); s.put(x - 2, y - 1, P.grass[3], 60, LEAF); s.put(x - 1, y, P.grass[1], 50); s.put(x + 1, y, P.grass[1], 50); s.put(x + 2, y - 2, P.grass[3], 60, LEAF); s.put(x + 1, y - 1, P.grass[3], 60, LEAF); s.put(x, y + 1, P.grass[0], 30); }
  }
}
function peak(s: Slab, x: number, y: number, wide: number, tall: number, k: number) {
  const half = wide / 2, cap = tall > 48 ? 0.6 : 0.72; if (x + half < s.x0 - 8 || x - half > s.x0 + SIDE + 8 || y < s.y0 - 4 || y - tall > s.y0 + SIDE + 4) return;
  s.shadow(x + 3, y - 1, half * 1.05, Math.max(4, tall * 0.13), 0.7); const lean = (hash(k, 1, 40) - 0.5) * wide * 0.22, hue = P.rock;
  for (let i = -half; i <= half; i++) {
    const q = Math.abs(i - lean * (1 - Math.abs(i) / half)) / half, rough = (noise((x + i) / 5, k, 41) - 0.5) * tall * 0.2 + (noise((x + i) / 2, k, 42) - 0.5) * 3, top = Math.max(0, Math.pow(clamp(1 - q), tall > 48 ? 1.12 : 0.96) * tall + rough * Math.min(1, (1 - q) * 3)), foot = (noise((x + i) / 6, k, 43) - 0.5) * 6;
    for (let j = Math.round(foot); j <= top; j++) {
      const up = j / tall, X = Math.round(x + i), Y = Math.round(y - j), ridge = lean * (1 - up * 0.3) + (noise(Y / 6, k, 44) - 0.5) * wide * 0.26 * (1.1 - up), side = i - ridge, span = Math.max(3, half * (1.04 - up)), slope = clamp(1 - Math.abs(side) / span), gully = noise((X + Y * 0.6 * Math.sign(side)) / 4.5, Y / 13, k + 45);
      let c = pick(hue, clamp((side < 0 ? 0.66 : 0.3) + (gully - 0.5) * 0.75 + up * 0.14), X, Y, 0.5);
      if (up > cap + (noise(X / 4, k, 46) - 0.5) * 0.26 + (gully - 0.5) * 0.3) c = pick(P.snow, clamp((side < 0 ? 0.82 : 0.3) + (gully - 0.5) * 0.4), X, Y, 0.4);
      else if (up < 0.17 + (gully - 0.5) * 0.22) c = pick(P.earth, clamp((side < 0 ? 0.42 : 0.12) + gully * 0.45), X, Y); // a brown foot, so that it stands off the grass
      s.put(X, Y, c, clamp(46 + slope * tall * 2.6 + (gully - 0.5) * 34, 0, 255));
    }
  }
}
// a very small kit for drawing buildings front-on
function box(s: Slab, x: number, y: number, w: number, h: number, r: RGB[], k: number) { // stone wall, y is its foot
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const row = (j / 4) | 0, joint = j % 4 === 0 || (i + (row % 2) * 4) % 8 === 0, t = clamp(0.62 + (hash((i + (row % 2) * 4) >> 3, row, k) - 0.5) * 0.5 - (joint ? 0.3 : 0) + (j / h) * 0.18 - (i / w) * 0.16); s.put(x + i, y - j, pick(r, t, x + i, y - j, 0.2), 120 + (joint ? 0 : 14)); }
}
function roof(s: Slab, x: number, y: number, w: number, h: number, r: RGB[], k: number) { // gable, y is the eaves
  for (let j = 0; j < h; j++) { const inset = Math.round((j / h) * w * 0.3); for (let i = inset - 2; i < w - inset + 2; i++) { const t = clamp(0.55 - (j % 3 === 0 ? 0.3 : 0) + (hash((i + ((j / 3) | 0) * 2) >> 2, (j / 3) | 0, k) - 0.5) * 0.35 + (j / h) * 0.28); s.put(x + i, y - j, pick(r, t, x + i, y - j, 0.2), 150 + j * 5); } }
}
function windowAt(s: Slab, x: number, y: number, w = 2, h = 3) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) s.put(x + i, y - j, hex('3a3440'), 110, WINDOW); }
function spire(s: Slab, x: number, y: number, w: number, h: number, r: RGB[]) { for (let j = 0; j < h; j++) { const half = (w / 2) * (1 - j / h); for (let i = -Math.ceil(half); i <= half; i++) s.put(Math.round(x + i), y - j, pick(r, clamp(0.7 - ((i + half) / (2 * half + 1)) * 0.55 + (j % 3 === 0 ? -0.12 : 0)), x + i, y - j, 0.2), clamp(200 - Math.abs(i) * 16, 0, 255)); } }
const cone = (s: Slab, x: number, y: number, w: number, wall: number, top: number, r: RGB[], k: number) => { box(s, x, y, w, wall, P.stone, k); spire(s, x + w / 2 - 0.5, y - wall, w + 5, top, r); windowAt(s, x + (w >> 1) - 1, y - wall + 6); };
function flag(s: Slab, x: number, y: number) { for (let j = 0; j < 10; j++) s.put(x, y - j, WOOD[0], 200); for (let j = 0; j < 4; j++) for (let i = 1; i < 8 - j; i++) s.put(x + i, y - 9 + j, hex('d23b33'), 210, LEAF); }
function settlement(s: Slab, e: (typeof ENTRANCES)[number]) {
  const x = e.x * A, y = (e.y + e.h) * A - 4, k = e.id * 17; if (x > s.x0 + SIDE + 20 || x + 96 < s.x0 - 20 || y - 130 > s.y0 + SIDE || y + 10 < s.y0) return; s.shadow(x + 50, y - 1, 50, 7, 0.6);
  const kind = TOWNS[e.id]?.kind; if (!kind && TOWNS[e.id]) {
    for (let i = 0; i < 7; i++) { const back = i % 2, hx = x + 4 + i * 12.5, w = 15 + ((hash(k, i, 3) * 4) | 0), hy = y - (back ? 18 : 10) - ((hash(k, i, 4) * 4) | 0); box(s, Math.round(hx), hy, w, 11, P.wall, k + i); windowAt(s, Math.round(hx) + 3, hy - 4); windowAt(s, Math.round(hx) + w - 6, hy - 4); roof(s, Math.round(hx), hy - 11, w, 10 + (i % 3), hash(k, i, 5) > 0.3 ? P.roof : P.earth, k + i); }
    const mid = x + 40; cone(s, mid + 4, y - 12, 9, 26, 15, P.roof, k); box(s, x + 2, y, 92, 12, P.stone, k); for (let i = 0; i < 92; i += 6) for (let j = 0; j < 3; j++) for (let q = 0; q < 3; q++) s.put(x + 2 + i + q, y - 12 - j, P.stone[3 - (j ? 0 : 1)], 170);
    cone(s, x, y, 11, 17, 11, P.roof, k + 1); cone(s, x + 85, y, 11, 17, 11, P.roof, k + 2); for (let j = 0; j < 10; j++) for (let i = 0; i < 9; i++) if (j < 7 || Math.abs(i - 4) < 3) s.put(mid + 4 + i, y - j, i % 3 ? P.wood[1] : P.wood[0], 60);
  } else if (kind === 'cathedral') {
    box(s, x + 18, y - 4, 62, 34, P.stone, k); roof(s, x + 16, y - 38, 66, 20, P.lead, k); for (let i = 0; i < 5; i++) windowAt(s, x + 24 + i * 12, y - 16, 3, 9);
    cone(s, x + 12, y, 16, 50, 34, P.lead, k + 1); cone(s, x + 70, y, 16, 50, 34, P.lead, k + 2); box(s, x + 34, y, 30, 40, P.stone, k + 3); spire(s, x + 48.5, y - 40, 32, 18, P.lead);
    for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const d = Math.hypot(i, j); if (d < 6.4) s.put(x + 49 + i, y - 28 + j, d > 5 || Math.abs(i) === Math.abs(j) ? P.stone[0] : hex(i * j > 0 ? '51648f' : '8f4a52'), 120, d > 5 ? 0 : WINDOW); } for (let j = 0; j < 15; j++) for (let i = 0; i < 10; i++) if (j < 10 || Math.abs(i - 4.5) < 15 - j) s.put(x + 44 + i, y - j, P.wood[i % 3 ? 1 : 0], 50);
  } else if (!kind) { // the mouth of a dungeon: a stone arch in the side of a crag
    peak(s, x + 48, y - 3, 96, 54, k); box(s, x + 30, y, 36, 34, P.stone, k); box(s, x + 26, y - 34, 44, 6, P.stone, k + 1); for (let j = 0; j < 27; j++) for (let i = 0; i < 18; i++) if (j < 19 || Math.abs(i - 8.5) < 27 - j) s.put(x + 39 + i, y - j, hex(j < 3 ? '3a2430' : j < 9 ? '20141e' : '0e0a12'), 10); for (const i of [23, 70]) { box(s, x + i, y, 5, 12, P.stone, k + i); for (let j = 0; j < 7; j++) for (let q = 0; q < 5 - (j >> 1); q++) s.put(x + i + (j >> 2) + q, y - 13 - j, hex(j < 3 ? 'ffd36a' : 'ff8a32'), 200, WINDOW); }
  } else {
    const was = P; if (kind === 'fortress') P = { ...P, stone: ramp('1f1c28', '2e2938', '403a4c', '554d62'), roof: ramp('2a1220', '431b2c', '61283c', '843c50') };
    box(s, x + 22, y - 14, 54, 46, P.stone, k); for (let i = 0; i < 54; i += 8) box(s, x + 22 + i, y - 60, 5, 4, P.stone, k); for (let i = 0; i < 4; i++) windowAt(s, x + 30 + i * 12, y - 42, 3, 5); cone(s, x + 14, y - 10, 14, 58, 24, P.roof, k); cone(s, x + 70, y - 10, 14, 58, 24, P.roof, k + 1); box(s, x + 2, y, 92, 22, P.stone, k + 2); for (let i = 0; i < 92; i += 8) box(s, x + 2 + i, y - 22, 5, 4, P.stone, k + 3);
    cone(s, x, y, 16, 30, 20, P.roof, k + 4); cone(s, x + 80, y, 16, 30, 20, P.roof, k + 5); for (let j = 0; j < 17; j++) for (let i = 0; i < 14; i++) if (j < 11 || Math.abs(i - 6.5) < 18 - j) s.put(x + 42 + i, y - j, P.wood[i % 3 ? 1 : 0], 50); flag(s, x + 21, y - 90); flag(s, x + 77, y - 90); P = was;
  }
}
/** Distance to the shore in original pixels, positive on land, for a dot of the painting. */
export function coast(water?: Mask): Field { if (water) wet = water; if (shoreOf !== ISLE) { shore = shores.get(ISLE) ?? null; if (!shore) shores.set(ISLE, (shore = fieldOf(ISLE, (t, x, y) => wet!(t, x, y) < 128, 3, true))); shoreOf = ISLE; } return shore!; }
export interface Tree { x: number; y: number; pine: boolean; n: number }
/** The trees that belong to one tile, in dots. Every look plants them in the same places. */
export function treesOn(i: number, j: number, f: Field): Tree[] {
  const kind = cellKind(i, j), t = tileAt(ISLE, i, j), out: Tree[] = []; if (ENTRANCES.some((e) => j === e.y + e.h && i >= e.x && i < e.x + e.w)) return out; // the way up to a gate is kept clear
  // in the Realm the colours grow in groves, and the toadstools in rings of their own
  const sort = (x: number, y: number, n: number) => { if (!LAND) return n; if (noise(x / 105, y / 85, 66) > 0.7 && n % 5 < 3) return 10 + (n & 1); const hue = noise(x / 330, y / 260, 67) + (n / 12 - 0.5) * 0.3; return [0, 3, 6][n % 3] + (hue < 0.4 ? 2 : hue < 0.62 ? 0 : 1); };
  if (kind === FOREST) for (let k = 0; k < 7; k++) {
    const x = i * A + ((k % 3) + 0.5 + (hash(i * 9 + k, j, 60) - 0.5) * 0.8) * 16 + (k > 5 ? 8 : 0), y = j * A + (((k / 3) | 0) + 0.75 + (hash(i * 9 + k, j, 61) - 0.5) * 0.6) * 17; if (f.get(x, y) < 3.5) continue;
    out.push({ x, y, pine: noise(x / 160, y / 160, 62) + (t === 145 || t === 146 || t === 149 ? 0.25 : 0) + (hash(i, j * 7 + k, 63) - 0.5) * 0.25 > 0.62, n: sort(x, y, (hash(i * 7 + k, j, 64) * 12) | 0) });
  } else if (kind === 1 && hash(i, j, 75) < 0.055 && f.get(i * A + 24, j * A + 40) > 9) out.push({ x: i * A + 24, y: j * A + 40, pine: false, n: LAND && hash(i, j, 77) < 0.3 ? 10 + (i & 1) : sort(i * A, j * A, (hash(i, j, 76) * 12) | 0) });
  return out;
}
/** Some rows of dots of bare country. Flat means that something else will stand on it: no cliffs are drawn, and the light is told nothing. */
function rows(s: Slab, f: Field, flat: boolean, from: number, to: number) {
  let inland = 0; // how far along the row the shore cannot matter: the distance to it changes by at most a third from one dot to the next
  for (let y = from; y < to; y++) for (let x = s.x0; x < s.x0 + SIDE; x++) {
    let d = 99; if (x === s.x0) inland = x; if (x >= inland) { d = f.get(x, y); if (d > 10) inland = x + Math.floor((d - 10) * 2.5); else d += (noise(x / 7, y / 7, 50) - 0.5) * 1.1; }
    if (d <= 0) { if (flat) s.put(x, y, pick(P.sand, clamp(0.4 + d / 22 + (noise(x / 9, y / 7, 53) - 0.5) * 0.4), x, y)); else s.put(x, y, hex('2a5a86'), 0, 0, 128 + clamp(-d / 16) * 127); continue; }
    const south = d < 7 ? f.get(x, y - 6) - f.get(x, y + 6) : 0; // water lies below: show the cliff face
    if (!flat && south > 1.2 && d < 4.4) { const crack = noise(x / 3, y / 11, 51); if (d > 3.5) s.put(x, y, P.grass[4], 110); else s.put(x, y, pick(P.cliff, clamp(0.12 + (d / 4) * 0.62 + (crack - 0.5) * 0.8), x, y, 0.5), 40 + d * 16 + crack * 30); continue; }
    if (flat && south > 1.3 && d > 0.6) { s.put(x, y, sward(x, y, 0.05)); continue; } // the top of a bank is grass to its edge
    if (d < 5 && d < 2.6 + noise(x / 30, y / 30, 52) * 2.4) { s.put(x, y, pick(P.sand, clamp(d / 5 + 0.12 + (noise(x / 5, y / 4, 53) - 0.5) * 0.4), x, y), 26 + d * 4); continue; }
    const bog = amount(SWAMP, x, y);
    if (bog > 0) { const q = bog + (noise(x / 12, y / 10, 54) - 0.5) * 0.7; if (q > 0.45) { const pool = noise(x / 19, y / 11, 55) * 0.7 + noise(x / 7, y / 5, 56) * 0.3; if (pool > 0.61 && q > 0.6) s.put(x, y, P.pool, 0, 0, 166 + clamp((pool - 0.61) * 5) * 24); else s.put(x, y, pick(P.bog, clamp(0.5 + (noise(x / 8, y / 5, 57) - 0.5) * 1.1 - clamp((pool - 0.48) * 4) * 0.4), x, y), 40 + noise(x / 5, y / 4, 58) * 26, MIST); continue; } }
    const bias = -0.16 * amount(FOREST, x, y) - 0.05 * amount(MOUNTAIN, x, y) + (d < 9 ? 0.07 : 0); if (flat) s.put(x, y, sward(x, y, bias)); else grass(s, x, y, bias);
  }
}
const strew = (s: Slab, f: Field) => scatter(s, (x, y) => f.get(x, y) > 6 && amount(SWAMP, x, y) < 0.2 && amount(FOREST, x, y) < 0.7);
/** Paint a square of Landor with all that stands on it. */
function paintLand(s: Slab, water: Mask) { P = PAINTS[LAND]; paint(s, water); P = LANDOR; }
function paint(s: Slab, water: Mask) {
  const f = coast(water), wood = woodsOf(LAND); rows(s, f, false, s.y0, s.y0 + SIDE); strew(s, f);
  // everything that stands up, painted from the back forward
  const things: { y: number; go: () => void }[] = [], x1 = Math.floor(s.x0 / A), y1 = Math.floor(s.y0 / A);
  for (let j = y1 - 1; j <= y1 + SPAN + 2; j++) for (let i = x1 - 2; i <= x1 + SPAN + 1; i++) {
    const kind = cellKind(i, j);
    for (const { x, y, pine, n } of treesOn(i, j, f)) things.push({ y, go: () => { s.shadow(x + 1, y - 1, 11, 5, 0.6); stamp(s, wood[pine ? 12 + (n % 6) : n], x, y); } });
    if (kind === MOUNTAIN) {
      let near = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (cellKind(i + a, j + b) === MOUNTAIN) near += Math.abs(a) + Math.abs(b) < 3 ? 1 : 0.4; const big = clamp((near - 3) / 12);
      for (let k = 0; k < (big > 0.35 ? 2 : 1); k++) { const y = j * A + (k ? 24 : 43) + (hash(i, j, 65 + k) - 0.5) * 8, x = i * A + (k ? 4 : 24) + (hash(i, j, 67 + k) - 0.5) * 14, n = i * 131 + j * 17 + k; if (f.get(x, y) < 2) continue; things.push({ y, go: () => peak(s, Math.round(x), Math.round(y), 48 + big * 26 + hash(n, 2) * 10, 38 + big * 31 + hash(n, 3) * 11, n) }); }
    }
    if (kind === SWAMP) for (let k = 0; k < 4; k++) { const x = Math.round((i + hash(i, j * 5 + k, 70)) * A), y = Math.round((j + hash(i, j * 5 + k, 71)) * A), r = hash(i, j * 5 + k, 72); things.push({ y, go: () => { if (r < 0.16) { for (let q = 0; q < 20; q++) { s.put(x, y - q, P.wood[1], 90); s.put(x + 1, y - q, P.wood[0], 70); } for (const [q, d] of [[9, 1], [13, -1], [17, 1]]) for (let a = 0; a < 6; a++) s.put(x + d * a, y - q - (a >> 1), P.wood[1], 90); } else for (let a = -3; a <= 3; a++) for (let q = 0; q < 6 + ((hash(a, k, 73) * 6) | 0); q++) s.put(x + a * 2 + ((q * a) >> 4), y - q, P.bog[q > 7 ? 3 : 2], 80, LEAF); } }); }
  }
  for (const e of ENTRANCES) things.push({ y: (e.y + e.h) * A - 4, go: () => settlement(s, e) });
  for (const t of things.sort((a, b) => a.y - b.y)) t.go();
}

// ---- the towns ------------------------------------------------------------------------------------
type Ink = (tile: number, x: number, y: number) => RGB; // colour of a dot in the original tile, enlarged and smoothed
const has = (t: number, ...r: number[][]) => r.some(([a, b]) => t >= a && t <= (b ?? a));
interface TownArt { water: Field; dirt: Field }
const towns = new Map<number, TownArt>();
export const FLOOR: Record<number, [RGB[], RGB]> = { 86: [ramp('4f8f86', '5b9e94', '69aca0'), hex('3f766f')], 87: [ramp('4f8f86', '5b9e94', '69aca0'), hex('3f766f')], 88: [ramp('b9822f', 'c9933b', 'd8a64a'), hex('94641f')], 89: [ramp('7a4350', '8a505b', '995f68'), hex('5b303c')], 90: [ramp('8a5d3b', '9a6b46', 'aa7a52'), hex('6b4529')], 96: [ramp('2f5f7c', '3a6d8a', '487c98'), hex('24495f')], 97: [ramp('2f5f7c', '3a6d8a', '487c98'), hex('24495f')] };
function paintTown(s: Slab, id: number, m: Grid, cell: (x: number, y: number) => number, water: Mask, ink: Ink) {
  let art = towns.get(id); const brown = (t: number, x: number, y: number) => { const c = ink(t, x * 3 + 1, y * 3 + 1); return c[0] > 130 && c[1] < 125 && c[2] < 90; };
  if (!art) towns.set(id, (art = { water: fieldOf(m, (t, x, y) => water(t, x, y) > 127, 2, false), dirt: fieldOf(m, (t, x, y) => has(t, [160, 163]) || (has(t, [98, 119]) && brown(t, x, y)), 3, false) }));
  const signs = new Map<number, [Board, number] | null>(); // the board on a square, and how far along it the square begins
  const wallish = (x: number, y: number) => { const a = Math.floor(x / A), b = Math.floor(y / A); if (!inside(m, a, b)) return false; const t = cell(a, b); if (!has(t, [0, 15], [51, 56], [57, 64], [67, 68], [71, 78], [84, 85])) return false; const c = ink(t, x - a * A, y - b * A); return !(c[1] > c[0] && c[1] > c[2]) && c[0] > 90; };
  for (let y = s.y0; y < s.y0 + SIDE; y++) for (let x = s.x0; x < s.x0 + SIDE; x++) {
    const cx = Math.floor(x / A), cy = Math.floor(y / A), on = inside(m, cx, cy), t = on ? cell(cx, cy) : 124, lx = x - cx * A, ly = y - cy * A, c = ink(t, lx, ly), green = c[1] > c[0] && c[1] > c[2]; let lit = true;
    if (has(t, [182, 186])) { // cobbled street
      const row = Math.floor(y / 9), gx = x + (row % 2) * 6 + Math.floor(noise(row, 3, 80) * 3), sx = ((gx % 12) + 12) % 12, sy = ((y % 9) + 9) % 9, gap = sx < 1 || sy < 1, id2 = hash(Math.floor(gx / 12), row, 81), edge = Math.min(sx - 1, 11 - sx, (sy - 1) * 1.3, (8 - sy) * 1.3);
      s.put(x, y, gap ? hex('5a4238') : pick(ramp('8d6455', '9c7262', 'ac8170', 'bb917e'), clamp(0.2 + id2 * 0.6 + (edge < 1 ? -0.14 : 0.04) + (noise(x / 3, y / 3, 82) - 0.5) * 0.3), x, y, 0.3), gap ? 20 : 34 + Math.min(edge, 3) * 9);
    } else if (FLOOR[t]) {
      const [r, line] = FLOOR[t], q = t === 90 ? 48 : 24, fx = x % q, fy = y % (t === 90 ? 8 : 24), seam = t === 90 ? fy === 0 || (x + (Math.floor(y / 8) % 3) * 16) % 48 === 0 : fx === 0 || fy === 0, alt = t === 90 ? hash(Math.floor((x + (Math.floor(y / 8) % 3) * 16) / 48), Math.floor(y / 8), 83) : ((Math.floor(x / 24) + Math.floor(y / 24)) & 1) * 0.55 + hash(Math.floor(x / 24), Math.floor(y / 24), 84) * 0.3, dia = t !== 90 && Math.abs(fx - 12) + Math.abs(fy - 12) < 5;
      s.put(x, y, seam ? line : dia ? pick(r, 0.92, x, y, 0.1) : pick(r, clamp(0.08 + alt + (noise(x / 9, y / (t === 90 ? 1.5 : 9), 85) - 0.5) * 0.4), x, y, 0.25), seam ? 40 : 50, INDOORS);
    } else if (has(t, [0, 15], [70, 78])) { // town walls seen from above
      const v = c[0] < 60 ? 0 : c[0] < 165 ? 1 : 2, row = Math.floor(y / 8), joint = y % 8 === 0 || (x + (row % 2) * 8) % 16 === 0; s.put(x, y, v ? pick(STONE, clamp((v === 2 ? 0.78 : 0.42) - (joint ? 0.22 : 0) + (hash(Math.floor((x + (row % 2) * 8) / 16), row, 86) - 0.5) * 0.24), x, y, 0.3) : hex('37303c'), v === 2 ? 190 : v ? 150 : 60);
    } else if (has(t, [51, 56], [67, 68], [84, 85])) { // counters
      const v = c[0] < 60 && c[1] < 60 ? 0 : c[2] > c[1] + 12 ? 2 : 1; s.put(x, y, v === 2 ? pick(ramp('8a5a38', '9a6842', 'a9774e'), clamp(0.5 + (noise(x / 17, y / 2, 87) - 0.5) * 1.2), x, y, 0.3) : v ? WOOD[1] : hex('2c1c14'), v === 2 ? 130 : v ? 160 : 40, INDOORS);
    } else if (has(t, [126, 159], [170, 173], [175, 181])) { // the word signs, each a board across three squares
      let b = signs.get(cy * m.w + cx); if (b === undefined) { b = null; for (let i = 0; i < 3 && !b; i++) { const word = cx >= i && wordAt(cell(cx - i, cy)); if (word) b = [plate(word, A, styleOf(id).cloth[0]), i * A]; } signs.set(cy * m.w + cx, b); }
      if (b) { const p = ly * b[0].w + b[1] + lx; s.put(x, y, [b[0].col[p * 4], b[0].col[p * 4 + 1], b[0].col[p * 4 + 2]], b[0].high[p], INDOORS); } else s.put(x, y, c, 100, INDOORS);
    } else if (t < 0 || has(t, [16, 48], [28], [49, 50], [57, 66], [79], [98, 125], [160, 169], [174])) {
      const w = art.water.get(x, y) + (noise(x / 7, y / 7, 89) - 0.5) * 1.1, e = art.dirt.get(x, y) + (noise(x / 8, y / 8, 90) - 0.5) * 2.4;
      if (on && has(t, [57, 64]) && !green && !(c[0] > 100 && c[2] < 100)) { const v = c[0] < 60 ? 0 : c[0] > 200 ? 2 : 1; s.put(x, y, v ? pick(STONE, v === 2 ? 0.95 : 0.55, x, y, 0.3) : hex('2c3a24'), v ? 170 : 40); continue; }
      if (on && w > 0) { s.put(x, y, hex('2a5a86'), 0, 0, 128 + clamp(w / 16) * 127); lit = false; } else if (on && w > -2.4) s.put(x, y, pick(SAND, clamp(0.5 - w / 6 + (noise(x / 5, y / 4, 53) - 0.5) * 0.4), x, y), 30); else if (on && e > 0) s.put(x, y, pick(DIRT, clamp(0.5 + (noise(x / 13, y / 11, 91) - 0.5) * 0.8 + (noise(x / 3, y / 3, 92) - 0.5) * 0.35 - (e < 1.2 ? 0.2 : 0)), x, y), 36 + noise(x / 4, y / 4, 93) * 14); else grass(s, x, y);
    } else s.put(x, y, c, 60 + (c[0] + c[1] + c[2]) / 8);
    if (lit && !wallish(x, y) && (wallish(x - 5, y - 6) || wallish(x - 2, y - 3))) s.dim(x, y, 0.66);
    if (!on) s.dim(x, y, 0.62);
  }
  const plain = (x: number, y: number) => { const a = Math.floor(x / A), b = Math.floor(y / A); return inside(m, a, b) && has(cell(a, b), [123, 125]) && art!.dirt.get(x, y) < -2; };
  scatter(s, (x, y) => plain(x, y) && plain(x + 3, y + 3) && plain(x - 3, y - 3));
  const x1 = Math.floor(s.x0 / A), y1 = Math.floor(s.y0 / A);
  for (let j = y1 - 1; j <= y1 + SPAN; j++) for (let i = x1 - 1; i <= x1 + SPAN; i++) if (inside(m, i, j) && has(cell(i, j), [28], [49, 50], [65, 66], [79], [120], [122])) { const n = (hash(i, j, 95) * 12) | 0, x = i * A + 24 + (hash(i, j, 96) - 0.5) * 8, y = j * A + 41; s.shadow(x + 2, y - 2, 14, 6, 0.6); stamp(s, woodsOf(0)[n], x, y); }
}

// ---- enlarging the original sprites -----------------------------------------------------------------
/** Scale3x: triples a sheet of 16-dot sprites, rounding the stair-steps without inventing colours. */
export function triple(img: HTMLImageElement): HTMLCanvasElement {
  const w = img.naturalWidth, h = img.naturalHeight, a = document.createElement('canvas'); a.width = w; a.height = h; const g = a.getContext('2d')!; g.drawImage(img, 0, 0); const src = new Uint32Array(g.getImageData(0, 0, w, h).data.buffer), out = document.createElement('canvas'); out.width = w * 3; out.height = h * 3; const o = out.getContext('2d')!, d = o.createImageData(w * 3, h * 3), dst = new Uint32Array(d.data.buffer);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = x & ~15, Y = y & ~15, p = (i: number, j: number) => src[clamp(y + j, Y, Math.min(h - 1, Y + 15)) * w + clamp(x + i, X, X + 15)], A1 = p(-1, -1), B = p(0, -1), C = p(1, -1), D = p(-1, 0), E = p(0, 0), F = p(1, 0), G = p(-1, 1), H = p(0, 1), I = p(1, 1); let r = [E, E, E, E, E, E, E, E, E];
    if (B !== H && D !== F) r = [D === B ? D : E, (D === B && E !== C) || (B === F && E !== A1) ? B : E, B === F ? F : E, (D === B && E !== G) || (D === H && E !== A1) ? D : E, E, (B === F && E !== I) || (H === F && E !== C) ? F : E, D === H ? D : E, (D === H && E !== I) || (H === F && E !== G) ? H : E, H === F ? F : E];
    for (let k = 0; k < 9; k++) dst[(y * 3 + ((k / 3) | 0)) * w * 3 + x * 3 + (k % 3)] = r[k];
  }
  o.putImageData(d, 0, 0); return out;
}
/** Give enlarged characters soft shading: light on upper edges, shade below, a little texture. */
export function model(c: HTMLCanvasElement): HTMLCanvasElement {
  const g = c.getContext('2d')!, w = c.width, h = c.height, d = g.getImageData(0, 0, w, h), a = d.data, s = a.slice(), lum = (i: number) => s[i] + s[i + 1] + s[i + 2];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (!s[i + 3] || lum(i) < 60) { if (s[i + 3]) { a[i] = 26; a[i + 1] = 17; a[i + 2] = 24; } continue; } const cy = y % A, up = cy > 0 ? i - w * 4 : i, down = cy < A - 1 ? i + w * 4 : i, left = x % A ? i - 4 : i; let f = 1.02 - (cy / A - 0.5) * 0.18; if (lum(up) < 60 || !s[up + 3]) f += 0.17; if (lum(left) < 60 || !s[left + 3]) f += 0.08; if (lum(down) < 60 || !s[down + 3]) f -= 0.2; f += (hash(x >> 1, y >> 1, 99) - 0.5) * 0.09; const m = lum(i) / 3; for (let k = 0; k < 3; k++) a[i + k] = mix(m, s[i + k], 0.86) * f; }
  g.putImageData(d, 0, 0); return c;
}

// ---- keeping finished squares -------------------------------------------------------------------------
export const isleMask = (stuff: HTMLCanvasElement): Mask => { const d = stuff.getContext('2d')!.getImageData(0, 0, stuff.width, stuff.height).data; return (n, x, y) => d[(((n >> 4) * 16 + y) * 256 + (n % 16) * 16 + x) * 4]; };
export interface Square { col: HTMLCanvasElement; mat: HTMLCanvasElement; used: number; /** A town painted before the lettering of its signs had come. */ plain: boolean }
/** The colours of a square of bare ground, for the 3D look to stand things on. A few rows at each call. */
export function* ground(cx: number, cy: number): Generator<void, Uint8ClampedArray> {
  const s = new Slab(cx, cy), f = coast(), mine = PAINTS[LAND], work = (go: () => void) => { P = mine; go(); P = LANDOR; };
  for (let y = s.y0; y < s.y0 + SIDE; y += 12) { work(() => rows(s, f, true, y, y + 12)); yield; } return s.col;
}
export class Painter {
  private done = new Map<string, Square>(); private water: { isle: Mask; town: Mask }; private ink: Ink;
  constructor(isleStuff: HTMLCanvasElement, townStuff: HTMLCanvasElement, townBig: HTMLCanvasElement) {
    const read = (c: HTMLCanvasElement) => c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data, a = read(isleStuff), b = read(townStuff), t = read(townBig), red = (d: Uint8ClampedArray): Mask => (n, x, y) => d[(((n >> 4) * 16 + y) * 256 + (n % 16) * 16 + x) * 4];
    void letters(); this.water = { isle: red(a), town: red(b) }; this.ink = (n, x, y) => { const i = (((n >> 4) * A + y) * 768 + (n % 16) * A + x) * 4; return [t[i], t[i + 1], t[i + 2]]; };
  }
  /** A finished square, or null if there is no time left to paint one this frame. */
  get(town: number, cx: number, cy: number, until: number, m: Grid, cell: (x: number, y: number) => number): Square | null {
    const key = `${town},${cx},${cy}`, had = this.done.get(key); if (had && !(had.plain && lettered())) { had.used = performance.now(); return had; } if (performance.now() > until) return had ?? null;
    const s = new Slab(cx, cy); if (town > 0) paintTown(s, town, m, cell, this.water.town, this.ink); else paintLand(s, this.water.isle);
    const make = (d: Uint8ClampedArray) => { const c = document.createElement('canvas'); c.width = c.height = SIDE; c.getContext('2d')!.putImageData(new ImageData(d as Uint8ClampedArray<ArrayBuffer>, SIDE, SIDE), 0, 0); return c; }, sq = { col: make(s.col), mat: make(s.mat), used: performance.now(), plain: town > 0 && !lettered() }; this.done.set(key, sq);
    if (this.done.size > 64) { const old = [...this.done].sort((p, q) => p[1].used - q[1].used)[0]; this.done.delete(old[0]); } return sq;
  }
}
