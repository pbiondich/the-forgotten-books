// The open land. New, in the manner of the 1987 theme: unhurried walking music, forty bars that go round, a little under two minutes.
//
// What it takes from the theme: the tune begins with its leap (C G C, a fifth and a fourth) and goes on in the step of its third tune (a beat, then two halves against the three); the quiet part has the falling head of its second tune; the horn's call at the start is the leap alone.
// What it leaves out is the drive: a bar is a third longer, the bass steps on the beats instead of rolling, and each tune is followed by a stretch without one, because this plays for hours.
//
// Parts that may be left out or brought in, for the time of day and for danger, are in layers: `tune`, `warm` (the held strings), `drum`. Lute, harp and basses are the ground and always play.
import { beat, broken, layer, line, pad, rolled, S, tune, type Tune } from './notes.ts';

const A = 'C4:2 G4:1 C5:6 B4:1.5 A4 | C5:3 A4 F4:6 | E4:2 G4:1 C5:4.5 D5:1.5 C5 A4 | G4:9 r:3 | A4:2 C5:1 E5:6 D5:1.5 C5 | C5:3 A4 F4 G4:1.5 A4 | F4:3 E4:1.5 F4 G4:3 E4:1.5 D4 | C4:9 r:3';
const A_CHORDS = 'C3+G3+C4+E4:12 | F3+A3+C4+F4 | E3+G3+C4+E4 | G2+D3+G3+B3 | A2+E3+A3+C4 | F3+A3+C4+F4 | D3+A3+D4+F4:6 G2+D3+G3+B3 | C3+G3+C4+E4:12';
const A_LOW = 'C2:12 | F1 | E2 | G1 | A1 | F1 | D2:6 G1 | C2:12';
const B = 'A4:3 G4:1.5 A4 C5:6 | B4:3 A4:1.5 G4 D4:6 | G4:3 E4:1.5 F4 G4:3 B4 | C5:3 B4:1.5 G4 A4:6 | A4:3 G4:1.5 A4 C5:3 D5 | E5:3 D5:1.5 C5 G4:6 | F4:3 E4:1.5 F4 A4:3 C5 | C5:6 B4';
const B_CHORDS = 'F3+C4+F4+A4:12 | G3+B3+D4+G4 | E3+B3+E4+G4 | A2+E3+A3+C4 | F3+C4+F4+A4 | E3+G3+C4+E4 | D3+A3+D4+F4 | G2+D3+G3+C4:6 G2+D3+G3+B3';
const B_LOW = 'F1:12 | G1 | E2 | A1 | F1 | E2 | D2 | G1';
const Q = 'C5:2 A4:1 E4:6 r:3 | B4:2 G4:1 E4:6 r:3 | A4:2 F4:1 C4:5 D4:1 F4:3 | E4:9 r:3 | F4:2 A4:1 D5:5 C5:1 A4:3 | E4:2 A4:1 C5:6 r:3 | A4:3 G4:1.5 F4 A4:3 C5 | B4:6 G4:3 D4';
const Q_CHORDS = 'A2+E3+A3+C4:12 | E3+G3+B3+E4 | F3+A3+C4+F4 | C3+G3+C4+E4 | D3+A3+D4+F4 | A2+E3+A3+C4 | F3+A3+C4+F4 | G2+D3+G3+B3';
const Q_LOW = 'A1:12 | E2 | F1 | C2 | D2 | A1 | F1 | G1';
const END = 'F3+A3+C4+F4:12 | E3+G3+C4+E4 | D3+A3+D4+F4:6 G2+D3+G3+B3 | C3+G3+C4+E4:12';
/** The walk: down on the first beat and the third, light between. */
const STEP = '1:3 2:1.5 3 4:3 3:1.5 2', EASY = '1:3 3 4 3', AIR = '1:1.5 r 3 r 4 r 3 2';

