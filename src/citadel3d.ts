// The last two places of the story as solid rooms: King Kelfar's Great Fortress and the Conclave of Sorcerers.
// The plans are the original maps, square for square. The plain of embers round the fortress, the torches, banners and
// thrones, and the abyss, the runes and the light in the Conclave are invented. Units are map tiles; the floor is at height 0.
import * as T from 'three';
import { clamp, hash } from './redraw.ts';
import { NOISE, brick, loop, step, swatch, type V } from './mason.ts';
import { FLAME_F, FLAME_V, GLOW, Works, type GlowUniforms } from './keep3d.ts';
import { inside, tileAt, type Door, type Grid } from './world.ts';

/** What can change inside. `prize` is the Eternal Flame, still in its vault; `stir` how far the sorcerers have woken, 0 to 1. */
export interface Halls { id: number; grid: Grid; doors: Door[]; open: readonly number[]; chests: readonly number[]; prize: boolean; stir: number }
export const FORTRESS = 28, CONCLAVE = 31;

const H = 0.78, THICK = 0.66, FINE = 6, EDGE = 2, DEEP = 3.2;
const within = (t: number, ...r: [number, number][]) => r.some(([a, b]) => t >= a && t <= b);
type Stuff = 'stone' | 'cap' | 'teal' | 'violet' | 'ember' | 'wood' | 'paint' | 'rug' | 'lattice' | 'cliff' | 'black';
interface Lit { x: number; z: number; r: number; c: V }
interface Leaf { mesh: T.Object3D; shut: number; wide: number; door: number; now: number }
const FIRE: V = [2.3, 1.12, 0.42], JADE: V = [0.2, 1.25, 0.85];
const RING = { x: 36.5, z: 11.5 };
const METAL: Record<number, number> = { 8: 0xe0344a, 9: 0x9ad06a, 10: 0x4a7cf0 };

