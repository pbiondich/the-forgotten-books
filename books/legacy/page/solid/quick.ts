// A turn that was only walking is shown by the walk itself. This says which turns are such, and takes them in without waiting for anything.
import type { Event } from '../../src/events.ts';
import type { Game } from '../../src/game.ts';
import type { Noise } from '../noise.ts';
import type { Seen } from '../seen.ts';

/** Nothing here has to be read, answered or watched: a step or a turn, what it cost, its sounds, a guard who moved, a roof that lifts. */
export const plain = (e: readonly Event[]) => e.every((x) => { switch (x.e) { case 'moved': return x.how === 'step'; case 'change': return x.what === 'food'; case 'say': return !!x.told; case 'case': return !x.open; case 'sound': case 'tone': case 'turned': case 'bump': case 'walks': case 'light': case 'roof': return true; default: return false; } });
/** Something has happened that he has to see before he walks on: a meeting, a blow, a door, a question, somebody who speaks. Being told that there is water or rock ahead is not such. */
const AHEAD = new Set(['overworld.tooMuchWater', 'overworld.noMountains']);
export const startles = (e: readonly Event[]) => e.some((x) => !plain([x]) && !(x.e === 'say' && AHEAD.has(x.id)));
export function tell(e: readonly Event[], g: Game, seen: Seen, noise: Noise) { for (const x of e) { if (x.e === 'sound') noise.play(x.id, x.level); else if (x.e === 'tone') noise.tone(x.tone); else if (x.e !== 'say') seen.apply(x, g); } seen.settle(g.s); }
