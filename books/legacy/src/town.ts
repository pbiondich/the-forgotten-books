// The twelve towns: walking about under roofs that come off, the shops, robbing them, the guards, the jail. The original's program 154, "TOWNDRV".
// Each part says which lines it is; the shops are in town/, one file for each kind of business, and the map with its houses in town/ground.ts.
// test/town.test.ts plays all of it beside those lines and the original's machine code, on the same dice, and compares everything.
import { blackjack } from './contests/blackjack.ts';
import { flipflop } from './contests/flipflop.ts';
import { stadium } from './contests/stadium.ts';
import { byte, restart, type Dice } from './dice.ts';
import type { Game, PlaceModule } from './game.ts';
import { anyoneNear, GONE, guardsStep, howMany, trace, TREAD, tryStep, under } from './guards.ts';
import { townAt } from './land.ts';
import { PACK } from './pack.ts';
import { CHOICES, TOWNS } from './pack/town.ts';
import * as R from './rules.ts';
import { ITEM, type Dir, type TownVisit } from './state.ts';
import { guardians } from './story.ts';
import { buyBack } from './town/buyback.ts';
import { alarm, canPay, COUNTER, here, mayRob, roundGold, serve, type Counter } from './town/counter.ts';
import { clear, find, groundOf, healerGone, packOf, settle, swapRoof } from './town/ground.ts';
import { bank, lender, robBank, till } from './town/money.ts';
import { armsShop, foodShop, fortuneTeller, healer, magicShop, travelShop } from './town/shops.ts';
import type { Command, Turn } from './turn.ts';

const COMPASS = ['north', 'east', 'south', 'west'] as const;
/** What other modules play in a town. Each is a turn inside the turn, and the town goes on afterwards. A test may put others in their place. */
export const GUESTS = { blackjack, flipflop, stadium, guardians };

export const town: PlaceModule = {
  commands: ['armor', 'fight', 'hold', 'leave', 'magic', 'pass', 'rob', 'speak', 'use', 'weapon', 'xamine'],
  lowAt: (s) => (s.town?.alarm ? 50 : 25), // 910
  // 100, 25000-25330
  *arrive(g, _from, how) {
    g.sound(1); g.s.town = visit(g, how.which ?? 0); if (g.s.story.healerGone[here(g).id]) healerGone(here(g)); roundGold(g); greeting(g); attacks(g, guards(g));
  },
  // 400-800. A turn is: the hero's move or command, then the guards, a step for each and a blow from each who is near. They only stir when the alarm is up.
  *turn(g, call) {
    if (!g.s.town) { if (call.do === 'leave') g.go('overworld'); return yield* town.arrive(g, 'town', { which: townAt(g.s.road.x, g.s.road.y) ?? 0 }); } // a game saved in a town before there were towns
    let floor: 0 | 1 | 2 = 0; if (call.do === 'move') floor = walk(g, call.way); else if (call.do !== 'arrive') yield* command(g, call.do);
    const near = guards(g); if (floor) goThroughDoor(g, floor); attacks(g, near);
  },
};

// ---- coming in ------------------------------------------------------------------------------------------
/** A town as it is each time you come: roofs on, everybody at his post, the shelves full but for what chance has taken off them. 25010-25080, 25300-25330 */
function visit(g: Game, id: number): TownVisit {
  const t = TOWNS[id], stock = thinStock(g.dice, t.stock), people = t.people.map((p) => ({ x: p?.x ?? GONE, y: p?.y ?? GONE, hp: t.guardHp })), acting = howMany(people); restart(g.dice); // counting them begins the numbers again, SYS 6154
  return {
    id, x: t.entry.x, y: t.entry.y, alarm: false, guards: people, acting, guardsLeft: acting, close: 0, indoors: false, changed: {}, opened: [], lifted: [], house: null, behind: {}, stock,
    cell: !!t.jail, theft: 0, mailOnArrival: g.s.dealings.mailTo, fortunes: 0, taken: { food: 0, bank: 0, weapons: 0, armor: 0, other: 0, mint: false }, lenderWaits: false,
  };
}
/** Each quality of each kind is off the shelf 65 times in 256, but knives and studded hide are always there. [SYS 6223]
 *  The numbers begin again from the clock each time, so there are only 256 ways a town's shelves can look. The carry each number is made with is what is left of the last
 *  comparison: with 191 for the number before, or with 9 for the kind. */
