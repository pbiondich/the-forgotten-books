// Every rule of rules.ts beside the very lines it was taken from, on the same dice.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as R from '../src/rules.ts'; import { ITEM, newState, type Arm, type Worn } from '../src/state.ts';
import { Basic } from './original/basic.ts'; import { Tape } from './original/beside.ts'; import { Machine64 } from './original/cpu.ts';

type Vars = Record<string, number>;
interface Run { [name: string]: number | string }
const n = (t: Tape, from: number, to: number) => from + Math.floor(t.rnd() * (to - from + 1));
/** Run lines of a program with these variables until one of `stops`, and give back everything it knows, with `why` it stopped and how many throws it made. */
function there(id: string, line: number, stops: number[], vars: Vars, dice: Tape, lists: Record<string, number[]> = {}): Run {
  const b = new Basic(id, { rnd: () => dice.rnd(), rndZero: () => dice.rnd(), sys: () => {} }); dice.at = 0; for (const [k, v] of Object.entries(vars)) b.set(k, v); for (const [k, a] of Object.entries(lists)) a.forEach((v, i) => b.put(k, i, v)); b.stops = new Set(stops);
  const why = b.gosub(line); const out: Run = Object.fromEntries(b.vars); for (const [k, a] of b.arrays) for (const [i, v] of a) out[`${k}(${i})`] = v; return { ...out, why, throws: dice.at };
}
/** Try a rule many times. `each` gives the original's numbers and the port's; the port throws the same dice from the beginning. */
function beside(name: string, each: (t: Tape, dice: Tape) => { theirs: unknown[]; ours: () => unknown[]; throws: number }) {
  test(name, () => { for (let k = 0; k < 300; k++) { const t = new Tape(k * 31 + 7), dice = new Tape(k + 1, true), { theirs, ours, throws } = each(t, dice); dice.at = 0; const mine = ours(); assert.deepEqual(mine, theirs, `try ${k}`); assert.equal(dice.at, throws, `throws in try ${k}`); } });
}
const line = (k: number) => `line ${k}`;

beside('how the clock keeps step with the story', (t, dice) => { const LV = n(t, 1, 8), key = n(t, 0, 1), TQ = n(t, 0, 25000), r = there('14E', 1210, [1220], { LV, TQ }, dice, { 'PI%': [0, 0, 0, 0, 0, key] }); return { theirs: [Math.max(r.TQ as number, r.S2 as number)], ours: () => { const p = R.paceOf(LV, !!key); return [Math.max(Math.min(TQ, p.most), p.least)]; }, throws: 0 }; });
test('hit points of every level', () => { const list = [1, 2, 3, 4, 5, 6, 7, 8, 10].map((LV) => { const r = there('13A', 9003, [], { LV }, new Tape(1)); assert.equal(R.maxHpAt(LV), r['ST%(19)']); return R.maxHpAt(LV); }); assert.deepEqual(list, [200, 300, 500, 800, 1200, 1600, 2200, 2900, 4600]); });
test('strength from the three dungeons', () => { for (const V2 of [1, 2, 3]) assert.equal(R.dungeonStrength(V2), there('118', 3110, [3200], { V2, ZT: 99 }, new Tape(1))['S%']); });

const arms = (t: Tape) => ({ kinds: [n(t, 1, 8), 0, 0, 0, 0, n(t, 9, 13), 0, 0], qualities: [n(t, 0, 4), 0, 0, 0, 0, n(t, 0, 4), 0, 0] });
beside('armour and weapon as they count outside and below', (t, dice) => {
  const { kinds, qualities } = arms(t), a = kinds.map((kind, i) => ({ kind, quality: qualities[i] })), w: Worn = t.rnd() < 0.2 ? { slot: null, kind: 0 } : { slot: 0, kind: kinds[0] }, o: Worn = t.rnd() < 0.2 ? { slot: null, kind: 0 } : { slot: 5, kind: kinds[5] }, V2 = n(t, 1, 3), V5 = n(t, 1, 8), v = { WN: w.slot ?? 99, WT: w.kind, AN: o.slot ?? 99, AT: o.kind, V2, V5 }, q = { 'PQ%': qualities };
  const out = there('14E', 2050, [], v, dice, q), below = there('118', 2050, [], v, dice, q); return { theirs: [out.V6, out.V7, below.VC, below.VD, below['V0%']], ours: () => [R.armorOutside(a, o), R.weaponOutside(a, w), R.armorBelow(a, o), R.weaponBelow(a, w), R.beastMight(V2, V5, R.armorBelow(a, o))], throws: 0 };
});

