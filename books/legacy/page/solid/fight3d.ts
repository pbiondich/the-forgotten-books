// A fight in the open land, on the very ground where it was met. The first fight with each kind of creature is staged in full: the camera comes down to the grass and sweeps in, with
// the country standing behind the two of them. Every later one is short: the picture only draws near, from above (Paul, 26 and 27 December 2026; docs/decisions.md).
// The rules have settled every blow before it is seen. Here it is only decided how a blow looks: who lunges, who gives way, what flies.
import * as T from 'three';
import type { Staged } from '../show.ts';
import type { Dir } from '../../src/state.ts';
import { clamp, ease, hash, lerp } from './kit.ts';
import { spring, type Spring } from './spring.ts';

const FLAME = 24, BOLT = 25, BOW = new Set([7, 8]);
interface Mote { p: T.Vector3; v: T.Vector3; age: number; life: number; c: T.Color; size: number; heavy: number }
/** Sparks, dust and splinters: square dots that fly, fall and go out. */
export class Motes {
  readonly mesh: T.Points; private all: Mote[] = []; private g = new T.BufferGeometry(); private static MOST = 160;
  constructor() { const n = Motes.MOST; for (const [k, s] of [['position', 3], ['ink', 3], ['size', 1]] as const) this.g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * s), s)); this.mesh = new T.Points(this.g, new T.ShaderMaterial({ uniforms: { dot_: { value: 2 } }, vertexShader: 'attribute vec3 ink; attribute float size; uniform float dot_; varying vec3 vI; void main() { vI = ink; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); gl_PointSize = floor(size) * dot_; }', fragmentShader: 'varying vec3 vI; void main() { gl_FragColor = vec4(vI, 1.); }', depthTest: false, transparent: true })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 12; }
  burst(at: T.Vector3, n: number, c: readonly number[], o: { speed: number; up?: number; life?: number; size?: number; way?: number; heavy?: number }) { for (let i = 0; i < n && this.all.length < Motes.MOST; i++) { const r = () => hash(performance.now() * 7 + i * 13, this.all.length * 31 + i, 5 + i) - 0.5, a = Math.random() * 6.283, s = o.speed * (0.35 + Math.random() * 0.8); void r; this.all.push({ p: at.clone().add(new T.Vector3((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.7, 0)), v: new T.Vector3(Math.cos(a) * s + (o.way ?? 0) * s, Math.sin(a) * s + (o.up ?? 1.5), Math.sin(a * 2) * s * 0.3), age: 0, life: (o.life ?? 0.45) * (0.5 + Math.random()), c: new T.Color(c[0], c[1], c[2]), size: 1 + Math.floor(Math.random() * (o.size ?? 3)), heavy: o.heavy ?? 9 }); } }
  run(dt: number, dot: number) { const [p, c, s] = ['position', 'ink', 'size'].map((k) => this.g.getAttribute(k) as T.BufferAttribute); this.all = this.all.filter((m) => (m.age += dt) < m.life); this.all.forEach((m, i) => { m.v.y -= m.heavy * dt; m.p.addScaledVector(m.v, dt); const k = 1 - (m.age / m.life) ** 2; p.setXYZ(i, m.p.x, m.p.y, m.p.z); c.setXYZ(i, m.c.r * k * 2, m.c.g * k * 2, m.c.b * k * 2); s.setX(i, Math.max(1, m.size * (0.4 + 0.6 * k))); }); this.g.setDrawRange(0, this.all.length); p.needsUpdate = c.needsUpdate = s.needsUpdate = true; (this.mesh.material as T.ShaderMaterial).uniforms.dot_.value = dot; }
}
/** The bright half-moon a weapon leaves in the air, an arrow, or the light of a spell. */
const SLASH_F = `varying vec2 vU; uniform float k, kind; uniform vec3 ink; void main() { vec2 p = (floor(vU * 40.) + .5) / 40. - .5; float a; if (kind < .5) { float r = length(p - vec2(-.16, -.2)), w = atan(p.y + .2, p.x + .16); float band = smoothstep(.1 * sin(clamp((w + .5) / 2.2, 0., 1.) * 3.14159) + .005, .0, abs(r - .48)); float head = mix(1.9, -.7, clamp(k * 1.5, 0., 1.)); a = band * step(head, w) * smoothstep(head + 1.7 * (1. - k * .6), head, w); } else { float x = p.x + .5; float head = k * 1.5; a = step(abs(p.y + sin(x * 9.) * .0), kind > 1.5 ? .1 * smoothstep(.5, 0., head - x) : .014) * step(x, head) * step(head - .42, x); } if (a < .25) discard; gl_FragColor = vec4(ink * (1.2 + a * 2.2), 1.); }`;

