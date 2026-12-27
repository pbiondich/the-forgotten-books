// The way music is written down in this book: as text, in the manner of Landor's score (books/landor/src/sound/score.ts), from which the reader and the drum patterns are adapted.
//
// "D4:3 E4:1.5" is a note and its length in counts, r is a rest, | a bar line, which only helps the eye.
// A count is a third of a beat, because the 1987 theme goes in threes: twelve counts to the bar, 360 counts a minute.

export interface Note { t: number; d: number; i: string; m: number; v: number; /** how much stronger (above 1) or weaker the note is at its end than at its start */ g?: number }
export interface Tune { name: string; bpm: number; beats: number; len: number; marks: number[]; notes: Note[] }

const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const pitch = (s: string) => { const m = /^([A-G])([#b]*)(-?\d)$/.exec(s); if (!m) throw new Error('not a note: ' + s); return PC[m[1]] + [...m[2]].reduce((n, c) => n + (c === '#' ? 1 : -1), 0) + 12 * (+m[3] + 1); };

/** Read a line of notes. */
export function read(text: string): { t: number; d: number; m: number | null }[] {
  let t = 0, d = 1; return text.split(/[\s|]+/).filter(Boolean).map((w) => { const [n, len] = w.split(':'); if (len) d = +len; const out = { t, d, m: n === 'r' ? null : pitch(n) }; t += d; return out; });
}

export interface Ctx { bars: number; beats: number }
export type Part = (c: Ctx) => Note[];
/** How a player shapes a line. `up` moves it by semitones, `join` holds each note a little into the next (or, below 0, lets go early), `lean` is how much it leans on the first of the bar and swells as it climbs. */
export interface Shape { up?: number; join?: number; lean?: number; from?: number; to?: number; /** each note swells (above 1) or dies (below) to this much of its strength */ grow?: number }
/** One player's line. `v` is the strength, 0 to 1. `from` and `to` make it grow or fade over the line. */
export const line = (inst: string, v: number, text: string, o: Shape = {}): Part => (c) => {
  const sung = read(text).filter((n) => n.m !== null), mid = sung.reduce((s, n) => s + n.m!, 0) / sung.length, lean = o.lean ?? 1, total = c.bars * c.beats;
  return sung.map((n) => ({ t: n.t, d: n.d + (o.join ?? 0.1), i: inst, m: n.m! + (o.up ?? 0), ...(o.grow ? { g: o.grow } : {}), v: v * (1 + lean * ((n.t % c.beats === 0 ? 0.05 : n.t % 3 ? -0.05 : 0) + Math.max(-0.08, Math.min(0.1, (n.m! - mid) * 0.012)))) * ((o.from ?? 1) + ((o.to ?? 1) - (o.from ?? 1)) * (n.t / total)) }));
};
/** Drums: X loud, x plain, o soft, a dot is a rest. Bars are parted by |, and the pattern goes round. `m` is the pitch, or 0 for a drum without one. */
export const beat = (inst: string, v: number, pattern: string, m = 0): Part => (c) => {
  const bars = pattern.split('|').map((b) => b.replace(/\s/g, ''));
  return Array.from({ length: c.bars }, (_, b) => [...bars[b % bars.length]].flatMap((ch, i, all) => (ch === '.' ? [] : [{ t: b * c.beats + (i * c.beats) / all.length, d: 4, i: inst, m, v: v * (ch === 'X' ? 1 : ch === 'x' ? 0.62 : 0.4) }]))).flat();
};

export interface Section { bars: number; parts: Part[] }
export const S = (bars: number, ...parts: Part[]): Section => ({ bars, parts });
/** Put the sections one after another. Nobody plays exactly on the line: each note is moved by up to `loose` counts, always the same way for the same tune. */
export function tune(name: string, bpm: number, beats: number, sections: Section[], loose = 0.05): Tune {
  const notes: Note[] = [], marks: number[] = []; let t = 0, s = 7; const near = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; };
  for (const sec of sections) {
    marks.push(t); for (const p of sec.parts) for (const n of p({ bars: sec.bars, beats })) notes.push({ ...n, t: Math.max(0, t + n.t + (t + n.t ? near() * 2 * loose : 0)), v: Math.max(0.02, Math.min(1, n.v * (1 + near() * 0.08))) });
    t += sec.bars * beats;
  }
  return { name, bpm, beats, len: t, marks, notes: notes.sort((a, b) => a.t - b.t) };
}
