// The word signs that lie on the floors of the towns: Armor, Bank, Casino and the rest.
// The ten words and the three squares each one covers are the original's. Its letters were 16 dots high and
// went ragged when enlarged, so everything else is drawn afresh here, and invented: a board in the town's
// own colour, a carved frame, and gilded letters in the game's own blackletter.
import { clamp, hash, noise, type RGB } from './redraw.ts';

/** The first of a sign's three tiles, and what it says. The original has some words twice, joined to different corners. */
const WORDS: Record<number, string> = { 126: 'Casino', 129: 'Bank', 131: 'Inn', 133: 'Magic', 136: 'Food', 138: 'Armor', 141: 'Food', 143: 'Barber', 146: 'Mystic', 153: 'Bank', 155: 'Jail', 157: 'Tavern', 171: 'Travel', 175: 'Arms', 177: 'Casino', 180: 'Arms' };
/** The word that begins at this tile, if one does. */
export const wordAt = (tile: number): string | undefined => WORDS[tile];

const FACE = '"Pirata One"', FONT = (px: number) => `400 ${px}px ${FACE}, "Old English Text MT", Georgia, serif`;
/** Whether the lettering has arrived, and a promise of it. Until then a plainer face stands in. */
export const lettered = () => document.fonts?.check?.(FONT(64), 'Armor') ?? true;
export const letters = () => document.fonts?.load?.(FONT(64), 'Armor') ?? Promise.resolve([]);

export interface Board { w: number; h: number; /** Colours, four to a dot. */ col: Uint8ClampedArray<ArrayBuffer>; /** How far each dot stands out: 0 to 255. */ high: Uint8Array }
const OAK: RGB[] = [[52, 31, 20], [96, 60, 34], [134, 88, 50], [168, 116, 68], [204, 152, 98]], GILT: RGB[] = [[255, 243, 190], [252, 222, 128], [243, 196, 84], [222, 160, 54], [150, 92, 26]];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], light = (c: RGB) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;

/** Where the letters are, 0 to 1 at every dot. `wide` stretches them, for a camera that looks along the floor and squeezes what lies on it. */
function shape(word: string, w: number, h: number, s: number, wide: number): Float32Array {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true })!, cap = 0.53 * s, px = cap / 0.775; g.font = FONT(px); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  const m = g.measureText(word), long = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, deep = m.actualBoundingBoxDescent > px * 0.1, k = Math.min(wide, (w - 0.5 * s) / long); g.setTransform(k, 0, 0, 1, w / 2, h / 2 + cap / 2 - (deep ? 0.045 * s : 0)); g.fillText(word, m.actualBoundingBoxLeft - long / 2, 0);
  const d = g.getImageData(0, 0, w, h).data, a = new Float32Array(w * h); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] / 255; return a;
}

