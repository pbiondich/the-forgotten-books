// The theme of 1987, as notes, and its setting for the band.
//
// VOICES is the music itself: the three voices of the original's sound chip, written down from the trace of every write to the chip
// (research/extraction/media/audio-traces/legacy_music.json). Nothing in it is ours; test/music.test.ts holds it to the trace, note by note.
// The music is by Johnny Klonaris, as the game's credits have it.
//
// theme() is the setting: who plays which voice where, and what the band adds around them. Who plays when, the drums and most of what is added follow Paul's recording, written down stem by stem; docs/music.md says what is invented.
// Every note of the three voices is there, and the test holds the setting to that. Where a line below reads V.something, it is the original's; where it is written out, it is added.
import { beat, broken, line, pad, rolled, S, tune, type Part, type Tune } from './notes.ts';

export interface Voices { bars: number; tune: string; middle: string; bass: string }

/** The first tune: a leap of a fifth and a fourth over a rolling bass. */
const LEAP: Voices = { bars: 8,
  tune: 'C4:2 G4:1 C5:5 C5:1 B4 A4 B4 | C5:6 G4 | C4:2 G4:1 C5:4 D5:1 C5 B4 D5 C5 | A4:6 F4:5 D4:1 | C4:2 G4:1 C5:5 C5:1 B4 A4 B4 | C5:6 G4:3 A4:2 B4:1 | C5:2 G4:1 E4:5 D4:1 E4:2 F4:1 | C4:12',
  middle: 'E3:3 F3:2 G3:1 A3:3 B3 | G3:3 A3:2 B3:1 C4:3 G3:1 F3 E3 | G3:1 F3 E3 D3:2 F3:1 E3:3 F3:2 G3:1 | A3:3 E3:1 F3 G3 A3:3 G3 | E3:3 F3:2 G3:1 A3:3 B3 | G3:3 A3:2 B3:1 C4:3 G3:1 F3 E3 | G3:1 F3 E3 D3 E3 F3 G3:3 A3:2 B3:1 | C4:3 G3:2 F3:1 E3:6',
  bass: 'C2:1 G2 C3 C2 G2 C3 C2 G2 C3 C2 G2 C3 | C2:3 G2:1 E2 G2 C3:3 G2 | C2:1 G2 C3 C2 G2 C3 C2 G2 C3 B2:3 | F2:3 C2:1 E2 F2 A2:3 B2 | C3:1 G2 C3 C2 G2 C3 C2 G2 C3 C2 G2 C3 | C2:3 G2:1 E2 G2 C3:3 G2 | C2:1 G2 C3 C2 G2 C3 C2 E2 G2 B2:3 | C3:3 G2:2 E2:1 C2:3 G2' };
/** The second tune, which rocks downwards over long low notes. */
const ROCK: Voices = { bars: 8,
  tune: 'C5:2 A4:1 G4:5 F4:1 G4:2 A4:1 | E4:5 D4:1 C4:6 | C4:3 E4:2 F4:1 G4:3 F4:2 A4:1 | G4:12 | C5:2 A4:1 G4:5 F4:1 G4:2 A4:1 | E4:5 D4:1 C4:6 | C4:3 G4:2 F4:1 E4:2 D4:1 E4:2 F4:1 | C4:12',
  middle: 'C3:6 G2:9 | B2:1 A2 B2 C3:3 C2:1 E2 G2 | C3:15 | G2:6 B2:1 A2 B2 | C3:5 F2:1 G2:9 | B2:1 A2 B2 C3:5 G2:1 | C3:6 G2:3 B2:1 A2 B2 | C3:6 C3:3 G2',
  bass: 'C2:5 F2:1 E2:6 | D2:6 C2:3 C2 | G2:6 F2 | E2:6 D2 | C2:6 E2 | D2:6 C2:3 C2:1 E2 G2 | C2:3 F2 E2 D2 | C2:3 G2:1 E2 G2:7' };
/** The third tune, which goes in twos against the rest. Heard three times: alone, over long notes, and over a running middle voice. */
const WALK = 'C4:3 E4:1.5 F4 G4:3 E4:1.5 F4 | D4:3 G4 C4 E4:1.5 F4 | A4:3 E4:1.5 F4 G4:3 E4:1.5 F4 | D4:12 | C4:3 E4:1.5 F4 G4:3 E4:1.5 F4 | D4:3 G4 C4 E4:1.5 F4 | A4:3 G4:1.5 E4 F4:3 E4:1.5 D4 | ';

