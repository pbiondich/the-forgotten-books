// Kelfor Castle and the Warlord's fortress, two floors each, on one set of rules. The original's program 122, "CASDRV": read it beside
// data/listings/122-castle.bas. Each part says which lines it is. test/castle.test.ts plays thousands of turns here and in those lines, on the same
// dice, with the original's own machine code for guards, doors and chests, and compares everything.
//
// The hero covers two squares by two and (x, y) is the one at the top left, as for the guards (guards.ts). Where he is goes by the highest number under
// him (`under`), and stepping on some numbers does something (`tread`). `castle.changed` is what is no longer as the map has it, on the floor he is on:
// the other floor begins afresh each time, guards and locked doors and all, but for the chests, which stay empty for good.
// The original's V% (1 the castle, 2 the fortress) is `g.s.place`. Neither time nor food passes in here.
import type { Game, PlaceModule } from './game.ts';
import { restart, rndZero, StateDice } from './dice.ts';
import { anyoneNear, GONE, guardsStep, howMany, trace, TREAD, tryStep, under, type Ground } from './guards.ts';
import { BEYOND, CHESTS, FLOORS, SPELL_NAMES, UPPER_CHESTS } from './pack/castle.ts';
import { PACK } from './pack.ts';
import * as R from './rules.ts';
import { EXHIBIT, ITEM, type CastleVisit, type Dir, type Spot, type State } from './state.ts';
import { baron, casandra, wizard } from './story.ts';
import type { Command, Turn } from './turn.ts';

const COMPASS = ['north', 'east', 'south', 'west'] as const;
/** Two people who are somebody: the first in the fortress's lists plays the Warlord whenever he is there, and one on its first floor is the jailer. */
const WARLORD = 0, JAILER = 18;
/** What the Warlord can stand, how hard the Compendium strikes at first, and the most the siren comes to. 7250, 5510, 460 */
const WARLORD_HP = 420, COMPENDIUM_MIGHT = 140, SIREN_TOP = 15800;
const AXE = 7, GUARD_ARMOR = 12, GOOD = 2;
/** The people who are played by the story's program. A test puts something else in their stead, to see the hand-over by itself. */
export const others = { wizard, baron, casandra };

const here = (g: Game) => g.s.castle!, inFortress = (s: State) => s.place === 'fortress', floorOf = (s: State) => FLOORS[inFortress(s) ? 'fortress' : 'castle'][s.castle!.floor - 1];
/** What is on a square now; a page draws from this. The original counts straight on from the end of a row into the next one. */
export const tileOf = (s: State, x: number, y: number): number => { const f = floorOf(s), c = x + y * f.width; return s.castle!.changed[c] ?? f.tiles[c] ?? 0; };
/** The floor the hero is on as a Ground, for walking, guards and blows (guards.ts). */
export const groundOf = (s: State): Ground => { const f = floorOf(s); return { kind: inFortress(s) ? 'fortress' : 'castle', width: f.width, height: f.height, tile: (x, y) => tileOf(s, x, y), put: (x, y, tile) => { s.castle!.changed[x + y * f.width] = tile; } }; };
const standingOn = (g: Game) => under(groundOf(g.s), here(g).x, here(g).y);

export const castle: PlaceModule = {
  commands: ['armor', 'fight', 'hold', 'magic', 'open', 'pass', 'speak', 'take', 'use', 'weapon', 'xamine'], // 230
  lowAt: (s) => 30 + (s.castle?.alarm ? 45 : 0) + (inFortress(s) ? 475 : 0), // 310
  *arrive(g) { arrive(g); },
  // 400-500 for a step, 700-800 for a command: the hero, then the guards, then whatever else is after him.
  *turn(g, call) {
    if (!g.s.castle) arrive(g); /* a game saved here before there was a castle */ const v = here(g), fortress = inFortress(g.s); let stepped = false;
    if (call.do === 'move') { if (fortress && v.held === 1 && !lostForGood(g.s)) g.say('castle.paralyzed'); else { if (v.held === 1) v.held = 2; stepped = true; walk(g, call.way); } } else if (call.do !== 'arrive') yield* command(g, call.do);
    const near = v.alarm && v.guise === 'none' ? guardsMove(g, v, fortress) : beside(v, v);
    if (stepped) { if (v.floor === 2 && v.guise === 'none' && !fortress) alarm(g, true); siren(g); } // only a step gives you away on the private level
    if (v.alarm && v.close > 0) guardsAttack(g, near); if (v.gas > 0) breathe(g); if (v.attack > 0) compendiumAttacks(g); if (v.warlord > 0) warlordAttacks(g);
  },
};

// ---- coming in, and the floors --------------------------------------------------------------------------
/** 100-160, 25000-25990 */
function arrive(g: Game) {
  const s = g.s, fortress = inFortress(s); s.magic = ITEM.nothing; const f = FLOORS[fortress ? 'fortress' : 'castle'][0], acting = howMany(f.people as Spot[]), beyond = fortress ? BEYOND.fortress : BEYOND.castle; restart(g.dice); /* SYS 6154 */
  s.castle = {
    floor: 1, x: fortress ? 4 : 39, y: fortress ? 34 : 87, alarm: false, guards: f.people.map((p) => ({ ...p, hp: 0 })), acting, guardsLeft: acting, close: 0, changed: {}, guise: 'none', seedsLeft: true, gas: 0, suspicion: false, box: 0, frozen: false,
    held: 0, attack: 0, herbsAtRisk: 0, warlord: 0, grabbed: false, siren: 0, alarmLevel: 0, beyond,
  }; makeFloor(g);
}
/** The chests that were emptied before stand open, and the guards are given their hit points: 30, 50 on the private level, 140 in the fortress. 360-381. Each
 *  of them costs a throw, for a fraction that the original then drops. The fortress's second floor never comes here: `lowerFortress`. */
