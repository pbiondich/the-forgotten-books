// The way music is written down in this book: as text, in the manner of Landor's score (books/landor/src/sound/score.ts), from which the reader and the drum patterns are adapted.
//
// "D4:3 E4:1.5" is a note and its length in counts, r is a rest, | a bar line, which only helps the eye. "G3+C4:6" is two notes at once.
// A count is a third of a beat, because the 1987 theme goes in threes: twelve counts to the bar.

/** How a note is played: `line` is sung, joined to its neighbours and leaning on the beat; `pad` is held behind the rest; `free` rings by itself (chords, runs); `drum` is struck. */
export type Way = 'line' | 'pad' | 'free' | 'drum';
export interface Note { /** in counts from the start of the piece */ t: number; d: number; i: string; m: number; v: number; way: Way; /** which line it belongs to */ line: number; /** how much stronger (above 1) or weaker the note is at its end than at its start */ g?: number; /** louder or softer, in dB, for the shape of the phrase */ db: number; /** joined to the note before, or after */ slur?: boolean; tied?: boolean; layer: string }
/** One stretch of a piece. The players grow from `from` to `to` dB across it, and each phrase of `phrase` bars rises by `rise` dB to its height (at that part of the phrase; the heights take turns) and falls away to `fall`. */
export interface Shape { from?: number; to?: number; phrase?: number; heights?: number[]; rise?: number; fall?: number }
export interface Tune { name: string; /** counts a minute */ bpm: number; beats: number; len: number; marks: number[]; notes: Note[]; /** it begins again when it ends */ round: boolean }

