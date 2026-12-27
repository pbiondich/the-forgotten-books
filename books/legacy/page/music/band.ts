// Who sits where, and how each note starts and stops. Adapted from Landor's orchestra (books/landor/src/sound/orchestra.ts).
// Nothing here touches a browser: `lay` says what is to be done for one note, in the terms of the browser's audio engine (a gain that is set, drawn to a value, or let fall towards one),
// so that the page can hand it to that engine and tools/music/render.ts can work out the same sound without one.
import type { Note } from './notes.ts';

/** gain; pan, -1 left to 1 right; hall: how much goes to the echo; a: seconds to its full strength; r: seconds to die away; swell: how far a held note is still growing (1: not at all); early: seconds before its time that a slow starter begins, so as to be heard in time */
export interface Seat { gain: number; pan: number; hall: number; a: number; r: number; swell?: number; early?: number }
export const SEATS: Record<string, Seat> = {
  flute: { gain: 1.7, pan: -0.06, hall: 0.24, a: 0.1, r: 0.11, early: 0.02 }, recorder: { gain: 1.15, pan: 0.12, hall: 0.24, a: 0.08, r: 0.11, early: 0.01 },
  fiddle: { gain: 1.2, pan: -0.06, hall: 0.34, a: 0.34, r: 0.2, swell: 1.25, early: 0.05 }, violins: { gain: 1.2, pan: -0.04, hall: 0.36, a: 0.36, r: 0.26, swell: 1.2, early: 0.05 }, cellos: { gain: 0.8, pan: 0.06, hall: 0.16, a: 0.12, r: 0.3, swell: 1.1, early: 0.03 },
  horn: { gain: 0.8, pan: 0.16, hall: 0.3, a: 0.05, r: 0.2, swell: 1.08, early: 0.02 },
  pizz: { gain: 0.55, pan: 0.04, hall: 0.1, a: 0, r: 0.3 }, lute: { gain: 0.55, pan: 0.05, hall: 0.13, a: 0, r: 0.3 }, harp: { gain: 0.5, pan: -0.1, hall: 0.13, a: 0, r: 0.5 },
  timpani: { gain: 0.9, pan: 0.03, hall: 0.1, a: 0, r: 0.6 }, frame: { gain: 1, pan: -0.04, hall: 0.13, a: 0, r: 0.5 }, finger: { gain: 1, pan: 0.1, hall: 0.2, a: 0, r: 0.2 },
};
/** What changes in a seat when it plays real notes: they bring the start, the swell and some of the room with them. `skip`: seconds left out at the start of a held note that is over quickly. */
export const REAL: Record<string, Partial<Seat> & { skip?: number }> = {
  flute: { gain: 1.65, hall: 0.24, a: 0.03, r: 0.1, early: 0.02, skip: 0.05 }, recorder: { gain: 1.4, hall: 0.22, a: 0.03, r: 0.1, early: 0.01, skip: 0.05 },
  fiddle: { gain: 1.1, hall: 0.28, a: 0.12, r: 0.2, swell: 1.1, early: 0.05, skip: 0.08 }, violins: { gain: 0.96, hall: 0.28, a: 0.16, r: 0.24, swell: 1.1, early: 0.06, skip: 0.1 }, cellos: { gain: 0.68, hall: 0.14, a: 0.06, r: 0.26, swell: 1, early: 0.04, skip: 0.05 },
  horn: { hall: 0.2, a: 0.04, r: 0.16, swell: 1, early: 0.02, skip: 0.03 }, lute: { gain: 1.15, hall: 0.1, r: 0.3 }, harp: { gain: 0.84, hall: 0.1, r: 0.6 }, pizz: { gain: 2.4, hall: 0.08, r: 0.3 }, timpani: { gain: 0.57, hall: 0.08 }, frame: { gain: 2.6, hall: 0.1 }, finger: { hall: 0.12 },
};
export const DRUMS = new Set(['frame', 'finger']);
/** Each instrument is made at every other note, and moved up or down by one. */
export const made = (inst: string, m: number) => (DRUMS.has(inst) ? 60 : Math.round(m / 2) * 2);

export type Move = { at: number; to: number; how: 'set' | 'line' } | { at: number; to: number; how: 'fall'; over: number };
export interface Laid { inst: string; make: number; m: number; seat: Seat; from: number; stop: number; moves: Move[]; /** seconds into the clip at which it starts */ skip: number }
/** One note, in seconds. `held` is whether the instrument sounds as long as it is played (its clip has a loop). */
export function lay(n: Note, count: number, zero = 0, real = false): Laid {
  const seat: Seat & { skip?: number } = real ? { ...SEATS[n.i], ...REAL[n.i] } : SEATS[n.i], due = zero + n.t * count, from = Math.max(zero, due - (seat.early ?? 0)), dur = n.d * count + due - from, top = seat.gain * n.v ** 1.45, moves: Move[] = []; let stop: number;
  if (seat.a) {
    const a = Math.min(seat.a * (1.25 - n.v * 0.4), dur * 0.7), off = Math.max(from + a, from + dur - 0.01), s = seat.swell ?? 1; moves.push({ at: from, to: top * 0.08, how: 'set' }, { at: from + a, to: top, how: 'line' });
    if (n.g) moves.push({ at: off, to: top * n.g, how: 'line' });
    else if (off - from > 0.7) moves.push({ at: from + (off - from) * 0.55 + a * 0.45, to: top * s, how: 'line' }, { at: off, to: top * (1 + (s - 1) * 0.3) * 0.94, how: 'line' }); // long notes breathe
    moves.push({ at: off, to: 0, how: 'fall', over: seat.r / 3.2 }); stop = off + seat.r * 1.9;
  } else { const off = from + Math.max(dur, 0.05); moves.push({ at: from, to: top, how: 'set' }, { at: off, to: 0, how: 'fall', over: seat.r / 2.5 }); stop = off + seat.r * 2.4; }
  return { inst: n.i, make: made(n.i, n.m), m: n.m, seat, from, stop, moves, skip: dur < 0.4 ? seat.skip ?? 0 : 0 };
}