function makeFloor(g: Game) {
  const s = g.s, v = here(g), w = floorOf(s).width; if (!inFortress(s)) CHESTS.forEach((c, n) => { if (s.chests[n] < 0 && n < UPPER_CHESTS === (v.floor === 1)) for (let i = 0; i < 3; i++) { v.changed[c.x + i + c.y * w] = 159 + i; v.changed[c.x + i + (c.y + 1) * w] = 164 - i; } }); // SYS 6214
  for (const p of v.guards) { g.dice.rnd(); p.hp = 30 + (inFortress(s) ? 110 : 0) + (v.floor === 2 ? 20 : 0); }
}
/** Another floor, everybody at his place in the pack. How many take part is not reckoned anew by the castle's stairs. */
function toFloor(g: Game, floor: 1 | 2, x: number, y: number) {
  const v = here(g); v.floor = floor; v.changed = {}; floorOf(g.s).people.forEach((p, i) => { v.guards[i].x = p.x; v.guards[i].y = p.y; }); v.x = x; v.y = y; g.tell({ e: 'floor', floor, how: 'climb' }); g.tell({ e: 'moved', x, y, how: 'put' });
}
/** 1620-1690 */
function stairs(g: Game) {
  const v = here(g); if (v.alarm) guardsMove(g, v, false); /* here whatever you look like */ const up = v.floor === 2; if (up) toFloor(g, 1, 45, 4); else toFloor(g, 2, 37, 6);
  beyond(g, up ? BEYOND.castle : BEYOND.inside); makeFloor(g); if (!up && v.guise === 'none') g.say('castle.privateLevel');
}
/** 2300-2340. The way back closes. Unlike the castle's stairs it counts the guards and does not give them new hit points: each has what the one of his number on the floor
 *  above was left with, so where one was killed there his namesake here falls at the first blow. Kept. */
function lowerFortress(g: Game) { const v = here(g); toFloor(g, 2, 11, 7); v.acting = v.guardsLeft = howMany(v.guards); restart(g.dice); put(g, [[10, 7, 54], [10, 8, 55]]); g.sound(20); }
function beyond(g: Game, tile: number) { here(g).beyond = tile; g.tell({ e: 'beyond', tile }); } // SYS 6190

// ---- the map as it changes ------------------------------------------------------------------------------
function put(g: Game, cells: readonly (readonly [x: number, y: number, tile: number])[]) { const v = here(g), w = floorOf(g.s).width; for (const [x, y, t] of cells) v.changed[x + y * w] = t; g.tell({ e: 'altered', cells: cells.map(([x, y]) => x + y * w), tiles: cells.map((c) => c[2]) }); }
/** A stretch of floor, row by row: one number, or any of so many `kinds` from it on, at a throw a square. 20295, 1995 */
function fill(g: Game, [x1, x2]: readonly number[], [y1, y2]: readonly number[], tile: number, kinds = 0) { const cells: [number, number, number][] = []; for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) cells.push([x, y, kinds ? tile + R.int(g.dice.rnd() * kinds) : tile]); put(g, cells); }
/** The same with one kind, where the original throws all the same. */
function lay(g: Game, x: readonly number[], y: readonly number[], tile: number) { for (let i = (x[1] - x[0] + 1) * (y[1] - y[0] + 1); i > 0; i--) g.dice.rnd(); fill(g, x, y, tile); }
const ICE = 19, GAS = 23;

// ---- the guards -----------------------------------------------------------------------------------------
const reach = (a: number, b: number) => Math.abs(a - b) <= 2;
/** Who can reach somebody at a square. Walls are no help: the original does not look at them. */
const beside = (v: CastleVisit, to: Spot) => v.guards.flatMap((p, i) => (i < v.acting && p.x !== GONE && reach(p.x, to.x) && reach(p.y, to.y) ? [i] : []));
/** Everybody near enough takes a step toward a square. Who could reach it already is counted, and is given back. SYS 6157 */
function guardsMove(g: Game, to: Spot, closing: boolean): number[] {
  const v = here(g), near = beside(v, to), was = v.guards.map((p) => ({ x: p.x, y: p.y })); v.close = guardsStep(g.dice, groundOf(g.s), v.guards, v.acting, { x: to.x, y: to.y }, closing);
  v.guards.forEach((p, at) => { if (p.x !== was[at].x || p.y !== was[at].y) g.tell({ e: 'walks', at, x: p.x, y: p.y }); }); return near;
}
function alarm(g: Game, on: boolean) { const v = here(g); if (v.alarm === on) return; v.alarm = on; g.tell({ e: 'alarm', on }); }
function guise(g: Game, as: CastleVisit['guise']) { const v = here(g); if (v.guise === as) return; v.guise = as; g.tell({ e: 'guise', guise: as }); }
/** Somebody is set down on the map. POKE 6026, 6090 */
function setDown(g: Game, at: number, x: number, y: number) { Object.assign(here(g).guards[at], { x, y }); g.tell({ e: 'arrives', at, x, y }); }
function takeOff(g: Game, at: number, why: 'slain' | 'vanished') { const p = here(g).guards[at]; p.x = p.y = GONE; g.tell({ e: why, at }); } // SYS 6169
/** The alarm's note climbs, one for every 42 steps. 460 */
function siren(g: Game) { const v = here(g); if (v.siren <= 0) return; if (v.siren < SIREN_TOP) v.siren += 3; if (v.siren % 126 === 0) g.sound(3, v.siren / 126); }

