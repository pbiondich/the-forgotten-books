// Paul's flat figures, standing in the solid world. Each is drawn dot for dot: a dot of the drawing is always a whole number of dots of the screen, the same for everyone in
// the picture, and the feet stand on a whole dot, so nothing is ever smeared or uneven. Only their place in depth is the solid world's, as if they stood upright on the
// ground, so that a wall can stand before them. They carry their own light (docs/distinctives.md): the scene gives them its colour of the hour, and not its shade.
import * as T from 'three';
import list from '../../web/art/figures.json' with { type: 'json' };
import type { Dir, State } from '../../src/state.ts';
import { dotted } from './kit.ts';
import { among } from './way.ts';

export type Name = keyof typeof list.figures;
const CELL = list.cell, COLUMNS = list.columns, F = list.figures as Record<string, { square: number; width: number; height: number; anchor: string }>;
export const has = (n: string): n is Name => n in F;
export const heightOf = (n: Name) => F[n].height;
/** One who stands there. */
export interface Standing { name: Name; x: number; y: number; z: number; flip?: boolean; /** Dots to lift him by, for a step without a drawing of its own. */ lift?: number; /** Always seen, whatever stands before him. */ front?: boolean; /** Something solid hides him: how strongly his outline is drawn over it, 0 to 1. */ hidden?: number; tint?: readonly [number, number, number]; /** 0 as he is, 1 all of `tint`. */ wash?: number; /** What is left of him as he falls, 0 to 1. */ left?: number; /** So many times the size of the others. */ times?: number; /** Moved on the screen, in dots of the drawing. */ off?: readonly [number, number]; noShade?: boolean; /** He lies there: his drawing by a quarter turn, dot for dot. */ lies?: boolean; /** Under water up to here, 0 to 1 of his height. */ sunk?: number; /** What a press on him means: the square of a keeper, or the creature met. */ press?: { x: number; y: number } | 'beast'; glow?: number; /** A picture of its own instead of a place on the sheet. */ card?: Card }
/** A picture that is not on Paul's sheet: a stand-in made of the original's own card (beasts.ts). */
export interface Card { map: T.Texture; w: number; h: number }

/** The print (kit.ts, PRINT) bends light into paper; the drawings are bent the other way first, so that they come out as they were drawn. */
function unbent(): Uint8ClampedArray { const out = new Uint8ClampedArray(256), curve = (c: number) => (c * (2.1 * c + 0.16)) / (c * (1.72 * c + 0.62) + 0.16); for (let v = 0; v < 256; v++) { const s = v / 255, want = s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; let a = 0, b = 1.52; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if (curve(m) < want) a = m; else b = m; } const c = (a + b) / 2 / 1.52; out[v] = Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)); } return out; }
const V = `uniform vec3 foot; uniform vec4 cell; uniform vec2 res, off, dots; uniform float k, flip, upright, back, lies; varying vec2 vU, vC; void main() { vec4 c = projectionMatrix * viewMatrix * vec4(foot, 1.); vec2 at = floor((c.xy / c.w * .5 + .5) * res + .5) + floor(off + .5) * k; vC = uv; vec2 q = floor((uv - vec2(.5, 0.)) * dots) * k; at += q; vec2 t_ = lies > .5 ? vec2(uv.y, uv.x) : vec2(uv.x, 1. - uv.y); vU = cell.xy + vec2(mix(t_.x, 1. - t_.x, flip), t_.y) * cell.zw;
  vec4 top = projectionMatrix * viewMatrix * vec4(foot + vec3(0., upright, back), 1.); float a = c.z / c.w, b = top.z / top.w; gl_Position = vec4(at / res * 2. - 1., mix(a, b, uv.y) , 1.); }`;
const FR = `varying vec2 vU, vC; uniform sampler2D sheet; uniform vec3 tint, hour; uniform float wash, left, ghost, glow, sunk; uniform vec2 dots; uniform vec4 cell; float solid(vec2 d) { vec2 q = vU + d * cell.zw / dots; if (any(lessThan(q, cell.xy)) || any(greaterThan(q, cell.xy + cell.zw))) return 0.; return step(.5, texture2D(sheet, q).a); } float h(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); } void main() { vec4 c = texture2D(sheet, vU); if (c.a < .5 || vC.y < sunk) discard; if (left < 1. && h(vC * dots / 2.) * .8 + vC.y * .2 > left) discard; if (ghost > 0.) { if (solid(vec2(1, 0)) * solid(vec2(-1, 0)) * solid(vec2(0, 1)) * solid(vec2(0, -1)) > .5) discard; gl_FragColor = vec4(vec3(.012, .008, .014), ghost); return; } vec3 col = c.rgb * 1.52 * hour; gl_FragColor = vec4(mix(col, tint, wash) + tint * glow, 1.); }`;
interface One { body: T.Mesh; ghost: T.Mesh; shade: T.Mesh; u: Record<string, T.IUniform>; g: Record<string, T.IUniform>; s: T.MeshBasicMaterial; blob: T.Mesh }