export function thinStock(d: Dice, full: readonly number[]): number[] {
  const stock = [...full]; restart(d); let carry = 0;
  for (let kind = 13; kind > 1; kind--) { if (kind === R.FIRST_ARMOR) continue; if (kind < 13) carry = +(kind >= R.FIRST_ARMOR - 1); for (let q = 4; q >= 0; q--) { const off = byte(d, carry) >= 0xbf; carry = +off; if (off) stock[kind] &= ~(1 << q); } }
  return stock;
}
/** The towns where nobody minds what you owe: those without a lender. 25110 */
const NO_LENDER = [3, 4, 8, 9, 11];
/** Guards remember who left with the alarm up; otherwise the lender may be waiting, and then the shops will not serve you. 25100-25140 */
function greeting(g: Game) {
  const s = g.s, v = here(g), o = s.dealings; if (o.wantedIn === v.id) { alarm(g, true); g.sound(1); g.sound(10); return g.say('town.rememberYou'); }
  if (NO_LENDER.includes(v.id) || s.days < o.loanDue || !o.loan) return; v.lenderWaits = true; g.sound(29); g.say('town.lenderCalls'); g.say('town.oweMe');
}

// ---- walking, houses, going out -------------------------------------------------------------------------
/** 420-440, 1720. Returns the floor of the new square: 1 for the first squares of a house, 2 for its doorstep. */
function walk(g: Game, way: Dir): 0 | 1 | 2 {
  const v = here(g), t = tryStep(groundOf(v), v.guards, v.acting, v.x, v.y, way); if (t.tread === TREAD.out) goOut(g);
  if (t.tread !== TREAD.fine) { g.tell({ e: 'bump' }); g.told('town.nowhere'); g.sound(27); return 0; }
  v.x = t.x; v.y = t.y; g.s.turns += 0.03; g.tell({ e: 'moved', x: v.x, y: v.y, how: 'step' }); g.told('town.walk', { way: COMPASS[way] });
  if (v.theft > 0 && ++v.theft > 19) { g.sound(1); g.sound(10); g.say('town.discovered'); alarm(g, true); v.theft = 0; } return t.floor;
}
/** The roof comes off as you step in, and goes on again as you step out, unless there was a fight. With the alarm up it stays off. 900-906 */
function goThroughDoor(g: Game, floor: 1 | 2) {
  const v = here(g), inside = floor === 1; if (v.indoors === inside) return; v.indoors = inside; roof(g, v.x, v.y, inside && v.alarm); if (!v.alarm) g.tone(48, inside ? 18 : 12, 1, 3);
}
function roof(g: Game, x: number, y: number, forGood: boolean) { const r = swapRoof(here(g), x, y, forGood); if (r) g.tell({ e: 'roof', ...r }); }
/** 1700-1710. The last condition is the disk's, and Paul's choice: nobody slips away like this from a killing. */
function leave(g: Game) { const v = here(g); if (standsOn(v) === COUNTER.jailer || v.alarm || v.theft > 0) return g.say('town.walkOut'); goOut(g); }
/** 1730-1790 */
function goOut(g: Game): never { const v = here(g); g.s.dealings.wantedIn = v.alarm ? v.id : null; g.sound(2); g.told('town.leave', { town: PACK.towns[v.id] }); g.go('overworld'); }
const standsOn = (v: TownVisit) => under(groundOf(v), v.x, v.y);

// ---- guards ---------------------------------------------------------------------------------------------
/** Each guard's step, if the alarm is up. Whoever was near enough to strike already stays where he is, and is on the list this returns; who has only just
 *  come up strikes the next time. 450, 720 [SYS 6157] */
function guards(g: Game): number[] {
  const v = here(g); if (!v.alarm) return []; const was = v.guards.map((o) => ({ x: o.x, y: o.y })), near = was.flatMap((o, at) => (at < v.acting && o.y < 128 && Math.abs(o.x - v.x) < 3 && Math.abs(o.y - v.y) < 3 ? [at] : []));
  v.close = guardsStep(g.dice, groundOf(v), v.guards, v.acting, v, false); v.guards.forEach((o, at) => { if (o.x !== was[at].x || o.y !== was[at].y) g.tell({ e: 'walks', at, x: o.x, y: o.y }); }); return near;
}
/** A blow from each of them, or the jail, for somebody weak whom two have hold of. 3000-3100 */
function attacks(g: Game, near: number[]) {
  const s = g.s, h = s.hero, v = here(g), d = g.dice; if (h.hp < 90 && near.length > 1 && v.cell) return jail(g);
  for (const at of near) {
    g.told('town.attacked'); if (R.guardMisses(d, h.agility, 'town')) { g.told('town.guardMissed'); g.sound(14); g.tell({ e: 'attacked', by: 'guard', blows: [{ at, amount: 0 }], total: 0 }); continue; }
    const amount = R.guardBlow(d, packOf(v).might, s.armor.kind, h.endurance); g.told('town.blow', { damage: amount }); g.sound(12); g.tell({ e: 'attacked', by: 'guard', blows: [{ at, amount }], total: amount }); g.change('hp', -amount); roundGold(g);
    if (h.hp <= 0) { g.put('hp', 0); g.tell({ e: 'fell', how: 'died' }); g.told('town.died'); goOut(g); }
  }
}

