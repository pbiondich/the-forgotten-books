// The inside of Redstone Castle as solid rooms. The plan is the original map, square for square:
// walls, doors, chests, tables and hedges all stand where it puts them. The torches, banners, carpet,
// table settings and the light are invented. Units are map tiles; the floor is at height 0.
import * as T from 'three';
import { lawn } from './sprout.ts';
import { clamp, hash, noise } from './redraw.ts';
import { NOISE, brick, finish, loop, step, swatch, type V } from './mason.ts';
import { inside, tileAt, type Door, type Grid } from './world.ts';
import type { Sight } from './sight.ts';

/** What can change inside: doors opened, chests emptied, the Orb, and how far Mesron has appeared. */
export interface Rooms {
  /** Which place this is: its number in TOWNS. */ id: number; grid: Grid; doors: Door[]; open: readonly number[]; chests: readonly number[]; orb: boolean; vision: number; mage: { img: HTMLCanvasElement; t: number };
  /** What a square shows now, after doors, chests and the like have been dealt with. */ cell: (x: number, z: number) => number;
  /** Everyone about, for doors that open by themselves. */ folk: readonly { x: number; y: number }[]; /** What has happened on this visit. */ flags: Record<string, number>;
  /** What is lit and what is remembered, where a place is dark. */ sight: Sight | null; /** The force in the cathedrals still bars the way. */ veil: boolean;
}
/** How an interior is lit from above, by the lamp the hero carries, and in the distance. Colours run from 0 to 1 and may go over. */
export interface IndoorAir { sun: V; sunlight: number; from: V; sky: V; ground: V; skylight: number; lamp: V; lamplight: number; reach: number; high: number; haze: V; night: number; soft: number; back: V; /** A light that always stands at `pool`: its colour and strength. */ pool?: [V, number] }
export const CASTLE_AIR: IndoorAir = { sun: [0.78, 0.8, 1], sunlight: 1.2, from: [-0.52, 0.8, 0.36], sky: [0.62, 0.66, 0.95], ground: [0.5, 0.36, 0.3], skylight: 1.08, lamp: [1, 0.352, 0.08], lamplight: 2.4, reach: 6.5, high: 1.7, haze: [0.05, 0.045, 0.09], night: 0.35, soft: 170, back: [0.01, 0.02, 0.02] };
/** What the world asks of the inside of any place. `update` returns true while something that casts a shadow is moving. */
export interface Inside { readonly group: T.Group; /** Where to look while somebody speaks from a vision. */ readonly pool: T.Vector2; changed: boolean; readonly air?: IndoorAir; update(rooms: Rooms, x: number, z: number, time: number, at: number, first: boolean): boolean; /** Told how the day stands outside. */ weather?(night: number, rain: number): void; /** The grass of its grounds. */ readonly tufts?: Float32Array; free?(): void }

const H = 0.72, THICK = 0.62, EDGE = 2; // wall height (one height for all, low enough to see over) and thickness, margin round the light map
const within = (t: number, ...r: [number, number][]) => r.some(([a, b]) => t >= a && t <= b);
const wall = (t: number) => t <= 13, table = (t: number) => within(t, [15, 17], [20, 30]), desk = (t: number) => within(t, [41, 50]), hedge = (t: number) => within(t, [62, 65], [68, 71]), door = (t: number) => within(t, [51, 55]);
type Floor = 'flag' | 'red' | 'grass' | 'star';
const floorOf = (t: number): Floor | null => (within(t, [96, 112]) ? 'flag' : within(t, [113, 118]) ? 'red' : within(t, [119, 123], [141, 149]) ? 'grass' : within(t, [160, 172]) ? 'star' : null);

type Stuff = Floor | 'brick' | 'cap' | 'wood' | 'stone' | 'paint' | 'rug';
export interface Pile { p: number[]; n: number[]; u: number[]; c: number[] }
const tints = new Map<number, [number, number, number]>(), tint = (hex: number) => { let t = tints.get(hex); if (!t) { const c = new T.Color(hex); tints.set(hex, (t = [c.r, c.g, c.b])); } return t; };
/** Gathers faces by material. */
export class Works<M extends string = Stuff> {
  piles = new Map<M, Pile>();
  face(m: M, pts: V[], n: V, uv: [number, number][], color = 0xffffff) {
    let o = this.piles.get(m); if (!o) this.piles.set(m, (o = { p: [], n: [], u: [], c: [] })); const [a, b, c] = pts, t = tint(color);
    const ok = ((b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1])) * n[0] + ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2])) * n[1] + ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) * n[2] > 0;
    for (let i = 1; i + 1 < pts.length; i++) for (const k of ok ? [0, i, i + 1] : [0, i + 1, i]) { o.p.push(...pts[k]); o.n.push(...n); o.u.push(...uv[k]); o.c.push(...t); }
  }
  box(m: M, x: number, y: number, z: number, w: number, h: number, d: number, color = 0xffffff, top: M = m, topColor = color) {
    const X = x + w, Y = y + h, Z = z + d;
    this.face(m, [[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]], [0, 0, 1], [[x, y], [X, y], [X, Y], [x, Y]], color); this.face(m, [[x, y, z], [X, y, z], [X, Y, z], [x, Y, z]], [0, 0, -1], [[x, y], [X, y], [X, Y], [x, Y]], color);
    this.face(m, [[x, y, z], [x, y, Z], [x, Y, Z], [x, Y, z]], [-1, 0, 0], [[z, y], [Z, y], [Z, Y], [z, Y]], color); this.face(m, [[X, y, z], [X, y, Z], [X, Y, Z], [X, Y, z]], [1, 0, 0], [[z, y], [Z, y], [Z, Y], [z, Y]], color);
    this.face(top, [[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]], [0, 1, 0], [[x, -z], [X, -z], [X, -Z], [x, -Z]], topColor);
  }
  flat(m: M, x: number, y: number, z: number, w: number, d: number, color = 0xffffff) { const X = x + w, Z = z + d; this.face(m, [[x, y, z], [X, y, z], [X, y, Z], [x, y, Z]], [0, 1, 0], [[x, -z], [X, -z], [X, -Z], [x, -Z]], color); }
  drum(m: M, x: number, y: number, z: number, r: number, h: number, color = 0xffffff, n = 10, r2 = r) {
    const top: V[] = [], uv: [number, number][] = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832, c = (a + b) / 2, w = (r * 6.2832) / n; this.face(m, [[x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x + Math.cos(b) * r, y, z + Math.sin(b) * r], [x + Math.cos(b) * r2, y + h, z + Math.sin(b) * r2], [x + Math.cos(a) * r2, y + h, z + Math.sin(a) * r2]], [Math.cos(c), 0, Math.sin(c)], [[i * w, y], [(i + 1) * w, y], [(i + 1) * w, y + h], [i * w, y + h]], color); top.push([x + Math.cos(a) * r2, y + h, z + Math.sin(a) * r2]); uv.push([Math.cos(a) * r2, Math.sin(a) * r2]); }
    this.face(m, top, [0, 1, 0], uv, color);
  }
  /** A block that reaches out to join its neighbours, as walls and counters do. */
  joined(m: M, x: number, z: number, y: number, h: number, thick: number, same: (x: number, z: number) => boolean, color = 0xffffff, top: M = m, topColor = color) {
    const a = (1 - thick) / 2, w = same(x - 1, z), e = same(x + 1, z), n = same(x, z - 1), s = same(x, z + 1); this.box(m, x + (w ? 0 : a), y, z + a, 1 - (w ? 0 : a) - (e ? 0 : a), h, thick, color, top, topColor);
    if (n) this.box(m, x + a, y, z, thick, h, a, color, top, topColor); if (s) this.box(m, x + a, y, z + 1 - a, thick, h, a, color, top, topColor);
  }
  geometry(m: M): T.BufferGeometry { return shape(this.piles.get(m)!); }
}
function shape(o: Pile) { const g = new T.BufferGeometry(); for (const [k, v, n] of [['position', o.p, 3], ['normal', o.n, 3], ['uv', o.u, 2], ['color', o.c, 3]] as const) g.setAttribute(k, new T.Float32BufferAttribute(v, n)); return g; }

