// The title as a game box of 1988. INVENTED, from a proposal Paul liked and Paul's own idea for what follows. The painting is the front of a scuffed
// cardboard box that hangs before the game's own world, out of focus. A new game opens the box: a floppy comes out, goes into a 1541 beside a
// Commodore 64, the computer loads it, and its coarse picture sharpens into the first painting of the opening (src/prologue.ts).
// The faces are web/art/box-*.webp, printed by tools/box/make.mjs. Lengths are inches. Without WebGL the flat front of the box stays where it is.
import * as T from 'three';
import { LINE, screenArt } from './micro.ts';
import { furnish, type Desk } from './room.ts';
import { hum, type Noise } from './micro-sound.ts';

const W = 8.4, H = W * 1.5, D = W * 0.195, FOV = 28, TAN = Math.tan((FOV * Math.PI) / 360);
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (q: number) => q * q * (3 - 2 * q), span = (t: number, a: number, b: number) => ease(clamp((t - a) / (b - a)));
const HOME = new T.Vector3(0, 9, 70), STAND = new T.Vector3(-13.6, H / 2, 0.5);
/** The dull shine of old varnish: one broad, slanting band of lamplight, which slides over the card as it turns and leaves the ink dark elsewhere. */
const gloss = { value: 1 }, sheen = (m: T.MeshPhysicalMaterial) => { m.onBeforeCompile = (s) => { s.uniforms.gloss = gloss; s.fragmentShader = 'uniform float gloss;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `
  { vec3 r = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix); float a = r.x + r.y * 0.55 + 0.55 * (vMapUv.x - vMapUv.y * 0.9), soft = exp(-pow((a - 0.79) / 0.06, 2.0)) + 0.5 * exp(-pow((a - 0.915) / 0.022, 2.0)); outgoingLight += vec3(1.0, 0.95, 0.86) * soft * 0.13 * gloss * step(0.0, r.z); }
  #include <opaque_fragment>`); }; return m; };
/** The disk's way: when, and how far it has turned from standing in its box to lying flat before the drive. */
const LID = [1.5, 2.1], RISE = [1.95, 2.8], FLY = [2.8, 4.1], IN = [4.2, 4.85], SHUT = [5.05, 5.3], TYPE = [6.3, 7.5], ENTER = 7.75, LOADING = 8.5, STRIPES = 9.1, SHOWN = [9.3, 10.4], DIVE = [10.5, 12.5], SHARP = [11.4, 13.3], END = 13.5;
/** Where the camera goes: time, eye, what it looks at, and how many inches across must be in the picture, which is what counts on a phone held upright. */
const SHOTS: [number, [number, number, number], [number, number, number], number][] = [
  [1.5, [-10, 13.5, 36], [-11.5, 7, 0], 15], [2.7, [-9, 14, 36], [-10.5, 9, 0], 15], [4.0, [9, 9.6, 28], [12.4, 3.3, 2], 13], [5.3, [10.6, 7.2, 23], [13.6, 2.7, 1], 10.5], [6.4, [0, 15, 38], [0, 6.2, 0], 20], [10.4, [0, 11, 32], [0, 7.6, -1], 16], [DIVE[1], [0, 7.9, 3], [0, 7.9, -3], 1],
];
export interface Stage { calm: boolean; /** Whether the game's own country can stand behind the box. */ scene(): boolean; /** Whether it is ready to be seen. */ ready(): boolean; /** The sound card, if there is one and the sound is on. */ sound(n: Noise): void }

export class Box {
  /** On the title, or on its way off it. */ up = false;
  /** What the title shows: the flat front, which the box takes the place of, and the button that turns it. */ readonly shelf: HTMLElement; /** Where the box itself is drawn: the whole window, behind the buttons. */ readonly air = document.createElement('div');
  private flat: HTMLElement; private gl: T.WebGLRenderer | null = null; private scene = new T.Scene(); private eye = new T.PerspectiveCamera(FOV, 1, 1, 400); private carton = new T.Group(); private flaps: T.Group[] = []; private disk!: T.Mesh; private bulk = new T.AmbientLight(0xffffff, 0); private key = new T.DirectionalLight(0xfff2dc, 0);
  private room: Desk | null = null; private lost = false; private t0 = 0; private last = 0; private run = 0; private lean = { x: 0, y: 0 }; private pose = { x: 0, y: 0 }; private turned = 0; private drag: { x: number; y: number; from: number; far: boolean } | null = null; private twist = 0; private broken = false;
  private act: ((dt: number) => void) | null = null; private loaded: Promise<unknown> = Promise.resolve(); private gone: (() => void)[] = [];
  constructor(private s: Stage, flat: HTMLElement) {
    this.flat = flat; this.air.className = 'air'; this.shelf = flat.parentElement!;
    const turn = document.createElement('button'); turn.type = 'button'; turn.className = 'btn turn'; turn.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.500-5.800M20 3v5h-5"/></svg><span>Turn over</span>'; turn.setAttribute('aria-label', 'Turn over the box'); turn.onclick = () => this.flip(); this.shelf.append(turn);
    flat.addEventListener('pointerdown', (e) => { if (!this.gl) return; flat.setPointerCapture(e.pointerId); this.drag = { x: e.clientX, y: e.clientY, from: this.twist, far: false }; });
    flat.addEventListener('pointermove', (e) => { const d = this.drag; if (!d) return; if (Math.abs(e.clientX - d.x) > 6) d.far = true; this.twist = d.from + (e.clientX - d.x) * 0.011; });
    const drop = () => { const d = this.drag; if (!d) return; this.drag = null; if (!d.far) this.flip(); else { this.turned = Math.round(this.twist / Math.PI); } }; flat.addEventListener('pointerup', drop); flat.addEventListener('pointercancel', () => { if (this.drag) { this.drag = null; this.turned = Math.round(this.twist / Math.PI); } }); // a pinch or a scroll is no tap
  }
  private flip() { this.turned = Math.round(this.twist / Math.PI) + 1; }
  /** Whether the title wants the world drawn behind it, now that this many pictures have gone by. Out of focus, every third is enough. */
  wants(n: number) { return this.up && !this.act && this.s.scene() && n % 3 === 0; }

  // ---- on the title -------------------------------------------------------------------------------------
  /** Put the box on the title. Called whenever the title is drawn. */
  show() {
    if (this.up || this.broken) return; if (this.gl) { this.away(); document.getElementById('boot')?.remove(); } this.up = true; this.shelf.style.visibility = ''; this.twist = this.turned = 0; this.t0 = 0; this.pose = { x: 0, y: 0 };
    try { this.make(); } catch (e) { console.warn('The box stays flat:', e); this.broken = true; this.gl = null; }
    this.last = performance.now(); if (!this.run) this.run = requestAnimationFrame(this.loop);
  }
  private make() {
    const gl = (this.gl = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })); gl.setClearColor(0x05040c, 0); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.domElement.className = 'carton3d'; gl.domElement.style.opacity = '0'; this.air.append(gl.domElement);
    const fit = () => { const w = innerWidth, h = innerHeight; gl.setPixelRatio(Math.min(devicePixelRatio || 1, Math.min(w, h) < 600 ? 3 : 2, 2600 / Math.max(w, h))); gl.setSize(w, h, false); this.eye.aspect = w / h; this.eye.updateProjectionMatrix(); }; fit(); const lean = (e: PointerEvent) => { if (e.pointerType === 'mouse') this.lean = { x: (e.clientX / innerWidth - 0.5) * 2, y: (e.clientY / innerHeight - 0.5) * 2 }; };
    addEventListener('resize', fit); addEventListener('pointermove', lean); const lost = (e: Event) => { e.preventDefault(); this.broken = true; this.away(); }; gl.domElement.addEventListener('webglcontextlost', lost); this.gone = [() => removeEventListener('resize', fit), () => removeEventListener('pointermove', lean), () => gl.domElement.removeEventListener('webglcontextlost', lost)];
    const s = (this.scene = new T.Scene()); s.add(this.bulk, this.key, this.key.target); this.key.position.set(-20, 40, 60);
    // what the varnish reflects: a window and two long lamps
    const glow = new T.Scene(), lamp = (x: number, y: number, z: number, w: number, h: number, v: number) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(v, v * 0.95, v * 0.88), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); glow.add(m); }; lamp(-7, 5, 6, 2.2, 7, 7); lamp(8, 3, 5, 1, 8, 5); lamp(0, 9, 2, 9, 1.5, 4); const pm = new T.PMREMGenerator(gl), env = pm.fromScene(glow, 0.03).texture; pm.dispose();
    // grey board: pulp and flecks
    const pc = document.createElement('canvas'); pc.width = pc.height = 256; const pg = pc.getContext('2d')!; pg.fillStyle = '#d8d2c6'; pg.fillRect(0, 0, 256, 256); let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 2600; i++) { const v = rnd(); pg.fillStyle = v < 0.5 ? `rgba(90,76,56,${0.05 + rnd() * 0.14})` : `rgba(255,252,240,${0.05 + rnd() * 0.14})`; pg.save(); pg.translate(rnd() * 256, rnd() * 256); pg.rotate(rnd() * 3.14); pg.fillRect(0, 0, 2 + rnd() * 7, 0.8); pg.restore(); } const pulp = new T.CanvasTexture(pc); pulp.colorSpace = T.SRGBColorSpace;
    // ---- the box
    const load = new T.TextureLoader(), jobs: Promise<unknown>[] = [], pic = (n: string) => { let ok = () => {}; jobs.push(new Promise<void>((y) => { ok = y; })); const t = load.load(`art/box-${n}.webp`, () => ok(), undefined, () => ok()); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
    const print = (n: string) => sheen(new T.MeshPhysicalMaterial({ map: pic(n), roughness: 0.34, specularIntensity: 0.3, envMap: env, envMapIntensity: 0.16 })), board = new T.MeshStandardMaterial({ map: pulp, color: 0x857a68, roughness: 0.95, side: T.BackSide }), box = (this.carton = new T.Group()); this.flaps = []; s.add(box);
    // cardboard is never quite flat: the light slides over it as it turns
    const sheet = (w: number, h: number, m: T.Material, bow = 0) => { const g = new T.PlaneGeometry(w, h, 24, 32), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / w + 0.5, y = p.getY(i) / h + 0.5, in_ = Math.min(1, 16 * x * (1 - x) * y * (1 - y)); p.setZ(i, bow * in_ * (0.5 + 0.35 * Math.sin(x * 5 + y * 3) + 0.25 * Math.sin(y * 8 - x * 4))); } g.computeVertexNormals(); const q = new T.Group(), a = new T.Mesh(g, m), b = new T.Mesh(g, board); a.castShadow = a.receiveShadow = true; q.add(a, b); return q; };
    const side = print('side'), top = print('top'), upright = (q: T.Group) => { const g = (q.children[0] as T.Mesh).geometry, p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 - p.getY(i) / H, p.getX(i) / D + 0.5); return q; };
    const put = (q: T.Group, x: number, y: number, z: number, rx = 0, ry = 0) => { q.position.set(x, y, z); q.rotation.set(rx, ry, 0); box.add(q); return q; };
    put(sheet(W, H, print('front'), 0.09), 0, 0, D / 2); put(sheet(W, H, print('back'), 0.09), 0, 0, -D / 2, 0, Math.PI); put(upright(sheet(D, H, side, 0.03)), -W / 2, 0, 0, 0, -Math.PI / 2); put(upright(sheet(D, H, side, 0.03)), W / 2, 0, 0, 0, Math.PI / 2); put(sheet(W, D, top), 0, -H / 2, 0, Math.PI / 2);
    const lid = new T.Group(), leaf = sheet(W, D, top, 0.02); leaf.rotation.x = -Math.PI / 2; leaf.position.z = D / 2; lid.position.set(0, H / 2, -D / 2); lid.add(leaf); box.add(lid); this.flaps.push(lid);
    for (const k of [-1, 1]) { const f = new T.Group(), q = new T.Mesh(new T.BoxGeometry(1.5, D * 0.92, 0.05), new T.MeshStandardMaterial({ map: pulp, color: 0x857a68, roughness: 0.95 })); q.castShadow = q.receiveShadow = true; q.rotation.x = -Math.PI / 2; q.position.x = -k * 0.75; f.position.set((k * W) / 2, H / 2 - 0.03, 0); f.add(q); f.visible = false; box.add(f); this.flaps.push(f); }
    const face = new T.MeshStandardMaterial({ map: pic('disk'), roughness: 0.38, alphaTest: 0.5, side: T.DoubleSide, envMap: env, envMapIntensity: 0.8 }); this.disk = new T.Mesh(new T.PlaneGeometry(5.25, 5.25), face); this.disk.castShadow = true; for (const z of [-0.03, 0.03, -0.015, 0.015, 0]) { const m = new T.Mesh(this.disk.geometry, new T.MeshStandardMaterial({ map: face.map, color: z === -0.03 ? 0x222222 : 0x111111, alphaTest: 0.5, side: T.DoubleSide })); m.position.z = z - 0.031; this.disk.add(m); } this.disk.visible = false; s.add(this.disk);
    this.bulk.intensity = 2.75; this.key.intensity = 0.9; gloss.value = 1; this.loaded = Promise.all(jobs); this.room = null; this.lost = false; void this.loaded.then(async () => { this.t0 = performance.now(); try { const r = await furnish(gl, () => this.gl === gl); if (this.gl !== gl) { r.dispose(); return; } s.add(r.group); r.light(1); await gl.compileAsync(s, this.eye); r.light(0); r.group.visible = !!this.act; this.room = r; } catch (e) { if (this.gl === gl) { console.warn('No room to put the box in:', e); this.lost = true; } } });
  }
  /** Where the flat front is, as a place for the real one before the camera on the title. */
  private seat(out: T.Vector3) { const r = this.flat.getBoundingClientRect(), d = (H / (2 * TAN)) * (innerHeight / Math.max(40, r.height)), px = (2 * TAN * d) / innerHeight; return out.set(HOME.x + (r.left + r.width / 2 - innerWidth / 2) * px, HOME.y - (r.top + r.height / 2 - innerHeight / 2) * px, HOME.z - d - D / 2); }
  private spot = new T.Vector3(); private settled = false;
  private loop = (now: number) => {
    this.run = 0; if (!this.up && !this.act) return; this.run = requestAnimationFrame(this.loop); const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now;
    if (!this.act) { const w = this.s.scene(); if (document.body.dataset.box !== (w ? 'world' : 'plain')) document.body.dataset.box = w ? 'world' : 'plain'; const seen = String(w && this.s.ready()); if (document.body.dataset.boxSeen !== seen) document.body.dataset.boxSeen = seen; }
    if (!this.gl) return; if (this.act) this.act(dt); else if (this.t0) this.hang(now, dt); else return;
    this.gl?.render(this.scene, this.eye); // it may just have taken itself away
  };
  /** The box on the title: it hangs, drifts a little, leans after the pointer, and can be turned round. */
  private hang(now: number, dt: number) {
    const t = (now - this.t0) / 1000, el = this.gl!.domElement, calm = this.s.calm, on = calm ? 1 : span(t, 0.05, 1.7), k = 1 - Math.exp(-dt * 7); if (el.style.opacity !== '1') { el.style.opacity = '1'; this.flat.style.opacity = '0'; }
    this.eye.position.copy(HOME); this.eye.lookAt(HOME.x, HOME.y, 0); this.eye.updateMatrixWorld();
    if (!this.drag) { const to = this.turned * Math.PI, step = calm ? 1 : 1 - Math.exp(-dt * 5); this.twist += (to - this.twist) * step; }
    // Turned round, it squares up and comes as close as its shelf allows, so that the back can be read on a phone.
    const back = (1 - Math.cos(this.twist)) / 2, room = this.shelf.clientHeight - parseFloat(getComputedStyle(this.shelf).paddingBottom), spare = innerWidth < innerHeight * 0.9 ? 52 : 0, tall = this.flat.offsetHeight, near = Math.max(0, Math.min(0.3, 0.97 * this.shelf.clientWidth / this.flat.offsetWidth - 1, 0.98 * (room + spare) / tall - 1)), up = Math.max(0, tall * (1 + near) - room * 0.98) / 2 / tall * H * back;
    const rest = calm ? 0 : 1; this.pose.y += (this.lean.x * 0.26 * rest - this.pose.y) * k; this.pose.x += (this.lean.y * 0.13 * rest - this.pose.x) * k;
    this.seat(this.spot); this.spot.y += up; const b = this.carton; if (!this.settled) { b.position.copy(this.spot); this.settled = true; } else b.position.lerp(this.spot, calm ? 1 : 1 - Math.exp(-dt * 9)); const lift = on * (calm ? 0 : Math.sin(t * 0.9) * 0.1);
    b.rotation.set(on * (0.05 + rest * Math.sin(t * 0.63) * 0.02) * (1 - 0.6 * back) + this.pose.x, on * (0.36 + rest * Math.sin(t * 0.47) * 0.06) * (1 - 0.8 * back) + this.pose.y + this.twist, on * (rest * Math.sin(t * 0.55) * 0.008 - 0.012) * (1 - 0.8 * back)); b.position.y += lift * 0.1; b.scale.setScalar((1 - on * 0.04) * (1 + near * back));
  }
  /** Take the box off the title: on the way back to a game already begun, it drops out of sight as the world comes into focus. */
  leave() {
    if (!this.up) return; const el = this.gl?.domElement; if (!el || !this.t0 || this.s.calm) { this.away(); return; } const front = this.front(el); let t = 0; const y = this.carton.position.y; this.blurred(false); this.up = false;
    this.act = (dt) => { t += dt; const q = span(t, 0, 0.75); this.carton.position.y = y - q * q * 34; this.carton.rotation.x += dt * 0.5; this.carton.rotation.z -= dt * 0.25; el.style.opacity = String(1 - span(t, 0.45, 0.75)); if (t > 0.76) { this.away(); front.remove(); } };
  }
  /** A layer over everything for the box once the title itself is gone. */
  private front(el: HTMLElement) { const d = document.createElement('div'); d.id = 'boot'; d.append(el); document.body.append(d); return d; }
  private blurred(on: boolean) { if (!on) { delete document.body.dataset.box; delete document.body.dataset.boxSeen; } }
  private away() { this.act = null; this.up = false; this.settled = false; this.t0 = 0; this.blurred(false); this.flat.style.opacity = ''; for (const f of this.gone) f(); this.gone = []; const gl = this.gl; this.gl = null; if (!gl) return; this.scene.traverse((o) => { const m = o as T.Mesh; if (m.isMesh) { m.geometry.dispose(); for (const q of Array.isArray(m.material) ? m.material : [m.material]) { (q as T.MeshStandardMaterial).map?.dispose(); q.dispose(); } } }); this.room?.dispose(); this.room = null; gl.domElement.remove(); gl.dispose(); gl.forceContextLoss(); }

  // ---- a new game: out of the box, into the drive, and through the screen ---------------------------------
  /** Play it, then call `then`, which starts the opening underneath and is handed what to call when its first picture stands. False if there is no box to open. */
  open(then: (shown: () => void, /** How it was left: seen to the end, skipped, or skipped with the story after it. */ how: 'seen' | 'skip' | 'all') => void, painting: string, tall: boolean): { skip(): void } | null {
    const el = this.gl?.domElement; if (!el || !this.t0 || this.s.calm) { this.away(); return null; }
    const front = this.front(el), past = document.createElement('button'); past.type = 'button'; past.className = 'btn past'; past.textContent = 'Skip to the story'; const all = document.createElement('button'); all.type = 'button'; all.className = 'btn past all'; all.textContent = 'Skip to the game'; const ways = document.createElement('div'); ways.className = 'ways'; ways.append(past, all); front.append(ways); front.classList.add('dark'); if (document.body.dataset.boxSeen !== 'true') front.classList.add('plain'); document.body.dataset.box = 'world'; /* nothing of the game's panels meanwhile */ this.up = false; past.focus({ preventScroll: true });
    const s = this.scene, b = this.carton, from = { p: b.position.clone(), q: b.quaternion.clone(), s: b.scale.x, eye: this.eye.position.clone() }, to = new T.Quaternion().setFromEuler(new T.Euler(0, 0.3, 0)), slot = new T.Vector3(14.3, 1.72, 3.96); let room: Desk | null = null, screen: ReturnType<typeof screenArt> | null = null, waited = 0, held = 0, t = 0, over = false; const done = new Set<string>(), once = (at: number, id: string, f: () => void) => { if (t >= at && !done.has(id)) { done.add(id); f(); } }, play = (n: Noise) => this.s.sound(n), up = new T.Vector3(0, 1, 0).applyQuaternion(to), flatQ = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2)), wide = new T.Vector3(), look = new T.Vector3(), wasLook = new T.Vector3(HOME.x, HOME.y, 0), a = new T.Vector3(), c = new T.Vector3();
    const foot = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 0 }, h: { value: 0 } }, vertexShader: 'varying vec2 p; void main() { p = position.xy * vec2(16., 8.); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0., 1.); }', fragmentShader: `varying vec2 p; uniform float k, h; void main() { vec2 d = abs(p) - vec2(${(W / 2).toFixed(2)}, ${(D / 2).toFixed(2)}); float far = length(max(d, 0.)) + min(max(d.x, d.y), 0.); float a = .55 * exp(-max(far, 0.) / (.5 + h)) + .4 * exp(-max(far, 0.) / (.1 + h)); gl_FragColor = vec4(.012, .007, .01, a * k * smoothstep(3., 1.5, far)); }` })); foot.position.set(STAND.x, 0.02, STAND.z); foot.rotation.set(-Math.PI / 2, 0, 0.3); foot.renderOrder = 1; s.add(foot); /* what the box takes from the desk where it stands */
    const start = STAND.clone().addScaledVector(up, -0.4), risen = STAND.clone().addScaledVector(up, H / 2 + 2.9), before = new T.Vector3(slot.x, slot.y, slot.z + 2.7), inside = new T.Vector3(slot.x, slot.y, slot.z - 2.75);
    const finish = (quick: boolean, how: 'seen' | 'skip' | 'all' = quick ? 'skip' : 'seen') => { if (over) return; over = true; removeEventListener('keydown', key, true); ways.remove(); hum(null); play({ kind: 'stop' }); if (quick) front.classList.add('out'); then(() => { front.classList.add('out'); setTimeout(() => { this.away(); front.remove(); }, 450); }, how); if (quick) this.act = null; };
    const key = (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); if (document.activeElement === all && e.key !== 'Escape') { if (!e.repeat) finish(true, 'all'); } else if (!e.repeat && t > 0.5) finish(true); /* not the press that began the game */ } else if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === past ? all : past).focus({ preventScroll: true }); } e.stopPropagation(); }; addEventListener('keydown', key, true); past.onclick = () => finish(true); all.onclick = () => finish(true, 'all');
    /** The eye for a shot, drawn back on a narrow window until all of it is in the picture. */
    const stand = (i: number, eye: T.Vector3, at: T.Vector3) => { const [, e, l, w] = SHOTS[i]; at.set(...l); eye.set(...e).sub(at); const need = w / (2 * TAN * this.eye.aspect), far = eye.length(); eye.multiplyScalar(Math.max(1, need / far)).add(at); };
    this.act = (dt) => {
      if (over) return; if (!room && this.room) { room = this.room; screen = screenArt(room.glass, painting, tall); } if (t + dt < 0.74 || room) t += dt; else if (this.lost || (waited += dt) > 5) { finish(true); return; } if (screen && t >= SHOWN[0] && !screen.ready()) { const more = t - SHOWN[0]; t = SHOWN[0]; held += more; if (held > 8) { finish(true); return; } } /* and here for the painting, while the stripes run on */ // the room is still on its way: wait in the dark
      // ---- the camera
      let i = 0; while (i < SHOTS.length - 1 && t > SHOTS[i][0]) i++; if (i === 0) { stand(0, wide, look); const q = span(t, 0.1, SHOTS[0][0]); this.eye.position.lerpVectors(from.eye, wide, q); look.lerpVectors(wasLook, look, q); } else { const q = span(t, SHOTS[i - 1][0], SHOTS[i][0]); stand(i - 1, a, wasLook); stand(i, wide, c); this.eye.position.lerpVectors(a, wide, q); look.lerpVectors(wasLook, c, q); if (i === SHOTS.length - 1) wasLook.copy(look); } if (t < DIVE[0]) { const still = 1 - span(t, DIVE[0] - 1, DIVE[0]); this.eye.position.x += Math.sin(t * 0.8) * 0.16 * still; this.eye.position.y += Math.sin(t * 0.61 + 1) * 0.1 * still; } this.eye.lookAt(look); if (i === 0) wasLook.set(HOME.x, HOME.y, 0);
      // ---- the title goes dark and the desk lamp comes on
      const dark = span(t, 0, 0.7); gloss.value = 1 - 0.75 * span(t, 0.2, 1.4); const lit = span(t, 0.7, 1.5), dim = span(t, 5.6, 9.3); /* as the machine works, the lamp gives way to the screen */ this.gl!.setClearColor(0x05040c, dark); if (room) { room.group.visible = t > 0.4; room.light(lit * (0.92 - 0.6 * dim)); room.wake(span(t, 0.4, 1.2)); } this.bulk.intensity = 2.75 + (0.5 - 2.75) * span(t, 0.45, 1.5); this.key.intensity = 0.9 * (1 - span(t, 0.45, 1.5));
      // ---- the box
      const down = span(t, 0.1, 1.45); b.position.lerpVectors(from.p, STAND, down); b.position.y += Math.sin(down * 3.14) * 1.5; b.quaternion.slerpQuaternions(from.q, to, down); b.scale.setScalar(from.s + (1 - from.s) * down); if (t < 0.1) { this.twist = 0; } { const u = (foot.material as T.ShaderMaterial).uniforms, up_ = Math.max(0, b.position.y - H / 2); u.h.value = up_ * 0.8; u.k.value = lit / (1 + up_ * 1.6); }
      const lid = span(t, LID[0], LID[1]); this.flaps[0].rotation.x = -2.1 * lid; this.flaps[1].visible = this.flaps[2].visible = lid > 0.05; this.flaps[1].rotation.z = 4.35 * span(t, LID[0] + 0.15, LID[1] + 0.1); this.flaps[2].rotation.z = -4.35 * span(t, LID[0] + 0.2, LID[1] + 0.15);
      // ---- the disk
      const d = this.disk; d.visible = t > LID[0]; const rise = span(t, RISE[0], RISE[1]), fly = span(t, FLY[0], FLY[1]), into = span(t, IN[0], IN[1]);
      if (fly < 1) { a.lerpVectors(start, risen, rise); d.position.lerpVectors(a, before, fly); d.position.y -= Math.sin(fly * Math.PI) * 0.5; d.position.z += Math.sin(fly * Math.PI) * 5.5; d.quaternion.slerpQuaternions(to, flatQ, ease(clamp(fly * 1.15))); } else { d.position.lerpVectors(before, inside, into); d.quaternion.copy(flatQ); d.visible = into < 0.999; }
      if (!room || !screen) return; room.lever(span(t, SHUT[0], SHUT[1])); const busy = t > SHUT[1] && (t < 5.95 || t > ENTER); room.lamp(busy ? 0.75 + 0.25 * Math.sin(t * 31) * Math.sin(t * 13) : 0); room.spin(t, this.eye);
      // ---- the computer
      const typed = clamp((t - TYPE[0]) / (TYPE[1] - TYPE[0])), press = Math.floor(typed * 16); room.keys(t > TYPE[0] && t < TYPE[1] ? LINE[Math.min(15, press)] : t > ENTER - 0.05 && t < ENTER + 0.16 ? 'RETURN' : null, Math.sin(Math.PI * (t > ENTER - 0.05 ? clamp((t - ENTER + 0.05) / 0.21) : (typed * 16) % 1)));
      const now = { t: t + held, warm: span(t, 0.4, 1.1), lamp: lit * (1 - 0.6 * dim), flood: span(t, SHOWN[0] + 0.35, SHOWN[1] + 0.1) * (1 - 0.55 * span(t, SHOWN[1] + 0.1, DIVE[0] + 0.9)), typed: press, entered: t > ENTER, found: t > ENTER + 0.45, loading: t > LOADING, stripes: t > STRIPES, shown: clamp((t - SHOWN[0]) / (SHOWN[1] - SHOWN[0])), sharp: clamp((t - SHARP[0]) / (SHARP[1] - SHARP[0])), dive: span(t, DIVE[0] + 0.5, DIVE[1] - 0.15), res: this.gl!.getDrawingBufferSize(new T.Vector2()) }; screen.draw(now); room.glow(screen.light(now).multiplyScalar(1 + 0.75 * dim));
      // ---- what is heard
      once(LID[0], 'lid', () => play({ kind: 'card' })); once(RISE[0], 'rise', () => play({ kind: 'slide', long: 0.5 })); once(IN[0], 'in', () => play({ kind: 'slide', long: 0.4 })); once(SHUT[0] + 0.1, 'shut', () => play({ kind: 'clack' })); once(SHUT[1], 'spin', () => { hum(null); play({ kind: 'motor', long: 0.8 }); play({ kind: 'knock', n: 5 }); }); for (let k = 0; k < 16; k++) once(TYPE[0] + ((k + 0.05) / 16) * (TYPE[1] - TYPE[0]), 'k' + k, () => play({ kind: 'key' })); once(ENTER, 'enter', () => play({ kind: 'key', low: true })); once(ENTER + 0.1, 'read', () => { play({ kind: 'motor', long: 4.6 }); play({ kind: 'knock', n: 9 }); }); for (let k = 0; k < 9; k++) once(LOADING + k * 0.36, 'h' + k, () => play({ kind: 'step', n: 1 + ((k * 7) % 4) }));
      if (t > END) finish(false);
    };
    return { skip: () => finish(true) };
  }
}