// ---- commands -------------------------------------------------------------------------------------------
/** 700-710 */
function* command(g: Game, what: Command): Turn {
  switch (what) {
    case 'armor': case 'weapon': g.sort(); return yield* g.chooseArm(what); // 1200-1230
    case 'hold': g.sort(); return yield* g.chooseHeld();
    case 'fight': return yield* fight(g);
    case 'magic': return yield* magic(g);
    case 'speak': return yield* speak(g);
    case 'rob': return yield* rob(g);
    case 'leave': return leave(g);
    case 'use': return use(g);
    case 'xamine': g.told('town.xamine'); g.say('town.youAreIn', { town: PACK.towns[here(g).id] }); return g.say('town.lookAbout'); // 3900-3910
    default: return g.told('town.pass');
  }
}
/** 20000-20090 */
function use(g: Game) { const s = g.s; g.told('common.usesItem', { verb: PACK.uses[s.held], item: PACK.items[s.held] }); if (s.held === ITEM.herbs) return g.eatHerb(R.herbHeals(s.hero.hp, s.hero.maxHp, true)); g.say('town.noEffect'); }

// ---- fighting -------------------------------------------------------------------------------------------
/** A spell on its way: which, and the throw that says how strong it is. */
interface Spell { item: number; strength: number }
/** 2000 */
function* fight(g: Game): Turn { g.told('town.fightWith', { weapon: PACK.arms[g.s.weapon.kind] }); yield* aim(g, null); }
/** Flame and bolt only, and the menu has both whether you have them or not. 2800-2840 */
function* magic(g: Game): Turn {
  const s = g.s, FLAME = 9, NOTHING = 11, spells = [ITEM.flame, ITEM.firebolt]; const chosen = yield* g.pick('town.whichMagic', undefined, [...spells.map((item, i) => ({ id: FLAME + i, label: CHOICES[FLAME + i], count: s.items[item] })), { id: NOTHING, label: CHOICES[NOTHING] }], s.magic === ITEM.firebolt ? FLAME + 1 : FLAME);
  if (chosen === NOTHING) return; const item = spells[chosen - FLAME], spell = CHOICES[chosen]; if (s.items[item] < 1) return g.say('town.noSpell', { spell });
  s.magic = item; g.give(item, -1); g.told('town.attackWith', { spell }); yield* aim(g, { item, strength: g.dice.rnd() });
}
/** A blow, an arrow or a spell, in a direction, and what it meets. 2005-2070 */
function* aim(g: Game, spell: Spell | null): Turn {
  const s = g.s, v = here(g), way = yield* g.way('town.whichWay'), altered: number[] = [], range = spell ? 9 : R.isBow(s.weapon.kind) ? 10 : 1; g.told('town.way', { way: COMPASS[way] });
  const met = trace(groundOf(v, altered), v.guards, v.acting, v.x, v.y, way, range); g.tell({ e: 'aimed', way, with: spell?.item ?? s.weapon.kind, spell: !!spell, range, away: met.away, met: met.what });
  if (met.what === 'guard') return strikeGuard(g, met.at, met.away, spell); if (met.what === 'merchant') return strikeMerchant(g, met.pieces, met.away, way, altered);
  if (met.what === 'wall' && (met.tile === BARS || met.tile === BARS + 1)) { g.say('town.barsHold'); return g.sound(30); } if (spell) g.sound(spell.item + 7, 6); g.say('town.nothingHit');
}
const BARS = 154;
/** One blow kills a merchant. It takes a while until somebody notices: 19 steps, or 2 if he was not killed clean (the original counts pieces of him
 *  that were left). 2100-2150, 2700 */
