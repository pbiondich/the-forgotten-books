// The open country: walking, rafts, Pegasus, whoever is met there, and dying, which always ends here.
// The original's program 14E, "OUTDRV". This module is the model for the others: read it beside `research/extraction/legacy-basic-analysis.json`.
// Each part says which lines it is. test/overworld.test.ts plays thousands of turns here and in those lines, on the same dice, and compares
// everything: the state, the words and the sounds.
import type { Game, PlaceModule } from './game.ts';
import { beside, costOf, leaveRaft, STEP, takeRaft, TERRAIN, tileAt, townAt, tryStep } from './land.ts';
import { PACK } from './pack.ts';
import * as R from './rules.ts';
import { ITEM, type Dir, type Meeting, type Road } from './state.ts';
import type { Command, Turn } from './turn.ts';
import type { WordId } from './words.ts';

const COMPASS = ['north', 'east', 'south', 'west'] as const;
const foe = (m: Meeting) => PACK.foes[m.kind];

export const overworld: PlaceModule = {
  commands: ['armor', 'disembark', 'fight', 'hold', 'magic', 'pass', 'speak', 'use', 'weapon', 'xamine'],
  lowAt: () => 40,
  *arrive(g) { settle(g); if (g.s.hero.hp <= 0 || g.s.hero.endurance <= 0) wake(g); }, // 200
  // 400-407. In the original a turn is: the player's move or command, then whoever is about, then hunger and death.
  *turn(g, call) {
    let way: Dir | null = null; // the way the hero went, or chose to: somebody is met only then [MC]
    if (call.do === 'move') { way = call.way; yield* walk(g, way); } else if (call.do !== 'arrive') way = yield* command(g, call.do);
    creatures(g, way);
    const h = g.s.hero; if (h.hp <= 0 || h.food <= 0) die(g);
  },
};

// ---- coming here ----------------------------------------------------------------------------------------
/** 30000-30475 */
function settle(g: Game) {
  const s = g.s, r = s.road; reckon(g); r.faintAt = R.faintLine(g.dice); r.mealSteps = 0; r.meeting = null; s.turns = Math.min(R.LAST_DAY, s.turns); s.days = Math.min(R.LAST_DAY, s.days);
  if (r.land === 2 && s.hero.hp <= 0) s.items[ITEM.compendium] = 0; // whoever falls in the fortress loses the scroll again
  if (r.terrain === TERRAIN.water) g.sound(3, 2); if (r.land === 3) { r.land = 2; look(g); flyOut(g); } else { r.aboard = false; look(g); }
}
/** What armour and weapon are worth out here. Only on coming here and on choosing one, so a weapon lost in your sleep still counts. 2050-2053 */
function reckon(g: Game) { const s = g.s; s.road.armorValue = R.armorOutside(s.arms, s.armor); s.road.weaponValue = R.weaponOutside(s.arms, s.weapon); }
/** The original draws the view again after some commands, and finds out anew what the hero stands on; it asks as if on Tarmalon and able to
 *  stand anywhere, so a storm also begins afresh. 30650-30660 */
function look(g: Game) { const r = g.s.road, t = tryStep(r, r.x, r.y, 'any', 0); r.terrain = t.terrain; r.lastStep = t.step; }

