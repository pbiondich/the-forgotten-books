// The players: who sits where in the hall, and how a written note becomes the orders for sounding it.
// Nothing here touches a browser. `perform` says what is to be done for every note in the terms of the browser's audio engine (which recorded note, how fast, a gain that is set, drawn to a value, or let fall towards one),
// so that player.ts can hand it to that engine and tools/music/render.ts can work out the same sound without one.
import type { Note, Tune } from './notes.ts';
import type { Kind, Table, Take } from './takes.ts';

/** gain; r: seconds to die away; right and back: metres from the middle and from the front of the stage; send: how much of it the far walls get; loose: seconds, how unevenly he plays; late: he sits a little behind the beat, or before it */
export interface Seat { gain: number; r: number; right: number; back: number; send?: number; loose?: number; late?: number }
export const SEATS: Record<string, Seat> = {
  violins: { gain: 0.96, r: 0.24, right: -3.6, back: 2.2 }, violas: { gain: 0.77, r: 0.24, right: -1.2, back: 3.6 }, fiddle: { gain: 1, r: 0.2, right: -1.8, back: 1 },
  cellos: { gain: 0.68, r: 0.26, right: 3.4, back: 2.4, send: 0.8 }, basses: { gain: 1.02, r: 0.26, right: 5.4, back: 4.2, send: 0.6, late: 0.004 }, pizz: { gain: 2.4, r: 0.3, right: 3.4, back: 2.4, send: 0.7, loose: 0.006 }, basspizz: { gain: 2.16, r: 0.3, right: 5.4, back: 4.2, send: 0.6, loose: 0.006 },
  flute: { gain: 1.65, r: 0.1, right: -1, back: 4.4 }, recorder: { gain: 1.4, r: 0.1, right: 1.5, back: 4.4, late: 0.004 }, horn: { gain: 0.8, r: 0.16, right: 3, back: 7, late: 0.006 },
  lute: { gain: 0.8, r: 0.3, right: 1.6, back: 1.4, send: 0.85, loose: 0.007, late: -0.003 }, harp: { gain: 0.84, r: 0.6, right: -5.2, back: 3.6, loose: 0.007 },
  timpani: { gain: 1.6, r: 0.6, right: 1.2, back: 8.2, send: 0.55, loose: 0.004 }, roll: { gain: 0.8, r: 0.6, right: 1.2, back: 8.2, send: 0.7, loose: 0 }, cassa: { gain: 2.4, r: 0.6, right: -1.2, back: 8.6, send: 0.5, loose: 0.004 },
  frame: { gain: 1.75, r: 0.5, right: -0.6, back: 5.4, send: 0.7, loose: 0.005 }, edge: { gain: 1.2, r: 0.2, right: -0.2, back: 5.2, loose: 0.006 }, hand: { gain: 1.25, r: 0.2, right: 2.6, back: 5, loose: 0.007 },
};
/** Brings the whole band under the top of the scale. */
export const MASTER = 0.5;

export type Move = { at: number; to: number; how: 'set' } | { at: number; to: number; how: 'line' } | { at: number; to: number; how: 'fall'; over: number };
export interface Play { i: string; kind: string; /** which of the kind's takes */ take: number; rate: number; /** seconds from the start of the piece; may lie a little before it */ at: number; stop: number; /** seconds into the clip at which it starts */ skip: number; moves: Move[]; /** a wavering of the pitch that comes in once the note stands: from when, over how long, by how many semitones, how often a second */ vib?: [number, number, number, number]; layer: string }

/** Chance that always falls the same way. */
export const dice = (seed: number) => { let s = seed; return () => { s = (s + 0x6d2b79f5) | 0; let z = Math.imul(s ^ (s >>> 15), 1 | s); z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z; return ((z ^ (z >>> 14)) >>> 0) / 4294967296; }; };
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
/** The strengths of the soft and the loud recording of a note, by how hard it is played. */
const mix = (hard: number, layer: string) => (layer === 'f' ? Math.sin((hard * Math.PI) / 2) : Math.cos((hard * Math.PI) / 2));