// ---- towns ----
const hero = (t: Tape) => ({ AG: n(t, 10, 60), ZT: n(t, 12, 60), EN: n(t, 10, 60), SM: n(t, 10, 60), KA: n(t, 15, 60), WT: n(t, 0, 8), AT: t.rnd() < 0.2 ? 0 : n(t, 9, 13) });
beside('town: whether a blow or a spell finds the guard', (t, dice) => { const h = hero(t), SF = n(t, 0, 1), VD = n(t, 60, 150) / 99, r = there('154', 2500, [2505, 2550], { ...h, SF, VD }, dice); return { theirs: [r.why === line(2550)], ours: () => [R.hitsGuard(dice, !!SF, h.AG, h.WT, h.SM, VD)], throws: r.throws as number }; });
beside('town: what a blow does to a guard', (t, dice) => { const h = hero(t), r = there('154', 2555, [2560], { ...h, SF: 0, S2: 1 }, dice); return { theirs: [r['S%']], ours: () => [R.strikesGuard(dice, h.ZT, h.WT)], throws: r.throws as number }; });
beside('town: what a spell does to a guard', (t, dice) => { const CH = n(t, 9, 10), S2 = n(t, 1, 9), a = there('154', 2840, [2005], { CH }, dice), r = there('154', 2555, [2560], { 'S%': a['S%'] as number, S2, SF: 1 }, new Tape(9)); return { theirs: [r['S%']], ours: () => [R.spellInTown(dice, CH + 15, S2)], throws: a.throws as number }; });
beside('town: the guard’s blow', (t, dice) => { const h = hero(t), VB = n(t, 80, 200) / 99, r = there('154', 3020, [3040, 3100], { ...h, VB }, dice); return { theirs: [r.why === line(3100) ? 0 : r['S%']], ours: () => [R.guardMisses(dice, h.AG, 'town') ? 0 : R.guardBlow(dice, VB, h.AT, h.EN)], throws: r.throws as number }; });
beside('prices of arms, and what shops pay for them', (t, dice) => {
  const S1 = n(t, 1, 13), S2 = n(t, 0, 4), KA = n(t, 15, 60), p = there('154', 4795, [], { S1, S2 }, dice), w = there('154', 7200, [7250], { S1, S2, KA }, dice), s = there('154', 4798, [], { S1, S2, S8: w.S8 as number }, dice), f = there('154', 7250, [7270], { S8: w.S8 as number }, dice);
  return { theirs: [Math.floor(p.S as number), w.S8, s.S8, f.S5], ours: () => { const worth = R.worthToShop(S1, S2, KA); return [R.askedFor(S1, S2), worth, R.soldToShop(S1, S2, KA), R.firstOffer(dice, worth)]; }, throws: 1 };
});
beside('what shops have yet', (t, dice) => { const TQ = n(t, 0, 25000), w = there('154', 4570, [4700], { TQ }, dice), a = there('154', 4670, [4700], { TQ }, dice); return { theirs: [w.S3, Math.floor(w.S4 as number), a.S3, Math.floor(a.S4 as number)], ours: () => { const x = R.bestInStock(false, TQ), y = R.bestInStock(true, TQ); return [x.kind, x.quality, y.kind, y.quality]; }, throws: 0 }; });
beside('prices of everything else', (t, dice) => {
  const LV = n(t, 1, 8), V0 = n(t, 70, 150) / 99, KA = n(t, 15, 60), HP = t.rnd() * 900, max = Math.ceil(HP) + n(t, 0, 300), GD = n(t, 0, 9000), m = there('154', 4910, [4920], { LV, V0 }, dice), h = there('154', 5330, [5340], { V0, HP }, dice, { 'ST%': [...Array(19).fill(0), max] });
  return { theirs: [...[58, 59, 60, 61, 62, 63].map((i) => m[`AH%(${i})`]), h.S2, h.S3, there('154', 4340, [4350], { KA }, dice).S, there('154', 5205, [5210], { V0 }, dice).S0, there('154', 5270, [5280], { V0 }, dice).S0, there('154', 8505, [8510], { GD }, dice).S0], ours: () => [...[0, 1, 2, 3, 4, 5].map((i) => R.magicPrice(ITEM.flame + i, LV, V0)), R.curePrice(HP, max, V0), R.herbPrice(max, V0), R.foodPrice(KA), R.raftPrice(V0), R.climbingPrice(V0), R.fortunePrice(GD)], throws: 0 };
});
beside('the bank, by the disk’s rule', (t, dice) => { const BU = n(t, 0, 30000), TM = t.rnd() * 3000, since = Math.floor(TM * t.rnd()), r = there('154', 5007, [5009], { BU, TM }, dice, { 'ST%': [...Array(36).fill(0), since] }); return { theirs: [r.BU], ours: () => [R.withInterest(BU, TM, since)], throws: 0 }; });
beside('the lender and the post', (t, dice) => {
  const LV = n(t, 1, 8), S0 = n(t, 1, 1600), GD = n(t, 1, 700), owed = n(t, 1, 2500), l = there('154', 8240, [8250], { S0, TM: 5, GD: 0 }, dice), p = there('154', 8070, [8080], { GD }, dice, { 'ST%': [0, 0, 0, 0, 0, owed] }), m = there('154', 4302, [4304], { GD: 0 }, dice);
  return { theirs: [there('154', 8210, [8220], { LV }, dice).SA, l['ST%(5)'], p.SA, m.S], ours: () => [R.mostLent(LV), R.owedFor(S0), R.leastPaid(owed, GD), R.letterPay(dice)], throws: 1 };
});

