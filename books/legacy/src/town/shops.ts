// What the shops of a town sell and do: food (and the letters), weapons and armour, magic, rafts and climbing gear, the healer, the fortune
// teller. 154:4300-4990, 5200-5490, 8500-8580. The money houses are in money.ts, the buy-back shop in buyback.ts.
import type { Game } from '../game.ts';
import { leaveRaft } from '../land.ts';
import { PACK } from '../pack.ts';
import { CHOICES } from '../pack/town.ts';
import * as R from '../rules.ts';
import { EXHIBIT, ITEM } from '../state.ts';
import type { Turn } from '../turn.ts';
import type { WordId } from '../words.ts';
import { sellHere } from './buyback.ts';
import { armName, canPay, got, gotNothing, here, howMany, leaveCounter, mayRob, offered, outOfReach, roundGold, serve, tooDear, tooMany } from './counter.ts';
import { packOf } from './ground.ts';

// ---- food, and the letters ------------------------------------------------------------------------------
/** 4300-4399 */
export function* foodShop(g: Game, robbing: boolean): Turn {
  const s = g.s, v = here(g), d = g.dice, name = serve(g, 'food'); g.told('town.sign', { name });
  if (s.dealings.mailTo === v.id && !robbing) { g.sound(28); g.say('town.thanksLetter'); const pay = R.letterPay(d); g.change('gold', pay); s.dealings.mailTo = null; g.give(ITEM.mail, -s.items[ITEM.mail]); g.say('town.hereIsGold', { gold: pay }); return yield* leaveCounter(g); }
  const price = R.foodPrice(s.hero.charm), most = Math.min(5000, R.int(s.hero.gold / price)); g.say('town.food'); g.say('town.sellFood'); g.say('town.foodCost', { price });
  let days: number, cost = price;
  if (robbing) { if (v.taken.food > 1) return yield* outOfReach(g); if (!(yield* mayRob(g))) return; days = 30 + R.int(d.rnd() * 30); v.taken.food += d.rnd(); cost = 0; }
  else { days = yield* g.amount('town.mostFood', { days: most }, offered(most)); if (days > most) return yield* tooDear(g); }
  g.put('gold', R.int(s.hero.gold - cost * days)); g.change('food', days); g.say(robbing ? 'town.daysTaken' : 'town.daysBought', { days }); g.sound(days < 1 ? 26 : 25);
  if (!robbing && days && s.dealings.mailTo === null && v.mailOnArrival === null && v.id <= 10) yield* takeLetter(g); g.sort(); yield* leaveCounter(g);
}
/** A letter for the town before or the town after, in the original's order of towns, never the twelfth. 4390-4398 */
function* takeLetter(g: Game): Turn {
  const s = g.s, v = here(g); if (!(yield* g.yes('town.earnGold'))) return; let to: number; do to = v.id - 1 + R.int(g.dice.rnd() * 3); while (to < 0 || to > 10 || to === v.id);
  g.say('town.deliverTo', { town: PACK.towns[to] }); s.dealings.mailTo = to; g.give(ITEM.mail, 1 - s.items[ITEM.mail]);
}

