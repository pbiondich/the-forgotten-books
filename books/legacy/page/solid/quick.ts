// A turn that was only walking is shown by the walk itself. This says which turns are such, and takes them in without waiting for anything.
import type { Event } from '../../src/events.ts';
import type { Game } from '../../src/game.ts';
import type { Noise } from '../noise.ts';
import type { Seen } from '../seen.ts';

/** Nothing here has to be read, answered or watched: a step or a turn, what it cost, its sounds, a guard who moved, a roof that lifts. */
export const plain = (e: readonly Event[]) => e.every((x) => { switch (x.e) { case 'moved': return x.how === 'step'; case 'change': return x.what === 'food'; case 'say': return !!x.told; case 'case': return !x.open; case 'sound': case 'tone': case 'turned': case 'bump': case 'walks': case 'light': case 'roof': case 'arrives': return true; default: return false; } });
/** Something has happened that he has to see before he walks on: a meeting, a blow, a door, a question, somebody who speaks. Being told that there is water or rock ahead is not such. */
const AHEAD = new Set(['overworld.tooMuchWater', 'overworld.noMountains']);
export const startles = (e: readonly Event[]) => e.some((x) => !plain([x]) && !(x.e === 'say' && AHEAD.has(x.id)));
/** How far off each creature is that he can see: along the way he faces as far as sight goes, or beside him. 99 for one he cannot. */
export function inSight(v: Pick<Seen, 'you' | 'beasts' | 'corridor' | 'floor'>): number[] {
  const { x, y, face } = v.you, [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][face], open = (a: number, b: number) => a >= 0 && b >= 0 && a < 16 && b < 16 && v.corridor[(v.floor - 1) * 256 + b * 16 + a] !== 255; let far = 0; while (far < 5 && open(x + dx * (far + 1), y + dy * (far + 1))) far++;
  return v.beasts.map((b) => { if (!b) return 99; const a = (b.x - x) * dx + (b.y - y) * dy, side = Math.abs((b.x - x) * dy) + Math.abs((b.y - y) * dx); return open(b.x, b.y) && ((side === 0 && a > 0 && a <= far) || Math.abs(b.x - x) + Math.abs(b.y - y) === 1) ? Math.abs(a) + side : 99; });
}
/** One has come into sight, or nearer. Below ground that stops whoever walks with a key held down: seeing it and deciding is what one is there for. */
export const nearer = (was: readonly number[], is: readonly number[]) => is.some((d, i) => d < (was[i] ?? 99));
const CHASE = /^town\.(attacked|blow|guardMissed)$/;
/** Nothing but a step and the blows of guards who run beside him: in a chase that is told while he runs on. */
export const chase = (e: readonly Event[]) => e.some((x) => x.e === 'attacked') && e.every((x) => plain([x]) || (x.e === 'say' && CHASE.test(x.id)) || (x.e === 'attacked' && x.by === 'guard') || (x.e === 'change' && x.what === 'hp'));
export function tell(e: readonly Event[], g: Game, seen: Seen, noise: Noise) { for (const x of e) { if (x.e === 'sound') noise.play(x.id, x.level); else if (x.e === 'tone') noise.tone(x.tone); else if (x.e !== 'say') seen.apply(x, g); } seen.settle(g.s); }
