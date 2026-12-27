// Where the four contests get their chance, and the one place to change it. Paul's decision (docs/decisions.md): in the gaming houses truly random numbers, in the original's ranges, while
// everywhere else the Commodore's own generators are used (`g.dice`). No file in this folder asks `g.dice` for anything: every throw goes through `fair`, and what is inside a board or an
// arena through `machine`. test/contests.test.ts holds them to it.
import { StateDice, newSeed, type Dice } from '../dice.ts';
import type { Game } from '../game.ts';

/** The dice of the table: even ones, with a place of their own in the state (`state.dice`). They never touch the Commodore's, so a game of cards moves nothing on outside. */
export const fair = (g: Game): Dice => g.fair;
/** A start for a contest that is played by hand, from the same source. */
export const seedOf = (g: Game) => newSeed(fair(g));
/** The even source inside such a contest, whose place can be read off and gone on from. It must stay as it is whatever `StateDice` becomes, or a page and a saved question no longer agree. */
export const machine = (seed: number): { dice: Dice; at: { dice: number } } => { const at = { dice: seed }; return { dice: new StateDice(at), at }; };
