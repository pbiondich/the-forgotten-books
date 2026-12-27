// Building in three dimensions with small painted textures: shared by the land and by castle rooms.
import * as T from 'three';
import { clamp, hash, noise } from './redraw.ts';

export type Ink = (x: number, y: number) => string;
// ---- small painted textures -----------------------------------------------------------------------
export function swatch(n: number, ink: Ink): T.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d')!; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = ink(x, y); g.fillRect(x, y, 1, 1); }
  return finish(new T.CanvasTexture(c), true);
}
export function finish<X extends T.Texture>(t: X, wrap: boolean, mips = true): X { t.colorSpace = T.SRGBColorSpace; t.magFilter = T.NearestFilter; t.minFilter = mips ? T.LinearMipmapLinearFilter : T.LinearFilter; t.generateMipmaps = mips; if (mips) t.anisotropy = 4; if (wrap) t.wrapS = t.wrapT = T.RepeatWrapping; return t; }
export const step = (r: string[], t: number, x: number, y: number, grain = 0.5) => '#' + r[clamp(Math.floor(t * r.length + (hash(x, y, 91) - 0.5) * grain), 0, r.length - 1)];
/** Noise that joins up with itself every n dots. */
export const loop = (x: number, y: number, n: number, sx: number, sy: number, k: number) => { const u = x / n, v = y / n; return (noise(x / sx, y / sy, k) * (1 - u) + noise((x - n) / sx, y / sy, k) * u) * (1 - v) + (noise(x / sx, (y - n) / sy, k) * (1 - u) + noise((x - n) / sx, (y - n) / sy, k) * u) * v; };
export const brick = (r: string[], w: number, h: number, k: number): Ink => (x, y) => { const row = Math.floor(y / h), i = x + (row % 2) * (w / 2), gap = y % h === 0 || i % w === 0; return step(r, clamp(0.6 + (hash(Math.floor((i % 48) / w), row, k) - 0.5) * 0.55 - (gap ? 0.38 : 0) + (y % h === 1 ? 0.14 : 0)), x, y, 0.3); };
export const tiles = (r: string[], k: number): Ink => (x, y) => { const row = Math.floor(y / 4), i = x + (row % 2) * 2; return step(r, clamp(0.62 - (y % 4 === 3 ? 0.36 : 0) - (i % 4 === 0 ? 0.16 : 0) + (hash(Math.floor((i % 48) / 4), row, k) - 0.5) * 0.4), x, y, 0.25); };