export class Cast {
  readonly group = new T.Group(); /** The colour of the hour on everybody. */ readonly hour = { value: new T.Vector3(1, 1, 1) };
  private all: One[] = []; private sheet: T.Texture; private quad = new T.PlaneGeometry(1, 1); private plain: T.Texture; private blob: T.MeshBasicMaterial; private res = { value: new T.Vector2(1, 1) }; ready = false;
  constructor() {
    this.quad.translate(0, 0.5, 0); const c = document.createElement('canvas'); c.width = c.height = 1; this.sheet = dotted(new T.CanvasTexture(c)); this.sheet.flipY = false; this.plain = this.sheet; const img = new Image(); img.onload = () => { const d = document.createElement('canvas'); d.width = img.width; d.height = img.height; const g = d.getContext('2d', { willReadFrequently: true })!; g.drawImage(img, 0, 0); const px = g.getImageData(0, 0, d.width, d.height), l = unbent(), p = px.data; for (let i = 0; i < p.length; i += 4) { p[i] = l[p[i]]; p[i + 1] = l[p[i + 1]]; p[i + 2] = l[p[i + 2]]; } const t = dotted(new T.DataTexture(new Uint8Array(p.buffer), d.width, d.height, T.RGBAFormat)); this.sheet = t; this.ready = true; }; img.src = 'art/figures.png';
    const b = document.createElement('canvas'); b.width = b.height = 32; const g = b.getContext('2d')!, q = g.createRadialGradient(16, 16, 2, 16, 16, 15); q.addColorStop(0, 'rgba(0,0,0,.92)'); q.addColorStop(0.5, 'rgba(0,0,0,.7)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 32, 32); this.blob = new T.MeshBasicMaterial({ map: new T.CanvasTexture(b), transparent: true, depthWrite: false, color: 0x000000 });
  }
  private last: readonly Standing[] = [];
  /** Who stands at a spot of the picture, given as -1 to 1 each way: the nearest of those a press means something to. */
  hit(nx: number, ny: number, eye: T.Camera): Standing | null {
    const { x: w, y: h } = this.res.value, X = ((nx + 1) / 2) * w, Y = ((ny + 1) / 2) * h; const who = this.last.map((p, i) => ({ p, i })).filter((o) => o.p.press), n = among(who.map(({ p, i }) => { const u = this.all[i].u, at = (u.foot.value as T.Vector3).clone().project(eye), k = u.k.value as number; return { x: ((at.x + 1) / 2) * w, y: ((at.y + 1) / 2) * h, wide: ((p.card?.w ?? F[p.name].width) * 0.5 + 3) * k, tall: ((p.card?.h ?? F[p.name].height) + 3) * k, near: p.z }; }), X, Y); return n < 0 ? null : who[n].p;
  }
  private one(i: number): One {
    let o = this.all[i]; if (o) return o; const u = { sheet: { value: this.sheet }, foot: { value: new T.Vector3() }, cell: { value: new T.Vector4() }, res: this.res, dots: { value: new T.Vector2(CELL, CELL) }, off: { value: new T.Vector2() }, k: { value: 1 }, flip: { value: 0 }, upright: { value: 1 }, back: { value: 0 }, tint: { value: new T.Vector3(1, 1, 1) }, hour: this.hour, wash: { value: 0 }, left: { value: 1 }, ghost: { value: 0 }, glow: { value: 0 }, lies: { value: 0 }, sunk: { value: 0 } }, g = { ...u, ghost: { value: 0 } };
    const body = new T.Mesh(this.quad, new T.ShaderMaterial({ uniforms: u, vertexShader: V, fragmentShader: FR })), ghost = new T.Mesh(this.quad, new T.ShaderMaterial({ uniforms: g, vertexShader: V, fragmentShader: FR, transparent: true, depthFunc: T.GreaterDepth, depthWrite: false })); body.frustumCulled = ghost.frustumCulled = false; ghost.renderOrder = 8; body.renderOrder = 4;
    const s = new T.MeshBasicMaterial({ map: this.sheet, alphaTest: 0.5, colorWrite: false, depthWrite: false, side: T.DoubleSide }), shade = new T.Mesh(this.quad.clone(), s); shade.castShadow = true; const blob = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.blob); blob.renderOrder = 1; this.group.add(blob, body, ghost, shade); o = { body, ghost, shade, u, g, s, blob }; this.all[i] = o; return o;
  }
  /** Who stands there in this picture. `k` is how many dots of the screen a dot of the drawing is; `unit` how many squares of the world a dot of the screen is, where the hero stands; `tilt` how far the camera looks down. */
  show(all: readonly Standing[], k: number, unit: number, tilt: number, w: number, h: number) {
    this.res.value.set(w, h); this.last = all; all.forEach((p, i) => {
      const o = this.one(i), c = p.card, map = c?.map ?? this.sheet, f = F[p.name], wideness = c?.w ?? f.width, dw = c?.w ?? CELL, dh = c?.h ?? CELL, sx = f.square % COLUMNS, sy = Math.floor(f.square / COLUMNS), W = COLUMNS * CELL, H = (this.sheet.image as { height: number }).height, times = p.times ?? 1, tall = (dh * k * times * unit) / Math.cos(tilt), rows = Math.max(1, H / CELL), u = o.u; if (u.sheet.value !== map) { u.sheet.value = o.g.sheet.value = map; o.s.map = map; o.s.needsUpdate = true; } (u.dots.value as T.Vector2).set(dw, dh);
      (u.foot.value as T.Vector3).set(p.x, p.y, p.z); if (c) (u.cell.value as T.Vector4).set(0, 0, 1, 1); else (u.cell.value as T.Vector4).set((sx * CELL) / W, sy / rows, CELL / W, 1 / rows); u.k.value = k * times; u.flip.value = p.flip ? 1 : 0; u.upright.value = tall; u.back.value = p.front ? 40 : 0.02; (u.off.value as T.Vector2).set(p.off?.[0] ?? 0, (p.off?.[1] ?? 0) + (p.lift ?? 0)); (u.tint.value as T.Vector3).set(...(p.tint ?? [1, 1, 1])); u.wash.value = p.wash ?? 0; u.left.value = p.left ?? 1; u.glow.value = p.glow ?? 0; u.lies.value = p.lies ? 1 : 0; u.sunk.value = p.sunk ?? 0; if (p.lies) (u.off.value as T.Vector2).y -= dh / 2 - 7; const m = o.body.material as T.ShaderMaterial; m.depthTest = !p.front;
      o.body.visible = this.ready && (p.left ?? 1) > 0.01; o.g.ghost.value = (p.hidden ?? 0) * 0.62; o.ghost.visible = this.ready && !!p.hidden && !p.front;
      const wide = dw * k * times * unit, sh = o.shade; sh.visible = this.ready && !p.noShade && !p.lies && (p.left ?? 1) > 0.6; sh.position.set(p.x, p.y, p.z); sh.scale.set(wide * (p.flip ? -1 : 1), dh * k * times * unit * 0.98, 1); const uv = sh.geometry.getAttribute('uv') as T.BufferAttribute, L = c ? 0 : (sx * CELL) / W, T0 = c ? 0 : sy / rows, R = c ? 1 : L + CELL / W, B = c ? 1 : T0 + 1 / rows; if (Math.abs(uv.getX(0) - L) + Math.abs(uv.getY(0) - T0) + Math.abs(uv.getY(2) - B) > 1e-5) { uv.setXY(0, L, T0); uv.setXY(1, R, T0); uv.setXY(2, L, B); uv.setXY(3, R, B); uv.needsUpdate = true; }
      o.blob.visible = this.ready && !p.noShade; const r = (p.lies ? 52 : Math.min(wideness, 34)) * k * times * unit * 0.8; o.blob.position.set(p.x + r * 0.08, p.y + 0.015, p.z + r * 0.03); o.blob.scale.set(r, 1, r * 0.36);
    });
    for (let i = all.length; i < this.all.length; i++) { const o = this.all[i]; o.body.visible = o.ghost.visible = o.shade.visible = o.blob.visible = false; }
  }
}