export const VOICES: Record<string, Voices> = {
  opening: { bars: 2, tune: 'E4:2 G4:1 C5:5 C5:1 B4 A4 B4 | C5:3 G4:2 F4:1 E4:6', middle: 'C4:2 D4:1 E4:5 E4:1 D4 E4 D4 | E4:3 E4:2 D4:1 C4:6', bass: 'C2:1 G2 C3 C2 G2 C3 C2 E2 G2 B2:2 G2:1 | C2:3 E2:2 G2:1 C3:3 C2:1 E2 G2' },
  leap: LEAP, rock: ROCK,
  // in the original the other two voices take turns to double the tune, one note each; nothing else sounds
  alone: { bars: 8, tune: WALK + 'C4:9 r:3', middle: '', bass: '' },
  walk: { bars: 8, tune: WALK + 'C4:12',
    middle: 'G3:10.5 A3:1.5 | F3:4.5 G3:1.5 E3 F3 G3 A3 | F3:4.5 A3:1.5 G3:4.5 A3:1.5 | G3:3 A3:1.5 B3 G3:3 A3:1.5 B3 | C4:4.5 A3:1.5 G3:4.5 A3:1.5 | F3:4.5 G3:1.5 E3 F3 G3 A3 | F3:1.5 G3 A3 B3 D4 G3 A3 B3 | C4:3 G3:1.5 E3 C3:6',
    bass: 'E2:4.5 D2:1.5 C2:6 | D2:6 C2 | F2:6 E2 | G2:6 D2 | E2:4.5 D2:1.5 C2:6 | D2:6 C2 | F2:6 D2 | E2:4.5 D2:1.5 C2:6' },
  run: { bars: 8, tune: WALK + 'C4:12',
    middle: 'C2:.75 G2 C3 E3 G3:1.5 F3 E3:.75 F3 E3 D3 C3:1.5 A2 | G2:.75 G2 B2 D3 F3 E3 D3 F3 E3 F3 E3 D3 C3:1.5 A2 | F3:.75 G3 A3 F3 G3:1.5 A3 E3:.75 F3 G3 E3 C3:1.5 A2 | D2:.75 G2 B2 D3 G3:1.5 F3 G3:.75 F3 E3 D3 G2:1.5 B2 | C3:.75 G2 C3 E3 G3:1.5 F3 E3:.75 F3 E3 D3 C3:1.5 A2 | D2:.75 G2 B2 D3 F3 E3 D3 F3 E3 F3 E3 D3 C3:1.5 A2 | F3:.75 G3 A3 F3 E3 F3 G3 E3 D3 E3 F3 D3 C3 A2 G2 B2 | C3:1.5 G2:.75 E2 C2:1.5 C3 C2:3 G2',
    bass: 'C2:12 | D2:6 C2 | F2:6 E2 | D2:12 | C2:12 | D2:6 C2 | F2:6 E2 | C2:12' },
  close: { bars: 1, tune: 'C5:.75', middle: 'G3:.75', bass: 'C2:.75' },
};
/** The order of the parts, as the original plays them. */
export const ORDER = ['opening', 'leap', 'leap', 'rock', 'rock', 'alone', 'walk', 'leap', 'run', 'leap', 'close'] as const;
export const COUNTS = 12, SPEED = 360;

const V = VOICES, UP = 12;
const first = (text: string, bars: number) => text.split('|').slice(0, bars).join('|');
/** A deep stroke: kettledrum, bass drum and the big frame drum together. */
export const deep = (v: number, pattern: string): Part[] => [beat('timpani', 0.58 * v, pattern, 36), beat('cassa', 0.6 * v, pattern), beat('frame', 0.56 * v, pattern)];

