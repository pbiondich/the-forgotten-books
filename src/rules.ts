// Questron II rules, recovered by disassembling the original Atari ST program.
// Everything here is pure: state in, numbers out, with the random source passed in.
// Anything NOT recovered from the original is marked STAND-IN.
import { DATA } from './data.ts';

export type Rand = () => number; // unsigned 32-bit integer
export const systemRand: Rand = () => Math.floor(Math.random() * 0x100000000);
/** The original's workhorse roll: 0..101 inclusive. */
export const rnd = (r: Rand) => r() % 102;
const div = (a: number, b: number) => Math.trunc(a / b);

/** "1 hit point", "2 hit points". */
export const count = (n: number, thing: string) => `${n} ${thing}${n === 1 ? '' : 's'}`;
export const RANKS = ['Plebe', 'Adventurer', 'Scout', 'Apprentice', 'Knight'] as const;
export const SPELLS = ['Magic Missile', 'Fireball', 'Sonic Whine', 'Time Sap'] as const;
/** What the Book of Magic takes for each spell, and for Destruct, in hit points. */
export const BLOOD = [35, 70, 120, 120, 120] as const;
export const WEAPONS = ['Dagger', 'Hammer', 'Hatchet', 'Staff', 'Cudgel', 'Rapier', 'Axe', 'Fauchard', 'Sabre', 'Weighted Spear', 'Pike', 'Shortbow', 'Broadsword', 'Crossbow'] as const;
export const ARMORS = ['Rawhide', 'Studded Leather', 'Ring Mail', 'Bar Mail', 'Chain Mail', 'Plate Mail', 'Ribbed Plate'] as const;
export const GOODS = ['Rope & Hooks', 'Mule', 'Pony', 'Camalon', 'Boat', 'Trained Eagle'] as const;
/** Transport slots as the engine numbers them: 0 foot, 1 eagle, 2 boat, 3 mule, 4 pony, 5 camalon. */
export const TRANSPORTS = ['On foot', 'Trained Eagle', 'Boat', 'Mule', 'Pony', 'Camalon'] as const;
export const GOOD_TO_TRANSPORT = [0, 3, 4, 5, 2, 1] as const;

export const WATER = 0, FIELD = 1, FOREST = 2, SWAMP = 3, MOUNTAIN = 4, TOWN = 5;
export function terrainOf(tile: number): number {
  if (tile >= 87 && tile <= 92) return WATER;
  if (tile >= 93 && tile <= 114) return MOUNTAIN;
  if (tile >= 115 && tile <= 131) return SWAMP;
  if (tile >= 136 && tile <= 151) return FOREST;
  if (tile >= 152 && tile <= 185) return FIELD;
  if (tile === 201) return FIELD;
  return TOWN;
}

export interface Hero {
  name: string; hp: number; food: number; gold: number; bank: number;
  charisma: number; strength: number; agility: number; stamina: number; intelligence: number;
  rank: number; weapon: number; armor: number;
  weapons: number[]; armors: number[]; spells: number[];
  rope: boolean; fatigue: number; day: number; wins: number;
}
export function newHero(name: string): Hero {
  const count = (n: number) => Array.from({ length: n }, (_, i) => (i === 0 ? 1 : 0));
  return {
    name, hp: 200, food: 200, gold: 200, bank: 0,
    charisma: 15, strength: 15, agility: 15, stamina: 15, intelligence: 15,
    rank: 0, weapon: 0, armor: 0,
    weapons: count(14), armors: count(7), spells: [0, 0, 0, 0],
    rope: false, fatigue: 0, day: 1, wins: 0,
  };
}
export const hpCap = (rank: number) => (rank >= 4 ? 65535 : (rank + 3) * 100);

