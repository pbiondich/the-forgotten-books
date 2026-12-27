// The crossing between the two lands, as it is shown: the coast sinks behind you, a night goes by over open sea, and the
// other land comes up with the dawn. INVENTED: the original has you steer every square of it. Only the picture is here;
// what the crossing costs is in `crossSea` in src/game.ts.
const LONG = 7600, FAR = 30, smooth = (q: number) => q * q * (3 - 2 * q), hold = (q: number) => Math.min(1, Math.max(0, q));
export class Voyage {
  /** Whether the middle is past, and the other land lies ahead. */
  over = false; private from: number; private born: number; readonly dx: number; readonly dy: number;
  /** `done` is how much of it to leave out, when the boat has been stopped on the way. */
  constructor(dx: number, dy: number, now: number, done = 0) { this.dx = dx; this.dy = dy; this.from = now - LONG * done; this.born = now; }
  /** How much of it is done, 0 to 1. */
  at(now: number) { return hold((now - this.from) / LONG); }
  /** Squares off the edge of the map, the way you are heading: less than nothing once you are coming in. */
  off(now: number) { const q = this.at(now) * 2; return this.over ? -FAR * (1 - hold(q - 1)) ** 2 : FAR * hold(q) ** 2; }
  /** How far the light has run ahead of the clock: one day and one night. */
  light(now: number) { return smooth(this.at(now)) % 1; }
  /** The dark over the moment when one sea becomes the other. */
  dark(now: number) { return hold(1.6 - Math.abs(this.at(now) - 0.5) * 22); }
  /** How far the camera has come down to the boat: in as you set out, and back to its usual place before you land. */
  close(now: number) { return smooth(hold((now - this.born) / 1300)) * smooth(hold((1 - this.at(now)) / 0.17)); }
  hasten(now: number) { this.from = Math.min(this.from, now - LONG * (this.over ? 0.9 : 0.45)); }
}
