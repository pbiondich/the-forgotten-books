// The open lands, solid: a carpet of loud green, dark closed woods, straw-yellow desert, bog that winks blue, upland of split brown rock, and a deep blue sea
// into which the coast simply drops (docs/distinctives.md, 5; sources/art/descriptions/05-the-land.md). The lie of it all is in lie.ts; this gives it a body.
import * as T from 'three';
import type { Art } from '../screen.ts';
import type { Dir } from '../../src/state.ts';
import type { Seen, Water } from '../seen.ts';
import { clamp, ease, hash, NOISE, paint, glsl } from './kit.ts';
import { Flora, LEAVES, type Tree } from './flora.ts';
import { FROM, Lie, N, PER, SIDE, WATER } from './lie.ts';
import { M, Mason, masonry, mesh } from './mason.ts';
import { place, raft } from './places3d.ts';
import type { Outdoors } from './outdoors.ts';

const SPAN = 16, FINE = 4;
const C = { green: paint(0x1fa040), light: paint(0x4fc64a), deep: paint(0x0f7a3a), floor: paint(0x1c2414), straw: paint(0xe8c65a), shade: paint(0xa9793a), rock: paint(0x74492a), high: paint(0xa87a4a), cleft: paint(0x0e0806), earth: paint(0x3c2314), pool: paint(0x1f3fb8) };
const GROUND = `
  vec2 p = vPlace.xz, d = (floor(p * 30.) + .5) / 30.; vec2 at_ = (p - ${FROM}.) / ${SIDE}.; vec2 jag = (vec2(noise2(d * 2.6), noise2(d * 2.6 + 50.)) - .5) * .42 + (vec2(hash2(d * 30.), hash2(d * 30. + 9.)) - .5) * .16; vec4 f = texture2D(fields, (d + jag - ${FROM}.) / ${SIDE}.); vec2 f2 = texture2D(more, (d + jag - ${FROM}.) / ${SIDE}.).rg;
  float n1 = noise2(d * .55), n2 = noise2(d * 2.1 + 7.), n3 = noise2(d * 7.) * .6 + hash2(d * 30. + 3.) * .4, blow = noise2(p * vec2(.22, .5) + vec2(-time * .32, time * .1)); bool rocky = false;
  vec3 c = mix(${glsl(C.deep)}, ${glsl(C.green)}, smoothstep(.2, .55, n1 * .55 + n2 * .25 + .2)); c = mix(c, ${glsl(C.light)}, smoothstep(.55, .85, n1 * .5 + n3 * .35 + blow * .22) * .55); { float nap = noise2(vec2(d.x * 13., d.y * 5. + floor(d.x * 13.) * .7)); c *= .86 + .26 * nap; c += vec3(.03, .05, .0) * smoothstep(.62, .9, blow) * nap; }
  if (f.a > .38 + (n3 - .5) * .24) { float bend = noise2(d * .5) * 3.; float rip = fract((d.y * 1.15 + d.x * .32) + bend); c = mix(${glsl(C.straw)}, ${glsl(C.shade)}, smoothstep(.62, .96, rip) * (.42 + .3 * n2)) * (.86 + .2 * n3); if (hash2(floor(d * 7.)) > .965) c = ${glsl(C.shade)} * .8; if (hash2(floor(d * 5.) + 40.) > .985) c = mix(c, ${glsl(C.deep)}, .5); }
  if (f.g > .42) c = mix(${glsl(C.floor)}, c * .35, .3 + .3 * n3);
  if (f2.r > .34 + (n3 - .5) * .3) { float row = floor((d.y + d.x * .32) / .4), slit = noise2(vec2(d.x * 1.15 + row * 5.3 + hash2(vec2(row, 1.)) * 9., row * 3.7)), line = abs(fract((d.y + d.x * .32) / .4) - .5); wet_ = step(.53 + line * .34, slit) * step(line, .33); c = mix(c * vec3(.86, .98, .82), c, .3); if (wet_ > .5) c = ${glsl(C.pool)} * (.8 + .5 * noise2(d * 3. + time * .1)); else if (slit + line * .1 > .49 && slit < .56) c *= .52; if (hash2(floor(d * 9.) + 7.) > .992) c = ${glsl(C.earth)}; }
  if (vRock.x > .06) { float edge = vRock.x + (n3 - .5) * .22; if (edge > .2) { rocky = true; float strat = noise2(vec2(d.x * .9 + d.y * .5, (vPlace.y * 5. + d.y * .7)) * vec2(1., 2.2)); c = mix(${glsl(C.rock)}, ${glsl(C.high)}, smoothstep(.35, .8, strat * .6 + n3 * .35 + vPlace.y * .06)) * (.72 + .45 * n2); c = mix(c, ${glsl(C.cleft)}, smoothstep(.1, .0, vRock.y - (n3 - .5) * .05) * .85); if (strat < .2) c *= .55; if (hash2(floor(d * 3.) + 3.) > .985 && vRock.y < .2) c = ${glsl(C.pool)}; } else c *= .6; }
  if (vPlace.y < -.12 && !rocky && f.r > .3) { float lay = floor(vPlace.y * 9. + noise2(d * 4.)); c = ${glsl(C.earth)} * (.6 + .6 * hash2(vec2(lay, floor(d.x * 3.))) + .3 * n3); if (vPlace.y > -.18) c = mix(c, ${glsl(C.deep)}, .5); }
  diffuseColor.rgb = c;`;

