// A fight in the open land, on the very ground where it was met. The first fight with each kind of creature is staged in full: the camera comes down to the grass and sweeps in, with
// the country standing behind the two of them. Every later one is short: the picture only draws near, from above (Paul, 26 and 27 December 2026; docs/decisions.md).
// The rules have settled every blow before it is seen. Here it is only decided how a blow looks: who lunges, who gives way, what flies.
import * as T from 'three';
import type { Staged } from '../show.ts';
import type { Dir } from '../../src/state.ts';
import { ease, lerp } from './kit.ts';
import { spring, type Spring } from './spring.ts';
import { TILT } from './outdoors.ts';

const FLAME = 24, BOLT = 25, BOW = new Set([6, 8]);
interface Mote { p: T.Vector3; v: T.Vector3; age: number; life: number; c: T.Color; size: number; heavy: number }
/** Sparks, dust and splinters: square dots that fly, fall and go out. */
export class Motes {
  readonly mesh: T.Points; private all: Mote[] = []; private g = new T.BufferGeometry(); private static MOST = 160;
  constructor() { const n = Motes.MOST; for (const [k, s] of [['position', 3], ['ink', 3], ['size', 1]] as const) this.g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * s), s)); this.mesh = new T.Points(this.g, new T.ShaderMaterial({ uniforms: { dot_: { value: 2 } }, vertexShader: 'attribute vec3 ink; attribute float size; uniform float dot_; varying vec3 vI; void main() { vI = ink; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); gl_PointSize = floor(size) * dot_; }', fragmentShader: 'varying vec3 vI; void main() { gl_FragColor = vec4(vI, 1.); }', depthTest: false, transparent: true })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 12; }
  burst(at: T.Vector3, n: number, c: readonly number[], o: { speed: number; up?: number; life?: number; size?: number; way?: number; heavy?: number }) { for (let i = 0; i < n && this.all.length < Motes.MOST; i++) { const a = Math.random() * 6.283, s = o.speed * (0.35 + Math.random() * 0.8); this.all.push({ p: at.clone().add(new T.Vector3((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5, 0)), v: new T.Vector3(Math.cos(a) * s + (o.way ?? 0) * s, Math.sin(a) * s + (o.up ?? 1.5), Math.sin(a * 2) * s * 0.3), age: 0, life: (o.life ?? 0.45) * (0.5 + Math.random()), c: new T.Color(c[0], c[1], c[2]), size: 1 + Math.floor(Math.random() * (o.size ?? 3)), heavy: o.heavy ?? 9 }); } }
  run(dt: number, dot: number) { const [p, c, s] = ['position', 'ink', 'size'].map((k) => this.g.getAttribute(k) as T.BufferAttribute); this.all = this.all.filter((m) => (m.age += dt) < m.life); this.all.forEach((m, i) => { m.v.y -= m.heavy * dt; m.p.addScaledVector(m.v, dt); const k = 1 - (m.age / m.life) ** 2; p.setXYZ(i, m.p.x, m.p.y, m.p.z); c.setXYZ(i, m.c.r * k * 2, m.c.g * k * 2, m.c.b * k * 2); s.setX(i, Math.max(1, m.size * (0.4 + 0.6 * k))); }); this.g.setDrawRange(0, this.all.length); p.needsUpdate = c.needsUpdate = s.needsUpdate = true; (this.mesh.material as T.ShaderMaterial).uniforms.dot_.value = dot; }
}
/** The bright half-moon a weapon leaves in the air, an arrow, or the light of a spell. */
const SLASH_F = `varying vec2 vU; uniform float k, kind; uniform vec3 ink; void main() { vec2 p = (floor(vU * 40.) + .5) / 40. - .5; float a; if (kind < .5) { float r = length(p - vec2(-.16, -.2)), w = atan(p.y + .2, p.x + .16); float band = smoothstep((.13 * sin(clamp((w + .5) / 2.2, 0., 1.) * 3.14159) + .005) * (1. - k * k), .0, abs(r - .48)); float head = mix(1.9, -.7, clamp(k * 2.2, 0., 1.)); a = band * step(head, w) * smoothstep(head + 2.6, head, w); vec2 c = abs(p - vec2(.06, .04)); float late = clamp((k - .3) / .7, 0., 1.), big = .2 * sin(late * 3.14159); if (k > .3 && sqrt(c.x) + sqrt(c.y) < sqrt(big)) a = 1.; } else { float x = p.x + .5; float head = k * 1.5; a = step(abs(p.y + sin(x * 9.) * .0), kind > 1.5 ? .1 * smoothstep(.5, 0., head - x) : .014) * step(x, head) * step(head - .42, x); } if (a < .25) discard; gl_FragColor = vec4(ink * (.9 + a * .9), 1.); }`;

