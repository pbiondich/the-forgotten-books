// The end of the game, played out. The words are the original's (docs/original-endgame.md, text "ending"), and so is the
// painting of Redstone Castle; the staging, the light and the camera are new. It is told who is who and calls back when it is over.
import * as T from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import winArt from '../web/art/win.png';
import { Effects, type RGB } from './fx3d.ts';
import { NOISE } from './mason.ts';

export type Role = 'hero' | 'back' | 'mantor' | 'sorcerer' | 'morle' | 'child' | `child.${'step' | 'pass' | 'other' | 'kneel'}` | 'mesron';
export type FinaleCue = 'book' | 'ignite' | 'burn' | 'mantor' | 'swallow' | 'silence' | 'morle' | 'fade' | 'crowd' | 'fanfare' | 'night' | 'omen' | 'end' | 'raise' | 'legend' | 'undying' | 'void' | 'six' | 'rewind' | 'shed' | 'younger' | 'dawn' | 'ashore';
export interface FinaleCast { name: string; pics: Partial<Record<Role, HTMLCanvasElement>>; record: [string, string][]; calm: boolean; cue(c: FinaleCue): void; done(choice: 'walk' | 'title'): void }

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (q: number) => q * q * (3 - 2 * q), span = (t: number, a: number, b: number) => ease(clamp((t - a) / (b - a)));
export type P3 = [number, number, number]; export type Key = [t: number, eye: P3, at: P3, fov: number];
const CIRCLE_F = `varying vec2 p; uniform float time, heat, lit; uniform vec3 cold, warm; ${NOISE}
float line(vec2 u, vec2 a, vec2 b) { vec2 d = b - a, e = u - a; return length(e - d * clamp(dot(e, d) / dot(d, d), 0., 1.)); }
void main() { vec2 u = (floor(p * 230.) + .5) / 230.; float r = length(u), a = atan(u.y, u.x), k = smoothstep(.014, 0., abs(r - .95)) + smoothstep(.01, 0., abs(r - .84)) + smoothstep(.01, 0., abs(r - .3)) + smoothstep(.007, 0., abs(r - .24));
  float turn = time * (.05 + heat * .9); if (r > .86 && r < .93) k += step(.5, hash2(vec2(floor((a + turn) * 22.), floor(r * 52.)))) * .9; if (r > .255 && r < .29) k += step(.5, hash2(vec2(floor((a - turn * 2.) * 9.), 3.))) * .8;
  float s = 9.; for (int i = 0; i < 6; i++) { float t = float(i) * 1.0472 + 1.5708; s = min(s, line(u, .84 * vec2(cos(t), sin(t)), .84 * vec2(cos(t + 2.0944), sin(t + 2.0944)))); } k += smoothstep(.008, 0., s) * .7;
  float front = heat * 1.5, on = smoothstep(front, front - .25, r); vec3 c = mix(cold * .8, warm * 1.15, on * step(.001, heat)); k += on * pow(max(0., 1. - abs(r - front) * 6.), 2.) * step(.001, 1. - step(1.2, front)) * .35 + (1. - r) * .1 * on; if (r > 1.) discard; gl_FragColor = vec4(c * k * lit, 1.); }`;
const BEAM_F = `varying vec2 uv0; uniform float time, power; uniform vec3 ink; ${NOISE} void main() { float w = abs(uv0.y - .5) * 2., n = noise2(vec2(uv0.x * 7. - time * 5., uv0.y * 3.)); float k = pow(max(0., 1. - w), 2.4) * (.55 + n) * power * .6; gl_FragColor = vec4(ink * k + vec3(1.) * pow(max(0., 1. - w * 3.), 3.) * power * .45, 1.); }`;
export const UV_V = `varying vec2 uv0; void main() { uv0 = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, POS_V = `varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const GLOW_BLEND = { transparent: true, depthWrite: false, blending: T.AdditiveBlending } as const;

