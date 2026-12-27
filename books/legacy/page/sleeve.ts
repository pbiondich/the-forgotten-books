// The Book of the Ancients as a thing you can pick up: a flat, square sleeve of 1987, like a record's, with a disk and a booklet in it.
// INVENTED, in the family of Landor's box (books/landor/src/box.ts), which is where the way it hangs, leans, turns and lets go comes from.
// The painting is Paul's. The faces and their wear are printed by tools/sleeve/make.py into web/art/sleeve-*.webp; docs/sleeve.md tells the rest.
// Lengths are inches. Looking at the front, the spine is on the left (-x) and the open side, the mouth, on the right (+x).
// Without WebGL the flat picture stays where it is, and turning it over shows the flat back.
import * as T from 'three';

const S = 8.75, H = S / 2, CARD = 0.018, FOV = 28, TAN = Math.tan((FOV * Math.PI) / 360);
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (q: number) => q * q * (3 - 2 * q), span = (t: number, a: number, b: number) => ease(clamp((t - a) / (b - a))), mix = (a: number, b: number, q: number) => a + (b - a) * q;

/** How the sleeve gets on with the page round it. */
export interface Stage {
  /** Less motion, please. */ calm: boolean;
  /** Told when the disk has been picked up: a page that starts a game with it takes it from here. Without this it only comes closer to be looked at. */ taken?(): void;
  /** Told whenever the buttons should say something else. */ changed?(): void;
}

// ---- the shape of the card -----------------------------------------------------------------------------------
/** The fold across the top right corner of the front, as printed (tools/sleeve/make.py, the first crease), from the top left of the sleeve. */
const EAR = { x: 7.55 - H, y: H, nx: 1.55 / 1.96, ny: 1.2 / 1.96 };
/** Where the card stands at a spot, front and back. Two sheets glued along top and bottom and folded at the spine, with a disk between them, a little bent by the years. */
function stand(x: number, y: number): { front: number; back: number } {
  const a = H + x, b = H - x, c = H - Math.abs(y), s = ease(clamp(c / 1.3)), rim = (d: number) => { const q = clamp(1 - d / 0.03); return 0.02 * (1 - Math.sqrt(1 - q * q)); };
  const half = 0.026 + s * (0.040 + 0.024 * ease(clamp(a / 1.6)) * ease(clamp(b / 1.4))) - Math.max(rim(a), rim(c)), gape = 0.045 * Math.exp(-b / 0.7) * ease(clamp(c / 2.6));
  const past = Math.max(0, (x - EAR.x) * EAR.nx + (y - EAR.y) * EAR.ny), bend = 0.075 * (x / H) ** 2 - 0.05 * (x * y) / (H * H) - 0.17 * past;
  return { front: bend + half + gape, back: bend - half - gape * 0.35 };
}
/** Where the lines of the net run: close together at the rims, where the card turns. */
const LINES = (() => { const near = [0, 0.012, 0.03, 0.055, 0.085, 0.12, 0.17, 0.24], n = 52, l: number[] = near.map((v) => v - H); for (let i = 1; i < n; i++) l.push(-H + 0.24 + ((S - 0.48) * i) / n); for (const v of near.slice().reverse()) l.push(H - v); return l; })();
/** Corners are never quite sharp again. */
const ROUND = [0.075, 0.11, 0.06, 0.13]; // top left, top right, bottom left, bottom right
function soften(x: number, y: number): [number, number] {
  const r = ROUND[(y > 0 ? 0 : 2) + (x > 0 ? 1 : 0)], u = Math.abs(x) - (H - r), v = Math.abs(y) - (H - r); if (u <= 0 || v <= 0) return [x, y]; const k = Math.max(u, v) / Math.hypot(u, v); return [Math.sign(x) * (H - r + u * k), Math.sign(y) * (H - r + v * k)];
}
/** One sheet: the front or the back, its printed side or (`inner`) the grey one. */
function sheet(front: boolean, inner = false): T.BufferGeometry {
  const n = LINES.length, pos: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [], f = front ? 1 : -1;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const [x, y] = soften(LINES[i], LINES[j]), s = stand(LINES[i], LINES[j]), z = (front ? s.front : s.back) - (inner ? f * CARD : 0), k = 0.05 + 0.85 * Math.exp(-(H - x) / 0.35); pos.push(x, y, z); uv.push(front ? x / S + 0.5 : 0.5 - x / S, y / S + 0.5); col.push(k, k, k); }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; if (front !== inner) idx.push(a, b, d, a, d, c); else idx.push(a, d, b, a, c, d); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); if (inner) g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** A strip from one line of points to another, bulging between them. `v` says which row of the picture it wears. */
