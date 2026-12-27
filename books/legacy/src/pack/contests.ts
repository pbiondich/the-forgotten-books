// The numbers of the games, out of the data pack. data/tables/gaming.json says where in the original each comes from.
import gaming from '../../data/tables/gaming.json' with { type: 'json' };

/** Flip-Flop, by the house's level less 1: ticks between two turns of a bumper less 1, the first of the passes of time (the last is 7), and how often a pass looks at the keys. [16F:140-148] */
export const HOUSE: readonly { interval: number; firstPass: number; loop: number }[] = gaming.flipFlop.speed.levels;
/** What each bucket pays, 1 to 6: times the bet. [16F:117] */
export const PAYS: readonly number[] = gaming.flipFlop.pays.buckets;
const times = gaming.flipFlop.ball.times;
/** When the ball meets each of the eight rows, and when it is down: how far the board's own count has come since it was let go. Counted on the original's code; how much longer the
 *  machine takes over it is estimated, and is one number in tools/make_tables.py (MACHINE_LOAD), from which the tool makes this table. [SYS 20495] */
export const AT_ROW: readonly number[] = times.ticks.rows, FALL: number = times.ticks.down;
/** The same in sixtieths of a second as they go by, for showing it: a little more, because the board stands still while a bumper flashes. */
export const SEEN_AT_ROW: readonly number[] = times.sixtieths.rows, SEEN_DOWN: number = times.sixtieths.down;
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
