// The original's arithmetic. Everything here is pure: numbers in, numbers out, with the dice passed in.
//
// Beside each rule stands where it is in the original, as program:line ("14E:1351"), so it can be read there and
// checked there: test/rules.test.ts runs those very lines and compares. A rule's throws come in the original's order.
// The original has two kinds of number. Names that end in % drop their fraction, always downward, when something is put
// in them; the rest keep it. `int` marks each place where that happens, so do not take one out because it looks idle.
import { ITEM, type Arm, type Story, type Worn } from './state.ts';
import type { Dice } from './dice.ts';

export const int = Math.floor;
/** Yes as 1, no as 0. The original's own yes is -1, which is why its lines subtract where these add. */
const n = (yes: boolean) => (yes ? 1 : 0);

// ---- what you carry -------------------------------------------------------------------------------------
export const WEAPON_PLACES = [0, 1, 2, 3, 4], ARMOR_PLACES = [5, 6, 7];
export const NO_WEAPON = 0;
export const BOW = 6, COMPOUND_BOW = 8, FIRST_ARMOR = 9;
/** Bows reach across a room; everything else only the next square. */
export const isBow = (kind: number) => kind === BOW || kind === COMPOUND_BOW;

/** After anything changes in the packs the original sorts them: weapons in 0 to 4 and armour in 5 to 7, by kind, then by quality, the
 *  empty places last. What is in hand and worn moves with its thing. [resident code $A789, called as SYS 49260] This is what makes
 *  "place 4 is empty" mean "you have room for a weapon", and "place 7" the same for armour. */
export function tidy(arms: Arm[], weapon: Worn, armor: Worn) {
  const order = (from: number, to: number) => {
    const at = Array.from({ length: to - from + 1 }, (_, i) => from + i), rank = (i: number) => (arms[i].kind || 255) * 256 + arms[i].quality;
    const sorted = [...at].sort((a, b) => rank(a) - rank(b) || a - b), was = sorted.map((i) => ({ ...arms[i] })), slots = [weapon.slot, armor.slot];
    at.forEach((i, k) => { arms[i] = was[k]; });
    sorted.forEach((old, k) => { if (slots[0] === old) weapon.slot = at[k]; if (slots[1] === old) armor.slot = at[k]; });
  };
  order(0, 4); order(5, 7);
}
/** 14E:5005, 118:5005, 13A:5005 keep the fraction; 154:20010 and 122:20400 drop it. */
export const herbHeals = (hp: number, maxHp: number, whole: boolean) => Math.min(maxHp, whole ? int(hp + maxHp / 2) : hp + maxHp / 2);

// ---- levels ---------------------------------------------------------------------------------------------
/** 13A:9003-9004: 200, 300, 500, 800, 1200, 1600, 2200, 2900 for levels 1 to 8, and 4600 for 10. */
export function maxHpAt(level: number) { let hp = 200; for (let i = 1; i <= level; i++) hp += (i - 1) * 100; return hp - 100 * n(level > 5); }
/** The strength a dungeon leaves you with, if you had less: 25, 40, 50. 118:3110 */
export const dungeonStrength = (dungeon: number) => 15 + 10 * dungeon + 5 * n(dungeon > 1);

/** `turns` is pushed forward and held back as you go into any place, to keep the shops in step with the story: the least and the most for
 *  each level. 14E:1210-1234 */
export function paceOf(level: number, copperKey: boolean): { least: number; most: number } {
  if (level <= 2) return { least: 0, most: 5400 };
  if (level === 3) return { least: 4200, most: 10200 };
  if (level === 4) return copperKey ? { least: 11400, most: 13200 } : { least: 7800, most: 11400 };
  return { least: level === 5 ? 13200 : 0, most: 25000 };
}
/** Days and turns never go past this. 14E:30100, 30110 */
export const LAST_DAY = 25000;

