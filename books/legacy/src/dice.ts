// The one source of chance. Everything random in the game asks here, and where the dice stand is part of the state, so a game that
// is saved, loaded or played again with the same calls comes out the same.
//
// There are two kinds. `g.dice` are the Commodore's own two generators, for everything but the gaming houses: `rnd()` is BASIC's
// RND(1), `byte(d)` the machine code's. `g.fair` are truly even dice, for the gaming houses, which ask through contests/chance.ts.
//
// THE RULE FOR EVERY MODULE: throw the dice in the order and number the BASIC does. BASIC works out every part of a
// line, so `IF A AND RND(1)<.5` throws even when A is false. Kept that way, a ported rule can be run beside the
// original's own lines on the same dice (test/original/beside.ts), and any slip shows.
import { fromTimer, next, smallFrom, smallNext, startedBy, TIMER, valueOf, type Seed, type Small } from './commodore.ts';

export interface Dice {
  /** From 0 up to 1, as the original's RND(1). */
  rnd(): number;
  /** RND(0), which looks at a timer, and from which RND(1) then goes on. Dice that have none throw as ever. */
  rndZero?(): number;
  /** The machine code's number, 0 to 255. Ask through `byte` below. */
  byte?(carry?: number): number;
  /** The machine code begins its numbers again from the clock. Ask through `restart` below. */
  restart?(): void;
}
/** A byte, 0 to 255, as the original's machine code draws them [$03A6]. `carry` is the processor's carry where it asks, 0 or 1, which has a part in the number; left out, it is the one the last draw left. */
export const byte = (d: Dice, carry?: number) => (d.byte ? d.byte(carry) : Math.floor(d.rnd() * 256));
/** Where the original's machine code calls $0396: before it stocks the shelves [SYS 6223] and when it counts the people of a place [SYS 6154]. */
export const restart = (d: Dice) => d.restart?.();
/** The original's RND(0). */
export const rndZero = (d: Dice) => (d.rndZero ? d.rndZero() : d.rnd());
/** 0 to n - 1, each as likely as the next. */
export const below = (d: Dice, n: number) => Math.floor(d.rnd() * n);

/** Where the Commodore's generators stand. `clock` is where the readings of its clock and timer come from: on the real machine those were moved on by how long the
 *  player took, which no rule can know, so each reading is an even throw, from dice of its own. */
export interface Commodore { basic: Seed; small: Small; clock: number }
/** Both generators for a new hero. The original begins BASIC's with RND(-TI), TI being the sixtieths of a second since the machine was switched on, up to a day [116:4030]:
 *  so every sequence that can come up here could have come up there. */
export function commodore(seed: number): Commodore { const s = { dice: seed >>> 0 }, d = new StateDice(s); return { basic: startedBy(1 + below(d, 5183999)), small: smallFrom(below(d, 256)), clock: newSeed(d) }; }
/** A number to begin a new game with, from true chance. The only place where any is used. */
export const chance = () => globalThis.crypto.getRandomValues(new Uint32Array(1))[0];

/** The Commodore's two generators, with their place in the state. */
export class CommodoreDice implements Dice {
  s: { commodore: Commodore }; constructor(s: { commodore: Commodore }) { this.s = s; }
  rnd() { return valueOf((this.s.commodore.basic = next(this.s.commodore.basic))); }
  rndZero() { return valueOf((this.s.commodore.basic = fromTimer(this.clock(TIMER)))); }
  byte(carry?: number) { const c = this.s.commodore; return (c.small = smallNext(c.small, carry ?? c.small[3]))[0]; }
  restart() { this.s.commodore.small = smallFrom(this.clock(256)); }
  private clock(n: number) { const at = { dice: this.s.commodore.clock }, seen = below(new StateDice(at), n); this.s.commodore.clock = at.dice; return seen; }
}
/** Even dice whose place is kept in the state (mulberry32: every start gives a different run of four thousand million throws). */
export class StateDice implements Dice {
  s: { dice: number }; constructor(s: { dice: number }) { this.s = s; }
  rnd() {
    this.s.dice = (this.s.dice + 0x6d2b79f5) >>> 0; let t = this.s.dice;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}
/** Dice from a list, for tests. Running out is an error, so a test also says how many throws a rule takes. */
export class ListDice implements Dice {
  list: number[]; at = 0; constructor(...list: number[]) { this.list = list; }
  rnd() { if (this.at >= this.list.length) throw new Error(`a throw too many (${this.at} given)`); return this.list[this.at++]; }
}
/** A start for the dice of a contest that is played by hand (docs/port-map.md, "Contests played by hand"). It costs one throw. */
export const newSeed = (d: Dice) => Math.floor(d.rnd() * 4294967296);
