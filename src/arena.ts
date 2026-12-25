// Places to fight in that are not on any map: a tomb, a throne room and a dungeon hall. All invented.
// The floor is level at 0 and the fighters stand around 0.5, 0.5; the camera looks north.
import * as T from 'three';
import { NOISE, Mason, brick, loop, step, swatch, type Stuff } from './mason.ts';
import { clamp, hash } from './redraw.ts';

export type SetKind = 'tomb' | 'throne' | 'dungeon';
type C3 = [number, number, number];
interface Look { wall: string[]; floor: string[]; roof: string[]; sun: C3; sky: C3; under: C3; bright: number; fire: C3; haze: C3; cloth: number }
const LOOKS: Record<SetKind, Look> = {
  tomb: { wall: ['2c3340', '3c4552', '4e5866', '626d7a', '7a8590'], floor: ['262b36', '333a46', '434b58', '565f6c'], roof: ['3a4a44', '4b5e56', '5f766b', '78907f'], sun: [0.55, 0.72, 1], sky: [0.34, 0.46, 0.66], under: [0.16, 0.2, 0.26], bright: 1.5, fire: [0.35, 1, 0.75], haze: [0.03, 0.055, 0.07], cloth: 0x3c5a56 },
  throne: { wall: ['2a1a22', '3b242e', '51323b', '6b434a', '87595c'], floor: ['1e161e', '2c2029', '3d2c36', '523c45'], roof: ['5e1620', '7c1f2a', '9b2e36', 'b94a48'], sun: [1, 0.62, 0.5], sky: [0.42, 0.26, 0.42], under: [0.3, 0.12, 0.12], bright: 1.5, fire: [1.5, 0.5, 0.16], haze: [0.07, 0.025, 0.045], cloth: 0x8c1622 },
  dungeon: { wall: ['332c26', '463c33', '5c5044', '75675a', '908274'], floor: ['2b2521', '3a322b', '4c4238', '615548'], roof: ['3e2616', '57371f', '714a2c', '87603a'], sun: [0.8, 0.76, 0.9], sky: [0.44, 0.38, 0.4], under: [0.24, 0.17, 0.12], bright: 1.2, fire: [1.5, 0.78, 0.3], haze: [0.05, 0.036, 0.03], cloth: 0x4a4038 },
};
const FIRE_V = `varying vec2 p; varying float k; attribute float seed; void main() { p = uv; k = seed; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const FIRE_F = `varying vec2 p; varying float k; uniform float beat; uniform vec3 ink; ${NOISE} void main() { vec2 u = (floor(p * vec2(11., 17.)) + .5) / vec2(11., 17.); float t = beat * 2.6 + k * 40.; u.x += (noise2(vec2(u.y * 3. - t * 1.3, k * 9.)) - .5) * u.y * .8; float w = .44 * pow(1. - u.y, .7) * smoothstep(-.1, .22, u.y) * (.8 + .35 * noise2(vec2(t, k))), d = abs(u.x - .5) / max(w, .001); if (d > 1.) discard; float q = d + u.y * .75; gl_FragColor = vec4(q < .5 ? ink * 1.5 + vec3(1.3) : q < .95 ? ink * 2. : ink * .9, 1.); }`;
const HAZE_F = `varying vec2 p; uniform float beat; uniform vec3 ink; ${NOISE} void main() { vec2 u = floor(p * vec2(150., 90.)) / vec2(150., 90.); float n = noise2(u * vec2(9., 5.) + vec2(beat * .12, 0.)) * .6 + noise2(u * vec2(21., 11.) - vec2(beat * .2, beat * .05)) * .4, e = 1. - 2. * abs(p.x - .5); float k = smoothstep(.42, .8, n) * smoothstep(0., .4, e) * smoothstep(0., .3, p.y) * smoothstep(1., .6, p.y); gl_FragColor = vec4(ink * k * .2, k * .1); }`;

export class Arena {
  readonly group = new T.Group(); readonly haze: C3; private look: Look; private beat = { value: 0 }; private ink: { value: T.Vector3 }; private bowls: C3[] = [];
  constructor(readonly kind: SetKind) {
    const o = (this.look = LOOKS[kind]), b = new Mason(), r = (k: number) => hash(k, kind.length, 610), W = 9.5, N = -7.2; this.haze = o.haze; this.ink = { value: new T.Vector3(...o.fire) };
    // floor, back wall and a dais
    b.face('plaster', [[-W - 4, 0, 14], [W + 5, 0, 14], [W + 5, 0, N], [-W - 4, 0, N]], [0, 1, 0], [[-W - 4, 14], [W + 5, 14], [W + 5, N], [-W - 4, N]]);
    b.box('stone', -W - 4, 0, N - 1, W * 2 + 9, 7, 1); for (const x of [-W - 1, W + 1]) b.box('stone', x - 0.5, 0, N, 1, 6, 9);
    for (let i = 0; i < 3; i++) b.box('stone', -2.6 + i * 0.35, 0, N + 0.0, 6.2 - i * 0.7, 0.16 * (i + 1), 2.7 - i * 0.42);
    // pillars either side, and arches between them along the back
    for (const x of [-6.6, -3.7, 4.7, 7.6]) for (const z of [N + 1.1, N + 4.1]) {
      if (z > N + 2 && Math.abs(x - 0.5) < 5) continue; const broken = kind !== 'throne' && r(x * 7 + z) < 0.3, h = broken ? 1.1 + r(x + z) * 1.3 : 5.2; b.box('stone', x - 0.52, 0, z - 0.52, 1.04, 0.24, 1.04); b.drum('stone', x, 0.24, z, 0.36, h, 10); if (broken) { b.box('stone', x + 0.6, 0, z + 0.5, 0.5, 0.34, 0.42); b.box('stone', x - 1, 0, z + 0.3, 0.34, 0.22, 0.3); } else b.box('stone', x - 0.5, h + 0.2, z - 0.5, 1, 0.3, 1);
    }
    for (let i = -3; i <= 3; i++) if (Math.abs(i) > 1) { const x = 0.5 + i * 2.15; for (const s of [-0.62, 0.5]) b.box('stone', x + s, 0, N - 0.02, 0.14, 2.6, 0.2); b.box('stone', x - 0.62, 2.6, N - 0.02, 1.26, 0.2, 0.24); }
    if (kind === 'tomb') { // a great sarcophagus on the dais, two lesser ones, and the watching dead in niches
      const coffin = (x: number, y: number, z: number, w: number, d: number) => { b.box('stone', x, y, z, w, 0.5, d); b.box('roof', x - 0.07, y + 0.5, z - 0.07, w + 0.14, 0.12, d + 0.14); b.box('roof', x + w * 0.28, y + 0.62, z + 0.1, w * 0.44, 0.13, d - 0.2); };
      coffin(-0.6, 0.48, N + 0.5, 2.2, 0.95); coffin(-5.8, 0, N + 1.7, 1.5, 0.8); coffin(5.2, 0, N + 1.7, 1.5, 0.8); b.box('stone', -0.25, 0.6, N - 0.02, 1.5, 3.4, 0.3); b.spire('stone', 0.5, 4, N + 0.1, 0.9, 1, 4);
    } else if (kind === 'throne') { // a black throne under a red canopy
      b.box('lead', -0.35, 0.48, N + 0.9, 1.7, 0.7, 0.9); b.box('cloth', -0.2, 1.18, N + 0.95, 1.4, 0.1, 0.8); b.box('lead', -0.45, 0.48, N + 0.55, 1.9, 3.1, 0.4); for (const x of [-0.55, 1.15]) { b.box('lead', x, 0.48, N + 0.75, 0.4, 1.25, 1.1); b.spire('lead', x + 0.2, 3.5, N + 0.75, 0.3, 1.3, 4); } b.spire('lead', 0.5, 3.58, N + 0.75, 0.62, 1.9, 4); b.pane(0.18, 2.7, N + 0.95, 0.26, 0.14); b.pane(0.56, 2.7, N + 0.95, 0.26, 0.14);
      for (const x of [-5.15, -2.1, 3.1, 6.15]) { b.face('cloth', [[x - 0.45, 5.6, N + 0.12], [x + 0.45, 5.6, N + 0.12], [x + 0.45, 2.3, N + 0.12], [x, 1.8, N + 0.12], [x - 0.45, 2.3, N + 0.12]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0.5, 1], [0, 1]]); }
      b.face('cloth', [[-0.35, 0.012, 7], [1.35, 0.012, 7], [1.35, 0.012, N + 2.7], [-0.35, 0.012, N + 2.7]], [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    } else { // bars, chains and rubble
      for (const c of [-4.9, 5.9, -2.9, 3.9]) { for (let i = 0; i < 6; i++) b.box('lead', c - 0.5 + i * 0.19, 0, N + 0.12, 0.05, 2.5, 0.05); for (const y of [0.7, 1.7]) b.box('lead', c - 0.52, y, N + 0.1, 1.06, 0.06, 0.08); }
      b.box('wood', -0.5, 0.48, N + 0.05, 2, 2.7, 0.16); for (const y of [0.9, 2.5]) b.box('lead', -0.55, y, N + 0.1, 2.1, 0.14, 0.18); for (let i = 0; i < 16; i++) { const x = -7 + r(i) * 15, z = N + 1.4 + r(i + 40) * 2.2, s = 0.12 + r(i + 80) * 0.26; b.box('stone', x, 0, z, s * 1.3, s, s); } for (let i = 0; i < 7; i++) b.box('wood', 6.2 + (i % 3) * 0.55, Math.floor(i / 3) * 0.5, N + 3.2 + r(i) * 0.1, 0.5, 0.48, 0.5);
    }
    // braziers: two beside the dais and two nearer, out of the fighters' way
    for (const [x, z] of [[-2.9, N + 2.9], [3.9, N + 2.9], [-5.2, N + 5.4], [6.2, N + 5.4]]) { b.drum('lead', x, 0, z, 0.16, 0.62, 6); b.drum('lead', x, 0.62, z, 0.3, 0.2, 8); this.bowls.push([x, 0.85, z]); }
    const ink: Record<Stuff, T.Texture | null> = { stone: swatch(48, brick(o.wall, 12, 8, 620)), plaster: swatch(96, (x, y) => { const i = Math.floor(x / 24), j = Math.floor(y / 24), gap = x % 24 === 0 || y % 24 === 0; return step(o.floor, clamp(0.55 + (hash(i, j, 621) - 0.5) * 0.5 + (loop(x, y, 96, 9, 7, 622) - 0.5) * 0.6 - (gap ? 0.4 : 0) + (x % 24 === 1 || y % 24 === 1 ? 0.12 : 0)), x, y, 0.4); }), roof: swatch(48, (x, y) => step(o.roof, clamp(0.55 + (loop(x, y, 48, 7, 5, 623) - 0.5) * 0.9), x, y)), lead: swatch(24, (x, y) => step(['17141a', '221e26', '302a35', '443c4a'], clamp(0.5 + (loop(x, y, 24, 5, 5, 624) - 0.5)), x, y)), wood: swatch(48, (x, y) => step(['2e1c10', '432a18', '5a3b23', '6f4c30'], clamp(0.5 - (x % 8 === 0 ? 0.4 : 0) + (loop(x, y, 48, 3, 19, 625) - 0.5) * 0.7), x, y)), glass: null, cloth: null };
    for (const [m, q] of b.parts) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(q.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(q.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(m === 'plaster' ? q.u.map((v) => v / 2) : q.u, 2)); const mat = new T.MeshLambertMaterial(ink[m] ? { map: ink[m] } : m === 'glass' ? { color: 0x100000, emissive: new T.Color(3, 0.5, 0.2) } : { color: o.cloth, side: T.DoubleSide }), mesh = new T.Mesh(g, mat); mesh.castShadow = m !== 'plaster' && m !== 'glass'; mesh.receiveShadow = true; this.group.add(mesh); }
    const P: number[] = [], U: number[] = [], S: number[] = [], I: number[] = []; for (const [x, y, z] of this.bowls) { const n = P.length / 3, w = 0.36, h = 0.95; P.push(x - w, y - 0.08, z + 0.02, x + w, y - 0.08, z + 0.02, x + w, y + h, z - 0.3, x - w, y + h, z - 0.3); U.push(0, 0, 1, 0, 1, 1, 0, 1); for (let i = 0; i < 4; i++) S.push(hash(n, 3, 630)); I.push(n, n + 1, n + 2, n, n + 2, n + 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('seed', new T.Float32BufferAttribute(S, 1)); g.setIndex(I); const uniforms = { beat: this.beat, ink: this.ink }; this.group.add(new T.Mesh(g, new T.ShaderMaterial({ uniforms, vertexShader: FIRE_V, fragmentShader: FIRE_F, side: T.DoubleSide })));
    const mist = new T.Mesh(new T.PlaneGeometry(26, 1.7), new T.ShaderMaterial({ uniforms, vertexShader: 'varying vec2 p; void main() { p = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: HAZE_F, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor })); mist.position.set(0.5, 0.75, N + 3.2); mist.renderOrder = 3; this.group.add(mist);
  }
  light(sun: T.DirectionalLight, sky: T.HemisphereLight, lamps: T.PointLight[], dir: T.Vector3, time: number, _x: number, _z: number, aura?: C3) {
    const o = this.look; this.beat.value = time; dir.set(-0.45, 0.8, 0.5).normalize(); sun.position.copy(sun.target.position).addScaledVector(dir, 35); sun.color.setRGB(...o.sun); sun.intensity = o.bright; sky.color.setRGB(...o.sky); sky.groundColor.setRGB(...o.under); sky.intensity = 1.35;
    lamps.forEach((l, i) => { const at = this.bowls[[0, 1, 2, 3][i]]; l.position.set(at[0], at[1] + 0.7, at[2] + 0.5); l.color.setRGB(...o.fire); l.intensity = 5 * (0.92 + 0.08 * Math.sin(time * 9 + i * 2) * Math.sin(time * 5.3 + i)); l.distance = 6.5; });
    if (aura) { lamps[0].position.set(1.9, 1.3, 1); lamps[0].color.setRGB(...aura); lamps[0].intensity = 4 + Math.sin(time * 2.2); }
  }
}