// ---- armour and weapons as a fight sees them ------------------------------------------------------------
const quality = (arms: Arm[], w: Worn) => (w.slot === null ? 0 : arms[w.slot].quality);
/** Out of doors: 0 for none, else armour less 9 and a little for quality. 14E:2050 */
export const armorOutside = (arms: Arm[], armor: Worn) => (armor.slot === null ? 0 : quality(arms, armor) / 3.5 + armor.kind - 9);
/** 14E:2052 */
export const weaponOutside = (arms: Arm[], weapon: Worn) => (weapon.slot === null ? weapon.kind : weapon.kind + quality(arms, weapon) / 2.8);
/** In dungeons both count for one or two more. 118:2050-2052 */
export const armorBelow = (arms: Arm[], armor: Worn) => (armor.slot === null ? 1 : quality(arms, armor) / 3.5 + armor.kind - 7);
export const weaponBelow = (arms: Arm[], weapon: Worn) => weapon.kind + 1 + (weapon.slot === null ? 0 : quality(arms, weapon) / 2.8);
/** Towns, the castle and the fortress go by the kind of armour alone: 9 to 13 become 1 to 5. */
const plate = (armor: number) => armor - 8 * n(armor > 0);

// ---- out of doors ---------------------------------------------------------------------------------------
/** What a kind of ground does: the chance of a meeting, that it is a creature found everywhere, and that such a one is friendly. 14E:1450-1454 */
export const GROUND = [
  { meet: 0.67, other: 0.25, friendly: 0.5 }, { meet: 0.51, other: 0.22, friendly: 0.4 }, { meet: 0.67, other: 0.25, friendly: 0.5 }, { meet: 0.9, other: 0.35, friendly: 0.55 }, // mixed, grass, forest, swamp
  { meet: 1.25, other: 0.4, friendly: 0.6 }, { meet: 0.9, other: 0.35, friendly: 0.55 }, { meet: 1.25, other: 0.4, friendly: 0.6 }, { meet: 0.4, other: -1, friendly: null }, // desert, foothills, mountains, water
] as const;
/** The creatures at home on each kind of ground: the first and how many. 14E:1604, 1460-1466. (The research file has the first two the other way round.) */
export const NATIVES = [[3, 4], [11, 6], [17, 4], [21, 4], [25, 3], [28, 4], [28, 4], [7, 4]] as const;
/** The four found everywhere, and the three who may be friends (pixie, strider, farmer). 14E:1606 */
export const ANYWHERE = [3, 4] as const, FRIENDS = [0, 3] as const;

/** 14E:1302 */
export const isMet = (d: Dice, level: number, chance: number) => d.rnd() * (level + 8) <= chance;
/** How many come together: up to one more for every 2500 turns, seven at most, and mostly fewer. 14E:1305-1306 */
export function crowd(d: Dice, turns: number) { const most = Math.min(7, int(turns / 2500 + 1)), r = d.rnd(); return int(r ** (3.2 * r + 0.83) * most + 1); }
/** Other lands are harder: 2 in Tarmalon, 3 on the Three Sisters, 4 on the fortress's island. */
const hard = (land: number) => 2 + land;
/** 14E:1620 */
export const foeHp = (d: Dice, base: number, land: number) => int(base * (0.35 + d.rnd() / 4) * hard(land));
/** 14E:1350 */
export const foeHits = (agility: number, foeAgility: number) => Math.min(0.75, foeAgility / (agility + 10) / 2);
/** Each creature's blow, 0 for a miss, and what they come to. 14E:1351-1360 */
export function foesAttack(d: Dice, foe: { count: number; strength: number; agility: number }, hero: { agility: number; endurance: number }, armor: number, land: number) {
  const chance = foeHits(hero.agility, foe.agility), each: number[] = []; let sum = 0;
  for (let i = 0; i < foe.count; i++) { const hit = d.rnd() <= chance, amount = hit ? ((foe.strength * 1.7 * (d.rnd() + 0.4)) / hero.endurance / (armor + 2)) * hard(land) : 0; each.push(amount); sum += amount; }
  return { each, total: int(sum + 0.9999) };
}
/** The chance of getting away from them. Always, from a friend or when they have stopped you four times. 14E:1002 */
export function getsAway(d: Dice, foe: { agility: number; count: number; friendly: boolean; blocked: number }, agility: number) {
  const a = d.rnd() > (foe.agility * foe.count ** 0.3) / agility / 5, b = d.rnd() < 0.3; return a || b || foe.friendly || foe.blocked > 3;
}
/** Going the other way from something not yet made out. `gap` is 0 toward it, 1 or 3 across, 2 straight away. 14E:1324-1325 */
export function avoids(d: Dice, gap: number) { const a = d.rnd() < 0.65; if (gap === 2 && a) return true; const b = d.rnd() < 0.3; return gap !== 0 && b; }
/** No creature has this as its weakness. */
export const NO_WEAKNESS = 99;
/** The hero's blow out of doors: 0 for a miss. The weapon a creature dreads never misses and does far more; other weapons do little to a
 *  creature that dreads one. 14E:8010-8041 */
