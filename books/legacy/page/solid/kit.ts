// What the parts of the solid world share: numbers, noise, and a way to put faces together. The noise, and the last step from light to paper (`PRINT`), are
// Landor's (books/landor/src/mason.ts, lens3d.ts); the builder is after its src/stones.ts.
import * as T from 'three';

export type V3 = readonly [number, number, number];
/** On from one number to another by so much at the most, and then to stay there. */
export const towards = (from: number, to: number, by: number) => (from < to ? Math.min(to, from + by) : Math.max(to, from - by));
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** A number from 0 to 1 that belongs to a spot and never changes. Looks only: the game's dice are in src/dice.ts. */
export function hash(x: number, y: number, k = 0): number { let h = Math.imul(Math.floor(x) | 0, 374761393) ^ Math.imul(Math.floor(y) | 0, 668265263) ^ Math.imul(k | 0, 2147483647 ^ 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 16), 2246822519); return ((h ^ (h >>> 14)) >>> 0) / 4294967296; }
export function noise(x: number, y: number, k = 0): number { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(hash(i, j, k), hash(i + 1, j, k), u), lerp(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v); }

export const NOISE = `float hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + 1.), f.x), f.y); }`;
/** From light to paper, for a \`col\` in a shader: the curve, cool shade and warm light, and a little noise against bands. */
export const PRINT = `col = max(col, 0.); col = col * (2.1 * col + .16) / (col * (1.72 * col + .62) + .16);
  { float t = dot(col, vec3(.3, .6, .1)); col = mix(col * vec3(.94, .98, 1.09), col * vec3(1.04, 1.005, .95), smoothstep(.02, .5, t)); }
  col = clamp(col, 0., 1.); col = mix(12.92 * col, 1.055 * pow(max(col, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, col)); gl_FragColor = vec4(col + (hash2(gl_FragCoord.xy + 3.) - .5) / 255., 1.);`;

/** A colour as light, from what a painter would write. */
export const paint = (hex: number): V3 => { const c = new T.Color(hex); return [c.r, c.g, c.b]; };
export const glsl = (c: V3) => `vec3(${c.map((v) => v.toFixed(4)).join(', ')})`;

/** Faces gathered into one mesh. Every corner has a place, a direction and four numbers of its own, which the material reads: what it is made of, a seed, how light it is, how open. */
export class Build {
  p: number[] = []; n: number[] = []; m: number[] = []; i: number[] = [];
  get size() { return this.p.length / 3; }
  corner(p: V3, n: V3, m: readonly [number, number, number, number]) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.m.push(m[0], m[1], m[2], m[3]); return this.p.length / 3 - 1; }
  /** Four corners in order round a face; it is wound to be seen from the side its normal points to. */
  quad(q: readonly V3[], n: V3, stuff: number, seed = 0, tone = 1, open: number | readonly number[] = 1) {
    const [a, b, c] = q, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], ok = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] > 0, k = this.size;
    q.forEach((p, j) => this.corner(p, n, [stuff, seed, tone, typeof open === 'number' ? open : open[j]])); for (let j = 1; j + 1 < q.length; j++) this.i.push(...(ok ? [k, k + j, k + j + 1] : [k, k + j + 1, k + j]));
  }
  /** A sheet of so many squares each way. `at` gives place and direction for 0 to 1 across and up. */
  sheet(across: number, up: number, at: (s: number, t: number) => { p: V3; n: V3; open?: number }, stuff: number, seed = 0, tone = 1) {
    const k = this.size; for (let j = 0; j <= up; j++) for (let i = 0; i <= across; i++) { const v = at(i / across, j / up); this.corner(v.p, v.n, [stuff, seed, tone, v.open ?? 1]); }
    const w = across + 1; for (let j = 0; j < up; j++) for (let i = 0; i < across; i++) { const a = k + j * w + i, b = a + 1, c = a + w, d = c + 1, flip = (i < across / 2) === (j < up / 2); if (flip) this.i.push(a, b, d, a, d, c); else this.i.push(a, b, c, b, d, c); }
  }
  /** A box, plain on the sides asked for. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, stuff: number, seed = 0, tone = 1, o: { top?: number; topTone?: number; bottom?: boolean; low?: number } = {}) {
    const X = x + w, Y = y + h, Z = z + d, low = o.low ?? 1, side = [low, low, 1, 1]; this.quad([[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]], [0, 0, 1], stuff, seed, tone, side); this.quad([[x, y, z], [X, y, z], [X, Y, z], [x, Y, z]], [0, 0, -1], stuff, seed, tone, side);
    this.quad([[x, y, z], [x, y, Z], [x, Y, Z], [x, Y, z]], [-1, 0, 0], stuff, seed, tone, side); this.quad([[X, y, z], [X, y, Z], [X, Y, Z], [X, Y, z]], [1, 0, 0], stuff, seed, tone, side); this.quad([[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]], [0, 1, 0], o.top ?? stuff, seed, o.topTone ?? tone); if (o.bottom) this.quad([[x, y, z], [X, y, z], [X, y, Z], [x, y, Z]], [0, -1, 0], stuff, seed, tone);
  }
  /** A round thing: rings of a radius at a height, from the bottom up. */
  turn(x: number, y: number, z: number, rings: readonly (readonly [number, number])[], sides: number, stuff: number, seed = 0, tone = 1) {
    for (let k = 0; k + 1 < rings.length; k++) { const [r0, h0] = rings[k], [r1, h1] = rings[k + 1], l = Math.hypot(h1 - h0, r0 - r1) || 1, ny = (r0 - r1) / l, nr = (h1 - h0) / l; for (let i = 0; i < sides; i++) { const a = (i / sides) * 6.28319, b = ((i + 1) / sides) * 6.28319, at = (t: number, r: number, h: number): V3 => [x + Math.cos(t) * r, y + h, z + Math.sin(t) * r], n0: V3 = [Math.cos(a) * nr, ny, Math.sin(a) * nr], n1: V3 = [Math.cos(b) * nr, ny, Math.sin(b) * nr], m: [number, number, number, number] = [stuff, seed, tone, 1], q = this.corner(at(a, r0, h0), n0, m); this.corner(at(b, r0, h0), n1, m); this.corner(at(b, r1, h1), n1, m); this.corner(at(a, r1, h1), n0, m); this.i.push(q, q + 2, q + 1, q, q + 3, q + 2); } }
  }
  geometry(name = 'make') { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute(name, new T.Float32BufferAttribute(this.m, 4)); g.setIndex(this.i); return g; }
}
/** A picture whose dots stay dots. */
export function dotted<X extends T.Texture>(t: X, mips = false): X { t.colorSpace = T.SRGBColorSpace; t.magFilter = T.NearestFilter; t.minFilter = mips ? T.LinearMipmapLinearFilter : T.NearestFilter; t.generateMipmaps = mips; t.needsUpdate = true; return t; }