// ---- weapons, armour ------------------------------------------------------------------------------------
/** What is on the shelves, the best first, nine at most: from the best that shops have yet, downward. 4700-4720 [SYS 6217, 6220] */
export function shelves(stock: readonly number[], armor: boolean, turns: number): { kind: number; quality: number; price: number }[] {
  const best = R.bestInStock(armor, turns), out: { kind: number; quality: number; price: number }[] = [];
  for (let kind = best.kind, q = best.quality; kind > (armor ? 8 : 0) && out.length < 9; kind--, q = 4) for (; q >= 0 && out.length < 9; q--) if (stock[kind] & (1 << q)) out.push({ kind, quality: q, price: R.askedFor(kind, q) }); return out;
}
/** 4500-4890 */
export function* armsShop(g: Game, armor: boolean, robbing: boolean): Turn {
  const s = g.s, v = here(g), name = serve(g, armor ? 'armor' : 'weapons'), title: WordId = armor ? 'town.armor' : 'town.weapons'; g.told('town.sign', { name });
  if (robbing) g.say(title); else { const what = yield* g.pick(title, undefined, [BUY, SELL, NEITHER], 2); if (what === 4) return yield* leaveCounter(g); if (what === 3) return yield* sellHere(g, armor); }
  const list = shelves(v.stock, armor, s.turns); if (robbing) { g.say('town.robbery'); if (!(yield* mayRob(g))) return; }
  const chosen = yield* g.pick('town.makeChoice', undefined, [{ id: 0, label: PACK.items[0] }, ...list.map((a, i) => ({ id: i + 1, label: armName(a.kind, a.quality), price: a.price }))], 0); if (!chosen) return yield* gotNothing(g, robbing);
  const places = armor ? R.ARMOR_PLACES : R.WEAPON_PLACES; let place = places.find((i) => !s.arms[i].kind);
  if (place === undefined) { if (!robbing) { g.say('town.carryTooMuch'); return yield* leaveCounter(g); } place = places[0]; } // a robber's hands are full too: the poorest thing is thrown away for the new one
  yield* takeArm(g, list[chosen - 1], place, armor, robbing);
}
const [BUY, SELL, NEITHER] = [2, 3, 4].map((id) => ({ id, label: CHOICES[id] }));
/** Buying it, or snatching it, which fails three times in ten. The original throws for a buyer too. 4800-4890 */
function* takeArm(g: Game, a: { kind: number; quality: number; price: number }, place: number, armor: boolean, robbing: boolean): Turn {
  const v = here(g); if (robbing && ++v.taken[armor ? 'armor' : 'weapons'] > 2) return yield* outOfReach(g);
  if (g.dice.rnd() < 0.3 && robbing) { g.say('town.couldNotGrab', { arm: PACK.arms[a.kind] }); return yield* leaveCounter(g); }
  const price = robbing ? 0 : a.price; if (!(yield* canPay(g, price))) return; g.change('gold', -price); g.stow(place, a.kind, a.quality); yield* got(g, armName(a.kind, a.quality), robbing);
}

// ---- magic ----------------------------------------------------------------------------------------------
/** Where each spell works, as the shop's list has it. */
export const spellWorks = (spell: number): WordId => (spell < ITEM.befuddle ? 'town.general' : spell < ITEM.seek ? 'town.dungeonOnly' : 'town.outsideOnly');
/** 4900-4980 */
export function* magicShop(g: Game): Turn {
  const s = g.s, name = serve(g, 'magic'), rate = packOf(here(g)).rate; g.told('town.sign', { name });
  const list = [ITEM.flame, ITEM.firebolt, ITEM.befuddle, ITEM.psychoStrength, ITEM.killFlash, ITEM.seek].map((spell, i) => ({ id: i + 1, label: `${PACK.items[spell]} (${g.text(spellWorks(spell))})`, price: R.magicPrice(spell, s.hero.level, rate) }));
  const chosen = yield* g.pick('town.makeChoice', undefined, [{ id: 0, label: PACK.items[0] }, ...list], 0); if (!chosen) return yield* gotNothing(g, false);
  const price = list[chosen - 1].price, spell = chosen + ITEM.flame - 1, thing = PACK.items[spell]; if (!(yield* canPay(g, price))) return;
  if (R.int(s.hero.gold / price) < 2) { g.change('gold', -price); g.give(spell); return yield* got(g, thing, false); } // one, without asking, however many you have
  const n = yield* howMany(g, thing, price, R.int(s.hero.gold / price)); if (n === null) return; const all = n + s.items[spell];
  if ((spell === ITEM.killFlash && all > 20) || all > 100) { tooMany(g, n * price); return yield* leaveCounter(g); }
  g.give(spell, n); yield* got(g, n > 1 ? g.text('town.several', { count: n, thing }) : `${n} ${thing}`, false);
}

