// Stands in for a place that is not ported: the hero can only leave, and comes out where the original would put them. The file goes when the
// last place is there.
import type { PlaceModule } from './game.ts';
export const notYet: PlaceModule = {
  commands: ['leave'], lowAt: () => 40,
  *arrive(g, from) { if (from !== g.s.place) g.say('common.notBuilt'); },
  *turn(g, call) { if (call.do !== 'leave') return; if (g.s.place === 'museum') Object.assign(g.s.road, { x: 178, y: 106 }); /* 13A:30003 */ g.go('overworld'); },
};
