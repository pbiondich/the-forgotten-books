// A saved game: the state, and the turn that is waiting for an answer, if one is. Plain text in, plain text out; where it is kept is the
// page's business (Landor's src/saves.ts is to move to shared/ for that, with this book's key from book.json).
//
// The original saved only from its main loop, by writing out all of BASIC's memory. Here a game can be saved at any moment and comes back
// exactly as it was, dice included: guards, creatures and doors too, which the original put back to their beginnings on loading.
import { Game, type Open } from './game.ts';
import { newState, type State } from './state.ts';

export const VERSION = 1;
export interface Saved { v: number; state: State; open?: Open }
export const save = (g: Game): string => JSON.stringify({ v: VERSION, ...g.kept } satisfies Saved);

/** What must be done to a state of an older version to make it one of the next. Adding a field needs nothing here: `complete` gives it the
 *  value of a new game. When a field has to mean something else, raise VERSION (and `v` in state.ts) and put the step here. */
const STEPS: Record<number, (s: any) => any> = {};

/** The fields a state lacks, from a new game's. Lists and visits are taken as they are. */
export function complete<T>(old: any, fresh: T): T {
  if (old === undefined) return fresh; if (old === null || fresh === null || typeof fresh !== 'object' || Array.isArray(fresh)) return old;
  const out: any = { ...old }; for (const [k, v] of Object.entries(fresh as object)) out[k] = complete(old[k], v); return out;
}
/** A game from its text, or null if it is not one of ours or is from a later version than this. */
export function load(text: string): Game | null {
  let raw: any; try { raw = JSON.parse(text); } catch { return null; } if (!raw || typeof raw !== 'object' || typeof raw.v !== 'number' || raw.v > VERSION || !raw.state?.hero) return null;
  let s = raw.state; for (let v = raw.v; v < VERSION; v++) s = STEPS[v]?.(s) ?? s;
  const g = new Game(complete(s, newState('', s.dice ?? 0))); // a game from before the Commodore's generators were here gets them from where its dice stood
  g.s.v = VERSION; if (!raw.open) return g;
  const whole = structuredClone(g.s); try { g.resume(raw.open); return g; } catch { return new Game(whole); } // the rules of that turn have changed: back to before it, and nothing is lost but the question
}