interface Actor { mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>; u: { burn: { value: number }; lift: { value: number }; ghost: { value: number }; glow: { value: T.Vector3 } }; x: number; z: number; tall: number }
export class Finale {
  protected box = document.createElement('div'); protected words = document.createElement('div'); protected gl: T.WebGLRenderer; protected comp: EffectComposer; protected pass: RenderPass; protected bloom: UnrealBloomPass; protected eye = new T.PerspectiveCamera(50, 1, 0.1, 120);
  protected fx = new Effects(); protected lamps = [0, 1, 2].map(() => new T.PointLight(0xffffff, 0, 14, 1.5)); protected act: ((t: number, dt: number) => void) | null = null; protected began = 0; protected last = 0; protected over = false; protected done = new Set<string>(); protected skip: (() => void) | null = null;
  protected white = document.createElement('div'); protected shake = 0; protected wind: () => void = () => {}; protected pics: Record<string, T.Texture> = {}; protected onKey = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) this.next(); } else if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (!e.repeat && !(document.activeElement as HTMLElement | null)?.dataset?.choice) this.next(); else if (!e.repeat) (document.activeElement as HTMLElement).click(); } else e.stopPropagation(); };
  constructor(protected c: FinaleCast, /** The game shows through where nothing is drawn. */ glass = false) {
    this.gl = new T.WebGLRenderer({ antialias: false, alpha: glass, powerPreference: 'high-performance' }); this.gl.toneMapping = T.ACESFilmicToneMapping; this.gl.toneMappingExposure = 1.15;
    this.box.id = 'finale'; this.white.className = 'veil'; this.words.className = 'words'; this.words.setAttribute('aria-live', 'polite'); this.box.append(this.gl.domElement, this.white, this.words); document.body.append(this.box); this.box.addEventListener('pointerdown', (e) => { if (!(e.target as HTMLElement).closest('button')) this.next(); }); addEventListener('keydown', this.onKey, true);
    const scene = new T.Scene(); this.comp = new EffectComposer(this.gl); this.pass = new RenderPass(scene, this.eye); this.bloom = new UnrealBloomPass(new T.Vector2(256, 256), 0.32, 0.5, 1); this.comp.addPass(this.pass); this.comp.addPass(this.bloom); this.comp.addPass(new OutputPass());
    this.wind = () => { const w = innerWidth, h = innerHeight, r = Math.min(devicePixelRatio || 1, 1800 / Math.max(w, h), 2); this.gl.setPixelRatio(r); this.gl.setSize(w, h); this.comp.setPixelRatio(r); this.comp.setSize(w, h); this.eye.aspect = w / h; }; addEventListener('resize', this.wind); this.wind();
    for (const [k, v] of Object.entries(c.pics)) { const t = new T.CanvasTexture(v); t.colorSpace = T.SRGBColorSpace; t.magFilter = T.NearestFilter; t.minFilter = T.LinearFilter; t.generateMipmaps = false; this.pics[k] = t; }
    this.casting(); requestAnimationFrame(this.loop);
  }
  // ---- the machinery ---------------------------------------------------------------------------------
  protected loop = () => {
    if (this.over) return; const now = performance.now() / 1000, dt = Math.min(0.05, now - this.last || 0.016); this.last = now; for (const l of this.lamps) l.intensity = 0;
    this.act?.(now - this.began, dt); this.fx.update(dt, this.eye, innerHeight, this.lamps);
    if (this.shake > 0 && !this.c.calm) { this.eye.position.x += (Math.random() - 0.5) * this.shake; this.eye.position.y += (Math.random() - 0.5) * this.shake; this.shake = Math.max(0, this.shake - dt * 0.12); }
    this.paint(dt); requestAnimationFrame(this.loop);
  };
  protected paint(dt: number) { this.comp.render(dt); }
  protected set(build: (s: T.Scene) => (t: number, dt: number) => void) { const old = this.pass.scene; old.traverse((o) => { const m = o as T.Mesh; if (m.isMesh) { m.geometry.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach((q) => q.dispose()); } }); this.fx = new Effects(); const s = new T.Scene(); s.add(this.fx.group, ...this.lamps); this.pass.scene = s; this.done.clear(); this.act = build(s); this.began = performance.now() / 1000; }
  protected once(t: number, at: number, id: string, fn: () => void) { if (t >= at && !this.done.has(id)) { this.done.add(id); fn(); } }
  protected fly(keys: Key[], t: number) { let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1], q = ease(clamp((t - a[0]) / (b[0] - a[0]))), m = (u: P3, v: P3) => u.map((k, j) => k + (v[j] - k) * q) as P3; this.eye.position.set(...m(a[1], b[1])); this.eye.fov = (a[3] + (b[3] - a[3]) * q) * (this.eye.aspect < 1 ? 1.45 : 1); this.eye.updateProjectionMatrix(); this.eye.lookAt(...m(a[2], b[2])); }
  protected flash(v: number, color = '#fffdf4') { this.white.style.background = color; this.white.style.opacity = String(clamp(v)); }
  /** Words at the foot of the picture. With `go`, the reader turns the page; without, they pass by themselves. */
  protected say(lines: string[], go: (() => void) | null, o: { who?: string; big?: boolean; low?: boolean; label?: string } = {}) {
    const w = this.words; this.skip = go; w.className = `words ${o.big ? 'big' : ''} ${o.low ? 'low' : ''} ${lines.length ? 'on' : ''}`; if (!lines.length) { w.replaceChildren(); return; } const box = document.createElement('div'); if (o.who) { const h = document.createElement('h2'); h.textContent = o.who; box.append(h); }
    for (const l of lines) { const p = document.createElement('p'); p.textContent = l; box.append(p); } if (go) { const b = document.createElement('button'); b.className = 'btn main'; b.type = 'button'; b.textContent = o.label ?? 'Go on'; b.onclick = () => this.next(); box.append(b); } w.replaceChildren(box); if (go) (w.querySelector('button') as HTMLElement).focus({ preventScroll: true });
  }
  protected next() { const f = this.skip; if (!f) return; this.skip = null; f(); }
  protected read(pages: { lines: string[]; who?: string; big?: boolean; low?: boolean; label?: string; on?: () => void }[], then: () => void) { const go = (i: number) => { const p = pages[i]; if (!p) { this.say([], null); then(); return; } p.on?.(); this.say(p.lines, () => go(i + 1), p); }; go(0); }
  protected actor(s: T.Scene, role: Role, x: number, z: number, tall: number, bright = 0.55): Actor {
    const u = { burn: { value: 0 }, lift: { value: bright }, ghost: { value: 1 }, glow: { value: new T.Vector3() } }, m = new T.MeshBasicMaterial({ map: this.pics[role], alphaTest: 0.4, transparent: true, side: T.DoubleSide });
    m.onBeforeCompile = (p) => { Object.assign(p.uniforms, u); p.fragmentShader = p.fragmentShader.replace('#include <common>', `#include <common>\nuniform float burn, lift, ghost; uniform vec3 glow; ${NOISE}`).replace('#include <opaque_fragment>', `vec2 q = floor(vMapUv * 48.); float ash = hash2(q) * .5 + hash2(floor(q / 4.)) * .25 + vMapUv.y * .25; if (ash < burn) discard; outgoingLight = outgoingLight * (vec3(lift) + glow) + step(ash, burn + .09) * step(.001, burn) * vec3(3., 1., .2); diffuseColor.a *= ghost;\n#include <opaque_fragment>`); };
    const g = new T.PlaneGeometry(tall, tall); g.translate(0, tall / 2 - tall * 0.03, 0); const mesh = new T.Mesh(g, m); mesh.position.set(x, 0, z); mesh.renderOrder = 5; s.add(mesh); return { mesh, u, x, z, tall };
  }
  protected face(a: Actor) { a.mesh.rotation.y = Math.atan2(this.eye.position.x - a.mesh.position.x, this.eye.position.z - a.mesh.position.z); }
  protected book(cover: number, light: RGB) {
    const g = new T.Group(), leather = new T.MeshStandardMaterial({ color: cover, roughness: 0.6, emissive: cover, emissiveIntensity: 0.25 }), page = new T.MeshBasicMaterial({ color: new T.Color(...light) }), left = new T.Group(), right = new T.Group();
    for (const [h, s] of [[left, -1], [right, 1]] as const) { const c = new T.Mesh(new T.BoxGeometry(0.62, 0.05, 0.86), leather), p = new T.Mesh(new T.BoxGeometry(0.55, 0.07, 0.78), page); c.position.set(s * 0.32, 0, 0); p.position.set(s * 0.29, 0.055, 0); h.add(c, p); h.rotation.z = s * 0.22; g.add(h); } return { g, left, right, page };
  }
  protected beam(s: T.Scene, ink: RGB, wide = 0.5) { const u = { time: { value: 0 }, power: { value: 0 }, ink: { value: new T.Vector3(...ink) } }, geo = new T.PlaneGeometry(1, wide, 1, 1); geo.translate(0.5, 0, 0); const m = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: u, vertexShader: UV_V, fragmentShader: BEAM_F, side: T.DoubleSide, ...GLOW_BLEND })); m.frustumCulled = false; m.renderOrder = 8; s.add(m); return { u, aim: (a: T.Vector3, b: T.Vector3) => { const d = b.clone().sub(a), long = d.length(), x = d.normalize(), z = this.eye.position.clone().sub(a).normalize(), y = z.clone().cross(x).normalize(); z.crossVectors(x, y); m.matrixAutoUpdate = false; m.matrix.makeBasis(x.clone().multiplyScalar(long), y, z).setPosition(a); m.matrixWorldNeedsUpdate = true; } }; }

  /** The Conclave's hall: the circle, its pillars and its six thrones of power. */
  protected hall(s: T.Scene) {
    s.background = new T.Color(0x03050c); s.fog = new T.FogExp2(0x03050c, 0.035); const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!; for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const v = (x + y) % 16 === 0 || (x - y + 64) % 16 === 0, n = ((x * 37 + y * 91) % 13) / 13; g.fillStyle = v ? '#4d6fa0' : `hsl(214 52% ${15 + n * 4}%)`; g.fillRect(x, y, 1, 1); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(26, 26); t.colorSpace = T.SRGBColorSpace; t.magFilter = T.NearestFilter; t.anisotropy = 8; const stone = new T.MeshStandardMaterial({ color: 0x3d5878, roughness: 0.55, metalness: 0.15 }), floor = new T.Mesh(new T.CircleGeometry(26, 48), new T.MeshStandardMaterial({ map: t, roughness: 0.35, metalness: 0.25 })); floor.rotation.x = -Math.PI / 2; s.add(floor);
    const n = 16, shaft = new T.InstancedMesh(new T.CylinderGeometry(0.62, 0.78, 13, 10), stone, n), foot = new T.InstancedMesh(new T.BoxGeometry(2, 0.6, 2), stone, n), M = new T.Matrix4(); for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2; M.setPosition(Math.cos(a) * 12.5, 6.5, Math.sin(a) * 12.5); shaft.setMatrixAt(i, M); M.setPosition(Math.cos(a) * 12.5, 0.3, Math.sin(a) * 12.5); foot.setMatrixAt(i, M); } const wall = new T.Mesh(new T.CylinderGeometry(18, 18, 16, 48, 1, true), new T.MeshStandardMaterial({ color: 0x1b2b44, roughness: 0.9, side: T.BackSide })); wall.position.y = 7; s.add(shaft, foot, wall);
    const u = { time: { value: 0 }, heat: { value: 0 }, lit: { value: 1 }, cold: { value: new T.Vector3(0.05, 0.85, 0.65) }, warm: { value: new T.Vector3(1, 0.66, 0.2) } }, ring = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: u, vertexShader: POS_V, fragmentShader: CIRCLE_F, ...GLOW_BLEND })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; ring.scale.setScalar(4.6); s.add(ring, new T.HemisphereLight(0x4a6fb0, 0x0a0c18, 0.9)); return u;
  }

  // ---- one: the spell -----------------------------------------------------------------------------------
  protected casting() {
    const calm = this.c.calm; this.c.cue('book');
    this.set((s) => {
      const ring = this.hall(s), evil = this.book(0x7a0f16, [1.8, 0.25, 0.15]), mine = this.book(0x2c4aa0, [1.5, 1.15, 0.5]), evilLight = new T.PointLight(0xff3020, 30, 16, 1.6), goldLight = new T.PointLight(0xffc060, 0, 22, 1.4), base = new T.Mesh(new T.CylinderGeometry(0.6, 0.85, 0.7, 8), new T.MeshStandardMaterial({ color: 0x24324a, roughness: 0.5 })); base.position.y = 0.35; s.add(base, evil.g, mine.g, evilLight, goldLight);
      const wiz = [[-4, -4], [4, -4], [-5, 0], [5, 0], [-4, 4], [4, 4]].map(([x, z]) => this.actor(s, 'sorcerer', x, z, 1.75)), mantor = this.actor(s, 'mantor', 6, -5, 3, 0.6), hero = this.actor(s, 'back', 0, 5.6, 1.8, 0.75), beams = wiz.map(() => this.beam(s, [2.4, 0.25, 0.15])), gold = this.beam(s, [2.4, 1.6, 0.5], 1.1), up = this.beam(s, [2.6, 1.7, 0.6], 3), centre = new T.Vector3(0, 1.4, 0), fall = [8.6, 9.1, 9.6, 10.1, 10.6, 11.1], order = [4, 2, 0, 1, 3, 5];
      const keys: Key[] = [[0, [0.6, 1.5, 9.4], [0, 1.5, 0], 46], [3.4, [-1.7, 1.25, 8], [0.1, 1.5, 4.4], 42], [5, [-1.2, 1.2, 7.7], [0, 1.6, 4], 42], [7.6, [0, 7, 11.5], [0, 0.6, 0], 50], [11.4, [-9.4, 3, 4.5], [0, 1.1, -0.6], 50], [12.2, [3.2, 1.2, -1.2], [6, 1.9, -5], 46], [16.4, [3.7, 1.5, -2], [6, 1.8, -5], 40], [17.4, [-4.6, 1.6, 6.6], [0, 1.9, 0], 48], [21, [-2.4, 0.9, 4.4], [0, 2.9, 0], 54]];
      this.say([`${this.c.name} opens the Book of Magic.`], null); this.skip = null;
      return (t) => {
        this.fly(keys, t); const swell = span(t, 17, 20.6), heat = span(t, 5.2, 8); ring.time.value = calm ? 2 : t; ring.heat.value = heat; ring.lit.value = 1 - span(t, 19.4, 21);
        const y = 1.25 + Math.sin(t * 1.6) * 0.06 + swell * 2.1; evil.g.position.set(0, y, 0); evil.g.rotation.y = t * (0.3 + swell * 9); evil.g.scale.setScalar(1.25 * (1 - span(t, 20.4, 21.1))); evilLight.position.set(0, y + 0.5, 0); evilLight.intensity = 34 * (1 + swell * 2) * (calm ? 1 : 0.9 + 0.1 * Math.sin(t * 13)); centre.set(0, y + 0.1, 0);
        const lift = span(t, 1, 3.2); mine.g.position.set(0.02, 1.0 + lift * 1.05 + (calm ? 0 : Math.sin(t * 2) * 0.03), 5.2); mine.g.rotation.set(0.5, 0, 0); mine.g.scale.setScalar(0.55 * span(t, 0.6, 1.4) * (1 - span(t, 20, 20.8))); goldLight.position.set(0, 2.4, 5); goldLight.intensity = 14 * lift * (1 + heat * 0.8);
        wiz.forEach((w, i) => { const k = order.indexOf(i), end = fall[k], b = span(t, end, end + 1.1); w.u.burn.value = b * 1.05; w.u.glow.value.set(0.5, 0.06, 0.03).multiplyScalar(1 - heat).add(HOT.clone().multiplyScalar(span(t, end - 0.4, end))); w.mesh.position.x = w.x + (calm ? 0 : Math.sin(t * 40) * 0.03 * span(t, end - 0.6, end) * (1 - b)); w.mesh.visible = b < 1; this.face(w); beams[i].u.time.value = t + i; beams[i].u.power.value = (0.5 + 0.2 * Math.sin(t * 3 + i)) * (1 - span(t, end - 0.2, end + 0.2)); beams[i].aim(new T.Vector3(w.x * 0.93, 1.25, w.z * 0.93), centre); this.once(t, end, 'w' + i, () => { this.c.cue('burn'); this.fx.shape({ kind: 'column', x: w.x, y: 1.6, z: w.z, size: 2, wide: 0.4, life: 1200, color: [0.9, 0.45, 0.12], lie: 'stand' }); this.fx.sparks(90, () => ({ x: w.x + (Math.random() - 0.5) * 0.9, y: Math.random() * 1.6, z: w.z, vx: (Math.random() - 0.5) * 1.2, vy: 0.8 + Math.random() * 2.2, vz: (Math.random() - 0.5) * 1.2, age: -Math.random() * 0.6, life: 1.5, c0: [3, 1.4, 0.3], c1: [0.6, 0.08, 0.02], s0: 0.05, round: 1 })); this.shake = 0.07; }); });
        gold.u.time.value = t; gold.u.power.value = span(t, 4.6, 5.4) * (1 - span(t, 19.6, 20.6)); gold.aim(new T.Vector3(0, 2.1, 5.2), centre); up.u.time.value = t * 0.6; up.u.power.value = span(t, 5, 6) * 0.35 * (1 - swell); up.aim(new T.Vector3(0, 0, 4.9), new T.Vector3(0, 12, 4.9)); hero.u.glow.value.set(0.5, 0.35, 0.12).multiplyScalar(lift); this.face(hero);
        // Mantor flickers and vanishes
        const f = span(t, 13.2, 16.2), pulse = calm ? 1 - f : clamp(1 - f * (0.65 + 0.35 * Math.sin(t * 13)) - span(t, 15.5, 16.3)); mantor.u.ghost.value = pulse; mantor.u.lift.value = 0.6 + f * 1.4; mantor.u.glow.value.set(0.5, 0.05, 0.04).multiplyScalar(1 - f).add(new T.Vector3(0.3, 0.5, 1).multiplyScalar(f)); mantor.mesh.scale.set(1 - f * 0.35, 1 + f * 0.3, 1); mantor.mesh.visible = pulse > 0.02; mantor.mesh.position.y = calm ? 0 : f * 0.4; this.face(mantor);
        this.once(t, 0.1, 'a', () => {}); this.once(t, 4.4, 'b', () => { this.say(['“Destruct!”'], null, { big: true }); this.c.cue('ignite'); this.shake = 0.12; this.fx.shape({ kind: 'star', x: 0, y: 2.1, z: 5.1, size: 1, life: 900, color: [1.4, 0.9, 0.35] }); });
        this.once(t, 6, 'c', () => { this.say([], null); for (let i = 0; i < 3; i++) this.fx.shape({ kind: 'ring', x: 0, y: 0.1, z: 0, size: 9, life: 1800, delay: i * 260, color: [0.8, 0.5, 0.15], lie: 'ground' }); }); this.once(t, 12.4, 'd', () => this.c.cue('mantor')); this.once(t, 13.4, 'e', () => this.say(['Mantor flickers and vanishes.'], null));
        this.once(t, 15.9, 'm', () => { this.fx.shape({ kind: 'rays', x: 6, y: 1.8, z: -5, size: 2.4, life: 1500, color: [0.25, 0.4, 0.9] }); this.fx.sparks(160, () => ({ x: 6 + (Math.random() - 0.5) * 1.6, y: Math.random() * 3, z: -5 + (Math.random() - 0.5), vx: -1.5 + (Math.random() - 0.5), vy: 0.6 + Math.random(), vz: 1.2 + (Math.random() - 0.5), life: 2.6, to: { x: 0, y: 2.6, z: 0 }, pull: 0.05, drag: 0.4, c0: [1, 1.5, 3], c1: [2.6, 0.5, 0.2], s0: 0.05, round: 1 })); });
        this.once(t, 17, 'f', () => { this.c.cue('swallow'); this.say(['Your Book of Magic and the Evil Book in the circle both vanish into nothing.'], null); this.fx.sparks(420, () => { const a = Math.random() * 6.3, r = 4 + Math.random() * 5; return { x: Math.cos(a) * r, y: Math.random() * 3, z: Math.sin(a) * r, vx: -Math.sin(a) * 3, vz: Math.cos(a) * 3, age: -Math.random() * 2.2, life: 1.9, to: { x: 0, y: 3, z: 0 }, pull: 0.06, drag: 0.5, c0: [2.4, 1.4, 0.5], c1: [2.8, 0.3, 0.2], s0: 0.05, round: 1 }; }); }); if (t > 17 && t < 20.8) this.shake = Math.max(this.shake, 0.09 * swell);
        this.flash(t < 20.4 ? 0 : t < 21.2 ? span(t, 20.4, 21.1) : 1); this.once(t, 20.4, 'g', () => { this.c.cue('silence'); this.say([], null); }); this.once(t, 22.2, 'h', () => this.morle());
      };
    });
  }
  // ---- two: Morle ------------------------------------------------------------------------------------------
  protected morle() {
    let gone = 0; const calm = this.c.calm;
    this.set((s) => {
      const ring = this.hall(s); ring.lit.value = 0.12; const hero = this.actor(s, 'hero', -0.7, 2, 1.8, 0.6), m = this.actor(s, 'morle', 0.95, 1.7, 1.8, 0.8), blue = new T.PointLight(0x7fb0ff, 0, 14, 1.4), up = this.beam(s, [0.5, 1.1, 2.6], 2.2); blue.position.set(0.9, 1.6, 2.4); s.add(blue);
      return (t) => {
        this.fly([[0, [0, 1.5, 9], [0.1, 1.1, 1.6], 42], [9, [0.2, 1.35, this.eye.aspect < 0.7 ? 8.6 : 6.4], [0.15, 1.1, 1.6], 40]], t); this.flash(1 - span(t, 0, 2.4)); const q = span(t, 2.6, 4.4), out = gone ? span(t, gone + 0.6, gone + 3) : 0; m.u.ghost.value = q * (1 - out); m.u.burn.value = 0; m.u.glow.value.set(0.1, 0.25, 0.7).multiplyScalar(1.4 - q); hero.u.glow.value.set(0.05, 0.1, 0.25).multiplyScalar(q); hero.u.ghost.value = 1 - out; up.u.time.value = t; up.u.power.value = Math.sin(clamp((t - 2.4) / 2.4) * Math.PI) * 0.9 + out * (1 - out) * 4; up.aim(new T.Vector3(gone ? 0.1 : 0.95, 0, 1.7), new T.Vector3(gone ? 0.1 : 0.95, 10, 1.7)); blue.intensity = 16 * q + 60 * out * (1 - out); this.face(hero); this.face(m);
        this.once(t, 2.4, 'a', () => { this.c.cue('morle'); this.fx.sparks(120, () => ({ x: 0.95 + (Math.random() - 0.5) * 1.2, y: Math.random() * 0.3, z: 1.7 + (Math.random() - 0.5) * 0.6, vy: 0.8 + Math.random() * 1.8, age: -Math.random() * 1.2, life: 1.4, c0: [0.8, 1.5, 3], c1: [0.1, 0.2, 0.9], s0: 0.07, round: 1 })); });
        this.once(t, 4.2, 'b', () => this.read([{ who: 'Morle the Magician', lines: ['“Now that the sorcerers are gone, I have enough power to teleport us to Redstone Castle.”'] }, { lines: ['With a swift gesture, the Conclave fades away and darkness swallows you.'], on: () => { gone = performance.now() / 1000 - this.began; this.c.cue('fade'); if (!calm) for (let i = 0; i < 5; i++) this.fx.shape({ kind: 'ring', x: 0.1, y: 0.1 + i * 0.4, z: 1.8, size: 1.8, life: 1300, delay: i * 130, color: [0.6, 1.2, 2.8], lie: 'ground' }); } }], () => this.castle())); if (gone) this.flash(span(t, gone + 1.8, gone + 3.8), '#000');
      };
    });
  }
  // ---- three: Redstone Castle ---------------------------------------------------------------------------------
  protected castle() {
    let shot = 0, since = 0; const calm = this.c.calm, to = (n: number) => { shot = n; since = performance.now() / 1000; };
    this.set((s) => {
      // a painting keeps its own colours; if it does not come, the original's picture stands in
      const narrow = this.eye.aspect < 0.8, home = narrow ? HOME.tall : HOME.wide, W0 = home.wide, H0 = home.high; this.gl.toneMapping = T.NoToneMapping; s.background = new T.Color(0x2f7fd0); this.bloom.strength = 0.12;
      const m = new T.Mesh(new T.PlaneGeometry(W0, H0), new T.MeshBasicMaterial({ toneMapped: false })), hang = (tex: T.Texture) => { tex.colorSpace = T.SRGBColorSpace; const q = m.material as T.MeshBasicMaterial; q.map = tex; q.needsUpdate = true; s.add(m); }; new T.TextureLoader().load(`art/ending-${narrow ? 'tall' : 'wide'}.webp`, hang, undefined, () => new T.TextureLoader().load(winArt, hang)); const see = home.see, at = { ...see[0] };
      const ink: RGB[] = [[1.3, 0.25, 0.2], [1.4, 1.05, 0.25], [0.3, 0.6, 1.4], [0.4, 1.1, 0.4], [1.4, 1.35, 1.2]]; let next = 0;
      return (t, dt) => {
        const a = this.eye.aspect, v = shot === 1 && innerHeight < 480 ? { ...see[1], y: see[1].y - 1.2, w: see[1].w * 1.35 } : see[shot], // on a phone on its side the words need more than half the height, so Mesron's face goes up
          drift = calm ? 0 : Math.min(1, (performance.now() / 1000 - since) / 14), W = v.w * (1 - drift * 0.07) * (shot === 3 ? 1 : 1), k = calm ? 1 : 1 - Math.exp(-dt * 1.1); at.x += (v.x - at.x) * k; at.y += (v.y - at.y) * k; at.w += (W - at.w) * k; const h = Math.min(at.w / a, H0), w = h * a, hh = w > W0 ? W0 / a : h, ww = hh * a; this.eye.fov = 40; const z = hh / 2 / Math.tan((20 * Math.PI) / 180), cx = clamp(at.x, (ww - W0) / 2, (W0 - ww) / 2), cy = clamp(at.y, (hh - H0) / 2, (H0 - hh) / 2); this.eye.position.set(cx, cy, z); this.eye.updateProjectionMatrix(); this.eye.lookAt(cx, cy, 0);
        if (!calm && (next -= dt) < 0 && shot >= 1) { next = 0.09; const e = z * 0.55; this.fx.sparks(shot === 3 ? 7 : 3, () => { const c = ink[(Math.random() * 5) | 0]; return { x: cx + (Math.random() - 0.5) * ww, y: cy + hh * 0.36, z: Math.random() * e, vx: (Math.random() - 0.5) * 0.8, vy: -0.4 - Math.random() * 0.5, drag: 0.3, g: 0.35, life: 5, c0: c, c1: c, s0: 0.035 * z ** 0.4, s1: 0.03 * z ** 0.4, solid: 1 }; }); }
        this.flash(1 - span(t, 0.6, 3.4), t < 0.7 ? '#000' : '#fffdf0'); this.once(t, 0.6, 'x', () => this.c.cue('crowd'));
        this.once(t, 2.6, 'a', () => { const n = this.c.name; this.read([
          { lines: ['In a flash, daylight returns. You stand outside beneath an open sky, with Mesron and Morle before you.', 'Behind them rise the spires of Redstone Castle, and a cheering crowd stretches all the way to the horizon.'], on: () => to(0) },
          { lines: ['Mesron raises his hands for silence and speaks:'], on: () => to(1) },
          { who: 'Mesron', lines: ['“Only a short time ago, all hope seemed lost. The Book of Evil Magic threatened everything we hold dear.', `Yet in our darkest hour, the noble ${n} stepped forward to face the invincible.”`], on: () => to(1) },
          { who: 'Mesron', lines: ['“The road was fraught with peril across a strange and forbidding world…”'], on: () => to(2) },
          { big: true, low: true, lines: [`“${n}, for valour, wisdom and generosity, I hereby name you`, `Count of Questron and Baron ${n} of Landor.”`], on: () => { to(3); this.c.cue('fanfare'); this.bloom.strength = 0.25; for (let i = 0; i < 5; i++) this.fx.shape({ kind: 'star', x: -5 + i * 2.5, y: 3 - (i % 2) * 1.2, z: 1, size: 1.4, life: 1100, delay: 200 + i * 330, color: ink[i] }); } },
          { lines: ['“Congratulations once again. You have succeeded beyond measure. Your people await you.”'], on: () => to(3) },
        ], () => this.night()); });
      };
    });
  }
  // ---- four: hundreds of years later -----------------------------------------------------------------------------
  protected night() {
    const calm = this.c.calm; this.gl.toneMapping = T.ACESFilmicToneMapping; this.bloom.strength = 0.4; this.c.cue('night'); let reveal = 0, shut = 0;
    this.set((s) => {
      s.background = new T.Color(0x0b1028); s.fog = new T.FogExp2(0x141a3a, 0.045); s.add(new T.HemisphereLight(0x5a6fc0, 0x1a1420, 1.1)); const moon = new T.DirectionalLight(0xb8c8ff, 1.6); moon.position.set(-6, 8, -8); s.add(moon); const disc = new T.Mesh(new T.CircleGeometry(2.6, 40), new T.MeshBasicMaterial({ color: new T.Color(1.5, 1.5, 1.35), fog: false })); disc.position.set(-9, 9, -30); s.add(disc);
      const stars = new T.BufferGeometry(), sp: number[] = []; for (let i = 0; i < 700; i++) { const a = Math.random() * Math.PI, e = Math.random() * 1.2 + 0.05; sp.push(-Math.cos(a) * Math.cos(e) * 60, Math.sin(e) * 60, -Math.sin(a) * Math.cos(e) * 60); } stars.setAttribute('position', new T.Float32BufferAttribute(sp, 3)); s.add(new T.Points(stars, new T.PointsMaterial({ color: 0xdfe6ff, size: 0.16, fog: false })));
      const land = new T.PlaneGeometry(60, 60, 60, 60); land.rotateX(-Math.PI / 2); const pos = land.attributes.position as T.BufferAttribute; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i); pos.setY(i, (Math.sin(x * 0.4) * Math.cos(z * 0.33) * 0.5 + Math.sin(x * 1.3 + z) * 0.08) * clamp((Math.hypot(x, z) - 3) / 6)); } land.computeVertexNormals(); s.add(new T.Mesh(land, new T.MeshStandardMaterial({ color: 0x2f4630, roughness: 1, flatShading: true })));
      const stone = new T.MeshStandardMaterial({ color: 0x67708a, roughness: 0.9, flatShading: true }), block = (x: number, y: number, z: number, w: number, h: number, d: number, r = 0) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), stone); m.position.set(x, y + h / 2, z); m.rotation.set(r * 0.3, r, r * 0.5); s.add(m); }; for (const [x, z, h] of [[-3.6, -2.4, 3.2], [-1.3, -3.4, 3.6], [1.3, -3.4, 3.6], [3.5, -2.2, 1.5], [4.4, 0.6, 2.2], [-4.6, 0.8, 1]]) { for (let y = 0; y < h; y += 0.6) block(x + (Math.random() - 0.5) * 0.06, y, z, 0.72, 0.58, 0.72, (Math.random() - 0.5) * 0.12); block(x, -0.1, z, 1.1, 0.25, 1.1); } block(0, 3.6, -3.4, 3.8, 0.55, 0.85); for (let i = 0; i < 14; i++) block((Math.random() - 0.5) * 9, -0.12, -1 - Math.random() * 3, 0.3 + Math.random() * 0.6, 0.3 + Math.random() * 0.3, 0.4, Math.random() * 3);
      const slim = this.eye.aspect < 0.7, home = slim ? 1.5 : 2.6, look = (p: '' | '.step' | '.pass' | '.other' | '.kneel', flip = false) => { const m = child.mesh.material as T.MeshBasicMaterial, to = this.pics['child' + p] ?? this.pics.child; if (m.map !== to) m.map = to; child.mesh.scale.x = flip ? -1 : 1; }, gait = (x: number) => (['.step', '.pass', '.other', '.pass'] as const)[Math.floor(x) & 3]; let from = home;
      const child = this.actor(s, 'child', home, 1.3, 1.05, 0.5), bk = this.book(0x5a0c12, [2.6, 0.3, 0.15]), red = new T.PointLight(0xff2a1a, 0, 9, 1.4); bk.g.position.set(-0.4, 0.12, 0.2); bk.g.rotation.set(0.15, 0.5, 0.1); red.position.set(-0.4, 0.8, 0.3); s.add(bk.g, red); let next = 0;
      return (t, dt) => {
        const r = reveal ? t - reveal : 0, open = span(r, 1.6, 3.4); this.fly(reveal ? [[reveal, [0.6, 1.9, 7.4], [0, 1.1, -1], 46], [reveal + 5, slim ? [0.1, 1.25, 5.4] : [0, 0.95, 3.1], slim ? [0.22, 0.2, 0] : [0.15, 0.5, 0], 42]] : [[0, [1.8, 5.5, 12], [0, 3.4, -2], 50], [16, [0.6, 1.9, 7.4], [0, 1.1, -1], 46]], t);
        // the child runs to and fro, then sees the book, walks up to it and kneels to touch it
        const walk = reveal ? clamp(r / 1.6) : 0, way = Math.cos(t * 0.7); if (!reveal) from = home + (calm ? 0 : Math.sin(t * 0.7) * 0.5); child.mesh.position.set(from + (0.78 - from) * walk, 0, 1.3 - walk * 0.7); this.face(child);
        if (reveal) look(walk < 1 ? gait(t * 8) : r < 1.9 ? '' : '.kneel'); else if (calm || Math.abs(way) < 0.4) look(''); else look(gait(t * 6), way > 0); child.u.glow.value.set(1, 0.12, 0.06).multiplyScalar(open * 0.9); bk.left.rotation.z = -0.22 - (1 - open) * 1.25; bk.right.rotation.z = 0.22 + (1 - open) * 1.25; (bk.page.color as T.Color).setRGB(0.1 + 2.6 * open, 0.05 + 0.25 * open, 0.05 + 0.1 * open); red.intensity = 26 * open * (calm ? 1 : 0.85 + 0.15 * Math.sin(t * 8));
        if (open > 0 && !calm && (next -= dt) < 0) { next = 0.05; this.fx.sparks(3, () => ({ x: -0.4 + (Math.random() - 0.5) * 0.7, y: 0.25, z: 0.2 + (Math.random() - 0.5) * 0.5, vx: (Math.random() - 0.5) * 0.3, vy: 0.5 + Math.random() * 0.9, vz: 0, life: 1.8, c0: [2.8, 0.5, 0.2], c1: [0.5, 0.02, 0.05], s0: 0.05, round: 1 })); } if (!reveal && !calm && (next -= dt) < 0) { next = 0.3; this.fx.sparks(1, () => ({ x: (Math.random() - 0.5) * 8, y: 0.3 + Math.random() * 1.4, z: (Math.random() - 0.5) * 4, vx: (Math.random() - 0.5) * 0.4, vy: 0.1, vz: 0, life: 3, c0: [1.2, 1.6, 0.4], c1: [0.2, 0.4, 0], s0: 0.05, round: 1 })); }
        this.flash(shut ? span(t, shut, shut + 1.6) : 1 - span(t, 0, 2.6), '#000');
        this.once(t, 2.4, 'a', () => this.read([{ lines: ['With Mantor and the Book of Evil Magic gone at last, Landor and Questron were safe once more.'] }, { lines: [`For centuries to come, people would tell stories of ${this.c.name}’s legendary deeds.`] }, { lines: ['Then one day, while a young child was playing among ancient dungeon ruins…'], on: () => { reveal = performance.now() / 1000 - this.began; } }], () => { shut = performance.now() / 1000 - this.began; }));
        if (reveal) this.once(t, reveal + 1.6, 'b', () => this.c.cue('omen')); if (shut) this.once(t, shut + 1.9, 'c', () => this.last_());
      };
    });
  }
  protected last_() {
    this.c.cue('end'); this.act = null; this.say(['The story will continue in', 'The Second Book of Landor'], () => this.record(), { big: true });
  }
  protected record() {
    const w = this.words, box = document.createElement('div'), h = document.createElement('h2'), dl = document.createElement('dl'), row = document.createElement('div'), note = document.createElement('p'); w.className = 'words roll on'; h.textContent = `Baron ${this.c.name} of Landor`; for (const [a, b] of this.c.record) { const d = document.createElement('div'), x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = a; y.textContent = b; d.append(x, y); dl.append(d); } row.className = 'row'; for (const [l, k] of [['Keep exploring Landor', 'walk'], ['Title screen', 'title']] as const) { const b = document.createElement('button'); b.type = 'button'; b.className = `btn ${k === 'walk' ? 'main' : ''}`; b.dataset.choice = k; b.textContent = l; b.onclick = () => this.close(k); row.append(b); } note.className = 'fine'; note.textContent = 'The Book of Landor is a remake of Questron II, made by Westwood Associates for Strategic Simulations, Inc., 1988.'; box.append(h, dl, row, note); w.replaceChildren(box); (row.firstChild as HTMLElement).focus({ preventScroll: true });
  }
  protected close(k: 'walk' | 'title') { this.over = true; removeEventListener('keydown', this.onKey, true); removeEventListener('resize', this.wind); this.box.remove(); this.comp.dispose(); this.gl.dispose(); this.gl.forceContextLoss(); this.c.done(k); }
  /** For play-testing: go straight to a part. */
  jump(k: 'morle' | 'castle' | 'night') { this.say([], null); this[k](); }
}
/** The ending's painting (web/art/ending-<wide|tall>.webp, taken in by tools/ending.py), hung in the scene at this size, and what the camera
 *  looks at in it: the spires, Mesron, the crowd, all of it. A narrow screen gets the tall one. */
interface Hung { wide: number; high: number; see: { x: number; y: number; w: number }[] }
const HOME: { wide: Hung; tall: Hung } = { wide: { wide: 16, high: 9, see: [{ x: 1.6, y: 2.6, w: 7.4 }, { x: 0.35, y: -0.9, w: 9.4 }, { x: -4.6, y: 0.2, w: 7 }, { x: 0.35, y: 0, w: 16 }] },
  tall: { wide: 10, high: 15, see: [{ x: 1.1, y: 3, w: 5.2 }, { x: 0, y: -0.2, w: 5 }, { x: -3.4, y: 0.8, w: 4.6 }, { x: 0, y: 0, w: 10 }] } };
const HOT = new T.Vector3(1.6, 0.8, 0.25);
