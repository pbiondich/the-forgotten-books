// A picture as the original's machine had it: every dot is one of sixteen colours, by number. Everything in the original look is put
// together in one of these at the original's size and only then made larger, by whole dots, so nothing can be smoothed on the way.

/** The sixteen colours, as the data pack has them (data/pictures/index.json, `palette`; test/page-look.test.ts holds them to it). */
export const PALETTE = [0x000000, 0xffffff, 0x880000, 0xaaffee, 0xcc44cc, 0x00cc55, 0x0000aa, 0xeeee77, 0xdd8855, 0x664400, 0xff7777, 0x333333, 0x777777, 0xaaff66, 0x0088ff, 0xbbbbbb] as const;
/** The order in which the dots of a small square come and go, so that a picture changes in grains and not in greys. Dots are two wide, as the machine's are. */
export const GRAIN = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const grain = (x: number, y: number) => GRAIN[((x >> 1) & 3) + 4 * ((y >> 1) & 3)];
export const BLACK = 0, WHITE = 1, YELLOW = 7, CLEAR = 16;
export type Ground = readonly [number, number, number];

/** A piece of art: dots by colour number, CLEAR where nothing is. */
export interface Art { w: number; h: number; dots: Uint8Array }

export class Screen {
  readonly w: number; readonly h: number; readonly dots: Uint8Array;
  constructor(w: number, h: number) { this.w = w; this.h = h; this.dots = new Uint8Array(w * h); }
  fill(colour: number) { this.dots.fill(colour); }
  /** One of the machine's characters, 8 by 8. A colour of 8 and more means dots two wide in four colours: the three of the ground and the colour less 8. */
  glyph(x: number, y: number, shapes: Uint8Array, n: number, colour: number, ground: Ground) {
    for (let j = 0; j < 8; j++) {
      const yy = y + j; if (yy < 0 || yy >= this.h) continue; const b = shapes[n * 8 + j];
      for (let i = 0; i < 8; i++) { const xx = x + i; if (xx < 0 || xx >= this.w) continue; let c: number; if (colour & 8) { const k = (b >> (6 - (i & 6))) & 3; c = k === 3 ? colour & 7 : ground[k]; } else c = (b >> (7 - i)) & 1 ? colour : ground[0]; this.dots[yy * this.w + xx] = c; }
    }
  }
  /** Lay a piece of art down. `tint` gives all of it one colour. */
  put(x: number, y: number, art: Art, tint?: number, from?: { x: number; y: number; w: number; h: number }) {
    const f = from ?? { x: 0, y: 0, w: art.w, h: art.h };
    for (let j = 0; j < f.h; j++) { const yy = y + j; if (yy < 0 || yy >= this.h) continue; for (let i = 0; i < f.w; i++) { const xx = x + i; if (xx < 0 || xx >= this.w) continue; const c = art.dots[(f.y + j) * art.w + f.x + i]; if (c < CLEAR) this.dots[yy * this.w + xx] = tint ?? c; } }
  }
  /** The dots as a browser wants them. */
  paint(into: Uint32Array) { for (let i = 0; i < this.dots.length; i++) into[i] = LE[this.dots[i]]; }
}
/** The palette as the four bytes of a dot, red first in memory. */
const LE = Uint32Array.from(PALETTE, (c) => (0xff000000 | ((c & 255) << 16) | (c & 0xff00) | (c >> 16)) >>> 0);
export const bytes = (b64: string): Uint8Array => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