const SEA_V = 'varying vec3 at; void main() { vec4 w = modelMatrix * vec4(position, 1.); at = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
/** Deep, saturated blue with a long low swell and no line of foam. Its sparks are green and slide to the left, as the original's one green dash does: few in calm water, many and quick in the storm, a boil of them where a raft will founder. Which it is goes by the place, as in the rules (src/land.ts, seaZone). */
const SEA_F = `varying vec3 at; uniform sampler2D fields, more; uniform float time, still; uniform vec4 calm, rough; uniform vec3 sunlit; ${NOISE}
float choppy(vec2 p) { float a = 1. - abs(noise2(p) * 2. - 1.), b = 1. - abs(noise2(p * vec2(2.1, 1.9) + 5.) * 2. - 1.); return a * a * .8 + b * b * .2; }
float sea(vec2 p, float t, float wild) { float a = noise2(p * .19 + t * .05) * 1.5; vec2 q = mat2(.97, .24, -.24, .97) * p, r = mat2(.9, -.43, .43, .9) * p; return choppy(q * vec2(.16, .52) + vec2(a - t * .05, t * .17)) * .62 + choppy(r * vec2(.42, 1.35) + vec2(t * .16, a + t * .26)) * (.2 + .2 * wild) + choppy(q * vec2(1., 2.9) + vec2(-t * .4, t * .5 + a * 2.)) * (.1 + .16 * wild); }
float in_(vec4 r, vec2 p) { return step(r.x, p.x) * step(p.x, r.z) * step(r.y, p.y) * step(p.y, r.w); }
void main() {
  vec2 p = (floor(at.xz * 30.) + .5) / 30., u = (p - ${FROM}.) / ${SIDE}.; bool map = u.x > 0. && u.y > 0. && u.x < 1. && u.y < 1.; float away = map ? texture2D(more, u).b : 1.; vec2 wob = p + (noise2(p * .4) - .5) * 5.; float storm = 1. - in_(calm, wob), outer = 1. - in_(rough, wob), wild = storm * .6 + outer * .9; float t = still > .5 ? 2. : time;
  float h = sea(p, t * (1. + wild * .5), wild), e = .07; vec2 lean = vec2(sea(p + vec2(e, 0.), t * (1. + wild * .5), wild) - h, sea(p + vec2(0., e), t * (1. + wild * .5), wild) - h) / e; vec3 n = normalize(vec3(-lean * (.34 + wild * .3), 1.).xzy), eye = normalize(cameraPosition - at);
  vec3 deep = mix(vec3(.004, .012, .13), vec3(.002, .006, .055), clamp(storm * .6 + outer * .5, 0., 1.)), mid = mix(vec3(.008, .045, .34), vec3(.006, .022, .17), storm), c = mix(deep, mid, smoothstep(.2, .85, h)); c = mix(c, vec3(.01, .11, .36), smoothstep(.75, .35, away) * .5);
  float face = clamp(dot(n, normalize(vec3(-.62, 1., -.58))), 0., 1.); c *= .45 + .85 * smoothstep(.5, 1., face); float fres = .02 + .9 * pow(1. - clamp(dot(n, eye), 0., 1.), 4.); c += vec3(.09, .2, .42) * fres; vec3 half_ = normalize(normalize(vec3(-.5, .9, -.75)) + eye); c += sunlit * pow(max(dot(n, half_), 0.), 90.) * .5 * (1. - storm);
  vec2 g = vec2(.62, .22), q = vec2(p.x + t * .55, p.y), id = floor(q / g), r = fract(q / g); float who = hash2(id + 3.), beat = t * (.5 + who * .5 + wild * 1.6) + who * 40., when = floor(beat), on = step(1. - (.035 + storm * .15 + outer * .5), hash2(id + when * 7.)); float life = fract(beat), long_ = .5 * sin(life * 3.14159); float dash_ = on * step(abs(r.x - .5), long_ * .72) * step(abs(r.y - .5), .17) * smoothstep(.3, .5, h + storm * .2); c = mix(c, vec3(.05, .62, .3), dash_ * (.75 + .25 * storm));
  float lap = smoothstep(.93, .5, away) * (.5 + .5 * sin(t * 1.1 + noise2(p * 1.2) * 6.)); c += vec3(.01, .05, .09) * lap; gl_FragColor = vec4(c * 1.15, 1.); }`;