export function heroAttack(d: Dice, hero: { strength: number; agility: number }, weapon: { kind: number; value: number }, foe: { agility: number; weakness: number }): { hit: boolean; damage: number } {
  const right = weapon.kind === foe.weakness, chance = right ? 1 : ((hero.agility ** 0.8 / foe.agility) * (18 + weapon.value)) / 11;
  if (d.rnd() >= chance) return { hit: false, damage: 0 };
  let damage = int((hero.strength * (weapon.value / 6 + 0.5)) / (1 + 2 * d.rnd()));
  if (foe.weakness < NO_WEAKNESS && !right) damage = int(d.rnd() * 4 + weapon.value / 1.3 + 1);
  if (right) damage = int(hero.strength + d.rnd() * 20);
  return { hit: true, damage };
}
/** Magic Flame and Firebolt out of doors. 14E:7110-7120 */
export function spellOutside(d: Dice, spell: number, intelligence: number): { hit: boolean; damage: number } {
  if (d.rnd() * 45 > intelligence + 20) return { hit: false, damage: 0 }; return { hit: true, damage: int((spell - 22.5) * 15 * (d.rnd() + 1)) };
}
/** 14E:1500: how low a blow may leave you before you fall unconscious, and mostly never. */
export const faintLine = (d: Dice) => (d.rnd() < 0.4 ? 18 * (0.7 + d.rnd()) : -1000);
/** Flesh for food, over 63 if it is doubtful. 14E:8105, 8130-8140 */
export const FLESH_DOUBTFUL = 63;
export function flesh(d: Dice, met: number, food: number) { let days = 0; for (let i = 0; i < met; i++) days = int(days + (d.rnd() * 0.6 + 0.7) * (food & 63)); return days; }
/** 14E:8210 */
export const spoils = (d: Dice, met: number, gold: number) => int((d.rnd() * 0.6 + 0.7) * met * gold);
/** What a doubtful meal takes. 14E:1062 */
export const sickness = (d: Dice, hp: number) => int(hp / 3 / (1 + d.rnd()));

/** Whether each coin may be on offer, by stage: false not, true yes, 'taken' when it counts as had already. 14E:1258-1277 */
export function coinWanted(d: Dice, stage: number, story: Story, tulip: boolean, intelligence: number): boolean | 'taken' {
  const short = (...displays: number[]) => !displays.every((e) => story.learned[e]);
  switch (stage) {
    case 0: return short(1, 2) || story.exhibits[3] === 0 || tulip;
    case 1: return short(4, 5, 6);
    case 2: { const a = short(7, 8), b = d.rnd() < 0.65; return a || (intelligence < 28 && b); }
    case 3: return short(9, 10);
    case 5: return short(12) || 'taken';
    case 6: return short(13) || 'taken';
    default: return 'taken'; // the turquoise coin (4) is never sold or dropped: it lies in the castle's last chest. 7 is no coin
  }
}
/** The three coins people may sell or creatures drop until you next go into a place, the first one first. 14E:1250-1257 */
export function coinsOnOffer(d: Dice, story: Story, items: number[], intelligence: number): [number, number, number] {
  const offer: number[] = [], had: boolean[] = [], add = (stage: number) => { if (offer.length < 3) offer.push(ITEM.jadeCoin + stage); };
  for (let i = 0; i <= story.coinStage; i++) {
    had[i] = false; if (items[ITEM.jadeCoin + i] > 0) continue;
    const w = coinWanted(d, i, story, items[ITEM.tulip] > 0, intelligence); if (!w) continue; if (w === true) add(i); had[i] = true;
  }
  for (let i = story.coinStage; i >= 0; i--) { if (had[i]) continue; const a = items[ITEM.jadeCoin + i] * d.rnd() < 0.3, b = d.rnd() < 0.4; if (a && b) add(i); }
  while (offer.length < 3) offer.push(0); return offer as [number, number, number];
}
/** What a stranger asks for a coin. 14E:4300. In a town it is the same, but half of it from somebody who has not got that much (154:9010). */
export const coinPrice = (d: Dice, level: number) => int(50 + d.rnd() * level * 20);