/** Plays a piece. The same piece and round always come out the same; the rounds take turns, so that what goes round for an hour is not note for note the same each time. */
export function perform(tune: Tune, table: Table, round = 0): Play[] {
  const rnd = dice(1987 + (round % 2) * 7919);
  const near = (by: number) => by * Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd()), last = new Map<string, Take>(), out: Play[] = [], count = 60 / tune.bpm;
  /** Chooses the recording. The same one is never played twice running if there is another as near. */
  const pick = (kind: string, m: number, layer?: string): Take => {
    const K = table.band[kind]; let all = K.takes; if (layer) { const only = all.filter((t) => t.layer === layer); if (only.length) all = only; }
    if (K.how !== 'stroke') { const best = Math.min(...all.map((t) => Math.abs(m - t.m!))); all = all.filter((t) => Math.abs(m - t.m!) <= best + 0.6); }
    const was = last.get(kind + layer), other = all.length > 1 ? all.filter((t) => t !== was) : all, t = other[Math.floor(rnd() * other.length)]; last.set(kind + layer, t); return t;
  };
  const note = (n: Note) => {
    const seat = SEATS[n.i], K = table.band[n.i], due = n.t * count + near(seat.loose ?? 0.008) + (seat.late ?? 0), dur = n.d * count, top = seat.gain * n.v ** 1.45 * 10 ** (n.db / 20), hard = clamp(0.5 + (20 * Math.log10(n.v / 0.55) + n.db) / 14, 0, 1), cents = K.how === 'stroke' ? 0 : near(3.5) / 100, layers = K.takes.some((t) => t.layer);
    const put = (kind: string, t: Take, at: number, skip: number, moves: Move[], stop: number, rate = 1, vib?: Play['vib']) => { for (const q of moves) q.at += at; out.push({ i: n.i, kind, take: table.band[kind].takes.indexOf(t), rate, at, stop: at + stop, skip, moves, layer: n.layer, ...(vib ? { vib } : {}) }); };
    const speed = (t: Take) => 2 ** ((n.m - t.m! + cents) / 12);
    if (K.how === 'stroke') { const t = pick(n.i, n.m, n.v < 0.3 ? 'p' : n.v < 0.52 && K.takes.some((x) => x.layer === 'm') ? 'm' : 'f'), long = Math.max(1.6, dur); put(n.i, t, due, 0, [{ at: 0, to: top, how: 'set' }, { at: long, to: 0, how: 'fall', over: seat.r / 2.5 }], long + seat.r * 2.4, (n.m ? speed(t) : 1) * 2 ** (near(0.25) / 12)); return; }
    if (K.how === 'pluck') { const t = pick(n.i, n.m, layers ? (hard > 0.45 ? 'f' : 'p') : undefined), long = Math.max(dur, 0.05), r = seat.r * 1.5; put(n.i, t, due, 0, [{ at: 0, to: top, how: 'set' }, { at: long, to: 0, how: 'fall', over: r / 2.5 }], long + r * 2.4, speed(t)); return; }
    // a held note, begun by itself or joined to the one before; a short one is a short stroke of the bow or the tongue with a held one under it
    const quick = n.i + '.short', has = !!table.band[quick], short = has && dur < 0.3 && !n.slur; let full = top;
    if (short) { const t = pick(quick, n.m), lead = Math.min(t.rise, 0.07); put(quick, t, due - lead, Math.max(0, t.rise - 0.07), [{ at: 0, to: 0, how: 'set' }, { at: 0.004, to: top * 0.95, how: 'line' }, { at: lead + dur + 0.02, to: 0, how: 'fall', over: 0.07 }], Math.max(dur + 0.22, 0.3), speed(t)); full *= 0.55; }
    else if (has && !n.slur && !n.g && n.way === 'line' && n.i !== 'flute' && n.i !== 'recorder') { const t = pick(quick, n.m), lead = Math.min(t.rise, 0.06); put(quick, t, due - lead, Math.max(0, t.rise - 0.06), [{ at: 0, to: 0, how: 'set' }, { at: 0.004, to: top * 0.34, how: 'line' }, { at: 0.16, to: 0, how: 'fall', over: 0.05 }], 0.35, speed(t)); } // the bite of the bow at the start of a new stroke
    for (const l of layers ? ['p', 'f'] : ['']) {
      const w = l ? mix(hard, l) : 1; if (w < 0.06 && !n.g) continue; const t = pick(n.i, n.m, l || undefined), fresh = !n.slur && dur > 0.3, skip = Math.max(0, t.rise - (fresh ? 0.1 : -0.02)), lead = short ? 0.01 : fresh ? Math.min(t.rise, 0.1) * 0.85 : 0.045, a = short ? 0.06 : fresh ? 0.05 : n.slur ? 0.065 : 0.045;
      const fall = n.tied ? 0.055 : seat.r / (dur > 0.4 ? 3 : 4.5), off = Math.max(a + 0.01, lead + dur - (n.tied ? 0 : Math.min(0.05, dur * 0.12))), g = n.g, moves: Move[] = [{ at: 0, to: 0, how: 'set' }, { at: a, to: full * (g ? 1 : w) * (dur > 0.5 ? 0.9 : 1) * (g && l ? w : 1), how: 'line' }];
      if (g) for (let k = 1; k <= 8; k++) { const x = 1 + ((g - 1) * k) / 8; moves.push({ at: a + ((off - a) * k) / 8, to: full * x * (l ? mix(clamp(hard + (20 * Math.log10(x)) / 14, 0, 1), l) : 1), how: 'line' }); } // a swell goes over from the soft recording to the loud one
      else if (dur > 0.5) moves.push({ at: Math.max(a, lead + dur * 0.5), to: full * w * 1.08, how: 'line' }, { at: off, to: full * w * 0.88, how: 'line' }); else moves.push({ at: off, to: full * w * 0.97, how: 'line' });
      moves.push({ at: off, to: 0, how: 'fall', over: fall }); put(n.i, t, due - lead, skip, moves, off + fall * 7, speed(t), n.i === 'recorder' && dur > 0.45 ? [0.25, 0.5, 0.11, 5.1] : undefined);
    }
  };
  for (const n of tune.notes) note(n); return out;
}
export interface Need { id: string; how: Kind['how']; take: Take; /** seconds of it that are ever heard */ until: number }
/** The recorded notes a piece needs, over both of its rounds, by tape, and how much of each: nothing else has to be kept. */
export function needs(tune: Tune, table: Table): Map<string, Need[]> {
  const out = new Map<string, Need[]>(), seen = new Map<string, Need>();
  for (const r of tune.round ? [0, 1] : [0]) for (const p of perform(tune, table, r)) {
    const id = p.kind + p.take, until = p.skip + (p.stop - p.at) * p.rate * 1.01 + 0.02; let n = seen.get(id);
    if (!n) { const K = table.band[p.kind]; seen.set(id, (n = { id, how: K.how, take: K.takes[p.take], until })); out.set(K.tape, [...(out.get(K.tape) ?? []), n]); } n.until = Math.max(n.until, until);
  }
  return out;
}