// ---- the castle and the fortress ----
beside('castle: whether a blow or a spell finds the guard', (t, dice) => { const h = hero(t), SF = n(t, 0, 1), fort = n(t, 0, 1), V5 = fort ? h.AG / 26 : 1, r = there('122', 2502, [2505, 2540], { ...h, SF, V5 }, dice); return { theirs: [r.why === line(2540)], ours: () => [R.hitsCastleGuard(dice, !!SF, h.AG, h.WT, h.SM, V5)], throws: r.throws as number }; });
beside('castle: what blows and spells do', (t, dice) => {
  const h = hero(t), CH = n(t, 9, 10), S2 = n(t, 1, 9), fort = n(t, 0, 1), b = there('122', 2550, [2555], { ...h, SF: 0, S2: 1 }, dice), a = there('122', 2840, [2405], { CH, 'V%': 1 + fort }, dice), r = there('122', 2550, [2555], { 'S%': a['S%'] as number, S2, SF: 1, CH }, new Tape(9));
  return { theirs: [b['S%'], r['S%']], ours: () => { const x = R.strikesCastleGuard(dice, h.ZT, h.WT); dice.at = 0; return [x, R.spellInCastle(dice, CH + 15, S2, !!fort)]; }, throws: 1 };
});
beside('castle: the guard’s blow', (t, dice) => { const h = hero(t), V1 = n(t, 1, 2), fort = n(t, 0, 1), miss = there('122', 3020, [3040, 3100], h, dice), r = there('122', 3200, [3210], { ...h, V1, V6: fort ? 3.5 : 1 }, dice); return { theirs: [miss.why === line(3100), r['S%']], ours: () => { const m = R.guardMisses(dice, h.AG, 'castle'); dice.at = 0; return [m, R.castleBlow(dice, V1, !!fort, h.AT, h.EN)]; }, throws: 1 }; });

// ---- dungeons ----
beside('below: a beast’s life and its blows', (t, dice) => {
  const AG = n(t, 10, 60), might = n(t, 5, 200), V2 = n(t, 1, 3), kind = n(t, 0, 11), hit = there('118', 6030, [6040, 6050], { AG }, dice), blow = there('118', 6050, [6055], { 'V0%': might }, dice), life = there('118', 6530, [], { 'S%': kind, V2, S0: 3 }, dice);
  return { theirs: [hit.why === line(6050), blow['S%'], life['AH%(3)']], ours: () => { const a = R.beastHits(dice, AG); dice.at = 0; const b = R.beastBlow(dice, might); dice.at = 0; return [a, b, R.beastHp(dice, kind, V2)]; }, throws: 1 };
});
beside('below: traps and chests', (t, dice) => { const V2 = n(t, 1, 3), V5 = n(t, 1, 8), TC = n(t, 9, 12), trap = there('118', 1180, [1181], { V2, TC }, dice), gold = there('118', 4545, [4546], { V2, V5 }, dice); return { theirs: [trap['S%'], gold['S%']], ours: () => { const a = R.trapHurts(dice, V2, TC === 10); dice.at = 0; return [a, R.chestGold(dice, V2, V5)]; }, throws: 1 }; });
beside('below: the hero’s blow, 2.5 against 1.5 with the strength spell', (t, dice) => { const h = hero(t), VD = 1 + t.rnd() * 9, VE = n(t, 0, 3), hit = there('118', 7020, [7025, 7030], h, dice), r = there('118', 7030, [7035], { ...h, VD, VE }, dice); return { theirs: [hit.why === line(7030), r['S0%']], ours: () => { const a = R.hitsBeast(dice, h.AG); dice.at = 0; return [a, R.strikesBeast(dice, h.ZT, VD, VE > 0)]; }, throws: 1 }; });
beside('below: spells', (t, dice) => {
  const SM = n(t, 5, 40), VB = n(t, 1, 5), MT = n(t, 24, 25), cast = there('118', 8035, [8040, 8050], { SM }, dice), found = cast.why === line(8040); let damage: number | string = 0;
  if (found) { dice.at = 0; dice.rnd(); dice.rnd(); const rest = new Tape(0); rest.list = [dice.rnd()]; damage = there('118', 8045, [7035], { VB, MT }, rest)['S0%']; } // its third throw
  return { theirs: [damage], ours: () => [R.spellBelow(dice, MT, VB, SM).damage], throws: found ? 3 : 2 };
});
test('herbs: half of your best, and only towns and castles drop the fraction', () => {
  for (const [hp, max] of [[10.5, 201], [150.25, 200], [77, 333]]) { const v = { HP: hp, IT: 3 }, st = { 'ST%': [...Array(19).fill(0), max], 'PI%': [0, 0, 0, 2] }; assert.equal(R.herbHeals(hp, max, true), there('154', 20010, [20020], v, new Tape(1), st).HP); assert.equal(R.herbHeals(hp, max, true), there('122', 20400, [20410], v, new Tape(1), st).HP); assert.equal(R.herbHeals(hp, max, false), there('14E', 5005, [5006], v, new Tape(1), st).HP); assert.equal(R.herbHeals(hp, max, false), there('118', 5005, [5006], v, new Tape(1), st).HP); }
});