// ---- travel ---------------------------------------------------------------
export type Step = 'ok' | 'boat' | 'rope' | 'enter' | 'dismount' | 'no';
const MOVE = DATA.move as readonly number[];
/** What the original's movement table says about stepping onto a terrain. */
export function stepRule(transport: number, terrain: number, rope: boolean): Step {
  const code = MOVE[transport * 7 + terrain];
  if (code === 1) return 'ok';
  if (code === 2) return rope ? 'ok' : 'rope';
  if (code === 3) return 'boat';
  if (code === 4) return 'enter';
  if (code === 6) return 'dismount';
  if (code === 8) return rope ? 'dismount' : 'rope';
  return 'no';
}
export const stepFatigue = (transport: number, terrain: number) => DATA.fatigue[transport * 6 + terrain];

/** Adds fatigue; every 20 points costs one food and passes one day. Returns what happened. */
export function tire(h: Hero, points: number): { ate: number; starved: number; interest: number } {
  const out = { ate: 0, starved: 0, interest: 0 };
  h.fatigue += points;
  while (h.fatigue >= 20) {
    h.fatigue -= 20; h.day++;
    if (h.food > 0) { h.food--; out.ate++; } else { h.hp = Math.max(0, h.hp - 10); out.starved += 10; }
    if (h.day % 256 === 0) { const i = div(h.bank, 20); h.bank = Math.min(65535, h.bank + i); out.interest += i; }
  }
  return out;
}

// ---- meeting creatures ----------------------------------------------------
const CHANCE = [8, 8, 11, 23, 23];
const PICK = [5, 6, 7, 8, 5, 6, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 19, 16, 21, 22, 23, 24, 25, 22, 24, 26, 27, 28, 29, 30, 26, 27, 0, 1, 2, 3, 4, 0, 1];
const STRANGER = [0, 15, 25, 26, 35];
/** What the Realm of Sorcerers puts in place of Landor's creature; 0 leaves it as it is. */
const PICK_FAR = [0, 32, 0, 31, 0, 31, 32, 33, 0, 0, 0, 34, 0, 0, 35, 0, 36, 0, 37, 0, 35, 0, 38, 0, 39, 40, 0, 38, 39, 0, 41, 0, 42, 0, 0];
export function encounterChance(terrain: number, land = 0): number {
  return CHANCE[terrain] - (land && terrain < 2 ? 0 : 4) - (terrain >= 3 ? 4 : 0); // the Realm is worse only on water and open field
}
export interface Encounter { monster: number; count: number; stranger: boolean }
export function rollEncounter(r: Rand, h: Hero, terrain: number, land = 0): Encounter | null {
  if (terrain > 4 || rnd(r) > encounterChance(terrain, land)) return null;
  const size = rnd(r);
  let count = 1 + [67, 80, 88, 94].filter((n) => size >= n).length;
  count = Math.min(count, h.rank + 1);
  if (h.hp < 150) count = 1; else if (h.hp < 250) count = Math.min(count, 2); else if (h.hp < 256) count = Math.min(count, 3);
  if (!land && rnd(r) < STRANGER[terrain]) { // nobody on the Realm's roads means well
    let i = 35 + (r() & 7); if (i > 41) i = 38;
    return { monster: PICK[i], count: 1, stranger: true };
  }
  const i = terrain * 7 + (r() % 7); return { monster: (land && PICK_FAR[i]) || PICK[i], count, stranger: false };
}

