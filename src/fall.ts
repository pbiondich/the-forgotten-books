// The Baron's fall through the void, in the opening. Paul's painting of the Baron is one still figure; the game does the falling.
// The figure is a flat cut-out: only the cloak blows. Never bend it near the face, and tip it only a little: any relief there stretches
// the chin and jaw as it turns (Paul saw it at once). It sinks away from the camera and rolls, and what
// a Baron loses rushes up past it: feathers, coins, a piece of armour and, when Mesron speaks of titles, the crown. It is drawn into a
// texture, so that the opening can break it into pixels like any other painting. INVENTED. Pictures: tools/fall.py.
import * as T from 'three';
import { NOISE } from './mason.ts';

export const FALL_ART = ['art/prologue-baron.webp', 'art/prologue-lost.webp'];
const FIGURE_V = `varying vec2 at; uniform float time, blow; void main() { at = uv; vec3 p = position; float side = abs(p.x + .03), cloth = smoothstep(.3, .66, side) + smoothstep(-.06, -.36, p.y) * smoothstep(.13, .42, side);
  float wave = sin(side * 10. - time * 6.5 + p.y * 5.) + .5 * sin(side * 17. - time * 9.7 - p.y * 8. + p.x * 3.); p.xy += normalize(p.xy + vec2(.03, -.1)) * wave * cloth * .016 * blow; p.z += wave * cloth * .05 * blow - cloth * .12;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`;
const FIGURE_F = 'varying vec2 at; uniform sampler2D pic; uniform float lit; void main() { vec4 c = texture2D(pic, at); gl_FragColor = vec4(c.rgb * lit * mix(.82, 1.08, at.y), c.a); }';
const PIECE_V = 'varying vec2 at; uniform vec4 cut; void main() { at = cut.xy + uv * cut.zw; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const PIECE_F = 'varying vec2 at; uniform sampler2D pic; uniform float show, lit; void main() { vec4 c = texture2D(pic, at); gl_FragColor = vec4(c.rgb * lit, c.a * show); }';
// gold dust, drawn out by the speed: it streams past from the depths, which is what makes the stillness a fall
const DUST_V = `attribute vec4 seed; varying float show; varying vec3 ink; varying float over; uniform float time, rush; void main() { float z = fract(seed.z + time * (.1 + seed.w * .09)), far = -11. + 11.4 * z; vec2 out_ = seed.xy, side = normalize(vec2(-out_.y, out_.x)); vec3 p = vec3(out_ + side * position.x * .0065, far - position.y * (.08 + .3 * rush));
  show = smoothstep(0., .35, z) * (.25 + .75 * seed.w); over = position.x; ink = mix(vec3(1., .68, .28), vec3(.55, .5, 1.), step(.72, fract(seed.w * 7.3))); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`;
const DUST_F = 'varying float show; varying vec3 ink; varying float over; void main() { gl_FragColor = vec4(ink * show * (1. - abs(over)) * .8, 1.); }';
const DEEP_F = `varying vec2 at; uniform float time; uniform vec3 mid; ${NOISE} void main() { vec2 v = (at - mid.xy) * vec2(mid.z, 1.); float r = length(v); vec2 way = v / (r + .001); float n = noise2(way * 2.2 + vec2(9. + .55 / (r + .06) + time * .55, 4.)) * noise2(way * 4. + vec2(3., 30. + .9 / (r + .06) + time * .8)); gl_FragColor = vec4(vec3(.16, .13, .34) * n * smoothstep(.05, .5, r) * .75 + vec3(.05, .06, .13) * exp(-r * r * 9.), 1.); }`;

export interface FallWay { /** How far below us the Baron is. */ deep: number; /** How much is torn loose, 0 to 1. */ lost: number; /** Seconds since the crown left for good, or a negative number. */ crown: number; /** Drawn in large squares: turn less, so that the face stays a face. */ steady: boolean; /** The fall is over: hold the figure upright. */ still: boolean; /** The window is short, as on a phone on its side, and the words take the lower half. */ low: boolean; calm: boolean }

