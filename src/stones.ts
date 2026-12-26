// Cut stone, bronze and wood for the dungeons, built block by block so that the torch finds every edge. All of it is one
// material: each corner says what it is made of, and the grain is worked out dot by dot, in the size of dot the figures have.
import * as T from 'three';
import { NOISE } from './mason.ts';
import { hash } from './redraw.ts';

export type Pt = [number, number, number];
export const STONE = 0, FLAG = 1, VAULT = 2, BRONZE = 3, COPPER = 4, WOOD = 5, IRON = 6, GAP = 7;
/** Faces gathered into one mesh, each corner with its shade and what it is made of. */
export class Blocks {
  p: number[] = []; n: number[] = []; c: number[] = []; i: number[] = [];
  /** Four corners in order round a face, seen from the side `n` points to. */
  quad(q: readonly Pt[], n: Pt, stuff: number, tone: number, shade: readonly number[] = ONE, seed = 0) {
    const b = this.p.length / 3, [a, e, f] = q, ux = e[0] - a[0], uy = e[1] - a[1], uz = e[2] - a[2], vx = f[0] - a[0], vy = f[1] - a[1], vz = f[2] - a[2], ok = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] > 0;
    for (let k = 0; k < 4; k++) { this.p.push(...q[k]); this.n.push(...n); this.c.push(tone * shade[k], stuff, seed); } for (const k of ok ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) this.i.push(b + k);
  }
  /** A block that stands out of a flat face. `at` puts across, up and out into the world; `n` are the three directions. */
  block(at: (s: number, h: number, o: number) => Pt, n: readonly [Pt, Pt, Pt], s0: number, s1: number, h0: number, h1: number, out: number, bevel: number, stuff: number, tone: number, o: { shade?: (s: number, h: number) => number; seed?: number; open?: readonly [boolean, boolean]; lean?: readonly [number, number]; back?: number } = {}) {
    const [S, U, N] = n, sh = o.shade ?? (() => 1), l = o.open?.[0] ? 0 : bevel, r = o.open?.[1] ? 0 : bevel, back = o.back ?? 0, [la, lb] = o.lean ?? [0, 0], c: [number, number][] = [[s0, h0], [s1, h0], [s1, h1], [s0, h1]], f: [number, number][] = [[s0 + l, h0 + bevel], [s1 - r, h0 + bevel], [s1 - r, h1 - bevel], [s0 + l, h1 - bevel]], z = [out - la - lb, out + la - lb, out + la + lb, out - la + lb], F = f.map(([a, b], k) => at(a, b, z[k])), C = c.map(([a, b]) => at(a, b, back)), Q = f.map(([a, b]) => sh(a, b)), seed = o.seed ?? 0;
    this.quad(F, N, stuff, tone, Q, seed); const tilt = (a: Pt, k: number): Pt => { const x = N[0] + a[0] * k * 1.3, y = N[1] + a[1] * k * 1.3, w = N[2] + a[2] * k * 1.3, m = Math.hypot(x, y, w); return [x / m, y / m, w / m]; };
    const side = (a: number, b: number, m: Pt) => this.quad([C[a], C[b], F[b], F[a]], m, stuff, tone, [Q[a] * 0.5, Q[b] * 0.5, Q[b], Q[a]], seed);
    side(0, 1, tilt(U, -1)); side(2, 3, tilt(U, 1)); if (r) side(1, 2, tilt(S, 1)); if (l) side(3, 0, tilt(S, -1));
  }
  /** A squared beam between two corners of the world, plain on all six sides. */
  beam(a: Pt, b: Pt, stuff: number, tone: number, seed = 0) { const [x, y, z] = a, [X, Y, Z] = b; this.quad([[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]], [0, 0, 1], stuff, tone, ONE, seed); this.quad([[x, y, z], [X, y, z], [X, Y, z], [x, Y, z]], [0, 0, -1], stuff, tone, ONE, seed); this.quad([[x, y, z], [x, y, Z], [x, Y, Z], [x, Y, z]], [-1, 0, 0], stuff, tone, ONE, seed); this.quad([[X, y, z], [X, y, Z], [X, Y, Z], [X, Y, z]], [1, 0, 0], stuff, tone, ONE, seed); this.quad([[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]], [0, 1, 0], stuff, tone, ONE, seed); this.quad([[x, y, z], [X, y, z], [X, y, Z], [x, y, Z]], [0, -1, 0], stuff, tone, ONE, seed); }
  geometry() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('make', new T.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g; }
}
const ONE = [1, 1, 1, 1] as const;

