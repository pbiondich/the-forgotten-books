// Buildings and all that people have made out of doors: one material for the lot. Every corner says what it is made of and in which two colours, and the courses, tiles, boards
// and blocks are worked out dot by dot, in the size of dot the figures have. The light is the scene's own, shadows and all.
import * as T from 'three';
import { Build, clamp, NOISE, paint, type V3 } from './kit.ts';

export const M = { flat: 0, plaster: 1, brick: 2, ashlar: 3, tile: 4, chequer: 5, slats: 6, boards: 7, setts: 8, light: 9, metal: 10, cloth: 11, dry: 12, slate: 13, hatch: 14, leaves: 15 } as const;
export type Made = (typeof M)[keyof typeof M];
/** Like Build, with two colours to every face, and how the pattern runs over it. */
export class Mason extends Build {
  a: number[] = []; b: number[] = []; run: number[] = []; ink: V3 = [1, 1, 1]; ink2: V3 = [0, 0, 0];
  colours(a: number, b = a) { this.ink = paint(a); this.ink2 = paint(b); return this; }
  private fill(run?: readonly (readonly [number, number])[]) { let k = 0; while (this.a.length < this.p.length) { this.a.push(...this.ink); this.b.push(...this.ink2); const i = this.a.length / 3 - 1, r = run?.[k++]; if (r) this.run.push(r[0], r[1]); else { const n = [Math.abs(this.n[i * 3]), Math.abs(this.n[i * 3 + 1]), Math.abs(this.n[i * 3 + 2])]; if (n[1] > 0.8) this.run.push(this.p[i * 3], this.p[i * 3 + 2]); else if (n[0] > n[2]) this.run.push(this.p[i * 3 + 2], this.p[i * 3 + 1]); else this.run.push(this.p[i * 3], this.p[i * 3 + 1]); } } }
  override quad(q: readonly V3[], n: V3, stuff: number, seed = 0, tone = 1, open: number | readonly number[] = 1, run?: readonly (readonly [number, number])[]) { super.quad(q, n, stuff, seed, tone, open); this.fill(run); }
  override turn(...o: Parameters<Build['turn']>) { super.turn(...o); this.fill(); }
  override sheet(...o: Parameters<Build['sheet']>) { super.sheet(...o); this.fill(); }
  /** A plane of roof between two level lines: `lo` its eaves, `hi` its ridge, each from left to right as one looks at it. */
  slope(lo: readonly [V3, V3], hi: readonly [V3, V3], stuff: number, seed = 0, tone = 1) { const [a, b] = lo, [c, d] = hi, u: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w: V3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; let n: V3 = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n) || 1; n = [n[0] / l, n[1] / l, n[2] / l]; if (n[1] < 0) n = [-n[0], -n[1], -n[2]]; const L = Math.hypot(...u) || 1, e: V3 = [u[0] / L, u[1] / L, u[2] / L], dot = (p: V3) => (p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1] + (p[2] - a[2]) * e[2], base = e[0] * a[0] + e[2] * a[2], high = (p: V3) => { const s = dot(p); return Math.hypot(p[0] - a[0] - e[0] * s, p[1] - a[1] - e[1] * s, p[2] - a[2] - e[2] * s); }, pts = Math.hypot(d[0] - c[0], d[1] - c[1], d[2] - c[2]) < 1e-4 ? [a, b, c] : [a, b, d, c]; this.quad(pts, n, stuff, seed, tone, 1, pts.map((p) => [base + dot(p), high(p)] as const)); }
  override geometry() { const g = super.geometry(); g.setAttribute('ink', new T.Float32BufferAttribute(this.a, 3)); g.setAttribute('ink2', new T.Float32BufferAttribute(this.b, 3)); g.setAttribute('run', new T.Float32BufferAttribute(this.run, 2)); return g; }
}
export const PATTERNS = `
vec3 laid(float kind, vec2 r, float seed, vec3 a, vec3 b, out float lip, out float own) {
  vec2 d = (floor(r * 32.) + .5) / 32.; float g = noise2(d * 9. + seed) * .5 + noise2(d * 23. + seed) * .3 + hash2(floor(r * 32.) + seed) * .2; lip = 0.; own = 0.; vec3 c = a;
  if (kind < .5) { c = a * (.86 + .28 * noise2(vec2(d.x * 3., d.y * 22.) + seed)); }
  else if (kind < 1.5) { c = a * (.84 + .24 * noise2(d * 2.2 + seed) + .1 * g); c = mix(b, c, smoothstep(.08, .5, r.y + (noise2(d * 6.) - .5) * .35)); if (noise2(d * 3.3 + 9. + seed) > .83) c *= .84; }
  else if (kind < 2.5) { float row = floor(d.y / .2), x = d.x + mod(row, 2.) * .24, i = floor(x / .48), fx = fract(x / .48) * .48, fy = fract(d.y / .2) * .2, h = hash2(vec2(i, row) + seed); bool gap = fx < .035 || fy < .035; c = gap ? a * .3 : mix(a, b, step(.62, h)) * (.74 + .5 * hash2(vec2(row, i) + 3.)) * (.9 + .2 * g); lip = gap ? -.5 : fy > .165 ? .35 : 0.; }
  else if (kind < 3.5) { float row = floor(d.y / .5), w = .8 + .3 * hash2(vec2(row, 3.)), x = d.x + hash2(vec2(row, 7.)) * w, i = floor(x / w), fx = fract(x / w) * w, fy = fract(d.y / .5) * .5, h = hash2(vec2(i, row) + seed); bool gap = fx < .04 || fy < .04; c = gap ? a * .34 : mix(a, b, h * .55) * (.86 + .26 * g); lip = gap ? -.5 : fy > .45 ? .3 : 0.; }
  else if (kind < 4.5) { float row = floor(d.y / .34), x = d.x + mod(row, 2.) * .15, i = floor(x / .3), fx = fract(x / .3), fy = fract(d.y / .34), h = hash2(vec2(i, row) + seed); c = mix(a, b, step(.5, h) * .55 + .25 * hash2(vec2(row, i))) * (.8 + .34 * h); c *= .72 + .42 * sin(fx * 3.1416); lip = fy < .14 ? -.7 : fy > .8 ? .22 : 0.; }
  else if (kind < 5.5) { float row = floor(d.y / .36), i = floor(d.x / .44 + mod(row, 2.) * .5), fx = fract(d.x / .44 + mod(row, 2.) * .5), fy = fract(d.y / .36), h = hash2(vec2(i, row) + seed); c = mod(i + row, 2.) < 1. ? a : b; c *= .84 + .26 * h + .1 * (g - .5); lip = fy < .13 ? -.65 : fx < .08 ? -.4 : fy > .82 ? .2 : 0.; }
  else if (kind < 6.5) { float w = .3, i = floor(d.x / w), fx = fract(d.x / w), h = hash2(vec2(i, 3.) + seed); c = mix(a, b, step(.55, h)) * (.78 + .3 * h) * (.88 + .24 * noise2(vec2(d.x * 26., d.y * 1.6))); lip = fx < .16 ? -.75 : fx > .8 ? .2 : 0.; }
  else if (kind < 7.5) { float w = .42, i = floor(d.y / w), fy = fract(d.y / w), len = 2.6, x = d.x + hash2(vec2(i, 5.)) * len, j = floor(x / len), h = hash2(vec2(i, j) + seed); c = mix(a, b, h * .7) * (.8 + .4 * noise2(vec2(d.x * 2.2, d.y * 20.) + h * 9.)); lip = fy < .08 || fract(x / len) * len < .05 ? -.6 : 0.; }
  else if (kind < 8.5) { float row = floor(d.y / .25), x = d.x + mod(row, 2.) * .25, i = floor(x / .5), fx = fract(x / .5) * .5, fy = fract(d.y / .25) * .25, h = hash2(vec2(i, row) + seed); bool gap = fx < .035 || fy < .035; c = gap ? b * .5 : mix(a, b, step(.6, h) * .8) * (.8 + .36 * hash2(vec2(row, i) + 5.)) * (.88 + .24 * g); lip = gap ? -.35 : fy > .2 ? .2 : 0.; }
  else if (kind < 9.5) { c = a * .2; own = 1.; }
  else if (kind < 10.5) { c = mix(a * .5, a * 1.3, g); }
  else if (kind < 11.5) { c = a * (.86 + .2 * step(.5, fract(d.x * 16. + floor(d.y * 32.) * .5)) + .1 * g); }
  else if (kind < 12.5) { float row = floor(d.y / .42), x = d.x + hash2(vec2(row, 2.)) * 2., w = .62, i = floor(x / w), fx = fract(x / w) * w, fy = fract(d.y / .42) * .42, h = hash2(vec2(i, row) + seed); float wob = (noise2(d * 9.) - .5) * .06; bool gap = fx < .06 + wob || fy < .06 + wob; c = gap ? b * .5 : mix(a, b, smoothstep(.55, .95, h) * .8) * (.72 + .5 * g); lip = gap ? -.6 : fy > .34 ? .4 : 0.; }
  else if (kind < 13.5) { float row = floor(d.y / .4), x = d.x + mod(row, 2.) * .3, i = floor(x / .6), fx = fract(x / .6), fy = fract(d.y / .4), h = hash2(vec2(i, row) + seed); c = mix(a, b, h * h) * (.86 + .22 * g); lip = fy < .1 ? -.6 : fx < .05 ? -.4 : fy > .86 ? .2 : 0.; }
  else if (kind > 14.5) { float t = noise2(d * 5.5 + seed) * .5 + noise2(d * 13. + seed * 2.) * .5; vec2 q = floor(d * 10.); float h = hash2(q + seed); c = mix(b, a, smoothstep(.3, .72, t * .75 + h * .3)); if (h > .9) c *= 1.35; lip = t < .36 ? -.75 : t > .66 ? .25 : 0.; }
  else { float s = fract((d.x + d.y) * 2.6 + floor(d.y * 5.2) * .5); c = s < .5 ? a : b; c *= .82 + .3 * g; lip = fract(d.y * 2.6) < .12 ? -.5 : 0.; }
  return c; }`;