/** 3000-3100. They leave you alone while you cannot be seen, and while the Warlord is at you. How many there are is what the last step came to, also when nobody
 *  has stepped since. */
function guardsAttack(g: Game, near: number[]) {
  const s = g.s, v = here(g), h = s.hero; if (v.guise === 'invisible' || v.warlord > 0) return;
  for (let i = 0, n = v.close; i < n; i++) {
    g.told('castle.attackedBy'); const at = near[i] ?? -1; if (R.guardMisses(g.dice, h.agility, 'castle')) { g.tell({ e: 'attacked', by: 'guard', blows: [{ at, amount: 0 }], total: 0 }); g.told('castle.missed'); g.sound(14); continue; }
    blow(g, 'guard', R.castleBlow(g.dice, v.floor, inFortress(s), s.armor.kind, h.endurance), at);
  }
}
/** 3210-3215 */
function blow(g: Game, by: 'guard' | 'gas', amount: number, at = -1) { g.tell({ e: 'attacked', by, blows: by === 'guard' ? [{ at, amount }] : [], total: amount }); g.sound(12); g.told('castle.blow', { amount }); hurt(g, amount); }
/** 3220 */
function hurt(g: Game, amount: number) { g.change('hp', -amount); if (g.s.hero.hp <= 0) goOut(g); }
/** 3800-3810 */
function breathe(g: Game) { const v = here(g), t = standingOn(g); if (t < GAS || t > GAS + 2) return; const amount = R.int(v.gas + g.dice.rnd() * 50); g.told('castle.gasDamage'); blow(g, 'gas', amount); }
/** 5500-5597. The first time it only wakes. It also burns herbs of somebody who has more than 24. */
function compendiumAttacks(g: Game) {
  const s = g.s, v = here(g), d = g.dice, had = s.items[ITEM.herbs]; if (s.items[ITEM.compendium] > 0) return; if (!v.attack) { v.attack = COMPENDIUM_MIGHT; v.herbsAtRisk = R.int(had / 9); return g.sound(2); }
  const amount = R.int(v.attack / 2 + (rndZero(d) * v.attack) / 2); g.tell({ e: 'attacked', by: 'compendium', blows: [], total: amount }); g.told('castle.compendiumAttack', { amount }); g.sound(32, 0);
  const burnt = had > 24 ? R.int(v.herbsAtRisk / 2 + (rndZero(d) * v.herbsAtRisk) / 2) : 0; if (burnt > 0) { g.give(ITEM.herbs, -burnt); g.say('castle.herbsDestroyed', { count: burnt, thing: PACK.items[ITEM.herbs] }); } hurt(g, amount);
}
/** 5700-5740. Wherever he stands. */
function warlordAttacks(g: Game) { const amount = R.int(80 + g.dice.rnd() * 99); g.tell({ e: 'attacked', by: 'warlord', blows: [{ at: WARLORD, amount }], total: amount }); g.told('castle.warlordAttack', { amount }); g.sound(31, 1); hurt(g, amount); }

// ---- walking, and what the floor does -------------------------------------------------------------------
/** 420-440 */
function walk(g: Game, way: Dir) {
  const v = here(g), t = tryStep(groundOf(g.s), v.guards, v.acting, v.x, v.y, way); if (t.x !== v.x || t.y !== v.y) { v.x = t.x; v.y = t.y; g.tell({ e: 'moved', x: v.x, y: v.y, how: 'step' }); }
  if (t.tread === TREAD.fine) return g.told('castle.walk', { way: COMPASS[way] }); if (t.tread === TREAD.out) goOut(g); if (t.tread < TREAD.out) { g.tell({ e: 'bump' }); g.told('castle.nowhere'); return g.sound(30); } tread(g, t.tread);
}
/** 1602-1610, 2100, 2360. The numbers are the original's for what was stepped on: 4 to 7 in the castle, 8 to 19 in the fortress. */
function tread(g: Game, what: number) {
  const v = here(g);
  switch (what) {
    case 4: return stairs(g);
    case 5: case 6: return secretWay(g, what === 5);
    case 7: return gasTrap(g);
    case 8: case 9: return trapRoom(g, what);
    case 10: return tunnel(g);
    case 11: rush(g); v.x++; return g.tell({ e: 'moved', x: v.x, y: v.y, how: 'put' }); // one way only: you are pushed east
    case 12: return eyed(g);
    case 13: return lowerFortress(g);
    case 14: return beyond(g, 104); case 15: return beyond(g, BEYOND.fortress); // -1 for yes: 104-29 is 75, the sea
    case 16: return warlordScene(g);
    case 17: put(g, [11, 12, 13, 14].flatMap((x) => [[x, 72, 54], [x, 70, 0]] as const)); return g.sound(20); // the way out behind you closes
    case 18: if (v.alarmLevel < 2) { lights(g, 1); v.siren = 7500; } return g.sound(3, R.int(v.siren / 125));
    case 19: if (v.alarmLevel < 2) { lights(g, 2); v.siren = 10002; } return g.sound(3, R.int(v.siren / 125));
  }
}
function lights(g: Game, level: CastleVisit['alarmLevel']) { const v = here(g); if (v.alarmLevel === level) return; v.alarmLevel = level; g.tell({ e: 'siren', level }); }
/** 1800-1891. Out by the edge of the map, alive, or out of this life. THE ONLY LINE that makes the fortress rubble (`guardians` 4) is 1850, here: Paul had the bandits of the open
 *  country leave alone whoever has got that far (docs/decisions.md), so nothing else may ever set it. */
