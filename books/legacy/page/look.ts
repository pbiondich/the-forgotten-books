// What a way of drawing the game is, so that a second one can stand beside the original's: the solid world that comes later. The page keeps one of them, tells it
// what is seen and how far along a movement is, and shows what it gives back. It decides nothing and remembers nothing that matters.
import type { Seen } from './seen.ts';
/** What is moving just now. All of it is taken away with less motion. */
export interface Motion {
  /** Sixtieths of a second since the page opened: water, flames and glass go by it. */ clock: number;
  /** Sixtieths since the corridor was last drawn anew; its torches begin again with it. */ since: number;
  /** How far the last step has come, 0 to 1, and which way it went: the ground slides along under the hero. */ step: number; dx: number; dy: number; /** The same for the guards that moved with him, by number. */ guards: Map<number, [number, number]>;
  /** Dots by which a card is pushed aside in a fight. */ card: [number, number]; /** The same for the hero, where he is seen close by. */ hero: [number, number]; /** How much of the card is left as it falls, 0 to 1. */ fall: number;
  /** How far a case has opened, 0 to 1: its flecks settle into the picture. */ reveal: number; /** How many times as large the picture stands as you go into it. */ gate: number;
  calm: boolean;
}
export const STILL: Motion = { clock: 0, since: 0, step: 1, dx: 0, dy: 0, guards: new Map(), card: [0, 0], hero: [0, 0], fall: 1, reveal: 1, gate: 1, calm: true };
export interface Look { /** Draw what is seen; the picture's size in dots comes back with it. */ draw(v: Seen, m: Motion): { w: number; h: number; dots: Uint8Array }; /** The square of the map under a dot of the picture, or null where that means nothing. */ under(v: Seen, x: number, y: number): { x: number; y: number } | null }