function strip(from: T.Vector3[], to: T.Vector3[], out: T.Vector3, bulge: number, v: [number, number], u: (i: number) => number, turn: boolean, steps = 6): T.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], n = from.length, p = new T.Vector3(); for (let k = 0; k <= steps; k++) for (let i = 0; i < n; i++) { const q = k / steps, a = q * Math.PI; p.lerpVectors(from[i], to[i], (1 - Math.cos(a)) / 2).addScaledVector(out, Math.sin(a) * Math.min(bulge, from[i].distanceTo(to[i]) / 2)); pos.push(p.x, p.y, p.z); uv.push(u(i), mix(v[0], v[1], q)); }
  for (let k = 0; k < steps; k++) for (let i = 0; i < n - 1; i++) { const a = k * n + i, b = a + 1, c = a + n, d = c + 1; if (turn) idx.push(a, d, b, a, c, d); else idx.push(a, b, d, a, d, c); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** The three folded rims, and the two raw edges at the mouth. */
function rims(): { fold: T.BufferGeometry[]; raw: T.BufferGeometry[] } {
  const at = (x: number, y: number, front: boolean, in_ = 0) => { const [X, Y] = soften(x, y), s = stand(x, y); return new T.Vector3(X, Y, front ? s.front - in_ : s.back + in_); }, L = LINES, down = L.slice().reverse(), o = (x: number, y: number) => new T.Vector3(x, y, 0);
  return { fold: [
    strip(down.map((y) => at(-H, y, true)), down.map((y) => at(-H, y, false)), o(-1, 0), 0.03, [1, 0.5], (i) => 0.5 - down[i] / S, true),
    strip(L.map((x) => at(x, H, true)), L.map((x) => at(x, H, false)), o(0, 1), 0.02, [0.49, 0.26], (i) => L[i] / S + 0.5, false),
    strip(L.map((x) => at(x, -H, true)), L.map((x) => at(x, -H, false)), o(0, -1), 0.02, [0.24, 0.01], (i) => L[i] / S + 0.5, true),
  ], raw: [true, false].map((f) => strip(L.map((y) => at(H, y, f)), L.map((y) => at(H, y, f, CARD)), o(1, 0), 0.003, [0, 1], (i) => L[i], !f === false ? false : true, 2)) };
}
/** The corner of the price sticker that has let go. The numbers are the sticker's own, from tools/sleeve/faces.html: its place, its turn, and where the corner is cut. */
function curl(): T.BufferGeometry {
  const spot = (u: number, v: number) => { const x = (u - 86) * (158 / 172), y = (v - 67) * (158 / 172), a = (8 * Math.PI) / 180; return new T.Vector2((846 + 79 + x * Math.cos(a) - y * Math.sin(a)) / 1024 * S - H, H - ((630 + 61.5 + x * Math.sin(a) + y * Math.cos(a)) / 1024) * S); };
  const A = spot(0, 94), B = spot(44, 134), C = spot(1.5, 132.5), along = B.clone().sub(A).normalize(), out = new T.Vector2(along.y, -along.x); if (out.dot(C.clone().sub(A)) < 0) out.negate(); const far = C.clone().sub(A).dot(out), r = 0.062, most = 2.25, pos: number[] = [], idx: number[] = [], M = 18, N = 10;
  for (let j = 0; j <= M; j++) { const q = j / M, P = A.clone().lerp(C, q), Q = B.clone().lerp(C, q), s = q * far, th = Math.min(most, s / r), left = s - th * r, go = r * Math.sin(th) + left * Math.cos(th) - s, up = r * (1 - Math.cos(th)) + left * Math.sin(th); for (let i = 0; i <= N; i++) { const p = P.clone().lerp(Q, i / N), w = p.clone().addScaledVector(out, go); pos.push(w.x, w.y, stand(A.x, A.y).front + 0.004 + up); } }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, c, b, b, c, d); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// ---- the pieces, and where they lie ---------------------------------------------------------------------------
interface Pose { p: T.Vector3; q: T.Quaternion }
const pose = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): Pose => ({ p: new T.Vector3(x, y, z), q: new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)) });
/** In the sleeve: where the two lie, as their outlines on the front say. */
const IN = { disk: pose(4.62 - H, H - 4.3, 0.028, 0, 0, -0.028), booklet: pose(4.6 - H, H - 4.42, -0.03, 0, 0, 0.009) };
/** Out of it: laid out side by side on a wide page, one above the other on a tall one. `w` and `h` are how much room that takes. */
const OUT = {
  wide: { w: 15.4, h: 10, sleeve: pose(-3.0, 0.1, -0.5, 0, 0.2, 0.012), booklet: pose(3.55, 0.75, 0.2, -0.03, -0.1, -0.055), disk: pose(4.75, -1.75, 1.0, -0.06, -0.12, 0.075) },
  tall: { w: 9.9, h: 15.6, sleeve: pose(-0.1, 3.35, -0.5, 0, 0.12, 0.014), booklet: pose(-1.75, -3.15, 0.5, 0.03, 0.06, 0.05), disk: pose(1.85, -4.45, 1.4, 0, -0.06, -0.09) },
};
type Piece = 'disk' | 'booklet';

