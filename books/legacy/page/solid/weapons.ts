// The eight weapons as small flat pictures for the moment of a blow, drawn here dot by dot in the size of dot the figures have. Stand-ins of the page's own: when Paul has drawn
// them they can come from his sheet. Each is laid along a line and turned to the way it is swung, with the dark outline his figures have.
import * as T from 'three';
import type { Card } from './figures.ts';
import { dotted } from './kit.ts';

const STEEL = 0xd9dfe6, SHINE = 0xffffff, WOOD = 0x8a5630, GRIP = 0x5a3420, GOLD = 0xe2ae3a, IRON = 0x8b93a0, S = 54;
/** What is at `u` along it and `v` across it, in dots from the hand; null for nothing. */
const SHAPES: Record<number, (u: number, v: number) => number | null> = {
  1: (u, v) => (u > -3 && u < 1 && Math.abs(v) < 1 ? GRIP : u >= 1 && u < 2.2 && Math.abs(v) < 2 ? GOLD : u >= 2 && u < 10 - Math.max(0, v) * 1.5 && Math.abs(v) < 1.2 ? (v < 0 ? SHINE : STEEL) : null),
  2: (u, v) => { const w = u < 6 ? 1 : 2.6; return u > -4 && u < 13 && Math.abs(v) < w ? (u > 7 ? (Math.floor(u) % 3 === 0 ? IRON : 0x6b7280) : WOOD) : null; },
  3: (u, v) => (u > -11 && u < 12 && Math.abs(v) < 1 ? WOOD : u >= 11 && u < 18 && Math.abs(v) < 2.4 - (u - 11) * 0.3 ? (v < 0 ? SHINE : STEEL) : null),
  4: (u, v) => (u > -4 && u < 8 && Math.abs(v) < 1 ? WOOD : u >= 8 && u < 12 && Math.abs(v - (u - 8) * 0.5) < 0.7 ? IRON : Math.hypot(u - 14, v - 3) < 3.2 ? (v < 2.4 ? STEEL : IRON) : Math.hypot(u - 14, v - 3) < 4.3 && (Math.floor(u) + Math.floor(v)) % 3 === 0 ? SHINE : null),
  5: (u, v) => (u >= 9 && u < 14 && Math.abs(v) < 4.4 ? (v < -2.5 ? SHINE : u < 10.2 ? IRON : STEEL) : u > -5 && u < 15 && Math.abs(v) < 1 ? WOOD : null),
  6: (u, v) => { const r = Math.hypot(u + 6, v); return Math.abs(r - 10) < 1 && Math.abs(v) < 9.6 && u > -7 ? WOOD : Math.abs(u + 3.4) < 0.55 && Math.abs(v) < 9 ? 0xe9e2d2 : Math.abs(v) < 0.55 && u > -5 && u < 9 ? GOLD : null; },
  7: (u, v) => (u > -6 && u < 15 && Math.abs(v) < 1 ? WOOD : u >= 7 && u < 15 && v >= 1 && v < 6.5 - Math.abs(u - 11) * 0.45 ? (v > 4.6 ? SHINE : STEEL) : u >= 9 && u < 13 && v > -3 && v <= -1 ? IRON : null),
  8: (u, v) => { const r = Math.hypot(u + 6, v); return Math.abs(r - 10) < 1.2 && Math.abs(v) < 10.5 && u > -8 ? IRON : Math.hypot(u + 2.2, Math.abs(v) - 9.6) < 1.9 ? GOLD : Math.abs(u + 3.6) < 0.55 && Math.abs(v) < 9 ? 0xe9e2d2 : Math.abs(v) < 0.55 && u > -5 && u < 9 ? STEEL : null; },
};
const kept = new Map<string, Card>();
/** A weapon with the hand in the middle of the picture, turned by eighths of a half circle: 0 lies ahead, 4 stands up, 6 leans back, -2 points down. */
export function weapon(kind: number, turn: number): Card | null {
  const f = SHAPES[kind]; if (!f) return null; const key = `${kind},${turn}`, had = kept.get(key); if (had) return had; const a = (turn * Math.PI) / 8, c = Math.cos(a), s = Math.sin(a), at = (x: number, y: number) => { const X = x - S / 2 + 0.5, Y = y - S / 2 + 0.5; return f((X * c + Y * s) / 1.4, (X * s - Y * c) / 1.25); }, px = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, q = at(x, y); if (q !== null) px.set([q >> 16, (q >> 8) & 255, q & 255, 255], i); else if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([p, o]) => at(x + p, y + o) !== null)) px.set([24, 14, 20, 255], i); }
  const flip = new Uint8Array(px.length); for (let y = 0; y < S; y++) flip.set(px.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4); const card: Card = { map: dotted(new T.DataTexture(flip, S, S, T.RGBAFormat)), w: S, h: S }; kept.set(key, card); return card;
}
export const HALF = S / 2;