// ---- walking --------------------------------------------------------------------------------------------
/** 1000-1093 */
function* walk(g: Game, way: Dir): Turn {
  const s = g.s, r = s.road, m = r.meeting; g.told('overworld.move', { way: COMPASS[way] });
  if (m && m.stage !== 'coming') {
    g.told('overworld.tryLeaving');
    if (!R.getsAway(g.dice, { agility: m.agility, count: m.count, friendly: m.stage === 'friendly', blocked: m.blocked }, s.hero.agility)) { g.told('overworld.leaveBlocked'); g.sound(30); m.blocked++; g.tell({ e: 'bump' }); return; }
    g.told('overworld.leaveDone'); part(g, 'left');
  }
  const to = beside(r.x, r.y, way), t = tryStep(r, to.x, to.y, s.held === ITEM.climbingGear ? 'climb' : 'walk'); r.lastStep = t.step;
  if (t.step === STEP.fine || t.step === STEP.stillStorm) return step(g, to, t.terrain);
  r.stepped = false; if (t.step === STEP.place) return yield* atDoor(g, to, t.terrain);
  g.sound(30);
  switch (t.step) {
    case STEP.blocked: g.tell({ e: 'bump' }); return g.say(r.aboard ? 'overworld.raftStays' : t.terrain === TERRAIN.mountains ? 'overworld.noMountains' : 'overworld.tooMuchWater');
    case STEP.raft: return yield* board(g, to);
    case STEP.calm: g.sound(3, 2); g.say('overworld.stormBehind'); break;
    case STEP.storm: g.sound(3, 3); g.say('overworld.stormAhead'); r.stormSteps = 0; break;
    case STEP.backToStorm: r.stormSteps = 0; g.say('overworld.dangerPast'); break;
    case STEP.outer: g.say('overworld.veryRough'); if (++r.stormSteps >= 8) { g.say('overworld.raftSinks'); g.put('hp', 0); if (r.meeting) part(g, 'left'); } break;
  }
  step(g, to, t.terrain);
}
/** The step is taken: it costs food and time, and a doubtful meal may tell. 1050-1062 */
function step(g: Game, to: { x: number; y: number }, terrain: number, how: 'step' | 'aboard' = 'step') {
  const s = g.s, r = s.road; r.terrain = terrain; r.x = to.x; r.y = to.y; g.tell({ e: 'moved', x: r.x, y: r.y, how });
  const cost = costOf(r.land, r.aboard, terrain, r.x, r.y) / 20; g.change('food', -cost); s.days += cost; s.turns++; r.stepped = true;
  if (--r.mealSteps < 1) { r.mealSteps = 0; return; }
  if (g.dice.rnd() > r.mealRisk || s.turns < 500) return;
  g.say('overworld.sick'); const lost = R.sickness(g.dice, s.hero.hp); g.change('hp', -lost); r.mealSteps = 0; g.told('overworld.hitPoints', { amount: lost });
}
/** 1076-1079 */
function* board(g: Game, to: { x: number; y: number }): Turn {
  const r = g.s.road; if (r.land > 1 && !(yield* g.yes('overworld.backToMuseum', undefined, false))) return step(g, to, TERRAIN.water);
  takeRaft(r.rafts, to.x, to.y); r.aboard = true; g.sound(3, 2); if (r.land > 1) return flyBack(g, to);
  g.told('overworld.climbOnRaft'); step(g, to, TERRAIN.water, 'aboard');
}

// ---- places to go in ------------------------------------------------------------------------------------
/** What a place is called. 6101-6105. Reading the sign also does two odd things in the original, because it uses the same variables as the
 *  fight: whoever stands before you takes on the name and the loot of a strider (or, on the fortress's island, a farmer) beside a castle, and
 *  beside a dungeon counts as having blocked you once. Kept. */
function placeName(g: Game, terrain: number, x: number, y: number): string {
  const r = g.s.road, m = r.meeting;
  if (terrain === TERRAIN.town) return PACK.towns[townAt(x, y) ?? 0];
  if (terrain === TERRAIN.castle || terrain === TERRAIN.castle2) { if (m) m.kind = r.land === 2 ? 2 : 1; return g.text('overworld.castle'); }
  if (terrain === TERRAIN.dungeon) { if (m) m.blocked = 1; return g.text('overworld.dungeon'); }
  return g.text('overworld.museum');
}
/** 1200-1234 */
function* atDoor(g: Game, to: { x: number; y: number }, terrain: number): Turn {
  const s = g.s, r = s.road; g.sound(21); const place = placeName(g, terrain, to.x, to.y);
  if (!(yield* g.yes(terrain === TERRAIN.museum2 ? 'overworld.returnTo' : 'overworld.enter', { place }))) return step(g, to, terrain); // stands on the doorstep
  const away = r.land; if (terrain === TERRAIN.museum2 && away) comeHome(g);
  if (r.land === 2 && s.story.guardians > 3) { g.say('overworld.rubble'); return step(g, to, terrain); }
  if (terrain === TERRAIN.museum && r.land) comeHome(g); // 1205, 3115
  goIn(g, to, terrain, away);
}
/** Into a place: the clock is brought in step with the story, and the coins people may offer are settled until the next time. 1210-1256 */
function goIn(g: Game, to: { x: number; y: number }, terrain: number, land: number): never {
  const s = g.s, r = s.road, pace = R.paceOf(s.hero.level, s.items[ITEM.copperKey] > 0); s.turns = Math.min(s.turns, pace.most);
  s.story.coins = R.coinsOnOffer(g.dice, s.story, s.items, s.hero.intelligence); r.aboard = false; r.meeting = null; r.stepped = false; r.x = to.x; r.y = to.y; s.turns = Math.max(s.turns, pace.least); g.sound(2);
  if (terrain === TERRAIN.town) g.go('town', { which: townAt(to.x, to.y) ?? 0 });
  if (terrain === TERRAIN.castle || terrain === TERRAIN.castle2) g.go(land === 2 ? 'fortress' : 'castle');
  if (terrain === TERRAIN.dungeon) g.go('dungeon', { which: 1 });
  g.go('museum');
}
/** Back on Tarmalon, where the rafts lie as they were left. 28000-29001. The cartridge does this on every visit to the museum, from the places
 *  written down when the game was last saved; this game is always saved, so there it changes nothing. */
