// The theme of 1987, as notes, and its setting for the band.
//
// VOICES is the music itself: the three voices of the original's sound chip, written down from the trace of every write to the chip
// (research/extraction/media/audio-traces/legacy_music.json). Nothing in it is ours; test/music.test.ts holds it to the trace, note by note.
// The music is by Johnny Klonaris, as the game's credits have it.
//
// theme() is the setting: who plays which voice where, in which octave and how strongly. It follows Paul's recording, measured stem by stem (docs/music.md).
import { beat, line, S, tune, type Tune } from './notes.ts';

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
/** The setting. Strengths are fitted to the recording part by part (tools/music/measure.py). */
export const theme = (): Tune => {
  // in the two loud parts the flute lets go of the last note while the strings take it up and swell
  const handOver = (flute: number, strings: number) => { const tune = first(V.leap.tune, 7); return [line('flute', flute, tune, { up: UP }), line('flute', flute, 'r:84 C4:12', { up: UP, grow: 0.25, lean: 0 }), line('violins', strings, tune), line('violins', strings * 0.8, tune, { up: UP }), line('violins', strings * 1.15, 'r:84 C4:11.4', { grow: 1.8, lean: 0 }), line('violins', strings * 1.25, 'r:84 C4:11.4', { up: UP, grow: 3.2, lean: 0 })]; };
  return tune('theme', SPEED, COUNTS, [
    // strings have the tune, horns the middle voice (all of it lies on a natural horn in C), the lute the rolling bass
    S(2, line('violins', 0.74, V.opening.tune), line('horn', 0.5, V.opening.middle), line('lute', 0.84, V.opening.bass), line('cellos', 0.27, V.opening.bass), beat('timpani', 0.4, 'x........o..|x.....x.....', 36)),
    // the flute an octave up, the recorder where the original has it; the rest barely there
    S(8, line('flute', 0.67, V.leap.tune, { up: UP }), line('recorder', 0.53, V.leap.tune), line('lute', 0.4, V.leap.middle), line('lute', 0.34, V.leap.bass), beat('timpani', 0.46, 'X........xo.|X.....o.x...', 36), beat('frame', 0.42, 'x........o..|x...........')),
    // a solo violin over lute and drum, a flute far behind it
    S(8, line('fiddle', 0.6, V.leap.tune), line('flute', 0.4, V.leap.tune, { up: UP }), line('lute', 0.74, V.leap.middle), line('lute', 0.61, V.leap.bass), line('harp', 0.28, V.leap.bass, { up: UP }), beat('timpani', 0.56, 'X........xo.|X...........', 36), beat('frame', 0.62, 'X........x..|X...........')),
    // the woodwinds alone, with a few low plucked notes
    S(8, line('flute', 0.63, V.rock.tune, { up: UP }), line('recorder', 0.55, V.rock.tune), line('lute', 0.5, V.rock.bass, { up: UP }), line('harp', 0.35, V.rock.middle, { up: UP })),
    // the same with the low strings under it, the harp, and fingers on the drum
    S(8, line('flute', 0.61, V.rock.tune, { up: UP }), line('recorder', 0.57, V.rock.tune), line('cellos', 0.6, V.rock.bass), line('cellos', 0.35, V.rock.middle), line('harp', 0.5, V.rock.bass), line('harp', 0.6, V.rock.bass, { up: UP }), line('harp', 0.49, V.rock.middle, { up: UP }), beat('finger', 0.47, 'X..o..o..o..|X..o..o.xo..')),
    // one flute, and a harp picking out the tune two octaves below it
    S(8, line('flute', 0.59, V.alone.tune, { up: UP }), line('harp', 0.49, V.alone.tune, { up: -UP })),
    // the strings by themselves, a horn just audible on the middle voice
    S(8, line('violins', 0.67, V.walk.tune), line('cellos', 0.5, V.walk.middle), line('cellos', 0.55, V.walk.bass), line('harp', 0.45, V.walk.bass), line('horn', 0.2, V.walk.middle), line('harp', 0.54, V.walk.bass, { up: UP })),
    // everybody
    S(8, ...handOver(0.87, 0.47), line('horn', 0.75, V.leap.tune), line('recorder', 0.3, V.leap.tune), line('lute', 0.81, V.leap.middle), line('lute', 0.71, V.leap.bass), line('harp', 0.4, V.leap.bass, { up: UP }), line('cellos', 0.47, V.leap.bass), beat('timpani', 0.55, 'X........xo.|X...........', 36), beat('frame', 0.75, 'X........x..|X...........')),
    // the strings again, in two octaves, with the harp running below them
    S(8, line('violins', 0.53, V.run.tune), line('violins', 0.53, V.run.tune, { up: UP }), line('cellos', 0.58, V.run.bass), line('harp', 0.45, V.run.bass), line('harp', 0.43, V.run.middle), line('lute', 0.2, V.run.middle)),
    // everybody, a little louder
    S(8, ...handOver(0.88, 0.51), line('horn', 0.73, V.leap.tune), line('recorder', 0.33, V.leap.tune), line('lute', 0.86, V.leap.middle), line('lute', 0.76, V.leap.bass), line('harp', 0.4, V.leap.bass, { up: UP }), line('cellos', 0.46, V.leap.bass), beat('timpani', 0.54, 'X........xo.|X...........|X........xo.|X...........|X........xo.|X...........|X........xo.|X........X..', 36), beat('frame', 0.78, 'X........x..|X...........|X........x..|X...........|X........x..|X...........|X........x..|X........X..')),
    S(1, line('cellos', 0.4, V.close.bass), line('lute', 0.5, V.close.middle), beat('timpani', 0.5, 'X...........', 36), beat('frame', 0.95, 'X...........')),
  ]);
};
