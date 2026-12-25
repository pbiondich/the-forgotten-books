// How hard the game is. "1988" is the original's own numbers. "Story", the default, is INVENTED: the same rules with the
// grind taken out, set by playing whole games with test/playthrough.ts. Every softened number in the game comes from here.
import * as R from './rules.ts';
import type { State } from './game.ts';

export type Ease = 'story' | '1988';
interface Terms {
  blow: number; // share of a creature's blow that lands
  tomb: number; // and of a tomb creature's
  guard: number; // and of a guard's, who come in crowds
  press: number; // how many guards can get a blow in at once
  aim: number; // the least chance, in 100, that your own blow lands out of doors
  force: number; // times the harm you do in the open, where fights are longest
  kills: number; chests: number; // times the gold found
  meal: number; // share of your full hit points that a meal restores
  room: number; // and a night at an inn
  toll: number; // share of the gold you carry that death takes
  meals: number; // times as long as Seacrest holds out
}
const TERMS: Record<Ease, Terms> = {
  '1988': { blow: 1, guard: 1, tomb: 0.6, press: 4, aim: 0, force: 1, kills: 1, chests: 1, meal: 0, room: 0, toll: 1, meals: 1 },
  story: { blow: 0.5, guard: 0.35, tomb: 0.35, press: 2, aim: 60, force: 1.5, kills: 4, chests: 3, meal: 0.02, room: 1, toll: 0.5, meals: 1.5 },
};
export const easeOf = (s: State): Ease => s.ease ?? 'story';
export const terms = (s: State): Terms => TERMS[easeOf(s)];
/** The most hit points worth counting: a Knight has no limit in the original. */
export const full = (rank: number) => Math.min(R.hpCap(rank), 1000);
/** A share of a number, never less than one unless it was nothing to begin with. */
export const part = (n: number, k: number) => (n > 0 ? Math.max(1, Math.round(n * k)) : n);
