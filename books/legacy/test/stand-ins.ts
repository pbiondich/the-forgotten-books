// Stand-ins for the places that are not ported yet, so that one game can be played from a new hero to the ending: test/whole-game.test.ts and `npm run play -- whole`.
//
// REAL in such a game: the museum, the open country, the four contests, the people of the story, the ending. STANDING IN: everything else that happens in towns, the castle, the fortress
// and the dungeons. A stand-in has no map, no guards and no beasts; it gives what the place would give, by the original's prices where src/rules.ts has them, and takes some blows for it.
// Each one goes when its module is there: leave it out of `standIn`, and teach the bot (campaign.ts) to walk there instead.
import { blackjack } from '../src/contests/blackjack.ts'; import { flipflop } from '../src/contests/flipflop.ts'; import { stadium } from '../src/contests/stadium.ts'; import type { Game, PlaceModule } from '../src/game.ts'; import { leaveRaft } from '../src/land.ts'; import { PACK } from '../src/pack.ts'; import { PLACES } from '../src/places.ts';
import * as R from '../src/rules.ts'; import { EXHIBIT, ITEM, type Place, type TownVisit } from '../src/state.ts'; import { baron, casandra, guardians, wizard } from '../src/story.ts'; import type { Turn } from '../src/turn.ts';
import table from '../data/tables/towns.json' with { type: 'json' };

const houses = (town: number): string[] => table.towns[town].houses;
/** What can be asked for in a town. */
export const COUNTER = { cure: 0, food: 1, arms: 2, coin: 3, raft: 4, guardians: 5, blackjack: 6, flipflop: 7, school: 8, gear: 9 } as const;
/** What the bot may ask for here: only what the town has. */
export function counters(g: Game): number[] {
  const id = g.s.town!.id, has = (h: string) => houses(id).includes(h), n = g.s.story.guardians, out: number[] = [COUNTER.coin]; if (has('healer')) { out.push(COUNTER.cure); if ((n === 1 && id === 11) || (n > 1 && n !== 3 && g.s.items[ITEM.guardJewel] >= 4)) out.push(COUNTER.guardians); } // 154:5450-5490
  if (has('food')) out.push(COUNTER.food); if (has('travel')) out.push(COUNTER.gear); if (has('weapons')) out.push(COUNTER.arms); if (id === 2 || id === 11) out.push(COUNTER.raft); if (has('blackjack')) out.push(COUNTER.blackjack); if (has('flip-flop')) out.push(COUNTER.flipflop); if (has('training')) out.push(COUNTER.school); return out;
}
const ask = function* (g: Game, ids: number[]): Turn<number> { return yield* g.pick('common.chooseAbove', undefined, ids.map((id) => ({ id, label: String(id) })), ids[0]); };
const pay = (g: Game, gold: number) => { if (g.s.hero.gold < gold) return false; g.change('gold', -gold); return true; };
/** What the way there costs in blows: a share of what the hero can take, never his life. */
const hardship = (g: Game, share: number) => { const h = g.s.hero; g.put('hp', Math.max(5, h.hp - h.maxHp * share * (0.5 + g.dice.rnd()))); };

