// The numbers of the games, out of the data pack. data/tables/gaming.json says where in the original each comes from.
import gaming from '../../data/tables/gaming.json' with { type: 'json' };

/** Flip-Flop, by the house's level less 1: ticks between two turns of a bumper less 1, the first of the passes of time (the last is 7), and how often a pass looks at the keys. [16F:140-148] */
export const HOUSE: readonly { interval: number; firstPass: number; loop: number }[] = gaming.flipFlop.speed.levels;
/** What each bucket pays, 1 to 6: times the bet. [16F:117] */
export const PAYS: readonly number[] = gaming.flipFlop.pays.buckets;
/** Stones: the chance in 100 that among so many covered dice there are at least so many more of a value. Five to a row, in one run as the original has them. [177:9080, 10040] */
export const ODDS: readonly number[] = gaming.stones.odds.table.flat();

const engine = gaming.training.engine;
/** The stadium's machine, by its level: 0 is practice. The fields are explained in the table itself. [file 173, $7E92 and $7EE2] */
export const SPEEDS: readonly (typeof engine.levels)[number][] = engine.levels;
/** Where bolts and arrows start and how they go, in 256ths of a dot, by the side a bolt comes from or an arrow flies to: up, right, down, left. [file 173, $7D70 to $7DC9] */
export const PATHS = engine.paths;
/** The 22 shapes that move, a row of 24 dots to a number, the leftmost dot highest: which dots are not see-through. Which shapes touch decides whether an arrow has
 *  hit. The dots come in pairs, two bits to a colour, and a pair is seen as soon as one of its bits is set. [file 176] */
export const SHAPES: readonly (readonly number[])[] = engine.shapes.map((s) => s.match(/.{6}/g)!.map((row) => { const n = parseInt(row, 16); return n | ((n & 0xaaaaaa) >> 1) | ((n & 0x555555) << 1); }));