function strikeMerchant(g: Game, pieces: number, away: number, way: Dir, altered: number[]) {
  const v = here(g); if (!v.alarm && pieces === 0) v.theft = 18; if (!v.alarm && pieces === 1) v.theft = 1; g.sound(15); g.told('town.merchantKilled', { damage: R.int(g.s.hero.agility + g.dice.rnd() * 9) });
  g.tell({ e: 'merchantSlain', x: v.x + [0, away, 0, -away][way], y: v.y + [-away, 0, away, 0][way] }); g.tell({ e: 'altered', cells: altered }); stays(g);
}
/** 2500-2590. Striking a guard is what brings the others, though not if you miss. */
function strikeGuard(g: Game, at: number, away: number, spell: Spell | null) {
  const s = g.s, h = s.hero, v = here(g), d = g.dice, o = v.guards[at], with_ = spell?.item ?? s.weapon.kind;
  if (!R.hitsGuard(d, !!spell, h.agility, s.weapon.kind, h.intelligence, packOf(v).guard)) {
    g.tell({ e: 'struck', at, with: with_, spell: !!spell, hit: false, amount: 0, left: o.hp }); if (spell) { g.sound(spell.item + 9); return g.told('town.fizzles', { spell: spellName(spell) }); } g.told('town.missed'); g.sound(13); return stays(g);
  }
  if (!v.alarm) g.sound(10); alarm(g, true); v.theft = 0; const amount = spell ? R.spellInTown({ rnd: () => spell.strength }, spell.item, away) : R.strikesGuard(d, h.strength, s.weapon.kind);
  o.hp -= amount; g.sound(spell ? spell.item + 7 : 11, R.int(away / 3)); g.tell({ e: 'struck', at, with: with_, spell: !!spell, hit: true, amount, left: Math.max(0, o.hp) }); g.told('town.struck', { damage: amount });
  if (o.hp <= 0) { g.sound(15); g.tell({ e: 'slain', at }); g.told('town.guardKilled'); v.guardsLeft--; o.x = o.y = GONE; } stays(g);
}
const spellName = (s: Spell) => CHOICES[s.item - 15];
/** A fight indoors leaves the house open. 2700 */
const stays = (g: Game) => { if (here(g).indoors) settle(here(g)); };

// ---- speaking, robbing ----------------------------------------------------------------------------------
const AT = new Map<number, Counter>(Object.entries(COUNTER).map(([k, tile]) => [tile, k as Counter]));
/** 4000-4200 */
function* speak(g: Game): Turn {
  const v = here(g), tile = standsOn(v), at = AT.get(tile); g.told('town.speak'); if (tile < 200) return passerBy(g); if (at === 'mint' || v.alarm || v.theft > 0) return g.say('town.nobodyAnswers');
  if (at === 'blackjack' || at === 'flipflop') return yield* casino(g, at); if (v.lenderWaits && at !== 'buyback' && at !== 'lender' && at !== 'bank' && at !== 'jailer') return g.say('town.cannotTalk');
  switch (at) {
    case 'weapons': case 'armor': return yield* armsShop(g, at === 'armor', false);
    case 'food': return yield* foodShop(g, false);
    case 'travel': return yield* travelShop(g);
    case 'magic': return yield* magicShop(g);
    case 'buyback': return yield* buyBack(g);
    case 'bank': return yield* bank(g);
    case 'lender': return yield* lender(g);
    case 'fortune': return yield* fortuneTeller(g);
    case 'school': return yield* school(g);
    case 'jailer': return yield* jailer(g);
    case 'healer': if (yield* healer(g)) { yield* GUESTS.guardians(g); g.sound(1); } return;
    default: return passerBy(g);
  }
}
/** 4130-4150 */
function passerBy(g: Game) { const v = here(g); g.say(!anyoneNear(v.guards, v.acting, v.x, v.y) ? 'town.noResponse' : v.alarm ? 'town.scowls' : 'town.salutes'); }
/** The gaming houses. They call the guards on somebody who has won too much. 5500-5540, 100 */
function* casino(g: Game, game: 'blackjack' | 'flipflop'): Turn { const name = serve(g, game); if (!(yield* g.yes('town.playSome', { name, game: g.text(`town.${game}`) }))) return; const closed = yield* GUESTS[game](g); if (closed) alarm(g, true); back(g); }
/** 5800-5850, 100 */
function* school(g: Game): Turn {
  const v = here(g), name = serve(g, 'school'), weapons = v.id === 2 || v.id === 9; g.told('town.school', { name }); g.say(weapons ? 'town.weaponSchool' : 'town.armorSchool');
  if (!(yield* g.yes('town.sessionCost')) || !(yield* canPay(g, 50))) return; yield* GUESTS.stadium(g, weapons ? 'weapon' : 'armor'); back(g); // the school takes the 50 itself
}
/** The town's program begins again, and finds that you were here already. 100, 25000 */
function back(g: Game) { g.sound(1); roundGold(g); }
/** 12000-12220, 5000. The bank and the mint can be robbed out of the blue; the others only when things have begun to go wrong. */
function* rob(g: Game): Turn {
  const v = here(g), tile = standsOn(v), at = AT.get(tile); g.told('town.rob'); if (tile < 200) return g.say('town.nothingToRob');
  switch (at) {
    case 'mint': return robMint(g);
    case 'bank': alarm(g, true); settle(v); return robBank(g);
    case 'weapons': case 'armor': if (yield* mayRob(g)) yield* armsShop(g, at === 'armor', true); return;
    case 'food': if (yield* mayRob(g)) yield* foodShop(g, true); return;
    case 'buyback': case 'lender': if (!(yield* mayRob(g))) return; serve(g, at); if (++v.taken.other > 1) return g.say('town.outOfReach'); return till(g);
    default: return g.say('town.nothingToCarry');
  }
}
/** Everything in it, and a fifth less for the next time, in any town. 12200-12220 */
function robMint(g: Game) {
  const v = here(g), o = g.s.dealings; serve(g, 'mint'); if (v.taken.mint) return g.say('town.mintEmpty'); g.say('town.bagsOfGold', { bags: R.int(o.mint / 99 + 1) }); g.sound(36);
  g.put('gold', R.int(g.s.hero.gold + o.mint)); o.mint = R.int(o.mint * 0.8); v.taken.mint = true; alarm(g, true);
}