export class Fall {
  readonly target = new T.WebGLRenderTarget(8, 8, { samples: 4, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter });
  private scene = new T.Scene(); private eye = new T.PerspectiveCamera(40, 1, 0.05, 40); private time = 0; private deep = 1.7; private loose = 0; private upright = 0; private sway = 1;
  private figure: T.Mesh; private crown: T.Mesh; private bits: { m: T.Mesh; angle: number; out: number; size: number; every: number; from: number; spin: T.Vector3 }[] = []; private u: Record<string, { value: number }>; private mid = { value: new T.Vector3(0.5, 0.5, 1) };
  /** Where the middle of the figure is, from the top of the window. */ private level = 0.42;
  constructor() {
    const load = new T.TextureLoader(), [baron, lost] = FALL_ART.map((f) => { const t = load.load(f); t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; return t; }); this.u = { time: { value: 0 }, blow: { value: 1 }, rush: { value: 1 }, lit: { value: 1 } };
    const glass = { transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide, toneMapped: false } as const, add = (m: T.Mesh, order = 1) => { m.frustumCulled = false; m.renderOrder = order; this.scene.add(m); return m; };
    add(new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { time: this.u.time, mid: this.mid }, vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: DEEP_F, depthTest: false, depthWrite: false, toneMapped: false })), -2);
    const n = 100, seed = new Float32Array(n * 16), corner = new Float32Array(n * 12), index: number[] = [], roll = dice(5); for (let i = 0; i < n; i++) { const a = roll() * 6.283, r = 0.35 + roll() * 2.1, s = [Math.cos(a) * r, Math.sin(a) * r, roll(), roll()]; [[-1, 0], [1, 0], [1, 1], [-1, 1]].forEach(([x, y], k) => { seed.set(s, (i * 4 + k) * 4); corner.set([x, y, 0], (i * 4 + k) * 3); }); const o = i * 4; index.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    const dust = new T.BufferGeometry(); dust.setAttribute('position', new T.BufferAttribute(corner, 3)); dust.setAttribute('seed', new T.BufferAttribute(seed, 4)); dust.setIndex(index); add(new T.Mesh(dust, new T.ShaderMaterial({ uniforms: { time: this.u.time, rush: this.u.rush }, vertexShader: DUST_V, fragmentShader: DUST_F, ...glass, blending: T.AdditiveBlending })), -1);
    this.figure = add(new T.Mesh(new T.PlaneGeometry(903 / 686, 1, 60, 44), new T.ShaderMaterial({ uniforms: { pic: { value: baron }, ...this.u }, vertexShader: FIGURE_V, fragmentShader: FIGURE_F, ...glass })));
    const piece = (cut: [number, number, number, number]) => add(new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ uniforms: { pic: { value: lost }, cut: { value: new T.Vector4(...cut) }, show: { value: 0 }, lit: { value: 1 } }, vertexShader: PIECE_V, fragmentShader: PIECE_F, ...glass }))), q = 1 / 3;
    this.crown = piece([0, q, 0.5, 2 * q]); const kinds: { cut: [number, number, number, number]; size: number }[] = [...[0, 1, 2, 3].map((i) => ({ cut: [i / 4, 0, 0.25, q] as [number, number, number, number], size: 0.15 })), { cut: [0.5, q, 0.25, q], size: 0.085 }, { cut: [0.75, q, 0.25, q], size: 0.085 }, { cut: [0.5, 2 * q, 0.25, q], size: 0.24 }, { cut: [0.75, 2 * q, 0.25, q], size: 0.24 }];
    [0, 4, 1, 5, 2, 0, 4, 6, 3, 5, 1, 7, 4, 2, 0, 5, 3, 4].forEach((k, i) => this.bits.push({ m: piece(kinds[k].cut), angle: i * 2.4 + roll(), out: 0.3 + roll() * 0.34, size: kinds[k].size * (0.85 + roll() * 0.4), every: 3.4 + roll() * 2.8 + (k > 5 ? 1.5 : 0), from: roll(), spin: new T.Vector3(roll() * 2 - 1, roll() * 2 - 1, roll() * 2 - 1).multiplyScalar(k > 3 && k < 6 ? 4.5 : 2) }));
  }
  /** The figure's height and the place of its middle (from the top), in parts of the window. */
  get stance() { return { h: 1 / (2 * Math.tan((this.eye.fov * Math.PI) / 360) * this.deep), y: this.level, deep: this.deep }; }
  draw(gl: T.WebGLRenderer, dt: number, w: number, h: number, way: FallWay) {
    if (this.target.width !== w || this.target.height !== h) this.target.setSize(w, h);
    const shape = w / h; this.level = way.low ? 0.27 : shape < 0.9 ? 0.35 : 0.42; this.eye.aspect = shape; this.eye.fov = (Math.atan(Math.max(way.low ? 0.5 : 0.364, 0.33 / shape)) * 360) / Math.PI; this.eye.setViewOffset(w, h, 0, (0.5 - this.level) * h, w, h); this.mid.value.set(0.5, 1 - this.level, shape);
    const calm = way.calm; if (calm) { this.time = 5; this.deep = way.deep; this.loose = way.lost; } else { this.time += dt; this.deep += (way.deep - this.deep) * (1 - Math.exp(-dt / 3)); this.loose += (way.lost - this.loose) * (1 - Math.exp(-dt / 0.7)); } this.upright += ((way.still ? 1 : 0) - this.upright) * (calm ? 1 : 1 - Math.exp(-dt / 0.35));
    this.sway += ((way.steady ? 0.35 : 1) - this.sway) * (calm ? 1 : 1 - Math.exp(-dt / 0.8)); const t = this.time, free = 1 - this.upright, turn = free * this.sway; this.u.time.value = t; this.u.rush.value = calm ? 0.15 : 1; this.u.lit.value = Math.min(1.15, 1.42 - this.deep * 0.11);
    const f = this.figure; f.position.set(Math.sin(t * 0.53) * 0.1 * free, Math.sin(t * 0.71 + 1) * 0.05 * free, -this.deep); f.rotation.set((0.03 + Math.sin(t * 0.47) * 0.1) * turn, Math.sin(t * 0.39 + 0.6) * 0.15 * turn, (Math.sin(t * 0.31 - 0.5) * 0.5 + Math.sin(t * 0.83) * 0.06) * turn, 'ZYX');
    // the crown slips off the fingertips, hangs just out of reach, and at last is gone past us
    const slip = 1 - Math.exp(-t / 6), gone = way.crown < 0 ? 0 : Math.min(1, way.crown / 3.4) ** 2.2, c = this.crown, at = new T.Vector3(-0.36 - 0.02 * slip, 0.2 + 0.2 * slip, 0.3 + 0.3 * slip).applyEuler(f.rotation).add(f.position); at.lerp(new T.Vector3(0.1, 0.32, 0.12), gone); c.position.copy(at); c.scale.setScalar(0.27); c.rotation.set(Math.sin(t * 0.9) * 0.35 - gone * 1.2, Math.sin(t * 0.7) * 0.5, 0.25 + t * 0.12 + gone * 2.4); (c.material as T.ShaderMaterial).uniforms.show.value = free * near(-at.z);
    // nothing loose is seen in front of the face
    const face = new T.Vector3(-0.045, 0.34, 0).applyEuler(f.rotation).add(f.position), clear = (p: T.Vector3) => Math.max(0, Math.min(1, (Math.hypot(p.x / -p.z - face.x / -face.z, p.y / -p.z - face.y / -face.z) * this.deep - 0.17) / 0.09));
    for (const b of this.bits) { const i = this.bits.indexOf(b), q = (t / b.every + b.from) % 1, go = q ** 1.7, z = -this.deep + 0.1 + (this.deep + 0.05) * go, r = b.out * (0.75 + 0.6 * q), a = b.angle + t * 0.05 + Math.floor(t / b.every + b.from) * 1.9, u = (b.m.material as T.ShaderMaterial).uniforms; b.m.position.set(Math.cos(a) * r * 1.2, Math.sin(a) * r * 0.8 + 0.18 * q, z); b.m.scale.setScalar(b.size); b.m.rotation.set(b.spin.x * t + i, b.spin.y * t + i * 2, b.spin.z * t); u.show.value = Math.min(1, q * 7) * near(-z) * clear(b.m.position) * Math.max(0, Math.min(1, this.loose * this.bits.length - i)); u.lit.value = 0.75 + 0.45 * go; b.m.visible = u.show.value > 0.01; }
    // what is further away is painted first
    [f, c, ...this.bits.map((b) => b.m)].sort((x, y) => x.position.z - y.position.z).forEach((m, i) => { m.renderOrder = i + 1; });
    gl.setRenderTarget(this.target); gl.render(this.scene, this.eye); gl.setRenderTarget(null);
  }
  dispose() { this.target.dispose(); this.scene.traverse((o) => { const m = o as T.Mesh; if (m.isMesh) { m.geometry.dispose(); const s = m.material as T.ShaderMaterial; (s.uniforms.pic?.value as T.Texture | undefined)?.dispose(); s.dispose(); } }); }
}
/** Fades what comes too close to the camera, so that nothing pops out of sight. */ const near = (d: number) => Math.max(0, Math.min(1, (d - 0.12) / 0.3));
const dice = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
