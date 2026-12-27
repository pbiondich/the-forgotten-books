// Who is met in the open: Paul's drawings where he has made them, and for the others the original's own card, freed of its patch, with its dots kept and one light on them from the upper left.
// Those are shown as what they are: the card of 1987 on its dark round patch, dot for dot. A stand-in goes the day its drawing is on the sheet: add it to DRAWN.
import * as T from 'three';
import type { Art } from '../screen.ts';
import { PAINTED } from './colours.ts';
import { has, heightOf, type Card, type Name, type Standing } from './figures.ts';
import { dotted } from './kit.ts';

const W = 26, H = 23, DRAWN: Record<number, string> = { 0: 'pixie', 1: 'strider', 2: 'farmer', 3: 'eaton-warrior', 4: 'bandit', 5: 'shadow-wisp', 6: 'huggyn' };
interface Beast { card: Card }
const kept = new Map<number, Beast>();
/** The card of a creature as the original lays it beside you, in the painted colours. */
export function beast(sheet: Art, kind: number): Beast {
  const had = kept.get(kind); if (had) return had; const X = (kind % 8) * W, Y = Math.floor(kind / 8) * H, px = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = sheet.dots[(Y + y) * sheet.w + X + x]; if (c > 15) continue; const q = PAINTED[c]; px.set([q >> 16, (q >> 8) & 255, q & 255, 255], (y * W + x) * 4); }
  const b: Beast = { card: { map: dotted(new T.DataTexture(px, W, H, T.RGBAFormat)), w: W, h: H } }; kept.set(kind, b); return b;
}
/** Whether Paul has drawn it. Only those are staged in full (the coordinator's ruling, 27 December 2026): the others wait for their drawing with their first great fight. */
export const drawn = (kind: number) => { const n = DRAWN[kind]; return !!n && has(n); };
/** A creature as somebody who stands there. `size` is dots of the screen to a dot of Paul's drawings, as a multiple of everybody's. */
export function standing(sheet: Art, kind: number, x: number, y: number, z: number, size = 1): Standing & { high: number } {
  const n = DRAWN[kind]; if (n && has(n)) return { name: n as Name, x, y, z, times: size, high: heightOf(n as Name) * size }; const b = beast(sheet, kind), times = 3 * size; return { name: 'pixie', card: b.card, x, y, z, times, high: b.card.h * times };
}