/** A blow with something in the hand, in seconds: back, across, held where it lands, and home. A hit stops everybody for a moment longer. */
const BACK = 0.1, ACROSS = 0.085, HOLD = 0.067, STOP = 0.05, HOME = 0.17;
/** How far apart they are in a fight on the water. */ export const AFLOAT = 2.6;
interface Blow { who: 'hero' | 'foe'; t: number; hit: boolean; with: number; landed: boolean }

export class Fight3D {
  readonly group = new T.Group(); readonly motes = new Motes(); private slash: T.Mesh; private su: Record<string, T.IUniform>; full = false; /** 0 at the first moment, 1 when the camera has come to rest. */ intro = 0; side = 1; private from: Dir = 1; private hero: Spring = spring(); private foe: Spring = spring(); private heroUp: Spring = spring(); private foeUp: Spring = spring(); private white = 0; private red = 0; private swing = 0; private swings = false; shake = 0; private age = 0; private reach = 3; private high = 2; private on = false; private grown = 0; private blow: Blow | null = null; private pace = 1;
  constructor() { this.su = { k: { value: 0 }, kind: { value: 0 }, ink: { value: new T.Vector3(1, 0.95, 0.8) } }; this.slash = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ uniforms: this.su, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }', fragmentShader: SLASH_F, transparent: true, depthTest: false, side: T.DoubleSide })); this.slash.renderOrder = 11; this.slash.frustumCulled = false; this.slash.visible = false; this.group.add(this.motes.mesh, this.slash); }
  /** `full`: the camera goes down to them. Whoever comes from the west stands in the west. */
  begin(full: boolean, from: Dir | null) { this.full = full; this.from = from ?? 1; this.side = from === 3 ? -1 : 1; this.intro = 0; this.on = true; this.age = 0; this.grown = 0; for (const s of [this.hero, this.foe, this.heroUp, this.foeUp]) s.put(0); this.white = this.red = this.shake = 0; this.swings = false; this.blow = null; }
  end() { this.on = false; this.slash.visible = false; this.blow = null; }
  get live() { return this.on; }
  /** Something of the fight is to be seen now. Gives back how long it takes, in milliseconds. */
  play(s: Staged, pace: number): number {
    const fast = 1 / pace, later = (ms: number, f: () => void) => setTimeout(() => { if (this.on) f(); }, ms * fast); this.pace = pace;
    if (s.what === 'open') return this.full ? 1150 * fast : 220 * fast; const long = (BACK + ACROSS + HOLD + (s.hit ? STOP : 0) + HOME * 0.7) * 1000 * fast;
    if (s.what === 'lunge') { this.blow = { who: 'foe', t: 0, hit: s.hit, with: -1, landed: false }; return long; } const bolt = s.spell ? 2 : BOW.has(s.with) ? 1 : 0; if (!bolt) { this.blow = { who: 'hero', t: 0, hit: s.hit, with: s.with, landed: false }; return long; }
    this.blow = { who: 'hero', t: 0, hit: s.hit, with: s.spell ? -2 : s.with, landed: true }; later(110, () => { this.hero.kick(-0.22 * this.side, 0.05 * fast, 0.2 * fast); this.swings = true; this.swing = 0; this.su.kind.value = bolt; (this.su.ink.value as T.Vector3).set(...(s.spell ? (s.with === BOLT ? [0.5, 0.8, 1.6] : [1.7, 0.6, 0.12]) : [1, 0.93, 0.72]) as [number, number, number]); }); later(290, () => this.lands('foe', s.hit, s.spell ? 60 : 30, s.spell && s.with === FLAME ? [1.6, 0.6, 0.12] : [1.4, 1.05, 0.5])); return 540 * fast;
  }
  /** What a blow does to whoever it was meant for. */
  private lands(whom: 'hero' | 'foe', hit: boolean, sparks: number, ink: readonly number[]) {
    const fast = 1 / this.pace, away = whom === 'foe' ? this.side : -this.side, x = whom === 'foe' ? this.foe : this.hero, up = whom === 'foe' ? this.foeUp : this.heroUp; if (!hit) { x.kick(0.85 * away, 0.07 * fast, 0.32 * fast); up.kick(0.24, 0.08 * fast, 0.2 * fast); return; }
    if (whom === 'foe') this.white = 1; else this.red = 1; this.shake = this.full ? 0.17 : 0.1; const at = (whom === 'foe' ? this.foeAt : this.heroAt).clone(); this.motes.burst(at.add(new T.Vector3(-0.42 * away, this.high * 0.5, 0.35)), sparks, ink, { speed: 4.6, size: 4, way: away * 0.6, up: 1 }); setTimeout(() => { if (this.on) x.kick(0.6 * away, 0.05 * fast, 0.28 * fast); }, STOP * 1000 * fast);
  }
  private cut = new T.Vector3(); readonly foeAt = new T.Vector3(); readonly heroAt = new T.Vector3(); /** The weapon in his hand just now: which, how it is turned, and where the hand is in dots of the drawing. */ hand: { with: number; turn: number; x: number; y: number } | null = null;
  /** Where everybody is just now, about the middle of the stage. */
  run(dt: number, o: { x: number; y: number; z: number; high: number; dot: number; calm: boolean; /** Squares from edge to edge of the picture. */ wide: number; /** On a raft: nearer to each other, and the hero keeps to his boards. */ afloat?: boolean }) {
    this.age += dt; this.high = o.high; this.intro = o.calm ? 1 : Math.min(1, this.intro + dt / (this.full ? 1.15 : 0.3)); this.grown = Math.min(1, this.grown + dt * 3); this.white = Math.max(0, this.white - dt * 6); this.red = Math.max(0, this.red - dt * 5); this.shake = Math.max(0, this.shake - dt * 0.7); this.reach = o.afloat ? AFLOAT : Math.min(this.full ? 5 : 4.4, o.wide * 0.47);
    const b = this.blow, stop = b?.hit ? STOP : 0, landing = BACK + ACROSS, held = b && !BOWS(b) && b.t >= landing && b.t < landing + stop; if (!held) for (const s of [this.hero, this.foe, this.heroUp, this.foeUp]) s.run(dt); let go = 0, hop = 0; this.hand = null;
    if (b) { b.t += dt * this.pace; const t = b.t, at = landing + HOLD + stop; if (b.with !== -2 && !BOW.has(b.with)) { go = t < BACK ? -0.1 * ease(0, BACK, t) : t < landing ? lerp(-0.1, 1, ((t - BACK) / ACROSS) ** 1.6) : t < at ? 1 : 1 - ease(at, at + HOME, t); hop = t < landing ? Math.sin(Math.min(1, t / landing) * Math.PI) * 0.3 : t > at ? Math.sin(Math.min(1, (t - at) / HOME) * Math.PI) * 0.18 : 0; }
      if (b.who === 'hero' && b.with > 0) { const shot = BOW.has(b.with), turn = shot ? 0 : t < BACK * 0.5 ? 4 : t < landing - 0.03 ? 6 : t < landing ? 2 : t < at ? -1 : -2; if (t < at + (shot ? 0.35 : HOME * 0.6)) this.hand = { with: b.with, turn, x: shot ? 9 : turn > 4 ? 1 : turn > 1 ? 9 : 12, y: shot ? 21 : turn > 4 ? 34 : turn > 1 ? 29 : 19 }; }
      if (!b.landed && t >= landing) { b.landed = true; if (b.who === 'hero') { this.swings = true; this.swing = 0; this.su.kind.value = 0; (this.su.ink.value as T.Vector3).set(1, 0.95, 0.8); this.cut.set(this.heroAt.x + 0.95 * this.side, o.y + o.high * 0.5, this.heroAt.z + 0.3); } this.lands(b.who === 'hero' ? 'foe' : 'hero', b.hit, b.who === 'hero' ? 36 : 26, b.who === 'hero' ? [1.4, 1.05, 0.5] : [1.3, 0.24, 0.1]); } if (t > at + HOME + 0.2) this.blow = null; }
    const half = this.reach / 2, sway = o.calm ? 0 : Math.sin(this.age * 1.7) * 0.05, off = this.from === 0 ? -1.15 : this.from === 2 ? 0.85 : -0.1, h: V = [o.x - half * this.side, o.y, o.z + 0.35], f: V = [o.x + half * this.side * (this.from & 1 ? 1 : 0.86), o.y, o.z + off], near = 1 - 1.12 / Math.hypot(f[0] - h[0], f[2] - h[2]), a = b?.who === 'hero' ? go * (o.afloat ? 0.24 : near) : 0, c = b?.who === 'foe' ? go * near : 0; // somebody goes across until they touch
    this.heroAt.set(lerp(h[0], f[0], a) + this.hero.v, h[1] + this.heroUp.v + (b?.who === 'hero' ? hop : 0), lerp(h[2], f[2], a) + (a > 0.5 ? 0.12 : 0)); this.foeAt.set(lerp(f[0], h[0], c) + this.foe.v + sway, f[1] + this.foeUp.v + (b?.who === 'foe' ? hop : 0), lerp(f[2], h[2], c) - (c > 0.5 ? 0.12 : 0)); this.motes.run(dt, o.dot);
    if (this.swings && !held) { this.swing += dt * 4.2 * this.pace; this.su.k.value = this.swing; if (this.swing >= 1) this.swings = false; } else if (held) this.su.k.value = this.swing = 0.34; this.slash.visible = this.swings; const bolt = this.su.kind.value > 0.5, s = bolt ? Math.hypot(this.foeAt.x - this.heroAt.x, 0.5) : 2.7; if (bolt) this.slash.position.set((this.heroAt.x + this.foeAt.x) / 2, o.y + o.high * 0.46, (this.heroAt.z + this.foeAt.z) / 2 + 0.3); else this.slash.position.copy(this.cut); this.slash.scale.set(s * this.side, bolt ? 2 : s, 1);
    return { hero: { wash: this.red * 0.55, tint: [1.3, 0.12, 0.06] as const }, foe: { wash: this.white * 0.72, tint: [1.7, 1.55, 1.25] as const } };
  }
  /** The camera's part: how near, how far down it looks, how far aside, and the tremble of a blow. */
  /** `high`: it stays where it is, for a creature that has no drawing to come near to. */
  view(calm: boolean, high = false): { near: number; tilt: number; shift: [number, number, number]; yaw: number } {
    if (high) return { near: 1, tilt: TILT, shift: [0, 0, 0], yaw: 0 };
    const k = ease(0, 1, this.intro), t = calm ? 0 : this.shake, a = this.age * 61, j: [number, number, number] = [Math.sin(a) * t, Math.sin(a * 1.3) * t * 0.7, 0], drift = calm ? 0 : Math.sin(this.age * 0.35) * 0.12, swing = -(this.from & 1 ? 2.4 : 3.4) * this.side * Math.sin(k * Math.PI); if (!this.full) return { near: lerp(1, 2, k), tilt: lerp(0.96, 0.8, k), shift: [j[0], j[1], 0.9 * k], yaw: 0 }; return { near: lerp(1, 2, k), tilt: lerp(0.96, 0.3, k), shift: [swing + drift + j[0], 1.35 * k + j[1], 0], yaw: 0 };
  }
}
type V = [number, number, number];
const BOWS = (b: Blow) => b.with === -2 || BOW.has(b.with);
