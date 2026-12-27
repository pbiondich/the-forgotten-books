// Sparks, flames, shapes of light and the lamps that go with them, for the 3D world. It knows nothing of the rules:
// src/spectacle.ts decides what happens and when, and anything else that wants a flash in the world can use it too.
// Units are map tiles. Everything here runs on the time it is given, so a held moment holds the sparks as well.
import * as T from 'three';
import { NOISE } from './mason.ts';

export type RGB = readonly [number, number, number];
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; g: number; drag: number; life: number; age: number; c0: RGB; c1: RGB; s0: number; s1: number; solid: number; bounce: number; floor: number; round: number; to: { x: number; y: number; z: number } | null; pull: number }
export type Spark = Partial<Bit> & { x: number; y: number; z: number };
/** Shapes drawn by one shader. Those marked "flat" are made to lie on the ground. */
export const SHAPE = { ring: 0, slash: 1, glow: 2, circle: 3, scorch: 4, column: 5, bolt: 6, clock: 7, star: 8, ripple: 9, streak: 10, rays: 11, gash: 12 } as const;
export interface Shape { kind: keyof typeof SHAPE; x: number; y: number; z: number; size: number; wide?: number; life: number; color: RGB; lie?: 'face' | 'ground' | 'stand'; spin?: number; turn?: number; grow?: number; solid?: number; under?: boolean; seed?: number; flip?: boolean; delay?: number; move?: (q: number, s: { x: number; y: number; z: number; spin: number }) => void }
export interface Flare { x: number; y: number; z: number; color: RGB; power: number; reach?: number; life: number; age?: number; move?: (q: number, s: { x: number; y: number; z: number }) => void; steady?: boolean }

