// What you hold in the dungeons: your own weapon and a torch, in gloved hands. They are the game's pixel pictures cut out as
// solid shapes, a cube to a dot and thicker toward the middle, so the torch lights the flat of a blade and leaves its edge dark.
import * as T from 'three';
import { weaponSheet } from './spectacle.ts';

type Dots = { w: number; h: number; at: (x: number, y: number) => [number, number, number] | null };
/** Cuts a picture out of a block. `x0, y0` is the dot that sits at the middle of the shape's own space, `size` the width of a dot. */
export function carve(d: Dots, size: number, x0: number, y0: number, deep = 3): T.BufferGeometry {
  const P: number[] = [], N: number[] = [], C: number[] = [], I: number[] = [], thick = new Int8Array(d.w * d.h), full = (x: number, y: number) => x >= 0 && y >= 0 && x < d.w && y < d.h && thick[y * d.w + x] > 0;
  for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) if (d.at(x, y)) thick[y * d.w + x] = 1;
  for (let k = 1; k < deep; k++) { const was = thick.slice(), on = (x: number, y: number) => x >= 0 && y >= 0 && x < d.w && y < d.h && was[y * d.w + x] >= k; for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) if (on(x, y) && on(x - 1, y) && on(x + 1, y) && on(x, y - 1) && on(x, y + 1)) thick[y * d.w + x] = k + 1; }
  const face = (q: number[][], n: number[], c: number[]) => { const b = P.length / 3; for (const v of q) { P.push(...v); N.push(...n); C.push(...c); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }, col = new T.Color();
  for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
    if (!full(x, y)) continue; const t = thick[y * d.w + x], [r, g, b] = d.at(x, y)!; col.setRGB(r / 255, g / 255, b / 255, T.SRGBColorSpace); const c = [col.r, col.g, col.b], X = (x - x0) * size, Y = (y0 - y - 1) * size, Z = t * size * 0.62, A = X + size, B = Y + size;
    face([[X, Y, Z], [A, Y, Z], [A, B, Z], [X, B, Z]], [0, 0, 1], c); face([[A, Y, -Z], [X, Y, -Z], [X, B, -Z], [A, B, -Z]], [0, 0, -1], c);
    for (const [i, j, n] of [[1, 0, [1, 0, 0]], [-1, 0, [-1, 0, 0]], [0, -1, [0, 1, 0]], [0, 1, [0, -1, 0]]] as [number, number, number[]][]) {
      const o = full(x + i, y + j) ? thick[(y + j) * d.w + x + i] : 0; if (o >= t) continue; const z = o * size * 0.62;
      for (const [a, e] of o ? [[z, Z], [-Z, -z]] : [[-Z, Z]]) face(i ? [[i > 0 ? A : X, Y, i > 0 ? e : a], [i > 0 ? A : X, Y, i > 0 ? a : e], [i > 0 ? A : X, B, i > 0 ? a : e], [i > 0 ? A : X, B, i > 0 ? e : a]] : [[X, j < 0 ? B : Y, j < 0 ? e : a], [A, j < 0 ? B : Y, j < 0 ? e : a], [A, j < 0 ? B : Y, j < 0 ? a : e], [X, j < 0 ? B : Y, j < 0 ? a : e]], n, c); }
  }
  const g = new T.BufferGeometry(); for (const [k, a] of [['position', P], ['normal', N], ['color', C]] as const) g.setAttribute(k, new T.Float32BufferAttribute(a, 3)); g.setIndex(I); return g;
}
const INK: Record<string, [number, number, number]> = { k: [24, 14, 14], a: [74, 42, 26], b: [116, 70, 40], c: [160, 104, 62], d: [196, 142, 92], m: [58, 66, 80], n: [112, 126, 144], o: [176, 190, 204], w: [238, 244, 248], g: [150, 100, 30], h: [226, 178, 74], r: [92, 20, 24], s: [140, 34, 34], e: [40, 22, 14], f: [66, 38, 22], t: [98, 60, 34], u: [120, 104, 84], v: [168, 150, 120], x: [84, 72, 60] };
const drawn = (rows: string[]): Dots => ({ w: Math.max(...rows.map((r) => r.length)), h: rows.length, at: (x, y) => INK[rows[y][x]] ?? null });
/** A gloved right hand closed on a grip, knuckles to the right, with a steel cuff and the sleeve behind it. */
const FIST = ['....kkkkkkkk......', '..kkddccbbbbkk....', '.kdddcccbbbbbakk..', '.kdccccbbbbbkbbak.', '.kkkkkkkkkkkbbbbak', '.kdddcccbbbakcbbak', '.kdccccbbbbakcbbak', '.kkkkkkkkkkkkcbbak', '.kdddcccbbbakcbbak', '.kdccccbbbbakcbbak', '.kkkkkkkkkkkkcbaak', '..kddcccbbakcbbak.', '..kcccbbbbakbbaak.', '...kkkkkkkkbbbak..', '....kccbbbbbbaak..', '....kkkkkkkkkkkk..', '...kowoonnnnnmmk..', '...kwoonnnnnmmmk..', '..kkkkkkkkkkkkkkk.', '..khhhggggggggggk.', '..kkkkkkkkkkkkkkk.', '..kowonnnnnnmmmmk.', '..koonnnnnnnmmmmk.', '..kwonnnnnnnnmmmk.', '..koonnnhhnnnmmmk.', '..konnnnhgnnnmmmk.', '..konnnnnnnnnmmmk.', '..konnnnnnnnnmmmk.', '..konnnnnnnnnmmmk.', '..konnnnnnnnnmmmk.', '..konnnnnnnnnmmmk.'];
const TORCH = ['......kkkk......', '....kkxffekk....', '...kxxfeefexk...', '..kuxxffexxffk..', '..kvuxxeffxxfk..', '..kvuuxxffxxek..', '..kkvuuxxxffkk..', '..kvkkuuxxkkfk..', '..kvuukkkkxxfk..', '..kkuuuxxxxekk..', '...kkkuxxxkkk...', '...khhgggggak...', '....khgggggk....', '....kkkkkkkk....', '.....kctffk.....', '.....kctffk.....', '.....kcttfk.....', '.....kctffk.....', '.....kkttfk.....', '.....kctkfk.....', '.....kctffk.....', '.....kctffk.....', '.....kcttfk.....', '.....kctffk.....', '.....kktffk.....', '.....kctkkk.....', '.....kctffk.....', '.....kctffk.....', '.....kctffk.....', '.....kttffk.....', '.....kctffk.....', '.....kctffk.....', '.....kctffk.....', '.....kctffk.....', '.....kctffk.....', '.....kctffk.....', '.....kkfffk.....', '......kkkk......'];