function comeHome(g: Game) { const r = g.s.road; r.rafts = Array(5).fill(null); for (const p of r.raftsAtHome) if (p) leaveRaft(r.rafts, p.x, p.y); r.land = 0; }

// ---- on Pegasus -----------------------------------------------------------------------------------------
/** The five legs, each a line across the map. 3411-3415 */
const LEGS = [{ from: 75, to: 97, y: 72, storm: false }, { from: 98, to: 126, y: 71, storm: true }, { from: 127, to: 152, y: 60, storm: true }, { from: 98, to: 122, y: 86, storm: true }, { from: 127, to: 172, y: 76, storm: false }];
/** A square of flight costs a tenth of a day's food. Between two legs Pegasus stays in one spot of cloud for a while. 3250, 3300 */
const ride = (g: Game, squares: number) => { for (let i = 0; i < squares; i++) g.s.hero.food -= 0.1; };
const wind = (g: Game, storm: boolean) => (storm ? g.sound(3, 3) : g.sound(3, 2));
/** 3000-3010, 3299 */
function flyOut(g: Game) {
  const r = g.s.road, had = g.s.hero.food; g.tell({ e: 'scene', id: 'pegasus' }); LEGS.forEach((l, i) => { wind(g, l.storm); ride(g, l.to - l.from + 1); if (i < 4) ride(g, Math.floor(15 + 25 * g.dice.rnd())); });
  g.sound(2); r.x = 172; r.y = 76; leaveRaft(r.rafts, 175, 76); g.say('overworld.pegasus'); // the disk's line; Paul's choice. What waits at (175, 76) to go home on is drawn as a raft and is Pegasus
  g.sound(2); r.aboard = false; ride(g, 1); r.lastStep = tryStep(r, r.x, r.y, 'any').step; flown(g, had);
}
const flown = (g: Game, had: number) => { const h = g.s.hero; g.tell({ e: 'change', what: 'food', by: h.food - had, now: h.food }); g.tell({ e: 'moved', x: g.s.road.x, y: g.s.road.y, how: 'flight' }); };
/** 3100-3115 */
function flyBack(g: Game, to: { x: number; y: number }): never {
  const had = g.s.hero.food; g.tell({ e: 'scene', id: 'pegasus' }); [...LEGS].reverse().forEach((l, i) => { wind(g, l.storm); ride(g, l.to - l.from + 1); if (i < 4) ride(g, Math.floor(15 + 25 * g.dice.rnd())); });
  g.say('overworld.pegasusMuseum'); flown(g, had); comeHome(g); goIn(g, to, TERRAIN.museum, 0);
}

