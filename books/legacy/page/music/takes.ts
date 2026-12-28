// The band's real notes: how they are kept, and how one is taken off its tape. There is a tape for every instrument (takes/NAME.mp3), and one table for all (takes.json), both cut by tools/music/cut.py from libraries that are free of all rights.
// Nothing here touches a browser or a file: whoever loads a tape hands its samples over.

export interface Take { /** seconds on the tape */ at: number; long: number; /** brings it back to the common loudness */ k: number; /** seconds until it has nearly its full strength */ rise: number; /** its true pitch */ m?: number; /** played softly, plainly or loudly */ layer?: 'p' | 'm' | 'f'; /** left and right are the same */ one?: number; from: string; file: string }
/** plucked and struck notes ring out by themselves; held ones go round for as long as they are wanted */
export interface Kind { how: 'pluck' | 'stroke' | 'hold'; tape: string; takes: Take[] }
export interface Tape { /** the rate it is unpacked at, as low as what it holds allows: a note's room in memory goes by it */ rate: number; wide: boolean; seconds: number }
export interface Table { libraries: Record<string, { name: string; licence: string; address: string; commit: string }>; tapes: Record<string, Tape>; band: Record<string, Kind> }
export interface Clip { rate: number; ch: Float32Array[]; loop: [number, number] | null }

/** Where the tape begins: a click lies fifty thousandths of a second in, and a decoder may put silence before it. */
export function start(x: Float32Array, rate: number) { let i = 0; const end = rate / 5; while (i < end && Math.abs(x[i]) < 0.3) i++; if (i >= end) throw new Error('no mark on the tape'); return i - Math.round(0.05 * rate); }
/** One note off the tape. A held one is made to go round: its later part is crossed over into the moment before the loop begins, at the place where the two fit best. */
export function lift(tape: Float32Array[], from: number, rate: number, how: Kind['how'], t: Take, until = Infinity): Clip {
  const brief = how !== 'hold' || until < t.long * 0.72, a = from + Math.round(t.at * rate), n = Math.round((brief ? Math.min(t.long, until) : t.long) * rate), /* what is never heard is left behind */ ch = (t.one ? tape.slice(0, 1) : tape).map((x) => { const y = x.slice(a, a + n); for (let i = 0; i < y.length; i++) y[i] *= t.k; return y; });
  if (brief) return { rate, ch, loop: null };
  const cross = Math.round(Math.min(0.3, t.long * 0.2) * rate), into = Math.round(Math.min(0.95, t.long * 0.42) * rate), last = n - Math.round(Math.min(0.14, t.long * 0.12) * rate), x = ch[0], by = rate > 25000 ? 4 : 2; let best = -1e9, end = last;
  for (let e = last - Math.round(Math.min(0.25, t.long * 0.12) * rate); e <= last; e += rate > 25000 ? 2 : 1) { let ab = 0, aa = 1e-9, bb = 1e-9; for (let i = 0; i < cross; i += by) { const p = x[e - cross + i], q = x[into - cross + i]; ab += p * q; aa += p * p; bb += q * q; } const s = ab / Math.sqrt(aa * bb); if (s > best) { best = s; end = e; } }
  const deg = Math.max(0, best); for (const y of ch) for (let i = 0; i < cross; i++) { const u = i / cross, w = Math.sqrt(1 / (1 - 2 * u * (1 - u) * (1 - deg))); y[end - cross + i] = (y[end - cross + i] * (1 - u) + y[into - cross + i] * u) * w; } // `w` keeps the loudness even, whether or not the two agree
  return { rate, ch: ch.map((y) => y.slice(0, end)), loop: [into / rate, end / rate] };
}