interface Piece { group: THREE_Group; free(): void }
type THREE_Group = T.Group;
interface Country { lie: Lie; fields: T.DataTexture; more: T.DataTexture; marks: T.Group; pieces: Map<string, Piece> }
export class Land3D {
  readonly group = new T.Group(); private countries = new Map<number, Country>(); private now: Country | null = null; private art: Art; private rig: Outdoors; private flora: Flora; private mat: T.MeshLambertMaterial; private gm: T.MeshLambertMaterial; private u = { fields: { value: null as T.Texture | null }, more: { value: null as T.Texture | null }, time: { value: 0 } }; private sea: T.Mesh; private su: Record<string, T.IUniform>; private rafts: T.Group[] = []; private bob = 0;
  constructor(art: Art, rig: Outdoors) {
    this.art = art; this.rig = rig; this.flora = new Flora({ hero: rig.hero, time: rig.time }); this.mat = masonry({ time: rig.time }); this.u.time = rig.time; const u = this.u;
    this.gm = new T.MeshLambertMaterial(); this.gm.onBeforeCompile = (p) => { Object.assign(p.uniforms, u); p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 rock; varying vec2 vRock; varying vec3 vPlace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRock = rock; vPlace = position;'); p.fragmentShader = p.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vRock; varying vec3 vPlace; uniform sampler2D fields, more; uniform float time; ${NOISE}\nfloat wet_ = 0.;`).replace('#include <color_fragment>', GROUND).replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); if (vRock.x > .5) { vec3 fl = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); if (dot(fl, normal) < 0.) fl = -fl; normal = normalize(mix(normal, fl, .8)); } if (wet_ > .5) normal = normalize(mat3(viewMatrix) * vec3(0., 1., 0.)); vec3 nonPerturbedNormal = normal; float faceDirection = 1.;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (wet_ > .5) totalEmissiveRadiance += vec3(.02, .06, .16) + vec3(.2, .3, .35) * step(.985, hash2(floor(vPlace.xz * 14.) + floor(time * .7)));'); }; this.gm.customProgramCacheKey = () => 'land';
    this.su = { fields: u.fields, more: u.more, time: rig.time, still: { value: 0 }, calm: { value: new T.Vector4(41, 41, 216, 216) }, rough: { value: new T.Vector4(33, 33, 224, 224) }, sunlit: { value: new T.Vector3(1, 0.93, 0.75) } }; this.sea = new T.Mesh(new T.PlaneGeometry(420, 420).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: this.su, vertexShader: SEA_V, fragmentShader: SEA_F })); this.sea.position.set(128, WATER, 128); this.group.add(this.sea);
  }
  get lie() { return this.now?.lie ?? null; }
  /** Come to a land. Its lie is worked out the first time and kept. */
  private turnTo(land: number) {
    let c = this.countries.get(land); if (c && c === this.now) return; if (this.now) { this.group.remove(this.now.marks); for (const p of this.now.pieces.values()) { this.group.remove(p.group); p.free(); } this.now.pieces.clear(); }
    if (!c) { const lie = new Lie(this.art, land), pack = (fs: Float32Array[]) => { const px = new Uint8Array(N * N * 4); fs.forEach((f, k) => { for (let i = 0; i < f.length; i++) px[i * 4 + k] = clamp(f[i]) * 255; }); const t = new T.DataTexture(px, N, N, T.RGBAFormat); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t; }; const marks = new T.Group(), b = new Mason(); for (const k of lie.marks) place(b, k.kind, k.x + 1, Math.max(0, lie.height(k.x + 1, k.y + 1)), k.y + 1); if (b.size) marks.add(mesh(b, this.mat)); c = { lie, fields: pack([lie.water, lie.wood, lie.rock, lie.sand]), more: pack([lie.bog, lie.core, lie.open]), marks, pieces: new Map() }; this.countries.set(land, c); }
    this.now = c; this.u.fields.value = c.fields; this.u.more.value = c.more; this.group.add(c.marks); if (land === 0) { this.su.calm.value.set(41, 41, 216, 216); this.su.rough.value.set(33, 33, 224, 224); } else { this.su.calm.value.set(51, 51, 206, 131); this.su.rough.value.set(43, 43, 214, 139); }
  }
  /** A piece of country sixteen squares each way: the ground, and the wood on it. */
  private piece(cx: number, cz: number): Piece {
    const { lie } = this.now!, x0 = FROM + cx * SPAN, z0 = FROM + cz * SPAN, n = SPAN * FINE + 1, H = new Float32Array((n + 2) * (n + 2)), p = new Float32Array(n * n * 3), q = new Float32Array(n * n * 3), r = new Float32Array(n * n * 2); let any = false;
    for (let j = 0; j < n + 2; j++) for (let i = 0; i < n + 2; i++) { const h = lie.height(x0 + (i - 1) / FINE, z0 + (j - 1) / FINE); H[j * (n + 2) + i] = h; if (h > -1) any = true; if (i && j && i <= n && j <= n) { const k = (j - 1) * n + i - 1; r[k * 2] = lie.rocky; r[k * 2 + 1] = lie.cleft; } } const group = new T.Group(); if (!any) return { group, free() {} };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, a = (j + 1) * (n + 2) + i + 1, nx = (H[a - 1] - H[a + 1]) * FINE * 0.5, nz = (H[a - n - 2] - H[a + n + 2]) * FINE * 0.5, l = Math.hypot(nx, 1, nz); p.set([x0 + i / FINE, H[a], z0 + j / FINE], k * 3); q.set([nx / l, 1 / l, nz / l], k * 3); }
    const idx: number[] = []; for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; if (Math.max(p[a * 3 + 1], p[b * 3 + 1], p[c * 3 + 1], p[d * 3 + 1]) < -1.2) continue; if (Math.abs(p[a * 3 + 1] - p[d * 3 + 1]) < Math.abs(p[b * 3 + 1] - p[c * 3 + 1])) idx.push(a, c, d, a, d, b); else idx.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(q, 3)); g.setAttribute('rock', new T.BufferAttribute(r, 2)); g.setIndex(idx); const m = new T.Mesh(g, this.gm); m.castShadow = m.receiveShadow = true; group.add(m);
    const trees: Tree[] = []; for (let z = z0; z < z0 + SPAN; z++) for (let x = x0; x < x0 + SPAN; x++) for (let k = 0; k < 2; k++) { const X = x + 0.25 + hash(x, z, 30 + k) * 0.5 + (k ? 0.5 : 0), Z = z + 0.2 + hash(x, z, 40 + k) * 0.6, w = lie.at(lie.wood, X, Z); if (w < 0.45 || (k && hash(x, z, 50) > 0.42)) continue; const y = lie.height(X, Z); if (y < -0.2) continue; const dry = lie.at(lie.sand, X, Z) > 0.2, h = hash(x, z, 60 + k); trees.push({ x: X, y: y - 0.05, z: Z, size: (dry ? 2.1 : 2.5) + h * 0.9 - (1 - w) * 0.7, kind: Math.floor(h * 97), leaf: dry ? LEAVES.thorn : h > 0.72 ? LEAVES.dark : LEAVES.wood }); }
    if (trees.length) group.add(this.flora.stand(trees)); return { group, free() { g.dispose(); group.traverse((o) => { if ((o as T.InstancedMesh).isInstancedMesh) (o as T.InstancedMesh).dispose(); }); } };
  }
  /** Lay what is in view, and a piece more in each picture of what will be. */
  private stock(all: boolean) {
    const c = this.now!, e = this.rig, near = e.ground(0, -1.05, 0)!, far = e.ground(1.05, 1.05, 0)!, x = e.focus.x, wide = Math.max(12, Math.abs(far.x - x)) + 2, want: [number, number, number][] = [], keep = new Set<string>(); for (let j = Math.floor((far.z - 4 - FROM) / SPAN); j <= Math.floor((near.z + 5 - FROM) / SPAN); j++) for (let i = Math.floor((x - wide - FROM) / SPAN); i <= Math.floor((x + wide - FROM) / SPAN); i++) if (i >= 0 && j >= 0 && i < 8 && j < 8) want.push([i, j, 1]);
    for (const [i, j] of [...want]) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (i + a >= 0 && j + b >= 0 && i + a < 8 && j + b < 8) want.push([i + a, j + b, 0]); let made = 0; for (const [i, j, now] of want) { const k = `${i},${j}`; keep.add(k); if (c.pieces.has(k) || (!now && (made > 0 || all))) continue; made++; const p = this.piece(i, j); c.pieces.set(k, p); this.group.add(p.group); }
    if (c.pieces.size > 40) for (const [k, p] of c.pieces) if (!keep.has(k)) { this.group.remove(p.group); p.free(); c.pieces.delete(k); if (c.pieces.size <= 30) break; }
  }
  update(v: Seen, o: { dt: number; calm: boolean; jump: boolean; water: Water; at: { x: number; y: number }; heading: Dir }) {
    this.turnTo(Math.min(v.land, 2)); this.stock(o.jump); this.su.still.value = o.calm ? 1 : 0; if (!o.calm) this.bob += o.dt; let n = 0; const float = (x: number, z: number, heading: number, own: boolean) => { let r = this.rafts[n]; if (!r) { r = raft(this.mat); this.rafts.push(r); this.group.add(r); } n++; r.visible = true; const s = this.bob * (o.water === 'calm' ? 1.3 : 2.1) + x, big = own && o.water !== 'calm' ? 2.2 : 1; r.position.set(x, WATER + 0.1 + Math.sin(s) * 0.05 * big, z); r.rotation.set(Math.sin(s * 0.8 + 1) * 0.03 * big, heading, Math.sin(s * 1.1) * 0.035 * big); return r; };
    if (v.aboard && !v.flying) float(o.at.x + 1, o.at.y + 1, [Math.PI / 2, 0, -Math.PI / 2, Math.PI][o.heading], true); for (const r of v.rafts) if (r) float(r.x + 1, r.y + 1, 0.2, false); for (let i = n; i < this.rafts.length; i++) this.rafts[i].visible = false;
  }
  /** Where the raft's boards are under the hero. */ get deck() { return WATER + 0.34 + Math.sin(this.bob * 1.3) * 0.05; }
  /** Trees and hills keep out of a fight. */ clear(x: number, z: number, r: number) { this.flora.gap.value.set(x, z, r, r > 0 ? 1 : 0); }
}
void ease; void PER; void M;