// ---- whoever is about -----------------------------------------------------------------------------------
/** What the others do after each turn of yours. 1300-1401 */
function creatures(g: Game, way: Dir | null) {
  const s = g.s, r = s.road, d = g.dice; let m = r.meeting;
  if (!m) {
    if (way === null || !r.stepped) return; let chance = 0.1; // on a doorstep the original goes by what is left in its variable: the cost of the step
    if (r.terrain < 8) { const ground = R.GROUND[r.terrain]; chance = ground.meet; r.oddsOther = ground.other; if (ground.friendly !== null) r.oddsFriendly = ground.friendly; }
    if (!R.isMet(d, s.hero.level, chance)) return;
    // CLOSED BY PAUL, 26 December 2026: nobody is robbed once the fortress is rubble (4), because the scroll can then never be got back. The original robs him all the same.
    const early = d.rnd() < 0.06, last = s.story.guardians > 3; if (s.items[ITEM.compendium] > 0 && s.turns > 500 && (early || s.hero.level > 2) && s.hero.level < 7 && !last) return ambush(g); // 1304
    const count = R.crowd(d, s.turns); m = r.meeting = { stage: 'coming', from: null, count, met: count, kind: -1, hp: [], strength: 0, agility: 0, weakness: R.NO_WEAKNESS, blocked: 0 };
    if (d.rnd() <= 0.5) return notice(g, m); return comeUp(g, m, way, 0);
  }
  if (m.stage === 'coming') {
    if (way === null) return d.rnd() < 0.3 ? notice(g, m) : comeUp(g, m, way, 0);
    const gap = Math.abs(way - m.from!) & 3; if (!R.avoids(d, gap)) return comeUp(g, m, way, gap); g.say(m.count > 1 ? 'overworld.avoidMany' : 'overworld.avoidOne'); return part(g, 'avoided');
  }
  meet(g, m);
}
/** Something is out there, on one side. 1311-1313 */
function notice(g: Game, m: Meeting) {
  m.from ??= Math.floor(g.dice.rnd() * 4) as Dir; g.sound(24); g.tell({ e: 'near', count: m.count, from: m.from }); g.told(m.count > 1 ? 'overworld.unknownMany' : 'overworld.unknownOne', { way: COMPASS[m.from] });
}
/** It comes up, and may begin at once. 1329-1339 */
function comeUp(g: Game, m: Meeting, way: Dir | null, gap: number) {
  makeOut(g, m, way, gap); g.sound(24); const quick = g.dice.rnd() > 0.35; if ((way !== null && quick) || g.dice.rnd() > 0.6) return meet(g, m);
  g.told(m.count > 1 ? 'overworld.manyCome' : 'overworld.oneComes', { count: m.count, kind: foe(m).name });
}
/** Who it is. 1600-1630. `gap` matters only on a doorstep, where the original has no list of creatures and goes by left-over numbers. */
function makeOut(g: Game, m: Meeting, way: Dir | null, gap: number) {
  const d = g.dice, r = g.s.road; let [first, many]: readonly [number, number] = r.terrain < 8 ? R.NATIVES[r.terrain] : [r.lastStep, gap]; m.from ??= way; m.stage = 'hostile';
  if (d.rnd() < r.oddsOther) { [first, many] = R.ANYWHERE; if (d.rnd() < r.oddsFriendly) { m.stage = 'friendly'; if (d.rnd() < 0.5) [first, many] = R.FRIENDS; } }
  m.kind = Math.floor(first + d.rnd() * many); const f = foe(m); m.strength = f.strength; m.agility = f.agility; m.weakness = f.weakness; m.hp = Array.from({ length: m.count }, () => R.foeHp(d, f.hp, r.land)); m.met = m.count; m.blocked = 0;
  g.tell({ e: 'met', kind: m.kind, count: m.count, friendly: m.stage === 'friendly', from: m.from });
}
/** It stands there, or attacks. 1340-1380, 1400 */
function meet(g: Game, m: Meeting) {
  const s = g.s, h = s.hero, r = s.road, name = { count: m.count, kind: foe(m).name }; if (m.stage === 'friendly') return g.told(m.count > 1 ? 'overworld.manyStand' : 'overworld.oneStands', name);
  r.oddsOther = R.foeHits(h.agility, m.agility); r.stepped = false; // the original counts and reckons in the same variables. It can only be noticed on a doorstep, or on leaving a raft
  const { each, total } = R.foesAttack(g.dice, m, h, r.armorValue, r.land), hits = each.filter((n) => n > 0).length; g.sound(hits ? 12 : 14);
  g.tell({ e: 'attacked', by: 'beast', blows: each.map((amount, at) => ({ at, amount })), total }); g.told(m.count > 1 ? 'overworld.attackedByMany' : 'overworld.attackedByOne', name); g.told('overworld.hits', { hits, damage: total }); g.change('hp', -total);
  if (h.hp > r.faintAt || h.hp < 1) return; // below 1 is death, unless a fraction is left: then you fight on with it
  part(g, 'asleep'); g.tell({ e: 'fell', how: 'unconscious' }); g.told('overworld.unconscious'); const d = g.dice; g.put('hp', 60 + d.rnd() * 50); if (d.rnd() < 0.5 && h.food > 50) g.put('food', h.food / 2); if (d.rnd() < 0.5 && h.gold > 0) g.put('gold', 0);
  if (d.rnd() < 0.5 && s.weapon.kind) g.loseWeapon(); g.tell({ e: 'woke', where: 'here' }); g.say('overworld.sleepGood'); r.faintAt = R.faintLine(d); g.say('overworld.checkSupplies'); // said whether or not anything is gone
}
function part(g: Game, why: 'left' | 'avoided' | 'dealt' | 'refused' | 'asleep') { g.s.road.meeting = null; g.tell({ e: 'parted', why }); }
/** The Compendium is taken, sooner or later, from everybody who carries it. 12000-12910 */
function ambush(g: Game) {
  const s = g.s, h = s.hero; g.sound(24); g.tell({ e: 'scene', id: 'ambush' }); g.say('overworld.ambush'); g.give(ITEM.compendium, -s.items[ITEM.compendium]); s.story.caretakerLast = -3000;
  const most = h.hp > 200 ? 20 : Math.floor(h.hp / 10), blows = Array.from({ length: 7 }, (_, at) => ({ at, amount: most * g.dice.rnd() })), was = h.hp; for (const b of blows) { g.sound(12); h.hp -= b.amount; }
  g.tell({ e: 'attacked', by: 'bandit', blows, total: was - h.hp }); g.tell({ e: 'change', what: 'hp', by: h.hp - was, now: h.hp });
  g.tell({ e: 'fell', how: 'unconscious' }); g.say('overworld.ambushFall'); g.sound(35); g.tell({ e: 'woke', where: 'here' }); g.say('overworld.scrollGone'); g.say('overworld.voice'); g.say('overworld.voiceSays');
}