export const land = (): Tune => tune('land', 270, 12, [
  // the ground by itself, and far off the horn with the leap
  S(4, { from: -1.5, to: 0, phrase: 4 }, broken('lute', 0.5, 'C3+G3+C4+E4:12 | F3+A3+C4+F4 | C3+G3+C4+E4 | G2+D3+G3+C4:6 G2+D3+G3+B3', STEP), pad('basses', 0.36, 'C2:12 | F1 | C2 | G1'), rolled('harp', 0.36, 'C3+G3+E4+G4:12 | r | C3+G3+C4+E4 | r', { gap: 0.25 }), layer('tune', line('horn', 0.36, 'r:12 | r:6 C3:2 G3:1 C4:3 | C4:9 r:3 | r:12'))),
  // the tune, on the recorder; the harp answers in its gaps
  S(8, { from: 0, to: 0.6, phrase: 4, heights: [0.35, 0.3], rise: 1.6 }, broken('lute', 0.52, A_CHORDS, STEP), pad('basses', 0.38, A_LOW), rolled('harp', 0.36, 'C3+G3+C4+E4:12 | r | E3+G3+C4+E4 | r | A2+E3+A3+C4 | r | r | C3+G3+C4+E4', { gap: 0.25 }), line('harp', 0.42, 'r:36 | r:6 D4:1.5 G4 B4 D5 | r:36 | r:6 G4:1.5 E4 C4 G3', { way: 'free' }),
    layer('tune', line('recorder', 0.52, A)), layer('warm', pad('violas', 0.26, 'r:48 | A3+C4:12 | A3+C4 | A3+D4:6 G3+B3 | G3+C4:12'))),
  // the strings take over and go up over the hill; the horn holds, a hand keeps the step
  S(8, { from: 0, to: 1.6, phrase: 4, heights: [0.5, 0.6], rise: 1.8, fall: -1 }, broken('lute', 0.46, B_CHORDS, STEP), broken('harp', 0.36, B_CHORDS, AIR, { up: 12 }), pad('basses', 0.44, B_LOW), line('cellos', 0.42, 'C3:6 A2:3 F2 | G2:6 B2 | B2:6 G2:3 B2 | A2:6 E3 | F3:6 C3:3 A2 | G2:6 C3:3 E3 | D3:6 A2:3 D3 | D3:6 G2'),
    layer('tune', line('violins', 0.46, B)), layer('warm', pad('violas', 0.38, 'A3+C4:12 | G3+B3 | G3+B3 | A3+C4 | A3+C4 | G3+C4 | A3+D4 | G3+C4:6 G3+B3'), pad('horn', 0.26, 'r:48 | A3:12 | G3 | F3 | G3')), layer('drum', beat('hand', 0.26, 'X...........6.....4.....|X.......4...6.........4.'), ...[beat('frame', 0.24, 'X...........')])),
  // the tune again, the flute above and the recorder under it, and a slow second voice in the cellos
  S(8, { from: 0.4, to: 0.8, phrase: 4, heights: [0.35, 0.3], rise: 1.6 }, broken('lute', 0.52, A_CHORDS, STEP), pad('basses', 0.42, A_LOW), rolled('harp', 0.4, A_CHORDS, { gap: 0.2 }), line('harp', 0.44, 'r:36 | r:6 D4:1.5 G4 B4 D5 | r:36 | r:6 G4:1.5 E4 C4 G3', { way: 'free' }), line('cellos', 0.42, 'E3:6 G3 | A3:6 C4:3 A3 | G3:9 E3:3 | D3:6 G3:3 B3 | C4:6 A3 | A3:3 F3 C3:6 | D3:6 B2 | C3:12'),
    layer('tune', line('flute', 0.42, A, { up: 12 }), line('recorder', 0.42, A)), layer('warm', pad('violas', 0.3, 'G3+C4:12 | A3+C4 | G3+C4 | G3+B3 | A3+C4 | A3+C4 | A3+D4:6 G3+B3 | G3+C4:12')), layer('drum', beat('hand', 0.24, 'X...........6.....4.....|X.......4...6.........4.'), beat('frame', 0.22, 'X...........'))),
  // shade: the harp has the tune, falling, and one violin with it the second time; no drum, the lute only on the beats
  S(8, { from: -1, to: 0, phrase: 4, heights: [0.3, 0.5], rise: 1.4 }, broken('lute', 0.4, Q_CHORDS, EASY), pad('basses', 0.36, Q_LOW), layer('tune', line('harp', 0.52, Q, { way: 'free' }), line('fiddle', 0.4, 'r:48 | F4:2 A4:1 D5:5 C5:1 A4:3 | E4:2 A4:1 C5:6 r:3 | A4:3 G4:1.5 F4 A4:3 C5 | B4:6 G4:3 D4')), layer('warm', pad('violas', 0.28, 'A3+C4:12 | G3+B3 | A3+C4 | G3+C4 | A3+D4 | A3+C4 | A3+C4 | G3+B3'), pad('horn', 0.22, 'E3:12 | E3 | F3 | G3 | r:48'))),
  // and on: the ground, thinning out into its own beginning
  S(4, { from: 0, to: -1.5, phrase: 4, heights: [0.2], rise: 1, fall: 0 }, broken('lute', 0.5, END, STEP), pad('basses', 0.38, 'F1:12 | E2 | D2:6 G1 | C2:12'), rolled('harp', 0.38, END, { gap: 0.25 }), layer('tune', line('recorder', 0.42, 'A4:3 G4:1.5 A4 C5:6 | G4:9 r:3 | F4:3 E4:1.5 F4 D4:6 | C4:9 r:3')), layer('warm', pad('violas', 0.26, 'A3+C4:12 | G3+C4 | A3+D4:6 G3+B3 | G3+C4:12'))),
], true);
