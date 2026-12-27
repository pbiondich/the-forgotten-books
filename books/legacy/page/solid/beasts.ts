// Who is met in the open: Paul's drawings where he has made them, and for the others the original's own card, freed of its patch, with its dots kept and one light on them from the upper left.
// Each keeps its one colour and its outline (docs/distinctives.md, 6). A stand-in goes the day its drawing is on the sheet: add it to DRAWN.
import * as T from 'three';
import type { Art } from '../screen.ts';
import { PAINTED } from './colours.ts';
import { has, heightOf, type Card, type Name, type Standing } from './figures.ts';
import { dotted, paint, type V3 } from './kit.ts';

const W = 26, H = 23, DRAWN: Record<number, string> = { 0: 'pixie', 1: 'strider', 2: 'farmer', 3: 'eaton-warrior', 4: 'bandit', 5: 'shadow-wisp', 6: 'huggyn' };
interface Beast { card: Card; colour: V3; hex: number }
const kept = new Map<number, Beast>();
/** The card of a creature: its shape in three tones of its own colour, with a dark line round it. */
export function beast(sheet: Art, kind: number): Beast {
  const had = kept.get(kind); if (had) return had; const X = (kind % 8) * W, Y = Math.floor(kind / 8) * H, at = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? 16 : sheet.dots[(Y + y) * sheet.w + X + x]), rim = new Map<number, number>(), own = new Map<number, number>();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = at(x, y); if (c > 15) continue; if ([at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some((q) => q > 15)) rim.set(c, (rim.get(c) ?? 0) + 1); own.set(c, (own.get(c) ?? 0) + 1); }
  const patch = [...rim].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 11, body = [...own].filter(([c]) => c !== patch).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 1, hex = body === 0 ? 0x57505c : PAINTED[body], on = (x: number, y: number) => { const c = at(x, y); return c < 16 && c !== patch; }, foot = Array.from({ length: H }, (_, y) => y).filter((y) => Array.from({ length: W }, (_, x) => x).some((x) => on(x, y))).pop() ?? H - 1, w = W + 2, h = foot + 3, px = new Uint8Array(w * h * 4); // it stands on its lowest dot
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, a = x - 1, b = y - 1; if (on(a, b)) { const lit = !on(a - 2, b) || !on(a, b - 1), low = !on(a + 2, b) || !on(a, b + 1), k = lit && !low ? 1.18 : low && !lit ? 0.68 : 0.94, g = 1 - (b / H) * 0.18; [hex >> 16, (hex >> 8) & 255, hex & 255].forEach((v, q) => { px[i + q] = Math.min(255, v * k * g + (lit && !low ? 14 : 0)); }); px[i + 3] = 255; } else if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([p, q]) => on(a + p, b + q))) { px[i] = 18; px[i + 1] = 11; px[i + 2] = 16; px[i + 3] = 255; } }
  const map = dotted(new T.DataTexture(px, w, h, T.RGBAFormat)), b: Beast = { card: { map, w, h }, colour: paint(hex), hex }; kept.set(kind, b); return b;
}
/** A creature as somebody who stands there. `size` is dots of the screen to a dot of Paul's drawings, as a multiple of everybody's. */
export function standing(sheet: Art, kind: number, x: number, y: number, z: number, size = 1): Standing & { high: number } {
  const n = DRAWN[kind]; if (n && has(n)) return { name: n as Name, x, y, z, times: size, high: heightOf(n as Name) * size }; const b = beast(sheet, kind), times = 4 * size; return { name: 'pixie', card: b.card, x, y, z, times, high: b.card.h * times };
}
