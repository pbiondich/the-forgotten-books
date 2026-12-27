// Which squares of a town have a roof over them. The last pass over the picture (weather3d.ts) asks this for every dot, so that
// no puddle, snow, mist or falling drop is drawn on a floor indoors, even while its roof is lifted away for you to see in.
import * as T from 'three';

/** Under a roof that is down it is dry up to the eaves. Once the roof has lifted, the air above the walls is dry as well. */
const EAVES = 0.86, SKY = 2, level = (y: number) => Math.round((y / 2) * 255);
export interface Roof { /** Where its squares are kept, from `roof`. */ dry: number[]; /** How far it has lifted, 0 to 1. */ now: number }

/** One dot a square, with open ground all round. Red says how much roof there is, green up to what height it keeps things dry, blue where a pavement lies open to the sky. */
export class Shelter {
  readonly map: T.DataTexture; readonly plot: T.Vector2; private a: Uint8Array<ArrayBuffer>; private last = ''; private halls = new Set<number>();
  constructor(private w = -1, private h = -1) {
    this.plot = new T.Vector2(w + 2, h + 2); this.a = new Uint8Array((w + 2) * (h + 2) * 4); for (let i = 1; i < this.a.length; i += 4) this.a[i] = level(EAVES);
    this.map = new T.DataTexture(this.a, w + 2, h + 2, T.RGBAFormat); this.map.magFilter = this.map.minFilter = T.LinearFilter; this.map.needsUpdate = true;
  }
  private at(x: number, z: number) { return x < -1 || z < -1 || x > this.w || z > this.h ? -1 : ((z + 1) * (this.w + 2) + x + 1) * 4; }
  /** Something overhead that stays where it is, such as an awning: how much of the square it covers, and how high it hangs. */
  cover(x: number, z: number, part = 1, high = EAVES): number { const i = this.at(x, z); if (i >= 0) { this.a[i] = Math.max(this.a[i], part * 255); this.a[i + 1] = Math.max(this.a[i + 1], level(high)); } return i; }
  /** A roof that can lift. The answer goes to `lift`. */
  roof(squares: readonly (readonly [x: number, z: number, part?: number])[]): number[] { return squares.map(([x, z, part]) => this.cover(x, z, part)).filter((i) => i >= 0 && !this.halls.has(i)); }
  /** A square of a great hall, which has no roof you can see but is as dry as any other room. */
  hall(x: number, z: number) { this.halls.add(this.cover(x, z, 1, SKY)); }
  inHall(x: number, z: number) { return this.halls.has(this.at(x, z)); }
  /** A square of pavement in the open: rain falls on it, but it drains. */
  pave(x: number, z: number) { const i = this.at(x, z); if (i >= 0) this.a[i + 2] = 255; }
  /** Follow the roofs as they lift and come down. */
  lift(roofs: readonly Roof[]) {
    const now = roofs.map((r) => r.now.toFixed(2)).join(); if (now === this.last) return; this.last = now; this.map.needsUpdate = true;
    for (const r of roofs) for (const i of r.dry) this.a[i + 1] = 0; for (const r of roofs) for (const i of r.dry) this.a[i + 1] = Math.max(this.a[i + 1], level(EAVES + (SKY - EAVES) * r.now)); // two houses can share a wall
  }
}
/** Out on the land: no roof anywhere. */
export const OPEN = new Shelter();

/** For a shader: `x` is how far a spot is under a roof, `y` up to what height that keeps it dry (halved), `z` open pavement. */
export const SHELTER = `uniform sampler2D roofs; uniform vec2 plot;
vec3 roofAt(vec3 at) { vec3 r = texture2D(roofs, (at.xz + 1.) / plot).rgb; r.x *= 1. - smoothstep(-.03, .03, at.y - r.y * 2.); return r; }`;
