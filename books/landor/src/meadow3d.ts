// What grows underfoot in the 3D world: tufts of grass that lean in the wind and part round the hero's legs, flowers,
// ferns under the trees and reeds in the swamp. Every tuft is a little card facing south, where the camera hangs, and all
// of them are drawn in one go. They take their colour from the ground they stand on, so a meadow has no seams.
import * as T from 'three';
import { clamp, hash } from './redraw.ts';

/** What a tuft can be. */
export const GRASS = 0, TALL = 5, FLOWER = 9, FERN = 11, REED = 12, WEED = 13;
const CELL = 24, KINDS = 14;
/** Pictures in a row: short grass five times, tall grass four times, flowers twice, fern, reeds, a leafy weed. Grey, for the shader to colour; white marks a petal, near black a stalk. */
function sheet(): T.DataTexture {
  const c = document.createElement('canvas'); c.width = CELL * KINDS; c.height = CELL; const g = c.getContext('2d')!, put = (k: number, x: number, y: number, v: number, a = 1) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= CELL || y >= CELL) return; const q = Math.round(clamp(v) * 255); g.fillStyle = `rgba(${q},${Math.round(a * 255)},0,1)`; g.fillRect(k * CELL + x, CELL - 1 - y, 1, 1); };
  const blade = (k: number, x: number, h: number, lean: number, wide: number) => { for (let y = 0; y < h; y++) { const q = y / h, X = x + lean * q * q * h; for (let w = 0; w < (q < 0.55 ? wide : 1); w++) put(k, X + w, y, 0.2 + q * 0.62 + (w ? -0.1 : 0)); } };
  // each tuft fans out from a root of its own width: some tight and upright, some loose, some blown to one side
  for (const [k, n, low, high, root, fan, side] of [[0, 9, 4, 10, 4, 0.55, 0], [1, 7, 3, 7, 7, 0.35, 0.15], [2, 11, 4, 9, 8.5, 0.3, -0.1], [3, 6, 5, 12, 2.5, 0.7, 0.1], [4, 5, 2, 6, 5, 0.5, -0.2], [5, 11, 8, 18, 4, 0.5, 0], [6, 9, 7, 20, 3, 0.45, 0.2], [7, 12, 6, 15, 7, 0.4, -0.12], [8, 7, 9, 22, 2.5, 0.42, 0.08]] as const) for (let i = 0; i < n; i++) { const q = n > 1 ? (i / (n - 1)) * 2 - 1 : 0, r = hash(i, k, 802); blade(k, 11.5 + q * root + (hash(i, k, 801) - 0.5) * 2.4, low + (high - low) * r * (1.15 - Math.abs(q) * 0.55), q * fan + side + (hash(i, k, 803) - 0.5) * 0.45, hash(i, k, 804) > 0.45 ? 2 : 1); }
  for (const [x, y] of [[7, 15], [12, 19], [15, 13]]) for (let q = 0; q < 5; q++) { put(6, x + 1 + (q & 1), y + q - 1, 0.86); put(6, x + 2 - (q & 1), y + q - 2, 0.6); }
  for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2.7, n = 5 + hash(i, 13, 802) * 4; for (let q = 0; q < n; q++) for (let w = -1; w <= 1; w++) if (Math.abs(w) < 1.6 * Math.sin((q / n) * 3.1) + 0.3) put(13, 12 + Math.sin(a) * (q + 1) + w * Math.cos(a), 1 + Math.cos(a) * (q + 1) - w * Math.sin(a), 0.3 + (q / n) * 0.4 + (w === 0 ? 0.12 : 0)); }
  for (const k of [9, 10]) { for (let i = 0; i < 7; i++) blade(k, 4 + i * 2.4, 3 + hash(i, k, 805) * 4, (i - 3) * 0.16, 1); const heads = k === 9 ? [[6, 12], [14, 15], [19, 9]] : [[4, 9], [10, 13], [16, 11], [20, 14]]; for (const [x, y] of heads) { for (let q = 0; q < y; q++) put(k, x, q, 0.42); const petals = k === 9 ? [[0, 1], [0, 2], [1, 0], [2, 0], [-1, 0], [-2, 0], [0, -1], [1, 1], [-1, 1]] : [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1]]; for (const [a, b] of petals) put(k, x + a, y + b, a + b > 0 ? 1 : 0.82, 0); put(k, x, y, 0.5, 0.5); } }
  for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2.5, n = 13 - Math.abs(i - 3); for (let q = 0; q < n; q++) { const x = 12 + Math.sin(a) * q * (0.8 + q * 0.02), y = 1 + Math.cos(a) * q * 0.95 - (q * q) * 0.012 * Math.abs(a); put(11, x, y, 0.4 + q * 0.035); if (q > 2 && q % 2) for (const s of [-1, 1]) for (let w = 1; w < 3.4 - q * 0.16; w++) put(11, x + s * w * Math.cos(a), y - s * w * Math.sin(a) + 0.4, 0.34 + q * 0.04); } }
  for (let i = 0; i < 8; i++) blade(12, 4 + i * 2, 9 + hash(i, 7, 806) * 13, (i - 3.5) * 0.09 + (hash(i, 7, 807) - 0.5) * 0.5, 1); for (const [x, y, to] of [[8, 17, -1], [15, 13, 1]]) { for (let q = 0; q < y; q++) put(12, x + (to * q * q * 0.6) / (y * y), y - y + q, 0.35); for (let q = -2; q < 3; q++) { put(12, x + to, y + q, 0.34, 0.25); if (q > -2 && q < 2) put(12, x + to + 1, y + q, 0.2, 0.25); } put(12, x + to, y + 3, 0.6); }
  const d = g.getImageData(0, 0, c.width, CELL).data, out = new Uint8Array(d.length), W = c.width; for (let y = 0; y < CELL; y++) for (let x = 0; x < W; x++) { const p = (y * W + x) * 4, to = ((CELL - 1 - y) * W + x) * 4; let from = d[p + 3] ? p : -1; for (const [a, b] of [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) if (from < 0 && x + a >= 0 && x + a < W && y + b >= 0 && y + b < CELL && d[p + (b * W + a) * 4 + 3]) from = p + (b * W + a) * 4; out[to] = from < 0 ? 90 : d[from]; out[to + 1] = from < 0 ? 255 : d[from + 1]; out[to + 3] = d[p + 3]; } // colours run a dot past every edge, so that nothing shows a rim
  const t = new T.DataTexture(out, W, CELL); t.magFilter = T.NearestFilter; t.minFilter = T.LinearFilter; t.needsUpdate = true; return t;
}
/** Tufts for one square of country, ten numbers each: x, height, z, size; red, green, blue; which picture; and the colour of its flower. */
export class Tufts { data: number[] = []; add(x: number, y: number, z: number, size: number, c: readonly [number, number, number], kind: number, bloom = 0) { this.data.push(x, y, z, size, c[0], c[1], c[2], kind, bloom, hash(Math.round(x * 48), Math.round(z * 48), 808)); } }
const EACH = 10;
export interface MeadowU { wind: T.IUniform<number>; gale: T.IUniform<number>; hero: T.IUniform<T.Vector4>; snow: T.IUniform<number>; arena: T.IUniform<T.Vector4>; blooms: T.IUniform<T.Vector3[]> }
export class Meadow {
  readonly mesh: T.Mesh; private geo = new T.InstancedBufferGeometry(); private buf: T.InstancedInterleavedBuffer; private room = 0; private skin: T.Texture;
  constructor(u: MeadowU, carve: string) {
    this.skin = sheet(); const g = this.geo; g.setAttribute('position', new T.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setAttribute('normal', new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); this.buf = this.bind(4);
    const m = new T.MeshLambertMaterial({ side: T.DoubleSide }); m.onBeforeCompile = (p) => {
      Object.assign(p.uniforms, u, { tufts: { value: this.skin } });
      p.vertexShader = p.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 spot; attribute vec4 dye; attribute vec2 more; uniform float wind, gale, snow; uniform vec4 hero; ${carve} varying vec2 vTuft; varying vec3 vDye; varying float vUp, vBloom;`).replace('#include <begin_vertex>', `
        vec3 root = spot.xyz; float lv; float was = root.y; root.y = carved(root, lv) + (root.y < was ? 0. : 0.); float s = spot.w * (1. - .35 * lv); if (snow > .02) { float deep = more.y + (dye.w > 8.5 && dye.w < 10.5 ? -.6 : 0.); s *= 1. - smoothstep(-.1, .1, snow * .86 - deep) ; root.y -= snow * .05; }
        float w = sin(wind * .9 - root.x * .55 - root.z * .22) * .5 + sin(wind * .53 - root.x * .21 + root.z * .4) * .5, own = more.y * 6.28;
        float bend = (.12 + w * .16 + sin(wind * 2.6 + own) * .05) * (1. + gale * 1.4); vec2 away = root.xz - hero.xz; float d = length(away), part = smoothstep(.62, .12, d) * step(.01, hero.w);
        float up = position.y * position.y; vec3 transformed = root + vec3(position.x * s * (more.y > .5 ? 1. : -1.), position.y * s * (1. - part * .55), -position.y * s * .32); transformed.x += up * s * (bend + sign(away.x + .001) * part * .8); transformed.z += up * s * part * sign(away.y) * .3;
        vTuft = vec2((floor(dye.w + .5) + mix(.02, .98, uv.x)) / ${KINDS}., uv.y); vDye = dye.xyz; vUp = position.y; vBloom = more.x;`);
      p.fragmentShader = p.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tufts; uniform vec3 blooms[4]; uniform float snow; varying vec2 vTuft; varying vec3 vDye; varying float vUp, vBloom;').replace('#include <color_fragment>', `
        { vec4 t = texture2D(tufts, vTuft); if (t.a < .5) discard; vec3 c = vDye * mix(.6, 1.34, t.r) * mix(.86, 1., vUp * 2.); c = mix(c, c * vec3(1.18, 1.08, .7), smoothstep(.5, .9, t.r));
          if (t.g < .2) c = blooms[int(vBloom + .5)] * mix(.55, 1.1, t.r); else if (t.g < .4) c = vec3(.09, .04, .018); else if (t.g < .7) c = vec3(.75, .5, .08);
          c = mix(c, vec3(dot(c, vec3(.3, .5, .2))) * vec3(1.15, 1.05, .8), snow * .6); diffuseColor.rgb = mix(c, vec3(.75, .81, .9), snow * smoothstep(.15, .7, vUp) * .8); }`).replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    }; m.customProgramCacheKey = () => 'meadow';
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
  }
  private bind(n: number) { this.room = n; const b = (this.buf = new T.InstancedInterleavedBuffer(new Float32Array(n * EACH), EACH, 1)); b.setUsage(T.DynamicDrawUsage); this.geo.setAttribute('spot', new T.InterleavedBufferAttribute(b, 4, 0)); this.geo.setAttribute('dye', new T.InterleavedBufferAttribute(b, 4, 4)); this.geo.setAttribute('more', new T.InterleavedBufferAttribute(b, 2, 8)); return b; }
  /** Sow the squares that are in view. */
  sow(lists: Float32Array[]) {
    const n = lists.reduce((s, l) => s + l.length, 0) / EACH; if (n > this.room) { this.geo.dispose(); this.bind(Math.ceil(n * 1.3) + 64); } let at = 0; const a = this.buf.array as Float32Array; for (const l of lists) { a.set(l, at); at += l.length; } this.buf.needsUpdate = true; this.geo.instanceCount = n; this.mesh.visible = n > 0;
  }
  free() { this.geo.dispose(); (this.mesh.material as T.Material).dispose(); this.skin.dispose(); }
}
