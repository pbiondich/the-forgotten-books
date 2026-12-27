// The one source of chance. Everything random in the game asks here, and where the dice stand is part of the state
// (`state.dice`), so a game that is saved, loaded or played again with the same calls comes out the same.
//
// THE RULE FOR EVERY MODULE: throw the dice in the order and number the BASIC does. BASIC works out every part of a
// line, so `IF A AND RND(1)<.5` throws even when A is false. Kept that way, a ported rule can be run beside the
// original's own lines on the same dice (test/original/beside.ts), and any slip shows.

export interface Dice {
  /** From 0 up to but not including 1, as the original's RND. */
  rnd(): number;
}
/** A byte, 0 to 255, as the original's machine code draws them. */
export const byte = (d: Dice) => Math.floor(d.rnd() * 256);
/** 0 to n - 1, each as likely as the next. */
export const below = (d: Dice, n: number) => Math.floor(d.rnd() * n);

/** Dice whose place is kept in the state (mulberry32: every start gives a different run of four thousand million throws). */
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