// ---- buildings --------------------------------------------------------------------------------------
export type Stuff = 'stone' | 'plaster' | 'roof' | 'lead' | 'wood' | 'glass' | 'cloth';
export type V = [number, number, number];
export class Mason {
  parts = new Map<Stuff, { p: number[]; n: number[]; u: number[] }>();
  face(m: Stuff, pts: V[], n: V, uv: [number, number][]) { // a convex face, wound to match its normal
    let o = this.parts.get(m); if (!o) this.parts.set(m, (o = { p: [], n: [], u: [] })); const [a, b, c] = pts, cx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), cy = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), cz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), ok = cx * n[0] + cy * n[1] + cz * n[2] > 0;
    for (let i = 1; i + 1 < pts.length; i++) for (const k of ok ? [0, i, i + 1] : [0, i + 1, i]) { o.p.push(...pts[k]); o.n.push(...n); o.u.push(...uv[k]); }
  }
  box(m: Stuff, x: number, y: number, z: number, w: number, h: number, d: number, top: Stuff | null = m) {
    const X = x + w, Y = y + h, Z = z + d; this.face(m, [[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]], [0, 0, 1], [[x, y], [X, y], [X, Y], [x, Y]]); this.face(m, [[x, y, z], [x, y, Z], [x, Y, Z], [x, Y, z]], [-1, 0, 0], [[z, y], [Z, y], [Z, Y], [z, Y]]); this.face(m, [[X, y, z], [X, y, Z], [X, Y, Z], [X, Y, z]], [1, 0, 0], [[z, y], [Z, y], [Z, Y], [z, Y]]); this.face(m, [[x, y, z], [X, y, z], [X, Y, z], [x, Y, z]], [0, 0, -1], [[x, y], [X, y], [X, Y], [x, Y]]);
    if (top) this.face(top, [[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]], [0, 1, 0], [[x, z], [X, z], [X, Z], [x, Z]]);
  }
  /** A pitched roof with its ridge running east and west, or north and south. */
  gable(m: Stuff, wall: Stuff, x: number, y: number, z: number, w: number, d: number, h: number, along: 'x' | 'z' = 'x') {
    const o = 0.035, X = x + w, Z = z + d;
    if (along === 'x') { const c = z + d / 2, l = Math.hypot(d / 2, h), n = d / 2 / l, k = h / l; for (const s of [1, -1] as const) this.face(m, [[x - o, y - o, c + s * (d / 2 + o)], [X + o, y - o, c + s * (d / 2 + o)], [X + o, y + h, c], [x - o, y + h, c]], [0, n, s * k], [[x, 0], [X, 0], [X, l], [x, l]]); for (const s of [x, X]) this.face(wall, [[s, y, z], [s, y, Z], [s, y + h - 0.02, c]], [s === x ? -1 : 1, 0, 0], [[z, y], [Z, y], [c, y + h]]); }
    else { const c = x + w / 2, l = Math.hypot(w / 2, h), n = w / 2 / l, k = h / l; for (const s of [1, -1] as const) this.face(m, [[c + s * (w / 2 + o), y - o, z - o], [c + s * (w / 2 + o), y - o, Z + o], [c, y + h, Z + o], [c, y + h, z - o]], [s * k, n, 0], [[z, 0], [Z, 0], [Z, l], [z, l]]); for (const s of [z, Z]) this.face(wall, [[x, y, s], [X, y, s], [c, y + h - 0.02, s]], [0, 0, s === z ? -1 : 1], [[x, y], [X, y], [c, y + h]]); }
  }
  spire(m: Stuff, x: number, y: number, z: number, r: number, h: number, n = 8) { for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * 6.2832, b = ((i + 1.5) / n) * 6.2832, c = (a + b) / 2, l = Math.hypot(r, h); this.face(m, [[x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x + Math.cos(b) * r, y, z + Math.sin(b) * r], [x, y + h, z]], [(Math.cos(c) * h) / l, r / l, (Math.sin(c) * h) / l], [[i / 4, 0], [(i + 1) / 4, 0], [(i + 0.5) / 4, l]]); } }
  drum(m: Stuff, x: number, y: number, z: number, r: number, h: number, n = 8) { for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * 6.2832, b = ((i + 1.5) / n) * 6.2832, c = (a + b) / 2, w = (r * 6.2832) / n; this.face(m, [[x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x + Math.cos(b) * r, y, z + Math.sin(b) * r], [x + Math.cos(b) * r, y + h, z + Math.sin(b) * r], [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r]], [Math.cos(c), 0, Math.sin(c)], [[i * w, y], [(i + 1) * w, y], [(i + 1) * w, y + h], [i * w, y + h]]); } }
  pane(x: number, y: number, z: number, w = 0.06, h = 0.09) { const Z = z + 0.006; this.face('glass', [[x, y, Z], [x + w, y, Z], [x + w, y + h, Z], [x, y + h, Z]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  door(x: number, y: number, z: number, w: number, h: number) { const Z = z + 0.008; this.face('wood', [[x, y, Z], [x + w, y, Z], [x + w, y + h * 0.75, Z], [x + w * 0.7, y + h, Z], [x + w * 0.3, y + h, Z], [x, y + h * 0.75, Z]], [0, 0, 1], [[x, y], [x + w, y], [x + w, y + h], [x + w * 0.7, y + h], [x + w * 0.3, y + h], [x, y + h]]); }
  teeth(x: number, y: number, z: number, w: number, d: number) { const s = 0.075; for (let i = 0; i * s * 2 < w - 0.02; i++) this.box('stone', x + i * s * 2, y, z + d - 0.06, s, 0.06, 0.06); for (let i = 0; i * s * 2 < d - 0.02; i++) for (const q of [x, x + w - 0.06]) this.box('stone', q, y, z + i * s * 2, 0.06, 0.06, s); }
  tower(x: number, y: number, z: number, r: number, h: number, cap: number, roof: Stuff = 'roof') { this.drum('stone', x, y, z, r, h); this.spire(roof, x, y + h, z, r * 1.35, cap); this.pane(x - 0.03, y + h - 0.17, z + r * 0.93); }
}
// ---- shaders
export const NOISE = `float hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + 1.), f.x), f.y); }`;

/** How much new snow lies on the buildings of the open country. */
export const SETTLED: T.IUniform<number> = { value: 0 };
/** Lets new snow settle on roofs and ledges. */
export function snowy<M extends T.MeshLambertMaterial>(m: M): M {
  m.onBeforeCompile = (p) => {
    p.uniforms.settled = SETTLED;
    p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLie, vOn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLie = position; vOn = normal;');
    p.fragmentShader = p.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vLie, vOn; uniform float settled; ${NOISE}`).replace('#include <map_fragment>', '#include <map_fragment>\nif (settled > .02) { vec3 w = floor(vLie * 48.) / 48.; float lie = normalize(vOn).y - 1.05 + settled * .8 + (noise2(w.xz * 7. + w.y * 5.) - .5) * .5; if (lie > 0.) diffuseColor.rgb = mix(vec3(.4, .48, .62), vec3(.62, .67, .75), smoothstep(0., .2, lie)); }');
  }; m.customProgramCacheKey = () => 'snowy'; return m;
}