/** The hand that holds it below ground: a forearm from the foot of the picture and a fist, bare or in the armour he wears. A stand-in of the page's own, like the weapons. The fist is 12 dots under the head of the picture. */
const SLEEVE: Record<number, readonly [number, number, number]> = { 0: [0xe8a878, 0xc07a4c, 0x8a4c30], 9: [0xa87240, 0x7c4c26, 0x4e2e18], 10: [0xb4bac4, 0x7e8692, 0x4c525e], 11: [0xa2aab8, 0x6c7686, 0x3e4656], 12: [0xe2e8ee, 0x9aa6b4, 0x5a6676], 13: [0xbfe4f0, 0x6fa8c4, 0x3c6a88] };
export const ARM = { w: 30, h: 60, fist: 12 }; const arms = new Map<number, Card>();
export function forearm(armor: number): Card {
  const had = arms.get(armor); if (had) return had; const [light, mid, dark] = SLEEVE[armor] ?? SLEEVE[0], { w, h, fist } = ARM, skin = SLEEVE[0], bare = !(armor in SLEEVE) || armor === 0, at = (x: number, y: number): number | null => {
    const X = x - w / 2 + 0.5; if (y < 3) return null; if (y < fist + 9) { const half = y < 6 ? 5.5 : 7.5, k = bare ? skin : [light, mid, dark]; if (Math.abs(X) > half) return null; if (y > 6 && y < fist + 6 && (y - 6) % 4 === 3 && X < 4) return k[2]; return X < -half + 3 ? k[0] : X > half - 3 ? k[2] : k[1]; } // four fingers round the haft
    const wide = 5.2 + (y - fist - 9) * 0.13, cuff = !bare && y < fist + 14; if (Math.abs(X) > wide + (cuff ? 2.4 : 0)) return null; if (cuff) return y === fist + 9 ? dark : X < 0 ? light : mid; if (!bare && armor > 9 && armor < 12 && (x + y) % 3 === 0) return dark; if (!bare && armor > 11 && (y - fist) % 11 === 0) return dark; return X < -wide + 3.2 ? light : X > wide - 3.4 ? dark : mid; };
  const px = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = ((h - 1 - y) * w + x) * 4, q = at(x, y); if (q !== null) px.set([q >> 16, (q >> 8) & 255, q & 255, 255], o); else if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => at(x + a, y + b) !== null)) px.set([24, 14, 20, 255], o); } const card: Card = { map: dotted(new T.DataTexture(px, w, h, T.RGBAFormat)), w, h }; arms.set(armor, card); return card;
}
/** A coin as it leaves the chest, seven dots across. */
export function coin(): Card { const rows = ['.xxxxx.', 'xLLGGGx', 'xLGDGGx', 'xLGDGGx', 'xGGDGOx', 'xGGGOOx', '.xxxxx.'], ink: Record<string, number> = { x: 0x5a3208, L: 0xfff2a8, G: 0xf2c23a, D: 0xa86a14, O: 0xc88a20 }, px = new Uint8Array(7 * 7 * 4); rows.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '.') px.set([ink[c] >> 16, (ink[c] >> 8) & 255, ink[c] & 255, 255], ((6 - y) * 7 + x) * 4); })); return { map: dotted(new T.DataTexture(px, 7, 7, T.RGBAFormat)), w: 7, h: 7 }; }