const BIT_V = `attribute vec4 ink; attribute vec3 how; uniform float unit; varying vec4 vInk; varying vec2 vHow; void main() { vInk = ink; vHow = how.yz; vec4 v = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; gl_PointSize = max(1.5, how.x * unit / -v.z); }`;
const BIT_F = `varying vec4 vInk; varying vec2 vHow; void main() { vec2 p = gl_PointCoord * 2. - 1.; float k = vInk.a; if (vHow.y > .5) k *= pow(max(0., 1. - dot(p, p)), 1.4); gl_FragColor = vec4(vInk.rgb * k, k * vHow.x); }`;
const SHAPE_V = `varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const SHAPE_F = `varying vec2 p; uniform float kind, q, seed, time, solid, res; uniform vec3 ink; ${NOISE}
float line(vec2 u, vec2 a, vec2 b) { vec2 d = b - a, e = u - a; return length(e - d * clamp(dot(e, d) / dot(d, d), 0., 1.)); }
void main() {
  vec2 u = (floor(p * res) + .5) / res; float r = length(u), a = atan(u.y, u.x), k = 0., hot = 0., end = 1. - q;
  if (kind < .5) { float R = .95 * (1. - pow(end, 2.6)), w = .2 * end + .025; k = smoothstep(w, 0., abs(r - R)) * end + step(r, R) * pow(smoothstep(R - .34, R, r), 2.) * .28 * end; }
  else if (kind < 1.5) { float h = mix(2.5, -1.15, clamp(q * 2.1, 0., 1.)), b = a - h; if (b < 0.) b += 6.2832; b /= 2.5; if (b < 1.) { float in0 = mix(.52, .95, b); k = step(in0, r) * step(r, .97) * (1. - b) * (1. - clamp(q * 2.1 - 1., 0., 1.)) * 1.5; hot = smoothstep(.6, 1., (r - in0) / (.97 - in0)) * k; } }
  else if (kind < 2.5) { k = pow(max(0., 1. - r), 2.) * end; }
  else if (kind < 3.5) { float on = step(fract(a / 6.2832 + .5), q * 5.), A = a + time * .7, B = a - time * 1.1; k = smoothstep(.035, 0., abs(r - .93)) + smoothstep(.025, 0., abs(r - .72));
    if (r > .76 && r < .89) k += step(.52, hash2(vec2(floor(A * 13.), floor(r * 34.)))) * .8; vec2 v = mat2(cos(time), sin(time), -sin(time), cos(time)) * u; float s = 9.; for (int i = 0; i < 6; i++) { float t = float(i) * 1.0472; s = min(s, line(v, .7 * vec2(cos(t), sin(t)), .7 * vec2(cos(t + 2.0944), sin(t + 2.0944)))); } k += smoothstep(.03, 0., s) * .8; k += step(r, .6) * step(.93, fract(B * 1.9)) * .3; k = k * on * smoothstep(1., .72, q) + pow(max(0., 1. - r), 1.5) * .25 * end; }
  else if (kind < 4.5) { float n = noise2(u * 5. + seed) * .55 + noise2(vec2(a * 4. + seed, r * 2.)) * .3; k = smoothstep(.95, .2, r + n * .8) * smoothstep(1., .55, q) * .8; }
  else if (kind < 5.5) { float y = (u.y + 1.) * .5, n = noise2(vec2(u.x * 11. + seed, y * 2.5 - time * 7.)); k = exp(-u.x * u.x * 5.) * pow(1. - y, .7) * (.35 + n) * sin(min(1., q * 1.15) * 3.1416); hot = k * step(abs(u.x), .22) * .5; }
  else if (kind < 6.5) { float f = floor(time * 28.) + seed, w = 1. - u.x * u.x, y = ((noise2(vec2(u.x * 5., f)) - .5) * 1.1 + (noise2(vec2(u.x * 17., f + 9.)) - .5) * .5) * w, d = abs(u.y - y), y2 = ((noise2(vec2(u.x * 7. + 40., f)) - .5) * 1.7) * w; k = min(1.6, .045 / (d + .012)) * end + min(.7, .02 / (abs(u.y - y2) + .012)) * end; k *= step(.05, k); hot = step(d, .05) * end; }
  else if (kind < 7.5) { float spin = 26. * (1. - pow(end, 4.)); k = smoothstep(.045, 0., abs(r - .94)) + step(.84, r) * step(r, .93) * step(.86, cos(a * 12.)) + step(.76, r) * step(r, .93) * step(.94, cos(a * 4.)); vec2 h1 = vec2(cos(1.57 - spin), sin(1.57 - spin)), h2 = vec2(cos(1.1 - spin / 12.), sin(1.1 - spin / 12.)); k += smoothstep(.04, .0, line(u, vec2(0.), h1 * .78)) + smoothstep(.055, .0, line(u, vec2(0.), h2 * .5)); k += step(r, .06); k = k * smoothstep(0., .12, q) * smoothstep(1., .7, q) + (1. - r) * .15 * step(r, 1.) * end; }
  else if (kind < 8.5) { float n = floor((a + 3.1416) / 6.2832 * 14.), h = hash2(vec2(n, seed)), f = abs(fract((a + 3.1416) / 6.2832 * 14.) - .5) * 2., R = (.3 + .7 * h) * (.45 + .55 * min(1., q * 5.)); k = step(r, R * (1. - f * .72)) * (1. - q * q); hot = step(r, .2 * end) * end * .7; }
  else if (kind < 9.5) { float w = sin(r * 26. - q * 34.); k = smoothstep(.35, .95, w) * step(r, q * 1.25) * (1. - r) * end * 1.6; }
  else if (kind < 10.5) { k = pow(max(0., 1. - abs(u.y)), 2.) * pow((u.x + 1.) * .5, 2.) * end * 1.4; hot = step(abs(u.y), .25) * k; }
  else if (kind < 11.5) { float n = noise2(vec2(a * 3.5 + seed, time * .8)) * noise2(vec2(a * 9. - seed, time * .5)); k = smoothstep(.16, .5, n) * pow(max(0., 1. - r), .8) * sin(q * 3.1416) * 2.; hot = pow(max(0., 1. - r * 2.2), 2.) * sin(q * 3.1416); }
  else { float d = abs(u.y + sin(u.x * 3.) * .06) / max(.02, (1. - u.x * u.x) * .16), x = u.x * .5 + .5; k = step(d, 1.) * step(x, q * 3.) * smoothstep(1., .3, q) * 1.5; hot = step(d, .4) * k; }
  if (r > 1.45 || k + hot <= .004) discard; gl_FragColor = vec4(ink * k + vec3(1.) * hot * (1. - solid), min(1., k) * solid); }`;

const MAX = 1100, SHAPES = 26;
export class Effects {
  readonly group = new T.Group(); private bits: Bit[] = []; private pos = new Float32Array(MAX * 3); private ink = new Float32Array(MAX * 4); private how = new Float32Array(MAX * 3); private cloud: T.Points; private unit = { value: 1 };
  private quads: { mesh: T.Mesh; u: Record<string, T.IUniform>; s: Shape | null; age: number }[] = []; private flares: (Flare & { age: number })[] = []; private base: T.ShaderMaterial; private queue: { in: number; fn: () => void }[] = [];
  /** Fewer sparks on a machine that is struggling; 1 is all of them. */
  plenty = 1; time = 0;
  constructor() {
    const g = new T.BufferGeometry(); for (const [n, a, k] of [['position', this.pos, 3], ['ink', this.ink, 4], ['how', this.how, 3]] as const) g.setAttribute(n, new T.BufferAttribute(a, k).setUsage(T.DynamicDrawUsage)); g.setDrawRange(0, 0);
    const blend = { transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendEquation: T.AddEquation } as const; // light adds, dust covers, in one go
    this.cloud = new T.Points(g, new T.ShaderMaterial({ uniforms: { unit: this.unit }, vertexShader: BIT_V, fragmentShader: BIT_F, ...blend })); this.cloud.frustumCulled = false; this.cloud.renderOrder = 60; this.group.add(this.cloud);
    this.base = new T.ShaderMaterial({ uniforms: {}, vertexShader: SHAPE_V, fragmentShader: SHAPE_F, side: T.DoubleSide, ...blend });
  }
  get quiet() { return !this.bits.length && !this.flares.length && !this.queue.length && this.quads.every((q) => !q.s); }
  clear() { this.bits = []; this.flares = []; this.queue = []; for (const q of this.quads) { q.s = null; q.mesh.visible = false; } }
  /** Do something a little later, in this clock's milliseconds. */
  later(ms: number, fn: () => void) { this.queue.push({ in: ms / 1000, fn }); }
  sparks(n: number, make: (i: number) => Spark) { n = Math.ceil(n * this.plenty); for (let i = 0; i < n && this.bits.length < MAX; i++) { const s = make(i); this.bits.push({ vx: 0, vy: 0, vz: 0, g: 0, drag: 0, life: 0.5, age: 0, c0: [1, 1, 1], c1: s.c0 ?? [1, 1, 1], s0: 0.05, s1: 0, solid: 0, bounce: 0, floor: -9, round: 0, to: null, pull: 0, ...s }); } }
  flare(f: Flare) { this.flares.push({ age: 0, ...f }); }
  shape(s: Shape) {
    if (s.delay) { const { delay, ...rest } = s; this.later(delay, () => this.shape(rest)); return; }
    let q = this.quads.find((a) => !a.s); if (!q) { if (this.quads.length >= SHAPES) q = this.quads.reduce((a, b) => (a.age > b.age ? a : b)); else { const m = this.base.clone(), u: Record<string, T.IUniform> = { kind: { value: 0 }, q: { value: 0 }, seed: { value: 0 }, time: { value: 0 }, solid: { value: 0 }, res: { value: 40 }, ink: { value: new T.Vector3() } }; m.uniforms = u; const mesh = new T.Mesh(QUAD, m); mesh.frustumCulled = false; this.group.add(mesh); this.quads.push((q = { mesh, u, s: null, age: 0 })); } }
    q.s = { ...s }; q.age = 0; q.u.kind.value = SHAPE[s.kind]; q.u.seed.value = s.seed ?? Math.random() * 50; q.u.solid.value = s.solid ?? 0; q.u.ink.value.set(...s.color); q.u.res.value = Math.max(10, Math.round(s.size * 34)); q.mesh.renderOrder = s.under || s.lie === 'ground' ? 4 : 55;
  }
  /** Move everything on by `dt` seconds and lend the brightest flares to `lamps`. Returns true while there is anything to see. */
  update(dt: number, eye: T.PerspectiveCamera, height: number, lamps: T.PointLight[]): boolean {
    this.time += dt; this.unit.value = height / (2 * Math.tan((eye.fov * Math.PI) / 360));
    for (let i = this.queue.length - 1; i >= 0; i--) { const q = this.queue[i]; if ((q.in -= dt) <= 0) { this.queue.splice(i, 1); q.fn(); } }
    const keep: Bit[] = []; let n = 0;
    for (const b of this.bits) {
      b.age += dt; if (b.age >= b.life) continue; keep.push(b); if (b.age < 0) continue; // a negative age is a spark that has not been struck yet
      const k = Math.max(0, 1 - b.drag * dt), q = b.age / b.life; b.vy -= b.g * dt; if (b.to) { const p = b.pull * q * q; b.vx += (b.to.x - b.x) * p * dt * 60; b.vy += (b.to.y - b.y) * p * dt * 60; b.vz += (b.to.z - b.z) * p * dt * 60; if (q > 0.4 && Math.hypot(b.to.x - b.x, b.to.y - b.y) < 0.22) { b.life = 0; continue; } } b.vx *= k; b.vy *= k; b.vz *= k; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < b.floor) { b.y = b.floor; b.vy = Math.abs(b.vy) * b.bounce; b.vx *= 0.6; b.vz *= 0.6; }
      this.pos.set([b.x, b.y, b.z], n * 3); const m = 1 - q, f = Math.min(1, m * 2.4); this.ink.set([b.c0[0] * m + b.c1[0] * q, b.c0[1] * m + b.c1[1] * q, b.c0[2] * m + b.c1[2] * q, f], n * 4); this.how.set([b.s0 * m + b.s1 * q, b.solid, b.round], n * 3); n++;
    }
    this.bits = keep; const g = this.cloud.geometry; g.setDrawRange(0, n); this.cloud.visible = n > 0; if (n) for (const a of ['position', 'ink', 'how']) { const t = g.attributes[a] as T.BufferAttribute; t.clearUpdateRanges(); t.addUpdateRange(0, n * t.itemSize); t.needsUpdate = true; }
    for (const o of this.quads) {
      const s = o.s; o.mesh.visible = !!s; if (!s) continue; o.age += dt; const q = (o.age * 1000) / s.life; if (q >= 1) { o.s = null; o.mesh.visible = false; continue; }
      o.u.q.value = q; o.u.time.value = this.time; const at = { x: s.x, y: s.y, z: s.z, spin: s.spin ?? 0 }; s.move?.(q, at); const m = o.mesh, z = s.size * (1 + ((s.grow ?? 1) - 1) * q); m.position.set(at.x, at.y, at.z); m.scale.set(z * (s.wide ?? 1) * (s.flip ? -1 : 1), z, 1);
      if (s.lie === 'ground') m.quaternion.setFromEuler(EULER.set(-Math.PI / 2, 0, at.spin + (s.turn ?? 0) * q)); else { if (s.lie === 'stand') m.quaternion.setFromEuler(EULER.set(-0.4, 0, 0)); else m.quaternion.copy(eye.quaternion); m.rotateZ(at.spin + (s.turn ?? 0) * q); }
    }
    this.flares = this.flares.filter((f) => (f.age += dt) * 1000 < f.life); const best = this.flares.map((f) => { const q = (f.age * 1000) / f.life, at = { x: f.x, y: f.y, z: f.z }; f.move?.(q, at); return { f, at, k: f.power * (f.steady ? Math.min(1, q * 6, (1 - q) * 6) : (1 - q) * (1 - q)) }; }).sort((a, b) => b.k - a.k);
    lamps.forEach((l, i) => { const b = best[i]; if (!b) return; l.position.set(b.at.x, b.at.y, b.at.z); l.color.setRGB(...(b.f.color as [number, number, number])); l.intensity = b.k; l.distance = b.f.reach ?? 6.5; });
    return !this.quiet;
  }
}
const QUAD = new T.PlaneGeometry(2, 2), EULER = new T.Euler();