export const GLOW = `uniform sampler2D glowMap; uniform vec2 glowSize; uniform float beat, indoors; vec4 glowAt(vec2 p) { return texture2D(glowMap, (floor(p * 24.) / 24. + ${EDGE}.) / glowSize) * vec4(vec3(1. + .06 * sin(beat * 9. + p.x * .9 + p.y * 1.7) * sin(beat * 5.3 + p.x * .4)), 1.); }`;
export interface GlowUniforms { glowMap: T.IUniform; glowSize: T.IUniform; beat: T.IUniform; indoors: T.IUniform }
export const glowUniforms = (): GlowUniforms => { const t = new T.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return { glowMap: { value: t }, glowSize: { value: new T.Vector2(1, 1) }, beat: { value: 0 }, indoors: { value: 0 } }; };
/** Dim what stands under a roof, so that lamps and windows have something to do: put after the lamplight is added. The colour is what a room keeps of the daylight, on its floor and on the tops of its walls. */
export const gloom = (floor: string, tops: string) => `{ float topped = smoothstep(.55, .72, vAt.y); totalEmissiveRadiance *= mix(1.3, 1., topped); diffuseColor.rgb *= mix(vec3(${floor}), vec3(${tops}), topped); }`;
/** Let the figures catch the torchlight too. */
export function warmed(p: T.WebGLProgramParametersWithUniforms, u: GlowUniforms) {
  Object.assign(p.uniforms, u); p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFoot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFoot = position.xz;');
  p.fragmentShader = p.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vFoot; ${GLOW}`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (indoors > 0.) totalEmissiveRadiance += diffuseColor.rgb * glowAt(vFoot + vec2(0., .2)).rgb * .95 * indoors;');
}

export const FLAME_V = `attribute float seed; varying vec2 uv0; varying float vSeed; void main() { uv0 = uv; vSeed = seed; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
export const FLAME_F = `varying vec2 uv0; varying float vSeed; uniform float beat; ${NOISE} void main() { vec2 n = vec2(13., 22.), p = (floor(uv0 * n) + .5) / n; float t = beat * 1.9 + vSeed * 40., y = p.y, x = p.x - .5; x += (noise2(vec2(y * 2.2 - t * 1.2, vSeed * 9.)) - .5) * y * .62; float tear = noise2(vec2(x * 9. + vSeed * 7., y * 4.6 - t * 2.4)) * .6 + noise2(vec2(x * 19., y * 9. - t * 3.7)) * .4, w = .4 * pow(max(1. - y, 0.), .8) * smoothstep(-.1, .24, y) * (.86 + .2 * noise2(vec2(t, vSeed))), d = abs(x) / max(w, .001) + (tear - .42) * (.25 + y * 1.5); if (d > 1.) discard; float q = d * .8 + y * .62; gl_FragColor = vec4(q < .42 ? vec3(3.1, 2.7, 1.5) : q < .72 ? vec3(3., 1.9, .5) : q < 1. ? vec3(2.5, .95, .14) : vec3(1.3, .22, .04), 1.); }`;
const POOL_V = `varying vec3 at; void main() { at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const POOL_F = `varying vec3 at; uniform float beat, rise; uniform vec2 mid; ${NOISE} void main() { vec2 p = floor(at.xz * 24.) / 24., q = p - mid, c = abs(fract(p) - .5); float r = length(q), swirl = atan(q.y, q.x) + r * 1.6 - beat * (.35 + rise), a = noise2(vec2(swirl * 1.9, r * 2.2 - beat * .5)) * .6 + noise2(p * 3.1 + beat * .3) * .4, ring = .5 + .5 * sin(r * 5. - beat * (1.6 + rise * 3.)), edge = step(.44, max(c.x, c.y));
  vec3 col = mix(vec3(.05, .09, .42), vec3(.32, .55, 1.25), smoothstep(.3, .8, a)) + vec3(.35, .5, .9) * ring * ring * (.14 + rise * .5); col += vec3(1.3, 1.5, 2.) * step(.985 - rise * .03, hash2(p * 7. + floor(beat * 2.))) ; col = mix(col, vec3(.62, .7, 1.05), edge * .55); gl_FragColor = vec4(col * (.75 + rise * .7), 1.); }`;
const BEAM_V = `varying vec3 at; varying vec3 nor; void main() { at = position; nor = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const BEAM_F = `varying vec3 at; varying vec3 nor; uniform float beat, rise; ${NOISE} void main() { float a = atan(at.z, at.x), s = noise2(vec2(a * 5., beat * .4)) * .6 + noise2(vec2(a * 13., beat * .7 + 9.)) * .4, h = clamp(at.y / 2.6, 0., 1.); gl_FragColor = vec4(vec3(.35, .55, 1.3) * smoothstep(.25, .9, s) * pow(1. - h, 1.5) * (.16 + rise * .75) * smoothstep(0., .5, abs(nor.z)), 1.); }`;
const MOTE_V = `attribute vec3 seed; varying vec2 uv0; varying float k; uniform float beat, rise; void main() { uv0 = uv; float t = fract(seed.x + beat * (.05 + seed.y * .08)); k = sin(t * 3.1416) * (.35 + rise * .65); vec4 v = modelViewMatrix * vec4(position.x + sin(beat * .8 + seed.z * 9.) * .12, t * 2.4, position.z, 1.); v.xy += (uv - .5) * .055 * (.6 + seed.z); gl_Position = projectionMatrix * v; }`;
const MOTE_F = `varying vec2 uv0; varying float k; void main() { gl_FragColor = vec4(vec3(.8, 1.1, 1.9) * k, 1.); }`;

/** Work out once where the light of standing lamps falls, with walls and shut doors in its way. `thick` is how much of its square a wall fills. */
export function bake(glow: GlowUniforms, g: Grid, blocked: (x: number, z: number) => boolean, lights: { x: number; z: number; r: number; c: V }[], thick = THICK, FINE = 6, moody = false) {
  const W = (g.w + EDGE * 2) * FINE, D = (g.h + EDGE * 2) * FINE, stop = new Uint8Array(W * D), lit = new Float32Array(W * D * 3), a = (1 - thick) / 2;
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) { const x = (i + 0.5) / FINE - EDGE, z = (j + 0.5) / FINE - EDGE, X = Math.floor(x), Z = Math.floor(z); if (!blocked(X, Z)) continue; const u = x - X, v = z - Z, midU = u > a && u < 1 - a, midV = v > a && v < 1 - a; if ((midU && midV) || (midV && blocked(X + (u < 0.5 ? -1 : 1), Z)) || (midU && blocked(X, Z + (v < 0.5 ? -1 : 1)))) stop[j * W + i] = 1; }
  const at = (x: number, z: number) => Math.floor((z + EDGE) * FINE) * W + Math.floor((x + EDGE) * FINE);
  for (const l of lights) for (let j = Math.max(0, Math.floor((l.z - l.r + EDGE) * FINE)); j < Math.min(D, (l.z + l.r + EDGE) * FINE); j++) for (let i = Math.max(0, Math.floor((l.x - l.r + EDGE) * FINE)); i < Math.min(W, (l.x + l.r + EDGE) * FINE); i++) {
    const x = (i + 0.5) / FINE - EDGE, z = (j + 0.5) / FINE - EDGE, dx = x - l.x, dz = z - l.z, d = Math.hypot(dx, dz); if (d >= l.r || stop[j * W + i]) continue; const n = Math.ceil(d * FINE); let clear = true; for (let q = 1; q < n; q++) if (stop[at(l.x + (dx * q) / n, l.z + (dz * q) / n)]) { clear = false; break; } if (!clear) continue; const k = (1 - d / l.r) ** (moody ? 2.1 : 1.7) / (1 + d * 0.22), o = (j * W + i) * 3; for (let c = 0; c < 3; c++) lit[o + c] += l.c[c] * k;
  }
  // soften everything a little, and darken floors at the foot of walls
  const out = new Uint8Array(W * D * 4), blur = (get: (n: number) => number, r: number) => { const t = new Float32Array(W * D), o = new Float32Array(W * D); for (let j = 0; j < D; j++) { let s = 0; for (let i = -r; i < W; i++) { if (i + r < W) s += get(j * W + i + r); if (i - r - 1 >= 0) s -= get(j * W + i - r - 1); if (i >= 0) t[j * W + i] = s / (2 * r + 1); } } for (let i = 0; i < W; i++) { let s = 0; for (let j = -r; j < D; j++) { if (j + r < D) s += t[(j + r) * W + i]; if (j - r - 1 >= 0) s -= t[(j - r - 1) * W + i]; if (j >= 0) o[j * W + i] = s / (2 * r + 1); } } return o; };
  // carry the light a dot or two into the walls first, so their faces are not dark
  const grown = lit.slice(); for (let j = 1; j < D - 1; j++) for (let i = 1; i < W - 1; i++) { const n = j * W + i; if (!stop[n]) continue; for (let c = 0; c < 3; c++) grown[n * 3 + c] = Math.max(lit[(n - 1) * 3 + c], lit[(n + 1) * 3 + c], lit[(n - W) * 3 + c], lit[(n + W) * 3 + c]); }
  for (let c = 0; c < 3; c++) { const b = blur((n) => grown[n * 3 + c], 1); for (let n = 0; n < W * D; n++) out[n * 4 + c] = clamp(b[n] / 2) * 255; } const shade = blur((n) => stop[n], 3), wide = moody ? blur((n) => stop[n], 9) : null; for (let n = 0; n < W * D; n++) out[n * 4 + 3] = clamp((1 - shade[n] * 0.95) * (wide ? 1 - wide[n] * 0.8 : 1)) * 255;
  const map = new T.DataTexture(out, W, D, T.RGBAFormat); map.magFilter = map.minFilter = T.LinearFilter; map.needsUpdate = true; glow.glowMap.value = map; glow.glowSize.value.set(g.w + EDGE * 2, g.h + EDGE * 2);
}
/** Light from high windows, falling across the larger floors in tall pointed shapes: cool and plain, or coloured by `glass`. It brightens the floor it falls on rather than covering it. */
export function daylight(group: T.Group, glow: GlowUniforms, g: Grid, floor: (x: number, z: number) => boolean, lights: { x: number; z: number; r: number; c: V }[], glass?: string[], sun: V = [0.42, 0.52, 0.8]) {
  const all: [number, number, number][] = [], done: [number, number][] = [], P: number[] = [], U: number[] = [], K: number[] = [], I: number[] = []; for (let z = 1; z < g.h - 4; z++) for (let x = 1; x < g.w - 4; x++) { let ok = true; for (let j = 0; j < 4 && ok; j++) for (let i = 0; i < 3; i++) if (!floor(x + i, z + j)) { ok = false; break; } if (ok) all.push([hash(x, z, 390), x, z]); }
  all.sort((a, b) => a[0] - b[0]); const quad = (c: V[], k: number) => { const n = P.length / 3; c.forEach((v, i) => { P.push(...v); U.push(i === 1 || i === 2 ? 1 : 0, i > 1 ? 1 : 0); K.push(k); }); I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  for (const [, x, z] of all) { if (done.some(([a, b]) => Math.hypot(a - x, (b - z) * 1.1) < 5.4)) continue; done.push([x, z]); const X = x + 0.35, Z = z + 0.35, w = 0.85, d = 2.7, s = 0.75; for (const o of [0, 1.12]) { quad([[X + o, 0.018, Z], [X + o + w, 0.018, Z], [X + o + w + s, 0.018, Z + d], [X + o + s, 0.018, Z + d]], 0); const m = X + o + w / 2; quad([[m - w * 0.36 - 1.05, 2.5, Z - 1.1], [m + w * 0.36 - 1.05, 2.5, Z - 1.1], [m + w * 0.5 + s * 0.5, 0.03, Z + d * 0.55], [m - w * 0.5 + s * 0.5, 0.03, Z + d * 0.55]], 1 + hash(x, z, 391) * 8); } lights.push({ x: X + 1.4, z: Z + d / 2, r: 3.4, c: [sun[0] * 0.4, sun[1] * 0.4, sun[2] * 0.4] }); }
  const tint = (c: string) => { const n = parseInt(c, 16); return `vec3(${[n >> 16, (n >> 8) & 255, n & 255].map((v) => (0.06 + ((v / 255) ** 2.2) * 1.15).toFixed(2)).join()})`; }, shade = glass ? `{ vec2 c = floor(vec2(q.x * 20. + q.y * 60., q.x * 20. - q.y * 60. + 240.) / 7.5); float n = hash2(c + 3.); w *= n < .2 ? ${tint(glass[0])} : n < .4 ? ${tint(glass[1])} : n < .55 ? ${tint(glass[2])} : n < .7 ? ${tint(glass[3])} : n < .87 ? ${tint(glass[4])} : ${tint(glass[5])}; }` : '';
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); geo.setAttribute('kind', new T.Float32BufferAttribute(K, 1)); geo.setIndex(I);
  const m = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: { beat: glow.beat }, transparent: true, blending: T.CustomBlending, blendSrc: T.DstColorFactor, blendDst: T.OneFactor, depthWrite: false, side: T.DoubleSide, vertexShader: 'attribute float kind; varying vec2 p; varying float k; varying vec3 at; void main() { p = uv; k = kind; at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 p; varying float k; varying vec3 at; uniform float beat; ${NOISE} void main() { if (k < .5) { vec2 q = (floor(p * vec2(20., 60.)) + .5) / vec2(20., 60.); float x = abs(q.x - .5) * 2.; if (q.y < .3 && length(vec2(x + .35, (.3 - q.y) * 4.4)) > 1.35) discard; float bar = step(.1, abs(q.x - .5) * 2.) * step(.06, fract(q.y * 4. + .03)), edge = smoothstep(1., .7, x) * smoothstep(0., .04, q.y) * smoothstep(1., .9, q.y); vec3 w = vec3(1.25, 1.4, 1.75); ${shade} float far = smoothstep(1.25, .1, p.y); gl_FragColor = vec4(w * mix(.15, 1., bar) * edge * far * (.8 + .35 * noise2(at.xz * 1.6 + beat * .05)), 1.); return; } float e = smoothstep(0., .45, p.x) * smoothstep(1., .55, p.x), n = noise2(vec2(p.x * 5. + k * 9., beat * .09)); gl_FragColor = vec4(vec3(${sun.map((v) => (v * 2.4).toFixed(2)).join()}) * e * (.08 + .4 * n) * smoothstep(0., .35, p.y) * smoothstep(1., .8, p.y), 1.); }` })); m.frustumCulled = false; m.renderOrder = 3; group.add(m);
}
const METALS: Record<number, number> = { 0: 0xf2b632, 2: 0x9aa0aa, 3: 0xd0a040, 4: 0xc8673a };
/** Flames, each [x, y, z, size]. */
export function fires(flames: readonly (readonly [number, number, number, number])[], glow: GlowUniforms, fragment = FLAME_F): T.Mesh {
  const F = { p: [] as number[], u: [] as number[], s: [] as number[], i: [] as number[] }; flames.forEach(([x, y, z, s], i) => { for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { F.p.push(x + (u - 0.5) * s, y + v * s * 1.5, z - v * s * 0.4); F.u.push(u, v); F.s.push(hash(i, 9, 350)); } F.i.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(F.p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(F.u, 2)); g.setAttribute('seed', new T.Float32BufferAttribute(F.s, 1)); g.setIndex(F.i); const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { beat: glow.beat }, vertexShader: FLAME_V, fragmentShader: fragment })); m.frustumCulled = false; return m;
}
/** A chest two squares wide: its body, and a lid that turns about its back edge. Everything is on the 'paint' pile. */
export function chest(body: number, band: number): [T.BufferGeometry, T.BufferGeometry] {
  const b = new Works<'paint'>(), l = new Works<'paint'>(), W = 1.24, D = 0.56, r = D / 2, cut = [0, 0.1, 0.55, 0.69, W - 0.1, W], dark = new T.Color(body).multiplyScalar(0.62).getHex(); b.box('paint', -W / 2, 0.03, -r, W, 0.3, D, dark); for (const x of [0, W - 0.1]) b.box('paint', -W / 2 + x - 0.01, 0, -r - 0.015, 0.12, 0.33, D + 0.03, band); b.box('paint', -W / 2 - 0.01, 0.27, -r - 0.012, W + 0.02, 0.06, D + 0.024, band); b.box('paint', -W / 2 + 0.05, 0.335, -r + 0.05, W - 0.1, 0.004, D - 0.1, 0x1a1210);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI, c = ((i + 1) / 6) * Math.PI, m = (a + c) / 2, P = (t: number): [number, number] => [Math.sin(t) * 0.24, r - Math.cos(t) * r]; const [y1, z1] = P(a), [y2, z2] = P(c); for (let k = 0; k < 5; k++) l.face('paint', [[-W / 2 + cut[k], y1, z1], [-W / 2 + cut[k + 1], y1, z1], [-W / 2 + cut[k + 1], y2, z2], [-W / 2 + cut[k], y2, z2]], [0, Math.sin(m), -Math.cos(m)], [[cut[k], i * 0.1], [cut[k + 1], i * 0.1], [cut[k + 1], i * 0.1 + 0.1], [cut[k], i * 0.1 + 0.1]], k % 2 ? body : band); }
  for (const x of [-W / 2, W / 2]) { const pts: V[] = []; for (let i = 0; i <= 6; i++) { const t = (i / 6) * Math.PI; pts.push([x, Math.sin(t) * 0.24, r - Math.cos(t) * r]); } l.face('paint', pts, [Math.sign(x), 0, 0], pts.map(([, y, z]) => [z, y]), band); } l.face('paint', [[-W / 2, 0, 0], [W / 2, 0, 0], [W / 2, 0, D], [-W / 2, 0, D]], [0, -1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], 0x3a2418); l.box('paint', -0.07, -0.07, D - 0.01, 0.14, 0.15, 0.05, 0xffe08a); return [b.geometry('paint'), l.geometry('paint')];
}
interface Leaf { mesh: T.Mesh; shut: number; wide: number; door: number; now: number }
export class Keep implements Inside {
  readonly tufts: Float32Array;
  readonly group = new T.Group(); private leaves: Leaf[] = []; private lids = new Map<number, { mesh: T.Mesh; now: number }>(); private orb: T.Mesh; private last = 0; private rise = { value: 0 };
  private mage: { mesh: T.Mesh; mat: T.ShaderMaterial; img: unknown } | null = null; private orbAt = new T.Vector3(); readonly pool = new T.Vector2(); changed = true; private mats = new Map<Stuff, T.Material>();