const PLAIN_V = 'varying vec3 at; void main() { at = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const ABYSS_F = `varying vec3 at; uniform float beat, stir; ${NOISE} float cloud(vec2 p) { return noise2(p) * .5 + noise2(p * 2.1 + 7.) * .3 + noise2(p * 4.3 + 3.) * .2; }
  // a slow glow far down, a few thin threads of light over it, and sparks deeper still
  float web(vec2 p) { float n = cloud(p + cloud(p * .7 + 11.) * 1.4); return pow(max(0., 1. - abs(n - .5) * 9.), 3.); }
  void main() { vec3 look = normalize(at - cameraPosition); vec2 p = floor(at.xz * 16.) / 16., far = floor((at.xz + look.xz / max(.2, -look.y) * 7.) * 10.) / 10.;
    float a = smoothstep(.36, .78, cloud(far * .13 + vec2(beat * .012, beat * .008))), here = smoothstep(.5, .72, noise2(p * .19 + vec2(3. - beat * .01, beat * .014)));
    vec3 c = mix(vec3(.0016, .008, .016), vec3(.004, .05, .056), a); c += vec3(.02, .3, .24) * web(p * .3 + vec2(beat * .018, beat * .011)) * here * .55; c += vec3(.008, .1, .1) * web(far * .2 - vec2(beat * .01, 0.) + 40.) * .5;
    float s = hash2(far * 10.); c += vec3(.12, .5, .5) * step(.9988, s) * (.5 + .5 * sin(beat * .9 + s * 9e4));
    float red = stir * smoothstep(24., 4., length(at.xz - vec2(${RING.x}, ${RING.z}))); c = mix(c, vec3(c.g * 1.7, c.r * .8, c.b * .5) + vec3(.03, 0., .006), red * .8); gl_FragColor = vec4(c, 1.); }`;
const RING_F = `varying vec3 at; uniform float beat, stir; ${NOISE}
  float line(float d, float w) { return smoothstep(w, 0., abs(d)); }
  void main() { vec2 q = (floor(at.xz * 24.) + .5) / 24. - vec2(${RING.x}, ${RING.z}); float r = length(q), a = atan(q.y, q.x), t = beat * (.25 + stir * .9), k = 0.;
    k += line(r - 3.45, .075) * 1.3 + line(r - 3.05, .04) * .7 + line(r - 1.35, .06) * 1.2 + line(r - 1.02, .035) * .8;
    if (r > 3.05 && r < 3.45) { float n = a * 24. / 6.2832 + t * .6, i = floor(n); vec2 g = vec2(fract(n), (r - 3.05) / .4); float s = hash2(vec2(mod(i, 24.), 3.)); k += .9 * step(.22, g.x) * step(g.x, .78) * step(.16, g.y) * step(g.y, .84) * step(.5, hash2(floor(g * vec2(5., 4.)) + s * 50.)); }
    if (r > 1.35 && r < 3.05) { float star = 9.; for (int i = 0; i < 7; i++) { float w = 6.2832 / 7. * float(i) - t * .25; vec2 u = vec2(cos(w), sin(w)) * 3.05, v = vec2(cos(w + 2.6928), sin(w + 2.6928)) * 3.05, e = v - u; float h = clamp(dot(q - u, e) / dot(e, e), 0., 1.); star = min(star, length(q - u - e * h)); } k += line(star, .05) * .75; }
    float pulse = .72 + .28 * sin(beat * (1.4 + stir * 4.) - r * 1.8); vec3 c = mix(vec3(.12, 1.25, .8), vec3(1.7, .16, .32), stir); float glow = smoothstep(4.6, 0., r) * (.05 + stir * .1); gl_FragColor = vec4(c * (k * pulse * (1. + stir * .5) + glow), 1.); }`;
const BEAM_F = `varying vec3 at; uniform float beat, stir; ${NOISE} void main() { float a = atan(at.z - ${RING.z}, at.x - ${RING.x}), s = noise2(vec2(a * 4., beat * .5 - at.y * .6)) * .6 + noise2(vec2(a * 11., beat * .9)) * .4, h = clamp(at.y / 4.5, 0., 1.); vec3 c = mix(vec3(.1, .9, .6), vec3(1.6, .14, .3), .35 + stir * .65); gl_FragColor = vec4(c * smoothstep(.3, .9, s) * pow(1. - h, 1.4) * (.22 + stir * .55), 1.); }`;
const BARS_F = `varying vec2 uv0; uniform float beat; ${NOISE} void main() { vec2 p = floor(uv0 * vec2(72., 24.)) / vec2(72., 24.); float k = 0.; for (int i = 0; i < 3; i++) { float y = .2 + float(i) * .3 + (noise2(vec2(p.x * 9. + float(i) * 7., beat * 9.)) - .5) * .16; k += smoothstep(.05, 0., abs(p.y - y)); } k += .25 * noise2(vec2(p.x * 6., p.y * 4. - beat * 1.5)); if (k < .12) discard; gl_FragColor = vec4(mix(vec3(1.5, .25, .1), vec3(2.6, 1.9, .7), clamp(k, 0., 1.)) * k, 1.); }`;
const MOTE_V = 'attribute vec3 seed; varying vec2 uv0; varying float k, red; uniform float beat, stir; void main() { uv0 = uv; float t = fract(seed.x + beat * (.03 + seed.y * .05)); k = sin(t * 3.1416); red = seed.z; vec4 v = modelViewMatrix * vec4(position.x + sin(beat * .6 + seed.z * 9.) * .3, t * 4. - 2.2, position.z + cos(beat * .5 + seed.y * 9.) * .3, 1.); v.xy += (uv - .5) * .07 * (.5 + seed.z); gl_Position = projectionMatrix * v; }';
const MOTE_F = 'varying vec2 uv0; varying float k, red; uniform float stir; uniform vec3 tint; void main() { if (length(uv0 - .5) > .5) discard; gl_FragColor = vec4(mix(tint, vec3(1.8, .3, .4), step(red, stir * .7)) * k, 1.); }';

export class Citadel {
  readonly group = new T.Group(); readonly pool = new T.Vector2(); changed = true;
  private leaves: Leaf[] = []; private lids = new Map<number, { mesh: T.Mesh; now: number }>(); private mats = new Map<Stuff, T.Material>(); private last = 0; private lamp!: [T.Texture, T.Vector2]; private stir = { value: 0 }; private prize = new T.Group(); private had = true; private book: T.Object3D | null = null;
  private glow: GlowUniforms; readonly id: number; private flames: [number, number, number, number][] = []; private lights: Lit[] = [];

  constructor(halls: Halls, glow: GlowUniforms) {
    this.glow = glow; this.id = halls.id; const w = new Works<Stuff>(); if (halls.id === CONCLAVE) this.conclave(halls, w); else this.fortress(halls, w);
    for (const m of w.piles.keys()) { const mesh = new T.Mesh(w.geometry(m), this.stuff(m)); mesh.receiveShadow = true; mesh.castShadow = !['teal', 'violet', 'ember', 'rug', 'lattice', 'cliff'].includes(m); mesh.frustumCulled = false; if (m === 'rug') mesh.renderOrder = 1; this.group.add(mesh); }
    const F = { p: [] as number[], u: [] as number[], s: [] as number[], i: [] as number[] }; this.flames.forEach(([x, y, z, s], i) => { for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { F.p.push(x + (u - 0.5) * s, y + v * s * 1.5, z - v * s * 0.4); F.u.push(u, v); F.s.push(hash(i, 9, 350)); } F.i.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
    const g = this.sheet(F.p, F.u, F.i); g.setAttribute('seed', new T.Float32BufferAttribute(F.s, 1)); const tint = halls.id === CONCLAVE ? FLAME_F.replace('vec3(3.1, 2.7, 1.5)', 'vec3(1.8, 3.1, 2.6)').replace('vec3(3., 1.9, .5)', 'vec3(.5, 2.7, 1.9)').replace('vec3(2.5, .95, .14)', 'vec3(.1, 1.7, 1.1)').replace('vec3(1.3, .22, .04)', 'vec3(.03, .8, .6)') : FLAME_F;
    const fire = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { beat: glow.beat }, vertexShader: FLAME_V, fragmentShader: tint })); fire.frustumCulled = false; this.group.add(fire);
  }
  private sheet(p: number[], u: number[], i: number[]) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(i); return g; }
  private motes(n: number, x: number, z: number, W: number, D: number, tint: V) {
    const p: number[] = [], u: number[] = [], s: number[] = [], i: number[] = []; for (let k = 0; k < n; k++) { const X = x + hash(k, 1, 700) * W, Z = z + hash(k, 2, 700) * D; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { p.push(X, 0, Z); u.push(a, b); s.push(hash(k, 3, 700), hash(k, 4, 700), hash(k, 5, 700)); } i.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3); }
    const g = this.sheet(p, u, i); g.setAttribute('seed', new T.Float32BufferAttribute(s, 3)); const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { beat: this.glow.beat, stir: this.stir, tint: { value: new T.Vector3(...tint) } }, vertexShader: MOTE_V, fragmentShader: MOTE_F, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); m.frustumCulled = false; m.renderOrder = 4; this.group.add(m);
  }

  // ---- the Great Fortress ---------------------------------------------------------------------------------
  private fortress(halls: Halls, w: Works<Stuff>) {
    const g = halls.grid, at = (x: number, z: number) => tileAt(g, x, z), wall = (t: number) => t <= 32, door = (t: number) => within(t, [51, 55]), drape = (t: number) => within(t, [43, 50]), floorOf = (t: number): Stuff | null => (within(t, [95, 112]) ? 'teal' : within(t, [113, 125]) ? 'violet' : within(t, [129, 139]) ? 'ember' : null);
    const is = (f: (t: number) => boolean) => (x: number, z: number) => inside(g, x, z) && f(at(x, z)), solid = is(wall), r = (x: number, z: number, k: number) => hash(x, z, 720 + k);
    const near = (x: number, z: number): Stuff => { for (const [a, b] of [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [0, 2], [2, 0], [-2, 0], [0, -2]]) { const f = floorOf(at(x + a, z + b)); if (f) return f; } return 'teal'; };
    // the plain of embers all round
    for (const [x, z, W, D] of [[-18, -16, g.w + 36, 16], [-18, g.h, g.w + 36, 16], [-18, 0, 18, g.h], [g.w, 0, 18, g.h]]) w.flat('ember', x, -0.01, z, W, D);
    for (let i = 0; i < 240; i++) { const x = -16 + hash(i, 1, 721) * (g.w + 32), z = -14 + hash(i, 2, 721) * (g.h + 28); if (x > -1.5 && x < g.w + 1 && z > -1.5 && z < g.h + 0.6 || (Math.abs(x - 28.5) < 3 && z > g.h)) continue; const q = 0.2 + hash(i, 3, 721) ** 2 * 0.9; w.drum('stone', x, -0.05, z, q, q * (0.7 + hash(i, 4, 721)), 0x6a4a4a, 5, q * 0.35); if (i % 9 === 0) { this.flames.push([x + q, 0.02, z + 0.2, 0.3 + q * 0.4]); this.lights.push({ x: x + q, z: z + 0.3, r: 4, c: FIRE }); } }
    for (let z = 0; z < g.h; z++) for (let x = 0; x < g.w; x++) {
      const t = at(x, z), f = floorOf(t); if (f) { w.flat(f, x, 0, z, 1, 1); continue; } if (!wall(t)) { w.flat(near(x, z), x, 0, z, 1, 1); continue; }
      for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const q = [[i, j], [i, 0], [0, j]].map(([a, b]) => (!inside(g, x + a, z + b) ? 'ember' as Stuff : wall(at(x + a, z + b)) ? null : floorOf(at(x + a, z + b)) ?? near(x + a, z + b))).find(Boolean); if (q) w.flat(q, x + (i > 0 ? 0.5 : 0), 0, z + (j > 0 ? 0.5 : 0), 0.5, 0.5); }
    }
    // walls: thick, violet, with the squares between filled where the map has whole blocks of stone
    const a = (1 - THICK) / 2, outer = (x: number, z: number) => x < 2 || z < 2 || x > g.w - 4 || z > g.h - 3;
    for (let z = 0; z < g.h; z++) for (let x = 0; x < g.w; x++) if (solid(x, z)) {
      const h = H + (outer(x, z) ? 0.2 : 0); w.joined('stone', x, z, 0, h, THICK, solid, 0xffffff, 'cap'); w.joined('cap', x, z, h, 0.07, THICK + 0.09, solid); w.joined('cap', x, z, 0, 0.08, THICK + 0.07, solid, 0x8a86c0);
      for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) if (solid(x + i, z) && solid(x, z + j) && solid(x + i, z + j)) w.box('stone', x + (i > 0 ? 1 - a : 0), 0, z + (j > 0 ? 1 - a : 0), a, h + 0.0699, a, 0xffffff, 'cap');
      const open = !solid(x, z - 1) || !solid(x, z + 1) || !solid(x - 1, z) || !solid(x + 1, z); if (outer(x, z) && open && (x + z) % 2 === 0) w.box('stone', x + 0.3, h + 0.07, z + 0.3, 0.4, 0.2, 0.4, 0xffffff, 'cap');
    }
    const torch = (x: number, z: number) => { placed.push([x, z]); const Z = z + 0.5 + THICK / 2, y = H - 0.38; w.box('paint', x + 0.46, y, Z, 0.08, 0.08, 0.1, 0x3a3338); w.drum('paint', x + 0.5, y + 0.03, Z + 0.1, 0.06, 0.13, 0xb0893a, 6, 0.1); this.flames.push([x + 0.5, y + 0.16, Z + 0.12, 0.32]); this.lights.push({ x: x + 0.5, z: Z + 0.2, r: 7.5, c: FIRE }); }, placed: [number, number][] = [], hung: [number, number][] = [], far = (x: number, z: number, all: [number, number][], d: number) => all.every(([p, q]) => Math.hypot(p - x, (q - z) * 1.15) >= d);
    const blocked = (x: number, z: number) => solid(x, z) || (inside(g, x, z) && door(at(x, z)));
    const spans = halls.doors.map((d, i) => { const c: [number, number][] = []; for (let z = d.y1; z <= d.y2; z++) for (let x = d.x1; x <= d.x2; x++) if (door(at(x, z))) c.push([x, z]); return { i, d, x: c[0][0], z: c[0][1], n: c.length, up: c.length > 1 && c[0][0] === c[1][0] }; });
    for (let z = 0; z < g.h; z++) for (let x = 0; x < g.w; x++) {
      const t = at(x, z);
      if (t === 37) { w.box('cap', x + 0.1, 0, z + 0.1, 0.8, 0.12, 0.8); w.drum('stone', x + 0.5, 0.12, z + 0.5, 0.3, 0.86, 0xffffff, 8, 0.26); w.box('cap', x + 0.16, 0.98, z + 0.16, 0.68, 0.1, 0.68); if (r(x, z, 1) < 0.55) { w.drum('paint', x + 0.5, 1.08, z + 0.5, 0.12, 0.09, 0xb0893a, 8, 0.24); this.flames.push([x + 0.5, 1.15, z + 0.55, 0.42]); this.lights.push({ x: x + 0.5, z: z + 0.9, r: 6, c: [1.3, 0.62, 0.26] }); placed.push([x, z]); } }
      else if (drape(t)) { const s = is(drape); w.joined('rug', x, z, 0, 0.5, 0.78, s, 0x3446c8); w.joined('paint', x, z, 0.5, 0.05, 0.86, s, 0xd9a43a); w.joined('rug', x, z, 0.55, 0.02, 0.74, s, 0x2c3cae); w.joined('paint', x, z, 0.07, 0.04, 0.82, s, 0xd9a43a); }
      else if (t === 72) { // the king's throne, two squares wide, on its steps
        const X = x + 1, Z = z + 0.35; w.box('cap', X - 1, 0, Z - 1.1, 2, 0.1, 1.7, 0xb0a8ff); w.box('rug', X - 0.8, 0.1, Z - 1, 1.6, 0.09, 1.4, 0x7a1f3a); w.box('paint', X - 0.52, 0.19, Z - 0.75, 1.04, 0.3, 0.62, 0x9a6a24); w.box('rug', X - 0.42, 0.49, Z - 0.68, 0.84, 0.06, 0.55, 0x9c1f37); w.box('paint', X - 0.56, 0.19, Z - 0.92, 1.12, 1.35, 0.17, 0xd9a43a); w.box('rug', X - 0.42, 0.6, Z - 0.75, 0.84, 0.8, 0.02, 0x9c1f37); for (const q of [-0.62, 0.46]) { w.box('paint', X + q, 0.19, Z - 0.8, 0.16, 0.52, 0.72, 0xd9a43a); w.drum('paint', X + q + 0.08, 1.54, Z - 0.83, 0.07, 0.24, 0xf4cf5a, 6, 0.01); } w.drum('paint', X, 1.54, Z - 0.83, 0.12, 0.34, 0xf4cf5a, 6, 0.01); this.lights.push({ x: X, z: Z + 1.4, r: 5.5, c: [0.9, 0.45, 0.75] }); this.pool.set(X, Z);
      }
    }
    for (const s of spans) if (!s.up) for (const x of [s.x - 1, s.x + s.n]) if (inside(g, x, s.z + 1) && floorOf(at(x, s.z + 1))) torch(x, s.z);
    const face = (x: number, z: number) => solid(x, z) && solid(x - 1, z) && solid(x + 1, z) && inside(g, x, z + 1) && !!floorOf(at(x, z + 1)), spots: [number, number][] = []; for (let z = 0; z < g.h; z++) for (let x = 1; x < g.w - 2; x++) if (face(x, z)) spots.push([x, z]); spots.sort((p, q) => hash(p[0], p[1], 730) - hash(q[0], q[1], 730));
    for (const [x, z] of spots) if (far(x, z, placed, 5.6)) torch(x, z);
    for (const [x, z] of spots) if (far(x, z, placed, 1.9) && far(x, z, hung, 5)) { hung.push([x, z]); const Z = z + 0.5 + THICK / 2 + 0.055, c = floorOf(at(x, z + 1)) === 'violet' ? 0x8a2346 : 0x3a49b8, y = H; w.box('paint', x + 0.18, y, Z, 0.64, 0.035, 0.035, 0xd9a43a); w.face('rug', [[x + 0.24, y, Z + 0.02], [x + 0.76, y, Z + 0.02], [x + 0.76, 0.16, Z + 0.02], [x + 0.5, 0.3, Z + 0.02], [x + 0.24, 0.16, Z + 0.02]], [0, 0, 1], [[0, 0], [0.5, 0], [0.5, 0.6], [0.25, 0.45], [0, 0.6]], c); for (const [i, h] of [[0.38, 0.6], [0.5, 0.66], [0.62, 0.6]]) w.face('paint', [[x + i - 0.05, 0.46, Z + 0.026], [x + i + 0.05, 0.46, Z + 0.026], [x + i, h, Z + 0.026]], [0, 0, 1], [[0, 0], [1, 0], [0.5, 1]], 0xf2c052); w.box('paint', x + 0.33, 0.41, Z + 0.02, 0.34, 0.05, 0.01, 0xf2c052); }
    for (let z = 2; z < g.h - 1; z++) for (let x = 2; x < g.w - 2; x++) { if (!floorOf(at(x, z)) || !far(x, z, placed, 7.5) || !(solid(x - 1, z) || solid(x + 1, z)) || solid(x, z + 1)) continue; placed.push([x, z]); const X = x + (solid(x - 1, z) ? 0.04 : 0.96), Z = z + 0.5; w.drum('paint', X, 0, Z, 0.13, 0.04, 0x3a3338, 8); w.drum('paint', X, 0.04, Z, 0.028, 0.6, 0x57505a, 6); w.drum('paint', X, 0.6, Z, 0.05, 0.08, 0xb0893a, 8, 0.14); this.flames.push([X, 0.66, Z + 0.02, 0.26]); this.lights.push({ x: X + (solid(x - 1, z) ? 0.3 : -0.3), z: Z, r: 6.5, c: FIRE }); }
    // the Eternal Flame, on its altar in the vault of embers
    const px = 37.5, pz = 12.5; w.box('cap', px - 0.48, 0, pz - 0.42, 0.96, 0.12, 0.86, 0x9a90c8); w.drum('stone', px, 0.12, pz, 0.3, 0.28, 0xffffff, 8, 0.2); w.drum('paint', px, 0.4, pz, 0.18, 0.16, 0xd9a43a, 10, 0.38); this.lights.push({ x: px, z: pz + 0.3, r: 8, c: [2.2, 1, 0.3] });
    { const p: number[] = [], u: number[] = [], s: number[] = [], i: number[] = []; [[0, 0.78, 0], [-0.14, 0.5, 0.08], [0.15, 0.52, 0.1], [0, 0.4, 0.16]].forEach(([x, q, z], k) => { for (const [m, n] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { p.push(px + x + (m - 0.5) * q, 0.5 + n * q * 1.6, pz + z - n * q * 0.45); u.push(m, n); s.push(k * 0.27); } i.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3); }); const f = this.sheet(p, u, i); f.setAttribute('seed', new T.Float32BufferAttribute(s, 1)); const m = new T.Mesh(f, new T.ShaderMaterial({ uniforms: { beat: this.glow.beat }, vertexShader: FLAME_V, fragmentShader: FLAME_F })); m.frustumCulled = false; this.prize.add(m); this.group.add(this.prize); }
    // doors
    for (const s of spans) {
      const L = s.n, post = s.up ? 0.24 : 0.36, put = (o: number) => { const b = (m: Stuff, y: number, h: number, e: number) => (s.up ? w.box(m, s.x + (1 - THICK) / 2 - 0.05 - e, y, s.z + o - e, THICK + 0.1 + e * 2, h, post + e * 2) : w.box(m, s.x + o - e, y, s.z + (1 - THICK) / 2 - 0.05 - e, post + e * 2, h, THICK + 0.1 + e * 2)); b('stone', 0, H + 0.2, 0); b('cap', H + 0.2, 0.08, 0.05); const gem = METAL[s.d.key]; w.drum('paint', s.up ? s.x + 0.5 : s.x + o + post / 2, H + 0.28, s.up ? s.z + o + post / 2 : s.z + 0.5, 0.1, 0.16, gem, 6, 0.02); }; put(0); put(L - post);
      const long = L / 2 - post - 0.01, d = new Works<Stuff>(), gem = METAL[s.d.key] ?? 0xffffff; d.box('wood', 0, 0.02, -0.06, long, H + 0.02, 0.12, 0x8a4a38); for (const y of [0.12, 0.38, H - 0.14]) d.box('paint', 0, y, -0.075, long, 0.06, 0.15, 0x34303e); for (let i = 0; i < 3; i++) for (const y of [0.13, H - 0.13]) d.box('paint', long * (0.2 + i * 0.28), y, -0.09, 0.035, 0.035, 0.18, 0xd9a43a); d.box('paint', long - 0.2, 0.28, -0.085, 0.14, 0.2, 0.17, 0xd9a43a); d.box('paint', long - 0.165, 0.34, -0.1, 0.07, 0.08, 0.2, gem);
      for (const side of [0, 1]) { const mesh = new T.Group(); for (const m of ['wood', 'paint'] as const) { const q = new T.Mesh(d.geometry(m), this.stuff(m)); q.castShadow = q.receiveShadow = true; mesh.add(q); } const o = side ? L - post : post; mesh.position.set(s.up ? s.x + 0.5 : s.x + o, 0, s.up ? s.z + o : s.z + 0.5); this.leaves.push({ mesh, shut: s.up ? (side ? Math.PI / 2 : -Math.PI / 2) : side ? Math.PI : 0, wide: side ? -2.05 : 2.05, door: s.i, now: 0 }); this.group.add(mesh); }
    }
    this.chests(g, 0x4a55b8, 0xe0a63a, 0x9c1f37);
    this.motes(90, 28, 5, 14, 14, [2.2, 0.9, 0.25]); this.bake(g, blocked, true);
  }
  private chests(g: Grid, body: number, band: number, fine: number) {
    const make = (c: number) => {
      const b = new Works<Stuff>(), l = new Works<Stuff>(), W = 1.3, D = 0.56, r = D / 2, cut = [0, 0.1, 0.6, 0.7, W - 0.1, W], dark = new T.Color(c).multiplyScalar(0.6).getHex(); b.box('paint', -W / 2, 0.03, -r, W, 0.3, D, dark); for (const x of [0, W - 0.1]) b.box('paint', -W / 2 + x - 0.01, 0, -r - 0.015, 0.12, 0.33, D + 0.03, band); b.box('paint', -W / 2 - 0.01, 0.27, -r - 0.012, W + 0.02, 0.06, D + 0.024, band); b.box('black', -W / 2 + 0.05, 0.331, -r + 0.05, W - 0.1, 0.006, D - 0.1, 0x1a1210);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI, e = ((i + 1) / 6) * Math.PI, m = (a + e) / 2, P = (t: number): [number, number] => [Math.sin(t) * 0.24, r - Math.cos(t) * r], [y1, z1] = P(a), [y2, z2] = P(e); for (let k = 0; k < 5; k++) l.face('paint', [[-W / 2 + cut[k], y1, z1], [-W / 2 + cut[k + 1], y1, z1], [-W / 2 + cut[k + 1], y2, z2], [-W / 2 + cut[k], y2, z2]], [0, Math.sin(m), -Math.cos(m)], [[cut[k], i * 0.1], [cut[k + 1], i * 0.1], [cut[k + 1], i * 0.1 + 0.1], [cut[k], i * 0.1 + 0.1]], k % 2 ? c : band); }
      for (const x of [-W / 2, W / 2]) { const pts: V[] = []; for (let i = 0; i <= 6; i++) { const t = (i / 6) * Math.PI; pts.push([x, Math.sin(t) * 0.24, r - Math.cos(t) * r]); } l.face('paint', pts, [Math.sign(x), 0, 0], pts.map(([, y, z]) => [z, y]), band); } l.face('paint', [[-W / 2, 0, 0], [W / 2, 0, 0], [W / 2, 0, D], [-W / 2, 0, D]], [0, -1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], 0x3a2418); l.box('paint', -0.07, -0.07, D - 0.01, 0.14, 0.15, 0.05, 0xffe08a); return [b, l] as const;
    }, plain = make(body), rich = make(fine);
    for (let z = 0; z < g.h; z++) for (let x = 0; x < g.w; x++) { const t = tileAt(g, x, z); if (t !== 74 && t !== 76) continue; const [b, l] = t === 74 ? rich : plain, box = new T.Group(); for (const m of b.piles.keys()) { const q = new T.Mesh(b.geometry(m), this.stuff(m)); q.castShadow = q.receiveShadow = true; box.add(q); } const lid = new T.Mesh(l.geometry('paint'), this.stuff('paint')); lid.castShadow = lid.receiveShadow = true; box.position.set(x + 1, 0, z + 0.55); lid.position.set(x + 1, 0.33, z + 0.27); this.group.add(box, lid); this.lids.set(z * 100 + x, { mesh: lid, now: 0 }); }
  }

  // ---- the Conclave of Sorcerers ----------------------------------------------------------------------------
  private conclave(halls: Halls, w: Works<Stuff>) {
    const g = halls.grid, at = (x: number, z: number) => tileAt(g, x, z), way = (x: number, z: number) => inside(g, x, z) && (at(x, z) > 32 || at(x, z) === 7 || at(x, z) === 1 || at(x, z) === 3);
    // paths of dark stone hung over an abyss
    for (let z = 0; z < g.h; z++) for (let x = 0; x < g.w; x++) if (way(x, z)) {
      w.flat('lattice', x, 0, z, 1, 1); const s = way(x, z + 1), n = way(x, z - 1), e = way(x + 1, z), b = way(x - 1, z);
      if (!s) w.face('cliff', [[x, -DEEP, z + 1], [x + 1, -DEEP, z + 1], [x + 1, 0, z + 1], [x, 0, z + 1]], [0, 0, 1], [[x, -DEEP], [x + 1, -DEEP], [x + 1, 0], [x, 0]]); if (!e) w.face('cliff', [[x + 1, -DEEP, z], [x + 1, -DEEP, z + 1], [x + 1, 0, z + 1], [x + 1, 0, z]], [1, 0, 0], [[z, -DEEP], [z + 1, -DEEP], [z + 1, 0], [z, 0]]); if (!b) w.face('cliff', [[x, -DEEP, z], [x, -DEEP, z + 1], [x, 0, z + 1], [x, 0, z]], [-1, 0, 0], [[z, -DEEP], [z + 1, -DEEP], [z + 1, 0], [z, 0]]);
      const curb = (X: number, Z: number, W: number, D: number) => { w.box('cap', X, 0, Z, W, 0.14, D); const k = 0.035; w.box('paint', X + k, 0.14, Z + k, Math.max(0.03, W - k * 2), 0.012, Math.max(0.03, D - k * 2), 0x35d8a6); };
      const c = 0.13; if (!n) curb(x, z, 1, c); if (!s && z < g.h - 1) curb(x, z + 1 - c, 1, c); if (!b) curb(x, z + (n ? 0 : c), c, 1 - (n ? 0 : c) - (s ? 0 : c)); if (!e) curb(x + 1 - c, z + (n ? 0 : c), c, 1 - (n ? 0 : c) - (s ? 0 : c));
      const t = at(x, z); if (t === 7) { w.box('cap', x + 0.12, 0, z + 0.12, 0.76, 0.14, 0.76); w.drum('stone', x + 0.5, 0.14, z + 0.5, 0.36, 1.25, 0x8fa6d8, 4, 0.16); w.drum('paint', x + 0.5, 1.39, z + 0.5, 0.17, 0.26, 0x4affc0, 4, 0.01); this.flames.push([x + 0.5, 1.5, z + 0.52, 0.42]); this.lights.push({ x: x + 0.5, z: z + 0.95, r: 7, c: JADE }); }
    }
    // braziers along the way, where a corner leaves room for one
    const placed: [number, number][] = [], far = (x: number, z: number, d: number) => placed.every(([a, b]) => Math.hypot(a - x, b - z) >= d); for (let z = 0; z < g.h; z++) for (let x = 0; x < g.w; x++) if (at(x, z) === 7) placed.push([x, z]);
    for (const d of [8, 5.5]) for (let z = 0; z < g.h; z++) for (let x = 0; x < g.w; x++) { if (!way(x, z) || way(x, z - 1) || !far(x, z, d) || (Math.abs(x - RING.x) < 6 && Math.abs(z - RING.z) < 5) || (x > 19 && x < 26 && z > 22 && z < 28)) continue; placed.push([x, z]); const X = x + 0.5, Z = z - 0.28; w.box('cap', X - 0.26, -0.5, Z - 0.26, 0.52, 0.62, 0.52, 0x9fb2e0); w.drum('stone', X, 0.12, Z, 0.1, 0.5, 0x8fa6d8, 6, 0.08); w.drum('paint', X, 0.62, Z, 0.08, 0.12, 0x2a3550, 8, 0.22); this.flames.push([X, 0.68, Z + 0.03, 0.4]); this.lights.push({ x: X, z: z + 0.35, r: 7.5, c: JADE }); }
    // the circle, the evil book and the light that stands over it
    const add = { transparent: true, blending: T.AdditiveBlending, depthWrite: false } as const, U = { beat: this.glow.beat, stir: this.stir };
    const ring = new T.Mesh(new T.PlaneGeometry(9.4, 9.4).rotateX(-Math.PI / 2).translate(RING.x, 0.014, RING.z), new T.ShaderMaterial({ uniforms: U, vertexShader: PLAIN_V, fragmentShader: RING_F, ...add })), beam = new T.Mesh(new T.CylinderGeometry(1.1, 0.95, 4.5, 28, 1, true).translate(RING.x, 2.27, RING.z), new T.ShaderMaterial({ uniforms: U, vertexShader: PLAIN_V, fragmentShader: BEAM_F, side: T.DoubleSide, ...add })); ring.renderOrder = 2; beam.renderOrder = 5; this.group.add(ring, beam); this.pool.set(RING.x, RING.z);
    this.lights.push({ x: RING.x, z: RING.z, r: 8, c: [0.75, 0.5, 0.6] }); for (const [i, j] of [[-3.6, -3], [3.6, -3], [-3.6, 3], [3.6, 3]]) this.lights.push({ x: RING.x + i, z: RING.z + j, r: 6, c: [0.22, 0.85, 0.65] });
    w.drum('cap', RING.x, 0, RING.z, 0.52, 0.12, 0x9fb2e0, 8, 0.46); w.drum('stone', RING.x, 0.12, RING.z, 0.24, 0.5, 0x5a6494, 8, 0.18);
    const b = new Works<Stuff>(); b.box('paint', -0.4, 0, -0.28, 0.8, 0.05, 0.56, 0x7a1622); b.box('paint', -0.37, 0.05, -0.25, 0.35, 0.07, 0.5, 0xe9d6ae); b.box('paint', 0.02, 0.05, -0.25, 0.35, 0.07, 0.5, 0xe9d6ae); for (const x of [-0.42, 0.34]) for (const z of [-0.3, 0.22]) b.box('paint', x, -0.01, z, 0.08, 0.075, 0.08, 0xf0bc3c); for (let i = 0; i < 5; i++) for (const x of [-0.32, 0.07]) b.box('black', x, 0.121, -0.19 + i * 0.085, 0.25 - hash(i, x > 0 ? 1 : 0, 740) * 0.08, 0.002, 0.025, 0x7a1622); b.box('paint', -0.02, 0.02, -0.28, 0.04, 0.08, 0.56, 0xf0bc3c);
    const book = new T.Group(); for (const m of b.piles.keys()) { const q = new T.Mesh(b.geometry(m), this.stuff(m)); q.castShadow = true; book.add(q); } book.position.set(RING.x, 0.85, RING.z); book.rotation.x = 0.35; this.book = book; this.group.add(book);
    // Morle's cell: a niche of blue stone, shut with bars of light
    w.box('stone', 21, 0, 24.55, 4, 1.5, 0.4, 0x9ab4ff, 'cap'); for (const x of [20.6, 24.4]) w.box('stone', x + 0.2, 0, 24.55, 0.42, 1.5, 2.6, 0x9ab4ff, 'cap'); { const m = new T.Mesh(new T.PlaneGeometry(2.3, 0.95).translate(23, 0.5, 27.35), new T.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec2 uv0; void main() { uv0 = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: BARS_F, side: T.DoubleSide, ...add })); m.renderOrder = 4; this.group.add(m); this.lights.push({ x: 23, z: 27.6, r: 4.5, c: [1.5, 0.8, 0.25] }, { x: 23, z: 25.6, r: 3.5, c: [0.5, 0.6, 1.3] }); }
    const abyss = new T.Mesh(new T.PlaneGeometry(g.w + 40, g.h + 40).rotateX(-Math.PI / 2).translate(g.w / 2, -DEEP - 0.6, g.h / 2), new T.ShaderMaterial({ uniforms: U, vertexShader: PLAIN_V, fragmentShader: ABYSS_F })); this.group.add(abyss);
    this.motes(420, -4, -4, g.w + 8, g.h + 8, [0.25, 1.5, 1]); this.bake(g, () => false, false);
  }

  private stuff(m: Stuff): T.Material {
    const had = this.mats.get(m); if (had) return had; const jade = this.id === CONCLAVE;
    const ink: Record<Stuff, () => [T.Texture, number]> = {
      stone: () => [swatch(48, brick(jade ? ['141a38', '1c2550', '27336a', '344488', '4658a4'] : ['1c1a42', '2a2860', '3a387c', '4e4c96', '6a68ae'], 24, 12, 740)), 1],
      cap: () => [swatch(48, (x, y) => step(jade ? ['26325e', '33447c', '455a9a', '5b74b4', '7690ca'] : ['222046', '2d2b5a', '3a386e', '4a4882', '5e5c98'], clamp(0.5 + (loop(x, y, 48, 6, 6, 741) - 0.5) * 0.5 + (hash(x >> 1, y >> 1, 755) - 0.5) * 0.2 - (x % 48 === 0 || (y + (x > 23 ? 0 : 0)) % 24 === 0 ? 0.32 : 0)), x, y)), 1],
      teal: () => [swatch(96, (x, y) => { const u = x % 24, v = y % 24, i = Math.floor(x / 24), j = Math.floor(y / 24), d = Math.hypot(u - 11.5, v - 11.5), c = Math.hypot(Math.min(u, 23 - u), Math.min(v, 23 - v)), ring = Math.abs(d - 7.5) < 0.8 || Math.abs(c - 4.5) < 0.7, dia = Math.abs(Math.abs(u - 11.5) - Math.abs(v - 11.5)) < 0.8 && d > 8 && c > 5; if (ring || dia) return step(['1c4c5e', '255a6b', '306a78'], clamp(0.55 + (loop(x, y, 96, 9, 9, 742) - 0.5) * 0.7), x, y); return step(['0f4f4c', '16625a', '1f776a', '2c8d7a', '43a28c'], clamp(0.55 + (hash(i, j, 743) - 0.5) * 0.25 + (loop(x, y, 96, 13, 11, 744) - 0.5) * 0.6 - (u === 0 || v === 0 ? 0.35 : 0) + (d < 3 ? 0.08 : 0)), x, y, 0.4); }), 0.25],
      violet: () => [swatch(96, (x, y) => { const u = x % 24, v = y % 24, d = Math.hypot(u - 11.5, v - 11.5), c = Math.hypot(Math.min(u, 23 - u), Math.min(v, 23 - v)); if (Math.abs(d - 7.5) < 0.8 || Math.abs(c - 4.5) < 0.7) return step(['3a4684', '455494', '5265a4'], clamp(0.55 + (loop(x, y, 96, 9, 9, 745) - 0.5) * 0.7), x, y); return step(['35306e', '433f86', '54519e', '6967b4', '8281c6'], clamp(0.56 + (loop(x, y, 96, 13, 11, 746) - 0.5) * 0.6 - (u === 0 || v === 0 ? 0.35 : 0) + (d < 3 ? 0.1 : 0)), x, y, 0.4); }), 0.25],
      ember: () => [swatch(4, () => '#808080'), 1], // worked out dot by dot in the shader below
      lattice: () => [swatch(96, (x, y) => { const a = (x + y) % 24, b = (x - y + 960) % 24, i = Math.floor((x + y) / 24) % 8, j = Math.floor((x - y + 960) / 24) % 8; if (a === 0 || b === 0) return a === 0 && b === 0 || (a < 2 && b < 2) ? '#8fa8e8' : step(['3c4f92', '4c62aa'], loop(x, y, 96, 7, 7, 750), x, y); return step(['0a1230', '101b42', '172552', '203264', '2c4278'], clamp(0.52 + (hash(i, j, 751) - 0.5) * 0.4 + (loop(x, y, 96, 11, 9, 752) - 0.5) * 0.7 + (a === 1 || b === 1 ? 0.12 : 0)), x, y, 0.4); }), 0.5],
      cliff: () => [swatch(96, (x, y) => step(['070b1c', '0c1430', '131f44', '1b2b58', '27396c'], clamp(0.5 + (loop(x, y, 96, 5, 17, 753) - 0.5) * 1.2 - (y % 24 === 0 ? 0.2 : 0)), x, y)), 0.5],
      wood: () => [swatch(48, (x, y) => step(['8a6a50', 'a88464', 'c8a27c', 'e0bc94'], clamp(0.55 - (x % 8 === 0 ? 0.4 : 0) + (loop(x, y, 48, 3, 19, 382) - 0.5) * 0.7), x, y)), 1],
      paint: () => [swatch(48, (x, y) => step(['c8c8c8', 'dedede', 'f0f0f0', 'ffffff'], clamp(0.6 + (loop(x, y, 48, 5, 4, 384) - 0.5) * 0.9), x, y)), 1],
      black: () => [swatch(4, () => '#ffffff'), 1],
      rug: () => [swatch(48, (x, y) => step(['c4c4c4', 'dadada', 'f0f0f0', 'ffffff'], clamp(0.6 + ((x + y) % 4 === 0 ? -0.2 : 0) + ((x % 24) - 12 === 0 && (y % 24) - 12 === 0 ? 0.4 : 0) + (loop(x, y, 48, 5, 4, 385) - 0.5) * 0.5), x, y)), 1],
    };
    const [map, scale] = ink[m](); map.repeat.set(scale, scale); const mat = new T.MeshLambertMaterial({ map, vertexColors: true, side: T.DoubleSide, transparent: m === 'cliff', depthWrite: m !== 'cliff' });
    const first = m === 'ember' ? `float hot = 0.; { vec2 p = floor(vAt.xz * 40.) / 40., q = p * 1.35 + (noise2(p * 2.6) - .5) * .5, id = vec2(0.); float a = 9., b = 9.; for (int i = 0; i < 9; i++) { vec2 c = floor(q) + vec2(i % 3, i / 3) - 1., o = c + .5 + (vec2(hash2(c + 3.), hash2(c + 19.)) - .5) * .86; float d = length(o - q); if (d < a) { b = a; a = d; id = c; } else if (d < b) b = d; }
        float heat = noise2(p * .16 + 3.) * .65 + noise2(p * .43 - 7.) * .35, wide = mix(.012, .3, smoothstep(.42, .74, heat)), gap = b - a, tone = hash2(id + 5.), g = noise2(p * 13.) * .5 + hash2(p * 40.) * .3 + tone * .5; hot = smoothstep(wide, wide * .55, gap) * smoothstep(.24, .5, heat);
        vec3 crust = mix(vec3(.018, .011, .014), vec3(.085, .046, .042), clamp(g - .1, 0., 1.)); crust *= smoothstep(wide * .9, wide * .9 + .13, gap) * .7 + .4; crust += vec3(.3, .05, .01) * smoothstep(wide + .11, wide, gap) * smoothstep(.36, .6, heat); diffuseColor.rgb = crust * (1. - hot); float run = noise2(p * 3.1 + vec2(beat * .09, beat * .05)) * .6 + noise2(p * 8. - beat * .13) * .4; totalEmissiveRadiance += mix(vec3(.85, .1, .012), vec3(2., .78, .12), smoothstep(.35, .7, run + (heat - .5) * .5)) * hot * (.75 + .2 * sin(beat * .8 + vAt.x * .4)); }` : '';
    const extra = m === 'ember' ? ''
      : m === 'cliff' ? `float down = clamp(-vAt.y / ${DEEP.toFixed(1)}, 0., 1.); totalEmissiveRadiance += vec3(.002, .02, .022) * down; diffuseColor.rgb *= 1. - down * .75; diffuseColor.a = smoothstep(1., .25, down);`
      : m === 'lattice' ? 'float knot = smoothstep(.12, .3, diffuseColor.b); totalEmissiveRadiance += vec3(.03, .16, .2) * knot * (.7 + .3 * sin(beat * 1.3 + vAt.x + vAt.z));'
      : m === 'paint' && jade ? 'float gem = step(diffuseColor.r * 1.8, diffuseColor.g) * step(.35, diffuseColor.g); totalEmissiveRadiance += vec3(.05, .95, .62) * gem * (.7 + .25 * sin(beat * 2. + vAt.x * .7 + vAt.z * .9));' : '';
    mat.onBeforeCompile = (p) => {
      Object.assign(p.uniforms, this.glow); p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.)).xyz; vN = mat3(modelMatrix) * normal;');
      p.fragmentShader = p.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt, vN; ${GLOW} ${m === 'ember' ? NOISE : ''}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${first} { vec3 n = normalize(vN); float up = step(.5, n.y), high = smoothstep(.6, .95, vAt.y); vec4 lamp = glowAt(vAt.xz + n.xz * .3); diffuseColor.rgb *= mix(1., lamp.a, up * (1. - smoothstep(0., .3, vAt.y))); totalEmissiveRadiance += diffuseColor.rgb * lamp.rgb * (up > .5 ? mix(1., .34, high) : 1.05 - .5 * abs(vAt.y - .5)) * smoothstep(-1.6, -.1, vAt.y); ${extra} }`);
    }; mat.customProgramCacheKey = () => 'citadel' + m + jade; this.mats.set(m, mat); return mat;
  }
  /** Work out once where the light falls. Walls and shut doors stand in its way; over the abyss nothing does. */
  private bake(g: Grid, blocked: (x: number, z: number) => boolean, soft: boolean) {
    const W = (g.w + EDGE * 2) * FINE, D = (g.h + EDGE * 2) * FINE, stop = new Uint8Array(W * D), lit = new Float32Array(W * D * 3), a = (1 - THICK) / 2;
    for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) { const x = (i + 0.5) / FINE - EDGE, z = (j + 0.5) / FINE - EDGE, X = Math.floor(x), Z = Math.floor(z); if (!blocked(X, Z)) continue; const u = x - X, v = z - Z, mu = u > a && u < 1 - a, mv = v > a && v < 1 - a, p = blocked(X + (u < 0.5 ? -1 : 1), Z), q = blocked(X, Z + (v < 0.5 ? -1 : 1)); if ((mu && mv) || (mv && p) || (mu && q) || (p && q && blocked(X + (u < 0.5 ? -1 : 1), Z + (v < 0.5 ? -1 : 1)))) stop[j * W + i] = 1; }
    const at = (x: number, z: number) => Math.floor((z + EDGE) * FINE) * W + Math.floor((x + EDGE) * FINE);
    for (const l of this.lights) { if (l.x < 1 - EDGE || l.z < 1 - EDGE || l.x > g.w + EDGE - 1 || l.z > g.h + EDGE - 1) continue; for (let j = Math.max(0, Math.floor((l.z - l.r + EDGE) * FINE)); j < Math.min(D, (l.z + l.r + EDGE) * FINE); j++) for (let i = Math.max(0, Math.floor((l.x - l.r + EDGE) * FINE)); i < Math.min(W, (l.x + l.r + EDGE) * FINE); i++) {
      const x = (i + 0.5) / FINE - EDGE, z = (j + 0.5) / FINE - EDGE, dx = x - l.x, dz = z - l.z, d = Math.hypot(dx, dz); if (d >= l.r || stop[j * W + i]) continue; const n = Math.ceil(d * FINE); let clear = true; if (soft) for (let q = 1; q < n; q++) if (stop[at(l.x + (dx * q) / n, l.z + (dz * q) / n)]) { clear = false; break; } if (!clear) continue; const k = (1 - d / l.r) ** 1.7 / (1 + d * 0.22), o = (j * W + i) * 3; for (let c = 0; c < 3; c++) lit[o + c] += l.c[c] * k; } }
    const out = new Uint8Array(W * D * 4), blur = (get: (n: number) => number, r: number) => { const t = new Float32Array(W * D), o = new Float32Array(W * D); for (let j = 0; j < D; j++) { let s = 0; for (let i = -r; i < W; i++) { if (i + r < W) s += get(j * W + i + r); if (i - r - 1 >= 0) s -= get(j * W + i - r - 1); if (i >= 0) t[j * W + i] = s / (2 * r + 1); } } for (let i = 0; i < W; i++) { let s = 0; for (let j = -r; j < D; j++) { if (j + r < D) s += t[(j + r) * W + i]; if (j - r - 1 >= 0) s -= t[(j - r - 1) * W + i]; if (j >= 0) o[j * W + i] = s / (2 * r + 1); } } return o; };
    const grown = lit.slice(); for (let j = 1; j < D - 1; j++) for (let i = 1; i < W - 1; i++) { const n = j * W + i; if (!stop[n]) continue; for (let c = 0; c < 3; c++) grown[n * 3 + c] = Math.max(lit[(n - 1) * 3 + c], lit[(n + 1) * 3 + c], lit[(n - W) * 3 + c], lit[(n + W) * 3 + c]); }
    for (let c = 0; c < 3; c++) { const b = blur((n) => grown[n * 3 + c], 1); for (let n = 0; n < W * D; n++) out[n * 4 + c] = clamp(b[n] / 2) * 255; } const shade = blur((n) => stop[n], 3); for (let n = 0; n < W * D; n++) out[n * 4 + 3] = clamp(1 - shade[n] * 0.95) * 255;
    const map = new T.DataTexture(out, W, D, T.RGBAFormat); map.magFilter = map.minFilter = T.LinearFilter; map.needsUpdate = true; this.lamp = [map, new T.Vector2(g.w + EDGE * 2, g.h + EDGE * 2)];
  }
  /** Move doors, lids and the book along. Returns true while something that casts a shadow is moving. */
  update(halls: Halls, _x: number, _z: number, time: number, at: number, first: boolean): boolean {
    this.glow.glowMap.value = this.lamp[0]; this.glow.glowSize.value.copy(this.lamp[1]);
    const dt = clamp((at - this.last) / 1000, 0, 0.1); this.last = at; let busy = first || this.changed; this.changed = false; const near = (now: number, to: number, k = 2.6) => (first ? to : now < to ? Math.min(to, now + dt * k) : Math.max(to, now - dt * k)), soft = (t: number) => t * t * (3 - 2 * t);
    for (const l of this.leaves) { const to = halls.open.includes(l.door) ? 1 : 0; if (l.now !== to || first) { l.now = near(l.now, to); busy = true; } l.mesh.rotation.y = l.shut + soft(l.now) * l.wide; }
    for (const [k, l] of this.lids) { const to = halls.chests.includes(k) ? 1 : 0; if (l.now !== to || first) { l.now = near(l.now, to); busy = true; } l.mesh.rotation.x = -soft(l.now) * 1.75; }
    this.prize.visible = halls.prize; this.had = halls.prize; this.stir.value = near(this.stir.value, halls.stir, 0.5);
    if (this.book) { this.book.position.y = 0.85 + Math.sin(time * 1.2) * 0.05 + this.stir.value * 0.35; this.book.rotation.y = Math.sin(time * 0.6) * 0.12 * (1 + this.stir.value * 2); }
    return busy;
  }
}