/** Cuts a square into slabs of uneven size, the same way every time for the same number. */
export function slabs(x: number, y: number, k: number, least = 0.42): [number, number, number, number][] {
  const out: [number, number, number, number][] = [], cut = (a: number, b: number, c: number, d: number, n: number) => {
    const w = c - a, h = d - b, wide = w > h, long = wide ? w : h; if (long < least * 2.1 || (n > 2 && long < least * 3 && hash(a * 9 + x, b * 7 + y, k + n) > 0.55)) { out.push([a, b, c, d]); return; }
    const q = Math.round((least + (long - least * 2) * hash(a * 13 + x * 3, b * 11 + y * 5, k + n * 7)) * 48) / 48; if (wide) { cut(a, b, a + q, d, n + 1); cut(a + q, b, c, d, n + 1); } else { cut(a, b, c, b + q, n + 1); cut(a, b + q, c, d, n + 1); }
  }; cut(0, 0, 2, 2, 0); return out;
}

/** The colours of a dungeon: stone from its deepest cut to its worn edge, the growth on it, and the wet. */
export interface Ink { stone: [Pt, Pt, Pt]; flag: [Pt, Pt, Pt]; moss: Pt; bloom: Pt; wet: number }
const rgb = (h: number): Pt => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
export const INKS: Record<number, Ink> = {
  26: { stone: [rgb(0x1d3236), rgb(0x4d7274), rgb(0x9fbcb4)], flag: [rgb(0x1b2423), rgb(0x4c5a55), rgb(0x8d9a8c)], moss: rgb(0x46602f), bloom: rgb(0xb09c90), wet: 0.6 },
  27: { stone: [rgb(0x221a3c), rgb(0x584a7e), rgb(0xa696c4)], flag: [rgb(0x1a1428), rgb(0x4a4064), rgb(0x857a9e)], moss: rgb(0x2c6a5e), bloom: rgb(0xa8789a), wet: 0.45 },
};
/** The one material. `still` is for things that stand in the world; a thing that moves uses it too, for its grain is fixed to itself. */
export function stuff(ink: Ink, dots = 56): T.MeshStandardMaterial {
  const m = new T.MeshStandardMaterial({ roughness: 0.85, metalness: 0 }), v = (p: Pt) => ({ value: new T.Vector3(...p) }), u = { s0: v(ink.stone[0]), s1: v(ink.stone[1]), s2: v(ink.stone[2]), f0: v(ink.flag[0]), f1: v(ink.flag[1]), f2: v(ink.flag[2]), moss: v(ink.moss), bloom: v(ink.bloom), wet: { value: ink.wet } };
  m.onBeforeCompile = (p) => {
    Object.assign(p.uniforms, u);
    p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 make; varying vec3 vMake, vOn, vUp; varying mat3 vTurn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTurn = mat3(modelViewMatrix); vMake = make; vOn = position; vUp = normal;');
    p.fragmentShader = p.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMake, vOn, vUp; varying mat3 vTurn; uniform vec3 s0, s1, s2, f0, f1, f2, moss, bloom; uniform float wet; ${NOISE}
      vec3 three(vec3 a, vec3 b, vec3 c, float t) { return t < .5 ? mix(a, b, t * 2.) : mix(b, c, t * 2. - 1.); }
      float grain(vec2 q, float k) { return noise2(q * .06 + k) * .42 + noise2(q * .17 + k * 3.) * .26 + noise2(q * .5 + k * 5.) * .2 + hash2(q + k) * .12; }`)
      .replace('#include <color_fragment>', `
      vec3 un = normalize(vUp), an = abs(un); vec2 onp = an.y > .55 ? vOn.xz : an.x > an.z ? vOn.zy : vOn.xy; vec2 dot_ = floor(onp * ${dots.toFixed(1)}); float kind = floor(vMake.y + .5), seed = vMake.z; vec2 flow = kind > 4.5 && kind < 5.5 ? vec2(2.6, .22) : vec2(1.);
      float g0 = grain(dot_ * flow, seed), gx = grain((dot_ + vec2(1., 0.)) * flow, seed), gy = grain((dot_ + vec2(0., 1.)) * flow, seed), own = hash2(vec2(seed, 7.)), t = clamp((g0 - .5) * (kind < 2.5 ? .72 : 1.25) + .42 + (own - .5) * (kind < 2.5 ? .42 : .3), 0., 1.), rough = .86, metal = 0.; t = floor(t * 9. + hash2(dot_ + 5.) * .5) / 9.;
      vec3 col; float grown = 0.;
      if (kind < 2.5 || kind > 6.5) {
        bool under = kind > .5 && kind < 1.5; col = under ? three(f0, f1, f2, t) : three(s0, s1, s2, t * (kind > 1.5 ? .8 : 1.)); if (kind > 6.5) col = (s0 * .5 + f0 * .3) * (.5 + g0 * .5);
        { float pit = noise2(dot_ * .42 + seed * 3.); if (pit > .83) col *= .72; else if (noise2((dot_ + vec2(0., 1.)) * .42 + seed * 3.) > .83) col *= 1.16; col *= mix(vec3(1.), own > .5 ? vec3(1.06, 1., .93) : vec3(.95, 1., 1.05), .8); } // chips, each with a lit lip, and stone from more than one bed
        float crack = abs(noise2(dot_ * .085 + seed * 7.) - .5); if (crack < .013 && hash2(vec2(seed, 3.)) > .62) col *= .42;
        float damp = noise2(vOn.xz * .9 + vOn.y * .35 + 4.), low = 1. - smoothstep(.05, .75, vOn.y); grown = smoothstep(.6, .8, damp * .5 + noise2(dot_ * .16) * .3 + low * .3 + max(un.y, 0.) * .1 + (kind > 6.5 ? .1 : 0.)); grown = step(.3 + hash2(dot_ + 9.) * .4, grown); col = mix(col, moss * (.35 + g0 * .95) * (.8 + .4 * hash2(dot_ + 2.)), .72 * grown);
        float lich = noise2(vOn.xy * 2.1 + vOn.zz * 1.7 + 30.); if (grown < .5 && !under && hash2(dot_ + 11.) < smoothstep(.76, .9, noise2(dot_ * .17 + 40.) * .6 + lich * .42)) col = mix(col, bloom * (.35 + g0 * .5), .32);
        float pool = under ? smoothstep(.56, .66, noise2(vOn.xz * .85 + 9.)) * wet : wet * .35 * smoothstep(.6, .8, damp); rough = mix(.88, .22, pool * (1. - grown * .8)); col *= 1. - pool * .35;
      } else if (kind < 3.5) { col = mix(vec3(.13, .075, .03), vec3(.42, .25, .09), t); float ver = smoothstep(.42, .62, noise2(dot_ * .07 + seed) * .7 + g0 * .4); col = mix(col, s1 * (.7 + g0 * .7) + vec3(0., .035, .03), ver * .8); metal = .55 * (1. - ver); rough = .48 + ver * .3; }
      else if (kind < 4.5) { col = mix(vec3(.2, .06, .02), vec3(.85, .36, .1), t); metal = .6; rough = .4; }
      else if (kind < 5.5) { col = mix(vec3(.022, .014, .01), vec3(.15, .092, .055), t); rough = .8; }
      else { col = mix(vec3(.02, .022, .028), vec3(.16, .17, .2), t); metal = .55; rough = .5; }
      diffuseColor.rgb = col * vMake.x;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal;')
      .replace('#include <normal_fragment_maps>', `{ vec3 e1 = an.y > .55 ? vec3(1., 0., 0.) : an.x > an.z ? vec3(0., 0., 1.) : vec3(1., 0., 0.), e2 = an.y > .55 ? vec3(0., 0., 1.) : vec3(0., 1., 0.); vec3 bent = normalize(un - (e1 * (gx - g0) + e2 * (gy - g0)) * (roughnessFactor < .4 ? .25 : .95)); normal = normalize(vTurn * bent); }`);
  };
  m.customProgramCacheKey = () => 'dungeon-stuff' + dots; return m;
}