/** The armour he wears, by its number; as page/dressed.ts has it. */
const DRESS: Record<number, string> = { 9: 'hero-studded-hide', 10: 'hero-ring-mail', 11: 'hero-double-mail', 12: 'hero-plated-mail', 13: 'hero-mythan-plate' };
export const heroIn = (s: State) => DRESS[s.armor.kind] ?? 'hero';
/** Which drawing of somebody it is, walking or standing, and whether it is turned about. Whoever has no steps of his own glides with a small rise and fall. */
export function posed(who: string, face: Dir, gone: number | null): { name: Name; flip: boolean; lift: number } {
  const view = face === 0 ? 'back' : face === 2 ? 'front' : 'side', stand = `${who}-${view}-standing`, flip = face === 3; if (gone === null) return { name: (has(stand) ? stand : 'hero-front-standing') as Name, flip, lift: 0 };
  const n = Math.floor(gone / 0.85) & 3, step = view === 'side' ? ['near-leg', 'passing', 'far-leg', 'passing'][n] : ['step', 'standing', 'step-2', 'standing'][n], want = `${who}-${view}-${step}`; return has(want) ? { name: want, flip, lift: n & 1 ? 1 : 0 } : { name: (has(stand) ? stand : 'hero-front-standing') as Name, flip, lift: n & 1 ? 2 : 0 };
}