function goOut(g: Game): never {
  const s = g.s, alive = s.hero.hp > 0, fortress = inFortress(s), scroll = s.items[ITEM.compendium]; g.sound(2);
  if (alive) g.told('castle.goOutside'); else { g.tell({ e: 'fell', how: 'died' }); g.told('castle.died'); g.put('hp', 0); if (fortress && scroll) g.give(ITEM.compendium, -scroll); }
  if (alive && fortress) { if (scroll > 0) { s.story.guardians = 4; g.tell({ e: 'scene', id: 'explosion' }); g.sound(37); g.say('castle.explodes'); } else g.say('castle.forgot'); }
  g.sound(1); g.go('overworld');
}
/** 1900-1910. The dark room is laid bare; from its far side a way on opens, too. */
function secretWay(g: Game, onward: boolean) { g.sound(onward ? 39 : 35); fill(g, [2, 16], [13, 26], 6); g.sound(2); if (onward) fill(g, [7, 10], [6, 20], 2); }
/** 1700-1730. KEPT BY PAUL, 27 December 2026: three squares of a door go up in the great hall, (57 to 59, 32), and nothing in the gas room. */
function gasTrap(g: Game) { const v = here(g); g.sound(35); g.tell({ e: 'scene', id: 'gasTrap' }); g.say('castle.gasTrap'); fill(g, [11, 23], [79, 89], GAS, 3); put(g, [[57, 32, 165], [58, 32, 165], [59, 32, 165]]); v.gas = g.s.hero.maxHp / 4; alarm(g, true); }
/** 1920-1995. The first of the two rooms you go into catches you, and from then on only that one ever does. CLOSED BY PAUL, 27 December 2026: the alarm is over when you wake, as in the towns' jail. In the original it goes
 *  on, and then the jailer may set out for you at once, be caught behind the wall and never come [4400]. */
function trapRoom(g: Game, room: number) {
  const s = g.s, v = here(g), caught = s.story.gasRoom; if (caught > 0 && caught !== room) return; const x = room === 9 ? 44 : 39; g.tell({ e: 'scene', id: 'trapRoom' }); put(g, [22, 27].flatMap((y) => [[x, y, 107], [x + 1, y, 108], [x + 2, y, 107]] as const));
  g.say('castle.slamShut'); g.sound(20); fill(g, [x, x + 2], [23, 26], GAS, 3); g.tone(47, 170, 1, 200); g.say('castle.gasFills'); g.tone(47, 10, 1, 255); g.say('castle.fallAsleep'); g.tell({ e: 'fell', how: 'unconscious' }); lay(g, [39, 41], [22, 27], 12); lay(g, [44, 46], [22, 27], 12);
  for (const a of s.arms) a.kind = 0; s.weapon = { slot: null, kind: 0 }; s.armor = { slot: null, kind: 0 }; g.tell({ e: 'packs' }); v.x = 25; v.y = 45; alarm(g, false); s.story.gasRoom = room; g.tell({ e: 'moved', x: 25, y: 45, how: 'put' }); g.tell({ e: 'woke', where: 'jail' });
}
const rush = (g: Game) => { g.sound(2); g.tone(141, 2, 2, 10); };
/** 2000-2030. From the shore under the rock and back again to the first hall: a square at a time, each of them told. */
function tunnel(g: Game) {
  const v = here(g), sweep = (from: number, to: number) => { for (v.x = from; v.x <= to; v.x++) { g.tell({ e: 'moved', x: v.x, y: v.y, how: 'put' }); rush(g); } }; g.tell({ e: 'scene', id: 'tunnel' });
  sweep(13, 24); v.y = 63; sweep(11, 97); sweep(11, 97); v.y = 34; sweep(25, 37); g.tell({ e: 'moved', x: v.x, y: v.y, how: 'put' });
}
/** 2200-2210. Once, and nothing comes of it. */
function eyed(g: Game) { const v = here(g); if (v.alarm || v.suspicion || v.guardsLeft < 10) return; v.suspicion = true; g.say('castle.eyed'); g.sound(35); }

