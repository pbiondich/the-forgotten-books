// The two dungeons in first person: the original's stone, doors and creatures, built solid and lit by the torch in your hand.
// It is told what happened (`react`) and draws what is there (`draw`); the rules are in src/dungeon.ts.
// One square is 2 units wide and 2 high. North is -z.
import * as T from 'three';
import stoneArt from '../web/art/dungeon-stone.png'; import foesArt from '../web/art/dungeon-foes.png'; import castArt from '../web/art/cast96.png'; import { DUNGEON_KEYS, figure } from './cast.ts';
import { Effects, type RGB } from './fx3d.ts';
import { finish } from './mason.ts';
import { hash } from './redraw.ts';
import { FLAME_F, FLAME_V } from './keep3d.ts';
import { BEAR, CHEST, COFFIN, DOWN, HOLE, PIT, ROCK, UP, URN, cellAt, look, mobsHere, wallAt, type Delve, type Mob } from './dungeon.ts';
import type { Event } from './game.ts';

const H = 2, EYE = 1.02, BACK = 0.62, WAYS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const, S = 168;
const ease = (q: number) => q * q * (3 - 2 * q), clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
type Pt = [number, number, number];
/** Faces gathered into one mesh. */
class Faces {
  p: number[] = []; n: number[] = []; u: number[] = []; c: number[] = [];
  quad(a: Pt, b: Pt, c: Pt, d: Pt, n: Pt, uv: [number, number, number, number] = [0, 0, 1, 1], shade: [number, number, number, number] = [1, 1, 1, 1]) { // a b along the foot, c d back along the top, seen from the side n points to
    const [u0, v0, u1, v1] = uv, P = [a, b, c, d], U = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    for (const i of [0, 1, 2, 0, 2, 3]) { this.p.push(...P[i]); this.n.push(...n); this.u.push(...U[i]); this.c.push(shade[i], shade[i], shade[i]); }
  }
  geometry() { const g = new T.BufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['color', this.c, 3]] as const) g.setAttribute(k, new T.Float32BufferAttribute(a, s)); return g; }
}
interface Look { tint: number; fog: number; torch: number; flame: number; sky: number; foot: number }
const LOOKS: Record<number, Look> = { 26: { tint: 0xc4d2d6, fog: 0x070b0c, torch: 0xffc48c, flame: 0xff9a40, sky: 0x39443f, foot: 0x1d1510 }, 27: { tint: 0xb4a4e0, fog: 0x0c0613, torch: 0xffbc92, flame: 0x7dff9a, sky: 0x453463, foot: 0x230f22 } };
interface Beast { mesh: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>; x: number; z: number; kind: number; lunge: number; hit: number; born: number; dying: number; u: { burn: { value: number }; flash: { value: number } }; seed: number; id: number; pose: ((blow: boolean) => void) | null }
interface Leaf { hinge: T.Group; x: number; y: number; dir: number; open: number }