const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const pitch = (s: string) => { const m = /^([A-G])([#b]*)(-?\d)$/.exec(s); if (!m) throw new Error('not a note: ' + s); return PC[m[1]] + [...m[2]].reduce((n, c) => n + (c === '#' ? 1 : -1), 0) + 12 * (+m[3] + 1); };

/** Read a line of notes. */
export function read(text: string): { t: number; d: number; m: number | null }[] {
  let t = 0, d = 1; return text.split(/[\s|]+/).filter(Boolean).map((w) => { const [n, len] = w.split(':'); if (len) d = +len; const out = { t, d, m: n === 'r' ? null : pitch(n) }; t += d; return out; });
}
/** The voices of a text with several notes at once, lowest first. */
export function voices(text: string): string[] {
  const words = text.split(/[\s|]+/).filter(Boolean).map((w) => w.split(':')), n = Math.max(...words.map(([w]) => w.split('+').length)); let d = '1'; const all = words.map(([w, len]) => ({ w: w.split('+'), d: (d = len ?? d) }));
  return Array.from({ length: n }, (_, k) => all.map((a) => `${a.w[k] ?? 'r'}:${a.d}`).join(' '));
}

export interface Ctx { bars: number; beats: number }
export type Part = (c: Ctx) => Omit<Note, 'line' | 'db' | 'layer'>[][];
export interface Line { up?: number; way?: Way; /** each note swells (above 1) or dies (below) to this much of its strength */ grow?: number; /** counts before the part begins */ at?: number }
/** One player's line, or several at once. `v` is the strength, 0 to 1. */
export const line = (inst: string, v: number, text: string, o: Line = {}): Part => () => voices(text).map((voice) => read(voice).filter((n) => n.m !== null).map((n) => ({ t: n.t + (o.at ?? 0), d: n.d, i: inst, m: n.m! + (o.up ?? 0), v, way: o.way ?? 'line', ...(o.grow ? { g: o.grow } : {}) })));
export const pad = (inst: string, v: number, text: string, o: Line = {}): Part => line(inst, v, text, { ...o, way: 'pad' });
/** Chords let ring, their notes struck one after another from the bottom. */
export const rolled = (inst: string, v: number, text: string, o: Line & { gap?: number } = {}): Part => () => [voices(text).flatMap((voice, k) => read(voice).filter((n) => n.m !== null).map((n) => ({ t: n.t + (o.at ?? 0) + k * (o.gap ?? 0.16), d: n.d - k * (o.gap ?? 0.16), i: inst, m: n.m! + (o.up ?? 0), v: v * 0.93, way: 'free' as Way })))];
/** A broken chord: `chords` as text, and a figure that says which note of the chord comes when, "1:3 2:1.5 3" from the lowest; it is played over every chord, for as long as the chord lasts. */
export const broken = (inst: string, v: number, chords: string, figure: string, o: Line & { ring?: number } = {}): Part => () => {
  const v2 = voices(chords).map(read); return [v2[0].flatMap((c, k) => { let t = 0, d = 1; return figure.split(/\s+/).filter(Boolean).flatMap((w) => { const [n, len] = w.split(':'); if (len) d = +len; const at = t; t += d; const m = n === 'r' ? null : v2[Math.min(+n, v2.length) - 1][k].m; return m === null || at >= c.d ? [] : [{ t: c.t + at + (o.at ?? 0), d: d * (o.ring ?? 1.6), i: inst, m: m + (o.up ?? 0), v, way: 'free' as Way }]; }); })];
};
/** Drums: X loud, x plain, o soft, a digit so many tenths, a dot is a rest. Bars are parted by |, and the pattern goes round. A bar is parted evenly into its signs. `m` is the pitch, or 0 for a drum without one. */
export const beat = (inst: string, v: number, pattern: string, m = 0): Part => (c) => {
  const bars = pattern.split('|').map((b) => b.replace(/\s/g, ''));
  return [Array.from({ length: c.bars }, (_, b) => [...bars[b % bars.length]].flatMap((ch, i, all) => (ch === '.' ? [] : [{ t: b * c.beats + (i * c.beats) / all.length, d: 4, i: inst, m, v: v * (ch === 'X' ? 1 : ch === 'x' ? 0.62 : ch === 'o' ? 0.4 : +ch / 10), way: 'drum' as Way }]))).flat()];
};
/** Parts that a place may leave out or bring in: by the time of day, say, or by danger. Everything outside such a group always plays. */
export const layer = (name: string, ...parts: Part[]): Group => ({ name, parts });
export interface Group { name: string; parts: Part[] }

export interface Section { bars: number; shape: Shape; parts: (Part | Group)[] }
export const S = (bars: number, shape: Shape, ...parts: (Part | Group)[]): Section => ({ bars, shape, parts });
/** Put the sections one after another, and give the lines the shape that players give them: phrases that grow and fall away, weight on the beats, notes joined where a player would join them. */
export function tune(name: string, bpm: number, beats: number, sections: Section[], round = false): Tune {
  const notes: Note[] = [], marks: number[] = []; let t = 0, id = 0;
  for (const { bars, shape: s, parts } of sections) {
    marks.push(t); const total = bars * beats, long = (s.phrase ?? bars) * beats, heights = s.heights ?? [0.5], rise = s.rise ?? 1.6, fall = s.fall ?? -0.8;
    const arc = (u: number) => { const x = (u % long) / long, h = heights[Math.floor(u / long) % heights.length]; return x < h ? rise * (x / h) ** 1.3 : rise + (fall - rise) * ((x - h) / (1 - h)) ** 1.2; };
    for (const g of parts) for (const p of typeof g === 'function' ? [g] : g.parts) for (const one of p({ bars, beats })) {
      const L = one.map((n): Note => {
        const d = (s.from ?? 0) + ((s.to ?? s.from ?? 0) - (s.from ?? 0)) * (n.t / total) ** 1.2 + arc(n.t), b = n.t % beats, sung = b < 0.1 ? 1.1 : Math.abs(b - beats / 2) < 0.1 ? 0.5 : n.t % 3 < 0.05 ? 0.2 : -0.7;
        return { ...n, t: t + n.t, line: id, layer: typeof g === 'function' ? '' : g.name, db: n.way === 'drum' ? d * 0.5 : n.way === 'pad' ? d * 1.15 : d + sung };
      }).sort((a, b) => a.t - b.t);
      if (L[0]?.way === 'line' || L[0]?.way === 'pad') for (let k = 1; k < L.length; k++) {
        const a = L[k - 1], c = L[k], step = Math.abs(c.m - a.m), at = c.t - t, breath = (c.i === 'flute' || c.i === 'recorder') && at % (2 * beats) === 0; // the winds take a breath every other bar
        if (breath) a.d -= Math.min(0.25, a.d / 3); else if (c.t - a.t - a.d < 0.2 && step && step <= 7 && at % long) { a.tied = true; c.slur = true; }
      }
      notes.push(...L); id++;
    }
    t += total;
  }
  return { name, bpm, beats, len: t, marks, notes: notes.sort((a, b) => a.t - b.t), round };
}