/** One board of w by h dots, at s dots to a square. `ruin`, 0 to 1, burns and cracks it, each `k` in its own way. */
export function carve(word: string, w: number, h: number, s: number, cloth: number, ruin = 0, k = 0, wide = 1.32): Board {
  const a = shape(word, w, h, s, wide), col = new Uint8ClampedArray(w * h * 4), high = new Uint8Array(w * h), u = s / 96, rail = Math.round(8 * u), line = rail + Math.round(5 * u), thin = Math.max(1, Math.round(1.6 * u)), out = Math.max(1, Math.round(2.4 * u)), edge = Math.max(1, Math.round(1.5 * u)), drop = Math.max(1, Math.round(4 * u));
  const raw: RGB = [(cloth >> 16) & 255, (cloth >> 8) & 255, cloth & 255], paint = raw.map((v) => (v * 46) / Math.max(30, light(raw))) as unknown as RGB, deep = mix(paint, [8, 5, 8], 0.62), at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : a[y * w + x]);
  const near = (x: number, y: number, r: number) => { let v = 0; for (let j = -r; j <= r && v < 1; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + 1) v = Math.max(v, at(x + i, y + j)); return v; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const L = x, R = w - 1 - x, U = y, D = h - 1 - y, d = Math.min(L, R, U, D), side = Math.min(L, R) < Math.min(U, D); let c: RGB, up: number;
    if (d < rail) { // the frame: rounded over, brighter where it faces up the floor, joined on the slant at the corners
      const q = (d + 0.5) / rail, lit = d === U || d === L, grain = side ? noise(x / (2.2 * u), y / (17 * u), 440) : noise(x / (17 * u), y / (2.2 * u), 441), join = Math.abs(Math.min(L, R) - Math.min(U, D)) < 0.8 * u;
      c = OAK[clamp(Math.floor((0.5 + Math.sin(q * Math.PI) * 0.2 + (q < 0.5 === lit ? 0.2 : -0.14) + (grain - 0.5) * 0.36 - (join ? 0.22 : 0)) * 5), 0, 4)]; if (d < edge || q > 1 - 1.4 / rail) c = OAK[0]; up = 60 + Math.sin(q * Math.PI) * 70;
    } else { // the painted field, on three planks, in the shade of the frame along its top and left
      const v = (y - rail) / (h - rail * 2), plank = v * 3, seam = Math.abs(plank - Math.round(plank)) * ((h - rail * 2) / 3) < 0.6 * Math.max(1, u) && v > 0.1 && v < 0.9, shade = clamp((Math.min(L, U) - rail) / (7 * u));
      c = mix(deep, paint, shade * (0.86 + (noise(x / (26 * u), y / (2.6 * u), 442 + Math.floor(plank)) - 0.5) * 0.5) * (seam ? 0.45 : 1)); up = seam ? 34 : 50;
      const e = Math.min(L, R, U, D) - line, nook = Math.hypot(Math.min(L, R) - line, Math.min(U, D) - line) - 7 * u; if ((e >= 0 && e < thin && nook >= 0) || (Math.min(L, R) >= line && Math.min(U, D) >= line && nook >= 0 && nook < thin)) { c = mix(GILT[3], paint, 0.3); up = 64; }
    }
    const m = at(x, y); if (d >= rail) {
      const cast = Math.max(at(x, y - drop), at(x - Math.round(drop / 2), y - drop)), rim = near(x, y, out); if (cast > 0) c = mix(c, deep, cast * 0.75); if (rim > 0) c = mix(c, mix(deep, [6, 4, 6], 0.5), rim);
      if (m > 0) { const t = clamp((y - (h / 2 - 0.27 * s)) / (0.54 * s)), top = 1 - Math.min(at(x, y - edge), at(x - edge, y)), foot = 1 - Math.min(at(x, y + edge), at(x + edge, y)); let gold = mix(GILT[1], GILT[3], clamp(t * 1.05 + (noise(x / (9 * u), y / (5 * u), 445) - 0.5) * 0.18)); gold = mix(gold, GILT[4], foot * 0.72); gold = mix(gold, GILT[0], top * (1 - foot) * 0.9); c = mix(c, gold, m); up = up + (165 - up) * m; }
    }
    if (ruin) { // scorched from the edges in, gilding flaked off, split along the grain
      const burn = clamp(1.25 - d / (16 * u) + (noise(x / (13 * u), y / (9 * u), 446 + k) - 0.5) * 2.2) * ruin, flake = noise(x / (6 * u), y / (5 * u), 450 + k) + (hash(x >> 1, y >> 1, 447) - 0.5) * 0.25 < ruin * 0.62, crack = Math.abs(y - h * (0.3 + 0.4 * hash(k, 3, 448)) - (noise(x / (15 * u), k, 449) - 0.5) * 26 * u) < 1.1 * u, l = light(c);
      c = mix(c, [l * 0.86, l * 0.74, l * 0.68], 0.55); if (m > 0.5 && flake) c = mix(c, [74, 50, 34], 0.78); c = mix(c, [24, 18, 17], burn * 0.85); if (crack) c = [14, 10, 10];
    }
    const p = (y * w + x) * 4; col[p] = c[0]; col[p + 1] = c[1]; col[p + 2] = c[2]; col[p + 3] = 255; high[y * w + x] = up;
  }
  return { w, h, col, high };
}

const plates = new Map<string, Board>(), laid = new Map<string, HTMLCanvasElement>();
/** A board that fills its three squares, seen from straight above: for the redrawn look, which has no depth. */
export function plate(word: string, s: number, cloth: number, ruin = 0, k = 0): Board {
  const key = [word, s, cloth, ruin, k, lettered()].join(), had = plates.get(key) ?? carve(word, s * 3, s, s, cloth, ruin, k, 1.12); plates.set(key, had); return had;
}
/** The same as a picture, to lay over the original's tiles. */
export function signboard(...at: Parameters<typeof plate>): HTMLCanvasElement {
  const key = [...at, lettered()].join(), had = laid.get(key); if (had) return had; const b = plate(...at), c = document.createElement('canvas'); c.width = b.w; c.height = b.h; c.getContext('2d')!.putImageData(new ImageData(b.col, b.w, b.h), 0, 0); laid.set(key, c); return c;
}
