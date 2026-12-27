// How hard the game is. "1988", called Normal in the game, is the original's own numbers, read from its program, and what a new
// game uses. "story", called Casual, is INVENTED. It keeps the original's prices, gold and healing, so a hit point still costs a
// gold piece, and takes out the waiting: fights are over in half the blows for the same harm. It is kinder about death, guards
// and the last road.
import type { State } from './game.ts';

export type Ease = 'story' | '1988';
interface Terms {
  force: number; // times the harm of every blow in an exchange, yours and your foe's alike: twice the harm is half the blows, for the same bill. A blow
                 // you take without striking, and any from a creature of the tombs and dungeons, counts once: you often cannot answer those
  soft: boolean; // whether the fallen keep what they carry, may wake outside the last gate, and may take the last road again
  swift: boolean; // whether a guard who reaches you strikes in the same turn, and from any of the eight squares around you
  press: number; // how many guards can get a blow in at once
  watch: readonly [x: number, y: number]; // how far off a guard notices you, in columns and rows
  zap: number; // Mantor's Mind Zap falls every so many turns
  toll: number; // the hit points it is wise to take to the Conclave
  pace: number; // travel points to a step in a tomb
  meals: number; // times as long as Seacrest holds out
}
const TERMS: Record<Ease, Terms> = {
  '1988': { force: 1, soft: false, swift: true, press: 8, watch: [13, 9], zap: 1, toll: 14000, pace: 5, meals: 1 },
  story: { force: 2, soft: true, swift: false, press: 2, watch: [6, 4], zap: 3, toll: 4000, pace: 2, meals: 1.5 },
};
export const easeOf = (s: State): Ease => s.ease ?? 'story';
export const terms = (s: State): Terms => TERMS[easeOf(s)];