// ---- jail -----------------------------------------------------------------------------------------------
/** 8800-8850. In the original a killing that is not found out yet is still waiting to be: then the jailer does not answer, soon the alarm goes up, he does
 *  not answer because of that either, no guard can get at you through the bars, and there is no way out for ever. So here it is over with the jail. */
function jail(g: Game) {
  const v = here(g); g.sound(2); for (let i = 0; i < 6; i++) g.sound(12); g.tell({ e: 'fell', how: 'unconscious' }); g.say('town.overwhelmed'); g.tell({ e: 'scene', id: 'jail' });
  let cell = find(v, COUNTER.jailer); if (!cell) { const door = packOf(v).jail!; roof(g, door.x, door.y, v.alarm); cell = find(v, COUNTER.jailer) ?? door; }
  v.x = cell.x; v.y = cell.y; v.theft = 0; alarm(g, false); g.tell({ e: 'moved', x: v.x, y: v.y, how: 'put' }); g.tell({ e: 'woke', where: 'jail' }); g.say('town.inJail'); g.sound(35);
}
/** What it costs to get out: half your gold, if you have 150 or more. Else all of it, and the best armour you have, or the best weapon, and in the
 *  end 100 gold that the lender will want back. Whatever is taken, you stand there with empty hands and nothing on. 8900-8990 */
function* jailer(g: Game): Turn {
  const s = g.s, h = s.hero, v = here(g); serve(g, 'jailer');
  if (v.cell) {
    if (!(yield* g.yes('town.letYouOut'))) return;
    if (h.gold > 149) { const gold = R.int(h.gold / 2); g.say('town.itCost', { gold }); g.put('gold', gold); }
    else {
      if (h.gold > 0) { g.say('town.tookGold'); g.put('gold', 0); } let last = s.arms.length - 1; while (last >= 0 && !s.arms[last].kind) last--;
      if (last < 0) { g.say('town.fromLender'); s.dealings.loan += 100; s.dealings.loanDue = R.int(s.days + 120); }
      else { g.say('town.tookArm', { arm: PACK.arms[s.arms[last].kind] }); s.arms[last].kind = 0; s.weapon = { slot: null, kind: 0 }; s.armor = { slot: null, kind: 0 }; g.sort(); }
    }
    v.cell = false; g.tell({ e: 'altered', cells: clear(v, [BARS, BARS + 1]) });
  }
  s.dealings.wantedIn = v.id; roundGold(g); g.say('town.getOut');
}
