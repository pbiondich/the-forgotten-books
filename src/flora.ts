// Everything that grows in the 3D world: trees with a body of leaves you can see into, firs with drooping boughs,
// toadstools, and the grass, flowers, ferns and reeds at the hero's feet. All of it is invented; the original's map only
// says where the woods are. Each kind of tree is built once out of small cards of painted leaves and then drawn many
// times over by the graphics chip, so a whole forest costs a dozen calls.
import * as T from 'three';
import { clamp, hash, noise } from './redraw.ts';
import { NOISE, finish } from './mason.ts';

/** One tree: where it stands, how big it is, which picture of the old sheet it was (0 to 11 broad, 12 to 17 firs) and what colour, if not its land's own. */
export interface Tree3D { x: number; y: number; z: number; size: number; k: number; tint?: readonly [number, number, number] }
type Tone = readonly [number, number, number];
/** The middle colour of each kind of leaf, by land: three broad kinds, then needles. As light, not as the eye sees it. */
const LEAF: Tone[][] = [
  [[0.05, 0.15, 0.03], [0.085, 0.185, 0.035], [0.135, 0.19, 0.035], [0.025, 0.095, 0.05]],
  [[0.24, 0.06, 0.2], [0.42, 0.11, 0.03], [0.04, 0.2, 0.15], [0.05, 0.065, 0.2]],
];
const SHEET_W = 128, SHEET_H = 96, CELL = 32;
/** Four clumps of leaves, two fir boughs, bark, and the two caps of the toadstools, as shades of grey: the shader gives each tree its colours. */
function sheet(): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = SHEET_W; c.height = SHEET_H; const g = c.getContext('2d')!, d = g.createImageData(SHEET_W, SHEET_H), a = d.data;
  const put = (x: number, y: number, v: number) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= SHEET_W || y >= SHEET_H) return; const i = (y * SHEET_W + x) * 4; a[i] = a[i + 1] = a[i + 2] = clamp(v) * 255; a[i + 3] = 255; };
  const soft = (x: number, y: number) => { const i = (y * SHEET_W + x) * 4; return a[i + 3] > 0; };
  for (let n = 0; n < 4; n++) { // leaves laid from the rim inward and from below upward, so that each overlaps the last like slates
    const ox = n * CELL, leaves = Array.from({ length: 46 }, (_, i) => { const t = i / 46, r = Math.sqrt(1 - t) * 12.2 * (0.9 + hash(i, n, 700) * 0.16), q = i * 2.39996 + n; return { x: ox + 16 + Math.cos(q) * r, y: 16 + Math.sin(q) * r * 0.94, a: Math.atan2(Math.sin(q) + 0.5, Math.cos(q)) + (hash(i, n, 701) - 0.5) * 1.3, s: 2.5 + hash(i, n, 702) * 1.3, v: 0.4 - Math.sin(q) * (r / 13) * 0.26 + t * 0.2 + (hash(i, n, 703) - 0.5) * 0.26 }; });
    for (const l of leaves) { const u = Math.cos(l.a), w = Math.sin(l.a); for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) { const X = Math.floor(l.x) + x, Y = Math.floor(l.y) + y; if (X < ox + 1 || X > ox + CELL - 2 || Y < 1 || Y > CELL - 2) continue; const p = (x * u + y * w) / (l.s * 1.35), q = (y * u - x * w) / (l.s * 0.78), e = p * p + q * q * (1 + Math.max(0, p) * 0.9); if (e > 1) continue; put(X, Y, l.v + (e > 0.62 ? -0.15 : 0) + (Math.abs(q) < 0.16 && p > -0.6 ? 0.09 : 0) + (y < -l.s * 0.35 ? 0.09 : 0)); } }
  }
  for (let n = 0; n < 2; n++) { // a bough of fir, hanging from the middle of the top edge
    const ox = n * CELL; for (let y = 0; y < 31; y++) for (let x = 0; x < CELL; x++) { const dx = x + 0.5 - 16, q = y / 31, wide = 2.5 + Math.sin(Math.min(1, q * 1.12) * Math.PI * 0.62) * 12.4, comb = Math.abs(((Math.abs(dx) * 0.9 + y * 1.15 + n * 2) % 5) - 2.5); if (Math.abs(dx) > wide - (y % 5) * 0.62 - hash(x, y >> 1, 710 + n) * 1.6 || (y > 27 - Math.abs(dx) * 0.55 + hash(x >> 1, n, 712) * 4)) continue; put(ox + x, CELL + y, 0.24 + q * 0.34 + comb * 0.11 - (Math.abs(dx) < 1 ? 0.12 : 0) + (hash(x, y, 713) - 0.5) * 0.12); }
  }
  for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) put(64 + x, CELL + y, 0.46 + (noise(x / 1.7, y / 9, 720) - 0.5) * 0.9 - (noise(x / 2.4, y / 4, 721) > 0.68 ? 0.2 : 0)); // bark
  for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) put(96 + x, CELL + y, 0.2 + noise(x / 3, y / 3, 722) * 0.16); // the dark inside a tree
  for (let n = 0; n < 2; n++) for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) { const spot = [[5, 9, 3.4], [15, 5, 2.6], [23, 11, 3.8], [12, 17, 2.7], [29, 20, 2.5], [2, 22, 2.3], [20, 22, 2.1]].some(([p, q, r]) => { let e = Math.abs(x - p); e = Math.min(e, CELL - e); return e * e + (y - q) ** 2 * 1.2 < r * r; }); put(n * CELL + x, 64 + y, spot ? 1 : 0.62 - (y / CELL) * 0.3 + (noise(x / 4, y / 4, 723 + n) - 0.5) * 0.2); }
  for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) put(64 + x, 64 + y, 0.72 - (x % 4 === 0 ? 0.3 : 0) + (hash(x, y, 725) - 0.5) * 0.1); // gills and stem
  for (let y = 0; y < SHEET_H; y++) for (let x = 0; x < SHEET_W; x++) if (!soft(x, y)) { const i = (y * SHEET_W + x) * 4; a[i] = a[i + 1] = a[i + 2] = 70; } // so that small sizes fade into shade, not into black
  g.putImageData(d, 0, 0); return c;
}
type P3 = [number, number, number];
/** One kind of tree, made of cards and a few solid faces. `role`: 0 leaves, 1 bark, 2 cap of a toadstool, 3 its stem. */
class Growth {
  p: number[] = []; n: number[] = []; u: number[] = []; s: number[] = []; i: number[] = [];
  quad(q: P3[], n: P3[], cell: [number, number], shade: number[], role: number, sway: number[], uv: [number, number][] = [[0, 1], [1, 1], [1, 0], [0, 0]]) { const b = this.p.length / 3; q.forEach((v, k) => { this.p.push(...v); this.n.push(...n[k % n.length]); this.u.push((cell[0] * CELL + 0.6 + uv[k][0] * (CELL - 1.2)) / SHEET_W, 1 - (cell[1] * CELL + 0.6 + uv[k][1] * (CELL - 1.2)) / SHEET_H); this.s.push(shade[k % shade.length], role, sway[k % sway.length]); }); this.i.push(b, b + 1, b + 2); if (q.length > 3) this.i.push(b, b + 2, b + 3); }
  /** A tapering, slightly bent stem. */
  stem(h: number, r0: number, r1: number, lean: number, role = 1, cell: [number, number] = [2, 1], sides = 5) { for (let k = 0; k < sides; k++) { const a = (k / sides) * 6.2832, b = ((k + 1) / sides) * 6.2832, at = (w: number, y: number, r: number): P3 => [Math.cos(w) * r + (y ? lean : 0), y, Math.sin(w) * r]; this.quad([at(a, 0, r0), at(b, 0, r0), at(b, h, r1), at(a, h, r1)], [[Math.cos(a), 0.1, Math.sin(a)], [Math.cos(b), 0.1, Math.sin(b)], [Math.cos(b), 0.1, Math.sin(b)], [Math.cos(a), 0.1, Math.sin(a)]], cell, [0.8, 0.8, 0.5, 0.5], role, [0]); } }
  /** A solid ball: the dark heart of a tree, or a cap. */
  ball(c: P3, r: P3, rings: number, sides: number, from: number, to: number, cell: [number, number], role: number, shade: (y: number) => number) {
    for (let j = 0; j < rings; j++) for (let k = 0; k < sides; k++) { const A = from + ((to - from) * j) / rings, B = from + ((to - from) * (j + 1)) / rings, a = (k / sides) * 6.2832, b = ((k + 1) / sides) * 6.2832, d = (w: number, e: number): P3 => [Math.cos(w) * Math.cos(e), Math.sin(e), Math.sin(w) * Math.cos(e)], q = [d(a, A), d(b, A), d(b, B), d(a, B)]; this.quad(q.map((v) => [c[0] + v[0] * r[0], c[1] + v[1] * r[1], c[2] + v[2] * r[2]]) as P3[], q, cell, q.map((v) => shade(v[1])), role, [0.6], [[k / sides, 1 - j / rings], [(k + 1) / sides, 1 - j / rings], [(k + 1) / sides, 1 - (j + 1) / rings], [k / sides, 1 - (j + 1) / rings]]); }
  }
  geometry() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); g.setAttribute('leaf', new T.Float32BufferAttribute(this.s, 3)); g.setIndex(this.i); return g; }
}
const unit = ([x, y, z]: P3): P3 => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** A broad tree: a trunk, and lobes of leaves round it. The cards face the way the camera looks from, because it never goes round behind. */
function broad(k: number): T.BufferGeometry {
  const g = new Growth(), h = (n: number, m = 0) => hash(k * 31 + n, m, 740), lean = (h(1) - 0.5) * 0.07, mid: P3 = [lean, 0.5, 0], tall = k % 3 === 1 ? 1.12 : k % 3 === 2 ? 0.92 : 1; g.stem(0.34, 0.052, 0.034, lean * 0.7);
  for (const s of [-1, 1]) { const x = lean * 0.7, w = 0.013; g.quad([[x - w, 0.2, 0.02], [x + w, 0.2, 0.02], [x + s * 0.13 + w, 0.4, 0.03], [x + s * 0.13 - w, 0.4, 0.03]], [[s * 0.5, 0.2, 0.8]], [2, 1], [0.5], 1, [0]); }
  const lobes: [P3, number][] = [[[lean, 0.56 * tall + 0.02, 0], 0.225]]; const n = 5 + (k % 2); for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832 + h(i, 2) * 0.7, r = 0.185 + h(i, 3) * 0.05; lobes.push([[lean + Math.cos(a) * r * 1.12, 0.43 + h(i, 4) * 0.12 + (tall - 1) * 0.1, Math.sin(a) * r * 0.85], 0.135 + h(i, 5) * 0.045]); }
  g.ball([mid[0], 0.47, -0.02], [0.27, 0.2 * tall, 0.22], 4, 8, -1.2, 1.5, [3, 1], 0, (y) => 0.5 + y * 0.2);
  lobes.forEach(([c, r], b) => { const m = b ? 6 : 12; for (let i = 0; i < m; i++) {
    const y = 1 - ((i + 0.5) / m) * 1.45, a = i * 2.39996 + b * 1.7 + h(b, i), q = Math.sqrt(Math.max(0, 1 - y * y)); let out: P3 = [Math.cos(a) * q, y, Math.sin(a) * q]; if (out[2] < -0.35) out = [out[0], out[1], -out[2] * 0.7]; out = unit(out);
    const at: P3 = [c[0] + out[0] * r * 0.86, c[1] + out[1] * r * 0.8, c[2] + out[2] * r * 0.86], face = unit([out[0] * 0.8, out[1] * 0.7 + 0.5, out[2] * 0.8 + 0.62]), side = unit(cross([0, 1, 0], face)), up = cross(face, side), z = (0.115 + h(i, b + 9) * 0.035) * (b ? 1 : 1.12), t = (h(i, b + 20) - 0.5) * 1.1, ct = Math.cos(t), st = Math.sin(t);
    const v = ([p, w]: [number, number]): P3 => { const X = (p * ct - w * st) * z, Y = (p * st + w * ct) * z; return [at[0] + side[0] * X + up[0] * Y, at[1] + side[1] * X + up[1] * Y, at[2] + side[2] * X + up[2] * Y]; }, whole = (p: P3): P3 => unit([(p[0] - mid[0]) * 1.1, (p[1] - 0.4) * 1.35, p[2] * 1.1]), corners = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as [number, number][]).map(v);
    g.quad(corners, corners.map((p) => { const w = whole(p); return unit([w[0] + out[0] * 0.7, w[1] + out[1] * 0.7, w[2] + out[2] * 0.7]); }), [(i + b) % 4, 0], corners.map((p) => clamp(0.46 + (p[1] - 0.32) * 1.35 + Math.hypot(p[0] - mid[0], p[2]) * 0.45, 0.32, 1.16)), 0, corners.map((p) => (p[1] - 0.2) * 1.6));
  } }); return g.geometry();
}
/** A fir: whorls of boughs, each hanging over the one below. */
function fir(k: number): T.BufferGeometry {
  const g = new Growth(), h = (n: number, m = 0) => hash(k * 37 + n, m, 750), tiers = 7, top = 1.0 + (k % 3) * 0.06; g.stem(0.5, 0.04, 0.02, 0);
  { const low: P3 = [0, 0.14, 0], n = 7; for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832; g.quad([[Math.cos(a) * 0.17, low[1], Math.sin(a) * 0.17], [Math.cos(b) * 0.17, low[1], Math.sin(b) * 0.17], [0, top * 0.9, 0]], [[Math.cos(a), 0.4, Math.sin(a)]], [3, 1], [0.35, 0.35, 0.6], 0, [0, 0, 1]); } }
  for (let j = 0; j < tiers; j++) {
    const q = j / (tiers - 1), y = 0.3 + q * (top - 0.36), r = 0.31 * (1 - q) + 0.062, n = Math.round(9 - q * 4), drop = 0.1 + r * 0.42;
    for (let i = 0; i < n; i++) { const a = ((i + (j % 2) * 0.5) / n) * 6.2832 + (h(j, i) - 0.5) * 0.3; if (Math.sin(a) < -0.72 && q < 0.8) continue; const c = Math.cos(a), s = Math.sin(a), R = r * (0.88 + h(j, i + 20) * 0.26), w = (R * 3.3) / n + 0.035, o = 0.0;
      const p: P3[] = [[c * R - s * -w, y - drop, s * R + c * -w], [c * R - s * w, y - drop, s * R + c * w], [c * o - s * w * 0.55, y + 0.045, s * o + c * w * 0.55], [c * o + s * w * 0.55, y + 0.045, s * o - c * w * 0.55]]; g.quad(p, [unit([c, 0.55, s]), unit([c, 0.55, s]), unit([c, 1.1, s]), unit([c, 1.1, s])], [(i + j) % 2, 1], [0.98 + q * 0.12, 0.98 + q * 0.12, 0.42 + q * 0.3, 0.42 + q * 0.3], 0, [0.4 + q * 0.7, 0.4 + q * 0.7, q * 0.7, q * 0.7]); }
  }
  for (const a of [0, 1.05, 2.1]) { const c = Math.cos(a) * 0.045, s = Math.sin(a) * 0.045; g.quad([[-c, top - 0.12, -s], [c, top - 0.12, s], [c * 0.4, top + 0.1, s * 0.4], [-c * 0.4, top + 0.1, -s * 0.4]], [[0, 0.8, 0.5]], [0, 1], [1.1], 0, [1], [[0.3, 0.9], [0.7, 0.9], [0.6, 0.2], [0.4, 0.2]]); }
  return g.geometry();
}
/** A toadstool as tall as a tree, for the Realm. */
function toadstool(k: number): T.BufferGeometry {
  const g = new Growth(), wide = k % 2 ? 0.26 : 0.34, high = k % 2 ? 0.3 : 0.24, y = k % 2 ? 0.42 : 0.4; g.stem(y + 0.06, 0.085, 0.055, 0.02, 3, [2, 2], 8);
  g.ball([0.02, y, 0], [wide, high, wide], 5, 14, 0, 1.57, [k % 2, 2], 2, (v) => 0.78 + v * 0.34);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.2832, b = ((i + 1) / 14) * 6.2832; g.quad([[0.02 + Math.cos(a) * wide, y, Math.sin(a) * wide], [0.02 + Math.cos(b) * wide, y, Math.sin(b) * wide], [0.02 + Math.cos(b) * 0.05, y + 0.05, Math.sin(b) * 0.05], [0.02 + Math.cos(a) * 0.05, y + 0.05, Math.sin(a) * 0.05]], [[Math.cos(a), -0.3, Math.sin(a)]], [2, 2], [0.62, 0.62, 0.25, 0.25], 3, [0.5]); }
  return g.geometry();
}
export interface FloraU { wind: T.IUniform<number>; /** A fight's clearing: middle and radius. */ gap: T.IUniform<T.Vector3>; dusk: T.IUniform<number>; /** The hero, whom no tree may hide: x, height, z, and how much to give way. */ hero: T.IUniform<T.Vector4>; /** How stormy it is, 0 to 1. */ gale: T.IUniform<number>; snow: T.IUniform<number> }
export const floraU = (): FloraU => ({ wind: { value: 0 }, gap: { value: new T.Vector3() }, dusk: { value: 0 }, hero: { value: new T.Vector4(0, 0, 0, 0) }, gale: { value: 0 }, snow: { value: 0 } });
const WAVE = `uniform float wind, gale; uniform vec3 gap; uniform vec4 hero;
vec2 gust(vec2 at) { float w = sin(wind * .9 - at.x * .55 - at.y * .22) * .5 + sin(wind * .53 - at.x * .21 + at.y * .4) * .5; return vec2(.55 + w * .6, w * .22) * (1. + gale * 1.6); } // the wind crosses the land in slow waves, so that a wood stirs as one`;
/** The kinds of tree, shared by every wood in the game. */
export class Flora {
  readonly u = floraU(); private kinds: T.BufferGeometry[]; private skin: T.Texture; readonly mat: T.MeshLambertMaterial; readonly shade: T.MeshDepthMaterial;
  constructor() {
    this.kinds = [0, 1, 2, 3, 4, 5].map(broad).concat([0, 1, 2].map(fir), [0, 1].map(toadstool)); this.skin = finish(new T.CanvasTexture(sheet()), false);
    const moved = `#include <begin_vertex>
      vec4 root = instanceMatrix * vec4(0., 0., 0., 1.); float give = 0.;
      { vec2 g = gust(root.xz); float own = root.x * 2.3 + root.z * 1.7; transformed.x += leaf.z * (g.x * .02 + sin(wind * 2.1 + own + position.y * 6. + position.z * 5.) * .0085 * (1. + gale)); transformed.y += leaf.z * sin(wind * 1.7 + own + position.x * 9.) * .006; transformed.z += leaf.z * g.y * .02;
        if (gap.z > 0. && (distance(root.xz, gap.xy) < gap.z || root.z > gap.y && abs(root.x - gap.x) < gap.z * 1.7)) transformed = vec3(0., -50., 0.); }`;
    const m = (this.mat = new T.MeshLambertMaterial({ map: this.skin, alphaTest: 0.5, side: T.DoubleSide })); m.onBeforeCompile = (p) => {
      Object.assign(p.uniforms, this.u); p.vertexShader = p.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 leaf; varying vec3 vLeaf, vRoot, vHere; ${WAVE}`).replace('#include <begin_vertex>', moved + '\nvLeaf = leaf; vRoot = root.xyz; vHere = (instanceMatrix * vec4(transformed, 1.)).xyz;');
      p.fragmentShader = p.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vLeaf, vRoot, vHere; uniform vec4 hero; uniform float dusk, snow; ${NOISE}`)
        .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
        .replace('#include <color_fragment>', `{ float v = diffuseColor.r, k = vLeaf.x; vec3 c = vColor.rgb; v = sqrt(v); // the sheet is grey; the light on a leaf turns it warm, the shade under it cool
          if (vLeaf.y < .5) { float t = clamp(v * k * 1.25 - .05, 0., 1.3); vec3 low = c * vec3(.16, .26, .42), high = c * vec3(1.75, 1.5, 1.05) + vec3(.05, .045, .0); diffuseColor.rgb = t < .55 ? mix(low, c * .82, t / .55) : mix(c * .82, high, (t - .55) / .6); }
          else if (vLeaf.y < 1.5) diffuseColor.rgb = mix(vec3(.035, .02, .018), vec3(.24, .14, .075), v * k);
          else if (vLeaf.y < 2.5) { bool spot = v > .9; diffuseColor.rgb = (spot ? vec3(.86, .82, .74) : c * (v * v * 2.2)) * k; }
          else diffuseColor.rgb = vec3(.44, .37, .47) * v * k; }
          if (snow > .01) { float lie = smoothstep(.75, 1.05, vLeaf.x + (hash2(floor(vHere.xz * 26.)) - .5) * .25) * snow; if (vLeaf.y < .5 || vLeaf.y > 1.5 && vLeaf.y < 2.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.58, .64, .74), lie); }
          { // leaves that would hide the hero thin out into dots
            vec3 o = vHere - hero.xyz; float up = o.y - .5; vec2 q = vec2(o.x / .74, (o.z - up * 1.236) / 1.02); float near = hero.w * smoothstep(1., .55, length(q)) * step(-.06, o.z + max(o.y, 0.) * .44); vec2 s = floor(gl_FragCoord.xy / 2.); float b = fract(dot(mod(s, 4.), vec2(.5, .3125)) + dot(floor(mod(s, 4.) / 2.), vec2(.125, .1875)) + .06); if (near * 1.02 > b) discard; }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\nif (vLeaf.y > 1.5) totalEmissiveRadiance += diffuseColor.rgb * (.1 + diffuseColor.rgb * dusk * 1.7) * (vLeaf.y < 2.5 ? 1. : .35);`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS > 0\nif (vLeaf.y < .5) reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * vec3(1.1, 1., .5) * pow(clamp(dot(normalize(vViewPosition), -directionalLights[0].direction) * .5 + .5, 0., 1.), 2.) * .12;\n#endif`); // a little sun comes through
    }; m.customProgramCacheKey = () => 'flora';
    this.shade = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: this.skin, alphaTest: 0.5, side: T.DoubleSide }); this.shade.onBeforeCompile = (p) => { Object.assign(p.uniforms, this.u); p.vertexShader = p.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 leaf; ${WAVE}`).replace('#include <begin_vertex>', moved); };
  }
  /** The colours and shape of one tree: which of the kinds, and its middle colour. */
  private look(t: Tree3D, land: number): [number, Tone] {
    const r = hash(Math.round(t.x * 48), Math.round(t.z * 48), 760), m = 0.8 + r * 0.42, w = (hash(Math.round(t.z * 48), Math.round(t.x * 48), 761) - 0.5) * 0.22;
    if (land && (t.k === 10 || t.k === 11)) return [9 + (t.k & 1), t.k & 1 ? [0.09, 0.34, 0.42] : [0.5, 0.07, 0.17]]; const pine = t.k > 11, c = t.tint ?? LEAF[land][pine ? 3 : t.k % 3];
    return [pine ? 6 + (t.k % 3) : t.k % 6, [c[0] * m * (1 + w), c[1] * m, c[2] * m * (1 - w)]];
  }
  wood(): Wood { return new Wood(this.kinds, this.mat, this.shade, (t, land) => this.look(t, land)); }
  /** A wood that stays as it is: the trees of a town or of a castle's grounds. */
  grove(trees: Tree3D[], land: number): T.Group {
    const all = new T.Group(), plots = new Map<string, Tree3D[]>(); for (const t of trees) { const k = `${Math.floor(t.x / 9)},${Math.floor(t.z / 9)}`; let p = plots.get(k); if (!p) plots.set(k, (p = [])); p.push(t); } // in plots, so that only those in view are drawn
    for (const p of plots.values()) { const w = this.wood(); w.plant([p], land); w.fix(); all.add(w.group); } return all;
  }
}
/** A set of trees drawn together. It can be planted anew as the hero walks on. */
export class Wood {
  readonly group = new T.Group(); private stands: (T.InstancedMesh | null)[] = [];
  constructor(private kinds: T.BufferGeometry[], private mat: T.Material, private shade: T.MeshDepthMaterial, private look: (t: Tree3D, land: number) => [number, Tone]) {}
  plant(lists: Tree3D[][], land: number) {
    const sorted: { t: Tree3D; c: Tone }[][] = this.kinds.map(() => []); for (const l of lists) for (const t of l) { const [k, c] = this.look(t, land); sorted[k].push({ t, c }); }
    sorted.forEach((all, k) => {
      let m = this.stands[k]; if (!all.length) { if (m) m.count = 0; return; }
      if (!m || m.instanceMatrix.count < all.length) { if (m) { this.group.remove(m); m.dispose(); } m = new T.InstancedMesh(this.kinds[k], this.mat, Math.ceil(all.length * 1.4) + 8); m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count * 3), 3); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.customDepthMaterial = this.shade; this.stands[k] = m; this.group.add(m); }
      const M = m.instanceMatrix.array as Float32Array, C = m.instanceColor!.array as Float32Array; all.forEach(({ t, c }, i) => { const h = hash(Math.round(t.x * 48), Math.round(t.z * 48), 762), s = t.size, turn = (h - 0.5) * 0.7, flip = h * 7 % 1 > 0.5 ? -1 : 1, wide = s * (0.94 + ((h * 13) % 1) * 0.16), co = Math.cos(turn) * wide, si = Math.sin(turn) * wide; M.set([co * flip, 0, -si * flip, 0, 0, s * (0.94 + ((h * 29) % 1) * 0.18), 0, 0, si, 0, co, 0, t.x, t.y, t.z, 1], i * 16); C.set(c, i * 3); });
      m.count = all.length; m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true;
    });
  }
  /** These trees will not be planted again: work out where they stand, so that they can be left out when they are not in view. */
  fix() { for (const m of this.stands) if (m) { m.computeBoundingSphere(); m.boundingSphere!.radius += 0.6; m.frustumCulled = true; } }
  free() { for (const m of this.stands) m?.dispose(); }
}