  constructor(rooms: Rooms, private glow: GlowUniforms, trees: (fill: (add: (x: number, z: number, y: number, size: number, k: number) => void) => void) => T.Object3D) {
    const g = rooms.grid, w = new Works(), at = (x: number, z: number) => tileAt(g, x, z), is = (f: (t: number) => boolean) => (x: number, z: number) => inside(g, x, z) && f(at(x, z)), solid = is(wall), any = (x: number, z: number) => x * 0.37 + z * 0.61;
    const near = (x: number, z: number): Floor => { for (const [a, b] of [[0, 0], [0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1], [0, 2], [2, 0], [-2, 0], [0, -2]]) { const f = floorOf(at(x + a, z + b)); if (f) return f; } return 'flag'; };
    // ---- floors, laid up to the foot of every wall from the room on that side
    w.flat('grass', -16, -0.012, -14, g.w + 32, g.h + 28); this.tufts = lawn(-9, -9, g.w + 9, g.h + 9, (x, z) => { const i = Math.floor(x), j = Math.floor(z); if (!inside(g, i, j)) return !(inside(g, Math.floor(x), Math.floor(z - 0.15)) || inside(g, Math.floor(x + 0.15), j) || inside(g, Math.floor(x - 0.15), j)); return floorOf(at(i, j)) === 'grass'; }, (x, z) => { const k = 0.75 + noise(x / 0.9, z / 0.8, 840) * 0.5; return [0.085 * k, 0.21 * k, 0.04 * k]; });
    for (let z = 0; z < g.h; z++) for (let x = 0; x < g.w; x++) {
      const t = at(x, z), f = floorOf(t); if (t === 164) continue; if (f) { if (f !== 'grass') w.flat(f, x, 0, z, 1, 1); continue; }
      if (!wall(t) && !door(t)) { const q = near(x, z); if (q !== 'grass') w.flat(q, x, 0, z, 1, 1); continue; }
      for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const q = [[i, j], [i, 0], [0, j]].map(([a, b]) => (inside(g, x + a, z + b) ? floorOf(at(x + a, z + b)) : 'grass')).find(Boolean) ?? 'flag'; if (q !== 'grass') w.flat(q as Floor, x + (i > 0 ? 0.5 : 0), 0, z + (j > 0 ? 0.5 : 0), 0.5, 0.5); }
    }
    // a carpet from the courtyard to the Hall of Visions
    const hall = rooms.doors.find((d) => d.key === 0)!, cx = hall.x1 + 1, cz = hall.y2 + 0.2, bend = 46;
    const rug = (x: number, z: number, W: number, D: number) => { w.flat('rug', x, 0.008, z, W, D, 0x9c1f27); };
    rug(bend + 0.2, 27.2, 1.6, cz + 1.4 - 27.2); rug(cx - 0.3, cz - 0.2, bend + 0.2 - cx + 0.3, 1.6); rug(cx - 0.3, hall.y1 + 1.3, 1.6, cz - 0.2 - hall.y1 - 1.3);
    const trim = (x: number, z: number, W: number, D: number) => w.flat('rug', x, 0.011, z, W, D, 0xe0a63a); trim(bend + 0.27, 27.2, 0.07, cz - 0.13 - 27.2); trim(bend + 1.66, 27.2, 0.07, cz + 1.33 - 27.2); trim(cx + 1.23, cz - 0.13, bend + 0.27 - cx - 1.16, 0.07); trim(cx - 0.23, cz + 1.26, bend + 1.96 - cx, 0.07); trim(cx - 0.23, hall.y1 + 1.3, 0.07, cz + 1.26 - hall.y1 - 1.3); trim(cx + 1.16, hall.y1 + 1.3, 0.07, cz - 0.13 - hall.y1 - 1.3);