// ---- what is added to the first tune, eight bars of it
const LEAP_PAD = 'G3+E4:6 C4+E4:3 G3+D4 | E4+G4:6 C4+E4 | G3+E4:6 A3+D4:3 G3+D4 | C4+F4:6 A3+D4:3 B3+D4 | G3+E4:6 C4+E4:3 G3+D4 | E4+G4:6 C4+E4:3 B3+D4 | G3+C4:9 G3+D4:3';
const LEAP_LOW = 'C2:9 G1:3 | C2:9 G1:3 | C2:9 B1:3 | F1:6 A1:3 B1 | C2:12 | C2:9 G1:3 | C2:9 B1:3';
const LEAP_ROLL = 'C3+G3+C4+E4+G4:9 G3+B3+D4:3 | r:12 | C3+G3+C4+E4:9 G3+B3+D4+G4:3 | F3+C4+F4+A4:6 D3+A3+D4+F4:3 r | C3+G3+C4+E4+G4:9 G3+B3+D4:3 | r:12 | C3+G3+C4+E4:9 G3+B3+D4+G4:3';
/** Where the tune rests on a long note the harp runs up and down across it. */
const RUNS = 'r:12 | r:1 C4 E4 G4 C5 E5 G5 E5 C5 G4 E4 C4 | r:36 | r:1 C4 E4 G4 C5 E5 G5 E5 C5 B4 G4 D4 | r:12 | r:2 G4:1 C5 E5 G5 E5 C5 G4 C5 E5 G5';
// ---- and to the second
const ROCK_CHORDS = 'E3+G3+C4:12 | D3+A3:6 E3+G3+C4 | E3+G3+C4:6 F3+A3+C4 | E3+G3+C4:3 E3+G3+B3 D3+G3+B3:6 | E3+G3+C4:6 E3+G3+B3 | D3+A3:6 E3+G3+C4 | E3+G3+C4:3 F3+A3+C4 E3+G3+C4 D3+G3+B3 | E3+G3+C4:12';
// ---- and to the third
const WALK_ROLL = 'C3+G3+C4+E4:12 | D3+A3+D4+F4:6 C3+G3+C4+E4 | F3+A3+C4+F4:6 E3+G3+C4+E4 | G2+D3+G3+B3:12 | C3+G3+C4+E4:12 | D3+A3+D4+F4:6 C3+G3+C4+E4 | F3+A3+C4+F4:6 D3+A3+D4+F4 | C3+G3+C4+E4:12';

