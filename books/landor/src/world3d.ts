// The diorama look: Landor as solid ground with flat pixel figures standing on it.
// Heights are invented (the original has none), but every shore, wood, peak and town is where the
// original map puts it. Units are map tiles: x is east, z is south, y is up, and the sea is at 0.
import * as T from 'three';
import { boat } from './boat.ts';
import { A, SPAN, amount, clamp, coast, ground, hash, isleMask, noise, treesOn } from './redraw.ts';
import { Flora, type Tree3D, type Wood } from './flora.ts';
import { Meadow } from './meadow3d.ts';
import { GROUND, GROUND_HEAD, GROUND_GLOW, GROUND_LEAN, forget, held, peaks, rise } from './crags.ts';
import { BLOOMS, sprout } from './sprout.ts';
import { openSea, SEA_F, SEA_V } from './water3d.ts';
import { HEAVEN_U, tints } from './heaven.ts';
import { LENS_F, LENS_V } from './lens3d.ts';
import { Slowly, pieces } from './slowly.ts';
import { MOUNTAIN, SWAMP } from './rules.ts';
import { ENTRANCES, ISLE, LAND, TOWNS, type Kind } from './world.ts';
import type { Air } from './light.ts';
import { NOISE, SETTLED, finish } from './mason.ts';
import { DRESS, PLAIN, crowded, landmarks } from './landmarks.ts';
import { CASTLE_AIR, Keep, glowUniforms, warmed, type GlowUniforms, type Inside, type Rooms } from './keep3d.ts';
import { Cathedral3D, Tomb3D } from './hall3d.ts';
import { Effects } from './fx3d.ts';
import { Feet } from './feet.ts';
import { Arena, type SetKind } from './arena.ts';
import { Flurry, SKY_U } from './weather3d.ts'; import { OPEN } from './shelter.ts'; import { Town3D, type Plan, type TownArt } from './town3d.ts';
import { Citadel, type Halls } from './citadel3d.ts';

/** Plants trees that stay; `leaf` gives them colours of their own, as parts of the usual green. */
export type Grove = (fill: (add: (x: number, z: number, y: number, size: number, k: number) => void) => void, leaf?: [number, number, number][]) => T.Object3D;
/** What builds the inside of each kind of place. A new one is one more line here. */
const INSIDES: Partial<Record<Kind, (rooms: Rooms, glow: GlowUniforms, trees: Grove) => Inside>> = {
  castle: (r, g, t) => new Keep(r, g, t), cathedral: (r, g, t) => new Cathedral3D(r, g, t), tomb: (r, g) => new Tomb3D(r, g),
};
/** Whether a place has rooms the solid world can show. */
export const roomed = (id: number | undefined) => { const k = id === undefined ? undefined : TOWNS[id]?.kind; return !!k && !!INSIDES[k]; };
export interface Figure3D { img: CanvasImageSource & { width: number; height: number }; t: number; x: number; y: number; flip?: boolean; high?: number; size?: number; front?: boolean; /** Not seen through walls. */ shy?: boolean;
  // for fights and spells: stretch, lean (as a part of the height), turn in radians about a pivot (across from the middle, up from the foot), lift along the picture
  sx?: number; sy?: number; lean?: number; spin?: number; pivot?: [number, number]; up?: number;
  tint?: [number, number, number]; wash?: number; shine?: number; /** What of it glows by itself: 1 yellow flames and eyes, 2 green fire, 3 white eyes, 4 red eyes and embers, 5 blue eyes. */ burns?: number; melt?: number; rim?: [number, number, number] } // wash: how much tint; shine: how brightly it glows; melt: 0 whole to 1 gone; rim: a glowing edge
/** Moves of the camera away from its usual place, in tiles, radians and parts of the distance. */
export interface Cam { x: number; y: number; z: number; near: number; pitch: number; yaw: number; roll: number }
export interface Mood { cam?: Cam; pace?: number; set?: SetKind | null; aura?: [number, number, number]; warp?: [number, number, number, number]; wash?: [number, number, number, number]; burst?: [number, number, number] } // warp: middle, radius and strength of a ripple; wash: colour and how far towards it; burst: light added to the whole picture
const launch = (sea: T.Object3D) => { const b = boat(); sea.add(b.g); return b; };
export interface Shot { x: number; y: number; w: number; h: number; across: number; pitch: number; air: Air; time: number; figures: Figure3D[]; clearing: number; hurry: boolean; moving: boolean; rooms?: Rooms | null; halls?: Halls | null; town?: { plan: Plan; art: () => TownArt } | null; lift?: number; mood?: Mood; /** The boat under way between the lands, and its heading. */ vessel?: { x: number; y: number; dx: number; dy: number } | null }

const ease = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const POOLS = ['2f4a44', '2c6a5e'], bare = (c: string) => new T.Color('#' + c), FINE = 8; // ground points per tile

/** How far a mountain lifts the spot last asked about or, where none does, how near its foot is: 0 at the foot, -1 well away. The ground is painted by it. */
let lifted = -1, summit = 0; // and how near it is to the top of its peak, 0 to 1
/** Height of the land at a spot, in tiles. Squares you cannot walk on rise in a wall of rock that keeps to their outline, however small they are, so that they never pass for a grassy swell. */
export function height(x: number, z: number): number {
  const f = coast(), X = x * A, Z = z * A, d = (f.get(X, Z) + (noise(X / 7, Z / 7, 50) - 0.5) * 1.1) / 16;
  lifted = -1; summit = 0; if (d <= 0) return Math.max(-0.9, d * 0.55 - 0.02);
  const south = f.get(X, Z - 6) - f.get(X, Z + 6), cliff = ease(0.7, 2.4, south); let h = PLAIN * ((1 - cliff) * ease(-0.05, 0.95, d) + cliff * ease(-0.02, 0.17, d));
  const inland = ease(0.5, 2.2, d); h += inland * (noise(x / 3.4, z / 3.4, 201) - 0.35) * 0.3;
  const near = peaks(Math.floor(x), Math.floor(z));
  if (near.length) {
    const here = amount(MOUNTAIN, X, Z) + (noise(x / 0.3, z / 0.3, 205) - 0.5) * 0.14, on = ease(0.2, 0.5, here); lifted = Math.min(0, here / 0.2 - 1); // half is the edge of the square
    if (on > 0) { const [top, tip] = rise(near, x, z); lifted = on * ((held(Math.floor(x), Math.floor(z)) < 0.5 ? 0.14 : 0.24) + top); summit = on * tip; h += lifted; }
  }
  const bog = amount(SWAMP, X, Z); if (bog) h -= bog * 0.1;
  for (const e of ENTRANCES) { const dx = Math.max(e.x - 0.1 - x, 0, x - e.x - e.w - 0.1), dz = Math.max(e.y - 0.1 - z, 0, z - e.y - e.h - 0.1); if (dx > 1 || dz > 1) continue; const k = 1 - ease(0, lifted > 0 ? 0.22 : 0.8, Math.hypot(dx, dz)); h += (PLAIN + 0.02 - h) * k * (d > 0.05 ? 1 : 0); if (lifted > 0) lifted *= 1 - k; summit *= 1 - k; }
  return h;
}