    // ---- walls
    for (let z = 0; z < g.h; z++) for (let x = 0; x < g.w; x++) if (solid(x, z)) {
      const outer = x === 0 || x === g.w - 2 || z === 1, h = outer && z !== g.h - 1 ? H + 0.22 : H;
      w.joined('brick', x, z, 0, h, THICK, solid, 0xffffff, 'cap'); w.joined('cap', x, z, h, 0.07, THICK + 0.09, solid); w.joined('stone', x, z, 0, 0.09, THICK + 0.07, solid, 0xb08a80);
      if (outer && z !== g.h - 1) for (const k of [0.1, 0.6]) { if (z === 1) w.box('brick', x + k, h + 0.07, z + 0.17, 0.28, 0.17, 0.22, 0xffffff, 'cap'); else w.box('brick', x + (x ? 0.61 : 0.17), h + 0.07, z + k, 0.22, 0.17, 0.28, 0xffffff, 'cap'); }
    }
    // ---- doors: stone posts that stand, and leaves that swing
    const blocked = (x: number, z: number) => solid(x, z) || (inside(g, x, z) && door(at(x, z)));
    const spans = rooms.doors.map((d, i) => { const c: [number, number][] = []; for (let z = d.y1; z <= d.y2; z++) for (let x = d.x1; x <= d.x2; x++) if (door(at(x, z))) c.push([x, z]); return { i, d, x: c[0][0], z: c[0][1], n: c.length, up: c.length > 1 && c[0][0] === c[1][0] }; });
    // ---- furniture
    const bushes: [number, number, number, number][] = [], flames: [number, number, number, number][] = [], lights: { x: number; z: number; r: number; c: V }[] = [], FIRE: V = [1.5, 0.78, 0.3];
    for (let z = 0; z < g.h; z++) for (let x = 0; x < g.w; x++) {
      const t = at(x, z), r = (k: number) => hash(x, z, 300 + k);
      if (table(t)) {
        const s = is(table); w.joined('wood', x, z, 0.4, 0.07, 0.86, s, 0xd8a070); if (s(x + 1, z) && s(x, z + 1) && s(x + 1, z + 1)) w.box('wood', x + 0.93, 0.4, z + 0.93, 0.14, 0.0699, 0.14, 0xd8a070); w.joined('wood', x, z, 0.06, 0.34, 0.6, s, 0x7a5238); if (!s(x - 1, z) || !s(x + 1, z)) for (const j of [0.14, 0.76]) w.box('wood', x + (s(x - 1, z) ? 0.8 : 0.08), 0, z + j, 0.12, 0.4, 0.12, 0x9a6a48);
        const y = 0.47, long = at(x, z) >= 20 && x >= 46; if (long) { if (z % 2 && r(1) < 0.8) { w.drum('paint', x + 0.35, y, z + 0.8, 0.13, 0.015, 0xd9d3c4); w.drum('paint', x + 0.35, y + 0.015, z + 0.8, 0.07, 0.04, r(2) < 0.5 ? 0x9c5a2a : 0xb8863a, 6); } if (r(3) < 0.55) { w.drum('paint', x + 0.72, y, z + 0.5 + r(4) * 0.3, 0.035, 0.05, 0xe0a63a, 6); w.drum('paint', x + 0.72, y + 0.05, z + 0.5 + r(4) * 0.3, 0.055, 0.07, 0xf2c052, 6); } }
        else { if (r(1) < 0.45) { const a = 0.28 + r(5) * 0.2; w.box('paint', x + 0.3, y, z + 0.3, a, 0.05 + r(6) * 0.05, a * 0.75, [0x7c2430, 0x2f4f7a, 0x3c6b3a, 0x8a6a2c][(r(7) * 4) | 0]); w.box('paint', x + 0.32, y + 0.01, z + 0.3 + a * 0.75, a - 0.04, 0.03, 0.01, 0xefe2c0); } else if (r(1) < 0.75) w.flat('paint', x + 0.15, y + 0.004, z + 0.2, 0.62, 0.5, 0xe6d3a2); }
        if (long ? z === 41 && x % 2 === 0 : (x === 8 && (z === 45 || z === 46))) { w.drum('paint', x + 0.5, y, z + 0.5, 0.09, 0.02, 0xe0a63a, 8); w.drum('paint', x + 0.5, y + 0.02, z + 0.5, 0.028, 0.15, 0xf6ead0, 6); flames.push([x + 0.5, y + 0.15, z + 0.52, 0.09]); lights.push({ x: x + 0.5, z: z + 0.5, r: 3, c: [0.55, 0.3, 0.12] }); }
      } else if (desk(t)) { const s = is(desk); w.joined('wood', x, z, 0, 0.42, 0.7, s, 0xb07a52); w.joined('paint', x, z, 0.42, 0.05, 0.82, s, 0x4d5cae); if (r(1) < 0.7) { w.flat('paint', x + 0.28, 0.474, z + 0.3, 0.42, 0.34, 0xeadbb0); w.box('paint', x + 0.3, 0.475, z + 0.62, 0.38, 0.035, 0.035, 0xd8c08a); } }
      else if (hedge(t)) {
        const s = is(hedge); w.joined('stone', x, z, 0, 0.24, 0.84, s, 0xc9b8ae); w.joined('paint', x, z, 0.2, 0.05, 0.66, s, 0x3a2a1e);
        for (let i = 0; i < 6; i++) { const a = x + 0.24 + (i % 2) * 0.5 + (r(10 + i) - 0.5) * 0.16, b = z + 0.24 + (i >> 1) * 0.31 + r(20 + i) * 0.08, q = 0.78 + r(30 + i) * 0.16; bushes.push([a, b, q, Math.floor(r(40 + i) * 12)]); if (r(50 + i) < 0.7) w.box('paint', a - 0.03 + (r(60 + i) - 0.5) * 0.3, 0.34 + r(70 + i) * 0.22, b - 0.03, 0.055, 0.055, 0.03, [0xffffff, 0xf0584a, 0xf6cf4a, 0xe89ad0][(r(80 + i) * 4) | 0]); }
      } else if (t === 37) { w.drum('stone', x + 0.5, 0, z + 0.5, 0.36, 0.12, 0xc9a498); w.drum('stone', x + 0.5, 0.12, z + 0.5, 0.25, 0.85, 0xd8b0a2, 12, 0.22); w.drum('stone', x + 0.5, 0.97, z + 0.5, 0.24, 0.12, 0xd8b0a2, 12, 0.36); w.drum('cap', x + 0.5, 1.09, z + 0.5, 0.38, 0.06); }
      else if (within(t, [88, 90])) { w.drum('stone', x + 0.5, 0, z + 0.55, 0.46, 0.08, 0xa89aa0); w.drum('stone', x + 0.5, 0.08, z + 0.55, 0.36, 0.08, 0xc4b6ba); w.drum('stone', x + 0.5, 0.16, z + 0.55, 0.2, 0.3, 0xd8ccd0, 10, 0.17); w.drum('paint', x + 0.5, 0.46, z + 0.55, 0.17, 0.06, 0xe0a63a, 10, 0.26); this.orbAt.set(x + 0.5, 0.76, z + 0.55); lights.push({ x: x + 0.5, z: z + 0.9, r: 3.6, c: [0.12, 0.6, 0.26] }); }
    }
    // ---- torches and banners, on walls that face the camera
    const face = (x: number, z: number) => solid(x, z) && solid(x - 1, z) && solid(x + 1, z) && inside(g, x, z + 1) && !!floorOf(at(x, z + 1)) && floorOf(at(x, z + 1)) !== 'grass', placed: [number, number][] = [], hung: [number, number][] = [], far = (x: number, z: number, all: [number, number][], d: number) => all.every(([a, b]) => Math.hypot(a - x, (b - z) * 1.15) >= d);
    const torch = (x: number, z: number) => { placed.push([x, z]); const Z = z + 0.5 + THICK / 2, y = H - 0.36; w.box('paint', x + 0.46, y, Z, 0.08, 0.08, 0.1, 0x3a3338); w.box('paint', x + 0.44, y + 0.04, Z + 0.05, 0.12, 0.13, 0.12, 0x57412e); w.box('paint', x + 0.425, y + 0.16, Z + 0.035, 0.15, 0.035, 0.15, 0x2c262b); flames.push([x + 0.5, y + 0.18, Z + 0.11, 0.3]); lights.push({ x: x + 0.5, z: Z + 0.2, r: 7, c: FIRE }); };
    for (const s of spans) if (!s.up) for (const x of [s.x - 1, s.x + s.n]) if (inside(g, x, s.z + 1) && floorOf(at(x, s.z + 1))) torch(x, s.z);
    const spots: [number, number][] = []; for (let z = 1; z < g.h; z++) for (let x = 1; x < g.w - 2; x++) if (face(x, z)) spots.push([x, z]); spots.sort((a, b) => hash(a[0], a[1], 330) - hash(b[0], b[1], 330));
    for (const [x, z] of spots) if (far(x, z, placed, 5.2)) torch(x, z);
    for (const [x, z] of spots) if (far(x, z, placed, 1.9) && far(x, z, hung, 4.4)) { hung.push([x, z]); const Z = z + 0.5 + THICK / 2 + 0.055, c = floorOf(at(x, z + 1)) === 'star' ? 0x31429a : hash(x, z, 331) < 0.7 ? 0x9c1f27 : 0x2f5a3c, y = H - 0.02; w.box('paint', x + 0.2, y, Z, 0.6, 0.035, 0.035, 0xe0a63a); w.face('rug', [[x + 0.25, y, Z + 0.02], [x + 0.75, y, Z + 0.02], [x + 0.75, 0.24, Z + 0.02], [x + 0.5, 0.12, Z + 0.02], [x + 0.25, 0.24, Z + 0.02]], [0, 0, 1], [[0, 0], [0.5, 0], [0.5, 0.5], [0.25, 0.7], [0, 0.5]], c); w.face('paint', [[x + 0.5, 0.57, Z + 0.026], [x + 0.59, 0.45, Z + 0.026], [x + 0.5, 0.33, Z + 0.026], [x + 0.41, 0.45, Z + 0.026]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], 0xf2c052); }
    // standing lamps where no wall can hold a torch
    for (let z = 2; z < g.h - 1; z++) for (let x = 1; x < g.w - 2; x++) { const f = floorOf(at(x, z)); if (!f || f === 'grass' || f === 'star' || !far(x, z, placed, 7.5) || !(solid(x - 1, z) || solid(x + 1, z)) || solid(x, z + 1)) continue; placed.push([x, z]); const X = x + (solid(x - 1, z) ? 0.02 : 0.98), Z = z + 0.5; w.drum('paint', X, 0, Z, 0.13, 0.04, 0x3a3338, 8); w.drum('paint', X, 0.04, Z, 0.028, 0.62, 0x57505a, 6); w.drum('paint', X, 0.62, Z, 0.05, 0.07, 0x3a3338, 8, 0.13); flames.push([X, 0.67, Z + 0.02, 0.24]); lights.push({ x: X + (solid(x - 1, z) ? 0.3 : -0.3), z: Z, r: 6.5, c: FIRE }); }