// ---- commands -------------------------------------------------------------------------------------------
/** 700-705 */
function* command(g: Game, what: Command): Turn {
  switch (what) {
    case 'armor': case 'weapon': g.sort(); return yield* g.chooseArm(what); // 1200-1240
    case 'hold': g.sort(); return yield* g.chooseHeld();
    case 'fight': g.told('castle.fightWith', { weapon: PACK.arms[g.s.weapon.kind] }); return yield* aim(g); // 2400
    case 'magic': return yield* magic(g);
    case 'open': return open(g);
    case 'speak': return yield* speak(g);
    case 'take': return take(g);
    case 'use': return use(g);
    case 'xamine': return xamine(g);
  }
}
/** A spell on its way: which, and how hard it is before it has flown. */
interface Shot { spell: number; power: number }
const spellName = (spell: number) => SPELL_NAMES[spell - ITEM.flame];
/** 2405-2480. A spell reaches ten squares and so does a bow, and a spell from somebody who has a bow in hand nineteen. In the fortress bows are no use. */
function* aim(g: Game, shot?: Shot): Turn {
  const s = g.s, v = here(g), fortress = inFortress(s), bow = R.isBow(s.weapon.kind), way = yield* g.way('castle.whichWay'); g.told('castle.toward', { way: COMPASS[way] });
  if (fortress && bow && !shot) { g.sound(13); return g.say('castle.arrowDrops'); }
  const range = 1 + (bow ? 9 : 0) + (shot ? 9 : 0), met = trace(groundOf(s), v.guards, v.acting, v.x, v.y, way, range); g.tell({ e: 'aimed', way, with: shot?.spell ?? s.weapon.kind, spell: !!shot, range, away: met.away, met: met.what });
  if (met.what === 'guard') { if (fortress && v.floor === 1 && met.at === JAILER) return killJailer(g); return strikeGuard(g, met.at, met.away, shot); }
  const tile = met.what === 'wall' ? met.tile : 0; if (fortress ? tile === 79 || tile === 80 : tile > 164 && tile < 172) { g.say('castle.doorHolds'); return g.sound(30); }
  if (fortress && tile > 159 && tile < 164) return g.say('castle.compendiumMissed'); if (shot) g.sound(shot.spell + 9, 0); g.say('castle.nothingHit');
}
/** 2500-2600, 2700. While the Warlord fights, every blow that lands on anybody is his; and he falls only with the one who is struck down after his strength is gone. Kept. */
function strikeGuard(g: Game, at: number, away: number, shot?: Shot) {
  const s = g.s, v = here(g), h = s.hero, d = g.dice, p = v.guards[at], him = v.warlord > 0, what = { at, with: shot?.spell ?? s.weapon.kind, spell: !!shot };
  if (!R.hitsCastleGuard(d, !!shot, h.agility, s.weapon.kind, h.intelligence, inFortress(s) ? h.agility / 26 : 1)) {
    alarm(g, true); g.tell({ e: 'struck', ...what, hit: false, amount: 0, left: Math.max(0, him ? v.warlord : p.hp) }); if (shot) { g.sound(shot.spell + 9); return g.told('castle.fizzles', { spell: spellName(shot.spell) }); } g.told(him ? 'castle.warlordMissed' : 'castle.guardMissed'); return g.sound(13);
  }
  guise(g, 'none'); alarm(g, true); const amount = shot ? R.int(shot.power / away) : R.strikesCastleGuard(d, h.strength, s.weapon.kind); if (shot) g.sound(shot.spell + 7, R.int(away / 3)); else g.sound(11);
  p.hp -= amount; if (him) v.warlord += (v.warlord === amount ? 1 : 0) - amount; // never exactly 0, which would mean that he is not there
  g.tell({ e: 'struck', ...what, hit: true, amount, left: Math.max(0, him ? v.warlord : p.hp) }); g.told(him ? 'castle.warlordStruck' : 'castle.guardStruck', { amount }); if ((him && v.warlord > 0) || p.hp > 0) return;
  if (shot) { g.sound(2); if (v.grabbed) g.sound(10); } g.told(him ? 'castle.warlordKilled' : 'castle.guardKilled'); g.sound(15); v.guardsLeft--; takeOff(g, at, 'slain'); if (v.close > 0) v.close--; if (v.warlord < 0) warlordFalls(g);
}
/** 2800-2850 */
function* magic(g: Game): Turn {
  const s = g.s, spells = [ITEM.flame, ITEM.firebolt] as number[], spell = yield* g.pick('castle.whichMagic', undefined, [...spells.map((id) => ({ id, label: spellName(id), count: s.items[id] })), { id: 0, label: PACK.items[0] }], s.magic === ITEM.firebolt ? ITEM.firebolt : ITEM.flame); if (!spell) return;
  if (s.items[spell] < 1) return g.say('castle.haveNo', { spell: spellName(spell) }); s.magic = spell; g.give(spell, -1); g.told('castle.attackWith', { spell: spellName(spell) }); yield* aim(g, { spell, power: R.spellInCastle(g.dice, spell, 1, inFortress(s)) });
}

/** 4000-4090 */
function* speak(g: Game): Turn {
  const s = g.s, v = here(g), t = standingOn(g);
  if (inFortress(s)) { if (t === 208) return callJailer(g); if (t === 210) return g.say('castle.shutTrap'); }
  else { if (t === 210) return yield* others.wizard(g); if (t === 204) return yield* others.baron(g); if (t === 211) return yield* others.casandra(g); if (t === 203 && s.story.exhibits[EXHIBIT.guardian] !== 0) { g.say('castle.password'); tryKey(g, PASSWORD); return g.sound(39); } }
  if (!anyoneNear(v.guards, v.acting, v.x, v.y)) return g.say('castle.nobody'); if (inFortress(s) && !v.alarm) return g.say('castle.greetings'); g.say(v.guise === 'invisible' ? 'castle.startled' : 'castle.ignores');
}
const JAIL_DOOR = [25, 26, 27] as const, CELL = [[25, 29], [45, 49]] as const, jailDoor = (g: Game, tile: 0 | 79) => put(g, JAIL_DOOR.map((x) => [x, 50, tile] as const)); // 4450
/** 4400-4460. Everybody in earshot comes twelve steps, and one more through the door. From then on he only shouts. */
function callJailer(g: Game) {
  const v = here(g); g.tell({ e: 'scene', id: 'jailer' }); g.say('castle.walksOver'); for (let i = 0; i < 12; i++) guardsMove(g, { x: 26, y: 48 }, true); jailDoor(g, 0); guardsMove(g, { x: 26, y: v.y }, true); jailDoor(g, 79); guardsMove(g, { x: 26, y: 48 }, true); g.say('castle.shutTrap'); lay(g, ...CELL, 210);
}
/** 4500-4580. Any blow that meets him, from inside or out. He is not counted among the fallen. The axe takes the first place of the pack, whatever was there, and the pack is sorted when something is next chosen. */
function killJailer(g: Game) {
  const s = g.s, v = here(g); jailDoor(g, 0); g.say('castle.surprise'); alarm(g, true); v.close = 0; g.sound(15); takeOff(g, JAILER, 'slain'); g.say('castle.findRod'); g.say('castle.unlocks'); g.sound(36); g.say('castle.findWeapon', { weapon: PACK.arms[AXE] }); g.sound(36);
  s.arms[0].kind = AXE; s.weapon = { slot: 0, kind: AXE }; g.tell({ e: 'packs' }); lay(g, ...CELL, 0);
}

