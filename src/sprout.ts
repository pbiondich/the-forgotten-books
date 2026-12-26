// Where each tuft of grass, flower, fern and reed of the open country grows. Worked out from the map, so that it is the same every time.
import * as T from 'three';
import { MOUNTAIN, FOREST, SWAMP } from './rules.ts';
import { ENTRANCES } from './world.ts';
import { A, SPAN, amount, clamp, coast, hash, noise } from './redraw.ts';
import { FERN, FLOWER, GRASS, REED, TALL, WEED, Tufts } from './meadow3d.ts';

const light = Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
/** The colours flowers come in, by land. */
export const BLOOMS = [[[0.95, 0.88, 0.7], [0.85, 0.1, 0.08], [0.5, 0.26, 0.85], [1, 0.66, 0.06]], [[0.3, 0.95, 0.78], [0.9, 0.2, 0.58], [0.5, 0.36, 1], [0.95, 0.85, 0.35]]].map((l) => l.map((c) => new T.Vector3(...c)));
export function* sprout(x0: number, z0: number, paint: Uint8ClampedArray, land: number, stand: (x: number, z: number) => [number, number]): Generator<void, Float32Array> {
  const out = new Tufts(), f = coast(), side = SPAN * A, N = 5, step = 1 / N;
  for (let j = 0; j < SPAN * N; j++) {
    for (let i = 0; i < SPAN * N; i++) {
      const a = x0 * N + i, b = z0 * N + j, r = hash(a, b, 810), x = x0 + (i + 0.5 + (hash(a, b, 811) - 0.5) * 0.9) * step, z = z0 + (j + 0.5 + (hash(a, b, 812) - 0.5) * 0.9) * step, X = x * A, Z = z * A, shore = f.get(X, Z); if (shore < 4) continue;
      const wet = amount(SWAMP, X, Z), wood = amount(FOREST, X, Z), rock = amount(MOUNTAIN, X, Z), meadow = noise(x / 3.1, z / 2.6, 813) * 0.65 + noise(x / 0.9, z / 0.8, 814) * 0.35; if (rock > 0.24) continue;
      if (ENTRANCES.some((e) => x > e.x - 0.12 && x < e.x + e.w + 0.12 && z > e.y - 0.1 && z < e.y + e.h + (x > e.x + 0.45 && x < e.x + e.w - 0.45 ? 0.95 : 0.12))) continue;
      const near = clamp((shore - 4) / 7), reedy = noise(x / 0.85, z / 0.75, 822) * 0.7 + noise(x / 3.3, z / 2.7, 823) * 0.3, want = wet > 0.45 ? 0.1 + clamp((reedy - 0.46) * 6) * 0.72 : (0.2 + clamp((meadow - 0.3) * 1.9) * 0.8) * (0.25 + near * 0.75) * (1 - wood * 0.25); if (r > want) continue;
      const [y, lift] = stand(x, z); if (y < 0.12 || lift > -0.25) continue; const p = (Math.min(side - 1, Math.floor(z * A) - z0 * A) * side + Math.min(side - 1, Math.floor(x * A) - x0 * A)) * 4, c = [light[paint[p]], light[paint[p + 1]], light[paint[p + 2]]] as [number, number, number], s = hash(a, b, 815), tone = 0.92 + s * 0.24; for (let k = 0; k < 3; k++) c[k] *= tone;
      if (wet > 0.45) { const q = s < 0.7 && reedy > 0.47; out.add(x, y - 0.03, z, q ? 0.3 + s * 0.26 + clamp((reedy - 0.5) * 3) * 0.16 : 0.3, q ? [0.05 + s * 0.1, 0.095 + s * 0.05, 0.026] : [c[0] * 0.8 + 0.01, c[1] * 0.9 + 0.02, c[2] * 0.8], q ? REED : GRASS + 1); continue; }
      const bloom = noise(x / 2.2, z / 2.2, 816), flower = bloom > 0.6 && s < 0.34 && wood < 0.5; if (flower) { out.add(x, y - 0.02, z, 0.32 + hash(a, b, 817) * 0.1, c, FLOWER + (hash(a >> 4, b >> 4, 818) > 0.5 ? 1 : 0), (hash(a >> 3, b >> 3, 819) * 4) | 0); continue; }
      if (wood > 0.5) { const q = s < 0.24, f = land ? [0.06, 0.14, 0.15] : [0.045, 0.13, 0.03], own = hash(a, b, 826); out.add(x, y - 0.02, z, q ? 0.26 + own * 0.24 : 0.2 + own * 0.16, q ? [f[0] * 0.5 + c[0] * 0.5, f[1] * 0.5 + c[1] * 0.5, f[2] * 0.5 + c[2] * 0.5] : c, q ? (s < 0.13 ? FERN : WEED) : GRASS + ((own * 5) | 0)); continue; }
      const tall = clamp((meadow - 0.5) * 4), own = hash(a, b, 821), hue = noise(x / 0.7, z / 0.6, 824) - 0.5, up = hash(a, b, 820) < tall * 0.7; c[0] *= 1 + hue * 0.55; c[2] *= 1 - hue * 0.4; for (let k = 0; k < 3; k++) c[k] *= 0.84 + own * 0.26;
      if (hash(a, b, 825) < 0.07) { out.add(x, y - 0.02, z, 0.26 + s * 0.14, [c[0] * 0.72, c[1] * 0.86, c[2] * 0.9], WEED); continue; }
      out.add(x, y - 0.02, z, 0.2 + tall * 0.1 + s * s * 0.26, c, up ? TALL + ((own * 4) | 0) : GRASS + ((own * 5) | 0));
    }
    if (j % 6 === 5) yield;
  }
  return Float32Array.from(out.data);
}
/** Grass and flowers for a town, a castle's grounds or a churchyard: shorter than in the wild, and only where `ok` allows. */
export function lawn(x0: number, z0: number, x1: number, z1: number, ok: (x: number, z: number) => boolean, dye: (x: number, z: number) => readonly [number, number, number], rich = 1): Float32Array {
  const out = new Tufts(), N = 5; for (let b = Math.ceil(z0 * N); b < z1 * N; b++) for (let a = Math.ceil(x0 * N); a < x1 * N; a++) {
    const x = (a + 0.5 + (hash(a, b, 831) - 0.5) * 0.9) / N, z = (b + 0.5 + (hash(a, b, 832) - 0.5) * 0.9) / N, meadow = noise(x / 2.4, z / 2.1, 833) * 0.65 + noise(x / 0.8, z / 0.7, 834) * 0.35, r = hash(a, b, 830); if (r > (0.18 + clamp((meadow - 0.32) * 2.2) * 0.82) * rich || !ok(x, z)) continue;
    const s = hash(a, b, 835), c = dye(x, z), tone = 0.92 + s * 0.24, bloom = noise(x / 1.7, z / 1.7, 836) > 0.62 && s < 0.4; out.add(x, -0.02, z, bloom ? 0.34 : 0.26 + s * 0.12 + clamp((meadow - 0.6) * 3) * 0.1, [c[0] * tone, c[1] * tone, c[2] * tone], bloom ? FLOWER + (hash(a >> 3, b >> 3, 837) > 0.5 ? 1 : 0) : meadow > 0.66 && s > 0.5 ? TALL + ((r * 97) & 3) : GRASS + (((s * 91) | 0) % 5), (hash(a >> 3, b >> 3, 838) * 4) | 0);
  } return Float32Array.from(out.data);
}
/** The colour of painted ground at a dot, as light. */
export const dyed = (c: Uint8ClampedArray, i: number) => [light[c[i]], light[c[i + 1]], light[c[i + 2]]] as const;