/** Everybody, on the first tune. `more` is the last time: thicker drums, and a swell with the fifth on top. */
const everybody = (k: number, more: boolean): Part[] => {
  const seven = first(V.leap.tune, 7), end = { at: 84 }, light = more ? 'X.....6.....6....49.....|X.....6.....6....47.....' : 'X.....6.....6.....9.....|X.....6.....6.....7.....', hand = more ? '..686....86...9.6....77.|..6.6...8.6....66....8..' : '...8.....8....9......77.|........8......6.....8..';
  return [
    line('flute', 0.88 * k, seven, { up: UP }), line('flute', 0.84 * k, 'C5:12', { ...end, grow: 0.35 }), line('recorder', 0.7 * k, V.leap.tune), line('violins', 0.55 * k, seven), line('violins', 0.47 * k, seven, { up: UP }), // the flute lets go of the last note while the strings take it up
    line('violins', 0.52 * k, 'C4:11.4', { ...end, grow: more ? 1.5 : 1.25 }), line('violins', 0.52 * k, 'C5:11.4', { ...end, grow: more ? 1.8 : 1.4 }), line('violins', 0.28 * k, 'E5+G5:11.4', { ...end, grow: more ? 2.35 : 1.6 }),
    line('lute', 0.84 * k, V.leap.middle), line('lute', 0.74 * k, V.leap.bass), line('harp', 0.42 * k, V.leap.bass, { up: UP }), line('cellos', 0.48 * k, V.leap.bass), line('pizz', 0.27 * k, V.leap.bass), line('horn', 0.44 * k, V.leap.middle), // the horns had the second voice at the very start
    pad('basses', 0.56 * k, LEAP_LOW), pad('basses', 0.56 * k, 'C2:11.4', { ...end, grow: more ? 1.7 : 1.3 }), pad('violas', 0.5 * k, LEAP_PAD), pad('violas', 0.5 * k, 'G3+E4+G4:11.4', { ...end, grow: more ? 1.7 : 1.3 }),
    rolled('harp', 0.6 * k, LEAP_ROLL + ' | C3+G3+C4+E4+G4+C5:6'), rolled('lute', 0.56 * k, 'G3+C4+E4:4 r:20 G3+C4+E4:4 r:20 G3+C4+E4+G4:4 r:20 G3+C4+E4+G4:4 r:8 G3+C4+E4+G4:4', { gap: 0.1 }), line('harp', 0.6 * k, RUNS, { way: 'free' }),
    // a deep stroke on the first beat of every bar and on the fourth of every other; a light hand on all four beats, and strays between that differ from bar to bar
    ...deep(k, `X........9..|X...........|X........9..|X...........|X........9..|X...........|X........9..|X........${more ? 9 : '.'}..`), beat('edge', 0.54 * k, light), beat('hand', 0.4 * k, hand),
    beat('frame', 0.5 * k, `......4.................|....5...................|......4.................|....5..........6..6.789X|......4.................|....5...................|......4.............67..|....5...............${more ? '689X' : '....'}`), ...(more ? [line('roll', 0.34, 'r:88 C2:8', { way: 'drum' })] : []),
  ];
};
/** The setting. */
export const theme = (): Tune => tune('theme', SPEED, COUNTS, [
  // strings have the tune, horns the middle voice (all of it lies on a natural horn in C), the lute the rolling bass
  S(2, { from: 1.8, to: 2.4, phrase: 2, heights: [0.35] }, line('violins', 0.72, V.opening.tune), line('horn', 0.52, V.opening.middle), line('lute', 0.8, V.opening.bass), line('cellos', 0.36, V.opening.bass),
    pad('basses', 0.4, 'C2:9 G1:3 | C2:9 G1:3'), pad('violas', 0.36, 'G3:9 G3:3 | G3+C4:6 G3'), rolled('harp', 0.44, 'C3+G3+C4+E4:9 r:3 | C3+G3+C4+E4:6 G3+C4+E4+G4'), beat('hand', 0.3, '......8...........6.....|..........6.6..........9'), ...deep(0.42, '.........x..|X.....x....X')),
  // the flute an octave up, the recorder where the original has it; lute and hand drum, nobody else but a plucked bass
  S(8, { from: -1.2, to: -0.2, phrase: 2, heights: [0.3, 0.55], rise: 1.4 }, line('flute', 0.68, V.leap.tune, { up: UP }), line('recorder', 0.55, V.leap.tune), line('lute', 0.5, V.leap.middle), line('lute', 0.44, V.leap.bass),
    line('basspizz', 0.3, LEAP_LOW + ' | C2:9 G1:3'), rolled('harp', 0.34, LEAP_ROLL + ' | C3+G3+C4+E4:12'),
    ...deep(0.5, 'X........x.x|X.x....o...x'), beat('edge', 0.34, 'X.....x.....x.....X.....|X.....x.....x.....X.....'), beat('hand', 0.34, '..8...8.....9.8...8....8|....6.8...6.9......8..89')),
  // a solo violin over lute, harp and drum, a flute far behind it; the violas come in under them
  S(8, { from: 0.6, to: 1.8, phrase: 2, heights: [0.3, 0.55], rise: 1.5 }, line('fiddle', 0.66, V.leap.tune), line('flute', 0.4, V.leap.tune, { up: UP }), line('lute', 0.74, V.leap.middle), line('lute', 0.62, V.leap.bass), line('harp', 0.3, V.leap.bass, { up: UP }),
    pad('violas', 0.34, LEAP_PAD + ' | G3+E4:12'), line('basspizz', 0.4, LEAP_LOW + ' | C2:9 G1:3'), rolled('harp', 0.42, LEAP_ROLL + ' | C3+G3+C4+E4+G4:6'), line('harp', 0.42, RUNS, { way: 'free' }),
    ...deep(0.72, 'X........9.9|X..........9|X........9.9|X..........9|X........9.9|X..........9|X........9.9|X...........'), beat('edge', 0.42, 'X.....x.....x.....8.....|X.....x.....x.....7.....'), beat('hand', 0.36, '...7..8.......9......7..|........7..77.....8..78.')),
  // the woodwinds alone, over a few plucked notes and soft chords
  S(8, { from: 0, to: 0.4, phrase: 4, heights: [0.6, 0.35] }, line('flute', 0.52, V.rock.tune, { up: UP }), line('recorder', 0.47, V.rock.tune), line('lute', 0.5, V.rock.bass, { up: UP }), line('harp', 0.35, V.rock.middle, { up: UP }), rolled('harp', 0.33, ROCK_CHORDS, { gap: 0.2 }), broken('lute', 0.3, 'r:36 | E3+G3+B3+E4:6 D3+G3+B3+D4 | r:36 | E3+G3+C4+E4:12', '1:1.5 2 3 4 3 2 3 4')),
  // the same over plucked low strings, with the cellos on the middle voice and fingers on the drum; where the tune rests, a violin answers
  S(8, { from: 0, to: 1.2, phrase: 4, heights: [0.6, 0.35] }, line('flute', 0.52, V.rock.tune, { up: UP }), line('recorder', 0.49, V.rock.tune), line('cellos', 0.42, V.rock.middle), line('pizz', 0.42, V.rock.bass), line('basspizz', 0.4, V.rock.bass), line('harp', 0.56, V.rock.bass, { up: UP }), line('harp', 0.47, V.rock.middle, { up: UP }),
    pad('violas', 0.33, ROCK_CHORDS), rolled('harp', 0.36, ROCK_CHORDS, { up: UP }), line('fiddle', 0.44, 'r:36 | r:3 B4:1.5 A4 G4:3 B4:1.5 D5 | r:36 | r:3 G4:1.5 A4 G4:3 E4'), broken('lute', 0.34, 'G3+C4+E4+G4:12 | A3+D4+E4+A4:6 G3+C4+E4+G4 | G3+C4+E4+G4:6 A3+C4+F4+A4 | G3+B3+E4+G4:6 G3+B3+D4+G4 | G3+C4+E4+G4:6 G3+B3+E4+G4 | A3+D4+E4+A4:6 G3+C4+E4+G4 | G3+C4+E4+G4:6 G3+C4+E4+G4 | G3+C4+E4+G4:12', '1:1.5 3 2 4'),
    beat('hand', 0.42, 'X....4X.....X....5X....6|X....4X...4.X.......X.66'), beat('edge', 0.3, '......x...........X.....|......x...........X....5'), ...deep(0.3, '............|........x...|............|X........X..|............|........x...|X...........|.........X..')),
  // one flute, and a harp picking out the tune two octaves below it over quiet chords
  S(8, { from: 0, to: 0.4, phrase: 4, heights: [0.54], rise: 1.8, fall: -1.2 }, line('flute', 0.51, V.alone.tune, { up: UP }), line('harp', 0.46, V.alone.tune, { up: -UP }), rolled('harp', 0.34, WALK_ROLL, { gap: 0.22 })),
  // the strings by themselves, a horn just audible on the middle voice
  S(8, { from: 0.8, to: 1.6, phrase: 4, heights: [0.54], rise: 1.9, fall: -1 }, line('violins', 0.68, V.walk.tune), line('cellos', 0.52, V.walk.middle), line('cellos', 0.55, V.walk.bass), line('pizz', 0.38, V.walk.bass), line('horn', 0.24, V.walk.middle), line('harp', 0.48, V.walk.bass, { up: UP }),
    pad('basses', 0.46, 'E2:4.5 D2:1.5 C2:6 | D2:6 C2 | F1:6 E1 | G1:6 D2 | E2:4.5 D2:1.5 C2:6 | D2:6 C2 | F1:6 D2 | E2:4.5 D2:1.5 C2:6'), pad('violas', 0.38, 'G3+C4:12 | A3+D4:6 G3+C4 | A3+C4:6 G3+C4 | G3+B3:12 | G3+C4:12 | A3+D4:6 G3+C4 | A3+C4:6 A3+D4 | G3+C4:12'), rolled('harp', 0.38, WALK_ROLL), line('recorder', 0.34, 'r:36 | r:3 G4:1.5 A4 B4:3 A4:1.5 B4')),
  S(8, { from: -0.8, to: 0.6, phrase: 2, heights: [0.3, 0.55], rise: 1.4 }, ...everybody(0.97, false)),
  // the strings again, in two octaves, with harp and lute running below them. The basses go down an octave where they can; violas and horn hold the chords; the recorder answers in the tune's own rhythm; a hand on the drum from the fifth bar on
  S(8, { from: -1.2, to: 0.1, phrase: 4, heights: [0.54], rise: 2, fall: -1 }, line('violins', 0.62, V.run.tune), line('violins', 0.6, V.run.tune, { up: UP }), line('cellos', 0.62, V.run.bass), line('basspizz', 0.42, V.run.bass), line('pizz', 0.34, V.run.bass), line('harp', 0.47, V.run.middle), line('lute', 0.27, V.run.middle),
    pad('basses', 0.54, 'C2:12 | D2:6 C2 | F1:6 E1 | D2:12 | C2:12 | D2:6 C2 | F1:6 E1 | C2:9 G1:3'), line('cellos', 0.3, 'C3:12 | D3:6 C3 | F3:6 E3 | D3:12 | C3:12 | D3:6 C3 | F3:6 r | C3:9 G2:3'),
    pad('violas', 0.43, 'G3+C4:12 | F3+A3:6 E3+G3 | A3+C4:6 G3+B3:3 G3+C4 | G3+B3:6 F3+B3 | G3+C4:6 G3+E4 | F3+A3:6 G3+C4 | A3+C4:6 A3+D4:3 G3+B3 | G3+C4:6 G3+E4'), line('horn', 0.3, 'r:48 | E3:12 | F3:6 E3 | A3:9 G3:3 | r:3 G3 C4 E4'), line('recorder', 0.44, 'r:36 | r:3 G4:1.5 A4 B4:3 A4:1.5 B4'),
    rolled('harp', 0.46, 'C3+G3+C4+E4+G4:6 G3+C4+E4 | D3+A3+D4+F4:6 C3+G3+C4+E4 | F3+C4+F4+A4:6 E3+G3+E4+G4 | G2+D3+B3+D4+G4:6 D3+G3+B3+D4 | C3+G3+C4+E4+G4:6 G3+C4+E4+G4 | D3+A3+D4+F4:6 C3+G3+E4+G4 | F3+C4+F4+A4:6 A3+D4:3 G3+B3+D4 | C3+G3+C4+E4+G4:6 G3+C4+E4+G4+C5'),
    line('lute', 0.44, 'r:48 | C4:1.5 G4 E4 G4 E4 G4 C5 G4 | D4 F4 A4 F4 C4 E4 G4 E4 | C4 F4 A4 F4 A3 D4 G3 D4 | C4 E4 G4 E4 E4 G4 C5 G4', { way: 'free' }),
    ...deep(0.92, 'X...........|............|............|............|............|............|............|............'), beat('edge', 0.34, 'X.......................|........................|........................|........................|........................|........................|........................|........................'),
    beat('hand', 0.28, '....X...................|........................|........................|........................|5.....4.....5.....4..4..|6.....5.....6.....5..5..|7.....6.....7.....6..6..|9.....7.....9.....7..7..'), beat('timpani', 0.4, '........................|........................|........................|........................|........................|........................|........................|..................4.5689', 36)),
  S(8, { from: -0.8, to: 1, phrase: 2, heights: [0.3, 0.55], rise: 1.4 }, ...everybody(1, true)),
  // one short chord, and the last stroke, which rings
  S(1, { rise: 0 }, line('violins', 0.6, V.close.tune), line('lute', 0.52, V.close.middle), line('cellos', 0.62, V.close.bass), pad('violins', 0.5, 'C4+G4+E5:2'), pad('violas', 0.5, 'G3+E4:2'), pad('basses', 0.6, 'C2:2'), pad('cellos', 0.5, 'G2+C3:2'), pad('horn', 0.42, 'G3+C4:2'), pad('flute', 0.62, 'C5+G5:2'),
    rolled('harp', 0.66, 'C2+G2+C3+G3+C4+E4+G4+C5:14', { gap: 0.1 }), rolled('lute', 0.54, 'C2+G2+C3+C4+E4:8', { gap: 0.1 }), ...deep(1.1, 'X...........'), beat('edge', 0.55, 'X...........'), beat('hand', 0.4, '...6..5.4.3.............')),
]);
