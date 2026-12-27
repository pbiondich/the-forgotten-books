// Selling what you no longer want: at a fixed price in the arms shops, or by haggling in the buy-back shop. 154:4530, 4620, 6410-6480, 7000-7850.
import type { Game } from '../game.ts';
import { PACK } from '../pack.ts';
import * as R from '../rules.ts';
import type { Turn } from '../turn.ts';
import { armName, leaveCounter, offered, serve } from './counter.ts';

/** Choose what to sell; null for nothing, also from somebody who has nothing. 7800-7835 */
function* whichArm(g: Game, armor: boolean, id: 'town.whatSell' | 'town.whatSellHere'): Turn<number | null> {
  const s = g.s, have = (armor ? R.ARMOR_PLACES : R.WEAPON_PLACES).filter((i) => s.arms[i].kind), said = { what: g.text(armor ? 'town.armorOne' : 'town.weapon') };
  if (!have.length) { g.say(id, said); return null; }
  const i = yield* g.pick(id, said, [{ id: -1, label: PACK.items[0] }, ...have.map((i) => ({ id: i, label: armName(s.arms[i].kind, s.arms[i].quality) }))], -1); return i < 0 ? null : i;
}
/** 7835-7840 */
function* noTransaction(g: Game): Turn { g.sound(26); g.say('town.noTransaction'); yield* leaveCounter(g); }
/** 7600-7620 */
function* sold(g: Game, place: number, gold: number): Turn {
  const s = g.s, arm = PACK.arms[s.arms[place].kind]; g.sound(25); g.say('town.deal', { arm, gold }); g.change('gold', gold); s.arms[place].kind = 0;
  if (s.weapon.slot === place) s.weapon = { slot: null, kind: 0 }; if (s.armor.slot === place) s.armor = { slot: null, kind: 0 }; g.sort(); yield* leaveCounter(g);
}

/** The arms shops pay four fifths of what the buy-back shop would begin from, "exactly". 4530, 6450-6470 */
export function* sellHere(g: Game, armor: boolean): Turn {
  const s = g.s, place = yield* whichArm(g, armor, 'town.whatSellHere'); if (place === null) return yield* noTransaction(g);
  const { kind, quality } = s.arms[place], gold = R.soldToShop(kind, quality, s.hero.charm); if (!(yield* g.yes('town.payExactly', { gold, arm: armName(kind, quality) }, false))) return yield* noTransaction(g); yield* sold(g, place, gold);
}

/** 7000-7120 */
export function* buyBack(g: Game): Turn {
  const s = g.s, name = serve(g, 'buyback'); g.told('town.buyBack', { name }); g.say('town.purchaseUsed'); g.say('town.chooseToSell');
  const what = yield* g.pick('town.select', undefined, [{ id: 0, label: PACK.items[0] }, { id: 1, label: g.text('town.weapons') }, { id: 2, label: g.text('town.armor') }], 0); if (!what) return yield* leaveCounter(g);
  const place = yield* whichArm(g, what === 2, 'town.whatSell'); if (place === null) return yield* noTransaction(g); g.told('town.purchaseUsed'); g.told('town.buyBackShop');
  const { kind, quality } = s.arms[place], gold = yield* haggle(g, R.worthToShop(kind, quality, s.hero.charm), armName(kind, quality)); if (gold === null) yield* leaveCounter(g); else yield* sold(g, place, gold);
}

/** What comes of an offer: a deal, the end, or what you ask instead. */
type Heard = { gold: number } | { gone: true } | { ask: number };
/** The bargaining. Null if nothing comes of it. `worth` is what the shop thinks the thing is worth; `room` what is left to argue about, by which the
 *  shop judges how far off you are. The numbers have the original's names in brackets. 7200-7590 */
function* haggle(g: Game, worth: number, arm: string): Turn<number | null> {
  const d = g.dice; let low = R.firstOffer(d, worth) /* [S5] */, asked = 0 /* [S6] */, last = false /* [S3] */, room = worth / 1.5 /* [S8] */;
  /** The shop says what it gives, and you say yes, or what you want. 7500-7590 */
  function* hear(): Turn<Heard> {
    if (asked > 0) g.say(asked / room > 1.3 && asked / low > 1.4 ? 'town.wayTooHigh' : 'town.tooHigh', { asked });
    if (yield* g.yes(last ? 'town.finalOffer' : 'town.offer', { offer: low, arm }, false)) return { gold: low }; if (last) { g.say('town.dealLater'); return { gone: true }; }
    g.say('town.latestOffer', { offer: low }); if (asked > 0) g.say('town.youAsked', { asked }); const ask = yield* g.amount('town.sellFor', undefined, offered(0)); if (!ask) { g.say('town.seeYouLater'); return { gone: true }; }
    const soft = d.rnd() > 0.5; return ask === room || (ask < room && soft) ? { gold: ask } : { ask };
  }
  const enough = () => { g.say(last ? 'town.dealLater' : 'town.whenSerious'); return null; };

  let h = yield* hear(); if ('gone' in h) return null; if ('gold' in h) return h.gold; const first = h.ask; room *= 1.5;
  if (first / low < 1.5) return first; if (first - room > room - low) return enough();
  asked = first; const gap = first - low; low = R.int(low + (1 + d.rnd() * 5) * Math.min(2, room / gap)); room = gap; if (low >= asked) low = asked - 1;
  for (;;) {
    h = yield* hear(); if ('gone' in h) return null; if ('gold' in h) return h.gold; const now = h.ask;
    const cross = d.rnd() < 0.5; if (now === asked || (now > asked && cross)) return enough(); let down = asked - now; /* [S7] */ d.rnd(); // thrown for somebody who asks the same again, who has just been sent away
    if (down / room < 0.03) down /= 1.3; asked = now; const next = R.int(low + down / 1.2 + (d.rnd() * down) / 1.6), agree = d.rnd() < 0.5; if (next >= asked - 2 && agree) return now;
    if (next >= asked) { last = true; continue; } low = next; if (asked - low < 3) last = true;
  }
}