const town: PlaceModule = {
  commands: ['leave', 'speak'], lowAt: () => 25,
  *arrive(g, _from, how) { g.s.town = { id: how.which ?? 0, x: 0, y: 0, alarm: false, guards: [], acting: 0, guardsLeft: 0, close: 0, indoors: false, changed: {}, opened: [], stock: [], cell: false, theft: 0, mailOnArrival: null, fortunes: 0, taken: { food: 0, bank: 0, weapons: 0, armor: 0, other: 0, mint: false }, lenderWaits: false } as Partial<TownVisit> as TownVisit; g.s.hero.gold = Math.floor(g.s.hero.gold); },
  *turn(g, call) {
    const s = g.s, h = s.hero, id = s.town!.id; if (call.do === 'leave') return void g.go('overworld'); if (call.do !== 'speak') return; const what = yield* ask(g, counters(g));
    if (what === COUNTER.cure) { if (h.hp < h.maxHp && pay(g, R.curePrice(h.hp, h.maxHp, 1))) g.put('hp', h.maxHp); if (pay(g, R.herbPrice(h.maxHp, 1))) g.give(ITEM.herbs); }
    if (what === COUNTER.food) { const days = Math.min(Math.ceil(120 - h.food), Math.floor(h.gold / 2 / R.foodPrice(h.charm))); if (days > 0 && pay(g, Math.ceil(days * R.foodPrice(h.charm)))) g.change('food', days); }
    if (what === COUNTER.arms) for (const armor of [false, true]) { const best = R.bestInStock(armor, s.turns), place = armor ? 7 : 4; for (let kind = Math.min(armor ? 13 : 8, best.kind); kind >= (armor ? 10 : 1); kind--) if (!s.arms.some((a) => (armor ? a.kind > 8 : a.kind < 9) && a.kind >= kind) && R.askedFor(kind, 1) <= h.gold * 0.7) { pay(g, R.askedFor(kind, 1)); g.stow(place, kind, 1); const slot = s.arms.findIndex((a) => a.kind === kind); s[armor ? 'armor' : 'weapon'] = { slot, kind }; break; } }
    if (what === COUNTER.coin) { const coin = g.nextCoin(); if (coin) { let price = R.coinPrice(g.dice, h.level); if (price > h.gold) price = Math.floor(price / 2); g.offerCoin(coin); if (pay(g, price)) { g.nextCoin(); g.give(coin); } } } // 154:9000
    if (what === COUNTER.raft && pay(g, 298)) { if (id === 11) leaveRaft(s.road.rafts, 176, 68); else { leaveRaft(s.road.rafts, 132, 140); s.road.raftsBought++; } } // 154:5230-5240
    if (what === COUNTER.gear && !s.items[ITEM.climbingGear] && pay(g, R.climbingPrice(1))) g.give(ITEM.climbingGear); // 154:5270
    if (what === COUNTER.guardians) yield* guardians(g); if (what === COUNTER.school) yield* stadium(g, id === 2 || id === 9 ? 'weapon' : 'armor');
    if (what === COUNTER.blackjack || what === COUNTER.flipflop) { const closed = yield* (what === COUNTER.blackjack ? blackjack : flipflop)(g); if (closed) { hardship(g, 0.3); g.go('overworld'); } } // the guards are after him, and he gets away
  },
};
/** The three rooms by their tiles, and 0 for a round of the halls. */
const castle: PlaceModule = {
  commands: ['leave', 'speak'], lowAt: () => 30, *arrive() {},
  *turn(g, call) {
    const s = g.s, y = s.story, need = (item: number, when: boolean) => { if (when && !s.items[item]) g.give(item); }; if (call.do === 'leave') return void g.go(s.place === 'fortress' ? 'overworld' : 'overworld'); if (call.do !== 'speak') return; const tile = yield* ask(g, [0, 210, 204, 211]);
    if (tile === 210) yield* wizard(g); if (tile === 204) yield* baron(g); if (tile === 211) yield* casandra(g);
    if (!tile) { hardship(g, 0.4); need(ITEM.tulip, y.exhibits[EXHIBIT.fountain] > 0 && !y.learned[EXHIBIT.fountain]); need(ITEM.sceptor, y.accepted && !s.items[ITEM.magicIce]); need(ITEM.turquoiseCoin, y.exhibits[EXHIBIT.guardian] === 0); }
  },
};
/** In, past the Warlord, and out with the scroll [122:7220, 1850]. */
const fortress: PlaceModule = { commands: ['take'], lowAt: () => 505, *arrive() {}, *turn(g) { hardship(g, 0.6); g.give(ITEM.guardJewel, -g.s.items[ITEM.guardJewel]); g.give(ITEM.compendium, 1 - g.s.items[ITEM.compendium]); g.s.story.guardians = 4; g.tell({ e: 'scene', id: 'explosion' }); g.go('overworld'); } };
/** Down and up again with what lies at the bottom [118:3100-3400]. Which dungeon it is, is kept where the real one keeps it. */
const dungeon: PlaceModule = {
  commands: ['climb'], lowAt: () => 50,
  *arrive(g, _from, how) { const id = (how.which ?? 1) as 1 | 2 | 3; g.s.story.beenBelow = true; g.s.dungeon = { id, level: 1, x: 0, y: 0, facing: 0, here: 0, changed: {}, beasts: Array(8).fill(null), close: 0, confused: 0, befuddled: 0, strong: 0, richAt: 0 }; },
  *turn(g) {
    const s = g.s, id = s.dungeon!.id, y = s.story; for (let level = 1; level < 9; level++) { hardship(g, 0.06); g.change('gold', R.chestGold(g.dice, id, level)); }
    if (id === 1) { if (!s.items[ITEM.magicIce] && !s.items[ITEM.crown]) g.give(ITEM.crown); if (!s.items[ITEM.sapphireCoin]) g.give(ITEM.sapphireCoin); y.learned[EXHIBIT.pirates] = true; } if (id === 2) y.learned[EXHIBIT.knights] = true; if (id === 3) { g.give(ITEM.guardJewel, 4 - s.items[ITEM.guardJewel]); y.learned[EXHIBIT.jewels] = true; }
    if (s.hero.strength < R.dungeonStrength(id)) g.put('strength', R.dungeonStrength(id)); g.go(id === 1 ? 'overworld' : 'museum');
  },
};
/** Puts them in for the places named; gives back what takes them out again. */
export function standIn(places: Place[] = ['town', 'castle', 'fortress', 'dungeon']): () => void { const was = { ...PLACES }, all: Partial<Record<Place, PlaceModule>> = { town, castle, fortress, dungeon }; for (const p of places) PLACES[p] = all[p]!; return () => { Object.assign(PLACES, was); }; }
/** Where each town's door is, by its number. */
export const doorOf = (town: number) => ({ x: PACK.townSquares[town][0], y: PACK.townSquares[town][1] });
