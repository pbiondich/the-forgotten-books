// What the hero wears and carries, shown on him. His armor changes the pictures of him (tools/outfits.py takes them in), and his weapon is put
// into the hand of every walking picture. Fights hold the weapon for themselves (spectacle.ts).
import { ARMS, weaponSheet } from './spectacle.ts';

/** The row of outfits96.png for each armor in rules.ts: he starts in Rawhide, which is still his shirt (-1). Then leather, three kinds of mail and two of plate. */
const LOOK = [-1, 0, 1, 1, 1, 2, 2], WINGED = 3, KNIGHT = 4;
/** Where the pictures of each row go in the hero's row: twelve of him walking, then the one of him beaten in a fight. */
const PLACES = [3, 0, 1, 2, 9, 8, 10, 11, 14, 13, 15, 16, 31];
/** A Knight in plate gets the winged helmet and red cape of the cover. */
export const lookOf = ({ armor, rank }: { armor: number; rank: number }) => { const k = LOOK[armor] ?? -1; return k === 2 && rank >= KNIGHT ? WINGED : k; };
/** The hero's row of pictures in the clothes of a look. A look not drawn yet falls back to the one before it. */
export function wearing(row: HTMLCanvasElement, c: number, looks: HTMLImageElement, look: number): HTMLCanvasElement {
  const y = Math.min(look, looks.naturalHeight / c - 1); if (y < 0) return row; const [out, g] = canvas(row.width, row.height); g.drawImage(row, 0, 0);
  PLACES.forEach((t, i) => { g.clearRect(t * c, 0, c, c); g.drawImage(looks, i * c, y * c, c, c, t * c, 0, c, c); }); return out;
}

type Spot = readonly [number, number];
/** Where the weapon hand is on each picture of the hero (its number in the hero's row), in dots of a 96-dot square. Seen from the side it is the near hand. */
const HAND: Record<number, Spot> = { 3: [43, 65], 0: [34, 65], 1: [40, 65], 2: [34, 65], 9: [30, 64], 8: [28, 66], 10: [28, 66], 11: [30, 64], 14: [66, 64], 13: [66, 66], 15: [66, 66], 16: [66, 64] };
const LONG = new Set([3, 7, 9, 10]), BOW = 11, FOOT = 95; // staff, fauchard and spears stand on the ground like a walking stick
/** How far a blade leans from upright, clockwise: forward from the side, outward from the front and the back. */
const LEAN = (t: number) => (t < 4 ? 1.02 : t < 13 ? -0.36 : 0.36);
const skin = (r: number, g: number, b: number) => r > 175 && r - b > 80 && g < r * 0.8 && g > r * 0.42;

let arms: HTMLCanvasElement | null = null;
const canvas = (w: number, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })!] as const; };
/** One weapon in a square of `c` dots, held at `hand`. It is drawn four times too big and brought down to hard-edged dots, so that it matches the figure at any slant. */
function held(weapon: number, hand: Spot, lean: number, c: number): HTMLCanvasElement {
  const F = 4, k = (c * F) / 96, [big, g] = canvas(c * F), pole = LONG.has(weapon), size = Math.min(ARMS[weapon][1] * 96, pole ? 93 : weapon === BOW ? 60 : 66), wide = pole ? size * 0.66 : size; // all of it has to stay inside the square
  g.imageSmoothingEnabled = false; g.scale(k, k);
  if (pole) g.translate(hand[0], FOOT - size / 2); else { g.translate(...hand); if (weapon !== BOW) { g.rotate(lean); g.translate(0, -size * 0.36); } }
  if (lean < 0) g.scale(-1, 1); // edges and bows point away from him
  if (weapon === BOW) g.translate(-size * 0.16, 0);
  g.drawImage((arms ??= weaponSheet()), weapon * 64, 0, 64, 64, -wide / 2, -size / 2, wide, size);
  const [out, o] = canvas(c), from = g.getImageData(0, 0, c * F, c * F).data, to = o.createImageData(c, c), a = to.data;
  for (let y = 0; y < c; y++) for (let x = 0; x < c; x++) {
    let n = 0, r = 0, gr = 0, b = 0; for (let j = 0; j < F; j++) for (let i = 0; i < F; i++) { const p = ((y * F + j) * c * F + x * F + i) * 4; if (from[p + 3] > 127) { n++; r += from[p]; gr += from[p + 1]; b += from[p + 2]; } }
    if (n * 2 >= F * F - 2) { const q = (y * c + x) * 4; a[q] = r / n; a[q + 1] = gr / n; a[q + 2] = b / n; a[q + 3] = 255; }
  }
  o.putImageData(to, 0, 0); return out;
}
/** The far hand, swung out in front of him on the long step (picture 0): in his shirt, then in each look. */
const FRONT: readonly Spot[] = [[65, 59], [65, 63], [65, 63], [64, 64], [63, 64]];
/** The middle of the hand that holds the weapon in a fight, on a picture of him seen from the side: across from the middle and up from the foot, as parts of the square. */
export const grasp = (t: number, look: number, front = false): Spot => { const [x, y] = front ? FRONT[look + 1] : HAND[t] ?? HAND[3]; return [x / 96 - 0.5, 1 - (y + (look >= 0 && !front ? 3 : 0)) / 96]; };
/** Only his fingers from the side, for fights, where the weapon moves by itself: they go over the grip. */
export function fists(row: HTMLCanvasElement, c: number, look: number): HTMLCanvasElement {
  const [out, g] = canvas(row.width, row.height), from = row.getContext('2d', { willReadFrequently: true })!;
  for (const [t, front] of [[0, false], [0, true], [1, false], [2, false], [3, false]] as const) {
    const [u, v] = grasp(t, look, front), r = Math.ceil((7 * c) / 96), x = t * c + Math.round((u + 0.5) * c) - r, y = Math.round((1 - v) * c) - r, d = from.getImageData(x, y, r * 2, r * 2), a = d.data;
    for (let i = 0; i < a.length; i += 4) if (!skin(a[i], a[i + 1], a[i + 2])) a[i + 3] = 0; g.putImageData(d, x, y);
  }
  return out;
}
/** The hero's row of pictures, `c` dots to a square, with the weapon in his hand. In armor his hands are a little lower. */
export function carrying(row: CanvasImageSource & { width: number; height: number }, c: number, weapon: number, armored = false): HTMLCanvasElement {
  const [out, g] = canvas(row.width, row.height); g.drawImage(row, 0, 0); if (!ARMS[weapon]) return out;
  for (const [key, [handX, handY]] of Object.entries(HAND)) {
    const t = +key, hand: Spot = [handX, handY + (armored ? (t < 4 ? 3 : 1) : 0)], x = t * c, h = Math.ceil((7 * c) / 96), hx = Math.round((hand[0] * c) / 96) - h, hy = Math.round((hand[1] * c) / 96) - h, was = g.getImageData(x + hx, hy, h * 2, h * 2);
    g.drawImage(held(weapon, hand, LEAN(t), c), x, 0);
    const now = g.getImageData(x + hx, hy, h * 2, h * 2); for (let i = 0; i < was.data.length; i += 4) if (was.data[i + 3] && skin(was.data[i], was.data[i + 1], was.data[i + 2])) for (let j = 0; j < 4; j++) now.data[i + j] = was.data[i + j]; // his fingers close over the grip
    g.putImageData(now, x + hx, hy);
  }
  return out;
}