/** Potions and food from people on the road. 14E:4025-4040, 4100-4110. MENDED BY PAUL, 26 December 2026: somebody short
 *  of food is offered it more often, 65 times in 100. The original has the sign wrong, .45+.2*(FO<50), and offers it 25 times in 100. */
export const potionOffered = (d: Dice, hp: number) => d.rnd() <= 0.3 + 0.2 * n(hp < 100);
export function potion(d: Dice, hp: number, maxHp: number) { let heals = int(d.rnd() * 40 + 30); if (hp + heals > maxHp) heals = int(maxHp - hp); return { heals, price: int((heals / 3) * (2 + d.rnd())) }; }
export const foodOffered = (d: Dice, food: number) => d.rnd() <= 0.45 + 0.2 * n(food < 50);
export function rations(d: Dice) { const days = int(d.rnd() * 30 + 25); return { days, price: int((days / 2) * (1.5 + d.rnd())) }; }
/** A weapon (or armour) from the road: better ones come with `turns`. 14E:4700-4724 */
export function wayside(d: Dice, armor: boolean, turns: number): { kind: number; quality: number; price: number } {
  const grade = armor ? 11 + turns / 1133 : 10 + turns / 600, best = Math.min(armor ? 4 : 8, grade / 5);
  const kind = Math.max(1, Math.min(int(best), int(best * (0.4 + d.rnd() / 1.3)))), q = int(d.rnd() * Math.min(4, grade - kind * 5));
  if (armor) return { kind: kind + 8, quality: q, price: int(((kind + 8) ** 1.02 + q / 4 - 6) ** 3.2 * (0.6 + d.rnd() * 0.4)) };
  return { kind, quality: q, price: int(((kind ** 1.05 + q / 4 + 2) ** 2.1 * 4 - 10) * (0.6 + 0.4 * d.rnd())) };
}

// ---- waking in the museum -------------------------------------------------------------------------------
/** Whether the armour in a place of the pack is lost with your life: five times in ten for place 5, eight for 6, always for 7. All
 *  weapons are lost, and yet the original throws for place 4 as well. 14E:413 */
export const lostInDeath = (d: Dice, place: number) => d.rnd() * 10 < place * 3 - 10;

// ---- towns ----------------------------------------------------------------------------------------------
/** What a town's own numbers are divided by. 154:25320 */
export const TOWN_SCALE = 99;
/** `guard` is the town's guard agility, already divided. Both throws are always made. 154:2500 */
export function hitsGuard(d: Dice, spell: boolean, agility: number, weapon: number, intelligence: number, guard: number) { const a = d.rnd() < ((agility + 16) * (99 + weapon * 8)) / 7000 / guard, b = d.rnd() < intelligence ** 0.5 * 0.15; return spell ? b : a; }
/** 154:2555 */
export function strikesGuard(d: Dice, strength: number, weapon: number) { const s = int(1 + (strength * (weapon / 2 + 1)) / 4); return int(s / 2 + d.rnd() * s); }
/** 1 for Magic Flame, 2 for Firebolt: 154:2840 and 2555, 122:2840 and 2550. `away` is how many squares off. */
export const spellInTown = (d: Dice, spell: number, away: number) => int(int((spell - 22.5) * (22 + d.rnd() * 22)) / away + 1);
/** 154:3020 and 122:3020: 80 in a town, 99 in the castle and the fortress. */
export const guardMisses = (d: Dice, agility: number, place: 'town' | 'castle') => d.rnd() < agility / (place === 'town' ? 80 : 99);
/** `might` is the town's own, already divided. 154:3030 */
export const guardBlow = (d: Dice, might: number, armor: number, endurance: number) => int((might * (120 + d.rnd() * 250)) / (plate(armor) + 3) ** 0.8 / endurance ** 0.8 + 3);