/** 5000-5220. The Warlord walks in, talks, and walks off with the scroll. You have 28 hit points then, however many you had, and cannot take a step until you eat a herb (but see `lostForGood`). */
function warlordScene(g: Game) {
  const v = here(g), step = (x: number, y: number) => guardsMove(g, { x, y }, true); g.tell({ e: 'scene', id: 'warlord' }); g.say('castle.seeCompendium'); g.sound(39); g.tone(17, 255, 1, 255); g.say('castle.sonic'); g.say('castle.cantMove'); g.say('castle.warlordAppears');
  setDown(g, WARLORD, 106, 47); for (let i = 0; i < 9; i++) { g.sound(17); step(v.x, 45); } g.put('hp', 28); g.say('castle.youFool'); g.say('castle.helpless'); g.say('castle.allLife');
  put(g, [[94, 48, 224], [99, 47, 164], [99, 48, 166], [100, 47, 165], [100, 48, 167]]); v.held = 1; fill(g, [71, 81], [40, 50], 40, 4); for (let i = 0; i < 8; i++) { g.sound(17); step(109, 48); } takeOff(g, WARLORD, 'vanished'); step(109, 48); v.siren = 630; g.sound(3, 5);
}
/** CLOSED BY PAUL, 27 December 2026: whether somebody whom the Warlord's spell holds would stand there for ever [122:410]. In the original only a herb frees him, and only a guard can end it otherwise; without either
 *  the game was lost there and then. So the spell lets go of him at the next step he tries, if he has no herb, nobody is striking him, and nobody ever will: because the guards are not after him and he can strike
 *  nobody to rouse them, or because none of them would find the way to him. He keeps the 28 hit points. In every other case it holds him as it always did. */
export function lostForGood(s: State): boolean {
  const v = s.castle!, it = s.items; if (it[ITEM.herbs] > 0 || (v.alarm && v.close > 0)) return false; const bow = R.isBow(s.weapon.kind), reach = [...(bow ? [] : [1]), ...(it[ITEM.flame] + it[ITEM.firebolt] > 0 ? [bow ? 19 : 10] : [])];
  const after = (v.alarm && v.guise === 'none') || reach.some((range) => ([0, 1, 2, 3] as const).some((way) => trace(groundOf(s), v.guards, v.acting, v.x, v.y, way, range).what === 'guard')); return !after || !v.guards.some((p, i) => i < v.acting && p.x !== GONE && comes(s, p)) || !arrives(s);
}
/** Whether any of them really gets there. A way that is open to each alone can be barred by the others, for no two may stand on one place: so the guards are let go, on copies and with dice that are not the game's,
 *  several times over, and it is seen whether one ever comes near. */
function arrives(s: State): boolean {
  const v = s.castle!, ground = groundOf(s), d = new StateDice({ dice: 1 });
  for (let run = 0; run < 12; run++) { const people = v.guards.map((p) => ({ ...p })); for (let i = 0; i < 100; i++) if (guardsStep(d, ground, people, v.acting, v, true) > 0) return true; } return false;
}
/** Whether a guard, going as guards go (SYS 6157: a step nearer, by the longer way first, by the other if that is barred, and to either side if he is straight before you), comes near enough to strike. */
function comes(s: State, from: Spot): boolean {
  const v = s.castle!, w = floorOf(s).width, free = ([x, y]: readonly number[]) => [tileOf(s, x, y), tileOf(s, x + 1, y), tileOf(s, x, y + 1), tileOf(s, x + 1, y + 1)].every((t) => t < 32 || t > 192), list = [[from.x, from.y]], seen = new Set([from.x + from.y * w]);
  for (const [x, y] of list) {
    const dx = v.x - x, dy = v.y - y, ax = Math.max(0, Math.abs(dx) - 1), ay = Math.max(0, Math.abs(dy) - 1), sides = (d: number) => (d ? [Math.sign(d)] : [1, -1]); if (ax > 16 || ay > 16) continue; if (ax < 2 && ay < 2) return true;
    for (const sx of sides(dx)) for (const sy of sides(dy)) { const across = [x + sx, y], down = [x, y + sy], to = (ay >= ax ? [down, across] : [across, down]).find(free); if (to && !seen.has(to[0] + to[1] * w)) { seen.add(to[0] + to[1] * w); list.push(to); } }
  } return false;
}
/** 2900-2991. The original sounds a note for each letter of what the loudspeakers say; here it is told once a line. */
function warlordFalls(g: Game) {
  const v = here(g), aloud = (note: number, ...lines: Parameters<Game['say']>[0][]) => { for (const l of lines) { g.tone(243, note, 4, 1); g.say(l); } }; v.warlord = 0; g.tell({ e: 'scene', id: 'warlordFalls' }); g.say('castle.warlordDead'); for (let i = 0; i < 5; i++) g.sound(28); g.sound(36);
  aloud(20, 'castle.alert'); aloud(8, 'castle.leaderKilled', 'castle.blockDoors', 'castle.destruction'); lights(g, 0); v.siren = 3000; g.sound(3, 23);
}

