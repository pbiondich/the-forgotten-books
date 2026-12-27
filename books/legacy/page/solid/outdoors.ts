// What the open land and the towns share: one sun that always stands in the north-west, the cool light from the south that keeps every front plain to read, long
// blue shadows, and a camera that looks north and down (docs/distinctives.md, "The sun stands in the north-west").
import * as T from 'three';
import { Cast } from './figures.ts';
import { clamp } from './kit.ts';
import type { Grade } from './lens.ts';

export const TILT = 0.96, FOV = 26; /** Squares a second at the fastest game speed, out of doors and in a town. */
export const PACE = { land: 11, town: 10 };
export const DAY: Grade = { shade: 0.62, reach: 0.9, spill: 0.2, floor: 0.75, edge: 0.42, haze: [0.42, 0.52, 0.62], thick: [0, 0] };
/** How large things are on this screen: dots of the screen to a dot of a drawing, and to a square of the world. */
export function scale(w: number, h: number): { k: number; ppu: number } { const s = Math.sin(TILT), k = Math.max(1, Math.round(Math.min(h / 590, w / 560))); return { k, ppu: clamp(Math.min(h / (s * 19), w / 14.5), 31 * k, 41 * k) }; }

export class Outdoors {
  readonly scene = new T.Scene(); readonly eye = new T.PerspectiveCamera(FOV, 1, 8, 130); readonly cast = new Cast(); readonly sun = new T.DirectionalLight(0xfff0d2, 3.3); readonly fill = /** From the south and level with the ground: it falls on walls, and hardly on anything that lies flat. */ new T.DirectionalLight(0xc2d0f0, 2.9); readonly sky = new T.HemisphereLight(0x5a80ff, 0x34344c, 0.55);
  /** Where the camera looks: a little north of the hero. */ readonly focus = new T.Vector3(); k = 1; ppu = 40; /** How far down the camera looks, and how far off it is. */ tilt = TILT; away = 30; /** Where the hero stands, for all that gives way to him. */ readonly hero = { value: new T.Vector4(0, 0, 0, 0) }; readonly time = { value: 0 }; /** How near it is: 1 for walking, 2 in a fight. */ near = 1; private toSun = new T.Vector3(-0.62, 1, -0.58).normalize(); private first = true;
  constructor(background = 0x16324a) {
    const s = this.sun; s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -0.0008; s.shadow.normalBias = 0.05; s.shadow.radius = 1; Object.assign(s.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, near: 1, far: 110 }); this.fill.position.set(0.5, 0.02, 1); this.scene.add(s, s.target, this.fill, this.sky, this.cast.group); this.scene.background = new T.Color(background);
  }
  /** How much light the day has, and its colour. */
  weather(k: number, c: readonly [number, number, number]) { this.sun.intensity = 3.3 * k; this.fill.intensity = 2.9 * k; this.sky.intensity = 0.55 * k; this.sun.color.setRGB(1 * c[0], 0.871 * c[1], 0.644 * c[2]); this.cast.hour.value.set(c[0] * (0.35 + 0.65 * k), c[1] * (0.35 + 0.65 * k), c[2] * (0.35 + 0.65 * k)); }
  /** How many dots the shadows' own picture is wide. */
  private dots = 2048; shadows(n: number) { if (this.dots === n) return; this.dots = n; const s = this.sun.shadow; s.mapSize.set(n, n); s.map?.dispose(); s.map = null; }
  /** Bring the camera to where the hero is. `close` draws it nearer, for a fight. */
  follow(x: number, y: number, z: number, w: number, h: number, dt: number, o: { calm?: boolean; close?: number; tilt?: number; shift?: readonly [number, number, number]; jump?: boolean } = {}) {
    const { k, ppu } = scale(w, h); this.k = k; this.ppu = ppu; const want = new T.Vector3(x, y, z - 1.1), f = this.focus; if (o.shift) want.add(new T.Vector3(...o.shift)); if (this.first || o.jump || f.distanceTo(want) > 9) { f.copy(want); this.first = false; } else f.lerp(want, o.calm ? 1 : 1 - Math.exp(-dt * 10));
    const back = o.calm || o.jump ? 1 : 1 - Math.exp(-dt * 9), ease = (from: number, to: number, end: number) => (Math.abs(to - from) < end ? to : from + (to - from) * back); this.near = o.close ?? ease(this.near, 1, 0.015); const p = ppu * this.near, far = h / (2 * p * Math.tan((FOV * Math.PI) / 360)), tilt = o.tilt ?? ease(this.tilt, TILT, 0.01), s = Math.sin(tilt), c = Math.cos(tilt), X = Math.round(f.x * p) / p, Z = Math.round(f.z * p * s) / (p * s), e = this.eye; this.tilt = tilt; e.aspect = w / h; e.position.set(X, f.y + s * far, Z + c * far); e.rotation.set(-tilt, 0, 0); e.near = Math.max(1, far - (tilt < 0.6 ? far - 3 : 26)); e.far = far + (tilt < 0.6 ? 110 : 60); this.away = far; e.updateProjectionMatrix(); e.updateMatrixWorld();
    // the shadows' own picture moves by whole dots, or their edges would crawl as one walks
    const L = this.toSun, side = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), L).normalize(), up = new T.Vector3().crossVectors(L, side), t = 50 / this.dots, a = Math.round(f.dot(side) / t) * t, b = Math.round(f.dot(up) / t) * t, at = side.multiplyScalar(a).add(up.multiplyScalar(b)).addScaledVector(L, f.dot(L)); this.sun.target.position.copy(at); this.sun.position.copy(at).addScaledVector(L, 55); this.sun.target.updateMatrixWorld(); this.hero.value.set(x, y, z, 1);
  }
  /** Squares of the world to a dot of the screen, where the hero stands. */
  get unit() { return 1 / (this.ppu * this.near); }
  private ray = new T.Raycaster(); private flat = new T.Plane(new T.Vector3(0, 1, 0), 0);
  /** The spot of level ground under a place in the picture, given as -1 to 1 each way. */
  ground(nx: number, ny: number, y = 0): { x: number; z: number } | null { this.ray.setFromCamera(new T.Vector2(nx, ny), this.eye); this.flat.constant = -y; if (this.ray.ray.direction.y > -0.02) return null; const p = this.ray.ray.intersectPlane(this.flat, new T.Vector3()); return p && { x: p.x, z: p.z }; }
}