/** What a shop asks for a weapon or armour, before anything is taken off. 154:4795 */
export const priceOf = (kind: number, q: number) => (kind > 8 ? (kind ** 1.02 + q / 3.5 - 6) ** 3.2 : (kind ** 1.05 + q / 2.8 + 2) ** 2.1 * 4 - 10);
export const askedFor = (kind: number, q: number) => int(priceOf(kind, q));
/** The best that shops have yet: a kind and its quality. 154:4570-4580, 4670-4680 */
export function bestInStock(armor: boolean, turns: number) { const s = armor ? Math.min(24, 6 + turns / 1133) : Math.min(44, 10 + turns / 600), k = int(s / 5); return { kind: k + (armor ? 9 : 0), quality: int(s - k * 5) }; }
/** What an arms shop pays, "exactly": four fifths of what the buy-back shop starts from. 154:4797-4798 */
export const worthToShop = (kind: number, q: number, charm: number) => { const s = priceOf(kind, q); return Math.min(s, int((s * charm ** 0.7) / 11)); };
export const soldToShop = (kind: number, q: number, charm: number) => int(worthToShop(kind, q, charm) * 0.8);
/** The buy-back shop's first offer. The haggling itself is 154:7250-7590. */
export const firstOffer = (d: Dice, worth: number) => int((worth * 6) / 14 + (d.rnd() * worth) / 14);
/** Gold for a day's food; charm lowers it. 154:4340 */
export const foodPrice = (charm: number) => int(13 - charm / 7) / 10;
/** Five of six spells have a set price; Seek Spell grows with your level. `rate` is the town's own, already divided. 154:4910-4915 */
export const magicPrice = (spell: number, level: number, rate: number) => int([25, 50, 120, 150, 300, 10 + level * 30][spell - ITEM.flame] * rate);
export const curePrice = (hp: number, maxHp: number, rate: number) => int(((maxHp - hp) / 2) * rate + 0.9), herbPrice = (maxHp: number, rate: number) => int((maxHp / 3) * rate) + 30; // 154:5330
export const raftPrice = (rate: number) => int((rate * 1200) / 15 ** 0.6), climbingPrice = (rate: number) => int(30 * rate); // 154:5205, 5270
/** Interest on at most 5000 gold: Paul's choice, after the disk release. 154:5007-5008 */
export const withInterest = (bank: number, day: number, since: number) => int(bank + (Math.min(5000, bank) * (int(day) - since)) / 999);
export const fortunePrice = (gold: number) => 5 + int(gold ** 0.5 / 9); // 154:8505
export const letterPay = (d: Dice) => 95 + int(d.rnd() * 3) * 15; // 154:4302
/** 154:8210, 8240, 8070 */
export const mostLent = (level: number) => level * 200, owedFor = (lent: number) => int(1.5 * lent), leastPaid = (owed: number, gold: number) => { const s = int(owed * 0.3) + 1; return s <= gold ? s : gold > 30 ? gold - 10 : gold; };