/** Uniforms every wall and roof listens to: where the hero is, and how dark it is indoors. */
export function masonry(o: { time: T.IUniform<number> }): T.MeshLambertMaterial {
  const m = new T.MeshLambertMaterial({ side: T.DoubleSide }); m.onBeforeCompile = (p) => {
    p.uniforms.time = o.time; p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 make; attribute vec3 ink, ink2; attribute vec2 run; varying vec4 vMake; varying vec3 vInk, vInk2, vOn; varying vec2 vRun; varying mat3 vTurn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMake = make; vInk = ink; vInk2 = ink2; vRun = run; vOn = normal; vTurn = mat3(viewMatrix);');
    p.fragmentShader = p.fragmentShader.replace('#include <common>', `#include <common>\nuniform float time; varying vec4 vMake; varying vec3 vInk, vInk2, vOn; varying vec2 vRun; varying mat3 vTurn; ${NOISE} ${PATTERNS}\nfloat lip_, own_;`).replace('#include <color_fragment>', 'diffuseColor.rgb = laid(floor(vMake.x + .5), vRun, floor(vMake.y + .5), vInk, vInk2, lip_, own_) * vMake.z * vMake.w * (1. + lip_ * .55);').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); if (!gl_FrontFacing) normal = -normal; vec3 nonPerturbedNormal = normal; float faceDirection = 1.;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (own_ > .5) totalEmissiveRadiance += vInk * vMake.z * (.9 + .1 * sin(time * 2.3 + vMake.y));');
  }; m.customProgramCacheKey = () => 'masonry'; return m;
}
export const mesh = (m: Mason, mat: T.Material, o: { cast?: boolean; receive?: boolean } = {}) => { const q = new T.Mesh(m.geometry(), mat); q.castShadow = o.cast ?? true; q.receiveShadow = o.receive ?? true; return q; }; void clamp;