// ---- fighting outdoors ----------------------------------------------------
const M = DATA.monsters;
export const monsterName = (m: number) => M.name[m];
export const rollMonsterHp = (r: Rand, m: number) => M.hp[m] + (r() % M.hp[m]);
/** Chance out of 102 that this creature's blow lands on you. */
export const monsterHitChance = (m: number, h: Hero) => div(M.dex[m], h.agility);
export function monsterAttack(r: Rand, m: number, h: Hero): number {
  if (rnd(r) >= monsterHitChance(m, h)) return 0;
  let d = div(M.str[m], 2 + (r() & 1));
  if (r() & 1) d *= 2;
  return Math.max(1, div(d, (h.armor + 2) * h.stamina));
}
export function playerHitChance(m: number, h: Hero): number {
  return M.weak[m] === h.weapon ? 100 : usualHitChance(m, h);
}
/** The same for a creature with no weapon to dread. */
export function usualHitChance(m: number, h: Hero): number {
  const d = div(M.dex[m], h.agility);
  return d > 110 ? 25 : Math.max(25, div((110 - d) * (100 + 5 * h.weapon), 125));
}
/** `far` is 1 in the Realm of Sorcerers, whose creatures shrug off more of a blow. */
export function playerAttack(r: Rand, m: number, h: Hero, far = 0): number {
  if (rnd(r) >= playerHitChance(m, h)) return 0;
  if (M.weak[m] !== 50) {
    return M.weak[m] === h.weapon ? h.strength + 5 + (r() & 31) : 3 + (r() & 3) + (h.weapon >> 1);
  }
  const base = (h.strength - (h.weapon === 0 ? 5 : 0)) * (div(h.weapon, 3) + 2);
  return div(base, 2 + (r() & 3) + 2 * far) + 1;
}
/** The original checks every creature in the group; any one can cut you off. */
export function tryFlee(r: Rand, h: Hero, alive: number): boolean {
  for (let i = 0; i < alive; i++) if (rnd(r) >= h.agility && r() & 1) return false;
  return true;
}
export function killGold(r: Rand, m: number, count: number): number {
  let g = 0;
  for (let i = 0; i < count; i++) g += div(M.gold[m], 1 + (r() & 3));
  return Math.max(2, g);
}

// ---- magic ----------------------------------------------------------------
export function boltDamage(r: Rand, h: Hero, spell: 0 | 1, distance: number): number {
  if (!(rnd(r) < 96 || (r() & 15) < 3 + div(h.intelligence, 2))) return 0;
  return Math.max(3 + (r() & 3), (r() & 31) * (spell + 1) + (spell + 1) * 30 - distance);
}
export const timeSap = (r: Rand) => ((r() & 255) < 2 ? { backfire: true, turns: 3 } : { backfire: false, turns: 7 + (r() & 7) });

// ---- fighting in town -----------------------------------------------------
export const weaponRange = (weapon: number) => (weapon === 11 || weapon === 13 ? 6 : weapon === 9 ? 2 : 1);
export const townHitChance = (h: Hero, land = 0) => Math.min(102, div(h.agility * (100 + 5 * (h.weapon + 1)), 38 + land));
export function townAttack(r: Rand, h: Hero, distance: number, land = 0): number {
  if (rnd(r) >= townHitChance(h, land)) return 0;
  let roll = r() & 127; while (roll >= h.strength) roll = r() & 127;
  return div(((roll + 1) * ((h.weapon + 2) >> 1) + 1) >> 1, Math.max(1, distance)) + 1;
}
export const guardHp = (r: Rand) => 15 + (r() & 15);
export const castleGuardHp = (r: Rand) => 40 + (r() & 15);
/** Gold in a castle chest: a few coins up to 54. */
export const chestGold = (r: Rand) => { const g = (r() & 63) + 5 + (r() & 1) * 5; return g - (g >> 2); };
export const townsfolkHp = (r: Rand) => 3 + (r() & 7);
/** `extra` is 211 for the guards of the Realm. */
export function guardAttack(r: Rand, h: Hero, extra = 0): number {
  if (rnd(r) < h.agility) return 0;
  return div(div((r() & 1 ? 256 : 0) + 300 + extra, h.armor + 2) + 2, h.stamina - div(h.stamina, 3));
}
/** A tomb creature's blow; `s` is its strength. */
export function beastAttack(r: Rand, h: Hero, s: number): number {
  if (r() % 100 < h.agility) return 0;
  return div(div(s + (r() % s), h.armor + 2) + 2, h.stamina - div(h.stamina, 3));
}