// ---- the castle and the fortress ------------------------------------------------------------------------
/** The fortress's guards are as nimble as you: `guard` is agility / 26 there, 1 in the castle. 122:2502, 25810 */
export function hitsCastleGuard(d: Dice, spell: boolean, agility: number, weapon: number, intelligence: number, guard: number) { const a = d.rnd() < ((agility + 13) * (99 + weapon * 11)) / 7500 / guard, b = d.rnd() < intelligence ** 0.5 * 0.17; return spell ? b : a; }
/** 122:2550 */
export function strikesCastleGuard(d: Dice, strength: number, weapon: number) { const s = int((strength * (weapon / 2 + 1)) / 7); return int(s + 2 * d.rnd() * s); }
/** 122:2840, 2550: a fifth of it in the fortress. */
export function spellInCastle(d: Dice, spell: number, away: number, fortress: boolean) { let s = int((spell - 22.5) * (28 + d.rnd() * 28)); if (fortress) s = int(s / 5); return int(s / away); }
/** 122:3200 */
export const castleBlow = (d: Dice, floor: number, fortress: boolean, armor: number, endurance: number) => int((floor ** 1.8 * (fortress ? 3.5 : 1) * (300 + d.rnd() * 600)) / (plate(armor) + 2) / endurance ** 0.9 + 2);

// ---- dungeons -------------------------------------------------------------------------------------------
/** What a beast's blow is measured by. 118:2053 */
export const beastMight = (dungeon: number, level: number, armor: number) => int(((10 * (dungeon + n(dungeon === 3))) / (armor + 3)) * (level + 6));
export const beastHits = (d: Dice, agility: number) => d.rnd() * 70 > agility, beastBlow = (d: Dice, might: number) => int((d.rnd() + 0.5) * might); // 118:6030, 6050
export const beastHp = (d: Dice, kind: number, dungeon: number) => int((kind + 15 + 15 * d.rnd()) * 2.4 * dungeon); // 118:6530
/** A fall through a hidden hole hurts 1.6 times as much as any other trap. 118:1180 */
export const trapHurts = (d: Dice, dungeon: number, hole: boolean) => int((d.rnd() * 50 + 10) * dungeon ** 1.6 * (1 + 0.6 * n(hole)));
/** `strong`: with Psycho Strength, 2.5 where it is otherwise 1.5. (The original's yes is -1; the research file that says 0.5 took it for 1.) 118:7020-7030 */
export const hitsBeast = (d: Dice, agility: number) => d.rnd() * 70 < agility + 30;
export const strikesBeast = (d: Dice, strength: number, weapon: number, strong: boolean) => int(((d.rnd() + 0.5) / 45) * (strength + 30) * (weapon + 4) * (1.5 + n(strong)));
/** 118:8035-8045. Both throws are always made. */
export function spellBelow(d: Dice, spell: number, away: number, intelligence: number) { const a = d.rnd() * 45 > intelligence + 15, b = d.rnd() < 0.05; if (a || b) return { hit: false, damage: 0 }; return { hit: true, damage: int((1 / away + 0.3) * 45 * (1 + d.rnd()) * (1 + n(spell === ITEM.firebolt))) }; }
export const chestGold = (d: Dice, dungeon: number, level: number) => int((level + dungeon * 10) * 20 * d.rnd() + 60); // 118:4545
/** The two halves of `spellBelow`, for a spell that is shot where nobody stands: then the second is not thrown. 118:8035, 8045 */
export function fizzlesBelow(d: Dice, intelligence: number) { const a = d.rnd() * 45 > intelligence + 15, b = d.rnd() < 0.05; return a || b; }
export const burnsBelow = (d: Dice, spell: number, away: number) => int((1 / away + 0.3) * 45 * (1 + d.rnd()) * (1 + n(spell === ITEM.firebolt)));
/** A weapon or armour out of a chest, better as `turns` go by; from a third of the best there can be yet up to all of it. Any quality. 118:4560-4564 */
export function findBelow(d: Dice, armor: boolean, turns: number): Arm {
  const best = Math.min(armor ? 4 : 8, ((armor ? 6 : 10) + turns / (armor ? 1133 : 600)) / 5), kind = Math.max(1, best - (2 / 3) * d.rnd() * best); return { kind: int(kind) + (armor ? 9 : 0), quality: int(d.rnd() * 5) };
}
/** What a box does for you, before your most is looked at. 118:4610 */
export const boxHeals = (d: Dice, level: number) => int((0.5 + d.rnd()) * level * 50 + 20);