// ---- commands -------------------------------------------------------------------------------------------
/** 500. Returns the way that was chosen, for the one command that chooses one. */
function* command(g: Game, what: Command): Turn<Dir | null> {
  switch (what) {
    case 'armor': case 'weapon': yield* g.chooseArm(what); reckon(g); look(g); return null; // 2000-2040
    case 'hold': yield* g.chooseHeld(); reckon(g); look(g); return null; // 2020
    case 'disembark': return yield* disembark(g);
    case 'fight': yield* fight(g); return null;
    case 'speak': yield* speak(g); return null;
    case 'use': use(g); return null;
    case 'xamine': xamine(g); return null;
    case 'magic': yield* magic(g); return null;
    default: return null;
  }
}
/** Off the raft, to any side, whatever is there. What the hero stands on is not looked at again, so the next to be met may still be a creature
 *  of the water. 1900-1913 */
function* disembark(g: Game): Turn<Dir | null> {
  const r = g.s.road; if (!r.aboard) { g.say('overworld.nothingToLeave'); return null; }
  const way = yield* g.way('overworld.whichWay'), to = beside(r.x, r.y, way); r.aboard = false; g.sound(2); leaveRaft(r.rafts, r.x, r.y); r.x = to.x; r.y = to.y; r.lastStep = tryStep(r, r.x, r.y, 'any', 0).step; g.tell({ e: 'moved', x: r.x, y: r.y, how: 'ashore' }); return way;
}
/** 5000-5030 */
function use(g: Game) {
  const s = g.s; g.told('common.usesItem', { verb: PACK.uses[s.held], item: PACK.items[s.held] });
  if (s.held === ITEM.herbs) return g.eatHerb(R.herbHeals(s.hero.hp, s.hero.maxHp, false)); g.say(s.held === ITEM.compass ? 'overworld.compass' : 'overworld.nothingHappens');
}
/** 6000-6101 */
function xamine(g: Game) {
  const r = g.s.road, t = r.terrain; if (t > 7) return g.say('overworld.nextTo', { place: placeName(g, t, r.x, r.y) });
  g.say('overworld.youAreIn', { ground: g.text(`overworld.ground${t}` as WordId) }); const [pace, food] = (t === 4 || t === 6 ? ['slow', 'high'] : t === 0 || t === 3 || t === 5 ? ['average', 'medium'] : ['easy', 'low']) as ['slow' | 'average' | 'easy', 'high' | 'medium' | 'low'];
  g.say('overworld.travel', { pace: g.text(`overworld.${pace}`), use: g.text(`overworld.${food}`) });
}

