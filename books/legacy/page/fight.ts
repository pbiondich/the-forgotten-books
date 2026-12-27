// A fight in the open, in the original look: the picture draws near. The ground is the land you stand on, three times as large, and so are you and the creature's own
// card. Paul decided on 26 December 2026 that fights have a scene of their own, where the original laid the card beside you on the map; the words, a sound
// and a direction still come first (show.ts opens this only with the first blow). The full staging is for the first fight with each kind of creature
// (27 December 2026) and is not made yet: `first` says that this is one, and nothing uses it so far. It goes beside `fightView` and `STAGING`.
import type { Arts } from './art.ts';
import type { Motion } from './look.ts';
import { BLACK, Screen, WHITE } from './screen.ts';

export interface Fight { kind: number; count: number; name: string; first: boolean }
/** How long each part takes, in thousandths of a second at game speed 1. */
export const STAGING = { open: 160, close: 160, linger: 240 };
const BIG = 3, CARD = { w: 26, h: 23 }, AT = { card: [88, 12], hero: [18, 62] } as const;
/** Lay one screen on another, every dot BIG by BIG. */
function enlarge(s: Screen, from: Screen, x: number, y: number) { for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { const a = x + Math.floor(i / BIG), b = y + Math.floor(j / BIG); s.dots[j * s.w + i] = from.dots[b * from.w + a]; } }
function put(s: Screen, sheet: { w: number; dots: Uint8Array }, x: number, y: number, fx: number, fy: number, w: number, h: number, tint?: number) { for (let j = 0; j < h * BIG; j++) for (let i = 0; i < w * BIG; i++) { const c = sheet.dots[(fy + Math.floor(j / BIG)) * sheet.w + fx + Math.floor(i / BIG)], X = x + i, Y = y + j; if (c < 16 && X >= 0 && Y >= 0 && X < s.w && Y < s.h) s.dots[Y * s.w + X] = tint ?? c; } }
/** `ground` is the land about you as the flat look draws it, without anybody on it; `me` the figure you have there. */
export function fightView(s: Screen, a: Arts, f: Fight, ground: Screen, me: number, m: Motion) {
  enlarge(s, ground, 62, 41); const h = Math.round(CARD.h * m.fall), own = [(me % 10) * 16, Math.floor(me / 10) * 14, 16, 14] as const, foe = [(f.kind % 8) * CARD.w, Math.floor(f.kind / 8) * CARD.h, CARD.w, h] as const;
  for (const [d, c] of [[1, BLACK], [0, WHITE]] as const) put(s, a.figures, AT.hero[0] + m.hero[0] + d * 2 * BIG, AT.hero[1] + m.hero[1] + d * BIG, ...own, c); // each throws a flat black shadow to the lower right, as the houses in the towns do
  if (h > 0) for (const d of [1, 0]) put(s, a.creatures, AT.card[0] + m.card[0] * 2 + d * 2 * BIG, AT.card[1] + m.card[1] * 2 + (CARD.h - h) * BIG + d * BIG, ...foe, d ? BLACK : undefined);
}