export class Sleeve {
  /** On the title. */ up = false;
  /** Where the drawing goes: the whole window, behind the buttons and deaf to the pointer. */ readonly air = document.createElement('div');
  readonly shelf: HTMLElement; private flat: HTMLImageElement; private faces: [string, string];
  private gl: T.WebGLRenderer | null = null; private scene = new T.Scene(); private eye = new T.PerspectiveCamera(FOV, 1, 1, 400); private hand = new T.Group(); private card = new T.Group(); private piece = {} as Record<Piece, T.Group>; private lamp = new T.Group(); private shade!: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  private run = 0; private last = 0; private t0 = 0; private broken = false; private gone: (() => void)[] = [];
  private lean = { x: 0, y: 0 }; private tilt = { x: 0, y: 0 }; private twist = 0; private turned = 0; private spin = 0; private drag: { x: number; y: number; from: number; pan: { x: number; y: number }; far: boolean; at: number } | null = null;
  private view = { x: 0, y: 0, p: 0 }; /* the middle of the picture on the page, and how many dots an inch takes */ private near = 0; private pan = { x: 0, y: 0 }; private slid = 0; private out = false; private held: Piece | null = null; private lift: Record<Piece, number> = { disk: 0, booklet: 0 };
  private s: Stage;
  constructor(stage: Stage, flat: HTMLImageElement, back = 'art/sleeve-back.webp') {
    this.s = stage; this.flat = flat; this.shelf = flat.parentElement!; this.air.className = 'sleeve-air'; this.faces = [flat.getAttribute('src')!, back]; const el = this.shelf;
    el.addEventListener('pointerdown', (e) => { if (e.button || (e.target as HTMLElement).closest('button')) return; try { el.setPointerCapture(e.pointerId); } catch { /* it has gone already */ } this.drag = { x: e.clientX, y: e.clientY, from: this.twist, pan: { ...this.pan }, far: false, at: e.clientX }; this.spin = 0; });
    el.addEventListener('pointermove', (e) => { const d = this.drag; if (!d) return; if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) d.far = true; if (this.close) this.pan = { x: d.pan.x + e.clientX - d.x, y: d.pan.y + e.clientY - d.y }; else if (this.gl) { this.twist = d.from + (e.clientX - d.x) * 0.011; this.spin = mix(this.spin, (e.clientX - d.at) * 0.011, 0.5); d.at = e.clientX; } });
    const drop = (tap: boolean) => (e: PointerEvent) => { const d = this.drag; if (!d) return; this.drag = null; if (!d.far) { if (tap) this.tap(e); } else if (!this.close) { this.turned = Math.round((this.twist + this.spin * 6) / Math.PI); this.s.changed?.(); } };
    el.addEventListener('pointerup', drop(true)); el.addEventListener('pointercancel', drop(false)); // a pinch or a scroll is no tap
    el.addEventListener('wheel', (e) => { if (!this.gl || this.out || e.ctrlKey) return; if (e.deltaY < 0 && !this.close) this.closer(true); else if (e.deltaY > 0 && this.close) this.closer(false); else return; e.preventDefault(); }, { passive: false });
  }
  /** Whether it is held close to the eye, and whether its back is to us, and whether the disk is out. */
  close = false; get back() { return Math.abs(this.turned % 2) === 1; } get open() { return this.out; } get solid() { return !!this.gl; }
  flip() { this.held = null; this.turned = Math.round(this.twist / Math.PI) + 1; if (!this.gl) this.flat.src = this.faces[this.back ? 1 : 0]; this.s.changed?.(); }
  /** Slide the disk and the booklet out, or put them back. */
  pull(out = !this.out) { if (!this.gl) return; this.out = out; this.held = null; if (out) this.closer(false); if (this.back) this.turned += this.twist > this.turned * Math.PI ? 1 : -1; this.s.changed?.(); }
  /** Hold it close enough to read the small type; a drag then moves it about. */
  closer(on = !this.close) { if (!this.gl || (on && this.out)) return; this.close = on; this.pan = { x: 0, y: 0 }; this.shelf.dataset.close = String(on); this.s.changed?.(); }
  private tap(e: PointerEvent) {
    if (!this.gl) { this.flip(); return; } if (this.close) { this.closer(false); return; } const hit = this.under(e); if (this.out && this.held) { this.held = null; return; } if (this.out && hit && hit !== 'sleeve') { if (hit === 'disk' && this.s.taken) this.s.taken(); else this.held = hit; return; } if (hit === 'sleeve') this.flip();
  }
  private under(e: PointerEvent): Piece | 'sleeve' | null { const ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), this.eye); const h = ray.intersectObjects([this.card, this.piece.disk, this.piece.booklet], true)[0]; if (!h) return null; for (let o: T.Object3D | null = h.object; o; o = o.parent) { if (o === this.piece.disk) return 'disk'; if (o === this.piece.booklet) return 'booklet'; if (o === this.card) return 'sleeve'; } return null; }

  // ---- making it -------------------------------------------------------------------------------------------
  /** Put it on the title. Called whenever the title is drawn. */
  show() {
    if (this.up) return; this.up = true; this.twist = this.turned = this.near = this.slid = 0; this.close = this.out = false; this.t0 = 0; this.view.p = 0; if (this.broken) return;
    try { this.make(); } catch (e) { console.warn('The sleeve stays flat:', e); this.broken = true; this.gl = null; } this.last = performance.now(); if (this.gl && !this.run) this.run = requestAnimationFrame(this.loop); this.s.changed?.();
  }
  private make() {
    const gl = (this.gl = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })); gl.setClearColor(0x000000, 0); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.domElement.className = 'sleeve-3d'; gl.domElement.style.opacity = '0'; this.air.append(gl.domElement);
    const fit = () => { const w = innerWidth, h = innerHeight; gl.setPixelRatio(Math.min(devicePixelRatio || 1, Math.min(w, h) < 600 ? 3 : 2, 2600 / Math.max(w, h))); gl.setSize(w, h, false); this.eye.aspect = w / h; this.eye.updateProjectionMatrix(); this.view.p = 0; }; fit(); const lean = (e: PointerEvent) => { if (e.pointerType === 'mouse') this.lean = { x: (e.clientX / innerWidth - 0.5) * 2, y: (e.clientY / innerHeight - 0.5) * 2 }; }, lost = (e: Event) => { e.preventDefault(); this.broken = true; this.away(); this.up = true; this.s.changed?.(); };
    addEventListener('resize', fit); addEventListener('pointermove', lean); gl.domElement.addEventListener('webglcontextlost', lost); this.gone = [() => removeEventListener('resize', fit), () => removeEventListener('pointermove', lean), () => gl.domElement.removeEventListener('webglcontextlost', lost)];
    const s = (this.scene = new T.Scene()), hand = (this.hand = new T.Group()), card = (this.card = new T.Group()); s.add(hand); hand.add(card);
    // the light: a lamp over the left shoulder, and what the varnish sees of the room, a tall window with bars and a long lamp, on the dark
    const key = new T.DirectionalLight(0xfff0d8, 1.25); key.position.set(-9, 13, 20); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 5, far: 50 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012; key.shadow.radius = 5; this.lamp = new T.Group(); this.lamp.add(key, key.target); s.add(this.lamp, new T.AmbientLight(0xfff8f0, 2.3));
    const glow = new T.Scene(), pane = (x: number, y: number, z: number, w: number, h: number, v: number, warm = 1) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(v, v * mix(1, 0.93, warm), v * mix(1.04, 0.8, warm)), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); glow.add(m); return m; };
    for (const i of [-0.5, 0.5]) for (const j of [-1, 0, 1]) pane(-7.2 + i * 1.75, 4.2 + j * 2.3, 6.2 + i * 1.2, 1.75, 2.05, 9, 0.35); pane(8.5, 2, 4.5, 0.9, 9, 5); pane(0, 10, 3, 10, 1.4, 3); pane(0, -9, 5, 14, 5, 0.35); pane(0, 0, 14, 30, 22, 0.10); const pm = new T.PMREMGenerator(gl), env = pm.fromScene(glow, 0.012).texture; pm.dispose(); glow.traverse((o) => { const m = o as T.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as T.Material).dispose(); } });
    // ---- the pictures
    const jobs: Promise<unknown>[] = [], most = gl.capabilities.getMaxAnisotropy(), load = new T.TextureLoader(), pic = (n: string) => { let ok = () => {}; jobs.push(new Promise<void>((y) => { ok = y; })); const t = load.load(`art/sleeve-${n}.webp`, () => ok(), undefined, () => ok()); t.colorSpace = T.SRGBColorSpace; t.anisotropy = Math.min(8, most); return t; };
    const print = (n: 'front' | 'back') => { const m = new T.MeshPhysicalMaterial({ map: pic(n), roughness: 0.72, specularIntensity: 0.35, envMap: env, envMapIntensity: 1 }); jobs.push(form(n).then((f) => { if (!f) return; const a = Math.min(8, most); f.lean.anisotropy = f.coat.anisotropy = a; m.normalMap = m.clearcoatNormalMap = f.lean; m.normalScale.setScalar(LEAN); m.clearcoatNormalScale.setScalar(LEAN); m.clearcoat = 0.9; m.clearcoatMap = f.coat; m.clearcoatRoughness = 0.62; m.clearcoatRoughnessMap = f.coat; m.needsUpdate = true; })); return m; };
    const pulp = new T.CanvasTexture(board()); pulp.colorSpace = T.SRGBColorSpace; pulp.wrapS = pulp.wrapT = T.RepeatWrapping; const grey = new T.MeshStandardMaterial({ map: pulp, roughness: 0.95, vertexColors: true }), bare = new T.MeshStandardMaterial({ color: 0xcfc3aa, roughness: 0.95 }), rim = new T.MeshPhysicalMaterial({ map: pic('edges'), roughness: 0.7, specularIntensity: 0.4, envMap: env, envMapIntensity: 0.7 });
    const put = (g: T.BufferGeometry, m: T.Material, to: T.Object3D = card) => { const q = new T.Mesh(g, m); q.castShadow = q.receiveShadow = true; to.add(q); return q; }; put(sheet(true), print('front')); put(sheet(false), print('back')); put(sheet(true, true), grey); put(sheet(false, true), grey); const r = rims(); for (const g of r.fold) put(g, rim); for (const g of r.raw) put(g, bare);
    const roll = curl(); put(roll, new T.MeshStandardMaterial({ color: 0xe6d83f, roughness: 0.6, side: T.FrontSide })); put(roll, new T.MeshStandardMaterial({ color: 0xefe6cf, roughness: 0.8, side: T.BackSide, envMap: env, envMapIntensity: 0.4 }));
    // ---- the disk: five thin black layers with the printed one on top, so that it has a rim and a hole right through
    const disk = (this.piece.disk = new T.Group()), face = pic('disk'), flat = new T.PlaneGeometry(5.25, 5.25); for (let i = 0; i < 6; i++) { const m = new T.Mesh(flat, i === 5 ? new T.MeshPhysicalMaterial({ map: face, roughness: 0.5, alphaTest: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.32, envMap: env, envMapIntensity: 1 }) : new T.MeshStandardMaterial({ map: face, color: i ? 0x0a090c : 0x1b1a20, alphaTest: 0.5, side: T.DoubleSide, roughness: 0.6 })); m.position.z = -0.03 + i * 0.012; m.castShadow = i === 5; m.receiveShadow = true; disk.add(m); } hand.add(disk);
    // ---- the booklet: a few sheets, folded and never quite flat again
    const book = (this.piece.booklet = new T.Group()), page = (z: number, up_: boolean) => { const g = new T.PlaneGeometry(5.5, 8.5, 20, 24), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), f = x / 5.5 + 0.5; p.setZ(i, z * (0.35 + 0.65 * Math.sqrt(clamp(f * 6))) + (up_ ? 1 : 0.8) * 0.012 * Math.sin(y * 0.9 + 1) * f); } g.computeVertexNormals(); return g; }; put(page(0.022, true), new T.MeshStandardMaterial({ map: pic('booklet'), roughness: 0.92, envMap: env, envMapIntensity: 0.25 }), book); for (const z of [0.012, 0.002, -0.008]) put(page(z, false), new T.MeshStandardMaterial({ color: 0xd9cfb6, roughness: 0.95, side: T.DoubleSide }), book); hand.add(book);
    // ---- the shadow it throws on whatever is behind it
    this.shade = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { size: { value: new T.Vector2(H, H) }, soft: { value: 1.3 }, k: { value: 0.6 } }, vertexShader: 'varying vec2 p; uniform vec2 size; uniform float soft; void main() { p = position.xy * 2. * (size + soft * 2.); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0., 1.); }', fragmentShader: 'varying vec2 p; uniform vec2 size; uniform float soft, k; void main() { vec2 d = abs(p) - size + soft * .6; float f = length(max(d, 0.)) + min(max(d.x, d.y), 0.); gl_FragColor = vec4(.02, .008, .004, k * smoothstep(soft * 1.6, -soft, f)); }' })); this.shade.renderOrder = -1; this.shade.frustumCulled = false; s.add(this.shade);
    void Promise.all(jobs).then(async () => { if (this.gl !== gl) return; try { await gl.compileAsync(s, this.eye); } catch { /* then it compiles as it draws */ } if (this.gl === gl) this.t0 = performance.now(); });
  }

  // ---- moving it -------------------------------------------------------------------------------------------
  private loop = (now: number) => { this.run = 0; if (!this.gl) return; this.run = requestAnimationFrame(this.loop); const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now; if (this.t0) this.draw(now, dt); };
  /** Where it should be on the page: its middle, and how many dots an inch takes. */
  private seat() {
    const r = this.flat.getBoundingClientRect(), q = this.shelf.getBoundingClientRect(), css = getComputedStyle(this.shelf), high = q.height - parseFloat(css.paddingBottom) - parseFloat(css.paddingTop), x = r.left + r.width / 2, y = r.top + r.height / 2, back = (1 - Math.cos(this.twist)) / 2;
    const shut = (r.width / S) * mix(1, clamp(Math.min((0.98 * q.width) / r.width, (0.99 * high) / r.height), 1, 1.3), back), o = this.lay, wide = Math.min(q.width / o.w, high / o.h), by = Math.min(q.width / 15.5, high / 9.6), s = this.slid, p = s < 0.5 ? mix(shut, Math.min(shut, by), span(s, 0, 0.32)) : mix(Math.min(shut, by), wide, span(s, 0.5, 1)); // it gives itself room while things are sliding out
    const near = Math.max(2.1 * shut, Math.min(innerWidth, innerHeight * 1.2) / S, innerWidth < 600 ? 95 : 0); return { x, y, p: Math.exp(mix(Math.log(p), Math.log(near), this.near)) };
  }
  private get lay() { return this.shelf.clientWidth > this.shelf.clientHeight * 0.95 ? OUT.wide : OUT.tall; }
  private draw(now: number, dt: number) {
    const gl = this.gl!, el = gl.domElement, calm = this.s.calm, t = (now - this.t0) / 1000, on = calm ? 1 : span(t, 0.05, 1.6), to = (v: number, target: number, speed: number) => (calm ? target : v + (target - v) * (1 - Math.exp(-dt * speed))); if (el.style.opacity !== '1') { el.style.opacity = '1'; this.flat.style.opacity = '0'; }
    if (!this.drag || this.close) this.twist = to(this.twist, this.turned * Math.PI, 5); this.near = to(this.near, this.close ? 1 : 0, 6); this.slid = calm ? (this.out ? 1 : 0) : clamp(this.slid + (this.out ? dt : -dt) / 2.3); for (const k of ['disk', 'booklet'] as const) this.lift[k] = to(this.lift[k], this.held === k ? 1 : 0, 6);
    const v = this.view, w = this.seat(), quick = !v.p; v.p = quick ? w.p : this.slid > 0 && this.slid < 1 ? w.p : to(v.p, w.p, 11); v.x = quick ? w.x : to(v.x, w.x, 11); v.y = quick ? w.y : to(v.y, w.y, 11); if (this.near < 0.002) this.pan = { x: 0, y: 0 }; const edge = (S * v.p) / 2; this.pan.x = clamp(this.pan.x, -edge, edge); this.pan.y = clamp(this.pan.y, -edge, edge);
    const far = innerHeight / (2 * TAN * v.p), px = v.x + this.pan.x * this.near - innerWidth / 2, py = v.y + this.pan.y * this.near - innerHeight / 2; this.eye.position.set(0, 0, far); this.hand.position.set(px / v.p, -py / v.p, 0); this.lamp.position.copy(this.hand.position); // the eye comes and goes; the sleeve and its light stay where they are
    // ---- how it hangs: turned a little, drifting, leaning after the pointer; squared up when its back is read or it is held close
    const back = (1 - Math.cos(this.twist)) / 2, still = (1 - 0.85 * back) * (1 - 0.92 * this.near) * on, drift = calm ? 0 : 1, s = this.slid, lay = this.lay, k = 1 - Math.exp(-dt * 7), give = calm ? 0 : 1 - 0.75 * this.near; this.tilt.y += (this.lean.x * 0.24 * give - this.tilt.y) * k; this.tilt.x += (this.lean.y * 0.13 * give - this.tilt.x) * k;
    const mouth = span(s, 0, 0.3) * (1 - span(s, 0.55, 1)), rest = 1 - span(s, 0.1, 0.8), home = 0.34 * still * (1 - span(s, 0, 0.3)), spun = new T.Quaternion().setFromEuler(new T.Euler((0.045 + drift * Math.sin(t * 0.63) * 0.02) * still + this.tilt.x, home - 0.42 * mouth + drift * Math.sin(t * 0.47) * 0.055 * still * rest + this.tilt.y + this.twist, (drift * Math.sin(t * 0.55) * 0.008 - 0.012) * still));
    const aside = span(s, 0.02, 0.35), settle = span(s, 0.55, 1), card = this.card; card.position.set(mix(-3.1 * aside, lay.sleeve.p.x, settle), mix(0, lay.sleeve.p.y, settle) + drift * Math.sin(t * 0.9) * 0.025 * on, lay.sleeve.p.z * settle); card.quaternion.copy(spun).premultiply(new T.Quaternion().slerp(lay.sleeve.q, settle)); card.updateMatrix();
    // ---- what slides out of it
    const each = (id: Piece, a: number, b: number, c: number, d: number, reach: number) => { const g = this.piece[id], i = IN[id], o = lay[id], go = span(s, a, b), lie = span(s, c, d); g.visible = s > 0; if (!g.visible) return; const p = i.p.clone(); p.x += reach * go; p.z = mix(p.z, 0.03, go); p.applyMatrix4(card.matrix); const q = card.quaternion.clone().multiply(i.q), end = o.p.clone(), turn = o.q.clone(); end.y += drift * Math.sin(t * 0.8 + (id === 'disk' ? 2 : 4)) * 0.03; const up = this.lift[id]; if (up > 0.001) { end.lerp(new T.Vector3(0, 0, 5.2), up); turn.slerp(new T.Quaternion().setFromEuler(new T.Euler(this.tilt.x * 2, this.tilt.y * 2, 0)), up); } p.lerp(end, lie); p.z += Math.sin(lie * Math.PI) * 1.4; g.position.copy(p); g.quaternion.copy(q.slerp(turn, lie)); };
    each('disk', 0.12, 0.52, 0.52, 0.94, 7.2); each('booklet', 0.26, 0.62, 0.6, 1, 7.4);
    // ---- its shadow, narrow when it is seen from the side
    const u = this.shade.material.uniforms, slim = Math.abs(Math.cos(this.twist + home)); this.shade.position.copy(card.position).add(this.hand.position).add(new T.Vector3(0.5, -0.85, -2.2)); u.size.value.set(H * Math.max(0.05, slim), H); u.soft.value = 1.25; u.k.value = 0.62 * on * (0.35 + 0.65 * slim); gl.render(this.scene, this.eye);
  }
  /** Hand the disk over: where it is and what it looks like, for a room that has a drive in it. */
  get disk() { return this.piece.disk; }
  /** Take it off the title: it drops out of sight, and `then` is told. */
  leave(then?: () => void) { const el = this.gl?.domElement; if (!el || this.s.calm) { this.away(); then?.(); return; } el.style.transition = 'transform .7s cubic-bezier(.5,0,.9,.4), opacity .3s .4s'; el.style.transform = 'translateY(110vh) rotate(4deg)'; el.style.opacity = '0'; const gl = this.gl; setTimeout(() => { if (this.gl === gl) this.away(); then?.(); }, 720); cancelAnimationFrame(this.run); this.run = 0; }
  private away() { this.up = false; this.t0 = 0; this.flat.style.opacity = ''; for (const f of this.gone) f(); this.gone = []; cancelAnimationFrame(this.run); this.run = 0; const gl = this.gl; this.gl = null; if (!gl) return; this.scene.traverse((o) => { const m = o as T.Mesh; if (!m.isMesh) return; m.geometry.dispose(); const q = m.material as T.MeshPhysicalMaterial; for (const t of [q.map, q.normalMap, q.clearcoatMap, q.envMap]) t?.dispose(); q.dispose(); }); gl.domElement.remove(); gl.dispose(); gl.forceContextLoss(); }
  /** For taking pictures of it: hold it at this turn, still, and draw it once. */
  hold(turn: number, tip = 0, slid = 0, near = 0, pan = { x: 0, y: 0 }) { cancelAnimationFrame(this.run); this.run = 0; if (!this.gl || !this.t0) return false; const calm = this.s.calm; this.s.calm = true; this.drag = null; this.out = slid === 1; this.turned = turn / Math.PI; this.close = near > 0; this.lean = { x: 0, y: 0 }; this.draw(performance.now(), 0); this.slid = slid; this.near = near; this.pan = pan; const was = this.lean; this.s.calm = calm; this.steady(turn, tip, slid, near, pan); this.lean = was; return true; }
  private steady(turn: number, tip: number, slid: number, near: number, pan: { x: number; y: number }) { const c = this.s.calm; this.s.calm = false; this.t0 = 1; this.twist = turn; this.turned = turn / Math.PI; this.slid = slid; this.near = near; this.pan = pan; this.tilt = { x: tip, y: 0 }; this.view.p = 0; this.draw(1, 0); this.s.calm = c; }
}