/** What shines by itself on a creature: 1 embers and hot metal, 2 pale blue fire, 3 green eyes and lightning. */
const GLOW: Record<string, number> = { drone: 1, thunder: 1, rotan: 1, warlock: 2, wraith: 2, mindzap: 3, squealer: 1 };
export class Dungeon3D {
  readonly canvas: HTMLCanvasElement; lost = false; ready = false; readonly fx = new Effects();
  private gl: T.WebGLRenderer; private scene = new T.Scene(); private eye = new T.PerspectiveCamera(74, 1, 0.05, 40); private level = new T.Group(); private hand = new T.Group();
  private stone!: { wall: T.Texture; door: T.Texture; floor: T.Texture; roof: T.Texture; bump: Record<string, T.Texture> }; private foes!: T.Texture; private cast!: T.Texture;
  private torch = new T.SpotLight(0xffb066, 21, 18, 1.15, 0.9, 1.1); private halo = new T.PointLight(0xffb066, 5, 7, 1.6); private sky = new T.HemisphereLight(0x39443f, 0x1d1510, 1.2); private lamps = [0, 1, 2].map(() => new T.PointLight(0xffffff, 0, 8, 1.7)); private flares = [0, 1].map(() => new T.PointLight(0xffffff, 0, 8, 1.6));
  private sconces: { x: number; y: number; z: number }[] = []; private leaves: Leaf[] = []; private lids = new Map<string, { lid: T.Object3D; t: number }>(); private things = new Map<string, { g: T.Object3D; x: number; z: number; ry: number; k: number }>(); private beasts = new Map<number, Beast>(); private beat = { value: 0 };
  private built = ''; private hold = 0; private kept: { d: Delve; level: number } | null = null; private blade = new T.Group(); private swung = -9; private last = 0;
  private at = { x: 0, z: 0, y: EYE, yaw: 0 }; private from = { x: 0, z: 0, yaw: 0 }; private to = { x: 0, z: 0, yaw: 0 }; private moved = -9; private long = 0.2; private bumped = -9; private jolt = -9; private frozen = false; private drop: { t: number; way: number; how: 'fall' | 'climb'; turned: boolean } | null = null;
  constructor(private calm: boolean) {
    this.gl = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); this.canvas = this.gl.domElement; this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = T.PCFShadowMap; this.gl.toneMapping = T.ACESFilmicToneMapping; this.gl.toneMappingExposure = 1.25;
    this.canvas.addEventListener('webglcontextlost', () => { this.lost = true; }); this.canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.gl.shadowMap.needsUpdate = true; });
    this.torch.castShadow = true; this.torch.shadow.mapSize.set(1024, 1024); this.torch.shadow.camera.near = 0.3; this.torch.shadow.camera.far = 16; this.torch.shadow.bias = -0.002; this.torch.shadow.normalBias = 0.03; this.eye.rotation.order = 'YXZ';
    this.scene.add(this.level, this.eye, this.sky, ...this.lamps, ...this.flares, this.fx.group); this.eye.add(this.torch, this.torch.target, this.halo, this.hand); this.torch.position.set(-0.28, 0.12, 0.15); this.torch.target.position.set(0.05, -0.12, -4); this.halo.position.set(-0.35, -0.05, -0.3);
    this.arm(); const load = (src: string) => new Promise<HTMLImageElement>((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = src; });
    void Promise.all([load(stoneArt), load(foesArt), load(castArt)]).then(([a, b, c]) => { this.cut(a); this.cast = finish(new T.Texture(c), false); this.cast.needsUpdate = true; this.foes = finish(new T.Texture(b), false); this.foes.needsUpdate = true; this.ready = true; });
  }
  static make(calm: boolean): Dungeon3D | null { try { return new Dungeon3D(calm); } catch { return null; } }

  /** The four squares of stone, with their relief read from how light each dot is. */
  private cut(img: HTMLImageElement) {
    const one = (i: number, wrap: boolean) => {
      const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(img, i * S, 0, S, S, 0, 0, S, S); const b = document.createElement('canvas'); b.width = b.height = S; const h = b.getContext('2d')!; h.filter = 'grayscale(1) blur(1.6px) contrast(1.5)'; h.drawImage(c, 0, 0);
      const bump = new T.CanvasTexture(b); if (wrap) bump.wrapS = bump.wrapT = T.RepeatWrapping; return [finish(new T.CanvasTexture(c), wrap), bump] as const;
    };
    const [wall, b0] = one(0, true), [door, b1] = one(1, false), [floor, b2] = one(2, true), [roof, b3] = one(3, true); this.stone = { wall, door, floor, roof, bump: { wall: b0, door: b1, floor: b2, roof: b3 } };
  }
  private matter(k: 'wall' | 'door' | 'floor' | 'roof', look: Look, relief = 5) { return new T.MeshStandardMaterial({ map: this.stone[k], bumpMap: this.stone.bump[k], bumpScale: relief, roughness: 0.82, metalness: 0.02, color: look.tint, vertexColors: true }); }

  /** What you hold: a torch on the left, a blade on the right. */
  private arm() {
    const wood = new T.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.9 }), iron = new T.MeshStandardMaterial({ color: 0x4a5664, roughness: 0.45, metalness: 0.5, emissive: 0x10161e }), brass = new T.MeshStandardMaterial({ color: 0x5a3e14, roughness: 0.5, metalness: 0.4, emissive: 0x1a0f03 });
    const t = new T.Group(), stick = new T.Mesh(new T.CylinderGeometry(0.028, 0.02, 0.5, 7), wood), cup = new T.Mesh(new T.CylinderGeometry(0.05, 0.034, 0.09, 8), brass); cup.position.y = 0.26; t.add(stick, cup, this.flame(0.2, 0.34, 0.45)); t.position.set(-0.52, -0.42, -0.82); t.rotation.set(0.12, 0, 0.13);
    const steel = new T.Shape(); steel.moveTo(-0.035, 0); steel.lineTo(-0.028, 0.62); steel.lineTo(0, 0.74); steel.lineTo(0.028, 0.62); steel.lineTo(0.035, 0); const edge = new T.Mesh(new T.ExtrudeGeometry(steel, { depth: 0.008, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.01, bevelSegments: 1 }), iron), guard = new T.Mesh(new T.BoxGeometry(0.2, 0.035, 0.045), brass), grip = new T.Mesh(new T.CylinderGeometry(0.018, 0.02, 0.17, 7), wood), ball = new T.Mesh(new T.SphereGeometry(0.03, 8, 6), brass); grip.position.y = -0.1; ball.position.y = -0.2; this.blade.add(edge, guard, grip, ball);
    t.scale.setScalar(0.72); this.blade.scale.setScalar(0.8); this.hand.add(t, this.blade); this.hand.traverse((o) => { o.castShadow = false; o.frustumCulled = false; });
  }
  private flame(w: number, h: number, y: number) { const g = new T.PlaneGeometry(w, h); g.setAttribute('seed', new T.Float32BufferAttribute(Array(4).fill(Math.random()), 1)); const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { beat: this.beat }, vertexShader: FLAME_V, fragmentShader: FLAME_F, side: T.DoubleSide })); m.position.y = y; return m; }

  // ---- building a level ------------------------------------------------------------------------------
  private build(d: Delve, level: number) {
    const key = `${d.id}/${level}/${d.cells[level]}`; if (key === this.built || (this.last < this.hold && this.built.startsWith(`${d.id}/${level}/`))) return; const same = this.built.startsWith(`${d.id}/${level}/`); this.built = key; const look = LOOKS[d.id];
    this.level.traverse((o) => { const m = o as T.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as T.Material).dispose?.(); } }); this.level.clear(); this.leaves = []; this.sconces = []; this.things.clear(); const lids = new Map(this.lids); this.lids.clear(); if (!same) { this.beasts.clear(); this.fx.clear(); }
    if (same) for (const b of this.beasts.values()) this.level.add(b.mesh);
    this.scene.fog = new T.FogExp2(look.fog, 0.115); this.scene.background = new T.Color(look.fog); this.sky.color.set(look.sky); this.sky.groundColor.set(look.foot); this.torch.color.set(look.torch); this.halo.color.set(look.torch);
    const wall = new Faces(), door = new Faces(), leaf = this.matter('door', look), floor = new Faces(), roof = new Faces(), k0 = d.id * 40 + level, tile = (x: number, y: number, k: number) => 0.86 + 0.22 * hash(x, y, k0 + k);
    leaf.side = T.DoubleSide; const cell = (x: number, y: number) => cellAt(d, x, y, level);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const k = cell(x, y); if (k === ROCK) continue; const X = x * 2, Z = y * 2, low = k === PIT || k === DOWN, high = k === HOLE || k === UP;
      const flag = (f: Faces, Y: number, up: number, gap: boolean, s: number) => { // the floor or roof, with a square left out of the middle for a pit or a hole
        const cuts: [number, number, number, number][] = gap ? [[0, 0, 2, 0.45], [0, 1.55, 2, 2], [0, 0.45, 0.45, 1.55], [1.55, 0.45, 2, 1.55]] : [[0, 0, 2, 2]];
        for (const [a, b, c, e] of cuts) { const uv: [number, number, number, number] = [(X + a) / 2, -(Z + e) / 2, (X + c) / 2, -(Z + b) / 2], t: [number, number, number, number] = [s, s, s, s]; if (up > 0) f.quad([X + a, Y, Z + e], [X + c, Y, Z + e], [X + c, Y, Z + b], [X + a, Y, Z + b], [0, 1, 0], uv, t); else f.quad([X + c, Y, Z + e], [X + a, Y, Z + e], [X + a, Y, Z + b], [X + c, Y, Z + b], [0, -1, 0], [uv[2], uv[1], uv[0], uv[3]], t); }
        if (gap) { const [y0, y1] = up > 0 ? [Y - 2.6, Y] : [Y, Y + 2.6], dim = up > 0 ? [0.02, 0.6] : [0.6, 0.02], a = 0.45, b = 1.55; for (const [p, q, n] of [[[a, a], [b, a], [0, 0, 1]], [[b, b], [a, b], [0, 0, -1]], [[a, b], [a, a], [1, 0, 0]], [[b, a], [b, b], [-1, 0, 0]]] as [number[], number[], Pt][]) wall.quad([X + p[0], y0, Z + p[1]], [X + q[0], y0, Z + q[1]], [X + q[0], y1, Z + q[1]], [X + p[0], y1, Z + p[1]], n, [0, 0, 0.55, 1.3], [dim[0], dim[0], dim[1], dim[1]]); }
      };
      flag(floor, 0, 1, low, tile(x, y, 1)); flag(roof, H, -1, high, tile(x, y, 2) * 0.8);
      for (let w = 0; w < 4; w++) {
        const [dx, dy] = WAYS[w], v = wallAt(d, x, y, w, level), shut = v === 1 || cell(x + dx, y + dy) === ROCK; if (!shut && v !== 2) continue;
        // the foot of the wall from left to right as you face it
        const cx = X + 1 + dx, cz = Z + 1 + dy, rx = -dy, rz = dx, n: Pt = [-dx, 0, -dy], p = (s: number, h: number): Pt => [cx + rx * s, h, cz + rz * s], t = tile(x * 4 + w, y, 3), dim = t * 0.5;
        const slab = (f: Faces, a: number, b: number, h0: number, h1: number, flip: boolean, off: number) => { const sh = (h: number) => t * (h < 0.3 ? 0.55 : h > 1.7 ? 0.7 : 1), u = (s: number) => ((flip ? -s : s) + 1) / 2 + off; f.quad(p(a, h0), p(b, h0), p(b, h1), p(a, h1), n, [u(a), h0 / 2, u(b), h1 / 2], [sh(h0), sh(h0), sh(h1), sh(h1)]); };
        if (shut) { const flip = hash(x, y, k0 + w) > 0.5, off = ((hash(y, x, k0 + w) * 7) | 0) / 7; for (const [h0, h1] of [[0, 0.35], [0.35, 1.6], [1.6, H]]) slab(wall, -1, 1, h0, h1, flip, off); if (hash(x * 3 + w, y * 5, k0 + 9) < 0.085 && k < BEAR + 1 && this.sconces.length < 26) this.sconce(p(0, 1.18), n, look); }
        else {
          const L = -0.64, R = 0.72, top = 1.67; slab(door, -1, L, 0, H, false, 0); slab(door, R, 1, 0, H, false, 0); slab(door, L, R, top, H, false, 0);
          const hinge = new T.Group(), lf = new Faces(); hinge.position.set(...p(L, 0)); hinge.position.x += n[0] * 0.03; hinge.position.z += n[2] * 0.03; hinge.rotation.y = Math.atan2(-rz, rx); const W = R - L, uL = (L + 1) / 2, uR = (R + 1) / 2; lf.quad([0, 0, 0], [W, 0, 0], [W, top, 0], [0, top, 0], [0, 0, 1], [uL, 0, uR, top / 2], [dim, dim, t, t]); const m = new T.Mesh(lf.geometry(), leaf); m.receiveShadow = true; hinge.add(m); this.level.add(hinge); this.leaves.push({ hinge, x, y, dir: w, open: 0 }); hinge.userData.turn = hinge.rotation.y;
        }
      }
      this.furnish(k, X + 1, Z + 1, `${x},${y}`, look, lids, hash(x, y, k0 + 5));
    }
    for (const [f, m] of [[wall, this.matter('wall', look, 7)], [door, this.matter('door', look)], [floor, this.matter('floor', look, 6)], [roof, this.matter('roof', look, 6)]] as const) { const o = new T.Mesh(f.geometry(), m); o.receiveShadow = true; this.level.add(o); }
  }
  private sconce([x, y, z]: Pt, n: Pt, look: Look) {
    const g = new T.Group(), iron = new T.MeshStandardMaterial({ color: 0x3a3230, roughness: 0.6, metalness: 0.5 }), arm = new T.Mesh(new T.BoxGeometry(0.05, 0.05, 0.16), iron), cup = new T.Mesh(new T.CylinderGeometry(0.09, 0.04, 0.12, 7), iron); arm.position.z = 0.08; cup.position.set(0, 0.05, 0.16); g.add(arm, cup);
    const f = this.flame(0.24, 0.42, 0.3); f.position.z = 0.16; if (look.flame !== 0xff9a40) (f.material as T.ShaderMaterial).fragmentShader = FLAME_F.replace(/gl_FragColor = vec4\((.*), 1\.\); }$/, 'vec3 c = $1; gl_FragColor = vec4(c.brg * vec3(.55, 1., .75) + c.g * .15, 1.); }'); g.add(f); g.position.set(x, y, z); g.rotation.y = Math.atan2(n[0], n[2]); this.level.add(g); this.sconces.push({ x: x + n[0] * 0.32, y: y + 0.38, z: z + n[2] * 0.32 });
  }
  private furnish(k: number, x: number, z: number, id: string, look: Look, lids: Map<string, { lid: T.Object3D; t: number }>, h: number) {
    const add = (g: T.BufferGeometry, color: number, o: { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; metal?: number; rough?: number; glow?: number } = {}, into: T.Object3D = here) => { const m = new T.Mesh(g, new T.MeshStandardMaterial({ color, roughness: o.rough ?? 0.75, metalness: o.metal ?? 0, emissive: o.glow ?? 0 })); m.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0); m.rotation.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0); m.castShadow = m.receiveShadow = true; into.add(m); return m; };
    const here = new T.Group(); here.position.set(x, 0, z); const box = (w: number, t: number, d: number) => new T.BoxGeometry(w, t, d), steel = { metal: 0.6, rough: 0.35 };
    if (k === UP || k === DOWN) { const y0 = k === UP ? 0 : -2.4, y1 = k === UP ? 4.2 : 0.75; here.rotation.y = 0; for (const s of [-0.26, 0.26]) add(box(0.07, y1 - y0, 0.07), 0x4a2f1a, { x: s, y: (y0 + y1) / 2, z: 0 }); for (let y = y0 + 0.2; y < y1; y += 0.3) add(new T.CylinderGeometry(0.026, 0.026, 0.52, 6), 0x5e3f22, { y, z: 0, rz: Math.PI / 2 }); }
    else if (k === CHEST) {
      here.rotation.y = h > 0.5 ? 0.3 : -0.4; add(box(0.86, 0.36, 0.54), 0x5a2f14, { y: 0.18 }); add(box(0.76, 0.02, 0.44), 0xffc84a, { y: 0.355, glow: 0x5a3a08, ...steel }); for (const s of [-0.34, 0, 0.34]) add(box(0.07, 0.38, 0.57), 0x9a6f22, { x: s, y: 0.18, ...steel });
      const lid = new T.Group(); lid.position.set(0, 0.36, -0.27); add(new T.CylinderGeometry(0.27, 0.27, 0.86, 12, 1, false, 0, Math.PI), 0x6b3a1a, { z: 0.27, rz: Math.PI / 2 }, lid); for (const s of [-1, 1]) add(new T.CircleGeometry(0.27, 12, 0, Math.PI), 0x5a2f14, { x: 0.43 * s, z: 0.27, ry: (s * Math.PI) / 2 }, lid); for (const s of [-0.34, 0, 0.34]) add(new T.CylinderGeometry(0.285, 0.285, 0.07, 12, 1, false, 0, Math.PI), 0x9a6f22, { x: s, z: 0.27, rz: Math.PI / 2, ...steel }, lid); add(box(0.13, 0.15, 0.05), 0xffd257, { z: 0.56, y: -0.02, glow: 0x3a2300, ...steel }, lid); here.add(lid); this.lids.set(id, { lid, t: 1e9 });
    } else if (k === COFFIN) {
      const s = new T.Shape(); s.moveTo(-0.24, -0.8); s.lineTo(0.24, -0.8); s.lineTo(0.42, 0.3); s.lineTo(0.26, 0.8); s.lineTo(-0.26, 0.8); s.lineTo(-0.42, 0.3); s.closePath(); const slab = (t: number) => new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.02, bevelSegments: 1 }); here.rotation.y = h > 0.5 ? 0.5 : -0.6; add(slab(0.34), 0x35261a, { rx: -Math.PI / 2 }); const lid = new T.Group(); lid.position.y = 0.38; add(slab(0.05), 0x4a3420, { rx: -Math.PI / 2 }, lid); add(box(0.07, 0.03, 0.9), 0x8f7d55, { y: 0.09 }, lid); add(box(0.4, 0.03, 0.07), 0x8f7d55, { y: 0.09, z: -0.2 }, lid); here.add(lid); this.lids.set(id, { lid, t: 1e9 });
    } else if (k === URN) { const P = [[0, 0], [0.13, 0], [0.15, 0.05], [0.27, 0.28], [0.26, 0.44], [0.13, 0.6], [0.11, 0.68], [0.17, 0.74]].map(([a, b]) => new T.Vector2(a, b)); const m = add(new T.LatheGeometry(P, 14), 0x3a6d8c, { rough: 0.35 }); (m.material as T.MeshStandardMaterial).side = T.DoubleSide; add(new T.TorusGeometry(0.262, 0.022, 6, 16), 0x9a7428, { y: 0.4, rx: Math.PI / 2, ...steel }); }
    else if (k === 5) for (let i = 0; i < 16; i++) add(new T.ConeGeometry(0.045, 0.42, 6), 0xb8c0c8, { x: ((i % 4) - 1.5) * 0.36, z: ((i >> 2) - 1.5) * 0.36, y: 0.2, ...steel });
    else if (k === 6) { for (const s of [1, -1]) { add(new T.TorusGeometry(0.36, 0.03, 6, 12, Math.PI), 0x8d959e, { rx: s * 0.9 - Math.PI / 2 * 0, y: 0.04, ...steel }); for (let i = 1; i < 6; i++) { const a = (i / 6) * Math.PI; add(new T.ConeGeometry(0.03, 0.12, 5), 0xc3cad2, { x: Math.cos(a) * 0.36, y: 0.08 + Math.sin(a) * 0.2, z: s * Math.sin(a) * 0.28, ...steel }); } } add(box(0.8, 0.03, 0.1), 0x6b727a, { y: 0.02, ...steel }); }
    else if (k === 0 && h > 0.93) for (let i = 0; i < 6; i++) add(new T.DodecahedronGeometry(0.05 + hash(i, h * 99, 3) * 0.09), 0x5a5c5e, { x: (hash(i, h * 50, 1) - 0.5) * 1.3, z: (hash(i, h * 70, 2) - 0.5) * 1.3, y: 0.05, rough: 1 });
    if (here.children.length) { this.level.add(here); this.things.set(id, { g: here, x, z, ry: here.rotation.y, k }); } void lids;
  }

  // ---- creatures ---------------------------------------------------------------------------------------
  private beast(d: Delve, m: Mob, now: number): Beast {
    let b = this.beasts.get(m.id); if (b) return b; const kind = look(d, m), key = DUNGEON_KEYS[kind], calm = figure(key, 'strike')!.t === figure(key)!.t ? null : figure(key);
    // redrawn creatures come from the cast sheet, with a second pose for a blow; the rest are the 1988 pictures
    const side = calm ? Math.min(2.05, calm.size * 1.3) : 0, g = calm ? new T.PlaneGeometry(side, side) : new T.PlaneGeometry(192 / 90, 168 / 90), map = calm ? this.cast : this.foes, img = map.image as HTMLImageElement, own = g.attributes.uv.clone() as T.BufferAttribute; g.translate(0, calm ? side / 2 : 168 / 180, 0);
    const cols = calm ? 16 : 4, rows = calm ? img.height / 96 : 4, show = (t: number) => { const uv = g.attributes.uv as T.BufferAttribute; for (let i = 0; i < 4; i++) uv.setXY(i, ((t % cols) + own.getX(i)) / cols, 1 - (Math.floor(t / cols) + 1 - own.getY(i)) / rows); uv.needsUpdate = true; }; show(calm ? calm.t : kind);
    const u = { burn: { value: 0 }, flash: { value: 0 }, grid: { value: new T.Vector3(img.width, img.height, rows) }, ember: { value: !calm ? 0 : GLOW[key] ?? 0 }, beat: this.beat }, mat = new T.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 0.95, side: T.DoubleSide, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.1 });
    mat.onBeforeCompile = (p) => { Object.assign(p.uniforms, u); p.fragmentShader = p.fragmentShader.replace('#include <common>', `#include <common>\nuniform float burn, flash; uniform vec3 grid; uniform float ember, beat; float spot(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`).replace('#include <alphatest_fragment>', `#include <alphatest_fragment>\nvec2 cellp = floor(vMapUv * grid.xy / (grid.z > 4. ? 2. : 4.)); float ash = spot(cellp) * .55 + spot(floor(cellp / 5.)) * .25 + fract(vMapUv.y * grid.z) * .2; if (ash < burn) discard;`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\nvec3 own = diffuseColor.rgb / max(diffuse, vec3(.01)); float cold = step(own.r - .02, own.b) * step(.74, own.b); float hot = ember > 2.5 ? max(cold, step(.3, own.g) * step(own.r * 1.7, own.g)) : ember > 1.5 ? cold : step(.5, own.r) * step(own.b * 2.6, own.r) * step(.02, own.g); totalEmissiveRadiance += (cold * ember > 1.5 ? own * vec3(.12, .5, 1.5) : ember > 2.5 ? own * vec3(.1, .8, .1) : own) * hot * step(.5, ember) * (1.1 + .4 * sin(beat * 3.1));\ntotalEmissiveRadiance += vec3(1.4, 1.2, .9) * flash + step(ash, burn + .1) * step(.001, burn) * vec3(3.2, 1.1, .2);`); };
    const mesh = new T.Mesh(g, mat); mesh.castShadow = true; mesh.receiveShadow = false; mesh.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map, alphaTest: 0.5, side: T.DoubleSide }); this.level.add(mesh);
    let shown = calm?.t; b = { mesh, x: m.x * 2 + 1, z: m.y * 2 + 1, kind, lunge: -9, hit: -9, born: now, dying: 0, u, pose: calm ? (blow) => { const t = figure(key, blow ? 'strike' : '')!.t; if (t !== shown) { shown = t; show(t); } } : null, seed: Math.random() * 9, id: m.id }; this.beasts.set(m.id, b); return b;
  }

  // ---- what happened -------------------------------------------------------------------------------------
  /** Call with every event, after the rules have run. */
  react(e: Event, d: Delve | null, now = performance.now() / 1000) {
    if (e.e === 'hurt') this.jolt = now; const [fx, fz] = [-Math.sin(this.to.yaw), -Math.cos(this.to.yaw)], front = (n: number, y = 0.9) => ({ x: this.to.x + fx * n, y, z: this.to.z + fz * n });
    if (e.e === 'bolt') { const x = e.tx * 2 + 1, z = e.ty * 2 + 1, c: RGB = e.spell ? [2.6, 1, 0.25] : [0.7, 1.4, 3]; const p = front(0.5, 0.85); for (let i = 0; i < 3; i++) this.fx.sparks(26, (k) => ({ x: p.x + (x - p.x) * (k / 26), y: 0.85, z: p.z + (z - p.z) * (k / 26), vx: (Math.random() - 0.5) * 0.7, vy: (Math.random() - 0.3) * 0.8, vz: (Math.random() - 0.5) * 0.7, age: -k * 0.007, life: 0.5, c0: c, c1: [c[0] * 0.3, c[1] * 0.1, c[2] * 0.2], s0: 0.07, round: 1 })); this.fx.shape({ kind: 'star', x, y: 0.9, z, size: 0.9, life: 420, color: c, delay: 160 }); this.fx.shape({ kind: 'ring', x, y: 0.9, z, size: 1.1, life: 500, color: c, delay: 170 }); this.fx.flare({ x, y: 1, z, color: c, power: 40, life: 600, age: -0.15 } as any); }
    if (e.e === 'aura') { const p = front(0, 0.5), c: RGB = e.spell === 2 ? [1.6, 0.8, 2.6] : [0.6, 1.3, 2.8]; for (let i = 0; i < 4; i++) this.fx.shape({ kind: 'ring', ...p, y: 0.1 + i * 0.4, size: 3.2, life: 800, delay: i * 90, color: c, lie: 'ground' }); if (e.spell === 3) this.fx.shape({ kind: 'clock', ...front(1.3, 1), size: 0.7, life: 1100, color: c }); this.fx.flare({ ...front(0.6), color: c, power: 50, life: 800 }); }
    if (e.e !== 'delve') return; const b = e.id ? this.beasts.get(e.id) : undefined;
    if (e.what === 'step' && d) { const door = wallAt(d, Math.round((this.to.x - 1) / 2), Math.round((this.to.z - 1) / 2), d.dir) === 2; this.go(d, now, door ? 0.42 : 0.24); }
    if (e.what === 'turn' && d) this.go(d, now, 0.2, e.amount);
    if (e.what === 'bump') this.bumped = now; if (e.what === 'swing') this.swung = now;
    if (e.what === 'lunge' && b) b.lunge = now; if (e.what === 'freeze') this.frozen = true;
    if (b && (e.what === 'hit' || e.what === 'slay')) { b.hit = now + 0.09; const p = { x: b.x - fx * 0.3, y: 0.9, z: b.z - fz * 0.3 }; this.fx.shape({ kind: 'gash', ...p, size: 0.85, life: 260, color: [2.4, 1.9, 1.1], spin: -0.7, delay: 80 }); this.fx.sparks(18, () => ({ ...p, vx: (Math.random() - 0.5) * 3 - fx, vy: Math.random() * 2.4, vz: (Math.random() - 0.5) * 3 - fz, g: 6, life: 0.55, age: -0.08, c0: [2.4, 1.5, 0.5], c1: [0.8, 0.1, 0.02], s0: 0.05, floor: 0.03, bounce: 0.3 })); }
    if (b && e.what === 'slay') { b.dying = now + 0.12; const p = { x: b.x, z: b.z }; this.fx.sparks(70, () => ({ x: p.x + (Math.random() - 0.5) * 1, y: Math.random() * 1.5, z: p.z + (Math.random() - 0.5) * 0.4, vx: (Math.random() - 0.5) * 0.6, vy: 0.4 + Math.random() * 1.1, vz: (Math.random() - 0.5) * 0.6, age: -0.12 - Math.random() * 0.5, life: 0.9, c0: [2.8, 1.1, 0.25], c1: [0.5, 0.06, 0.02], s0: 0.06, round: 1 })); this.fx.flare({ x: p.x, y: 0.9, z: p.z, color: [1, 0.5, 0.18], power: 26, life: 800 }); }
    if (e.what === 'open') { const l = this.lids.get(`${e.x},${e.y}`); if (l) { l.t = now; this.hold = now + 0.95; const X = e.x! * 2 + 1, Z = e.y! * 2 + 1; this.fx.sparks(40, () => ({ x: X + (Math.random() - 0.5) * 0.6, y: 0.4, z: Z + (Math.random() - 0.5) * 0.4, vx: (Math.random() - 0.5) * 0.7, vy: 0.8 + Math.random() * 1.5, vz: (Math.random() - 0.5) * 0.7, g: 1.4, life: 1.1, c0: [2.6, 1.8, 0.5], c1: [0.8, 0.3, 0.02], s0: 0.05, round: 1 })); this.fx.flare({ x: X, y: 0.7, z: Z, color: [1, 0.72, 0.3], power: 22, life: 900 }); } else { const p = front(0.4, 0.3); this.fx.sparks(34, () => ({ ...p, vx: (Math.random() - 0.5) * 1.6, vy: 0.8 + Math.random() * 1.4, vz: (Math.random() - 0.5) * 1.6, g: 2, life: 1, c0: [1.4, 2.4, 2], c1: [0.2, 0.6, 0.4], s0: 0.05, round: 1 })); } }
    if (e.what === 'trap') { this.jolt = now; const p = { x: this.to.x, z: this.to.z }; if (e.kind === 3) this.fx.sparks(60, () => ({ x: p.x + fx * 0.8 + (Math.random() - 0.5) * 1.6, y: 1.95, z: p.z + fz * 0.8 + (Math.random() - 0.5) * 1.6, vy: -Math.random(), g: 9, life: 0.9, age: -Math.random() * 0.25, c0: [0.35, 0.38, 0.36], c1: [0.12, 0.13, 0.12], s0: 0.16, s1: 0.1, solid: 1, floor: 0.05, bounce: 0.35 })); }
    if ((e.what === 'fall' || e.what === 'climb') && this.kept) this.drop = { t: now, way: e.amount ?? 1, how: e.what, turned: false };
  }
  private go(d: Delve, now: number, long: number, by = 0) { this.from = { x: this.at.x, z: this.at.z, yaw: this.at.yaw }; const yaw = by ? this.to.yaw - (by === 2 ? Math.PI : by * (Math.PI / 2)) : this.to.yaw; this.to = { x: d.x * 2 + 1, z: d.y * 2 + 1, yaw }; this.moved = now; this.long = this.calm ? 0.001 : long; }
  /** Stand where the hero stands, at once. */
  snap(d: Delve) { const yaw = -d.dir * (Math.PI / 2); this.to = { x: d.x * 2 + 1, z: d.y * 2 + 1, yaw }; this.from = { ...this.to }; Object.assign(this.at, this.to); this.moved = -9; this.drop = null; this.kept = { d, level: d.level }; }
  /** True while a step, a turn or a fall is still being shown. */
  get moving() { const now = performance.now() / 1000; return !!this.drop || now - this.moved < this.long * 0.92; }
  /** Where a creature is on the screen, 0 to 1 across and down, or null if it is out of sight. */
  spot(id: number): [number, number] | null { const b = this.beasts.get(id); if (!b) return null; V.set(b.x, 1.75, b.z).project(this.eye); return V.z > 1 || Math.abs(V.x) > 1.1 ? null : [(V.x + 1) / 2, clamp((1 - V.y) / 2, 0.12, 0.8)]; }

  // ---- a picture ----------------------------------------------------------------------------------------
  draw(d: Delve, w: number, h: number, armed = true): HTMLCanvasElement {
    const now = performance.now() / 1000, dt = Math.min(0.1, now - this.last || 0.016); this.last = now; this.beat.value = this.calm ? 3 : now;
    if (!this.kept || this.kept.d.id !== d.id) this.snap(d); const kept = this.kept!; let level = d.level, y = EYE, black = 0; kept.d = d;
    if (this.drop) { // fall or climb: half on the old level, half on the new
      const p = this.drop, long = this.calm ? 0.01 : p.how === 'fall' ? 0.42 : 0.55, q = (now - p.t) / long; if (q < 1) { level = kept.level; const k = p.how === 'fall' ? q * q : ease(q); y = EYE - p.way * k * 1.9; black = clamp(q * 1.6 - 0.6); } else if (q < 2) { const k = p.how === 'fall' ? 1 - (2 - q) ** 2 * 0 - (1 - (q - 1)) ** 2 : ease(q - 1); y = EYE + p.way * (1 - k) * 0.95; black = clamp(1.4 - (q - 1) * 2.4); kept.level = d.level; if (!p.turned) { p.turned = true; const yaw = this.to.yaw; this.to = { x: d.x * 2 + 1, z: d.y * 2 + 1, yaw }; this.from = { ...this.to }; } } else { if (p.how === 'fall') this.jolt = now; this.drop = null; kept.level = d.level; }
    } else kept.level = d.level;
    this.build(d, level); const at = this.at, q = clamp((now - this.moved) / this.long), k = ease(q); at.x = this.from.x + (this.to.x - this.from.x) * k; at.z = this.from.z + (this.to.z - this.from.z) * k; at.yaw = this.from.yaw + (this.to.yaw - this.from.yaw) * k;
    const sin = -Math.sin(at.yaw), cos = -Math.cos(at.yaw), walk = this.calm || q >= 1 ? 0 : Math.sin(q * Math.PI), nudge = this.calm ? 0 : Math.max(0, Math.sin(clamp((now - this.bumped) / 0.2) * Math.PI)) * 0.14, sh = this.calm ? 0 : clamp(1 - (now - this.jolt) / 0.32), low = this.drop ? 0.2 : BACK;
    this.eye.position.set(at.x - sin * (low - nudge) + (Math.random() - 0.5) * 0.09 * sh, y - walk * 0.045 + (this.calm ? 0 : Math.sin(now * 1.4) * 0.006), at.z - cos * (low - nudge)); this.eye.rotation.set(-0.045 + (this.drop ? -this.drop.way * 0.35 * (1 - black) : 0) + (Math.random() - 0.5) * 0.02 * sh, at.yaw, (Math.random() - 0.5) * 0.05 * sh);
    // doors stand open while you go through, and shut behind you
    const hx = Math.round((this.to.x - 1) / 2), hy = Math.round((this.to.z - 1) / 2), ox = Math.round((this.from.x - 1) / 2), oy = Math.round((this.from.z - 1) / 2);
    for (const l of this.leaves) { const [dx, dy] = WAYS[l.dir], mine = l.x === ox && l.y === oy && l.x + dx === hx && l.y + dy === hy, twin = l.x === hx && l.y === hy && l.x + dx === ox && l.y + dy === oy, go = q < 1 && mine; l.open = go ? Math.min(1, l.open + dt * 7) : 0; l.hinge.rotation.y = l.hinge.userData.turn + ease(l.open) * 1.75; l.hinge.visible = !(twin && q < 1); }
    // what lies on your own square is shown a pace ahead, turned to you
    for (const [id, o] of this.things) { const on = o.k > 8 && id === `${hx},${hy}` ? k : o.k > 8 && id === `${ox},${oy}` ? 1 - k : 0, far = o.k === CHEST || o.k === COFFIN || o.k === URN ? 0.45 : 0.6, turn = ((at.yaw - o.ry + Math.PI * 5) % (Math.PI * 2)) - Math.PI; o.g.position.set(o.x + sin * far * on, 0, o.z + cos * far * on); o.g.rotation.y = o.ry + turn * on; }
    for (const l of this.lids.values()) l.lid.rotation.x = -ease(clamp((now - l.t) / 0.35)) * 1.9;
    // creatures
    this.frozen = d.frozen > 0; const live = new Set<number>(); if (level === d.level) for (const m of mobsHere(d)) { live.add(m.id); const b = this.beast(d, m, now), g = this.calm ? 1 : 1 - Math.exp(-dt * 9); b.x += (m.x * 2 + 1 - b.x) * g; b.z += (m.y * 2 + 1 - b.z) * g; }
    for (const [id, b] of this.beasts) {
      if (!live.has(id) && !b.dying) { b.dying = now; } if (b.dying && now - b.dying > 0.95) { this.level.remove(b.mesh); b.mesh.geometry.dispose(); b.mesh.material.dispose(); this.beasts.delete(id); continue; }
      const ex = this.eye.position.x - b.x, ez = this.eye.position.z - b.z, r = Math.hypot(ex, ez) || 1, l = clamp((now - b.lunge) / 0.34), out = this.calm ? 0 : Math.sin(l * Math.PI) * 0.62, still = this.calm || this.frozen, rear = now - b.hit > 0 && now - b.hit < 0.2 ? 0.14 * Math.sin(((now - b.hit) / 0.2) * Math.PI) : 0, s = 1 + (still ? 0 : Math.sin(now * 2.3 + b.seed) * 0.018), flat = Math.min(1, (now - b.born) / 0.4);
      b.pose?.(!b.dying && now - b.lunge < 0.45); b.mesh.position.set(b.x + (ex / r) * (out - rear), 0.005 + (still || b.lunge > now - 0.4 ? 0 : Math.abs(Math.sin(now * 1.7 + b.seed)) * 0.015), b.z + (ez / r) * (out - rear)); b.mesh.rotation.y = Math.atan2(ex, ez); b.mesh.rotation.z = still ? 0 : Math.sin(now * 1.3 + b.seed) * 0.018; b.mesh.scale.set((2 - s) * 0.98, s * 0.98, 1); b.u.burn.value = b.dying ? clamp((now - b.dying) / 0.8) * 1.02 : (1 - flat) * 0.9; b.u.flash.value = now - b.hit > 0 && now - b.hit < 0.1 ? 1 : 0; b.mesh.material.color.set(this.frozen ? 0x6f8cd0 : 0xb4aca8);
    }
    // light: the torch in your hand, the nearest sconces, and any flash
    const fl = this.calm ? 1 : 0.92 + 0.08 * Math.sin(now * 11) * Math.sin(now * 7.3 + 1); this.torch.intensity = 21 * fl; this.halo.intensity = 1.1 * fl; const L = LOOKS[d.id], near = this.sconces.map((o) => ({ o, r: Math.hypot(o.x - at.x, o.z - at.z) })).sort((a, b) => a.r - b.r);
    this.lamps.forEach((p, i) => { const n = near[i]; p.intensity = n && n.r < 14 ? 7 * (this.calm ? 1 : 0.9 + 0.1 * Math.sin(now * 9 + i * 4)) * clamp((14 - n.r) / 3) : 0; if (n) p.position.set(n.o.x, n.o.y, n.o.z); p.color.set(L.flame); });
    // the hands
    const sw = clamp((now - this.swung) / 0.34), arc = sw < 1 && !this.calm ? Math.sin(sw * Math.PI) : 0, bob = walk * 0.03, wide = clamp(w / h, 0.5, 1.6); this.hand.visible = !this.drop && armed; this.hand.position.set(0, -bob + (this.calm ? 0 : Math.sin(now * 1.4 + 1) * 0.004), 0); this.hand.children[0].position.x = -0.4 * wide - 0.02; this.blade.position.set(0.44 * wide - arc * 0.46 * wide, -0.48 + arc * 0.2, -0.78 - arc * 0.22); this.blade.rotation.set(-0.35 - arc * 0.9, -0.35, -0.12 + arc * 1.15);
    const pr = Math.min(1, 1500 / Math.max(w, h)), W = Math.max(1, Math.round(w * pr)), Hh = Math.max(1, Math.round(h * pr)); if (this.canvas.width !== W || this.canvas.height !== Hh) this.gl.setSize(W, Hh, false); this.eye.aspect = W / Hh; this.eye.fov = clamp(74 / Math.sqrt(Math.max(0.45, Math.min(1, W / Hh))), 66, 92); this.eye.updateProjectionMatrix(); this.eye.updateMatrixWorld();
    for (const l of this.flares) l.intensity = 0; this.fx.update(dt, this.eye, Hh, this.flares); this.gl.toneMappingExposure = 1.25 * (1 - black); this.gl.render(this.scene, this.eye); return this.canvas;
  }
}
const V = new T.Vector3();
