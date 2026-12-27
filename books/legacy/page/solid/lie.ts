// The lie of the open lands. The original's map is flat; heights are invented, and nothing else is: where water, wood, desert, bog and rock begin is read off the original's own squares,
// down to the dots of the characters on them, so that the ragged two-square steps of its coasts and woods stay (docs/distinctives.md, 5). They are rounded by less than a square.
// Whatever the rules will not let the hero stand on, open water and the mountains, drops away or rises in broken rock. No drawing here (test/solid.test.ts).
import type { Art } from '../screen.ts';
import { shown } from '../../src/land.ts';
import { clamp, ease, hash, lerp, noise } from './kit.ts';

export const FROM = 64, SIDE = 128, PER = 4, N = SIDE * PER;
const GREEN = 5, BLUE = 6, YELLOW = 7, BROWN = 9, BLACK = 0;
/** Coasts with rock behind them, and those with wood. The others are grass. */
const ROCKY = new Set([55, 56, 57, 58, 73, 74, 75, 76, 87, 88, 89]), WOODY = new Set([77, 78, 79, 80, 81, 82, 83, 84, 90]);
const range = (c: number, a: number, b: number) => c >= a && c <= b;
export type Kind = 'town' | 'castle' | 'museum' | 'cave' | 'fortress' | 'gate';
export interface Mark { kind: Kind; x: number; y: number }
const MARKS: Record<number, Kind> = { 159: 'town', 163: 'castle', 167: 'museum', 171: 'cave', 175: 'fortress', 179: 'gate' };
/** How deep the water lies below the grass. */
export const WATER = -0.4;

