// The band's real notes: which one is played when, and how it is taken off the tape. The tape (takes.mp3) and its table (takes.json) are cut by tools/music/cut.py from libraries that are free of all rights.
// Nothing here touches a browser or a file: whoever loads the tape hands its samples over. Where there is no tape, or it lacks an instrument, the one made from arithmetic (synth.ts) plays instead.
import type { Clip } from './synth.ts';

export interface Take { /** seconds on the tape */ at: number; long: number; /** brings it back to the common loudness */ k: number; /** its true pitch */ m?: number; /** a quiet stroke */ soft?: number; from: string; file: string; also?: string; alsoFrom?: string }
export interface Kind { /** plucked and struck notes ring out by themselves; held ones go round for as long as they are wanted */ how: 'pluck' | 'stroke' | 'hold'; wide: boolean; /** how far its notes may be moved, where that is not the usual */ reach?: number; takes: Take[] }
export interface Table { /** instruments left out because another's notes already hold them */ silent?: string[]; /** loudness put right, by instrument */ gain?: Record<string, number>; libraries: Record<string, { name: string; licence: string; address: string; commit: string }>; band: Record<string, Kind> }

/** How far a note may be moved, in semitones, by playing it faster or slower. */
export const REACH = 3;
/** Chooses the notes. The same one is never played twice running if there is another within reach. */
export class Choice {
  private table: Table; private last = new Map<string, Take>(); private turn = 0;
  constructor(table: Table) { this.table = table; }
  has(inst: string) { return !!this.table.band[inst]; }
  kind(inst: string) { return this.table.band[inst]; }
  /** No two strokes of a hand are quite alike: a few cents up or down, for a note that has to be played again. */
  touch() { return 2 ** ((((this.turn >> 7) % 9) - 4) / 1200); }
  pick(inst: string, m: number, v: number): Take | null {
    const kind = this.table.band[inst]; if (!kind) return null; let all = kind.takes;
    if (kind.how === 'stroke') { const soft = all.filter((t) => t.soft); if (soft.length) all = v < 0.25 ? soft : all.filter((t) => !t.soft); }
    else { const off = (t: Take) => Math.abs(m - t.m!), best = Math.min(...all.map(off)), reach = kind.reach ?? REACH; if (best > reach) return null; all = all.filter((t) => off(t) <= Math.min(reach, best + 2.1)); }
    const was = this.last.get(inst), other = all.length > 1 ? all.filter((t) => t !== was) : all; this.turn = (this.turn * 16807 + 11) % 2147483647; const t = other[this.turn % other.length]; this.last.set(inst, t); return t;
  }
}
/** Where the tape begins: a click lies fifty thousandths of a second in, and a decoder may put silence before it. */
export function start(x: Float32Array, rate: number) { let i = 0; const end = rate / 5; while (i < end && Math.abs(x[i]) < 0.3) i++; if (i >= end) throw new Error('no mark on the tape'); return i - Math.round(0.05 * rate); }
/** One note off the tape. A held one is made to go round: its later part is crossed over into the moment before the loop begins, at the place where the two fit best. */
export function lift(tape: Float32Array[], from: number, rate: number, kind: Kind, t: Take): Clip {
  const a = from + Math.round(t.at * rate), n = Math.round(t.long * rate), ch = (kind.wide ? tape : tape.slice(0, 1)).map((x) => { const y = x.slice(a, a + n); for (let i = 0; i < y.length; i++) y[i] *= t.k; return y; });
  if (kind.how !== 'hold') return { rate, ch, loop: null, note: t.m ?? 60 };
  const cross = Math.round(Math.min(0.3, t.long * 0.2) * rate), into = Math.round(Math.min(0.95, t.long * 0.42) * rate), last = n - Math.round(Math.min(0.14, t.long * 0.12) * rate), x = ch[0]; let best = -1e9, end = last;
  for (let e = last - Math.round(Math.min(0.25, t.long * 0.12) * rate); e <= last; e += 3) { let ab = 0, aa = 1e-9, bb = 1e-9; for (let i = 0; i < cross; i += 5) { const p = x[e - cross + i], q = x[into - cross + i]; ab += p * q; aa += p * p; bb += q * q; } const s = ab / Math.sqrt(aa * bb); if (s > best) { best = s; end = e; } }
  const deg = Math.max(0, best); for (const y of ch) for (let i = 0; i < cross; i++) { const u = i / cross, w = Math.sqrt(1 / (1 - 2 * u * (1 - u) * (1 - deg))); y[end - cross + i] = (y[end - cross + i] * (1 - u) + y[into - cross + i] * u) * w; } // `w` keeps the loudness even, whether or not the two agree
  return { rate, ch: ch.map((y) => y.slice(0, end)), loop: [into / rate, end / rate], note: t.m ?? 60 };
}