/** The worst it can do. */
export const beastMost = (h: Hero, s: number) => div(div(2 * s - 1, h.armor + 2) + 2, h.stamina - div(h.stamina, 3));

// ---- trade ----------------------------------------------------------------
export const BASE = DATA.prices as readonly number[];
/** Town price modifier: 0 none, otherwise 1/n off when bit 7 is set, or 1/n extra. */
export function townPrice(base: number, mod: number): number {
  const n = mod & 127;
  if (!n) return base;
  return mod & 128 ? base - div(base, n) : base + div(base, n);
}
export const spellPrice = (i: number, mod: number) => townPrice(BASE[i], mod);
export const weaponPrice = (i: number, mod: number) => townPrice(BASE[6 + i], mod);
export const armorPrice = (i: number, mod: number) => townPrice(BASE[20 + i], mod);
export const goodsPrice = (i: number, mod: number) => townPrice(BASE[27 + i], mod);
export const sellPrice = (r: Rand, price: number, h: Hero) => div(price, 2) + div(h.charisma, 8) + (r() & 7);
export const foodPerGold = (h: Hero) => Math.min(5, div(h.charisma, 10) + 1);
export const serviceCost = (h: Hero) => 7 + 2 * div(h.charisma, 10);

export type Offer =
  | { kind: 'hp'; amount: number; cost: number }
  | { kind: 'news'; cost: number }
  | { kind: 'weapon' | 'armor'; item: number; cost: number };
/** What a friendly stranger on the road has to sell. */
export function strangerOffer(r: Rand, h: Hero): Offer {
  if (((r() & 7) < 2 && h.hp < 141) || (r() & 3) === 0) {
    const amount = 30 + (r() & 31);
    return { kind: 'hp', amount, cost: amount + 2 + (r() & 15) };
  }
  const which = r() % 3;
  if (which === 0) return { kind: 'news', cost: (r() & 15) + 7 * (h.rank + 1) };
  const mark = (p: number) => p + div(p, 3 + (r() & 7));
  if (which === 1) { const item = r() % (h.rank + 1); return { kind: 'armor', item, cost: mark(BASE[20 + item]) }; }
  const item = r() % (2 * h.rank + 1);
  return { kind: 'weapon', item, cost: mark(BASE[6 + item]) };
}

// ---- theft ----------------------------------------------------------------
export const LOOT_TRIES = 6;
/** Yes, the original really does reward a clumsy thief: the roll must beat agility. */
export const lootWorks = (r: Rand, h: Hero) => rnd(r) > h.agility && (r() & 1) === 1;
export type Loot = { kind: 'gold' | 'food'; amount: number } | { kind: 'weapon' | 'armor'; item: number } | { kind: 'rope' } | { kind: 'nothing' };
export function lootYield(r: Rand, h: Hero, shop: number): Loot {
  if (shop === 2) return { kind: 'weapon', item: r() % [1, 2, 4, 7, 13][h.rank] };
  if (shop === 3) return { kind: 'armor', item: r() % [1, 2, 3, 4, 6][h.rank] };
  if (shop === 4) return h.rope ? { kind: 'nothing' } : { kind: 'rope' };
  if (shop === 6 || shop === 10) return { kind: 'food', amount: 20 + (r() & 63) };
  if ([5, 7, 8, 9, 11].includes(shop)) return { kind: 'gold', amount: 20 + (r() & 63) };
  return { kind: 'nothing' };
}

// ---- casino ---------------------------------------------------------------
export function shuffled(r: Rand): number[] {
  const d = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) { const j = r() % (i + 1); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}
