// The small mark a press leaves on the ground: a ring where he will go, or a cross where he cannot get to from here. It goes when he is there, or by itself.
import * as T from 'three';
import { dotted } from './kit.ts';

const N = 17;
function sheet(ring: boolean) { const px = new Uint8Array(N * N * 4), on = (x: number, y: number) => { const a = x - 8, b = y - 8, r = Math.hypot(a, b); return ring ? r > 5.3 && r < 7.4 && !(Math.abs(a) < 1.5 || Math.abs(b) < 1.5) : Math.abs(Math.abs(a) - Math.abs(b)) < 1.1 && r < 6.5; }; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; if (on(x, y)) px.set(ring ? [255, 226, 140, 255] : [240, 120, 90, 255], i); else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) px.set([24, 14, 16, 200], i); } return dotted(new T.DataTexture(px, N, N, T.RGBAFormat)); }
export class Mark3D {
  private mesh: T.Mesh | null = null; private age = 9; private ring = true; private looks: [T.Texture, T.Texture] | null = null;
  show(into: T.Scene, x: number, y: number, z: number, size: number, ring: boolean) { this.looks ??= [sheet(true), sheet(false)]; const m = (this.mesh ??= new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }))), q = m.material as T.MeshBasicMaterial; q.map = this.looks[ring ? 0 : 1]; q.needsUpdate = true; m.position.set(x, y, z); m.scale.setScalar(size); m.renderOrder = 2; into.add(m); m.visible = true; this.age = 0; this.ring = ring; }
  run(dt: number, walking: boolean) { const m = this.mesh; if (!m?.visible) return; this.age += dt; const q = m.material as T.MeshBasicMaterial; if (this.ring && walking && this.age < 8) this.age = Math.min(this.age, 0.3); q.opacity = Math.max(0, 1 - Math.max(0, this.age - 0.35) * 3); m.visible = q.opacity > 0; }
}
