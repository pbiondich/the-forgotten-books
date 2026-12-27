// Stand-ins for the castle and the fortress, which are not ported yet, so that one game can be played from a new hero to the ending: test/whole-game.test.ts and `npm run play -- whole`.
//
// REAL in such a game: the museum, the open country, the towns, the dungeons, the contests, the people of the story, the ending. STANDING IN: the castle but for its three side rooms, and the
// fortress. They have no map, no guards and no Warlord; they give what the place would give and take some blows for it. They go when castle.ts is there, with `castle` in campaign.ts.
import type { Game, PlaceModule } from '../src/game.ts'; import { PLACES } from '../src/places.ts'; import { EXHIBIT, ITEM } from '../src/state.ts'; import { baron, casandra, wizard } from '../src/story.ts'; import type { Turn } from '../src/turn.ts';

const ask = function* (g: Game, ids: number[]): Turn<number> { return yield* g.pick('common.chooseAbove', undefined, ids.map((id) => ({ id, label: String(id) })), ids[0]); };
/** What the way there costs in blows: a share of what the hero can take, never his life. */
const hardship = (g: Game, share: number) => { const h = g.s.hero; g.put('hp', Math.max(5, h.hp - h.maxHp * share * (0.5 + g.dice.rnd()))); };

/** The three rooms by their tiles, and 0 for a round of the halls. */
const castle: PlaceModule = {
  commands: ['leave', 'speak'], lowAt: () => 30, *arrive() {},
  *turn(g, call) {
    const s = g.s, y = s.story, need = (item: number, when: boolean) => { if (when && !s.items[item]) g.give(item); }; if (call.do === 'leave') return void g.go('overworld'); if (call.do !== 'speak') return; const tile = yield* ask(g, [0, 210, 204, 211]);
    if (tile === 210) yield* wizard(g); if (tile === 204) yield* baron(g); if (tile === 211) yield* casandra(g);
    if (!tile) { hardship(g, 0.4); need(ITEM.tulip, y.exhibits[EXHIBIT.fountain] > 0 && !y.learned[EXHIBIT.fountain]); need(ITEM.sceptor, y.accepted && !s.items[ITEM.magicIce]); need(ITEM.turquoiseCoin, y.exhibits[EXHIBIT.guardian] === 0); }
  },
};
/** In, past the Warlord, and out with the scroll [122:7220, 1850]. */
const fortress: PlaceModule = { commands: ['take'], lowAt: () => 505, *arrive() {}, *turn(g) { hardship(g, 0.6); g.give(ITEM.guardJewel, -g.s.items[ITEM.guardJewel]); g.give(ITEM.compendium, 1 - g.s.items[ITEM.compendium]); g.s.story.guardians = 4; g.tell({ e: 'scene', id: 'explosion' }); g.go('overworld'); } };
/** Puts them in; gives back what takes them out again. */
export function standIn(): () => void { const was = { castle: PLACES.castle, fortress: PLACES.fortress }; Object.assign(PLACES, { castle, fortress }); return () => { Object.assign(PLACES, was); }; }