export class Fight3D {
  readonly group = new T.Group(); readonly motes = new Motes(); private slash: T.Mesh; private su: Record<string, T.IUniform>; full = false; /** 0 at the first moment, 1 when the camera has come to rest. */ intro = 0; side = 1; private hero: Spring = spring(); private foe: Spring = spring(); private heroUp: Spring = spring(); private foeUp: Spring = spring(); private white = 0; private red = 0; private swing = 0; private swings = false; shake = 0; private age = 0; private reach = 3; private on = false; private grown = 0;
  constructor() { this.su = { k: { value: 0 }, kind: { value: 0 }, ink: { value: new T.Vector3(1, 0.95, 0.8) } }; this.slash = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ uniforms: this.su, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }', fragmentShader: SLASH_F, transparent: true, depthTest: false, side: T.DoubleSide })); this.slash.renderOrder = 11; this.slash.frustumCulled = false; this.slash.visible = false; this.group.add(this.motes.mesh, this.slash); }
  begin(first: boolean, from: Dir | null) { this.full = first; this.side = from === 3 ? -1 : 1; this.intro = 0; this.on = true; this.age = 0; this.grown = 0; for (const s of [this.hero, this.foe, this.heroUp, this.foeUp]) s.put(0); this.white = this.red = this.shake = 0; this.swings = false; }
  end() { this.on = false; this.slash.visible = false; }
  get live() { return this.on; }
  /** Something of the fight is to be seen now. Gives back how long it takes, in milliseconds. */
  play(s: Staged, pace: number): number {
    const fast = 1 / pace, later = (ms: number, f: () => void) => setTimeout(() => { if (this.on) f(); }, ms * fast);
    if (s.what === 'open') return this.full ? 1150 * fast : 160 * fast;
    if (s.what === 'blow') { const bolt = s.spell ? 2 : BOW.has(s.with) ? 1 : 0; if (!bolt) this.hero.kick(this.reach * 0.62 * this.side, 0.16 * fast, 0.2 * fast); else this.hero.kick(-0.25 * this.side, 0.08 * fast, 0.2 * fast); later(bolt ? 60 : 110, () => { this.swings = true; this.swing = 0; this.su.kind.value = bolt; (this.su.ink.value as T.Vector3).set(...(s.spell ? (s.with === BOLT ? [0.5, 0.8, 1.6] : [1.7, 0.6, 0.12]) : [1, 0.93, 0.72]) as [number, number, number]); });
      later(bolt ? 190 : 150, () => { if (s.hit) { this.foe.kick(0.55 * this.side, 0.05 * fast, 0.26 * fast); this.white = 1; this.shake = this.full ? 0.16 : 0.09; this.motes.burst(this.foeAt.clone().add(new T.Vector3(-0.5 * this.side, 0, 0.4)), s.spell ? 40 : 22, s.spell && s.with === FLAME ? [1.6, 0.6, 0.12] : [1.4, 1.05, 0.5], { speed: 4.2, way: this.side * 0.5 }); } else { this.foe.kick(0.9 * this.side, 0.07 * fast, 0.3 * fast); this.foeUp.kick(0.28, 0.08 * fast, 0.2 * fast); } }); return (s.hit ? 430 : 400) * fast; }
    this.foe.kick(-this.reach * 0.6 * this.side, 0.15 * fast, 0.24 * fast); this.foeUp.kick(0.35, 0.1 * fast, 0.12 * fast); later(150, () => { if (s.hit) { this.hero.kick(-0.6 * this.side, 0.05 * fast, 0.28 * fast); this.red = 1; this.shake = this.full ? 0.2 : 0.12; this.motes.burst(this.heroAt.clone().add(new T.Vector3(0.4 * this.side, 0, 0.4)), 16, [1.3, 0.24, 0.1], { speed: 3.4, way: -this.side * 0.5 }); } else { this.hero.kick(-1.0 * this.side, 0.07 * fast, 0.32 * fast); this.heroUp.kick(0.22, 0.08 * fast, 0.2 * fast); } }); return 430 * fast;
  }
  readonly foeAt = new T.Vector3(); readonly heroAt = new T.Vector3();
  /** Where everybody is just now, about the middle of the stage. */
  run(dt: number, o: { x: number; y: number; z: number; high: number; dot: number; calm: boolean; /** Squares from edge to edge of the picture. */ wide: number }) {
    this.age += dt; this.intro = o.calm ? 1 : Math.min(1, this.intro + dt / (this.full ? 1.15 : 0.3)); this.grown = Math.min(1, this.grown + dt * 3); this.white = Math.max(0, this.white - dt * 5.5); this.red = Math.max(0, this.red - dt * 4.5); this.shake = Math.max(0, this.shake - dt * 0.7); for (const s of [this.hero, this.foe, this.heroUp, this.foeUp]) s.run(dt); this.reach = Math.min(this.full ? 5 : 4.4, o.wide * 0.47);
    const half = this.reach / 2, sway = o.calm ? 0 : Math.sin(this.age * 1.7) * 0.05; this.heroAt.set(o.x - half * this.side + this.hero.v, o.y + this.heroUp.v, o.z + 0.35); this.foeAt.set(o.x + half * this.side + this.foe.v + sway, o.y + this.foeUp.v, o.z - 0.1); this.motes.run(dt, o.dot);
    if (this.swings) { this.swing += dt * 5; this.su.k.value = this.swing; if (this.swing >= 1) this.swings = false; } this.slash.visible = this.swings; const bolt = this.su.kind.value > 0.5, s = bolt ? this.reach : 3; this.slash.position.set(bolt ? o.x : this.foeAt.x - 0.45 * this.side, o.y + o.high * 0.5, o.z + 0.5); this.slash.scale.set(s * this.side, bolt ? 2 : s, 1);
    return { hero: { wash: this.red * 0.55, tint: [1.3, 0.12, 0.06] as const }, foe: { wash: this.white * 0.6, tint: [1.7, 1.45, 1.05] as const, rise: lerp(0.4, 1, ease(0, 1, this.grown)) } };
  }
  /** The camera's part: how near, how far down it looks, how far aside, and the tremble of a blow. */
  view(calm: boolean): { near: number; tilt: number; shift: [number, number, number]; yaw: number } {
    const k = ease(0, 1, this.intro), t = calm ? 0 : this.shake, a = this.age * 61, j: [number, number, number] = [Math.sin(a) * t, Math.sin(a * 1.3) * t * 0.7, 0], drift = calm ? 0 : Math.sin(this.age * 0.35) * 0.12; if (!this.full) return { near: lerp(1.6, 2, k), tilt: lerp(0.96, 0.8, k), shift: [j[0], j[1], 0.9], yaw: 0 }; return { near: lerp(1.25, 2, k), tilt: lerp(0.72, 0.3, k), shift: [lerp(-5 * this.side, 0, k) + drift + j[0], 1.35 + j[1], 0], yaw: 0 };
  }
}
void clamp;
