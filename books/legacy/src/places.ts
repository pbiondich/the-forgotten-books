// Which module plays which place. A new module takes over from `notYet` here, one line each, and nothing else needs to change.
import type { PlaceModule } from './game.ts';
import { overworld } from './overworld.ts';
import type { Place } from './state.ts';

/** Stands in for a place that is not ported: the hero can only leave, and comes out in the open where the original would put them. */
const notYet: PlaceModule = {
  commands: ['leave'], lowAt: () => 40,
  *arrive(g, from) { if (from === g.s.place) return; g.say('common.notBuilt'); },
  *turn(g, call) { if (call.do !== 'leave') return; if (g.s.place === 'museum') Object.assign(g.s.road, { x: 178, y: 106 }); /* 13A:30003 */ g.go('overworld'); },
};
export const PLACES: Record<Place, PlaceModule> = { overworld, town: notYet, castle: notYet, fortress: notYet, dungeon: notYet, museum: notYet };