// ---- rafts and climbing gear ----------------------------------------------------------------------------
/** Where the raft is put, seen from the town's door: into the water beside it. 5230 */
const berth = (town: number, x: number, y: number) => ({ x: x + (town === 0 || town === 11 ? 2 : 0), y: y + (town === 4 ? 2 : town === 2 || town === 5 || town === 10 ? -2 : 0) });
/** 5200-5290 */
export function* travelShop(g: Game): Turn {
  const s = g.s, v = here(g), r = s.road, rate = packOf(v).rate, name = serve(g, 'travel'); let raft = v.id < 11 ? r.raftsBought <= 3 || v.id === 2 : !r.rafts[0];
  if (raft) { const price = R.raftPrice(rate); g.told('town.travel', { name }); raft = yield* g.yes('town.wantRaft', { price }, false); if (raft) {
    if (!(yield* canPay(g, price))) return; g.change('gold', -price);
    if (v.id === 2 && r.raftsBought > 3) { r.rafts[4] = null; r.raftsBought = 3; } // Alanville always has one, because the castle cannot be reached without, and the raft you had longest goes for it. MENDED BY PAUL, 26 December 2026: only now that it is paid for. The original takes it before it asks (5201)
    const at = berth(v.id, r.x, r.y); leaveRaft(r.rafts, at.x, at.y); if (v.id < 11) r.raftsBought++; yield* got(g, g.text('town.raft'), false); return g.say('town.boardOutside');
  } }
  const price = R.climbingPrice(rate), thing = PACK.items[ITEM.climbingGear]; if (!(yield* g.yes('town.howAbout', { thing, price }, false))) return yield* gotNothing(g, false);
  if (!(yield* canPay(g, price))) return; g.change('gold', -price); g.give(ITEM.climbingGear); yield* got(g, thing, false);
}

// ---- the healer -----------------------------------------------------------------------------------------
/** 5300-5490. Who comes for the Guardians is let through to them after the business is done; the rest of `Elsewhere` in town.ts says who they are. True if so. */
export function* healer(g: Game): Turn<boolean> {
  const s = g.s, h = s.hero, v = here(g), rate = packOf(v).rate, name = serve(g, 'healer'); g.told('town.sign', { name }); g.say('town.sect');
  const cure = R.curePrice(h.hp, h.maxHp, rate), herb = R.herbPrice(h.maxHp, rate), eaten = s.story.exhibits, well = h.hp >= h.maxHp;
  if (eaten[EXHIBIT.juton]) { const n = eaten[EXHIBIT.juton]; eaten[EXHIBIT.juton] = n > 99 ? n : n + 1; if (n + 1 > 6 && n + 1 < 99) { g.sound(36); g.say('town.readyForHerbs'); } }
  const chosen = yield* g.pick('town.makeChoice', undefined, [{ id: 0, label: PACK.items[0] }, { id: 1, label: g.text('town.woundCare') + (well ? ` (${g.text('town.notNeeded')})` : ''), price: cure }, { id: 2, label: g.text('town.herbs'), price: herb }], 0);
  if (!chosen) yield* gotNothing(g, false);
  else if (chosen === 1) { if (!(yield* canPay(g, cure))) return false; g.put('hp', h.maxHp); g.say('town.cured'); g.sound(39); g.change('gold', -cure); yield* leaveCounter(g); }
  else {
    const thing = PACK.items[ITEM.herbs]; if (!eaten[EXHIBIT.juton]) { g.say('town.notPrepared', { thing }); yield* gotNothing(g, false); return false; }
    const n = yield* howMany(g, thing, herb, h.gold / herb); if (n === null) return false;
    if (n + s.items[ITEM.herbs] > 40) { tooMany(g, n * herb); yield* leaveCounter(g); } else { g.give(ITEM.herbs, n); eaten[EXHIBIT.juton] = 99; yield* got(g, thing, false); }
  }
  const stage = s.story.guardians, hint = (id: WordId) => { g.say(id); g.sound(24); return false; }; if (!stage) return false; // 5450-5480
  if (stage === 1) return v.id === 11 || hint('town.distantHealer'); if (s.items[ITEM.guardJewel] < 4) return hint('town.allJewels'); return stage !== 3 || hint('town.findFortress');
}

// ---- the fortune teller ---------------------------------------------------------------------------------
const FORTUNES = 37;
/** The next of the thirty-seven, in their order and around again. Three a visit. The original's count turns back after thirty-six, so that nobody ever hears the
 *  last: Paul has mended that (docs/decisions.md). 8500-8580 */
export function* fortuneTeller(g: Game): Turn {
  const s = g.s, v = here(g), name = serve(g, 'fortune'), price = R.fortunePrice(Math.max(0, s.hero.gold)); g.told('town.sign', { name }); if (!(yield* g.yes('town.readFortune', { price }))) return;
  if (++v.fortunes > 3) return g.say('town.knowNoMore'); if (!(yield* canPay(g, price))) return; g.change('gold', -price); roundGold(g);
  g.say(`town.fortune${s.dealings.fortune - 1}` as WordId); if (++s.dealings.fortune > FORTUNES) s.dealings.fortune = 1;
}
