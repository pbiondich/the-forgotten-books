// While one program is compared with the original, the others must stand still: what is compared ends where the original loads another program, and
// a place that is ported would go on from there. test/overworld.test.ts and test/museum.test.ts use this; so can every module's.
import { PLACES } from '../../src/places.ts'; import type { PlaceModule } from '../../src/game.ts'; import type { Place } from '../../src/state.ts';
/** Every place but this one becomes an empty one, whose only command, `leave`, goes to this one. Gives back what puts them right again. */
export function still(here: Place): () => void {
  const was = { ...PLACES }, empty: PlaceModule = { commands: ['leave'], lowAt: () => 0, *arrive() {}, *turn(g) { g.go(here); } }; for (const p of Object.keys(PLACES) as Place[]) if (PLACES[p] !== PLACES[here]) PLACES[p] = empty;
  return () => { Object.assign(PLACES, was); };
}
