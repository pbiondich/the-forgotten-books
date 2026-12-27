// The floors of Kelfor Castle and of the Warlord's fortress, out of the data pack, two each: the original's files 124 to 12B. One byte to a square.
//
// What a square is, by its number: 0 to 31 is floor, 32 to 191 stops you, and from 192 on it is floor that means something (a door before you, a chest
// beside you, a trap, a secret way). data/maps/meanings.json has them all, and how each is drawn. A chest is three squares wide and two high.
import { list, named, squares } from '../pack-from-data.ts';
import { GONE } from '../guards.ts';
import type { Spot } from '../state.ts';
import castleOne from '../../data/maps/castle-1.json' with { type: 'json' };
import castleTwo from '../../data/maps/castle-2.json' with { type: 'json' };
import fortressOne from '../../data/maps/fortress-1.json' with { type: 'json' };
import fortressTwo from '../../data/maps/fortress-2.json' with { type: 'json' };

/** `tiles` is square x + y * width, and a few bytes more that the original has behind the last row. `people` has the original's 64 places. */
export interface Floor { width: number; height: number; tiles: Uint8Array; people: readonly Spot[] }
const PEOPLE = 64;
const floor = (m: { width: number; height: number; rows: string[]; trailingBytes: string; people: (number[] | null)[] }): Floor => ({
  width: m.width, height: m.height, tiles: squares([...m.rows, m.trailingBytes]), people: Array.from({ length: PEOPLE }, (_, i) => { const p = m.people[i]; return p ? { x: p[0], y: p[1] } : { x: GONE, y: GONE }; }),
});
/** By the visit's `floor` less 1. */
export const FLOORS: Record<'castle' | 'fortress', readonly [Floor, Floor]> = { castle: [floor(castleOne), floor(castleTwo)], fortress: [floor(fortressOne), floor(fortressTwo)] };
/** Where each of the 42 chests stands (its top left square), by its number: 0 to 28 on the ground floor of the castle, 29 to 41 on its private level. */
export const CHESTS: readonly Spot[] = [...castleOne.chests, ...castleTwo.chests].sort((a, b) => a.number - b.number).map((c) => ({ x: c.x, y: c.y }));
export const UPPER_CHESTS = castleOne.chests.length;
/** Magic Flame and Firebolt go by shorter names here. [CH$(9), CH$(10)] */
export const SPELL_NAMES = list('CH$').slice(9, 11).map(named);
/** The tile the original draws beyond the edge: around the castle, on its private level, and around the fortress, where it is the sea. [SYS 6190] */
export const BEYOND = { castle: castleOne.outsideTile, inside: castleTwo.outsideTile, fortress: fortressOne.outsideTile };
