// What every counter in a town has in common: the name over the door, paying, being short of it, robbing, and the merchant who offers a museum
// coin as you leave. 154:6000-6660, 9000-9090.
import type { Game } from '../game.ts';
import { PACK } from '../pack.ts';
import type { Shop } from '../pack/town.ts';
import * as R from '../rules.ts';
import { ITEM, type TownVisit } from '../state.ts';
import type { Turn } from '../turn.ts';
import { packOf } from './ground.ts';

/** Who stands behind a counter, by the tile you stand on when you speak or rob [154:4000-4120]. 211 is only the place by the jail's door. */
export const COUNTER = { weapons: 200, armor: 201, travel: 202, food: 203, buyback: 204, magic: 205, healer: 206, bank: 207, lender: 208, mint: 210, fortune: 212, school: 213, blackjack: 214, jailer: 215, flipflop: 216 } as const;
export type Counter = keyof typeof COUNTER;
/** Which name over the door is whose. The bank, the lender, the mint and the jailer have none. */
const NAMED: Partial<Record<Counter, Shop>> = { weapons: 'weapons', armor: 'armor', travel: 'travel', food: 'food', buyback: 'buyback', magic: 'magic', healer: 'healer', fortune: 'fortune', school: 'training', blackjack: 'casino', flipflop: 'casino' };

export const here = (g: Game): TownVisit => g.s.town!;
/** Somebody turns to you. Returns the name over the door. */
export function serve(g: Game, at: Counter): string { const shop = NAMED[at], name = shop ? packOf(here(g)).names[shop] : ''; g.tell({ e: 'counter', at, name }); return name; }
/** Up or down with the alarm. */
export function alarm(g: Game, on: boolean) { const v = here(g); if (v.alarm === on) return; v.alarm = on; g.tell({ e: 'alarm', on }); }
/** Fractions of gold do not last in a town: they are dropped each time the original writes the gold down again. 910 */
export const roundGold = (g: Game) => g.put('gold', R.int(g.s.hero.gold));
/** The largest number the original offers when it asks how many or how much: never none, but then the largest it knows. [SYS 49257] */
export const offered = (n: number) => (n >= 1 ? Math.min(32767, R.int(n)) : 32767);

/** Done at a counter. 6200-6205 */
export function* leaveCounter(g: Game): Turn { roundGold(g); g.sort(); yield* coinSeller(g); }
/** Not often, the merchant has a museum coin to sell. Somebody who has not got the price is asked for half of it. 9000-9090 */
function* coinSeller(g: Game): Turn {
  const s = g.s, v = here(g), rare = g.dice.rnd() <= 0.045; if (!rare || v.alarm || v.theft > 0) return;
  let price = R.coinPrice(g.dice, s.hero.level); if (price > s.hero.gold) price = R.int(price / 2); const coin = g.nextCoin(); if (!coin) return;
  g.sound(21); if (!(yield* g.yes('town.museumCoin', { price }))) return g.offerCoin(coin);
  if (s.hero.gold < price) { shortOnGold(g); return g.offerCoin(coin); }
  g.say(coin === ITEM.amethystCoin ? 'town.gotCoinAn' : 'town.gotCoin', { coin: PACK.items[coin] }); g.give(coin); g.sound(25); g.change('gold', -price); roundGold(g);
}
/** 6130 */
function shortOnGold(g: Game) { g.say('town.shortOnGold'); g.sound(26); }
/** You asked for more than you have. The business is over. 6120 */
export function* tooDear(g: Game): Turn { shortOnGold(g); yield* leaveCounter(g); }
/** Whether there is gold for it. If not, that has been said, and the business is over: the caller only returns. 6100 */
export function* canPay(g: Game, price: number): Turn<boolean> { if (price <= g.s.hero.gold) return true; yield* tooDear(g); return false; }
/** How many to buy, paid for at once. Null if none, and then the business is over. `most` keeps its fraction: below 1 there is nothing to ask. 6150-6180 */
export function* howMany(g: Game, thing: string, price: number, most: number): Turn<number | null> {
  if (most < 1) { yield* tooDear(g); return null; } const n = yield* g.amount('town.howMany', { thing }, offered(most)); if (!n) { yield* gotNothing(g, false); return null; }
  if (n * price > g.s.hero.gold) { yield* tooDear(g); return null; } g.change('gold', -n * price); return n;
}
/** 6300-6320 */
export function* gotNothing(g: Game, robbing: boolean): Turn { g.say(robbing ? 'town.nothingTaken' : 'town.nothingBought'); g.sound(26); yield* leaveCounter(g); }
/** 6400-6404 */
export function* got(g: Game, thing: string, robbing: boolean): Turn { g.say(robbing ? 'town.stolen' : 'town.bought', { thing }); if (!robbing) g.sound(25); yield* leaveCounter(g); }
/** More than anybody can carry: the gold comes back. 6480 */
export function tooMany(g: Game, gold: number) { g.say('town.tooMany'); g.sound(26); g.change('gold', gold); }
/** A merchant lets himself be robbed only once the alarm is up, or while a killing is not found out yet. If not, that has been said, and it is over. 6560-6565 */
export function* mayRob(g: Game): Turn<boolean> { const v = here(g); if (v.alarm || v.theft > 0) return true; g.say('town.mayNotRob'); yield* leaveCounter(g); return false; }
/** 6600 */
export function* outOfReach(g: Game): Turn { g.say('town.outOfReach'); yield* leaveCounter(g); }
/** A quality and a name, as the shops say it. */
export const armName = (kind: number, quality: number) => `${PACK.qualities[quality]} ${PACK.arms[kind]}`;