    // ---- the pool of the Hall of Visions
    let x0 = 99, z0 = 99, x1 = 0, z1 = 0; for (let z = 0; z < g.h; z++) for (let x = 0; x < g.w; x++) if (at(x, z) === 164) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); z0 = Math.min(z0, z); z1 = Math.max(z1, z + 1); } const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; this.pool.set(mx, mz);
    for (const [x, z, W, D] of [[x0 - 0.12, z0 - 0.12, x1 - x0 + 0.24, 0.12], [x0 - 0.12, z1, x1 - x0 + 0.24, 0.12], [x0 - 0.12, z0, 0.12, z1 - z0], [x1, z0, 0.12, z1 - z0]]) w.box('stone', x, 0, z, W, 0.06, D, 0xb9c0f0); lights.push({ x: mx, z: mz, r: 6, c: [0.5, 0.75, 1.9] });
    const poolU = { beat: glow.beat, rise: this.rise, mid: { value: this.pool } }, glass = { transparent: true, blending: T.AdditiveBlending, depthWrite: false } as const;
    const pool = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate(mx, 0.012, mz), new T.ShaderMaterial({ uniforms: poolU, vertexShader: POOL_V, fragmentShader: POOL_F })), beam = new T.Mesh(new T.CylinderGeometry(1.9, 1.75, 2.6, 28, 1, true).translate(0, 1.3, 0), new T.ShaderMaterial({ uniforms: poolU, vertexShader: BEAM_V, fragmentShader: BEAM_F, side: T.DoubleSide, ...glass })); beam.position.set(mx, 0.02, mz); beam.renderOrder = 4;
    const M = { p: [] as number[], u: [] as number[], s: [] as number[], i: [] as number[] }; for (let i = 0; i < 46; i++) { const a = hash(i, 1, 340) * 6.28, r = Math.sqrt(hash(i, 2, 340)) * 2.3, s = [hash(i, 3, 340), hash(i, 4, 340), hash(i, 5, 340)]; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { M.p.push(mx + Math.cos(a) * r, 0, mz + Math.sin(a) * r); M.u.push(u, v); M.s.push(...s); } M.i.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
    const mg = new T.BufferGeometry(); mg.setAttribute('position', new T.Float32BufferAttribute(M.p, 3)); mg.setAttribute('uv', new T.Float32BufferAttribute(M.u, 2)); mg.setAttribute('seed', new T.Float32BufferAttribute(M.s, 3)); mg.setIndex(M.i); const motes = new T.Mesh(mg, new T.ShaderMaterial({ uniforms: poolU, vertexShader: MOTE_V, fragmentShader: MOTE_F, ...glass })); motes.frustumCulled = false; motes.renderOrder = 4; this.group.add(pool, beam, motes);

    // ---- flames
    this.group.add(fires(flames, glow));

    // ---- posts and leaves
    for (const s of spans) {
      const L = s.n, post = s.up ? 0.24 : 0.36, put = (o: number) => { const b = (m: Stuff, y: number, h: number, e: number) => (s.up ? w.box(m, s.x + (1 - THICK) / 2 - 0.05 - e, y, s.z + o - e, THICK + 0.1 + e * 2, h, post + e * 2) : w.box(m, s.x + o - e, y, s.z + (1 - THICK) / 2 - 0.05 - e, post + e * 2, h, THICK + 0.1 + e * 2)); b('brick', 0, H + 0.14, 0); b('cap', H + 0.14, 0.08, 0.05); }; put(0); put(L - post);
      const long = L / 2 - post - 0.01, d = new Works(), metal = METALS[s.d.key] ?? 0xffffff; d.box('wood', 0, 0.02, -0.06, long, H, 0.12, 0xa8663c); for (const y of [0.13, H - 0.17]) d.box('paint', 0, y, -0.075, long, 0.07, 0.15, 0x3a3338); for (let i = 0; i < 3; i++) for (const y of [0.15, H - 0.15]) d.box('paint', long * (0.2 + i * 0.28), y, -0.09, 0.035, 0.035, 0.18, metal); d.box('paint', long - 0.2, 0.28, -0.085, 0.14, 0.2, 0.17, metal); d.box('paint', long - 0.145, 0.33, -0.092, 0.03, 0.08, 0.184, 0x1c1418);
      for (const side of [0, 1]) { // the second leaf hangs the other way round
        const mesh = new T.Group() as unknown as T.Mesh; for (const m of ['wood', 'paint'] as const) { const q = new T.Mesh(d.geometry(m), this.stuff(m)); q.castShadow = q.receiveShadow = true; (mesh as unknown as T.Group).add(q); }
        const o = side ? L - post : post; mesh.position.set(s.up ? s.x + 0.5 : s.x + o, 0, s.up ? s.z + o : s.z + 0.5); const shut = s.up ? (side ? Math.PI / 2 : -Math.PI / 2) : side ? Math.PI : 0; this.leaves.push({ mesh, shut, wide: side ? -2.05 : 2.05, door: s.i, now: 0 }); this.group.add(mesh);
      }
    }
    // ---- chests, each with a lid that lifts
    const plain = chest(0x4fa63a, 0xe0a63a), rich = chest(0xa32638, 0xffd45e);
    for (let z = 0; z < g.h; z++) for (let x = 0; x < g.w; x++) { const t = at(x, z); if (t !== 74 && t !== 76) continue; const [b, l] = t === 74 ? rich : plain, body = new T.Mesh(b, this.stuff('paint')), lid = new T.Mesh(l, this.stuff('paint')); body.position.set(x + 1, 0, z + 0.55); lid.position.set(x + 1, 0.33, z + 0.55 - 0.28); for (const q of [body, lid]) q.castShadow = q.receiveShadow = true; this.group.add(body, lid); this.lids.set(z * 100 + x, { mesh: lid, now: 0 }); }
    this.orb = new T.Mesh(new T.IcosahedronGeometry(0.19, 2), new T.MeshPhongMaterial({ color: 0x35c469, emissive: 0x128a3a, emissiveIntensity: 0.9, specular: 0xffffff, shininess: 40, flatShading: true })); this.orb.position.copy(this.orbAt); this.orb.castShadow = true; this.group.add(this.orb);

    for (const m of w.piles.keys()) { const mesh = new T.Mesh(w.geometry(m), this.stuff(m)); mesh.receiveShadow = true; mesh.castShadow = !['flag', 'red', 'star', 'rug'].includes(m); mesh.frustumCulled = false; if (m === 'rug') mesh.renderOrder = 1; this.group.add(mesh); }
    this.group.add(trees((add) => { for (const [x, z, s, k] of bushes) add(x, z, 0.03, s, k); for (let z = -9; z < g.h + 8; z++) for (let x = -13; x < g.w + 12; x++) { if (x > -3 && x < g.w + 1.5 && z > -2 && z < g.h + 1) continue; if (x >= g.w && z > 19.5 && z < 25.5) continue; if (hash(x, z, 360) < 0.72) add(x + hash(x, z, 361), z + hash(x, z, 362), -0.02, 1.35 + hash(x, z, 363) * 0.5, Math.floor(hash(x, z, 364) * 18)); } }));
    daylight(this.group, glow, g, (x, z) => { const f = inside(g, x, z) ? floorOf(at(x, z)) : null; return f === 'flag' || f === 'red'; }, lights);
    bake(glow, g, blocked, lights, THICK, 6, true);
  }
  private stuff(m: Stuff): T.Material {
    const had = this.mats.get(m); if (had) return had; const big = 192, slab = (r: string[], n: number, k: number, wear: number): ReturnType<typeof brick> => (x, y) => { const i = Math.floor(x / n), j = Math.floor(y / n), u = x % n, v = y % n, gap = u === 0 || v === 0; return step(r, clamp(0.52 + (hash(i, j, k) - 0.5) * 0.5 + (loop(x, y, big, 9, 8, k + 1) - 0.5) * wear - (gap ? 0.42 : 0) + (u === 1 || v === 1 ? 0.12 : 0) - (u === n - 1 || v === n - 1 ? 0.1 : 0)), x, y, 0.4); };
    const ink: Record<Stuff, () => [T.Texture, number]> = {
      flag: () => [swatch(big, slab(['7c4f34', '95613e', 'ab744a', 'bf8856', 'd09c68'], 24, 370, 0.5)), 0.25],
      red: () => [swatch(big, (x, y) => { const a = (x + y) % 16, b = (x - y + 960) % 16, gap = a === 0 || b === 0, i = Math.floor((x + y) / 16), j = Math.floor((x - y + 960) / 16); return step(['2a0a10', '521319', '74191f', '8f2529', 'a93a37'], clamp(0.6 + (hash(((i % 12) + 12) % 12, ((j % 12) + 12) % 12, 373) - 0.5) * 0.34 + (loop(x, y, big, 13, 11, 374) - 0.5) * 0.4 - (gap ? 0.5 : 0) + (a === 1 ? 0.12 : 0)), x, y, 0.35); }), 0.25],
      star: () => [swatch(big, (x, y) => { const s = hash(x, y, 375), t = clamp(0.4 + (loop(x, y, big, 23, 19, 376) - 0.5) * 0.9 + (loop(x, y, big, 5, 5, 377) - 0.5) * 0.4 - (x % 48 === 0 || y % 48 === 0 ? 0.35 : 0)); return s > 0.9985 ? '#ffffff' : s > 0.9955 ? '#aebcf6' : step(['1d2156', '282e70', '353d8c', '4650a8', '5d69c0'], t, x, y, 0.4); }), 0.25],
      grass: () => [swatch(big, (x, y) => step(['3f6b2c', '4b7a30', '588936', '66963c', '76a345'], clamp(0.45 + (loop(x, y, big, 41, 35, 378) - 0.5) * 0.9 + (loop(x, y, big, 2, 6, 379) - 0.5) * 0.36), x, y, 0.9)), 0.25],
      brick: () => [swatch(48, brick(['54201e', '6e2a26', '86382f', '9c4a3a', 'b25c48'], 12, 6, 380)), 1],
      cap: () => [swatch(48, (x, y) => step(['8a4a3a', 'a85e48', 'c0745a', 'd48a6c', 'e0a082'], clamp(0.58 + (loop(x, y, 48, 6, 6, 381) - 0.5) * 0.8 - (x % 24 === 0 || y % 24 === 0 ? 0.4 : 0)), x, y)), 1],
      wood: () => [swatch(48, (x, y) => step(['8a6a50', 'a88464', 'c8a27c', 'e0bc94'], clamp(0.55 - (x % 8 === 0 ? 0.4 : 0) + (loop(x, y, 48, 3, 19, 382) - 0.5) * 0.7), x, y)), 1],
      stone: () => [swatch(48, (x, y) => step(['8c8890', 'a6a2a8', 'c0bcc0', 'd6d2d4'], clamp(0.55 + (loop(x, y, 48, 7, 5, 383) - 0.5) * 0.8), x, y)), 1],
      paint: () => [swatch(48, (x, y) => step(['c8c8c8', 'dedede', 'f0f0f0', 'ffffff'], clamp(0.6 + (loop(x, y, 48, 5, 4, 384) - 0.5) * 0.9), x, y)), 1],
      rug: () => [swatch(48, (x, y) => step(['c4c4c4', 'dadada', 'f0f0f0', 'ffffff'], clamp(0.6 + ((x + y) % 4 === 0 ? -0.2 : 0) + ((x % 24) - 12 === 0 && (y % 24) - 12 === 0 ? 0.4 : 0) + (loop(x, y, 48, 5, 4, 385) - 0.5) * 0.5), x, y)), 1],
    };
    const [map, scale] = ink[m](); map.repeat.set(scale, scale); const mat = new T.MeshLambertMaterial({ map, vertexColors: true, side: T.DoubleSide, polygonOffset: m === 'rug', polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    mat.onBeforeCompile = (p) => {
      Object.assign(p.uniforms, this.glow);
      p.vertexShader = p.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt, vN;`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.)).xyz; vN = mat3(modelMatrix) * normal;');
      p.fragmentShader = p.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt, vN; ${GLOW}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 n = normalize(vN); float up = step(.5, n.y), high = smoothstep(.6, .95, vAt.y); vec4 lamp = glowAt(vAt.xz + n.xz * .3); diffuseColor.rgb *= mix(1., lamp.a, up * (1. - smoothstep(0., .3, vAt.y))); totalEmissiveRadiance += diffuseColor.rgb * lamp.rgb * (up > .5 ? mix(1., .34, high) : 1.05 - .5 * abs(vAt.y - .5)); ${m === 'star' ? 'float s = step(.6, diffuseColor.r); totalEmissiveRadiance += vec3(.5, .6, 1.) * s * (.4 + .6 * sin(beat * 2. + vAt.x * 7. + vAt.z * 11.));' : ''} } ${m === 'grass' ? '' : gloom('.5, .54, .7', '.72, .74, .84')}`);
    }; mat.customProgramCacheKey = () => 'keep' + (m === 'star' || m === 'grass' ? m : ''); this.mats.set(m, mat); return mat;
  }
  /** Move the doors, lids, Orb and apparition along. Returns true while something that casts a shadow is moving. */
  update(rooms: Rooms, x: number, z: number, time: number, at: number, first: boolean): boolean {
    const dt = clamp((at - this.last) / 1000, 0, 0.1); this.last = at; let busy = first || this.changed; this.changed = false; const near = (now: number, to: number) => (first ? to : now < to ? Math.min(to, now + dt * 2.6) : Math.max(to, now - dt * 2.6)), soft = (t: number) => t * t * (3 - 2 * t);
    for (const l of this.leaves) { const to = rooms.open.includes(l.door) ? 1 : 0; if (l.now !== to || first) { l.now = near(l.now, to); busy = true; } l.mesh.rotation.y = l.shut + soft(l.now) * l.wide; }
    for (const [k, l] of this.lids) { const to = rooms.chests.includes(k) ? 1 : 0; if (l.now !== to || first) { l.now = near(l.now, to); busy = true; } l.mesh.rotation.x = -soft(l.now) * 1.75; }
    if (this.orb.visible !== rooms.orb) busy = true; this.orb.visible = rooms.orb; this.orb.position.y = this.orbAt.y + Math.sin(time * 1.4) * 0.03; this.orb.rotation.y = time * 0.7; this.rise.value = rooms.vision;
    if (!this.mage || this.mage.img !== rooms.mage.img) { if (this.mage) this.group.remove(this.mage.mesh); const g = new T.BufferGeometry(), n = 16, m = rooms.mage.t % n, r = Math.floor(rooms.mage.t / n), s = 2.7, X = this.pool.x, Z = this.pool.y + 0.5; g.setAttribute('position', new T.Float32BufferAttribute([X - s / 2, 0.25, Z, X + s / 2, 0.25, Z, X + s / 2, 0.25 + s * 0.88, Z - s * 0.42, X - s / 2, 0.25 + s * 0.88, Z - s * 0.42], 3)); g.setAttribute('uv', new T.Float32BufferAttribute([m / n, 1 - (r + 1) / n, (m + 1) / n, 1 - (r + 1) / n, (m + 1) / n, 1 - r / n, m / n, 1 - r / n], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
      const mat = new T.ShaderMaterial({ uniforms: { pic: { value: finish(new T.CanvasTexture(rooms.mage.img), false, false) }, beat: this.glow.beat, rise: this.rise }, vertexShader: 'varying vec2 uv0; uniform float beat; void main() { uv0 = uv; vec3 p = position; p.y += sin(beat * 1.3) * .07; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }', fragmentShader: `varying vec2 uv0; uniform sampler2D pic; uniform float beat, rise; ${NOISE} void main() { vec4 c = texture2D(pic, uv0); if (c.a < .5 || rise <= 0.) discard; vec2 p = floor(uv0 * 1536.); float v = fract(uv0.y * 16.), n = hash2(floor(p / 2.)); if (n > rise * 1.4) discard; float l = dot(c.rgb, vec3(.3, .6, .1)); vec3 q = mix(c.rgb, vec3(.5, .75, 1.5) * (l * 1.3 + .08), .5) * 1.35; q *= .9 + .12 * sin(p.y * 1.1 - beat * 7.); gl_FragColor = vec4(q + vec3(.05, .1, .3), rise * .88 * smoothstep(.0, .28, v)); }`, transparent: true, depthWrite: false }); const mesh = new T.Mesh(g, mat); mesh.renderOrder = 5; this.group.add(mesh); this.mage = { mesh, mat, img: rooms.mage.img }; }
    this.mage.mesh.visible = rooms.vision > 0; return busy;
  }
}