// ---- fighting -------------------------------------------------------------------------------------------
/** Nobody stands near enough. 8005-8007 */
function outOfReach(g: Game) { const m = g.s.road.meeting; g.say(!m ? 'overworld.nothingToFight' : m.count > 1 ? 'overworld.notInRangeMany' : 'overworld.notInRange'); }
/** 8000-8041. Striking a friend makes it an enemy. */
function* fight(g: Game): Turn {
  const s = g.s, r = s.road, m = r.meeting; if (!m || m.stage === 'coming') return outOfReach(g); m.stage = 'hostile'; g.told('overworld.attack', { kind: foe(m).name, weapon: PACK.arms[s.weapon.kind] });
  const blow = R.heroAttack(g.dice, s.hero, { kind: s.weapon.kind, value: r.weaponValue }, m); if (!blow.hit) { g.sound(13); struck(g, m, s.weapon.kind, false, false, 0); return g.told('overworld.misses'); }
  g.sound(11); yield* wound(g, m, s.weapon.kind, false, blow.damage);
}
/** 7000-7120. Only three of the six spells work in the open. */
function* magic(g: Game): Turn {
  const s = g.s, r = s.road; if (s.magic > ITEM.firebolt && s.magic < ITEM.seek) s.magic = 0;
  const chosen = yield* g.chooseItem([24, 29], s.magic, [ITEM.befuddle, ITEM.psychoStrength, ITEM.killFlash]); if (chosen !== null) s.magic = chosen; reckon(g); look(g);
  if (!s.magic) return; if (s.magic === ITEM.seek) return seek(g); const m = r.meeting, spell = s.magic; if (!m || m.stage === 'coming') return outOfReach(g);
  m.stage = 'hostile'; g.give(spell, -1); g.told('overworld.spellWith', { spell: PACK.items[spell] }); if (s.items[spell] < 1) s.magic = 0;
  const cast = R.spellOutside(g.dice, spell, s.hero.intelligence); if (!cast.hit) { g.sound(spell + 9); struck(g, m, spell, true, false, 0); return g.told('overworld.fizzles'); }
  g.sound(spell + 7, 1); yield* wound(g, m, spell, true, cast.damage);
}
/** Home to the square beside the museum, from anywhere on Tarmalon's dry land. 7200-7220 */
function seek(g: Game) {
  const s = g.s, r = s.road; g.say('overworld.castSeek'); if (r.land > 0) return g.say('overworld.tooFarAway'); if (r.terrain === TERRAIN.water) return g.say('overworld.waterMutes');
  g.sound(2); g.sound(39); g.give(ITEM.seek, -1); if (s.items[ITEM.seek] < 1) s.magic = 0; if (r.aboard) r.raftsBought--;
  if (r.meeting) part(g, 'left'); r.aboard = false; r.x = 179; r.y = 104; look(g); g.tell({ e: 'moved', x: r.x, y: r.y, how: 'put' });
}
/** Blows fall on the last one standing. */
const struck = (g: Game, m: Meeting, with_: number, spell: boolean, hit: boolean, amount: number) => g.tell({ e: 'struck', at: m.count - 1, with: with_, spell, hit, amount, left: Math.max(0, m.hp[m.count - 1]) });
/** 8045-8401 */
function* wound(g: Game, m: Meeting, with_: number, spell: boolean, damage: number): Turn {
  m.hp[m.count - 1] -= damage; struck(g, m, with_, spell, true, damage); g.told('overworld.enemyHit', { damage }); if (m.hp[m.count - 1] > 0) return;
  g.sound(15); g.tell({ e: 'slain', at: m.count - 1 }); g.told('overworld.dies', { kind: foe(m).name }); m.hp.pop(); if (--m.count > 0) return;
  const s = g.s, r = s.road, d = g.dice, f = foe(m); part(g, 'left'); r.mealSteps = 0;
  const leaveIt = d.rnd() < (s.hero.food > 200 ? 0.6 : 0.4); if (f.food >= 1 && !leaveIt && (yield* g.yes(m.met > 1 ? 'overworld.useFleshMany' : 'overworld.useFlesh', { kind: f.name }))) eat(g, m, f.food);
  if (d.rnd() < 0.01) { const coin = g.nextCoin(); if (coin) { g.say(coin === ITEM.amethystCoin ? 'overworld.findCoinAn' : 'overworld.findCoin', { coin: PACK.items[coin] }); g.sound(36); return g.give(coin); } }
  const lucky = d.rnd() < 0.04; if (!s.arms[4].kind && lucky) { const w = R.wayside(d, false, s.turns); unsettle(r); g.say('overworld.findWeapon', { quality: PACK.qualities[w.quality], weapon: PACK.arms[w.kind] }); return g.stow(4, w.kind, w.quality); }
  const gold = R.spoils(d, m.met, f.gold); g.say('overworld.findGold', { gold }); g.change('gold', gold);
}
/** Working out a weapon uses up the variables that say who is likely to be met next, which shows only on a doorstep. 4700-4724 */
const unsettle = (r: Road) => { r.oddsOther = r.oddsFriendly = 1; r.stepped = false; };
/** 8130-8140. Doubtful flesh is six times as likely to make you ill, at each of the next nine steps. */
function eat(g: Game, m: Meeting, food: number) { const r = g.s.road, days = R.flesh(g.dice, m.met, Math.floor(food)); r.mealSteps = 10; r.mealRisk = food >= R.FLESH_DOUBTFUL + 1 ? 0.03 : 0.005; g.change('food', days); g.say('overworld.foodGained', { days }); }