// ---- shaders -----------------------------------------------------------------------------------------
/** In a fight the ground around the figures is laid level, and hills near it are held back so nobody stands on a peak or behind one. */
const ARENA = `uniform vec4 arena; float carved(vec3 p, out float level) { level = 0.; if (arena.w <= 0. || p.y < .04) return p.y; vec2 q = p.xz - arena.xy, o = max(abs(q) - vec2(arena.z, q.y > 0. ? 1.7 : 2.), 0.); float d = length(o); level = 1. - smoothstep(0., .9, d); return mix(min(p.y, arena.w + d * (q.y > 0. ? 0. : .5)), arena.w, level); }`;
function carved(a: T.Vector4, y: number, x: number, z: number) { if (a.w <= 0 || y < 0.04) return y; const q = z - a.y, d = Math.hypot(Math.max(0, Math.abs(x - a.x) - a.z), Math.max(0, Math.abs(q) - (q > 0 ? 1.7 : 2))), k = 1 - ease(0, 0.9, d); return Math.min(y, a.w + d * (q > 0 ? 0 : 0.5)) * (1 - k) + a.w * k; }

/** Figures can flash, change colour, glow round the edge and burn away. Without these attributes they are drawn as they are. */
function struck(p: T.WebGLProgramParametersWithUniforms) {
  p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 tint, state, rim; varying vec3 vTint, vState, vRim;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = tint; vState = state; vRim = rim;');
  p.fragmentShader = p.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vTint, vState, vRim; ${NOISE}`).replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
    diffuseColor.rgb = mix(diffuseColor.rgb, vTint, vState.x);`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    totalEmissiveRadiance += (vState.x > 0. ? vTint : diffuseColor.rgb) * max(0., vState.y); if (vState.y < 0.) { vec3 o = diffuseColor.rgb; // only the parts that burn: yellow flames and eyes, green fire, white eyes, red eyes and embers, blue eyes
      float hot = vState.y > -1.5 ? step(.65, o.r) * step(.2, o.g) * step(o.b, .07) : vState.y > -2.5 ? step(.27, o.g) * step(o.r * 1.25, o.g) * step(o.b * 1.7, o.g) : vState.y > -3.5 ? step(.8, min(o.r, min(o.g, o.b))) : vState.y > -4.5 ? step(.3, o.r) * step(o.g, o.r * .13) * step(o.b, o.r * .13) : step(.35, o.b) * step(o.r, o.b * .25); totalEmissiveRadiance += o * hot * 1.8; } { vec2 dots = vec2(textureSize(map, 0)), px = 1. / dots;
    if (vRim.r + vRim.g + vRim.b > 0.) { float e = min(min(texture2D(map, vMapUv + vec2(px.x * 1.6, 0.)).a, texture2D(map, vMapUv - vec2(px.x * 1.6, 0.)).a), min(texture2D(map, vMapUv + vec2(0., px.y * 1.6)).a, texture2D(map, vMapUv - vec2(0., px.y * 1.6)).a)); if (e < .5) totalEmissiveRadiance += vRim; }
    if (vState.z > 0.) { vec2 c = floor(vMapUv * dots / 2.); float n = noise2(c * .19) * .62 + hash2(c) * .38; if (n < vState.z) discard; if (n < vState.z + .13) totalEmissiveRadiance += vRim.r + vRim.g + vRim.b > 0. ? vRim * 1.6 : vec3(2.6, 1., .25); } }`);
}
interface Chunk { group: T.Group; used: number; skin?: T.Texture; trees: Tree3D[]; tufts: Float32Array; free: () => void }
const STILL: Cam = { x: 0, y: 0, z: 0, near: 1, pitch: 0, yaw: 0, roll: 0 };
export class World3D {
  readonly canvas: HTMLCanvasElement; private feet = new Feet(); private outside = new T.Group(); private rooms = new Map<number, { room: Inside; lamp: [T.Texture, T.Vector2] }>(); private inside: Inside | null = null; private citadels = new Map<number, Citadel>(); /** The fortress or the Conclave, while you are inside. */ private citadel: Citadel | null = null; /** The town being walked through. */ town: Town3D | null = null; private towns: Town3D[] = []; private indoors = false; private glow = glowUniforms(); ready = 0; fine = 1; slow = 16; private last = 0; private was = [-99, -99]; private beat = 0; private set = { key: '', at: [0, 0] as [number, number] }; lost = false;
  private gl: T.WebGLRenderer; private scene = new T.Scene(); private eye = new T.PerspectiveCamera(28, 1, 1, 90); private sun = new T.DirectionalLight(0xffffff, 3); private sky = new T.HemisphereLight(0xffffff, 0x806a50, 1); private lamps: T.PointLight[] = [];
  private chunks = new Map<string, Chunk>(); private digging = new Slowly<Chunk>(); private heading: [number, number] = [0, 0]; /** Which land stands outside, and what has been made for each. */ private land = -1; private lands: { soil: { rock: T.Color[]; clay: T.Color[] }; built: ReturnType<typeof landmarks>; shore: T.DataTexture }[] = []; private dusk = { value: 0 }; private flora = new Flora(); private wood: Wood; private meadow: Meadow; private blooms = { value: BLOOMS[0] }; private sown: unknown = ''; private planted = ''; private tufts: Float32Array[] = []; private arena = { value: new T.Vector4() }; private landShade: T.MeshDepthMaterial; private sea: T.Mesh; private seaU: Record<string, T.IUniform>;
  private target: T.WebGLRenderTarget; private post: T.Mesh; private postU: Record<string, T.IUniform>; private flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); private people: { mesh: T.Mesh; ghost: T.Mesh }[] = []; private fronts = new Map<unknown, object>(); private skins = new Map<unknown, { lit: T.MeshLambertMaterial; ghost: T.MeshBasicMaterial }>(); private shade = 0; readonly fx = new Effects(); private flurry = new Flurry(); private sets = new Map<string, Arena>();

  private boat?: ReturnType<typeof boat>;
  static make(stuff: HTMLCanvasElement): World3D | null { try { return new World3D(stuff); } catch (e) { console.warn('No 3D here:', e); return null; } }
  private constructor(stuff: HTMLCanvasElement) {
    coast(isleMask(stuff)); this.canvas = document.createElement('canvas'); this.canvas.addEventListener('webglcontextlost', () => { this.lost = true; }); this.canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.gl.shadowMap.needsUpdate = true; });
    const gl = (this.gl = new T.WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: false, powerPreference: 'high-performance' })); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.shadowMap.autoUpdate = false; gl.setPixelRatio(1);
    const s = this.sun; s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.03; Object.assign(s.shadow.camera, { left: -22, right: 22, top: 19, bottom: -19, near: 1, far: 70 }); this.scene.add(s, s.target, this.sky, this.outside, this.fx.group);
    for (let i = 0; i < 4; i++) { const p = new T.PointLight(0xffa050, 0, 6.5, 0.8); this.lamps.push(p); this.scene.add(p); }
    this.wood = this.flora.wood(); this.outside.add(this.wood.group); this.meadow = new Meadow({ ...this.flora.u, arena: this.arena, blooms: this.blooms }, ARENA); this.scene.add(this.meadow.mesh);
    this.landShade = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); this.landShade.onBeforeCompile = (p) => { p.uniforms.arena = this.arena; p.vertexShader = p.vertexShader.replace('#include <common>', `#include <common>\n${ARENA}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat level; transformed.y = carved(position, level);'); };
    this.seaU = { shoreMap: { value: null }, tide: { value: 0 }, land: { value: new T.Vector2(1, 1) }, time: { value: 0 }, night: { value: 0 }, rain: { value: 0 }, amb: { value: new T.Vector3() }, glow: { value: new T.Vector3() }, sunward: { value: new T.Vector3() } };
    this.sea = new T.Mesh(new T.PlaneGeometry(130, 130).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: this.seaU, vertexShader: SEA_V, fragmentShader: SEA_F, transparent: true, depthWrite: true })); this.sea.renderOrder = 2; this.outside.add(this.sea);
    const bed = new T.Mesh(new T.PlaneGeometry(130, 130).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x03101c })); bed.position.y = -0.95; this.sea.add(bed);
    this.scene.add(this.flurry.mesh, this.feet.mesh); this.turnTo(LAND);
    this.target = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4, depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType), generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter });
    this.postU = { ...SKY_U(), ...HEAVEN_U(), pic: { value: this.target.texture }, deep: { value: this.target.depthTexture }, size: { value: new T.Vector2() }, near: { value: 1 }, far: { value: 90 }, focus: { value: 20 }, time: { value: 0 }, rain: { value: 0 }, night: { value: 0 }, blur: { value: 7 }, haze: { value: new T.Vector3() }, burst: { value: new T.Vector3() }, warp: { value: new T.Vector4() }, wash: { value: new T.Vector4() } };
    this.post = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: this.postU, vertexShader: LENS_V, fragmentShader: LENS_F, depthTest: false, depthWrite: false })); this.post.frustumCulled = false;
  }
  /** Change to the land the hero stands in. Its shore, trees and buildings are made the first time and kept. */
  private turnTo(land: number) {
    if (land === this.land) return; for (const c of this.chunks.values()) { this.outside.remove(c.group); c.free(); } this.chunks.clear(); this.digging.keep(new Set()); forget(); this.land = land; this.was = [-99, -99]; this.ready = 0; this.set.key = ''; const f = coast();
    if (!this.lands[land]) { // the sea is told how far each spot is from land
      const W = ISLE.w, H = ISLE.h, k = 6, dist = new Uint8Array(W * k * H * k), chart = new Uint8Array(W * k * H * k * 2); for (let y = 0; y < H * k; y++) for (let x = 0; x < W * k; x++) { const X = ((x + 0.5) / k) * A, Y = ((y + 0.5) / k) * A; dist[y * W * k + x] = clamp(0.5 + (f.get(X, Y) + (noise(X / 7, Y / 7, 50) - 0.5) * 1.1) / 16 / 6) * 255; } const main = openSea(dist, W * k, H * k); dist.forEach((v, i) => { chart[i * 2] = v; chart[i * 2 + 1] = main[i]; }); const map = new T.DataTexture(chart, W * k, H * k, T.RGFormat); map.magFilter = map.minFilter = T.LinearFilter; map.unpackAlignment = 1; map.needsUpdate = true;
      this.lands[land] = { soil: { rock: DRESS[land].rock.slice(0, 4).map(bare), clay: DRESS[land].clay.slice(0, 4).map(bare) }, built: landmarks(land), shore: map }; this.outside.add(this.lands[land].built.group);
    }
    this.lands.forEach((q, i) => { q.built.group.visible = i === land; }); this.seaU.shoreMap.value = this.lands[land].shore; this.seaU.land.value.set(ISLE.w, ISLE.h); this.seaU.tide.value = DRESS[land].tide; this.gl.shadowMap.needsUpdate = true;
  }
  /** One square of country: the lie of the land, its paint and its trees. It takes long enough to be felt, so it stops for breath as often as it can. */
  private *chunk(cx: number, cy: number): Generator<void, Chunk> {
    const n = SPAN * FINE + 1, p = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2), crag = new Float32Array(n * n * 3), H = new Float32Array((n + 2) * (n + 2)), L = new Float32Array((n + 2) * (n + 2)), M = new Float32Array((n + 2) * (n + 2)), x0 = cx * SPAN, z0 = cy * SPAN; let any = false;
    for (let j = 0; j < n + 2; j++) { for (let i = 0; i < n + 2; i++) { const h = height(x0 + (i - 1) / FINE, z0 + (j - 1) / FINE); H[j * (n + 2) + i] = h; L[j * (n + 2) + i] = lifted; M[j * (n + 2) + i] = summit; if (h > -0.5) any = true; } if (j % 10 === 9) yield; }
    const group = new T.Group(); if (!any) return { group, used: 0, trees: [], tufts: new Float32Array(0), free: () => {} };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, q = (j + 1) * (n + 2) + i + 1, x = x0 + i / FINE, z = z0 + j / FINE, nx = (H[q - 1] - H[q + 1]) * FINE * 0.5, nz = (H[q - n - 2] - H[q + n + 2]) * FINE * 0.5, l = Math.hypot(nx, 1, nz); p.set([x, H[q], z], k * 3); nor.set([nx / l, 1 / l, nz / l], k * 3); uv.set([i / (n - 1), 1 - j / (n - 1)], k * 2); crag[k * 3] = L[q]; crag[k * 3 + 1] = M[q]; crag[k * 3 + 2] = amount(SWAMP, x * A, z * A); }
    const idx: number[] = []; for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; if (Math.abs(p[a * 3 + 1] - p[d * 3 + 1]) < Math.abs(p[b * 3 + 1] - p[c * 3 + 1])) idx.push(a, c, d, a, d, b); else idx.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('crag', new T.BufferAttribute(crag, 3)); g.setIndex(idx); yield;
    const paint = yield* ground(cx, cy), c = document.createElement('canvas'); c.width = c.height = SPAN * A; c.getContext('2d')!.putImageData(new ImageData(paint as Uint8ClampedArray<ArrayBuffer>, SPAN * A, SPAN * A), 0, 0); yield; const tex = finish(new T.CanvasTexture(c), false), mat = new T.MeshLambertMaterial({ map: tex }), { soil } = this.lands[this.land];
    mat.onBeforeCompile = (q) => {
      q.uniforms.arena = this.arena; q.uniforms.night = this.seaU.night; q.uniforms.rock = { value: soil.rock }; q.uniforms.clay = { value: soil.clay }; q.uniforms.time = this.flora.u.wind; q.uniforms.snow = this.flora.u.snow; q.uniforms.pool = { value: bare(POOLS[this.land]) }; q.uniforms.frost = { value: DRESS[this.land].frost.map((v) => new T.Vector3(...v)) }; q.uniforms.snowline = { value: DRESS[this.land].snow }; q.vertexShader = q.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 crag; varying float vCrag, vTip, vBog; varying vec3 vAt, vUp; ${ARENA}`).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nfloat level, laid = carved(position, level); if (arena.w > 0. && position.y > .04) level = max(level, smoothstep(.6, 1.6, position.z - arena.y)); /* a peak cut away before the stage is meadow, not a crater */ objectNormal = normalize(mix(objectNormal, vec3(0., 1., 0.), level));').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y = laid; vCrag = mix(crag.x, -1., level); vTip = crag.y * (1. - level); vBog = crag.z * (1. - level); vAt = transformed; vUp = objectNormal;');
      q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\n${GROUND_HEAD}`).replace('#include <map_fragment>', GROUND).replace('#include <normal_fragment_maps>', GROUND_LEAN).replace('#include <emissivemap_fragment>', GROUND_GLOW);
    }; mat.customProgramCacheKey = () => 'ground';
    const mesh = new T.Mesh(g, mat); mesh.receiveShadow = mesh.castShadow = true; mesh.customDepthMaterial = this.landShade; group.add(mesh);
    // the trees, and what grows at their feet
    const f = coast(), trees: Tree3D[] = []; for (let j = z0; j < z0 + SPAN; j++) for (let i = x0; i < x0 + SPAN; i++) if (!crowded(i, j, ENTRANCES)) for (const t of treesOn(i, j, f)) { const x = t.x / A, z = t.y / A; trees.push({ x, z, y: height(x, z) - 0.03, k: t.pine ? 12 + (t.n % 6) : t.n, size: 1.42 * (0.88 + hash(t.x | 0, t.y | 0, 240) * 0.3) }); } yield;
    const tufts = yield* sprout(x0, z0, paint, this.land, (x, z) => [height(x, z), lifted]);
    return { group, used: 0, skin: tex, trees, tufts, free: () => { g.dispose(); tex.dispose(); mat.dispose(); } };
  }
  /** Lay the ground that is in view, nearest first, and then what will come into view a few steps on: a little in each picture. */
  private stock(shot: Shot, north: number, south: number, spread: number) {
    const now = performance.now(), dx = shot.x - this.was[0], dy = shot.y - this.was[1], jump = Math.hypot(dx, dy) > 5, until = now + (shot.hurry || jump ? 400 : this.ready < 0.8 ? 90 : 12), { x, y } = shot, wide = (at: number) => (shot.mood?.cam ? shot.across * 1.15 + 1 : (shot.across / 2) * (1 + (y - at) * spread) + 4.5), /* room for what throws its shadow into the picture */ on = (i: number, j: number) => i >= -1 && j >= -1 && i * SPAN <= ISLE.w && j * SPAN <= ISLE.h; let made = false;
    if (dx || dy) this.heading = jump ? [0, 0] : [Math.sign(dx), Math.sign(dy)]; this.was = [x, y]; const [a, b] = this.heading, seen = pieces(SPAN, y - north, y + south, (at) => [x - wide(at), x + wide(at)], x, y, on), more = (h: number, way: number) => (h === way ? 8 : 3);
    const lay = (k: string, by: number) => { let c = this.chunks.get(k); if (!c && performance.now() < by) { const [i, j] = k.split(',').map(Number), q = this.digging.make(k, () => this.chunk(i, j), by); if (q) { this.chunks.set(k, (c = q)); this.outside.add(q.group); q.group.visible = false; } } if (c) c.used = now; return c; };
    for (const c of this.chunks.values()) c.group.visible = false; this.ready = 0; for (const k of seen) { const had = this.chunks.has(k), c = lay(k, until); if (c) { c.group.visible = true; this.ready++; if (!had) made = true; } } this.ready /= seen.length || 1;
    const soon = pieces(SPAN, y - north - more(b, -1), y + south + more(b, 1), (at) => [x - wide(at) - more(a, -1), x + wide(at) + more(a, 1)], x + a * 6, y + b * 6, on); for (const k of soon) { const had = this.chunks.has(k), c = lay(k, this.ready === 1 ? now + 6 : 0); if (!had && c?.skin) this.gl.initTexture(c.skin); }
    { const now_ = this.land + seen.filter((k) => this.chunks.has(k)).join(';'); if (now_ !== this.planted) { this.planted = now_; const all = seen.map((k) => this.chunks.get(k)).filter((c): c is Chunk => !!c); this.wood.plant(all.map((c) => c.trees), this.land); this.tufts = all.map((c) => c.tufts); this.sown = ''; } }
    this.digging.keep(new Set(soon)); const most = Math.max(60, soon.length + 12); if (this.chunks.size > most) for (const [k, c] of [...this.chunks].sort((p, q) => p[1].used - q[1].used).slice(0, this.chunks.size - most)) if (c.used < now) { this.outside.remove(c.group); c.free(); this.chunks.delete(k); } return made;
  }
  private skin(img: Figure3D['img'], front = false) {
    const id = front ? this.fronts.get(img) ?? this.fronts.set(img, {}).get(img)! : img; let s = this.skins.get(id); if (!s) { const map = finish(new T.CanvasTexture(img as HTMLCanvasElement), false, false); s = { lit: new T.MeshLambertMaterial({ map, alphaTest: 0.5, side: T.DoubleSide, depthFunc: front ? T.AlwaysDepth : T.LessEqualDepth, transparent: front }), ghost: new T.MeshBasicMaterial({ map, alphaTest: 0.5, color: 0xffc58a, transparent: true, opacity: 0.55, depthFunc: T.GreaterDepth, depthWrite: false }) }; s.lit.onBeforeCompile = (p) => { warmed(p, this.glow); struck(p); p.fragmentShader = p.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); }; this.skins.set(id, s); } return s;
  }
  private pose(f: Figure3D, k: number) {
    let q = this.people[k]; if (!q) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(12, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(8, 2)); g.setAttribute('normal', new T.Float32BufferAttribute([0, 0.8, 0.6, 0, 0.8, 0.6, 0, 0.8, 0.6, 0, 0.8, 0.6], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const n of ['tint', 'state', 'rim']) g.setAttribute(n, new T.Float32BufferAttribute(12, 3)); const mesh = new T.Mesh(g), ghost = new T.Mesh(g); mesh.castShadow = true; mesh.frustumCulled = ghost.frustumCulled = false; ghost.renderOrder = 5; this.scene.add(mesh, ghost); q = { mesh, ghost }; this.people.push(q); }
    const s = this.skin(f.img, f.front), cell = f.img.height === f.img.width ? f.img.width / 16 : f.img.height, W = f.img.width / cell, H = f.img.height / cell, u = (f.t % W) / W, v = 1 - Math.floor(f.t / W) / H, w = f.size ?? 1.08, x = f.x + 0.5, z = f.y + 0.78, y = this.floor(x, z) + (f.high ?? 0) - (this.indoors ? 0 : 0.03), p = q.mesh.geometry.attributes.position as T.BufferAttribute, t = q.mesh.geometry.attributes.uv as T.BufferAttribute;
    { const c = Math.cos(f.spin ?? 0), n = Math.sin(f.spin ?? 0), [a0, b0] = f.pivot ?? [0, 0.45], sx = f.sx ?? 1, sy = f.sy ?? 1; [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]].forEach(([i, j], k) => { const a = i * sx + (f.lean ?? 0) * j - a0, b = j * sy - b0, U = (a * c - b * n + a0) * w, V = (a * n + b * c + b0) * w + (f.up ?? 0); p.setXYZ(k, x + U, y + V * 0.93, z - V * 0.4); }); } const mark = (name: string, a: number, b: number, c: number) => { const t = q.mesh.geometry.attributes[name] as T.BufferAttribute; if (t.getX(0) === a && t.getY(0) === b && t.getZ(0) === c) return; for (let k = 0; k < 4; k++) t.setXYZ(k, a, b, c); t.needsUpdate = true; }; mark('tint', ...(f.tint ?? [0, 0, 0])); mark('state', f.wash ?? 0, f.shine ?? -(f.burns ?? 0), f.melt ?? 0); mark('rim', ...(f.rim ?? [0, 0, 0])); const in1 = u + 0.75 / f.img.width, in2 = u + 1 / W - 0.75 / f.img.width, L = f.flip ? in2 : in1, R = f.flip ? in1 : in2, foot = v - 1 / H + 0.75 / f.img.height, crown = v - 0.75 / f.img.height; /* a hair inside the square, or the next picture on the sheet shows along the edge */ t.setXY(0, L, foot); t.setXY(1, R, foot); t.setXY(2, R, crown); t.setXY(3, L, crown); p.needsUpdate = t.needsUpdate = true; q.mesh.material = s.lit; q.ghost.material = s.ghost; q.mesh.renderOrder = f.front ? 6 + k : 0; q.mesh.visible = true; q.ghost.visible = !f.front && !f.shy;
  }
  /** The town to show, built the first time you come to it. The last few are kept. */
  private visit(t: NonNullable<Shot['town']>): Town3D {
    let q = this.towns.find((a) => a.plan === t.plan); if (q) { this.towns.splice(this.towns.indexOf(q), 1); this.towns.push(q); return q; }
    q = new Town3D(t.plan, t.art(), this.glow, (fill, leaf) => this.grove(fill, 0, leaf), { vertexShader: SEA_V, fragmentShader: SEA_F }); this.towns.push(q); this.scene.add(q.group); if (this.towns.length > 2) { const old = this.towns.shift()!; this.scene.remove(old.group); old.free(); } return q;
  }
  /** The inside of a place with rooms, built the first time you come to it. The last few are kept, each with the light of its own lamps. */
  private walkIn(rooms: Rooms): Inside {
    let q = this.rooms.get(rooms.id); if (!q) { const room = INSIDES[TOWNS[rooms.id].kind!]!(rooms, this.glow, (fill) => this.grove(fill, this.land)); q = { room, lamp: [this.glow.glowMap.value, this.glow.glowSize.value.clone()] }; this.scene.add(room.group); } else this.rooms.delete(rooms.id);
    this.rooms.set(rooms.id, q); if (this.rooms.size > 3) { const [k, old] = this.rooms.entries().next().value!; this.rooms.delete(k); this.scene.remove(old.room.group); old.room.free?.(); old.lamp[0].dispose(); }
    this.glow.glowMap.value = q.lamp[0]; this.glow.glowSize.value.copy(q.lamp[1]); return q.room;
  }
  /** Height to stand at: the land outside, or the level floor of a room. */
  floor(x: number, z: number) { return this.indoors ? 0 : Math.max(0, carved(this.arena.value, height(x, z), x, z)); }
  /** Trees for the grounds of a castle, from the same pictures as the woods outside. */
  private grove(fill: Parameters<Grove>[0], land: number, leaf?: Parameters<Grove>[1]): T.Object3D {
    const all: Tree3D[] = []; fill((x, z, y, size, k) => { const t = leaf?.[Math.floor(hash(Math.round(x * 48), Math.round(z * 48), 585) * leaf.length)]; all.push({ x, y, z, size, k, tint: t && [0.075 * t[0], 0.17 * t[1], 0.032 * t[2]] }); }); return this.flora.grove(all, land);
  }
  /** Whether a place still has to be built before it can be seen. */
  strange(id?: number) { return id === undefined ? this.land !== LAND : !this.towns.some((t) => t.plan.id === id) && !this.rooms.has(id) && !this.citadels.has(id); }
  draw(shot: Shot): HTMLCanvasElement {
    this.turnTo(LAND);
    const wasTown = this.town, wasHall = this.citadel, was = this.indoors && !wasTown && !wasHall, halls = shot.halls ?? null, rooms = shot.rooms ?? null, town = shot.town ? this.visit(shot.town) : null, mood = shot.mood ?? {}, cam = mood.cam ?? STILL, set = mood.set ? this.sets.get(mood.set) ?? this.raise(mood.set) : null; for (const a of this.sets.values()) a.group.visible = a === set; this.indoors = !!rooms || !!set || !!town || !!halls; if (halls && !this.citadels.has(halls.id)) { const c = new Citadel(halls, this.glow); this.citadels.set(halls.id, c); this.scene.add(c.group); } this.citadel = halls ? this.citadels.get(halls.id)! : null; for (const c of this.citadels.values()) c.group.visible = c === this.citadel; this.town = town; for (const t of this.towns) t.group.visible = t === town; const room = rooms ? this.walkIn(rooms) : null, came = room !== this.inside; this.inside = room; for (const q of this.rooms.values()) q.room.group.visible = q.room === room; const light = room?.air ?? CASTLE_AIR; room?.weather?.(shot.air.night, shot.air.rain); this.outside.visible = !rooms && !set && !town && !halls; this.glow.indoors.value = rooms || halls ? 1 : 0; this.glow.beat.value = shot.time;
    const field = this.arena.value, before = field.w * 1e4 + field.x * 100 + field.y; if (shot.clearing && !rooms && !set && !town && !halls) field.set(shot.x + 0.5, shot.y + 0.6, shot.across * 0.44 + 0.2, PLAIN + 0.03); else field.set(0, 0, 0, 0); if (field.w * 1e4 + field.x * 100 + field.y !== before) this.gl.shadowMap.needsUpdate = true;
    const tick = performance.now(), took = tick - this.last; this.last = tick; if (took < 400 && !shot.hurry && this.ready > 0.99) { this.slow += (took - this.slow) * 0.06; if (++this.beat > 50 && this.slow > 30 && this.fine > 0.45) { this.fine *= 0.8; this.beat = 0; this.slow = 20; } } // give up some sharpness if the frames come slowly
    const { air, time } = shot, most = 1.5e6 * this.fine, k = Math.min(1, Math.sqrt(most / (shot.w * shot.h))), w = Math.max(2, Math.round(shot.w * k)), h = Math.max(2, Math.round(shot.h * k)); if (this.canvas.width !== w || this.canvas.height !== h) { this.gl.setSize(w, h, false); this.target.setSize(w, h); }
    const wild = !!shot.clearing && !this.indoors, off = (wild ? -0.1 : 0.045) + (shot.lift ?? 0), slope = (() => { if (!wild) return shot.pitch; return clamp(Math.atan(Math.tan((21 * Math.PI) / 180) * (0.4 - 2 * off)), 0.13, 0.27); })(); if (this.eye.fov !== (wild ? 42 : 28)) this.eye.fov = wild ? 42 : 28; // a fight in the open is seen from lower down and through a wider glass, with the sky over it
    // the camera hangs south of the hero and looks down the slope at them
    const e = this.eye, tan = Math.tan((e.fov * Math.PI) / 360), far = shot.across / (2 * tan * (w / h)), cx = shot.x + 0.5, cz = shot.y + 0.5, cy = rooms || set || town || halls ? 0.3 : this.floor(cx, cz) * 0.6 + 0.2, up = Math.sin(slope) * far, back = Math.cos(slope) * far; e.aspect = w / h; { const d = far * cam.near, p = wild ? Math.max(0.1, slope + cam.pitch * 0.7) : shot.pitch + cam.pitch, X = cx + cam.x, Y = cy + cam.y, Z = cz + cam.z, b = Math.cos(p) * d; e.position.set(X + Math.sin(cam.yaw) * b, Y + Math.sin(p) * d, Z + Math.cos(cam.yaw) * b); e.lookAt(X, Y, Z); if (cam.roll) e.rotateZ(cam.roll); } e.setViewOffset(w, h, 0, h * off, w, h); e.updateProjectionMatrix(); e.updateMatrixWorld();
    const top = slope - Math.atan(tan * (1 - 2 * off)), low = slope + Math.atan(tan * (1 + 2 * off)), north = wild ? 17 : Math.min(26, (up + cy) / Math.tan(top) - back + 1), south = back - up / Math.tan(low) + 3; let made = set ? false : halls ? this.citadel!.update(halls, cx, cz, time, tick, this.citadel !== wasHall) : room ? room.update(rooms!, cx, cz, time, tick, !was || came) : town ? town.stock(cx, cz, shot.across / 2, back / far / far, north, south, cam, tick + (town !== wasTown || shot.hurry ? 400 : town.ready < 0.8 ? 90 : 12), (t) => this.gl.initTexture(t)) : this.stock(shot, north, south, back / far / far);
    if (shot.vessel) { const v = shot.vessel, b = (this.boat ??= launch(this.outside)), m = time; b.g.visible = true; b.g.scale.setScalar(0.6); b.g.position.set(v.x + 0.5, 0.2 + Math.sin(m * 1.7) * 0.035, v.y + 0.5); b.g.rotation.set(Math.sin(m * 1.35 + 1) * 0.06, Math.atan2(-v.dx, -v.dy) + Math.sin(m * 0.5) * 0.04, Math.sin(m * 1.05) * 0.075, 'YXZ'); b.sail.scale.z = 1 + Math.sin(m * 2.3) * 0.08; } else if (this.boat) this.boat.g.visible = false;
    this.people.forEach((q) => { q.mesh.visible = q.ghost.visible = false; }); this.feet.clear(); shot.figures.forEach((f, i) => { this.pose(f, i); if (!f.front && !f.shy && (f.melt ?? 0) < 0.5 && (wild || this.indoors) && (f.size ?? 1.08) > 0.4) { const x = f.x + 0.5, z = f.y + 0.78, w = f.size ?? 1.08; this.feet.put(x, this.floor(x, z) + 0.012, z - 0.02, w * 0.98 * (f.sx ?? 1), Math.max(0, (f.high ?? 0) + (f.up ?? 0))); } });
    const open = this.outside.visible, tone = DRESS[open ? this.land : 0].light, [r, g, b] = air.amb.map((v, i) => v * tone[i]), lin = (v: number) => Math.pow(clamp(v, 0, 1.2), 1.5) * (1 - air.night * 0.42), n = air.night, low2 = Math.abs(air.sun), L = this.sun; const dir = new T.Vector3(-7.5 * Math.tanh(air.sun * 4.5), 8 - low2 * 3, 5).normalize(); if (n > 0.6) dir.set(-0.62, 0.7, 0.45).normalize();
    const snapX = Math.round(cx * 4) / 4, snapZ = Math.round((cz - 3) * 4) / 4; L.target.position.set(snapX, 0, snapZ); L.position.copy(L.target.position).addScaledVector(dir, 35); L.color.setRGB(lin(r) * 1.02, lin(g) * 0.98, lin(b) * 0.9); L.intensity = (3.3 - n * 1.9) * (1 - air.rain * 0.72); this.sky.color.setRGB(lin(r) * 0.85, lin(g) * 0.95, lin(b) * 1.15); this.sky.groundColor.setRGB(lin(r) * 0.55, lin(g) * 0.5, lin(b) * 0.42); this.sky.intensity = 0.95 + n * 0.55 + air.rain * 0.75;
    if (open || town) { const k = clamp((r - b) * 2.2) * (1 - n) * (1 - air.rain * 0.8); this.sky.color.lerp(new T.Color(0.44, 0.38, 0.78), k * 0.8); this.sky.groundColor.lerp(new T.Color(0.4, 0.26, 0.3), k * 0.7); this.sky.intensity += k * 0.35; L.color.lerp(new T.Color(1, 0.56, 0.27), k * 0.7); L.intensity += k * 1.3; } // low sun: gold where it falls, violet where it does not
    if (room) { // steady light under the place's own roofless sky: cool from above, warm from its torches
      this.ready = 1; dir.set(...light.from).normalize(); L.position.copy(L.target.position).addScaledVector(dir, 35); L.color.setRGB(...light.sun); L.intensity = light.sunlight; this.sky.color.setRGB(...light.sky); this.sky.groundColor.setRGB(...light.ground); this.sky.intensity = light.skylight;
    }
    if (halls) { // the fortress has a hot dusk over it, the Conclave no sky at all
      const deep = this.citadel!.id === 31; this.ready = 1; dir.set(-0.52, 0.8, 0.36).normalize(); L.position.copy(L.target.position).addScaledVector(dir, 35); L.color.setRGB(...(deep ? [0.5, 0.85, 0.95] : [1, 0.78, 0.82]) as [number, number, number]); L.intensity = deep ? 0.75 : 0.62; this.sky.color.setRGB(...(deep ? [0.3, 0.55, 0.7] : [0.52, 0.46, 0.9]) as [number, number, number]); this.sky.groundColor.setRGB(...(deep ? [0.1, 0.45, 0.36] : [0.55, 0.32, 0.26]) as [number, number, number]); this.sky.intensity = deep ? 0.8 : 0.62;
    }
    if (town) { // out of doors, under the same sky as the land, with the town's own lamps
      this.ready = town.ready; made = town.update(cx, cz, tick, town !== wasTown, { dusk: clamp(n * 1.35 + air.rain * 0.25), night: n, rain: air.rain, amb: new T.Vector3(lin(r), lin(g), lin(b)).multiplyScalar(1 + n * 0.25), glow: new T.Vector3(lin(r) * 1.4, lin(g) * 1.3, lin(b) * 1.1), sunward: dir }, time) || made;
    }
    { // the shadow's own grid moves by whole dots, so that no edge crawls as you walk
      const c = L.shadow.camera, z = dir, X = new T.Vector3(0, 1, 0).cross(z).normalize(), Y = z.clone().cross(X), t = L.target.position, tx = (c.right - c.left) / L.shadow.mapSize.x, ty = (c.top - c.bottom) / L.shadow.mapSize.y, a = t.dot(X), b = t.dot(Y); t.addScaledVector(X, Math.round(a / tx) * tx - a).addScaledVector(Y, Math.round(b / ty) * ty - b); L.position.copy(t).addScaledVector(z, 35);
    }
    for (const l of this.lamps) { l.color.set(0xffa050); l.distance = 6.5; }
    const near = ENTRANCES.map((q) => ({ q, d: Math.hypot(q.x + 1 - cx, q.y + q.h - cz) })).sort((p, q) => p.d - q.d); this.lamps.forEach((p, i) => { const dusk = clamp(n * 1.4 + air.rain * 0.25); if (i === 0) { p.position.set(cx - (wild ? shot.across * 0.3 : 0.2), this.floor(cx, cz) + (wild ? 1.3 : 1.1), cz + (wild ? 1.3 : 0.9)); if (wild) p.distance = 5; p.intensity = dusk * (wild ? 3.4 : 2.6) * (0.94 + 0.06 * Math.sin(time * 9)); } else { const { q } = near[i - 1]; p.position.set(q.x + 1, PLAIN + 0.9, q.y + q.h + 0.7); p.intensity = dusk * 2.8; } }); if (room) this.lamps.forEach((p, i) => { p.intensity = 0; if (i === 0) { p.position.set(cx + 0.1, light.high, cz + 0.8); p.color.setRGB(...light.lamp); p.distance = light.reach; p.intensity = light.lamplight * (room.air ? 0.94 + 0.06 * Math.sin(time * 9) * Math.sin(time * 5.3) : 1); } if (i === 1) { p.position.set(room.pool.x, 1.4, room.pool.y + 0.6); p.intensity = light.pool?.[1] ?? rooms!.vision * 5; } }); if (halls) this.lamps.forEach((p, i) => { p.intensity = 0; if (i === 0) { p.position.set(cx + 0.1, 1.7, cz + 0.8); p.intensity = 2.6; } if (i === 1 && halls.id === 31) { p.position.set(this.citadel!.pool.x, 1.8, this.citadel!.pool.y + 0.4); p.intensity = 2 + halls.stir * 5; } }); if (town) this.lamps.forEach((p, i) => { if (i) p.intensity = 0; }); this.lamps[1].color.set(rooms ? 0x7fa8ff : halls ? 0xff4a6a : 0xffa050); if (light.pool) this.lamps[1].color.setRGB(...light.pool[0]); { const k = clamp(n * 1.5 + air.rain * 0.3), { lit, fires } = this.lands[this.land].built; this.dusk.value = k; for (const m of lit) m.emissiveIntensity = k * 1.9; for (const m of fires) m.emissiveIntensity = (0.75 + k * 1.3) * (0.92 + 0.08 * Math.sin(time * 9) * Math.sin(time * 5.3)); }
    if (set) { this.ready = 1; set.light(L, this.sky, this.lamps, dir, time, cx, cz, mood.aura); }
    { const what = this.outside.visible ? this.planted : town ? town.plan.id + ':' + town.group.id + town.tuftKey() : room ? room : null; if (what !== this.sown) { this.sown = what; this.meadow.sow(this.outside.visible ? this.tufts : town ? town.tufts() : room?.tufts ? [room.tufts] : []); } }
    this.fx.plenty = Math.min(1, Math.max(0.35, this.fine * 1.15)); this.fx.update(Math.min(0.1, took / 1000) * (mood.pace ?? 1), e, h, this.lamps.slice(rooms || halls ? 2 : 1));
    { const F = this.flora.u; F.wind.value = time; F.gale.value = air.rain; SETTLED.value = F.snow.value = rooms || halls ? 0 : Math.max(air.snow, town?.plan.style.drift === 'snow' ? 0.75 : 0); F.dusk.value = this.dusk.value; F.gap.value.set(shot.x + 0.5, shot.y + 0.5, shot.clearing); F.hero.value.set(cx, this.indoors ? 0 : this.floor(cx, cz + 0.28), cz + 0.28, shot.clearing || rooms || halls || set ? 0.001 : 1); this.blooms.value = BLOOMS[this.land]; } this.sea.position.set(Math.round(cx), 0, Math.round(cz)); const U = this.seaU; U.time.value = time; U.night.value = n; U.rain.value = air.rain; U.amb.value.set(lin(r), lin(g), lin(b)).multiplyScalar(1 + n * 0.25); U.glow.value.set(lin(r) * 1.4, lin(g) * 1.3, lin(b) * 1.1); U.sunward.value.copy(dir);
    this.flurry.update(rooms || set ? null : air.snow > 0.3 && !halls ? 'snow' : town ? town.plan.style.drift : DRESS[this.land].drift, cx, cz, time, new T.Vector3(lin(r), lin(g), lin(b)).multiplyScalar(0.9 + n * 0.3), town?.shelter);
    if (made || shot.moving || ++this.shade % 8 === 0) this.gl.shadowMap.needsUpdate = true;
    this.gl.setRenderTarget(this.target); this.gl.setClearColor(rooms || set || halls ? new T.Color(...(room ? light.back : ([0.01, 0.02, 0.02] as const))) : new T.Color(lin(r) * 0.3, lin(g) * 0.4, lin(b) * 0.42)); const P = this.postU; if (wild) { const b = tints(air, this.land).brim; this.gl.setClearColor(new T.Color(b[0], b[1], b[2])); } this.gl.render(this.scene, e); P.size.value.set(w, h); P.focus.value = far * cam.near; { P.vault.value = wild ? 1 : 0; P.land_.value = this.land; if (wild) { const q = tints(air, this.land); P.lens.value.copy(e.position); P.zenith.value.set(...(q.zenith as [number, number, number])); P.brim.value.set(...(q.brim as [number, number, number])); P.orbLit.value.set(...(q.orb as [number, number, number])); P.orbAt.value.set(...q.at); P.omen.value = (field.x * 7.31 + field.y * 3.17) % 97; } } P.warp.value.set(...(mood.warp ?? [0, 0, 0, 0])); P.wash.value.set(...(mood.wash ?? [0, 0, 0, 0])); P.burst.value.set(...(mood.burst ?? [0, 0, 0])); P.time.value = time; P.rain.value = air.rain; P.night.value = n; P.blur.value = h / 105; P.haze.value.set(lin(r) * 0.62, lin(g) * 0.72, lin(b) * 0.86).multiplyScalar(1 - air.rain * 0.3); { const out = rooms || set || halls ? 0 : 1 - (town?.under ?? 0) * 0.92, st = town?.plan.style; P.open.value = rooms || set || halls ? 0 : 1; const dry = town?.shelter ?? OPEN; P.roofs.value = dry.map; P.plot.value = dry.plot; P.fog.value = Math.max(air.fog, st?.haze ?? 0); P.clear.value.set(cx, cz, Math.max(3, shot.clearing * shot.across * 0.5)); P.snow.value = Math.max(air.snow, st?.drift === 'snow' ? 0.75 : 0); P.gold.value = clamp((r - b) * 2.4) * (1 - air.rain) * (1 - n) * (1 - air.fog * 0.5); if (air.flash > 0.01) { const f = air.flash * 0.24 * out; P.burst.value.add(new T.Vector3(f * 0.8, f * 0.88, f)); } (P.back.value as T.Matrix4).multiplyMatrices(e.matrixWorld, e.projectionMatrixInverse); } 
    if (wild) { P.haze.value.copy(P.brim.value).multiplyScalar(0.86); P.blur.value = h / 150; }
    if (room) { P.haze.value.set(...light.haze); P.rain.value = 0; P.night.value = light.night; P.blur.value = h / light.soft; }
    if (halls) { P.haze.value.set(...(halls.id === 31 ? [0.02, 0.1, 0.09] : [0.09, 0.05, 0.08]) as [number, number, number]); P.rain.value = 0; P.night.value = 0.4; P.blur.value = h / 150; } if (set) { P.haze.value.set(...set.haze); P.rain.value = 0; P.night.value = 0.5; P.blur.value = h / 130; } 
    this.gl.setRenderTarget(null); this.gl.render(this.post, this.flat); return this.canvas;
  }
  /** Level ground near a spot where a fight can be staged, so nobody floats beside a cliff. Only the view moves there. */
  stage(x: number, y: number, wide: number, afloat: boolean): [number, number] {
    const key = `${x},${y},${wide},${afloat}`; if (this.set.key === key) return this.set.at; let best = 1e9, at: [number, number] = [x, y];
    for (let j = y - 7; j <= y + 7; j++) for (let i = x - 7; i <= x + 7; i++) {
      let cost = Math.hypot(i - x, j - y) * 0.09; if (cost >= best) continue;
      for (const [dx, dz] of [[-0.34, 0], [-0.15, 0.5], [0.05, 0], [0.2, 0.4], [0.36, 0], [0.1, -1.2], [-0.2, 1.4], [0.2, 1.6]]) { const h = height(i + 0.5 + dx * wide, j + 0.78 + dz); cost += afloat ? (h > -0.05 ? 1 : 0) : (h < 0.12 ? 1 : 0) + Math.min(0.12, Math.abs(h - PLAIN) * 0.2); }
      for (const e of ENTRANCES) if (Math.abs(e.x + 1 - i - 0.5) < wide * 0.5 + 1 && e.y + e.h > j - 1 && e.y < j + 12) cost += 2;
      if (cost < best) { best = cost; at = [i, j]; }
    }
    this.set = { key, at }; return at;
  }
  private raise(kind: SetKind) { const a = new Arena(kind); this.sets.set(kind, a); this.scene.add(a.group); this.gl.shadowMap.needsUpdate = true; return a; }
  /** Where any point falls in the last picture, from 0 to 1 across and down. */
  aim(x: number, y: number, z: number): [number, number] { const v = new T.Vector3(x, y, z).project(this.eye); return [(v.x + 1) / 2, (1 - v.y) / 2]; }
  /** Where a spot on the map falls in the last picture, from 0 to 1 across and down. */
  spot(x: number, z: number, up = 0): [number, number] { const v = new T.Vector3(x, this.floor(x, z) + up, z).project(this.eye); return [(v.x + 1) / 2, (1 - v.y) / 2]; }
  /** The map spot under a point of the picture. A building counts as the squares it stands on, for it hides the ground behind it. */
  pick(u: number, v: number): [number, number] {
    const p = new T.Vector3(u * 2 - 1, 1 - v * 2, 0.5).unproject(this.eye), o = this.eye.position, d = p.sub(o).normalize(), c = Math.min(-0.05, d.y); if (this.indoors) { const s = -o.y / c; return [o.x + d.x * s, o.z + d.z * s]; } let s = (3 - o.y) / c;
    const hit = this.lands[this.land] && new T.Raycaster(o, d).intersectObject(this.lands[this.land].built.group)[0], on = hit && ENTRANCES.find((e) => Math.abs(hit.point.x - e.x - e.w / 2) < e.w / 2 + 1 && Math.abs(hit.point.z - e.y - e.h / 2) < e.h / 2 + 1);
    for (let i = 0; i < 400; i++) { const x = o.x + d.x * s, z = o.z + d.z * s; if (on && s >= hit.distance) return [clamp(hit.point.x, on.x, on.x + on.w - 0.01), clamp(hit.point.z, on.y, on.y + on.h - 0.01)]; if (o.y + d.y * s <= this.floor(x, z)) return [x, z]; s += 0.05; }
    return [o.x + d.x * s, o.z + d.z * s];
  }
}