// ---- pictures that are worked out here ------------------------------------------------------------------------
/** How far a slope reaches in the form pictures (tools/sleeve/make.py writes slopes of up to this much, by their root). */
const LEAN = 0.64;
/** The form of a face: how it leans, as a normal map, and how much varnish is left on it, as the maps for the clear coat. */
async function form(n: string): Promise<{ lean: T.Texture; coat: T.Texture } | null> {
  const i = new Image(); i.src = `art/sleeve-${n}-form.webp`; try { await i.decode(); } catch { return null; } const N = i.naturalHeight, c = document.createElement('canvas'); c.width = 3 * N; c.height = N; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, 3 * N, N).data, lean = new Uint8Array(N * N * 4), coat = new Uint8Array(N * N * 4), slope = Array.from({ length: 256 }, (_, v) => { const q = (v / 255) * 2 - 1; return 127.5 + 127.5 * Math.sign(q) * q * q; }), peel = ripple(256);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = ((N - 1 - y) * 3 * N + x) * 4, o = (y * N + x) * 4, r = (y % 256) * 256 + (x % 256), v = d[a + 8 * N]; lean[o] = slope[d[a]] + peel.x[r] + 0.5; lean[o + 1] = slope[d[a + 4 * N]] + peel.y[r] + 0.5; lean[o + 2] = 255; lean[o + 3] = 255; coat[o] = v; coat[o + 1] = 255 - v * 0.76; coat[o + 3] = 255; }
  const tex = (b: Uint8Array<ArrayBuffer>) => { const t = new T.DataTexture(b, N, N, T.RGBAFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }; return { lean: tex(lean), coat: tex(coat) };
}
/** Varnish on card is never glass: a faint ripple, the same all over, that breaks up the edge of a reflection. */
function ripple(n: number) { let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, h = new Float32Array(n * n); for (let k = 0; k < 90; k++) { const a = Math.round((rnd() - 0.5) * 46), b = Math.round((rnd() - 0.5) * 46), f = rnd() * 6.283, w = 1 / (3 + Math.hypot(a, b)); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] += w * Math.sin(((a * x + b * y) / n) * 6.283 + f); } const X = new Float32Array(n * n), Y = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { X[y * n + x] = (h[y * n + ((x + 1) % n)] - h[y * n + x]) * 3.2; Y[y * n + x] = (h[((y + 1) % n) * n + x] - h[y * n + x]) * 3.2; } return { x: X, y: Y }; }
/** Grey board: pulp and flecks. */
function board() { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; g.fillStyle = '#a99f8b'; g.fillRect(0, 0, 256, 256); let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() < 0.5 ? `rgba(70,58,42,${0.05 + rnd() * 0.14})` : `rgba(255,250,235,${0.04 + rnd() * 0.12})`; g.save(); g.translate(rnd() * 256, rnd() * 256); g.rotate(rnd() * 3.14); g.fillRect(0, 0, 2 + rnd() * 7, 0.8); g.restore(); } return c; }