const DOT = 0.0125;
/** Where along each weapon the hand is, up from its foot in dots, and how it leans. */
const HOLD = (k: number): [number, number] => (k === 11 ? [32, 0.1] : k === 13 ? [18, -0.1] : [3, 7, 9, 10].includes(k) ? [21, -0.12] : [12, 0]);
export class Hands {
  readonly group = new T.Group(); readonly right = new T.Group(); readonly left = new T.Group(); private kind = -1; private arm: T.Mesh | null = null; private mat = new T.MeshStandardMaterial({ vertexColors: true, color: 0xaab0bc, roughness: 0.6, metalness: 0.1 });
  constructor(flame: T.Object3D) {
    const fist = new T.Mesh(carve(drawn(FIST), DOT * 0.92, 6.5, 8, 4), this.mat), other = new T.Mesh(carve(drawn(FIST.map((r) => [...r.padEnd(18, '.')].reverse().join(''))), DOT * 0.92, 11.5, 8, 4), this.mat), torch = new T.Mesh(carve(drawn(TORCH), DOT, 8, 29, 4), this.mat);
    fist.position.set(0.004, 0, 0.03); other.position.set(-0.004, 0, 0.03); flame.position.set(0, DOT * 40, 0); this.right.add(fist); this.left.add(other, torch, flame); this.group.add(this.right, this.left); this.group.traverse((o) => { o.frustumCulled = false; });
  }
  /** Puts weapon number `k` in the right hand; with nothing there is only the fist. */
  hold(k: number) {
    if (k === this.kind) return; this.kind = k; if (this.arm) { this.right.remove(this.arm); this.arm.geometry.dispose(); this.arm = null; } const sheet = weaponSheet(), n = sheet.width / 64; if (!(k >= 0 && k < n)) return;
    const px = sheet.getContext('2d')!.getImageData(k * 64, 0, 64, 64).data, [up, lean] = HOLD(k), at = (x: number, y: number): [number, number, number] | null => { const i = (y * 64 + x) * 4; return px[i + 3] > 127 ? [px[i], px[i + 1], px[i + 2]] : null; };
    this.arm = new T.Mesh(carve({ w: 64, h: 64, at }, DOT, k === 11 ? 42 : 32.5, 64 - up, 4), this.mat); this.arm.rotation.z = lean; this.arm.frustumCulled = false; this.right.add(this.arm);
  }
}