/** Around a chest: the first of each five is too far from it. 6290-6292 */
const CHEST_SIDES = [195, 205, 212, 219, 237], byChest = (t: number) => CHEST_SIDES.some((b) => t >= b && t < b + 5);
/** 6000-6810 */
function xamine(g: Game) {
  const s = g.s, v = here(g), t = standingOn(g), is = (...n: number[]) => n.includes(t); if (t > 18 && t < 22) return g.say('castle.iceBeneath');
  if (inFortress(s)) {
    if (t === 195) { if (v.box) { g.say('castle.boxIsOpen'); return g.say('castle.seeArmor'); } return g.say('castle.seeBox'); } if (t === 211) return g.say('castle.grate'); if (is(194, 209)) return g.say(v.frozen ? 'castle.iceGlistens' : 'castle.foulWater');
    if (is(222, 223, 224)) return g.say('castle.scrollStand'); if (t === 198) return g.say('castle.office'); if (v.x < 13 && v.floor === 1) return g.say('castle.cannons'); if (t === 208) return g.say('castle.jail'); g.say('castle.stoneWalls'); return g.say('castle.noOther');
  }
  if (byChest(t)) return g.say('castle.seeChest'); if (t === 234) return g.say('castle.hiddenCorridor'); if (is(8, 10, 11, 12)) return g.say('castle.pulses'); if (t === 228) return g.say('castle.river'); if (is(194, 242, 229, 232, 233)) return g.say('castle.fountain');
  if (is(192, 193, 203, 218, 230, 231)) return g.say('castle.massiveDoor'); if (t === 224) { g.say('castle.plant'); return g.say(!v.seedsLeft || s.items[ITEM.seeds] > 0 ? 'castle.noSeedsNow' : 'castle.bearsSeeds'); }
  if (t === 210) return g.say('castle.oldMan'); if (v.floor === 2 && v.x > 10 && v.x < 23 && v.y > 78) return g.say('castle.barrenRoom'); if (t === 211) return g.say('castle.youngWoman'); if (t === 201) return g.say('castle.stuffedHead');
  g.say(v.floor === 1 ? 'castle.largeCastle' : 'castle.levelTwo'); g.say('castle.noOther');
}

/** 7000-7250 */
function take(g: Game) {
  const s = g.s, v = here(g), t = standingOn(g);
  if (inFortress(s)) {
    if (t === 195) { // the box is never empty: every time there is armour in it, and it goes in the last place of the pack, whatever was there. Kept
      if (!v.box) return g.say('castle.wholeBox'); g.say('castle.putOnArmor'); v.box = 2; guise(g, 'uniform'); alarm(g, false); s.arms[7] = { kind: GUARD_ARMOR, quality: GOOD }; s.armor = { slot: 7, kind: GUARD_ARMOR }; return g.sort();
    }
    if (t !== 223 || s.items[ITEM.compendium] > 0) return g.say('castle.nothingToTake'); if (v.attack > 0) return g.say('castle.cantHold'); return grab(g);
  }
  if (byChest(t)) return g.say('castle.wholeChest'); if (t !== 224) return g.say('castle.nothingToTake'); if (!v.seedsLeft || s.items[ITEM.seeds] > 0) return g.say('castle.noSeeds');
  const count = R.int(3 + g.dice.rnd() * 3); v.seedsLeft = false; g.say('castle.takeSeeds', { count }); g.give(ITEM.seeds, count - s.items[ITEM.seeds]);
}
/** 7210-7250. The scroll is yours, the way you came is walled up, and the Warlord is upon you. */
function grab(g: Game) {
  const v = here(g); g.sound(2); v.siren = 0; g.say('castle.grab', { thing: PACK.items[ITEM.compendium] }); put(g, [[12, 42, 164], [12, 43, 166], [13, 42, 165], [13, 43, 167]]); g.give(ITEM.compendium, 1 - g.s.items[ITEM.compendium]); g.sound(39); v.grabbed = true; alarm(g, false);
  g.tell({ e: 'scene', id: 'warlordFights' }); setDown(g, WARLORD, 5, 45); put(g, [[12, 36, 40], [13, 36, 40], [14, 36, 40]]); g.sound(20); v.warlord = WARLORD_HP;
}

/** 11000-11200. Beside a door it says that it is locked, whether or not it is; beside the castle's first fountain, too. */
function open(g: Game) {
  const s = g.s, v = here(g), t = standingOn(g), fortress = inFortress(s); if ((!fortress && t > 191 && t < 195) || t === 203 || t === 204 || t === 218) return g.say('castle.doorsLocked'); if (fortress && t === 195) return openBox(g);
  const lid = fortress ? 'none' : tryChest(g); if (lid === 'none') return g.say('castle.nothingOpens'); g.told('castle.chest'); if (lid === 'open') return g.say('castle.alreadyOpen'); if (lid === 'far') return g.say('castle.tooFar');
  g.sound(23); if (v.guise === 'invisible') guise(g, 'none'); const d = g.dice, holds = s.chests[lid], lucky = rndZero(d) < 0.15 && holds > 99 ? g.nextCoin() : 0; // a coin somebody wants, instead of the gold
  if (!lucky && holds > 25) { g.tell({ e: 'opened', what: 14, holds: 'gold', kind: 0 }); g.told('castle.findGold', { gold: holds }); g.change('gold', holds); g.sound(25); }
  else { const item = lucky || (holds === ITEM.copperKey && s.items[ITEM.copperKey] > 0 ? ITEM.brassKey : holds); g.tell({ e: 'opened', what: 14, holds: 'item', kind: item }); g.told('castle.findItem', { thing: PACK.items[item] }); g.sound(39); g.give(item, 1 - s.items[item]); } // one, however many you had: kept
  s.chests[lid] = -holds; alarm(g, true);
}
/** The chest beside the hero is opened, if one is there and shut: which one it is, or how it is not. SYS 6211 */
function tryChest(g: Game): number | 'none' | 'open' | 'far' {
  const v = here(g), t = standingOn(g), base = CHEST_SIDES.find((b) => t >= b && t < b + 5); if (base === undefined) return 'none'; if (t === base) return 'far'; const [dx, dy] = [[-1, 2], [-3, -1], [-1, -2], [1, -1]][t - base - 1], cells: [number, number, number][] = []; let which = 0, open = false;
  look: for (let y = v.y + dy; y < v.y + dy + 4; y++) for (let x = v.x + dx + 3; x >= v.x + dx; x--) { const c = tileOf(g.s, x, y); if (c > 158 && c < 165) { open = true; break look; } if (c < 153 || c > 158) continue; if (c === 153) which = CHESTS.findIndex((p) => p.x === x && p.y === y); cells.push([x, y, c + 6]); }
  if (cells.length) put(g, cells); return open ? 'open' : Math.max(0, which);
}
/** 11300-11350 */
function openBox(g: Game) { const v = here(g); if (v.box) return g.say('castle.boxOpen'); put(g, [[28, 22, 148], [29, 22, 149], [28, 23, 150], [29, 23, 151]]); g.sound(23); g.tell({ e: 'opened', what: 15, holds: 'arm', kind: GUARD_ARMOR }); g.say('castle.seeArmor'); v.box = 1; }