export function handValue(cards: number[]): number {
  let total = 0, aces = 0;
  for (const c of cards) { const v = (c % 13) + 1; if (v === 1) { aces++; total += 11; } else total += Math.min(10, v); }
  while (total > 21 && aces--) total -= 10;
  return total;
}
/** Net change as a multiple of the bet: aces count high, an eight ties. */
export function highLow(card: number, higher: boolean): number {
  const v = handValue([card]);
  return v === 8 ? 0 : v > 8 === higher ? 1 : -1;
}
// Blackjack, changed at Paul's wish: only an ace and a ten-value card, dealt first, pays double (in the original any 21 did), and a hand may be
// doubled or split. Kept from the original: a hand stops at 21, five cards without going over win outright, the dealer stands on 17, and a dealer's
// blackjack beats everything except your own. With perfect play the player gains about 3.7% of the first bet a hand; the original gave 8.3%.
export const cardValue = (c: number) => handValue([c]);
export const isBlackjack = (cards: number[]) => cards.length === 2 && handValue(cards) === 21;
/** A hand that can take no more cards: gone over, at 21, or five cards long. */
export const handFull = (cards: number[]) => handValue(cards) >= 21 || cards.length >= 5;
/** Two cards worth the same may be split, once. */
export const canSplit = (cards: number[]) => cards.length === 2 && cardValue(cards[0]) === cardValue(cards[1]);
/** Won or lost without the dealer: gone over, or five cards. Null means the dealer must play. */
export const handSettled = (cards: number[]): number | null => (handValue(cards) > 21 ? -1 : cards.length >= 5 ? 1 : null);
export function dealerPlays(draw: () => number, dealer: number[]) { while (handValue(dealer) < 17 && dealer.length < 5) dealer.push(draw()); }
/** Net change as a multiple of the hand's bet, once the dealer is done. A 21 in a split hand is not a blackjack. */
export function blackjackPay(cards: number[], dealer: number[], split = false): number {
  if (isBlackjack(cards) && !split) return 2; const settled = handSettled(cards); if (settled !== null) return settled;
  const v = handValue(dealer); return v > 21 ? 1 : Math.sign(handValue(cards) - v) || 0;
}
const SQ_OK = [0, 0, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 1, 0, 0, 1, 1, 1, 1, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 1, 1, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 1, 1, 1, 1, 0, 0];
const SQ_TO = [14, 15, 9, 0, 11, 1, 13, 3, 5, 2, 7, 4, 8, 6, 10, 12, 1, 0, 3, 4, 5, 6, 2, 8, 7, 10, 11, 12, 13, 9, 15, 14, 3, 5, 9, 7, 11, 8, 13, 10, 12, 2, 14, 4, 15, 6, 0, 1, 1, 0, 6, 2, 3, 4, 5, 8, 7, 13, 9, 10, 11, 12, 15, 14];
export const squareNeighbours = (s: number) => [0, 1, 2, 3].filter((d) => SQ_OK[d * 16 + s]).map((d) => SQ_TO[d * 16 + s]);
/** The most the original's houses take on one bet. */
export const MAX_BET = 1000;
/** The ball's walk across the board; the last square is where it lands. About half the time it slips on to a square beside the next one, a diagonal. */
export function rollBall(r: Rand): number[] {
  const path = [[3, 4, 5, 7, 8, 10, 11, 12][r() & 7]];
  for (let steps = 10 + (r() & 7); steps > 0; ) {
    const at = path[path.length - 1], prev = path[path.length - 2] ?? -1, way = (r() & 3) * 16; let to = SQ_TO[way + at];
    if (!SQ_OK[way + at] || to === at || (to === prev && r() & 7)) continue; // it seldom doubles straight back
    const roll = r(); if (roll & 1) { const k = (way + (roll & 32) + 16 + to) & 63; if (SQ_OK[k] && SQ_TO[k] !== at && SQ_TO[k] !== prev) to = SQ_TO[k]; }
    path.push(to); steps--;
  }
  return path;
}
export const squaresPay = (pick: number, landed: number) => (pick === landed ? 6 : squareNeighbours(pick).includes(landed) ? 3 : -1);