// ---- talking --------------------------------------------------------------------------------------------
/** 4000-4320 */
function* speak(g: Game): Turn {
  const s = g.s, h = s.hero, r = s.road, d = g.dice, m = r.meeting; if (!m) return g.say('overworld.nobody');
  if (m.stage === 'coming') { if (d.rnd() >= 0.7) return g.say(m.count > 1 ? 'overworld.tooFarToHearMany' : 'overworld.tooFarToHear'); makeOut(g, m, null, 0); }
  if ((m.stage as Meeting['stage']) !== 'friendly') return g.say(m.count > 1 ? 'overworld.silentMany' : 'overworld.silent', { kind: foe(m).name });
  if (d.rnd() < 0.2) {
    const coin = g.nextCoin(); if (coin) { const price = R.coinPrice(d, h.level); g.offerCoin(coin); if (yield* deal(g, 'overworld.buyCoin', { price }, price)) { g.nextCoin(); g.give(coin); g.say('overworld.useWell', { coin: PACK.items[coin] }); } return; }
  }
  for (;;) { // a potion, food, or something to wear or wield; around again if your packs are full
    if (R.potionOffered(d, h.hp) && h.hp < h.maxHp) { const p = R.potion(d, h.hp, h.maxHp); if (yield* deal(g, 'overworld.buyPotion', { heals: p.heals, price: p.price }, p.price)) { g.change('hp', p.heals); g.say('overworld.bought'); } return; }
    if (R.foodOffered(d, h.food)) { const p = R.rations(d); if (yield* deal(g, 'overworld.buyFood', { days: p.days, price: p.price }, p.price)) { g.change('food', p.days); g.say('overworld.bought'); } return; }
    if (s.arms[4].kind && s.arms[7].kind) continue;
    const rather = d.rnd() < 0.4, armor = !!s.arms[4].kind || (rather && !s.arms[7].kind), w = R.wayside(d, armor, s.turns), looks = Math.min(5, w.quality + d.rnd() * 2 + 1); unsettle(r);
    const state = (['owned', 'crafted', 'sparkling', 'wonderful', 'awesome'] as const)[Math.floor(looks) - 1]; // what is said of it is up to one better than what it is
    if (yield* deal(g, state === 'awesome' ? 'overworld.buyArmsAn' : 'overworld.buyArms', { state: g.text(`overworld.${state}`), thing: PACK.arms[w.kind], price: w.price }, w.price)) { g.stow(armor ? 7 : 4, w.kind, w.quality); g.say('overworld.bought'); } return;
  }
}
/** Yes or no, and either way they go. 4500-4520 */
function* deal(g: Game, id: WordId, said: Record<string, string | number>, price: number): Turn<boolean> {
  const yes = yield* g.yes(id, said), paid = yes && g.s.hero.gold >= price; if (paid) g.change('gold', -price); part(g, paid ? 'dealt' : 'refused'); g.sound(paid ? 25 : 26); if (paid) return true;
  g.say(yes ? 'overworld.noGold' : g.dice.rnd() < 0.5 ? 'overworld.goodDeal' : 'overworld.maybeLater'); return false;
}