/** 20000-20096 */
function use(g: Game) {
  const s = g.s, it = s.held; g.told('common.usesItem', { verb: PACK.uses[it], item: PACK.items[it] });
  switch (it) {
    case ITEM.ironKey: case ITEM.copperKey: case ITEM.brassKey: case ITEM.stoneKey: return useKey(g, it);
    case ITEM.magicIce: return useIce(g);
    case ITEM.seeds: return useSeeds(g);
    case ITEM.herbs: return useHerb(g);
    case ITEM.guardJewel: return useJewel(g);
    default: return g.say('castle.noEffect');
  }
}
/** The password is no thing you carry; the original gives it the number of the seeds. */
const PASSWORD = 8;
/** What opens a door, by the square before it, and what floor it leaves. SYS 6208. Only the castle has squares of a door (165 to 171): in the fortress there are squares that ask for a key, but
 *  nothing there that a key could open, and it is said to be unlocked all the same. Kept. */
const LOCKS: Record<number, { key: number; floor: number }> = { 192: { key: ITEM.ironKey, floor: 2 }, 193: { key: ITEM.stoneKey, floor: 2 }, 218: { key: ITEM.stoneKey, floor: 6 }, 203: { key: PASSWORD, floor: 3 }, 230: { key: ITEM.copperKey, floor: 2 }, 231: { key: ITEM.brassKey, floor: 3 } };
function tryKey(g: Game, key: number): boolean {
  const v = here(g), lock = LOCKS[standingOn(g)]; if (lock?.key !== key) return false; const cells: [number, number, number][] = [];
  for (let y = v.y - 1; y < v.y + 4; y++) for (let x = v.x - 1; x < v.x + 5; x++) { const c = tileOf(g.s, x, y); if (c > 164 && c < 172) cells.push([x, y, lock.floor]); } if (cells.length) put(g, cells); return true;
}
/** 20100-20140 */
function useKey(g: Game, key: number) { if (!tryKey(g, key)) return g.say('castle.wrongKey'); g.tone(249, 5, 2, 7); g.say('castle.unlock'); }
/** Which water the castle's squares lie beside. 20210-20260 */
const WATERS: Record<number, readonly [readonly [number, number], readonly [number, number]]> = { 228: [[41, 48], [8, 11]], 229: [[42, 47], [28, 31]], 194: [[35, 45], [65, 69]], 242: [[51, 56], [5, 8]], 232: [[85, 88], [20, 32]], 233: [[28, 31], [20, 33]] };
/** 20200-20290. The ice is not used up. At the pool before the scroll it also wakes the scroll. */
function useIce(g: Game) {
  const v = here(g), t = standingOn(g), freeze = (x: readonly number[], y: readonly number[]) => fill(g, x, y, ICE, 3), water = WATERS[t];
  if (!inFortress(g.s)) { if (!water) return g.say('castle.noWater'); freeze(...water); return g.say('castle.frozen'); }
  if (t === 225) { freeze([12, 14], [33, 35]); g.say('castle.frozen'); return compendiumAttacks(g); }
  if (t !== 194 && t !== 209) return g.say('castle.noWater'); freeze([44, 54], [42, 48]); freeze([38, 54], [49, 54]); v.frozen = true; g.say('castle.frozen');
}
/** 20300-20302 */
function useSeeds(g: Game) { const s = g.s; if (inFortress(s)) return g.say('castle.noEffect'); guise(g, 'invisible'); g.say('castle.invisible'); g.give(ITEM.seeds, -1); if (s.items[ITEM.seeds] < 1) { s.items[ITEM.seeds] = 0; s.held = ITEM.nothing; } }
/** 20400-20430. It also breaks the Warlord's hold. */
function useHerb(g: Game) { const h = g.s.hero, v = here(g); g.eatHerb(R.herbHeals(h.hp, h.maxHp, true)); if (inFortress(g.s) && v.held === 1) v.held = 2; }
/** 20500-20540. Any one jewel will do, as often as you like, and it stays yours. */
function useJewel(g: Game) {
  const v = here(g), t = standingOn(g); if (v.attack > 0) { if (t === 222) { g.say('castle.weakens'); v.attack *= 0.95; return; } if (t !== 223) return g.say('castle.toFar'); } if (t !== 223) return g.say('castle.noEffect'); g.tone(255, 220, 2, 255); v.attack = 0; g.say('castle.attackStops');
}