export class Lie {
  readonly land: number; /** 0 to 1 at four spots to a square each way: open water, wood, rock of any kind, sand, bog, and rock that stops you. */ readonly water = new Float32Array(N * N); readonly wood = new Float32Array(N * N); readonly rock = new Float32Array(N * N); readonly sand = new Float32Array(N * N); readonly bog = new Float32Array(N * N); readonly core = new Float32Array(N * N); /** The same water, spread wide: how far out it is. */ readonly open: Float32Array; readonly deep: Float32Array; readonly marks: Mark[] = []; readonly specks: [number, number][] = [];
  constructor(tiles: Art, land: number) {
    this.land = land; const seen = new Map<number, Float32Array[]>();
    for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
      const c = shown(land, FROM + x, FROM + y); if (MARKS[c]) this.marks.push({ kind: MARKS[c], x: FROM + x, y: FROM + y }); if (c === 146) this.specks.push([FROM + x + 0.5, FROM + y + 0.5]);
      let six = seen.get(c); if (!six) seen.set(c, (six = square(tiles, c))); const to = [this.water, this.wood, this.rock, this.sand, this.bog, this.core]; six.forEach((s, k) => { for (let j = 0; j < PER; j++) for (let i = 0; i < PER; i++) to[k][(y * PER + j) * N + x * PER + i] = s[j * PER + i]; });
    }
    this.open = this.water.slice(); for (const f of [this.water, this.wood, this.rock, this.sand, this.bog]) soften(f, 1, 1); soften(this.core, 1, 1); soften(this.open, 5, 2); this.deep = this.core.slice(); soften(this.deep, 5, 2);
  }
  /** One of these at a place in the world's own squares; beyond the map all is open water. */
  at(f: Float32Array, x: number, z: number): number { const u = (x - FROM) * PER - 0.5, v = (z - FROM) * PER - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, g = (p: number, q: number) => (p < 0 || q < 0 || p >= N || q >= N ? (f === this.water || f === this.open ? 1 : 0) : f[q * N + p]); return lerp(lerp(g(i, j), g(i + 1, j), a), lerp(g(i, j + 1), g(i + 1, j + 1), a), b); }
  /** What the last `height` found: how much rock there is, and how near a cleft in it. */ rocky = 0; cleft = 0;
  height(x: number, z: number): number {
    const ragged = (noise(x * 2.3, z * 2.3, 11) - 0.5) * 0.16, tooth = (noise(x * 3.9, z * 3.9, 15) - 0.5) * 0.34, w = this.at(this.water, x, z) + (noise(x * 1.25, z * 1.25, 14) - 0.5) * 0.2 + ragged * 0.9 + tooth; this.rocky = 0; this.cleft = 0; if (w > 0.86) return -1.3;
    const shore = 1 - ease(0.54, 0.7, w); let h = lerp(-1.3, 0, shore); const swell = (noise(x / 5.5, z / 5.5, 12) - 0.5) * 0.34 + (noise(x / 2.2, z / 2.2, 13) - 0.5) * 0.1; h += swell * shore * (1 - ease(0.05, 0.4, w));
    const bog = this.at(this.bog, x, z); h -= bog * 0.1 * shore; const all = this.at(this.rock, x, z); if (all < 0.03) return h; const core = this.at(this.core, x, z) + ragged * 0.5, on = ease(0.28, 0.52, core), rim = ease(0.25, 0.7, all) * (1 - on);
    if (rim > 0.01) { const s = slab(x, z, 1.35, 21); h += rim * (0.1 + 0.34 * s.high) * (s.cleft < 0.12 ? 0.4 : 1); this.rocky = rim; this.cleft = s.cleft; }
    if (on > 0) { const s = slab(x, z, 2.5, 22), t = slab(x + 7, z + 3, 1.15, 23), inner = this.at(this.deep, x, z), top = 1.05 + 1.15 * s.high + 1.5 * ease(0.35, 1, inner), v = (top + s.tilt * 0.62 + (t.high - 0.5) * 0.34) * (s.cleft < 0.1 ? 0.62 : 1); h += on * v; this.rocky = Math.max(this.rocky, on); this.cleft = Math.min(s.cleft, t.cleft + 0.05); }
    return h;
  }
  /** Whoever stands on the very squares of a small building is drawn before its door, not inside it: the rules let the two overlap. A picture only. */
  before(x: number, z: number): number { for (const m of this.marks) { const a = Math.abs(x - m.x - 1), d = z - m.y - 1; const out = m.kind === 'museum' ? 1.75 : m.kind === 'town' ? 1.6 : 1.15; if (a > 1.5 || d < -1 || d > out) continue; const k = clamp((1.5 - a) / 0.8), s = clamp(d + 1); return z + k * (d < 0 ? out * s * s * (3 - 2 * s) : out - d); } return z; }
  /** Where feet stand: never lower than the water's edge. */
  floor(x: number, z: number) { const h = this.height(x, z), core = ease(0.3, 0.6, this.at(this.core, x, z)); if (core <= 0) return Math.max(-0.12, Math.min(0.6, h)); /* with climbing gear he goes over the mountains: on the rock, and not up to his neck in it */ const top = Math.max(h, this.height(x - 0.45, z + 0.25), this.height(x + 0.45, z + 0.25), this.height(x, z + 0.6)); return lerp(Math.max(-0.12, Math.min(0.6, h)), top + 0.04, core); }
}
/** Broken rock: slabs of uneven size, each tilted its own way, with clefts between. */
function slab(x: number, z: number, size: number, k: number): { high: number; tilt: number; cleft: number } {
  const u = x / size, v = z / size, i = Math.floor(u), j = Math.floor(v); let a = 9, b = 9, high = 0, tilt = 0; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const I = i + p, J = j + q, X = I + 0.5 + (hash(I, J, k) - 0.5) * 0.85, Z = J + 0.5 + (hash(I, J, k + 40) - 0.5) * 0.85, dx = u - X, dz = (v - Z) * 1.15, d = Math.max(Math.abs(dx + dz * 0.35), Math.abs(dz - dx * 0.35)); if (d < a) { b = a; a = d; high = hash(I, J, k + 80); tilt = dx * (hash(I, J, k + 120) - 0.5) * 2.2 + dz * (hash(I, J, k + 160) - 0.35) * 2.2; } else if (d < b) b = d; } return { high, tilt, cleft: b - a };
}
/** What one of the original's characters says about the sixteen spots of its square. */
function square(tiles: Art, c: number): Float32Array[] {
  const out = Array.from({ length: 6 }, () => new Float32Array(PER * PER)), X = (c & 15) * 8, Y = (c >> 4) * 8;
  for (let j = 0; j < PER; j++) for (let i = 0; i < PER; i++) {
    const k = j * PER + i, two = [tiles.dots[(Y + j * 2) * tiles.w + X + i * 2], tiles.dots[(Y + j * 2 + 1) * tiles.w + X + i * 2]], part = (...cs: number[]) => two.filter((d) => cs.includes(d)).length / 2, dark = part(BROWN, BLACK);
    if (range(c, 37, 52)) out[0][k] = 1; else if (range(c, 53, 92)) { out[0][k] = part(BLUE); if (ROCKY.has(c)) out[2][k] = dark * 1.2; if (WOODY.has(c)) out[1][k] = 1 - part(BLUE); }
    else if (c === 93 || c === 94) out[1][k] = 1; else if (range(c, 96, 101)) out[1][k] = clamp(dark * 1.8 + part(BLUE)); else if (c === 102 || c === 103) out[2][k] = out[5][k] = 1; else if (range(c, 104, 115)) out[2][k] = clamp(1 - part(GREEN)); else if (range(c, 116, 119)) { out[1][k] = clamp(dark * 1.4); out[2][k] = part(BROWN) * 0.8; }
    else if (range(c, 120, 125) || range(c, 130, 133)) out[3][k] = c < 122 ? 1 : clamp(part(YELLOW) * 1.6 + part(BROWN)); else if (range(c, 126, 129) || range(c, 134, 137)) { out[3][k] = part(YELLOW) * 1.5; out[1][k] = clamp(part(BLACK, GREEN) * 1.5); } else if (range(c, 138, 145)) { out[3][k] = part(YELLOW) * 1.6; out[2][k] = clamp(dark * 1.4); }
    else if (range(c, 147, 158)) { out[4][k] = 1; if (c >= 155) out[1][k] = 0.25; } else if (range(c, 163, 178)) { /* the ground round a building */ if (c >= 171 && c <= 174) out[2][k] = 0.7; if (c >= 175) out[4][k] = 0.8; }
  }
  return out;
}
/** Runs of so many spots taken together, both ways, some times over. */
function soften(f: Float32Array, r: number, times: number) { const t = new Float32Array(N); for (let n = 0; n < times; n++) for (const along of [true, false]) for (let l = 0; l < N; l++) { const at = (i: number) => (along ? l * N + i : i * N + l); for (let i = 0; i < N; i++) t[i] = f[at(i)]; let s = 0; for (let i = -r; i <= r; i++) s += t[clamp(i, 0, N - 1)]; for (let i = 0; i < N; i++) { f[at(i)] = s / (2 * r + 1); s += t[Math.min(N - 1, i + r + 1)] - t[Math.max(0, i - r)]; } } }