// ---- dying ----------------------------------------------------------------------------------------------
/** 407-410 */
function die(g: Game) { const h = g.s.hero; if (h.hp < 0) g.put('hp', 0); if (h.food < 0) g.put('food', 0); g.sound(2); g.tell({ e: 'fell', how: 'died' }); g.told('overworld.died'); g.sound(35); wake(g); }
/** The museum brings you back, somewhere on Tarmalon, with little but your level, your bank and your story. 411-431 */
function wake(g: Game) {
  const s = g.s, h = s.hero, r = s.road, d = g.dice; if (r.meeting) part(g, 'left'); g.put('food', 38 + d.rnd() * 20); g.put('hp', h.maxHp); g.put('gold', 20 + d.rnd() * 20);
  for (let i = 0; i < 5; i++) s.arms[i].kind = 0; s.weapon = { slot: null, kind: 0 }; for (const i of [ITEM.climbingGear, ITEM.herbs, ITEM.mail, ITEM.seeds]) s.items[i] = 0; s.magic = 0; s.dealings.mailTo = null;
  g.sound(2); for (let i = 4; i < 8; i++) if (R.lostInDeath(d, i)) { s.arms[i].kind = 0; if (s.armor.slot === i) s.armor = { slot: null, kind: 0 }; }
  Object.assign(s.museum, { x: 8, y: 1, facing: 0 }); s.dealings.wantedIn = null; for (let i = ITEM.flame; i <= ITEM.seek; i++) s.items[i] = 0; g.sort();
  r.raftsBought = 0; r.rafts = Array(5).fill(null); r.raftsAtHome = Array(4).fill(null); r.land = 0; if (h.bank < s.dealings.loan) s.dealings.loan = Math.floor(h.bank); s.held = ITEM.nothing; if (s.dealings.loanDue < 100) s.dealings.loanDue = 100;
  let x: number, y: number, t: number; do { x = 74 + Math.floor(d.rnd() * 52) * 2; y = 74 + Math.floor(d.rnd() * 52) * 2; t = tileAt(0, x, y); } while (t < 44 || t > 50 || (x > 132 && x < 139 && y > 133 && y < 139)); r.x = x; r.y = y; r.terrain = TERRAIN.mixed;
  s.chests = s.chests.map((c) => { const again = d.rnd() < 0.5; return c < -99 && again ? -c : c; }); // about half the emptied chests of gold are full once more
  if (s.items[ITEM.tulip]) { s.items[ITEM.tulip] = 0; s.chests[28] = ITEM.tulip; } if (s.items[ITEM.sceptor]) { s.items[ITEM.sceptor] = 0; s.chests[4] = ITEM.sceptor; } // back where they were found
  settle(g); g.tell({ e: 'packs' }); g.tell({ e: 'moved', x, y, how: 'put' }); g.tell({ e: 'woke', where: 'museum' }); g.say('overworld.resurrected'); g.sound(36);
}
