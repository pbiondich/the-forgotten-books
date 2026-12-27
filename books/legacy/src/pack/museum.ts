// The museum's own map, out of the data pack: 24 squares by 32, one byte to a square (the original's file 13B, from $8100 on).
// What a square is, by its number: under 128 you can stand on it. 1 to 4 and those with 3 as the last digit in hexadecimal are near a torch, 8 and 9
// are where the light ends, 16 to 79 lie along a lit case, 64 to 79 are right before a display, 115 is the spot before a door to the outside. From 128
// on it stops you: walls, 129 the doors without a knob, 224 and up the displays. The rules go by these numbers; data/maps/meanings.json has them all.
import { squares } from '../pack-from-data.ts';
import museum from '../../data/maps/museum.json' with { type: 'json' };

export const WIDTH = 24, HEIGHT = 32;
export const MAP = squares(museum.rows);
