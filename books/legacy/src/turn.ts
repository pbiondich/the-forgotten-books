// How the game asks, and how a turn is written.
//
// A turn is a generator: it reads from top to bottom like the original's program, and where the original stops to ask something, it says
// `yield*`. The game (game.ts) runs it, hands each question to whoever plays, and goes on with the answer. Nothing half done is ever
// saved: a save made while a question is open holds the state from before the turn, what was called and the answers so far, and is played
// again on loading (save.ts). So a turn may use local variables freely, but must take every chance from the dice and keep nothing outside
// the state.
import type { Dir, Place } from './state.ts';
import type { WordId } from './words.ts';

export interface Choice { label: string; id: number; price?: number; count?: number }
/** `usual` is where the original's cursor stood: what pressing the button at once would choose. */
export type Question =
  | { ask: 'yes'; id: WordId; text: string; usual: boolean }
  | { ask: 'way'; id: WordId; text: string }
  | { ask: 'pick'; id: WordId; text: string; choices: Choice[]; usual: number } // answered with a choice's id
  | { ask: 'amount'; id: WordId; text: string; most: number } // a whole number from 0. `most` is what the original offered first; it is not a limit unless the rule says so afterwards
  | { ask: 'contest'; id: WordId; text: string; contest: 'flipflop' | 'stadium'; seed: number; terms: Record<string, number> }; // played by hand on the page: docs/port-map.md, "Contests"
export type Answer = boolean | number | Record<string, number>;
export type Turn<T = void> = Generator<Question, T, Answer>;

/** Whether an answer can be an answer to a question. Anything else is refused and the question stands. */
export function fits(q: Question, a: Answer): boolean {
  switch (q.ask) {
    case 'yes': return typeof a === 'boolean';
    case 'way': return typeof a === 'number' && [0, 1, 2, 3].includes(a);
    case 'pick': return typeof a === 'number' && q.choices.some((c) => c.id === a);
    case 'amount': return typeof a === 'number' && Number.isInteger(a) && a >= 0 && a <= 65535;
    case 'contest': return typeof a === 'object' && a !== null && Object.values(a).every((v) => typeof v === 'number');
  }
}

/** Thrown to stop a turn at once, however deep in it. The original does it by forgetting where it came from (SYS 980) and going to its main
 *  loop; what the loop would do next (creatures, hunger) does not happen. */
export class Enough extends Error { constructor() { super('the turn ends'); } }
/** Thrown to go somewhere else: the original loads the other place's program there and never comes back. `how` is for the place that is gone to. */
export class Elsewhere extends Error { to: Place; how?: Arrival; constructor(to: Place, how?: Arrival) { super(`to the ${to}`); this.to = to; this.how = how; } }
/** What a place is told on arrival. */
export interface Arrival { which?: number; }

/** What the player can call for. The first letter is the original's key. `move` goes by itself, and is not a command. */
export type Command = 'armor' | 'climb' | 'disembark' | 'fight' | 'hold' | 'leave' | 'magic' | 'open' | 'pass' | 'rob' | 'speak' | 'take' | 'use' | 'weapon' | 'xamine';
export type Call = { do: 'move'; way: Dir } | { do: Command } | { do: 'arrive'; at: Place; how?: Arrival };
/** The original's numbers for the commands [CM]. Three have no part here, because they belong to the page: end (3, save), gamespeed (5) and inventory (7). */
export const COMMANDS: Record<Command, number> = { armor: 0, climb: 1, disembark: 2, fight: 4, hold: 6, leave: 8, magic: 9, open: 10, pass: 11, rob: 12, speak: 13, take: 14, use: 15, weapon: 17, xamine: 18 };
