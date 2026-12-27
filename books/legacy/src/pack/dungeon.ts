// The three dungeons' maps and the names of what lives there, out of the data pack. Eight levels each, 16 squares by 16, one byte to a square (the
// original's files 11C to 11E, from $2200 on). Beyond the edge you come in again on the other side, where no wall stands.
// What a square is, by its number: 0 is open, 255 a wall. 9 to 15 are things you can see: gas vent, floor hole, slime, trip wire, ceiling hole, chest, box.
// 8 less is the same thing hidden. The original also writes in the upper four bits which beast stands there; here the visit's `beasts` say it.
import { named, squares } from '../pack-from-data.ts';
import one from '../../data/maps/dungeon-1.json' with { type: 'json' };
import two from '../../data/maps/dungeon-2.json' with { type: 'json' };
import three from '../../data/maps/dungeon-3.json' with { type: 'json' };
import creatures from '../../data/tables/dungeon-creatures.json' with { type: 'json' };

export const WIDTH = 16, LEVELS = 8, CELLS = WIDTH * WIDTH;
/** By the dungeon's number less 1: square x + y * 16 + (level - 1) * 256, as in the visit's `changed`. */
export const MAPS = [one, two, three].map((d) => squares(d.levels.flatMap((l) => l.rows)));
/** The twelve beasts, by kind: 0 to 5 on levels 1 to 4, 6 to 11 below. [B$] */
export const BEASTS = creatures.creatures.map((c) => named(c.name));
