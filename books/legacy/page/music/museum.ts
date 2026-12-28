// The museum. New: thirty-two slow bars that go round, a little over a minute and a half, and mostly silence. The hum of the cases is in front; this is what the building is thinking of behind it.
//
// All of it is the theme, taken apart: its leap (C G C) one note at a time on the harp, then the step of its third tune on a flute far off, then the fall of its second. Nothing is struck and nothing has a beat to it.
// The low held notes are the ground; `voice` (the winds) and `warm` (the violas) are layers and may be left out.
import { layer, line, pad, rolled, S, tune, type Tune } from './notes.ts';

const still = { rise: 0.8, fall: -0.8 };
export const museum = (): Tune => tune('museum', 240, 12, [
  S(8, still, line('harp', 0.36, 'C4:6 G4 | C5:12 | r | r:6 B4:3 A4 | E4:12 | r | A3:6 E4 | C5:12', { way: 'free' }), pad('basses', 0.24, 'C2:24 r:24 C2:21 r:3 A1:24'), layer('warm', pad('violas', 0.18, 'r:24 | G3+C4:18 r:6 | r:48'))),
  S(8, still, line('harp', 0.36, 'r:12 | r:6 G4:3 F4 | D4:12 | r | F3:6 C4 | A4:9 G4:3 | E4:12 | r', { way: 'free' }), pad('basses', 0.24, 'r:12 | G1:24 r:12 | F1:24 | C2:21 r:3'), layer('voice', line('flute', 0.26, 'r:72 | r:6 G5:3 E5:1.5 F5 | G5:9 r:3'))),
  S(8, still, line('harp', 0.36, 'E3:6 B3 | G4:12 | r | r:6 C5:3 A4 | F4:12 | r | D4:6 A4 | D5:12', { way: 'free' }), pad('basses', 0.24, 'E2:24 r:12 F1:24 r:12 D2:24'), layer('voice', line('recorder', 0.24, 'r:60 | r:3 A4:3 G4:1.5 E4 F4:3 | F4:9 r:3 | r:12')), layer('warm', pad('violas', 0.18, 'r:48 | A3+C4:21 r:27'))),
  S(8, still, line('harp', 0.36, 'r:12 | r:6 B4:3 G4 | D4:12 | r | C3:6 G3 | C4:6 E4 | G4:12 | r', { way: 'free' }), rolled('harp', 0.26, 'r:36 | G2+D3+G3:12 | r:48', { gap: 0.5 }), pad('basses', 0.24, 'G1:36 r:12 | C2:36 r:12'), layer('voice', line('recorder', 0.24, 'r:36 | r:3 C5:2 A4:1 G4:6 | r:48')), layer('warm', pad('violas', 0.18, 'r:60 | G3+E4:27 r:9'))),
], true);