test('packs are sorted as the original’s machine code sorts them, and what is in hand follows', () => {
  const m = new Machine64([['101', 0xa403]]), t = new Tape(5), TYPE = 0xa775, QUALITY = 0xa77d, ARMOR = 0xa787, WEAPON = 0xa788;
  for (let k = 0; k < 3000; k++) {
    const a: Arm[] = Array.from({ length: 8 }, (_, i) => ({ kind: t.rnd() < 0.35 ? 0 : i < 5 ? n(t, 1, 8) : n(t, 9, 13), quality: n(t, 0, 4) })), pick = (from: number, to: number): Worn => { const have = a.map((_, i) => i).filter((i) => i >= from && i <= to && a[i].kind); return have.length && t.rnd() < 0.8 ? { slot: have[n(t, 0, have.length - 1)], kind: 1 } : { slot: null, kind: 0 }; }, w = pick(0, 4), o = pick(5, 7);
    a.forEach((v, i) => { m.m[TYPE + i] = v.kind; m.m[QUALITY + i] = v.quality; }); m.m[ARMOR] = o.slot ?? 99; m.m[WEAPON] = w.slot ?? 99;
    m.call(0xa82f); m.a = 0; m.x = 4; m.call(0xa84d); m.a = 5; m.x = 7; m.call(0xa84d); m.call(0xa83d); R.tidy(a, w, o);
    const theirs = a.map((_, i) => [m.m[TYPE + i], m.m[TYPE + i] ? m.m[QUALITY + i] : 0]); assert.deepEqual(a.map((v) => [v.kind, v.kind ? v.quality : 0]), theirs, `try ${k}`);
    // With two alike the original may have the other of the two in hand, which is the same thing to have in hand.
    const inHand = (s: number) => (s === 99 ? null : [m.m[TYPE + s], m.m[QUALITY + s]]), mine = (s: number | null) => (s === null ? null : [a[s].kind, a[s].quality]); assert.deepEqual(mine(w.slot), inHand(m.m[WEAPON]), `weapon, try ${k}`); assert.deepEqual(mine(o.slot), inHand(m.m[ARMOR]), `armour, try ${k}`);
  }
});
test('a new hero has what file 112 gives one', () => { const s = newState('T', 1); assert.deepEqual([s.hero.hp, s.hero.food, s.hero.gold, s.hero.strength, s.hero.level, s.items[ITEM.jadeCoin], s.items[ITEM.compendium], s.items[ITEM.armband], s.armor.kind, s.arms[5].kind], [200, 40, 20, 15, 1, 2, 1, 1, 9, 9]); });

test('food from the road: more often for the hungry, as Paul had it mended; otherwise the original\'s line', () => {
  const original = (FO: number, throwOf: number) => { const b = new Basic('14E', { rnd: () => throwOf, sys: () => {} }, {}); b.set('FO', FO); b.stops = new Set([4110, 4200]); return b.gosub(4100) === line(4110); };
  const mended = (FO: number, throwOf: number) => { const b = new Basic('14E', { rnd: () => throwOf, sys: () => {} }); b.set('FO', FO); b.stops = new Set([4110, 4200]); return b.gosub(4100) === line(4110); };
  const often = (offered: (food: number, throwOf: number) => boolean, food: number) => { let k = 0; for (let i = 0; i < 1000; i++) k += +offered(food, (i + 0.5) / 1000); return k; }, ours = (food: number, throwOf: number) => R.foodOffered({ rnd: () => throwOf }, food);
  for (const [food, was, is] of [[0, 250, 650], [49.9, 250, 650], [50, 450, 450], [200, 450, 450]]) assert.deepEqual([often(original, food), often(mended, food), often(ours, food)], [was, is, is], `${food} days`);
});
