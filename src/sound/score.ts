// The score. Written for this game; nothing here comes from the original, which had no music to speak of,
// or from any other game. One tune runs through all of it, the five notes that open the title
// (one, two, three, five, and the octave above): bold and major in Landor, sinking by a half step
// for Mantor, broken into scraps in the tombs, and made whole again at the end.
//
// Music is written as text. "D4:1.5 E4:.5" is a note and its length in beats, r is a rest, | a bar line.
// Chords are one bar each, or share a bar when written side by side.

export type Layer = '' | 'day' | 'night' | 'heat' | 'calm';
export interface Note { t: number; d: number; i: string; m: number; v: number; l: Layer }
export interface Tune { name: string; bpm: number; beats: number; len: number; back: number; marks: number[]; loop: boolean; rest: number; gain: number; room: number; notes: Note[]; tunes: { at: number; inst: string; text: string; chords: string }[] }

const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, bend = (s: string) => [...s].reduce((n, c) => n + (c === '#' ? 1 : c === 'b' ? -1 : 0), 0);
export const pitch = (s: string) => { const m = /^([A-G])([#b]*)(-?\d)$/.exec(s); if (!m) throw new Error('not a note: ' + s); return PC[m[1]] + bend(m[2]) + 12 * (+m[3] + 1); };
const KINDS: Record<string, number[]> = { '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus4: [0, 5, 7], sus2: [0, 2, 7], dim: [0, 3, 6], aug: [0, 4, 8], '5': [0, 7], m7b5: [0, 3, 6, 10], add9: [0, 2, 4, 7], madd9: [0, 2, 3, 7], '6': [0, 4, 7, 9], m6: [0, 3, 7, 9] };
export interface Chord { root: number; tones: number[]; bass: number; t: number; d: number }
export function chordsOf(text: string, beats: number, tr = 0): Chord[] {
  return text.split('|').flatMap((bar, b) => { const all = bar.trim().split(/\s+/); return all.map((c, k) => { const m = /^([A-G][#b]*)([^/]*)(?:\/([A-G][#b]*))?$/.exec(c), kind = m && KINDS[m[2]]; if (!m || !kind) throw new Error('not a chord: ' + c); const pc = (s: string) => (PC[s[0]] + bend(s.slice(1)) + tr + 24) % 12, root = pc(m[1]); return { root, tones: kind.map((i) => (root + i) % 12), bass: m[3] ? pc(m[3]) : root, t: b * beats + (k * beats) / all.length, d: beats / all.length }; }); });
}

interface Ctx { chords: Chord[]; beats: number; bars: number; tr: number; text: string }
type Part = ((c: Ctx) => Omit<Note, 'l'>[]) & { layer?: Layer; tune?: { inst: string; text: string } };
const on = (layer: Layer, ...parts: Part[]) => parts.map((p) => Object.assign((c: Ctx) => p(c), { layer, tune: p.tune }));
const at = (c: Ctx, t: number) => { let h = c.chords[0]; for (const q of c.chords) if (q.t <= t + 1e-6) h = q; return h; };
const above = (pc: number, lo: number) => lo + ((pc - lo) % 12 + 12) % 12;

/** Read a line of notes. */
export function read(text: string): { t: number; d: number; m: number | null }[] {
  let t = 0, d = 1; return text.split(/[\s|]+/).filter(Boolean).map((w) => { const [n, len] = w.split(':'); if (len) d = +len; const out = { t, d, m: n === 'r' ? null : pitch(n) }; t += d; return out; });
}
/** A tune, phrased a little: it leans on the beat and swells as it climbs. */
const mel = (inst: string, v: number, text: string, up = 0, join = 0.04): Part => Object.assign((c: Ctx) => {
  const all = read(text), sung = all.filter((n) => n.m !== null), mid = sung.reduce((s, n) => s + n.m!, 0) / sung.length;
  return sung.map((n) => ({ t: n.t, d: n.d + join, i: inst, m: n.m! + up + c.tr, v: v + (n.t % c.beats === 0 ? 0.035 : n.t % 1 ? -0.04 : 0) + Math.max(-0.05, Math.min(0.07, (n.m! - mid) * 0.009)) }));
}, { tune: { inst, text } });
/** Held chords, each voice moving as little as it can, notes in common held over. */
const pad = (inst: string, v: number, lo: number, hi: number, n = 3): Part => (c) => {
  let was: number[] | null = null; const out: Omit<Note, 'l'>[] = [], live = new Map<number, Omit<Note, 'l'>>();
  for (const ch of c.chords) {
    const pool: number[] = []; for (let m = lo; m <= hi; m++) if (ch.tones.includes(m % 12)) pool.push(m); let best: number[] = [], cost = 1e9;
    const pick = (from: number, got: number[]) => { if (got.length === n) { const gaps = got.slice(1).map((m, i) => m - got[i]), miss = ch.tones.filter((t) => !got.some((m) => m % 12 === t)).length; const k = (was ? got.reduce((s, m, i) => s + Math.abs(m - was![i]), 0) : Math.abs(got[0] - lo - 4) + Math.abs(got[n - 1] - hi + 3)) + miss * 7 + gaps.reduce((s, g) => s + (g < 3 ? 5 : g > 9 ? 4 : 0), 0); if (k < cost) { cost = k; best = got; } return; } for (let i = from; i < pool.length; i++) pick(i + 1, [...got, pool[i]]); };
    pick(0, []); if (!best.length) best = pool.slice(0, n);
    for (const [m, note] of live) if (!best.includes(m) || note.d > 7) live.delete(m); for (const m of best) { const h = live.get(m); if (h) h.d = ch.t + ch.d - h.t + 0.1; else { const note = { t: ch.t, d: ch.d + 0.1, i: inst, m, v: v * (n > 3 ? 0.92 : 1) }; out.push(note); live.set(m, note); } } was = best;
  }
  return out;
};
/** The bass line: R the bass note, 5 a fifth above the root, 8 the octave. */
const bass = (inst: string, v: number, lo: number, rhythm: string): Part => (c) => c.chords.flatMap((ch) => { const r = above(ch.bass, lo), f = above((ch.root + (ch.tones.includes((ch.root + 6) % 12) && !ch.tones.includes((ch.root + 7) % 12) ? 6 : 7)) % 12, r); let t = 0; return rhythm.split(' ').flatMap((w) => { const [n, d] = w.split(':'), at = t; t += +d; return n === 'r' || at >= ch.d - 1e-6 ? [] : [{ t: ch.t + at, d: Math.min(+d, ch.d - at) + 0.02, i: inst, m: n === '5' ? f : n === '8' ? r + 12 : r, v: at ? v - 0.06 : v }]; }); });
/** Broken chords: 0 is the root at or above `lo`, 1 the next note of the chord up, and so on. A dot is a rest. */
const arp = (inst: string, v: number, lo: number, step: number, pattern: string, len = 1): Part => (c) => {
  const pat = pattern.split(/[\s|]+/), out: Omit<Note, 'l'>[] = [], total = c.bars * c.beats; let k = 0;
  for (let t = 0; t < total - 1e-6; t += step, k++) { const w = pat[k % pat.length]; if (w === '.') continue; const ch = at(c, t), root = above(ch.root, lo), up = ch.tones.map((p) => (p - ch.root + 12) % 12).sort((a, b) => a - b); for (const q of w.split('&')) { const i = parseInt(q), o = Math.floor(i / up.length); out.push({ t, d: step * len, i: inst, m: root + o * 12 + up[i - o * up.length], v: v + (t % c.beats === 0 ? 0.06 : t % 1 ? -0.04 : 0) + (q.endsWith('!') ? 0.12 : 0) }); } }
  return out;
};
/** Drums: X loud, x plain, o soft. Bars are parted by |, and the pattern goes round. */
const beat = (inst: string, v: number, pattern: string, m = 0): Part => (c) => { const bars = pattern.split('|').map((b) => b.replace(/\s/g, '')); return Array.from({ length: c.bars }, (_, b) => [...bars[b % bars.length]].flatMap((ch, i, all) => (ch === '.' ? [] : [{ t: b * c.beats + (i * c.beats) / all.length, d: 0.5, i: inst, m, v: v * (ch === 'X' ? 1 : ch === 'x' ? 0.78 : 0.55) }]))).flat(); };
/** One stroke at a bar (from 0) and beat. */
const hit = (inst: string, v: number, bar: number, at = 0, m = 0, d = 4): Part => (c) => [{ t: bar * c.beats + at, d, i: inst, m: m ? m + (m > 20 ? c.tr : 0) : 0, v }];
/** A drum roll that grows. */
const roll = (inst: string, v: number, bar: number, from0: number, beats: number, m = 0, from = 0.3): Part => (c) => Array.from({ length: Math.round(beats * 6) }, (_, i) => ({ t: bar * c.beats + from0 + i / 6, d: 0.4, i: inst, m: m > 20 ? m + c.tr : m, v: v * (from + (1 - from) * (i / (beats * 6)) ** 1.4) }));
/** The kettledrums follow the bass. */
const kettle = (v: number, pattern: string): Part => (c) => { const bars = pattern.split('|').map((b) => b.trim()); return Array.from({ length: c.bars }, (_, b) => [...bars[b % bars.length]].flatMap((ch, i, all) => { if (ch === '.') return []; const t = b * c.beats + (i * c.beats) / all.length, h = at(c, t); return [{ t, d: 1.5, i: 'timpani', m: above(h.bass, 38), v: v * (ch === 'X' ? 1 : ch === 'x' ? 0.78 : 0.55) }]; })).flat(); };

interface Section { ch: string; parts: (Part | Part[])[]; tr?: number }
const S = (ch: string, ...parts: (Part | Part[])[]): Section => ({ ch, parts });
const lift = (tr: number, s: Section): Section => ({ ...s, tr: (s.tr ?? 0) + tr });
function tune(name: string, bpm: number, beats: number, o: { gain?: number; room?: number; loop?: boolean; rest?: number; back?: number }, sections: Section[]): Tune {
  const notes: Note[] = [], marks: number[] = [], tunes: Tune['tunes'] = []; let t = 0, s = 7; const near = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; };
  for (const sec of sections) {
    const bars = sec.ch.split('|').length, c: Ctx = { chords: chordsOf(sec.ch, beats, sec.tr ?? 0), beats, bars, tr: sec.tr ?? 0, text: sec.ch }; marks.push(t);
    for (const p of sec.parts.flat()) { if (p.tune) tunes.push({ at: t, inst: `${name} ${p.tune.inst}`, text: p.tune.text, chords: sec.ch }); for (const n of p(c)) notes.push({ ...n, t: Math.max(0, t + n.t + (n.t ? near() * 0.016 * (bpm / 60) : 0)), v: Math.max(0.12, Math.min(1, n.v + near() * 0.05)), l: p.layer ?? '' }); } // nobody plays exactly on the line
    t += bars * beats;
  }
  notes.sort((a, b) => a.t - b.t); return { name, bpm, beats, len: t, back: marks[o.back ?? 0], marks, loop: o.loop ?? true, rest: o.rest ?? 0, gain: o.gain ?? 1, room: o.room ?? 1, notes, tunes };
}

// ================================================================================================ the tunes
const HERO = 'D4:1.5 E4:.5 F4:1 A4 | D5:2.5 C5:.5 Bb4:1 | C5:1.5 Bb4:.5 A4:1 F4 | G4:3 E4:.5 F4 | G4:1.5 A4:.5 Bb4:1 D5 | F5:2 E5:1 D5 | E5:1.5 D5:.5 C#5:1 A4 | D5:4', HERO_CH = 'Dm | Bb | F/A | C | Gm | Dm/F | Em7b5 A | Dm';
const HOPE = 'A4:1.5 Bb4:.5 C5:1 F5 | E5:1 D5:.5 C5 C5:2 | D5:1.5 E5:.5 F5:1 A5 | G5:1 F5:.5 E5 E5:2 | D5:1.5 E5:.5 F5:1 D5 | C5:2 A4:1 C5 | Bb4:1 D5 G5 F5 | E5:2 C#5:1 E5', HOPE_CH = 'F | C/E | Dm | Am | Bb | F/A | Gm | A';
const DAWN = 'D4:1.5 E4:.5 F#4:1 A4 | D5:2.5 C#5:.5 B4:1 | A4:1.5 B4:.5 A4:1 F#4 | E4:3 F#4:.5 G4 | F#4:1.5 A4:.5 B4:1 D5 | F#5:2 E5:1 C#5 | E5:1.5 D5:.5 C#5:1 A4 | D5:4', DAWN_CH = 'D | G | D/A | A | Bm | F#m | Em A | D';

const TITLE = () => tune('title', 92, 4, { gain: 1.12, room: 1.1, rest: 3 }, [
  S('Dm | Dm | Bb | Bb | Gm | Gm | Asus4 | A', pad('hush', 0.5, 57, 77, 3), bass('deep', 0.6, 36, 'R:4'), arp('harp', 0.5, 50, 0.5, '0 1 2 3 4 5 4 3'), mel('horn', 0.5, 'r:4 | D4:1.5 E4:.5 F4:1 A4 | D5:4 | r:4 | G4:1.5 A4:.5 Bb4:1 D5 | F5:3 E5:1 | D5:2 E5 | C#5:4'), hit('bell', 0.5, 0, 0, 62), hit('bell', 0.4, 4, 0, 55), hit('boom', 0.5, 0), hit('swell', 0.8, 7, 0.5), roll('timpani', 0.6, 7, 1, 3, 45)),
  S(HERO_CH, mel('horn', 0.72, HERO), pad('strings', 0.46, 50, 69, 3), bass('basses', 0.62, 38, 'R:2 5:1 R:1'), arp('spicc', 0.5, 62, 0.5, '0 2 1 2 0 2 1 2'), kettle(0.55, 'X.....x.|X.......'), hit('crash', 0.6, 0), beat('taiko', 0.42, 'X.......|X.....o.')),
  S(HERO_CH, mel('trumpet', 0.66, HERO), mel('horn', 0.7, HERO), pad('choir', 0.52, 57, 77, 4), pad('trombone', 0.44, 45, 60, 2), bass('basses', 0.68, 38, 'R:1 R:1 5:1 R:1'), arp('spicc', 0.56, 62, 0.25, '0 0 2 0 1 0 2 0 3 0 2 0 1 0 2 0'), kettle(0.66, 'X...x.x.|X.....xx'), hit('crash', 0.75, 0), hit('crash', 0.5, 4), beat('taiko', 0.55, 'X...x...|X...x.x.'), roll('snare', 0.4, 7, 2, 2)),
  S(HOPE_CH, mel('violins', 0.66, HOPE), mel('cello', 0.4, 'F3:2 A3 | G3:2 E3 | D3:2 F3 | E3:2 C3 | Bb3:2 F3 | A3:2 F3 | G3:2 Bb3 | A3:4', 12), pad('strings', 0.4, 50, 67, 3), pad('hush', 0.4, 57, 72, 3), bass('basses', 0.5, 36, 'R:4'), arp('harp', 0.5, 53, 0.5, '0 1 2 3 4 3 2 1'), hit('swell', 0.6, 7, 0.5), roll('timpani', 0.4, 7, 2, 2, 45)),
  S('Bb | C | Dm | Dm/C | Bb | C | Asus4 | A', mel('horn', 0.66, 'D4:1.5 E4:.5 F4:1 Bb4 | G4:3 r:1 | F4:1.5 G4:.5 A4:1 D5 | A4:3 r:1 | D5:1.5 E5:.5 F5:2 | E5:2 G5 | E5:2 D5 | C#5:4'), mel('trumpet', 0.52, 'r:8 | r:4 | r:2 D5:.5 E5 F5:1 | F5:3 r:1 | G5:3 r:1 | A5:4 | A5:4'), pad('choir', 0.5, 57, 77, 4), bass('basses', 0.66, 34, 'R:.5 R:.5 R:.5 R:.5 R:.5 R:.5 R:.5 R:.5'), arp('spicc', 0.55, 62, 0.25, '0 0 1 0 2 0 1 0'), kettle(0.55, 'X.......'), roll('timpani', 0.85, 6, 0, 8, 45), roll('snare', 0.5, 6, 0, 8, 0, 0.2), hit('swell', 0.9, 7, 0.5)),
  S(HERO_CH.replace(/Dm$/, 'D'), mel('trumpet', 0.78, HERO), mel('horn', 0.8, HERO), mel('violins', 0.66, HERO, 12), mel('trombone', 0.55, 'D3:2 F3 | Bb3:2 F3 | C3:2 F3 | E3:2 G3 | Bb3:2 G3 | A3:2 F3 | E3:2 A3 | D3:4'), pad('choir', 0.66, 60, 79, 4), bass('basses', 0.75, 38, 'R:1 R:1 5:1 R:1'), arp('spicc', 0.6, 62, 0.25, '0 0 2 0 1 0 2 0 3 0 2 0 1 0 2 0'), kettle(0.75, 'X...x.x.|X..x..xx'), hit('crash', 0.85, 0), hit('crash', 0.6, 4), hit('crash', 0.75, 7), hit('gong', 0.5, 7), beat('taiko', 0.68, 'X..x..x.|X..x..xx')),
]);

const LAND = 'G4:1.5 A4:.5 B4:1 D5 | G5:2.5 F5:.5 E5:1 | D5:1.5 C5:.5 B4:1 G4 | A4:3 G4:.5 A4 | B4:1.5 C5:.5 D5:1 E5 | G5:2 E5:1 C5 | E5:1.5 D5:.5 C5:1 A4 | G4:4', LAND_CH = 'G | C | G/B | Dsus4 D | Em | C | Am D | G';
const ROAM = 'B4:2 A4:.5 G4 E4:1 | G4:3 E4:.5 G4 | D4:1.5 E4:.5 G4:1 B4 | A4:3 r:1 | B4:1 C5:.5 B4 A4:1 G4 | E4:1.5 F#4:.5 G4:2 | A4:1 G4:.5 E4 C4:1 E4 | D4:3 r:1', ROAM_CH = 'Em | C | G | D | Em | C | Am | Dsus4 D';
const SHADE = 'Eb4:1.5 F4:.5 G4:1 C5 | C5:2.5 Bb4:.5 Ab4:1 | Bb4:1.5 Ab4:.5 G4:1 Eb4 | F4:4 | Ab4:1.5 Bb4:.5 C5:1 F5 | Eb5:2 D5:1 C5 | D5:1.5 C5:.5 A4:1 F#4 | A4:3 r:1', SHADE_CH = 'Cm | Ab | Eb | Bb | Fm | Cm | D7 | D';
const LANDOR = () => { const walk = on('day', beat('frame', 0.42, 'X..o..x.|X..o..xo'), beat('shaker', 0.34, 'o.x.o.x.')), stars = on('night', arp('celesta', 0.34, 67, 1, '2 4 3 5 4 . 3 .'), pad('hush', 0.4, 57, 74, 3)); return tune('landor', 100, 4, { gain: 1.24, room: 0.9, rest: 14 }, [
  S('G | F | C/G | G', pad('strings', 0.4, 55, 72, 3), arp('harp', 0.46, 55, 0.5, '0 1 2 3 4 3 2 1'), bass('basses', 0.42, 36, 'R:4'), stars),
  S(LAND_CH, on('day', mel('horn', 0.62, LAND), mel('oboe', 0.4, LAND)), on('night', mel('flute', 0.5, LAND, 0)), pad('strings', 0.4, 52, 69, 3), bass('pizz', 0.6, 38, 'R:1 5:1 R:1 5:1'), arp('harp', 0.4, 55, 0.5, '0 1 2 3 2 1 2 1'), walk, stars),
  S(LAND_CH, on('day', mel('violins', 0.6, LAND), mel('horn', 0.42, 'B3:2 D4 | E4:3 C4:1 | D4:2 B3 | G3:2 F#3 | G3:2 B3 | C4:3 E4:1 | C4:2 F#3 | G3:4')), on('night', mel('oboe', 0.44, LAND)), pad('strings', 0.42, 50, 67, 3), bass('basses', 0.5, 36, 'R:2 5:2'), arp('pizz', 0.4, 55, 0.5, '0 2 1 2 0 2 1 2'), walk, on('day', kettle(0.34, 'X.......')), stars),
  S(ROAM_CH, mel('flute', 0.56, ROAM, 12), mel('cello', 0.42, 'G3:3 F#3:1 | E3:3 G3:1 | B3:3 A3:1 | F#3:3 A3:1 | G3:2 B3 | C4:3 B3:1 | A3:2 C4 | A3:2 F#3'), pad('strings', 0.36, 55, 71, 3), bass('deep', 0.42, 36, 'R:4'), arp('harp', 0.48, 52, 0.5, '0 1 2 3 4 5 4 2'), stars),
  S(SHADE_CH, on('day', mel('horn', 0.6, SHADE)), on('night', mel('cello', 0.55, SHADE)), pad('strings', 0.46, 48, 67, 4), bass('basses', 0.55, 36, 'R:2 R:1 5:1'), arp('spicc', 0.38, 60, 0.5, '0 2 1 2 0 2 1 2'), on('day', beat('taiko', 0.36, 'X.......|X.....x.'), hit('swell', 0.6, 7, 0.4)), on('night', pad('hush', 0.42, 60, 75, 3))),
  S(LAND_CH, on('day', mel('trumpet', 0.52, LAND), mel('horn', 0.66, LAND), mel('violins', 0.56, 'D5:4 | E5:2 G5 | G5:2 D5 | D5:2 F#5 | G5:2 B5 | C6:3 G5:1 | A5:2 F#5 | G5:4'), beat('taiko', 0.42, 'X..o..x.|X..o..xx'), hit('crash', 0.5, 0), kettle(0.5, 'X...x...')), on('night', mel('flute', 0.52, LAND, 12), mel('horn', 0.36, LAND)), pad('strings', 0.46, 50, 69, 4), bass('basses', 0.6, 36, 'R:1 R:1 5:1 R:1'), arp('spicc', 0.44, 67, 0.5, '0 2 1 2 0 2 1 2'), walk, stars),
  S('F | C | Eb | F | G | G', pad('strings', 0.44, 55, 74, 4), on('day', mel('horn', 0.52, 'A4:1.5 G4:.5 F4:2 | E4:1.5 F4:.5 G4:2 | Bb4:1.5 Ab4:.5 G4:2 | A4:2 C5 | B4:4 | r:4')), on('night', mel('flute', 0.44, 'A4:1.5 G4:.5 F4:2 | E4:1.5 F4:.5 G4:2 | Bb4:1.5 Ab4:.5 G4:2 | A4:2 C5 | B4:4 | r:4', 12)), bass('basses', 0.46, 36, 'R:4'), arp('harp', 0.44, 53, 0.5, '0 1 2 3 4 3 2 1'), stars),
]); };

const SPELL = 'B4:1.5 C5:.5 B4:1 | A4:2 C5:1 | B4:1 G4 E4 | F4:3 | G4:1.5 A4:.5 B4:1 | E5:2 D5:1 | C5:1 B4:.5 A4 E4:1 | F#4:2 D#4:1', SPELL_CH = 'Em | F | Em | F | Em | C | Am | B';
const SPELL2 = 'E5:1.5 F5:.5 E5:1 | B4:2 G4:1 | C5:1.5 D5:.5 F5:1 | E5:3 | F5:1.5 E5:.5 D5:1 | C5:1 E5 A5 | F5:1 E5 C5 | D#5:3', SPELL2_CH = 'Am | Em | F | C | Dm | Am | F | B';
const VOCAL = 'G5:3 | G5:1.5 F5:.5 Eb5:1 | C5:3 | B4:2 D5:1 | E5:3 | Eb5:1.5 D5:.5 C5:1 | A4:2 C5:1 | B4:3', VOCAL_CH = 'Em | Cm | Ab | G | Em | Cm | F | B';
const REALM = () => tune('realm', 84, 3, { gain: 1.16, room: 1.15, rest: 12 }, [
  S('Em | F/E | Em | F/E', arp('celesta', 0.44, 64, 0.5, '0 2 1 3 2 4'), bass('deep', 0.6, 40, 'R:3'), pad('hush', 0.44, 55, 72, 3), hit('bell', 0.36, 0, 0, 64)),
  S(SPELL_CH, mel('oboe', 0.56, SPELL), arp('celesta', 0.36, 64, 0.5, '0 2 1 3 2 4'), pad('strings', 0.36, 52, 67, 3), bass('basses', 0.46, 40, 'R:3'), bass('pizz', 0.5, 40, 'R:1 r:1 5:1'), on('day', beat('frame', 0.3, 'x....o'))),
  S(SPELL2_CH, mel('violins', 0.54, SPELL2), mel('flute', 0.44, SPELL2), arp('harp', 0.42, 52, 0.5, '0 1 2 3 4 3'), pad('hush', 0.44, 57, 74, 3), pad('strings', 0.36, 50, 66, 3), bass('basses', 0.5, 36, 'R:3'), on('day', beat('frame', 0.34, 'X..o.o'), beat('tamb', 0.26, 'x..o..'))),
  S(VOCAL_CH, mel('choir', 0.58, VOCAL), arp('celesta', 0.4, 60, 0.25, '0 1 2 3 4 5 4 5 4 3 2 1'), pad('glass', 0.42, 60, 76, 3), bass('deep', 0.62, 36, 'R:3'), pad('strings', 0.34, 48, 65, 3), hit('bell', 0.34, 0, 0, 64), hit('bell', 0.3, 4, 0, 64), hit('swell', 0.5, 7, 0)),
  S(SPELL_CH, on('day', mel('horn', 0.58, SPELL), mel('trombone', 0.34, 'E3:3 | F3:3 | E3:3 | F3:3 | E3:3 | G3:3 | A3:3 | B2:3'), kettle(0.42, 'X....x')), on('night', mel('flute', 0.5, SPELL)), mel('violins', 0.46, 'E5:3 | F5:3 | G5:3 | A5:3 | B5:3 | G5:3 | A5:3 | F#5:3'), arp('spicc', 0.42, 64, 0.5, '0 2 1 2 3 2'), pad('strings', 0.42, 50, 67, 4), bass('basses', 0.55, 40, 'R:2 5:1'), on('day', beat('frame', 0.38, 'X..o.o'))),
  S('Em | F/E | Em | Em', arp('celesta', 0.36, 64, 0.5, '4 2 3 1 2 0'), bass('deep', 0.55, 40, 'R:3'), pad('hush', 0.42, 55, 72, 3)),
]);

const FAIR = 'D5:2 E5:1 F#5:2 A5:1 | B5:2 A5:1 G5:3 | F#5:2 E5:1 D5:2 F#5:1 | E5:3 C#5 | D5:2 E5:1 F#5:2 A5:1 | B5:1 C#6 D6 B5:3 | A5:2 F#5:1 E5:2 C#5:1 | D5:6', FAIR_CH = 'D | G | D/F# | A | D | G | D A | D';
const FAIR2 = 'F#5:3 D5:2 B4:1 | B4:2 D5:1 G5:3 | F#5:1 G5 F#5 D5:3 | E5:3 A4 | B4:2 C#5:1 D5:2 F#5:1 | G5:3 B5 | G5:2 E5:1 C#5:2 E5:1 | D5:6', FAIR2_CH = 'Bm | G | D | A | Bm | G | Em A | D';
const FAIR3 = 'G5:2 F#5:1 G5 A5 B5 | A5:3 F#5 | G5:2 F#5:1 E5 F#5 G5 | F#5:3 D5 | B4:1 D5 G5 B5:2 G5:1 | A5:2 F#5:1 D5:3 | E5:1 F#5 E5 C#5 D5 E5 | A4:3 r', FAIR3_CH = 'G | D | Em | Bm | G | D | A | A7';
const TOWNS = () => { const strum = arp('lute', 0.5, 50, 1, '0 2&3 . 1 2&3 .'), jig = [beat('frame', 0.42, 'X..x.o'), beat('tamb', 0.34, 'x..x.x')]; return tune('town', 224, 6, { gain: 1.89, room: 0.55, rest: 5 }, [
  S('D | D | D | D', strum, jig, bass('cello', 0.4, 38, 'R:6')),
  S(FAIR_CH, mel('recorder', 0.62, FAIR, 0, 0), strum, jig, bass('pizz', 0.55, 38, 'R:3 5:3')),
  S(FAIR_CH, mel('fiddle', 0.6, FAIR, 0, 0), mel('recorder', 0.44, FAIR, 0, 0), strum, arp('harp', 0.36, 62, 1, '0 1 2 3 2 1'), jig, bass('pizz', 0.55, 38, 'R:3 5:3')),
  S(FAIR2_CH, mel('fiddle', 0.6, FAIR2, 0, 0), strum, pad('strings', 0.32, 50, 66, 3), jig, bass('pizz', 0.55, 38, 'R:3 5:3')),
  S(FAIR2_CH, mel('recorder', 0.6, FAIR2, 0, 0), mel('fiddle', 0.42, 'D5:3 F#5 | D5:3 B4 | A4:3 A4 | C#5:3 E5 | F#4:3 B4 | B4:3 D5 | B4:3 A4 | F#4:6', 0, 0), strum, jig, bass('pizz', 0.55, 38, 'R:3 5:3')),
  S(FAIR3_CH, mel('lute', 0.72, FAIR3, -12, 0), arp('harp', 0.4, 62, 1, '0 2 1 3 2 1'), pad('strings', 0.3, 52, 67, 3), beat('tap', 0.4, 'x..o.o'), bass('cello', 0.42, 36, 'R:6')),
  S(FAIR3_CH, mel('fiddle', 0.58, FAIR3, 0, 0), mel('recorder', 0.44, 'B5:3 D6 | F#5:3 A5 | B5:3 G5 | D5:3 F#5 | D6:3 B5 | F#5:3 A5 | C#6:3 A5 | E5:3 r', 0, 0), strum, jig, bass('pizz', 0.58, 36, 'R:3 5:3')),
  S(FAIR_CH, mel('fiddle', 0.64, FAIR, 0, 0), mel('recorder', 0.58, FAIR, 0, 0), mel('lute', 0.5, FAIR, -12, 0), strum, pad('strings', 0.34, 50, 66, 3), jig, beat('tap', 0.4, 'x.xx.x'), bass('pizz', 0.6, 38, 'R:3 5:3')),
]); };
const TAVERN = () => tune('tavern', 252, 6, { gain: 1.78, room: 0.4, rest: 3 }, [
  S('G | F | G | D | G | F | G D | G', mel('fiddle', 0.62, 'G4:1 A4 B4 D5:2 B4:1 | C5:1 A4 F4 F4:3 | G4:1 B4 D5 G5:2 D5:1 | F#5:2 E5:1 D5:3 | G5:1 F5 E5 D5:2 B4:1 | C5:1 A4 F4 C5:3 | B4:1 D5 B4 A4 F#4 A4 | G4:6', 0, 0), arp('lute', 0.56, 43, 1, '0 2&3 2&3 1 2&3 2&3'), beat('frame', 0.5, 'X.ox.o'), beat('tamb', 0.4, 'x.xx.x'), bass('pizz', 0.55, 36, 'R:3 5:3')),
  S('C | G | F | D | C | G | F D | G', mel('recorder', 0.6, 'E5:2 G5:1 E5:2 C5:1 | D5:2 B4:1 G4:3 | A4:1 C5 F5 A5:2 F5:1 | F#5:1 G5 A5 D5:3 | E5:2 G5:1 C6:2 G5:1 | B5:2 G5:1 D5:3 | F5:1 E5 C5 D5 C5 A4 | G4:6', 0, 0), mel('fiddle', 0.4, 'C4:3 E4 | G4:3 D4 | F4:3 C4 | F#4:3 A4 | G4:3 E4 | D4:3 B4 | A4:3 F#4 | G4:6', 0, 0), arp('lute', 0.56, 43, 1, '0 2&3 2&3 1 2&3 2&3'), beat('frame', 0.5, 'X.ox.o'), beat('tap', 0.5, 'x..x..'), bass('pizz', 0.55, 36, 'R:3 5:3')),
  S('Em | D | Em | D | C | G | Am D | G', mel('lute', 0.76, 'E4:1 G4 B4 E5:2 B4:1 | A4:2 F#4:1 D4:3 | E4:1 G4 B4 G5:2 E5:1 | F#5:3 D5 | E5:1 C5 G4 E5:2 C5:1 | D5:1 B4 G4 D5:3 | C5:1 E5 C5 A4 F#4 A4 | G4:6', 0, 0), pad('cello', 0.34, 43, 55, 2), beat('tap', 0.42, 'x..o.o'), beat('frame', 0.34, 'x.....'), bass('pizz', 0.5, 36, 'R:3 5:3')),
]);

// The Realm's towns: seven quick beats to the bar (two, two and three), and a sixth note that will not settle.
const SOUK = 'A4:2 B4:1 C5:1 E5:3 | A5:2 G5 E5:3 | F#5:2 E5 D5:3 | E5:4 C5:3 | A5:2 G5 F5:3 | D5:2 E5 G5:3 | G#4:2 B4 D5:3 | A4:7', SOUK_CH = 'Am | Am | D | Am | F | G | E7 | Am';
const SOUK2 = 'G5:2 E5 C5:3 | B4:2 D5 G5:3 | A5:1 B5 A5 G5 E5:3 | B4:4 E5:3 | C5:2 A4 F5:3 | E5:2 G5 C5:3 | D5:1 E5 F5 A5 F5:3 | E5:4 G#4:3', SOUK2_CH = 'C | G | Am | Em | F | C | Dm | E';
const SOUK3 = 'A4:1 C5 E5 C5 B4 A4:2 | B4:1 D5 G5 D5 B4 G4:2 | A4:1 C5 F5 C5 A4 F4:2 | G4:1 B4 E5 B4 G4 E4:2 | A4:1 C5 E5 A5 G5 E5:2 | F#5:1 D5 A4 D5 E5 F#5:2 | A5:1 F5 C5 F5 E5 C5:2 | B4:4 G#4:3', SOUK3_CH = 'Am | G | F | Em | Am | D | F | E';
const BAZAAR = () => { const pluck = arp('lute', 0.5, 45, 1, '0 3 2 4 1 3 2'), hands = [beat('frame', 0.44, 'X.o.x.o|X.o.xoo'), ...on('day', beat('tamb', 0.5, 'x.x.x..'), beat('tap', 0.55, '..o..oo'))], walk = bass('pizz', 0.55, 40, 'R:2 5:2 R:3'); return tune('bazaar', 268, 7, { gain: 1.8, room: 0.75, rest: 7 }, [
  S('Am | Am | Am | Am', pluck, hands, bass('cello', 0.4, 40, 'R:7')),
  S(SOUK_CH, mel('oboe', 0.6, SOUK, 0, 0), pluck, hands, walk),
  S(SOUK_CH, mel('fiddle', 0.56, SOUK, 0, 0), mel('flute', 0.46, SOUK, 12, 0), pluck, pad('strings', 0.3, 50, 66, 3), hands, walk),
  S(SOUK2_CH, mel('flute', 0.58, SOUK2, 0, 0), arp('celesta', 0.36, 64, 1, '0 2 1 3 2 4 3'), pad('hush', 0.34, 55, 72, 3), bass('cello', 0.42, 40, 'R:7'), beat('frame', 0.36, 'X...x..')),
  S(SOUK3_CH, mel('lute', 0.74, SOUK3, 0, 0), arp('harp', 0.36, 57, 1, '0 . 2 . 3 . 1'), hands, walk),
  S(SOUK2_CH, mel('fiddle', 0.56, SOUK2, 0, 0), mel('cello', 0.4, 'E4:4 G4:3 | D4:4 B3:3 | C4:4 A3:3 | G3:4 B3:3 | A3:4 C4:3 | G3:4 E4:3 | F4:4 D4:3 | E4:4 B3:3', 0, 0), pluck, hands, walk),
  S(SOUK_CH, mel('oboe', 0.56, SOUK, 0, 0), mel('fiddle', 0.56, SOUK, 0, 0), mel('flute', 0.48, SOUK, 12, 0), pluck, pad('strings', 0.36, 50, 67, 4), arp('celesta', 0.3, 69, 1, '0 . 2 . 1 . 3'), hands, walk),
]); };

const RUIN = () => tune('ruin', 66, 3, { gain: 1.33, room: 1.2, rest: 9 }, [
  S('Dm | Dm | Bb | A', arp('lute', 0.46, 50, 0.5, '0 1 2 3 2 1'), bass('deep', 0.56, 38, 'R:3'), hit('bell', 0.26, 0, 0, 62)),
  S('Dm | Gm | Dm/F | A | Dm | Gm | Dm A | Dm', mel('flute', 0.52, 'D5:1 E5:.5 F5:1 A5:.5 | Bb5:1 A5:.5 G5:1.5 | F5:1 E5:.5 D5:1 F5:.5 | E5:1.5 C#5 | D5:1 E5:.5 F5:1 A5:.5 | Bb5:.5 C6 D6 Bb5:1.5 | A5:1 F5:.5 E5:1 C#5:.5 | D5:3'), arp('lute', 0.44, 50, 0.5, '0 1 2 3 2 1'), pad('strings', 0.32, 50, 65, 3), bass('deep', 0.5, 38, 'R:3')),
  S('Bb | F | Gm | Dm | Bb | F | Em7b5 | A', mel('cello', 0.6, 'D4:1.5 C4:.5 Bb3:1 | A3:2 C4:1 | Bb3:1.5 A3:.5 G3:1 | F3:2 A3:1 | D4:1.5 E4:.5 F4:1 | C4:2 A3:1 | G3:1 Bb3 E4 | C#4:3'), pad('hush', 0.42, 58, 74, 3), arp('harp', 0.36, 53, 0.5, '0 1 2 3 2 1'), bass('basses', 0.42, 34, 'R:3')),
]);

const REGAL = 'Bb4:1.5 C5:.5 D5:1 F5 | G5:2 F5:1 Eb5 | D5:1.5 Eb5:.5 F5:1 Bb4 | C5:4 | D5:1.5 Eb5:.5 D5:1 Bb4 | G4:1 Bb4 Eb5:2 | C5:1 Eb5 C5 A4 | Bb4:4', REGAL_CH = 'Bb | Eb | Bb/D | F | Gm | Eb | Cm F | Bb';
const COURT = 'G4:1 Bb4 D5:1.5 C5:.5 | A4:3 F#4:1 | Bb4:1 D5 G5:1.5 F5:.5 | E5:3 C5:1 | Eb5:1.5 F5:.5 G5:1 Bb5 | F5:2 D5 | Eb5:1 D5 C5 G4 | A4:2 C5', COURT_CH = 'Gm | D/F# | Gm | C/E | Eb | Bb/D | Cm | F';
const CASTLE = () => tune('castle', 80, 4, { gain: 1.3, room: 1.1, rest: 6 }, [
  S('Bb | Eb/Bb | Bb | F', arp('harpsichord', 0.5, 58, 0.5, '0 1 2 3 4 3 2 1'), bass('cello', 0.5, 41, 'R:2 5:2'), pad('strings', 0.32, 53, 70, 3), kettle(0.4, 'X...x.x.')),
  S(REGAL_CH, mel('horn', 0.6, REGAL), mel('oboe', 0.4, REGAL), arp('harpsichord', 0.44, 58, 0.5, '0 1 2 1 3 2 1 2'), bass('basses', 0.5, 34, 'R:1 5:1 8:1 5:1'), pad('strings', 0.38, 50, 67, 3), kettle(0.36, 'X.......')),
  S(COURT_CH, mel('violins', 0.56, COURT), mel('cello', 0.46, 'D4:2 Bb3 | F#3:2 A3 | G3:2 D4 | G3:2 E3 | G3:2 Eb4 | D4:2 Bb3 | G3:2 Eb3 | F3:2 A3'), arp('harpsichord', 0.4, 55, 0.5, '0 2 1 2 3 2 1 2'), pad('strings', 0.34, 50, 67, 3), bass('basses', 0.48, 36, 'R:4')),
  S(REGAL_CH, mel('trumpet', 0.6, REGAL), mel('horn', 0.58, REGAL), mel('violins', 0.48, 'F5:4 | G5:2 Bb5 | F5:2 D5 | A5:4 | Bb5:2 G5 | Bb5:2 G5 | Eb5:2 F5 | D5:4'), pad('trombone', 0.4, 46, 60, 2), pad('strings', 0.44, 50, 69, 4), bass('basses', 0.58, 34, 'R:1 5:1 8:1 5:1'), arp('harpsichord', 0.4, 58, 0.5, '0 1 2 1 3 2 1 2'), kettle(0.56, 'X...x.x.|X.....xx'), beat('snare', 0.24, 'x..oo.x.|x..ooooo'), hit('crash', 0.5, 0)),
  S('Gm | Eb | Cm | D', mel('oboe', 0.5, 'Bb4:1.5 A4:.5 G4:2 | G4:1.5 F4:.5 Eb4:2 | C5:1.5 Bb4:.5 G4:2 | F#4:4'), pad('strings', 0.36, 50, 67, 3), pad('hush', 0.34, 58, 74, 3), bass('basses', 0.46, 36, 'R:4'), arp('harp', 0.36, 55, 0.5, '0 1 2 3 4 3 2 1')),
]);

const PRAYER = 'G4:1.5 A4:.5 Bb4:2 | Bb4:1 G4 Eb5:2 | D5:2 F5 | C5:3 A4:1 | Bb4:1 C5 D5:2 | Eb5:2 C5:1 Eb5 | D5:2 A4:1 F#4 | G4:4', PRAYER_CH = 'Gm | Eb | Bb | F | Gm | Cm | D | G';
const PRAYER2 = 'B4:2 D5 | E5:3 D5:1 | C5:2 A4 | A4:2 D5 | D5:2 F5 | G5:2 Eb5 | C5:2 A4 | G4:4', PRAYER2_CH = 'G | C | Am | D | Bb | Eb | Cm D | Gm';
const CATHEDRAL = () => tune('cathedral', 58, 4, { gain: 0.78, room: 1.6, rest: 7 }, [
  S(PRAYER_CH, mel('pipe', 0.62, PRAYER, 0, 0), pad('pipe', 0.46, 50, 66, 3), bass('organ', 0.36, 36, 'R:4'), hit('bell', 0.3, 0, 0, 55)),
  S(PRAYER_CH, mel('choir', 0.6, PRAYER), pad('hush', 0.5, 53, 70, 4), pad('pipe', 0.36, 50, 66, 3), bass('organ', 0.4, 36, 'R:4'), mel('flute', 0.36, 'r:2 D5 | Eb5:1 F5 G5:2 | F5:2 Bb5 | A5:3 F5:1 | D5:2 G5 | G5:2 Eb5:1 G5 | F#5:2 D5 | D5:4')),
  S(PRAYER2_CH, mel('organ', 0.56, PRAYER2, 0, 0), pad('organ', 0.44, 50, 67, 3), pad('choir', 0.5, 57, 76, 4), bass('organ', 0.55, 31, 'R:4'), hit('bell', 0.36, 0, 0, 55), hit('bell', 0.3, 4, 0, 58)),
  S('Eb | Bb/D | Cm | Gm | Eb | F | Dsus4 | D', arp('harp', 0.42, 51, 0.5, '0 1 2 3 4 3 2 1'), pad('hush', 0.5, 55, 74, 4), mel('cello', 0.5, 'G3:3 Bb3:1 | D4:3 Bb3:1 | C4:2 Eb4 | D4:3 Bb3:1 | G3:2 Bb3 | A3:2 C4 | A3:2 G3 | F#3:4'), bass('deep', 0.5, 36, 'R:4')),
]);

const TOMB = () => tune('tomb', 54, 4, { gain: 1.25, room: 1.6, rest: 6 }, [
  S('Dm | Dm | Eb/D | Dm', bass('deep', 0.8, 26, 'R:4'), hit('gong', 0.4, 0), hit('bell', 0.24, 1, 2, 50), pad('hush', 0.4, 50, 63, 2), hit('celesta', 0.36, 2, 0, 75), hit('celesta', 0.3, 2, 0.75, 74), hit('celesta', 0.28, 2, 1.5, 70), hit('boom', 0.34, 3, 2)),
  S('Dm | Eb/D | Dm | Abdim/D', mel('cello', 0.54, 'D3:1.5 E3:.5 F3:2 | G3:2 Eb3 | D3:1.5 E3:.5 F3:1 A3 | Ab3:3 r:1'), bass('deep', 0.76, 26, 'R:4'), pad('tremolo', 0.26, 62, 75, 2), hit('boom', 0.4, 0), hit('bell', 0.22, 3, 1, 56)),
  S('Bbm | Dm | Bbm | A', pad('choir', 0.4, 50, 66, 3), bass('deep', 0.8, 25, 'R:4'), arp('celesta', 0.3, 70, 1.5, '4 2 3 . 1 .'), hit('gong', 0.34, 0), hit('boom', 0.4, 2), mel('horn', 0.36, 'r:4 | r:2 D4:1.5 E4:.5 | F4:4 | E4:4')),
  S('Dm | Ebmaj7/D | Gm/D | Dm', pad('glass', 0.44, 62, 79, 3), bass('deep', 0.76, 26, 'R:4'), mel('cello', 0.46, 'A3:3 Bb3:1 | G3:4 | Bb3:1.5 A3:.5 G3:2 | F3:2 D3'), hit('bell', 0.24, 0, 0, 50), hit('celesta', 0.34, 1, 1, 79), hit('celesta', 0.3, 1, 1.5, 77), hit('celesta', 0.26, 1, 2, 74), hit('boom', 0.34, 3, 0)),
]);
const DUNGEON = () => tune('dungeon', 88, 4, { gain: 1.3, room: 1.35, rest: 4 }, [
  S('Cm | Cm | Ab | G', arp('pizz', 0.62, 36, 0.5, '0 . 2 0 . 1 . 0'), bass('deep', 0.66, 24, 'R:4'), beat('boom', 0.44, 'X.......|......x.'), beat('block', 0.24, '...o....|.....o.o'), on('heat', arp('chug', 0.6, 36, 0.5, '0! 0 0 0! 0 0 0! 0'), beat('taiko', 0.5, 'X..x..x.X.x.x...'), kettle(0.4, 'X.......'))),
  S('Cm | Cm | Ab | G | Cm | Fm | Db | G', arp('pizz', 0.62, 36, 0.5, '0 . 2 0 . 1 . 0'), bass('deep', 0.62, 24, 'R:4'), mel('horn', 0.44, 'r:4 | C4:1.5 D4:.5 Eb4:1 G4 | Ab4:3 G4:1 | D4:4 | r:4 | C4:1.5 Db4:.5 F4:1 Ab4 | G4:1 F4 Db4:2 | B3:4'), pad('tremolo', 0.3, 60, 75, 3), beat('boom', 0.46, 'X.......|......x.'), beat('tap', 0.26, '..o...o.|..o.oo..'), on('heat', arp('chug', 0.6, 36, 0.5, '0! 0 0 0! 0 0 0! 0'), beat('taiko', 0.5, 'X..x..x.X.x.x...'), kettle(0.4, 'X.......'))),
  S('Fm | Cm | Fm | Cm | Db | Ab | D7 | G', mel('cello', 0.58, 'F3:1.5 G3:.5 Ab3:2 | G3:3 Eb3:1 | Ab3:1.5 Bb3:.5 C4:2 | Eb4:3 C4:1 | Db4:2 F3 | Ab3:2 C4 | C4:1.5 A3:.5 F#3:2 | G3:4'), pad('hush', 0.44, 55, 72, 3), arp('chug', 0.42, 36, 0.5, '0 . . 0 . . 0 .'), bass('deep', 0.56, 24, 'R:4'), beat('frame', 0.36, 'X..o..x.'), hit('gong', 0.36, 0), hit('swell', 0.5, 7, 0.2), on('heat', arp('chug', 0.6, 36, 0.5, '0! 0 0 0! 0 0 0! 0'), beat('taiko', 0.5, 'X..x..x.X.x.x...'), kettle(0.4, 'X.......'))),
  S('Cm | Cm | Ab | G | Cm | Ab | Db | G', mel('trombone', 0.46, 'C3:1.5 D3:.5 Eb3:1 G3 | C4:3 Bb3:1 | Ab3:2 Eb3 | G3:3 r:1 | C4:1.5 Db4:.5 Eb4:2 | C4:2 Ab3 | F3:2 Ab3 | G3:4'), arp('spicc', 0.42, 60, 0.5, '0 1 2 1 0 1 2 1'), arp('pizz', 0.6, 36, 0.5, '0 . 2 0 . 1 . 0'), pad('strings', 0.32, 48, 64, 3), bass('deep', 0.6, 24, 'R:4'), beat('boom', 0.5, 'X.....x.'), beat('taiko', 0.32, '..o..o..|..o..oxx'), on('heat', arp('chug', 0.6, 36, 0.5, '0! 0 0 0! 0 0 0! 0'), beat('taiko', 0.5, 'X..x..x.X.x.x...'), kettle(0.4, 'X.......'))),
]);

const FIGHT = 'D4:1.5 E4:.5 F4:1 A4 | G#4:1.5 A4:.5 F4:2 | D5:1.5 C5:.5 Bb4:1 F4 | E4:3 C#4:1 | D4:1.5 E4:.5 F4:1 A4 | Bb4:1.5 A4:.5 G4:1 D5 | F5:2 E5 | C#5:1 E5 A4:2', FIGHT_CH = 'Dm | Dm | Bb | A | Dm | Gm | Bb C | A';
const FIGHT2 = 'G4:.5 A4 Bb4:1 D5:2 | F5:1.5 E5:.5 D5:2 | G5:1.5 F5:.5 Eb5:1 Bb4 | C#5:1 E5:3 | Bb4:1 D5 G5:2 | A5:2 F5:1 D5 | Eb5:1 G5 Bb5:2 | A5:2 E5:1 C#5', FIGHT2_CH = 'Gm | Dm | Eb | A | Gm | Dm | Eb | A';
const war = (v: number) => [beat('taiko', v, 'X..x..x.X.x.x...|X..x..x.X..xx.xx'), beat('snare', v * 0.55, '....X..o....X.oo|....X..o..o.Xooo')], drive = (v: number, lo = 38) => arp('chug', v, lo, 0.5, '0! 0 0 0! 0 0 0! 0');
const BATTLE = () => tune('battle', 152, 4, { gain: 1.44, room: 0.7, back: 1 }, [
  S('Dm | Dm', drive(0.7), war(0.6), hit('crash', 0.7, 0), mel('trombone', 0.62, 'D3:.5 D3 F3 D3 Ab3:1 A3 | D3:.5 D3 F3 D3 C4:1 C#4')),
  S(FIGHT_CH, mel('horn', 0.74, FIGHT), mel('trombone', 0.52, FIGHT, -12), drive(0.68), arp('spicc', 0.52, 62, 0.5, '0 2 1 2 3 2 1 2'), pad('strings', 0.34, 53, 69, 3), war(0.58), kettle(0.5, 'X.......'), on('heat', pad('choir', 0.56, 57, 76, 4), beat('taiko', 0.5, '..xx..xx..xx..xx'))),
  S(FIGHT2_CH, mel('trumpet', 0.62, FIGHT2), mel('violins', 0.6, FIGHT2), drive(0.68, 36), arp('spicc', 0.5, 62, 0.25, '0 0 1 1 2 2 1 1'), pad('trombone', 0.46, 45, 62, 2), war(0.62), kettle(0.55, 'X...x...'), hit('crash', 0.6, 0), hit('crash', 0.5, 4), on('heat', pad('chant', 0.56, 57, 77, 4), beat('snare', 0.36, 'x.xxx.xxx.xxx.xx'))),
  S('Dm | Ab/D | Gm/D | Dm | Dm | Ab/D | Bb | A', arp('chug', 0.7, 38, 0.5, '0! . 0 0! . 0 0! .'), mel('cello', 0.62, 'D3:1.5 E3:.5 F3:1 D3 | Ab3:3 G3:1 | Bb3:1.5 A3:.5 G3:2 | A3:2 F3 | D3:1.5 E3:.5 F3:1 A3 | C4:3 Ab3:1 | Bb3:1 D4 F4:2 | E4:4'), mel('basses', 0.5, 'D3:4 | D3:4 | D3:4 | D3:4 | D3:4 | D3:4 | Bb2:4 | A2:4'), beat('taiko', 0.56, 'X.....x.X.......|X.....x.X...x.x.'), beat('tap', 0.4, '..x...x...x...x.'), hit('swell', 0.8, 7, 0.4), roll('snare', 0.5, 7, 0, 4), on('heat', mel('chant', 0.6, 'D4:.5 D4 D4:1 r:2 | Eb4:.5 Eb4 Eb4:1 r:2 | D4:.5 D4 D4:1 r:2 | D4:.5 D4 D4:1 r:2 | A4:.5 A4 A4:1 r:2 | Ab4:.5 Ab4 Ab4:1 r:2 | Bb4:2 Bb4 | A4:4'))),
  S(FIGHT_CH, mel('trumpet', 0.66, FIGHT, 0), mel('horn', 0.74, FIGHT), mel('violins', 0.56, FIGHT, 12), drive(0.72), arp('spicc', 0.5, 62, 0.25, '0 0 1 1 2 2 1 1'), pad('trombone', 0.5, 45, 62, 3), war(0.68), kettle(0.62, 'X...x.x.'), hit('crash', 0.7, 0), on('heat', pad('choir', 0.62, 57, 77, 4))),
]);
const RIDE = 'G4:1 Bb4 D5 | D5:2 C5:1 | Bb4:1 A4 G4 | F#4:3 | G4:1 Bb4 D5 | G5:2 F5:1 | Eb5:1 D5 C5 | D5:3 | Eb5:2 D5:1 | C5:2 G4:1 | D5:2 C5:1 | Bb4:2 G4:1 | C5:1 Eb5 G5 | F#5:2 A5:1 | G5:3 | G5:3', RIDE_CH = 'Gm | F | Gm | D | Gm | Eb | Cm | D | Eb | Cm | Bb | Gm | Cm | D | Gm | Gm';
const RIDE2 = 'Bb4:3 | D5:2 F5:1 | Eb5:3 | C5:2 Eb5:1 | D5:3 | Bb4:2 D5:1 | C5:3 | A4:3 | G5:2 F5:1 | D5:3 | Eb5:2 G5:1 | C5:3 | Bb4:1 C5 D5 | Eb5:1 D5 C5 | D5:3 | F#5:3', RIDE2_CH = 'Bb | Bb | Cm | Cm | Gm | Gm | F | F | Eb | Bb | Eb | Cm | Gm | Cm | D | D';
const BATTLE2 = () => { const hoof = [beat('taiko', 0.52, 'X..x.x|X..xxx'), beat('snare', 0.28, '..x..x|..x.xx'), beat('tamb', 0.24, 'x.xx.x')]; return tune('battle2', 188, 3, { gain: 1.7, room: 0.7, back: 1 }, [
  S('Gm | Gm | Gm | Gm', arp('chug', 0.7, 43, 0.5, '0! . 0 0 0 0'), hoof, hit('crash', 0.7, 0), mel('horn', 0.62, 'r:3 | r:3 | G4:2 D4:1 | G4:3')),
  S(RIDE_CH, mel('violins', 0.66, RIDE), mel('horn', 0.6, RIDE), arp('chug', 0.66, 43, 0.5, '0! . 0 0 0 0'), arp('spicc', 0.46, 67, 0.5, '0 1 2 3 2 1'), pad('strings', 0.34, 50, 66, 3), hoof, kettle(0.46, 'X..'), on('heat', pad('choir', 0.54, 58, 77, 4))),
  S(RIDE2_CH, mel('trumpet', 0.6, RIDE2), mel('trombone', 0.5, RIDE2, -12), arp('chug', 0.64, 41, 0.5, '0! . 1 0 0 1'), arp('spicc', 0.5, 65, 0.5, '0 1 2 3 2 1'), pad('strings', 0.4, 50, 68, 3), hoof, kettle(0.55, 'X.x'), hit('crash', 0.6, 0), hit('crash', 0.5, 8), on('heat', pad('chant', 0.56, 58, 77, 4), beat('taiko', 0.44, 'x.xx.x'))),
  S('Gm | Gm | Ebm | Ebm | Gm | Gm | F#dim | D', arp('chug', 0.7, 38, 0.5, '0! . . 0 . 0'), mel('cello', 0.6, 'G3:2 D3:1 | Bb3:3 | Bb3:2 Gb3:1 | Eb3:3 | G3:2 Bb3:1 | D4:3 | C4:2 A3:1 | F#3:3'), beat('taiko', 0.5, 'X....x|X..x..'), beat('tap', 0.36, '..x..x'), hit('swell', 0.8, 6, 1), roll('snare', 0.5, 7, 0, 3), on('heat', pad('choir', 0.5, 55, 72, 3))),
]); };
const DOOM = 'C4:1.5 Db4:.5 Eb4:1 G4 | Ab4:2.5 G4:.5 F4:1 | Eb4:1.5 Db4:.5 C4:1 G3 | Db4:3 C4:.5 Db4 | Eb4:1.5 F4:.5 Ab4:1 C5 | C5:2 Bb4:1 Ab4 | F4:1.5 Ab4:.5 Db5:2 | D5:2 B4:1 G4', DOOM_CH = 'Cm | Db/C | Cm | Db | Ab | Fm | Db | G';
const DOOM2 = 'Ab4:1 Ab4:.5 Ab4 C5:2 | Eb5:1 D5:.5 C5 G4:2 | Ab4:1 C5:.5 F5 Ab5:2 | G5:2 D5:1 B4 | C5:1 C5:.5 C5 Eb5:2 | G5:1 F5:.5 Eb5 Bb4:2 | Ab4:1 Db5 F5:2 | D5:4', DOOM2_CH = 'Fm | Cm | Fm | G | Ab | Eb | Db | G';
const BOSS = () => tune('boss', 138, 4, { gain: 1.03, room: 0.95, back: 1 }, [
  S('Cm | Cm | Db/C | Cm', hit('gong', 0.8, 0), hit('crash', 0.7, 0), arp('chug', 0.74, 36, 0.5, '0! 0 0 0! 0 0 0! 0'), pad('organ', 0.44, 48, 67, 3), mel('chant', 0.62, 'C4:.5 C4 C4:1 r:2 | C4:.5 C4 C4:1 r:2 | Db4:.5 Db4 Db4:1 r:2 | C4:.5 C4 C4:1 r:2'), beat('taiko', 0.66, 'X..X..X.X.......|X..X..X.X...X.XX'), roll('timpani', 0.6, 3, 0, 4, 48)),
  S(DOOM_CH, mel('trombone', 0.78, DOOM, -12), mel('horn', 0.7, DOOM), arp('chug', 0.72, 36, 0.5, '0! 0 0 0! 0 0 0! 0'), pad('organ', 0.36, 48, 67, 3), pad('choir', 0.5, 55, 74, 4), arp('spicc', 0.5, 60, 0.25, '0 0 1 1 2 2 1 1'), beat('taiko', 0.66, 'X..X..X.x...x.x.|X..X..X.x..xx.xx'), kettle(0.55, 'X.......'), on('heat', beat('snare', 0.38, '....X..o....X.oo|....X..o..o.Xooo'))),
  S(DOOM2_CH, mel('chant', 0.72, DOOM2), mel('trumpet', 0.54, DOOM2), mel('violins', 0.5, DOOM2, 0), pad('organ', 0.46, 48, 67, 4), arp('chug', 0.72, 36, 0.5, '0! 0 0 0! 0 0 0! 0'), pad('trombone', 0.5, 44, 60, 3), beat('taiko', 0.7, 'X..X..X.X..xx.x.|X..X..X.X.xxx.xx'), kettle(0.62, 'X..x..x.'), hit('crash', 0.7, 0), hit('crash', 0.6, 4), hit('bell', 0.4, 0, 0, 53), hit('bell', 0.4, 4, 0, 56), on('heat', beat('snare', 0.42, 'x.xxX.xxx.xxXxxx'))),
  S('Cm | F#dim/C | Cm | F#dim/C | Cm | Ab | Db | G', pad('tremolo', 0.44, 60, 77, 4), bass('deep', 0.7, 24, 'R:4'), mel('cello', 0.6, 'C3:1.5 Db3:.5 Eb3:1 C3 | F#3:3 Eb3:1 | G3:1.5 F#3:.5 Eb3:2 | C4:3 A3:1 | G3:1.5 Ab3:.5 C4:1 Eb4 | Eb4:2 C4 | Ab3:2 F3 | G3:4'), beat('boom', 0.6, 'X.......|X.....x.'), beat('taiko', 0.4, '......x.......x.|......x...x.x.xx'), hit('gong', 0.5, 0), hit('swell', 0.9, 7, 0.4), roll('timpani', 0.8, 6, 0, 8, 43), on('heat', arp('chug', 0.6, 36, 0.5, '0! . 0 0! . 0 0! .'))),
  S(DOOM_CH, mel('trombone', 0.84, DOOM, -12), mel('horn', 0.8, DOOM), mel('trumpet', 0.62, DOOM), mel('violins', 0.56, DOOM, 12), arp('chug', 0.76, 36, 0.5, '0! 0 0 0! 0 0 0! 0'), pad('organ', 0.48, 48, 67, 4), pad('chant', 0.66, 55, 76, 4), arp('spicc', 0.54, 60, 0.25, '0 0 1 1 2 2 1 1'), beat('taiko', 0.76, 'X..X..X.X.x.x.x.|X..X..X.X..xx.xx'), beat('snare', 0.4, '....X..o....X.oo|....X..o..o.Xooo'), kettle(0.7, 'X...x.x.'), hit('crash', 0.8, 0), hit('crash', 0.6, 4)),
]);
const FORTRESS = () => tune('fortress', 92, 4, { gain: 1.26, room: 1.2, rest: 4 }, [
  S('Fm | Fm | Gb/F | Fm', beat('snare', 0.36, 'x..xx.x.x..xxxxx'), arp('chug', 0.62, 41, 0.5, '0! . 0 . 0! . 0 0'), bass('deep', 0.62, 29, 'R:4'), kettle(0.5, 'X...x...'), hit('gong', 0.5, 0)),
  S('Fm | Gb | Fm | C | Db | Bbm | Gb | C', mel('trombone', 0.64, 'F3:1.5 Gb3:.5 Ab3:1 C4 | Db4:2.5 C4:.5 Bb3:1 | Ab3:1.5 G3:.5 F3:1 C3 | E3:4 | F3:1.5 Ab3:.5 Db4:1 F4 | F4:2 Db4:1 Bb3 | Gb3:1 Bb3 Db4:2 | C4:2 E3'), mel('horn', 0.52, 'F3:1.5 Gb3:.5 Ab3:1 C4 | Db4:2.5 C4:.5 Bb3:1 | Ab3:1.5 G3:.5 F3:1 C3 | E3:4 | F3:1.5 Ab3:.5 Db4:1 F4 | F4:2 Db4:1 Bb3 | Gb3:1 Bb3 Db4:2 | C4:2 E3', 12), beat('snare', 0.36, 'x..xx.x.x..xxxxx'), arp('chug', 0.6, 41, 0.5, '0! . 0 . 0! . 0 0'), pad('strings', 0.36, 53, 70, 3), kettle(0.5, 'X...x...'), beat('taiko', 0.42, 'X.......|X.....x.')),
  S('Db | Ab/C | Bbm | Fm | Gb | Db/F | G7 | C', mel('choir', 0.58, 'F4:3 Ab4:1 | Ab4:2 Eb4 | Db4:1 F4 Bb4:2 | Ab4:4 | Bb4:3 Db5:1 | Ab4:2 F4 | F4:2 G4:1 B4 | C5:4'), pad('organ', 0.36, 48, 65, 3), pad('strings', 0.36, 50, 68, 3), bass('basses', 0.58, 34, 'R:2 5:2'), beat('boom', 0.44, 'X.......'), hit('swell', 0.7, 7, 0.2), hit('bell', 0.3, 0, 0, 61)),
]);
const CHASE = () => tune('chase', 164, 4, { gain: 1.9, room: 0.7 }, [
  S('Em | Em | C | B | Em | Am | F | B', arp('chug', 0.66, 40, 0.5, '0! 0 1 0 0! 0 2 1'), mel('violins', 0.6, 'E5:.5 D#5 E5 B4 G4:1 B4 | E5:.5 F#5 G5 F#5 E5:2 | C5:.5 B4 C5 E5 G5:1 E5 | D#5:3 B4:1 | E5:.5 D#5 E5 B4 G4:1 B4 | C5:.5 D5 E5 C5 A4:2 | A5:1 F5 C5 A4 | B4:2 D#5'), pad('strings', 0.32, 52, 68, 3), beat('taiko', 0.5, 'X..x..x.x..x..x.'), beat('tamb', 0.34, 'x.x.x.x.x.x.x.x.'), beat('snare', 0.26, '....x.......x.oo'), hit('crash', 0.5, 0)),
  S('Am | Em | F | C | Am | Em | F#dim | B', arp('chug', 0.66, 40, 0.5, '0! 0 1 0 0! 0 2 1'), mel('horn', 0.66, 'A4:1.5 B4:.5 C5:1 E5 | E5:1.5 D5:.5 B4:2 | A4:1.5 G4:.5 F4:1 A4 | G4:3 E4:1 | C5:1.5 D5:.5 E5:1 A5 | G5:2 E5 | F#5:1 E5 C5 A4 | B4:2 D#5'), arp('spicc', 0.48, 64, 0.5, '0 2 1 2 3 2 1 2'), beat('taiko', 0.54, 'X..x..x.X..x..xx'), beat('tamb', 0.34, 'x.x.x.x.x.x.x.x.'), beat('snare', 0.3, '....X..o....X.oo'), kettle(0.42, 'X...')),
]);

const VISION = () => tune('vision', 66, 4, { gain: 0.86, room: 1.5, rest: 2 }, [
  S('Ab | Bb/Ab | Cm | Eb/Bb', pad('hush', 0.54, 56, 75, 4), arp('celesta', 0.42, 68, 0.5, '0 2 1 3 2 4 3 5'), arp('harp', 0.42, 48, 0.25, '0 1 2 3 4 5 6 7 8 7 6 5 4 3 2 1'), bass('deep', 0.6, 32, 'R:4'), hit('glock', 0.4, 0, 0, 87)),
  S('Ab | Eb/G | Fm | Cm | Db | Ab/C | Bbm | Eb', mel('choir', 0.5, HOPE.replace(/C#5/, 'C5'), -9), pad('glass', 0.46, 60, 79, 3), pad('hush', 0.44, 53, 70, 3), arp('harp', 0.42, 51, 0.5, '0 1 2 3 4 3 2 1'), arp('celesta', 0.32, 68, 1, '2 4 3 5'), bass('deep', 0.56, 32, 'R:4')),
]);
const SEA = 'B4:3 D5:2 E5:1 | D5:3 B4 | C5:3 E5:2 G5:1 | F#5:3 D5 | E5:3 G5:2 E5:1 | D5:3 G4 | A4:2 B4:1 C5:2 A4:1 | G4:6', SEA_CH = 'G | Bm | C | D | Em | G/B | Am D | G';
const VOYAGE = () => tune('voyage', 172, 6, { gain: 1.37, room: 0.9, rest: 12 }, [
  S('G | G | C/G | G', arp('harp', 0.46, 43, 1, '0 2 3 4 3 2'), pad('strings', 0.34, 55, 71, 3), bass('basses', 0.4, 36, 'R:6')),
  S(SEA_CH, on('day', mel('fiddle', 0.52, SEA)), on('night', mel('flute', 0.5, SEA)), arp('harp', 0.46, 43, 1, '0 2 3 4 3 2'), pad('strings', 0.36, 52, 69, 3), bass('basses', 0.44, 36, 'R:3 5:3'), on('day', beat('frame', 0.32, 'x..o..')), on('night', pad('hush', 0.38, 57, 74, 3))),
  S('Em | Bm | C | G | Am | Em | F | D', mel('horn', 0.5, 'G4:3 B4:2 A4:1 | F#4:6 | E4:3 G4:2 C5:1 | B4:6 | C5:3 E5:2 D5:1 | B4:6 | A4:3 C5:2 F5:1 | D5:3 A4'), mel('flute', 0.42, 'r:6 | D5:1 E5 F#5 B5:3 | r:6 | D5:1 G5 A5 B5:3 | r:6 | G5:1 F#5 E5 B4:3 | r:6 | F#5:3 A5'), arp('harp', 0.44, 40, 1, '0 2 3 4 3 2'), pad('strings', 0.38, 52, 69, 3), bass('basses', 0.46, 36, 'R:6')),
  S(SEA_CH, on('day', mel('violins', 0.56, SEA, 12), mel('horn', 0.48, SEA), kettle(0.36, 'X.....')), on('night', mel('oboe', 0.46, SEA)), arp('harp', 0.46, 43, 1, '0 2 3 4 3 2'), pad('strings', 0.42, 50, 69, 4), bass('basses', 0.5, 36, 'R:3 5:3')),
]);

const DEFEAT = () => tune('defeat', 56, 4, { gain: 1.13, room: 1.3, rest: 10 }, [
  S('Dm | Bb | F/A | C | Gm | Dm/F | Em7b5 A | Dm', mel('cello', 0.62, HERO, -12), pad('hush', 0.46, 55, 72, 4), bass('deep', 0.5, 34, 'R:4'), hit('bell', 0.4, 0, 0, 50), hit('bell', 0.34, 2, 0, 50), hit('bell', 0.3, 4, 0, 50), hit('boom', 0.5, 0), arp('harp', 0.3, 50, 1, '0 2 1 3')),
]);
const VICTORY = () => tune('victory', 132, 4, { loop: false, gain: 1.2, room: 0.9 }, [
  S('Bb C | D', mel('trumpet', 0.72, 'D5:.34 D5:.33 D5 F5:1 E5:.34 E5:.33 E5 G5:1 | F#5:3 r:1'), mel('horn', 0.7, 'Bb4:.34 Bb4:.33 Bb4 D5:1 C5:.34 C5:.33 C5 E5:1 | A4:1 F#4 D4:1 r'), pad('trombone', 0.62, 46, 62, 3), pad('strings', 0.56, 55, 78, 4), bass('basses', 0.7, 34, 'R:2'), kettle(0.7, 'X..xX..x|X.......'), hit('crash', 0.7, 1), hit('glock', 0.5, 1, 0, 86), roll('snare', 0.4, 0, 0, 4), hit('taiko', 0.7, 1), arp('harp', 0.5, 58, 0.25, '0 1 2 3 4 5 6 7')),
]);
const PROMOTION = () => tune('promotion', 100, 4, { loop: false, gain: 0.95, room: 1.1 }, [
  S('D | G/D | Bb | C | D | D', mel('trumpet', 0.74, 'A4:.75 A4:.25 D5:1 E5:.5 F#5 A5:1 | B5:2.5 A5:.5 G5:1 | F5:1 D5 F5 Bb5 | G5:1 E5 G5 C6 | A5:4 | r:4'), mel('horn', 0.72, 'D4:.75 D4:.25 F#4:1 A4:2 | G4:2 D5:1 B4 | D4:1 Bb4 D5:2 | E4:1 C5 E5:2 | F#4:1 A4 D5:2 | r:4'), pad('trombone', 0.6, 45, 62, 3), pad('choir', 0.66, 59, 78, 4), pad('strings', 0.5, 50, 74, 4), bass('basses', 0.72, 34, 'R:2 R:2'), kettle(0.7, 'X.....x.|X.....x.|X...x...|X...x...|X.......|........'), beat('taiko', 0.6, 'X.......|X.......|X...x...|X...x.xx|X.......|........'), hit('crash', 0.7, 0), hit('crash', 0.9, 4), hit('swell', 0.8, 3, -0.4), roll('snare', 0.45, 3, 0, 4), arp('glock', 0.4, 74, 0.5, '0 1 2 3 4 3 2 1'), hit('bell', 0.5, 0, 0, 62), hit('bell', 0.55, 4, 0, 62), arp('harp', 0.46, 50, 0.25, '0 1 2 3 4 5 6 7 8 9 8 7 6 5 4 3')),
]);
const ENDING = () => { const grand = (v: number) => S(DAWN_CH, mel('trumpet', v, DAWN), mel('horn', v, DAWN), mel('violins', v - 0.06, DAWN, 12), mel('trombone', 0.5, 'F#3:2 D3 | G3:2 B3 | F#3:2 A3 | C#3:2 E3 | D3:2 F#3 | A3:2 F#3 | G3:2 E3 | F#3:4'), pad('choir', 0.66, 59, 79, 4), pad('strings', 0.46, 50, 69, 4), bass('basses', 0.72, 33, 'R:1 R:1 5:1 R:1'), arp('spicc', 0.5, 62, 0.25, '0 0 2 0 1 0 2 0 3 0 2 0 1 0 2 0'), arp('harp', 0.4, 50, 0.5, '0 1 2 3 4 5 4 3'), kettle(0.7, 'X...x.x.|X..x..xx'), beat('taiko', 0.6, 'X..x..x.|X..x..xx'), hit('crash', 0.8, 0), hit('crash', 0.6, 4), hit('bell', 0.5, 0, 0, 62), hit('bell', 0.46, 4, 0, 59)); return tune('ending', 88, 4, { gain: 1.09, room: 1.15, rest: 6 }, [
  S('Dadd9 | G/D | Dadd9 | G/D', pad('hush', 0.5, 57, 76, 4), arp('harp', 0.46, 50, 0.5, '0 1 2 3 4 5 4 3'), bass('deep', 0.5, 38, 'R:4'), hit('glock', 0.36, 0, 0, 86), hit('glock', 0.3, 2, 0, 81)),
  S(DAWN_CH, mel('flute', 0.54, DAWN, 12), pad('strings', 0.36, 54, 71, 3), arp('harp', 0.46, 50, 0.5, '0 1 2 3 4 3 2 1'), bass('pizz', 0.5, 38, 'R:2 5:2'), arp('celesta', 0.3, 74, 1, '0 2 1 3')),
  lift(-3, S(HOPE_CH, mel('violins', 0.64, HOPE, 12), mel('horn', 0.46, 'C4:2 A3 | G3:2 E4 | F4:2 D4 | E4:2 C4 | F4:2 D4 | F4:2 C4 | D4:2 Bb3 | C#4:2 E4'), pad('strings', 0.44, 50, 69, 4), pad('hush', 0.44, 57, 74, 3), bass('basses', 0.56, 36, 'R:2 5:2'), arp('harp', 0.46, 53, 0.5, '0 1 2 3 4 3 2 1'), hit('swell', 0.6, 7, 0.4))),
  S(LAND_CH, mel('oboe', 0.5, LAND), mel('horn', 0.54, LAND), mel('violins', 0.46, 'D5:4 | E5:2 G5 | G5:2 D5 | D5:2 F#5 | G5:2 B5 | C6:3 G5:1 | A5:2 F#5 | G5:4'), pad('strings', 0.4, 50, 69, 3), bass('basses', 0.56, 36, 'R:1 5:1 R:1 5:1'), arp('pizz', 0.4, 55, 0.5, '0 2 1 2 0 2 1 2'), beat('frame', 0.4, 'X..o..x.')),
  S('G | A/G | F#m | Bm | Em | G | Asus4 | A', mel('horn', 0.62, 'B4:1.5 C#5:.5 D5:2 | C#5:3 A4:1 | A4:1.5 B4:.5 C#5:2 | D5:3 r:1 | G4:1.5 A4:.5 B4:1 E5 | D5:2 G5 | E5:2 D5 | C#5:4'), pad('choir', 0.52, 59, 78, 4), pad('strings', 0.46, 50, 69, 4), bass('basses', 0.62, 33, 'R:2 R:2'), arp('spicc', 0.5, 62, 0.25, '0 0 1 0 2 0 1 0'), roll('timpani', 0.8, 6, 0, 8, 45), roll('snare', 0.44, 6, 0, 8, 0, 0.2), hit('swell', 0.9, 7, 0.4)),
  grand(0.72), lift(2, grand(0.8)),
  S('E | A/E | C | D | E | E | A/E | E', mel('trumpet', 0.72, 'B4:1.5 C#5:.5 E5:2 | E5:1.5 C#5:.5 A5:2 | G5:2 C6 | A5:2 F#5 | G#5:4 | r:4 | r:4 | r:4'), mel('horn', 0.64, 'E4:4 | A4:2 C#5 | E4:2 G4 | F#4:2 A4 | B4:4 | E4:1.5 F#4:.5 G#4:1 B4 | E5:4 | r:4'), pad('choir', 0.68, 59, 80, 4), pad('strings', 0.52, 52, 76, 4), pad('trombone', 0.5, 45, 62, 3), bass('basses', 0.7, 36, 'R:4'), arp('harp', 0.46, 52, 0.25, '0 1 2 3 4 5 6 7 8 7 6 5 4 3 2 1'), kettle(0.7, 'X...x...|X...x...|X...x...|X...x.xx|X.......|........|X.......|........'), hit('crash', 0.8, 0), hit('crash', 0.7, 2), hit('crash', 0.95, 4), hit('bell', 0.5, 0, 0, 64), hit('bell', 0.5, 4, 0, 64), hit('bell', 0.4, 6, 0, 64), hit('gong', 0.5, 4)),
]); };

const ALL = { title: TITLE, landor: LANDOR, realm: REALM, voyage: VOYAGE, town: TOWNS, bazaar: BAZAAR, tavern: TAVERN, ruin: RUIN, castle: CASTLE, cathedral: CATHEDRAL, tomb: TOMB, dungeon: DUNGEON, fortress: FORTRESS, battle: BATTLE, battle2: BATTLE2, chase: CHASE, boss: BOSS, vision: VISION, defeat: DEFEAT, ending: ENDING, victory: VICTORY, promotion: PROMOTION };
export type Cue = keyof typeof ALL;
export const CUES = Object.keys(ALL) as Cue[];
const written = new Map<Cue, Tune>();
/** A tune is worked out from its text the first time it is wanted. */
export const score = (c: Cue): Tune => { let t = written.get(c); if (!t) written.set(c, (t = ALL[c]())); return t; };
