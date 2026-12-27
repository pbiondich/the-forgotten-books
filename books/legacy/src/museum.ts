// The Galactic Museum and its Caretaker. The original's program 13A, "MUSDRV": read it beside data/listings/13A-museum.bas.
// Each part says which lines it is. test/museum.test.ts plays thousands of turns here and in those lines, on the same dice, and compares everything.
//
// The hero stands on one square and faces one way. `museum.here` is what is on that square (src/pack/museum.ts says what the numbers are), and
// `story.exhibits` how often each display has been used, below 0 when it is closed.
import type { Game, PlaceModule } from './game.ts';
import { leaveRaft } from './land.ts';
import { HEIGHT, MAP, WIDTH } from './pack/museum.ts';
import { PACK } from './pack.ts';
import * as R from './rules.ts';
import { stones } from './contests/stones.ts';
import { EXHIBIT, ITEM, type Dir } from './state.ts';
import { ending } from './story.ts';
import type { Command, Turn } from './turn.ts';
import type { WordId } from './words.ts';
import { MUSEUM } from './words/museum.ts';

const COMPASS = ['north', 'east', 'south', 'west'] as const;
/** One step each way. [VL] */
const STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
/** What lies at the edge of the light, and in the dark; the spot before a door to the outside; the bracelet's square; a door without a knob; the first display. */
const EDGE = 9, DARK = 8, THRESHOLD = 115, BRACELET = 126, WALL = 128, DOOR = 129, DISPLAY = 224;
const at = (x: number, y: number) => x + y * WIDTH;
/** Displays that show what is in them before a coin is paid [ST%(2), which never changes: 31058; and 0, by way of 2^-1]. */
const SHOWN = new Set<number>([0, 2, 5, 7, 9, 12, 13, 14, 15]);
/** The coin each display takes. 4120 */
const coinFor = (d: number) => (d < 1 || d > 13 ? ITEM.nothing : d < 4 ? ITEM.jadeCoin : d < 7 ? ITEM.topazCoin : d < 9 ? ITEM.amethystCoin : d < 11 ? ITEM.sapphireCoin : d < 12 ? ITEM.turquoiseCoin : d < 13 ? ITEM.rubyCoin : ITEM.diamondCoin);
/** The Caretaker has nothing to say. */
const NOTHING = -10;
/** The two other programs that are played from here and are not places. A test puts something else in their stead, to see the hand-over by itself. */
export const others = { stones, ending };

export const museum: PlaceModule = {
  commands: ['armor', 'fight', 'hold', 'pass', 'rob', 'speak', 'take', 'use', 'weapon', 'xamine'],
  lowAt: () => 40,
  *arrive(g) { arrive(g); },
  *turn(g, call) { if (call.do === 'move') yield* walk(g, call.way); else if (call.do !== 'arrive') yield* command(g, call.do); }, // 400-406. Nobody else is here, and nothing is eaten
};

// ---- coming in ------------------------------------------------------------------------------------------
/** 30000-30083. Also after a game of Stones, which in the original is another program that loads this one again. */
function arrive(g: Game) {
  const s = g.s, m = s.museum, ex = s.story.exhibits; m.changed = {}; m.display = 0; m.close = m.dim = m.stale = false; Object.assign(s.road, { x: 178, y: 106 }); // whichever way you came, the doors lead to Tarmalon
  if (ex[EXHIBIT.weaponry] === -2) ex[EXHIBIT.weaponry] = 1; // the second weapon is out
  if (ex[EXHIBIT.welcome] < 2) { m.changed[at(3, 10)] = WALL; m.changed[at(12, 13)] = BRACELET; m.changed[at(4, 1)] = WALL; }
  if (s.hero.level > 5 && s.items[ITEM.compendium] === 1) ex[EXHIBIT.pegasus] = -2;
  if (ex[EXHIBIT.lostDisplays] > 0) openSouth(g);
  m.here = cell(g, m.x, m.y); if (m.here === THRESHOLD) m.facing = turned(m.facing, 2); // in at the door, and so with your back to it
  look(g); ex[EXHIBIT.caretaker] = 1; callFor(g, true);
  const away = g.dice.rnd() < 0.5; if (m.call === NOTHING && away && s.story.learned[EXHIBIT.caretaker] && s.hero.level < 8) ex[EXHIBIT.caretaker] = -2;
  if (m.call >= 1 && m.call <= 8) summon(g); // a level is due. Of his news he says nothing until he is asked
}
/** In again, from something that is no place of its own. */
function back(g: Game): never { g.tell({ e: 'entered', place: 'museum', which: 0 }); arrive(g); return g.enough(); }
const summon = (g: Game) => { g.sound(28); g.say('museum.wantsYou'); }; // 30083
const turned = (facing: Dir, by: number) => ((facing + by) & 3) as Dir;

// ---- walking --------------------------------------------------------------------------------------------
/** 1310 */
const cell = (g: Game, x: number, y: number) => g.s.museum.changed[at(x, y)] ?? MAP[at(x, y)] ?? WALL;
/** The square before you, or behind. 1300-1305 */
function ahead(g: Game, back = false, from: { x: number; y: number } = g.s.museum) {
  const [dx, dy] = STEPS[g.s.museum.facing], way = back ? -1 : 1; let x = from.x + way * dx; const y = (from.y + way * dy) & (HEIGHT - 1); if (x >= WIDTH) x = 0; return { x, y, tile: cell(g, x, y) };
}
function alter(g: Game, cells: number[], tile: number) { for (const c of cells) g.s.museum.changed[c] = tile; g.tell({ e: 'altered', cells }); }
function light(g: Game, dim: boolean) { const m = g.s.museum; if (m.dim !== dim) { m.dim = dim; g.tell({ e: 'light', dim }); } }
/** You look about you: away from any case you had your nose in, and the torches nearby are heard. 1200-1210 */
function look(g: Game) {
  const m = g.s.museum; if (m.close) { m.close = false; g.tell({ e: 'case', display: m.display, open: false, second: false }); }
  if ((m.here & 240) > 0 && m.here < 69) g.sound(9, R.int(m.here / 16) - 1); else if (m.here > 0 && m.here < 5) g.sound(5, m.here); else g.sound(2);
}
/** 1000-1130. The keys go by the way you face: ahead, right, back, left. Back is a step backwards. */
function* walk(g: Game, way: Dir): Turn {
  const s = g.s, m = s.museum;
  if (way === 1 || way === 3) { // 1010-1060
    m.facing = turned(m.facing, way); g.tell({ e: 'turned', facing: m.facing }); g.told('museum.turn', { way: COMPASS[m.facing] }); const dim = m.here === EDGE ? ahead(g).tile === DARK : m.dim; look(g); g.sound(19); return light(g, dim);
  }
  const back = way === 2, to = ahead(g, back), free = to.tile < WALL; if (back && to.tile === DARK) light(g, true); // walking ahead, the light goes when you turn towards the dark at its edge, and stays gone until you turn at an edge again
  if (free) { m.here = to.tile; m.x = to.x; m.y = to.y; s.turns += 0.5; g.tell({ e: 'moved', x: m.x, y: m.y, how: 'step' }); g.told('museum.walk', { way: COMPASS[turned(m.facing, back ? 2 : 0)] }); } else { g.tell({ e: 'bump' }); g.told('museum.bump'); }
  if (free || m.stale) { look(g); m.stale = false; } g.sound(free ? 19 : 30); if (m.here === BRACELET) innerDoor(g);
}
/** The dead agent speaks out of the bracelet, and the first rooms open into the rest. 1120-1130 */
function innerDoor(g: Game) { const m = g.s.museum; tellText(g, 57); alter(g, [at(4, 1)], 2); alter(g, [at(12, 13)], 32); g.s.story.exhibits[EXHIBIT.welcome]++; m.here = 0; }
/** The lost displays: the way south is through the case itself. 4590 */
function openSouth(g: Game) { alter(g, [3, 4, 5, 6, 7, 8, 9].map((x) => at(x, 15)), 2); alter(g, [at(6, 16)], 3); }

// ---- commands -------------------------------------------------------------------------------------------
/** 404 */
function* command(g: Game, what: Command): Turn {
  switch (what) {
    case 'armor': case 'weapon': yield* g.chooseArm(what); return look(g); // 2040
    case 'hold': yield* g.chooseHeld(); return look(g);
    case 'fight': case 'rob': case 'take': return grab(g, what);
    case 'speak': return yield* speak(g);
    case 'use': return use(g);
    case 'xamine': return yield* xamine(g);
  }
}
const atCase = (g: Game) => (g.s.museum.here & 240) === 64;
/** 5100-5230 */
function grab(g: Game, what: 'fight' | 'rob' | 'take') {
  if (what === 'fight' && g.s.museum.here === THRESHOLD) { g.sound(11); return g.say('museum.doorStays'); }
  if (!atCase(g)) return g.say(what === 'fight' ? 'museum.nothingToFight' : what === 'rob' ? 'museum.nothingToRob' : 'museum.nothingToTake');
  look(g); g.sound(16); g.say('museum.forceField');
}
/** 5300-5310 */
function* speak(g: Game): Turn { const m = g.s.museum; if (m.display === EXHIBIT.caretaker && m.close) return yield* caretaker(g, null); g.say('museum.noReply'); }
/** 5000-5050 */
function use(g: Game) {
  const s = g.s, item = PACK.items[s.held]; g.told('common.usesItem', { verb: PACK.uses[s.held], item }); if (s.held === ITEM.herbs) return g.eatHerb(R.herbHeals(s.hero.hp, s.hero.maxHp, false));
  if (s.held === ITEM.compass) return g.say('museum.working'); if (s.held !== ITEM.armband) return g.say('museum.nothingHappens'); if (s.museum.here !== THRESHOLD) return g.say('museum.hums', { item }); goThrough(g, 'overworld');
}
/** 4000-4070. Before a display it is the plaque that is read. */
function* xamine(g: Game): Turn {
  const m = g.s.museum; if (atCase(g)) return yield* readPlaque(g); g.say('museum.youAreIn');
  let from: { x: number; y: number } = m, tile = m.here, lit = false, torch = false, door = false; // where you are and up to four squares ahead, as far as you can see
  for (let i = 0; i < 5; i++) { if ((tile & 240) === 64) lit = true; if ((tile & 15) === 3) torch = true; if (tile === DOOR) door = true; if (tile >= WALL) break; const next = ahead(g, false, from); from = next; tile = next.tile; }
  g.say(door ? 'museum.seeDoor' : m.dim ? 'museum.dimLight' : !lit && !torch ? 'museum.seeNothing' : lit ? 'museum.seeCase' : 'museum.seeTorch');
}

// ---- the displays ---------------------------------------------------------------------------------------
/** What the case says of itself, and the coin. 4100-4185 */
function* readPlaque(g: Game): Turn {
  const s = g.s, m = s.museum, { tile } = ahead(g); if (tile < DISPLAY) return g.say('museum.faceCase');
  const d = (m.display = tile - DISPLAY), coin = coinFor(d), used = s.story.exhibits[d], closed = used < 0, name = { coin: PACK.items[coin] };
  g.tell({ e: 'plaque', display: d, coin, closed, used }); g.say('museum.plaque'); g.say(`museum.title${d}` as WordId); if (closed) g.say('museum.closed'); else if (coin) g.say('museum.insertCoin', name); else if (d === EXHIBIT.welcome) g.say('museum.title15b');
  if (SHOWN.has(d)) lookIn(g, d, used); m.stale = true; if (closed) return; if (!coin) return yield* useDisplay(g, d);
  if (used < 1 || (d === EXHIBIT.weaponry && used === 1)) g.say('museum.notUsed'); // the disk's; Paul's choice. After Thornberry the weapons count as used once and are not
  if (s.items[coin] < 1) return g.say(coin === ITEM.amethystCoin ? 'museum.needCoinAn' : 'museum.needCoin', name);
  if (!(yield* g.yes('museum.insertYour', name))) return; g.give(coin, -1); yield* useDisplay(g, d);
}
/** 4700-4720 */
function lookIn(g: Game, d: number, used: number) {
  const m = g.s.museum; if (m.close || used < -1) return; m.close = true; g.tell({ e: 'case', display: d, open: true, second: d === EXHIBIT.artifact ? used > 0 : d === EXHIBIT.weaponry && used === 2 }); g.sound(2);
}
/** 4190-4202. A coin that is paid is spent, and the display counts as used, also if you then say no to what it offers; four of them take the count back, but never the coin. */
function* useDisplay(g: Game, d: number): Turn { const ex = g.s.story.exhibits, used = ex[d] + 1; lookIn(g, d, used); ex[d] = yield* display[d](g, used); settle(g); }

/** What each display does once it is lit. `used` counts this time too; what is given back is the new count. */
const display: Record<number, (g: Game, used: number) => Turn<number>> = {
  /** The Compendium, home again. 4330 */
  *0(g, used) { tellText(g, 73); return used; },
  /** A knife, and on another visit the bladed staff, in the fifth place of the pack, whatever is there. 4350-4353 */
  *1(g, used) { const staff = used === 2; g.stow(4, staff ? 3 : 1, staff ? 3 : 1); learn(g, 1); tellText(g, staff ? 38 : 37); look(g); return used - 3; },
  /** Thornberry, and gold for the trip: more of it if you were ever there this way or have been asked to look for the tulip. 4400-4403 */
  *2(g, used) {
    const s = g.s, ex = s.story.exhibits; if (yield* readAgain(g, used)) { learn(g, 2); tellText(g, 39); } if (!(yield* g.yes('museum.goThornberry'))) return used;
    tellText(g, 40); const gold = ex[EXHIBIT.thornberry] || ex[EXHIBIT.fountain] ? 300 : 100; if (!ex[EXHIBIT.weaponry]) ex[EXHIBIT.weaponry] = 1; // the knife is missed
    giveGold(g, gold); Object.assign(s.road, { x: 82, y: 120 }); return goThrough(g, 'town', 5, used);
  },
  /** The fountain wants its tulip. 4480-4495 */
  *3(g, used) {
    const s = g.s; if (s.items[ITEM.tulip] > 0) { g.give(ITEM.tulip, -s.items[ITEM.tulip]); learn(g, 3); tellText(g, 46); g.change('charm', 10); g.sound(39); return -1; }
    let search = false; if (yield* readAgain(g, used)) { tellText(g, 44); if (used <= 1 && !(search = yield* g.yes('museum.helpSearch'))) return 0; }
    if (!search && !(yield* g.yes('museum.searchOn'))) return used; tellText(g, 45); giveGold(g, s.story.exhibits[EXHIBIT.thornberry] ? 300 : 100); return used;
  },
  /** The juton bush. From now on healers let you have herbs. 4440-4442 */
  *4(g, used) { tellText(g, 43); if (!(yield* g.yes('museum.eatFruit'))) return used - 1; g.say('museum.tingling'); learn(g, 4); g.sound(28); return used; },
  /** To the Three Sisters, for the Pirate's Lair. 4420-4424 */
  *5(g, used) {
    if (yield* readAgain(g, used)) tellText(g, 41); if (!(yield* g.yes('museum.goPirates'))) return used - 1; tellText(g, 42);
    sendRaftsHome(g); Object.assign(g.s.road, { x: 164, y: 98, land: 1 }); return goThrough(g, 'overworld', undefined, used);
  },
  /** A sample of the planet's wealth. 4500-4501 */
  *6(g, used) { if (yield* readAgain(g, used)) { learn(g, 6); tellText(g, 47); } giveGold(g, Math.max(500, R.int(350 * (1 + g.s.hero.level) * (1 + g.dice.rnd())))); return used; },
  /** A game of Stones of Wisdom, and back here. 4520-4521 */
  *7(g, used) { if (yield* readAgain(g, used)) { learn(g, 7); tellText(g, 48); } leave(g, used); yield* others.stones(g); return back(g); },
  /** A map of the world. 4540 */
  *8(g, used) { learn(g, 8); tellText(g, 49); return used; },
  /** The bottom of Armak. 4560-4561 */
  *9(g, used) { if (yield* readAgain(g, used)) tellText(g, 50); return goThrough(g, 'dungeon', 2, used); },
  /** The rest of the museum. The case is gone, and where it stood is the way; the square you stand on is taken for a plain one, though it still lies along the case. 4580 */
  *10(g, used) { learn(g, 10); tellText(g, 51); openSouth(g); g.s.museum.here = 2; look(g); return used; },
  /** The wizard and his password. 4600 */
  *11(g) { learn(g, 11); tellText(g, 52); return -1; },
  /** The Four Jewel Dungeon. 4620-4622 */
  *12(g, used) { if (yield* readAgain(g, used)) tellText(g, 53); if (!(yield* g.yes('museum.goJewels'))) return used; return goThrough(g, 'dungeon', 3, used); },
  /** Pegasus. 4640-4647 */
  *13(g, used) {
    if (yield* readAgain(g, used)) { tellText(g, 54); tellText(g, 55); } if (!(yield* g.yes('museum.climbOn'))) return used;
    const s = g.s; s.road.aboard = true; s.road.land = 3; if (s.hero.food < 150) g.put('food', 150); sendRaftsHome(g); return goThrough(g, 'overworld', undefined, used);
  },
  /** The Caretaker. 4450 */
  *14(g, used) { yield* caretaker(g, used); return used; },
  /** Welcome, and the wall beside it opens. 4660-4665 */
  *15(g, used) { if (yield* readAgain(g, used)) { tellText(g, 56); alter(g, [at(3, 10)], 49); } return used; },
};
/** 4850-4852. The first time nobody asks. */
function* readAgain(g: Game, used: number): Turn<boolean> { return used === 1 || (yield* g.yes('museum.readAgain')); }
const learn = (g: Game, d: number) => { g.s.story.learned[d] = true; }; // 4800
/** One of the long texts, a page at a time. 4900-4921 */
function tellText(g: Game, record: number) { for (let page = 1; `message${record}_${page}` in MUSEUM; page++) g.say(`museum.message${record}_${page}` as WordId); }
/** 4502 */
function giveGold(g: Game, gold: number) { g.sound(39); g.told('museum.gold', { gold }); g.change('gold', gold); }
/** Tarmalon's rafts are written down, but for the one in place 0, and four that nobody can reach are put in the way, so that the next raft lands in place 0. 4430-4431 */
function sendRaftsHome(g: Game) { const r = g.s.road; r.raftsAtHome = r.rafts.slice(1).map((p) => p && { ...p }); r.rafts = Array(5).fill(null); for (let i = 0; i < 4; i++) leaveRaft(r.rafts, 1, 1); }

// ---- the story's ladder, and the Caretaker --------------------------------------------------------------
/** After every display: is there something to be called for? Not looked at while he has other business with you. 4202 */
function settle(g: Game) { if (g.s.museum.call <= 7) advance(g); }
/** Whether the deed that ends this stage is still to be done. 4210-4230 */
function toBeDone(g: Game): boolean {
  const s = g.s, y = s.story, short = (...d: number[]) => !d.every((n) => y.learned[n]);
  switch (y.coinStage) {
    case 0: return !y.learned[1] && !y.learned[2] && !y.exhibits[EXHIBIT.fountain];
    case 1: return short(1, 2, 4, 6) || !y.exhibits[EXHIBIT.fountain] || !y.beenBelow;
    case 2: return short(5, 7, 8);
    case 3: return short(9, 10) || !s.items[ITEM.magicIce];
    case 4: return y.guardians < 2;
    case 5: return short(12);
    case 6: return !s.items[ITEM.compendium];
    default: return true;
  }
}
/** One stage further, if its deed is done, and the level that goes with it: one less for somebody who has not seen the first three displays. 4203-4206 */
function advance(g: Game) {
  const s = g.s, y = s.story; if (!toBeDone(g)) y.coinStage++; const level = y.coinStage + 1 - (y.learned[1] && y.learned[2] && y.exhibits[EXHIBIT.fountain] ? 0 : 1);
  if (level > s.hero.level) { s.museum.call = level; y.exhibits[EXHIBIT.caretaker] = 1; }
}
/** What he has for you: a level by its number, 8 for the Compendium's return, 59 to 68 by the message he says. His bad news he keeps for the first
 *  word of a talk (`first`). 4250-4271 */
function callFor(g: Game, first: boolean) {
  const s = g.s, y = s.story, m = s.museum, lv = s.hero.level, crown = s.items[ITEM.crown], sceptor = s.items[ITEM.sceptor]; m.call = NOTHING; if (sceptor + crown > 1) { m.call = 62; return; }
  if (first && (lv === 4 || lv === 5 || (lv === 7 && s.items[ITEM.compendium] <= 0))) { const news = NEWS.find((n) => n.level === lv)!; if (!y.healerGone[news.town]) { m.call = news.call; return; } }
  advance(g); if (m.call > 0) return;
  if (s.items[ITEM.magicIce] <= 0 && lv >= 3) {
    if (!y.accepted && !y.toldOfCrown && !y.toldOfSceptor) { m.call = 59; return; }
    if (sceptor + crown && !(sceptor ? y.toldOfCrown : y.toldOfSceptor)) { m.call = sceptor ? 60 : 61; return; }
  }
  if (s.turns > y.caretakerLast + 1500 && y.caretakerTales < 3 && lv < 8) m.call = 66 + y.caretakerTales;
}
/** At these levels he has bad news of a town, and from then on its healer is gone [154:970]. 4256, 4473 */
const NEWS = [{ level: 4, town: 4, call: 63 }, { level: 5, town: 9, call: 64 }, { level: 7, town: 10, call: 65 }] as const;

/** He talks until he has nothing more to say. `used` is the count of his display, or null if you spoke to him at the open case. 4450-4452 */
function* caretaker(g: Game, used: number | null): Turn {
  const m = g.s.museum, y = g.s.story; g.tell({ e: 'scene', id: 'caretaker' }); if (!y.learned[EXHIBIT.caretaker]) { learn(g, EXHIBIT.caretaker); return tellText(g, 58); }
  for (;;) { if (y.exhibits[EXHIBIT.artifact] >= 2) return yield* medal(g, used); if (m.call === 59) return yield* offer(g); say(g, m.call); callFor(g, false); if (m.call < 1) return; }
}
/** 4456-4475 */
function say(g: Game, call: number) {
  const s = g.s, y = s.story; if (call < 1) return tellText(g, s.hero.level > 7 ? 75 : 69); if (call < 8) return raise(g, call); if (call === 8) return compendiumHome(g);
  if (call === 62) { g.give(ITEM.magicIce, 1 - s.items[ITEM.magicIce]); g.give(ITEM.sceptor, -s.items[ITEM.sceptor]); g.give(ITEM.crown, -s.items[ITEM.crown]); return tellText(g, 62); }
  if (call === 60) y.toldOfCrown = true; else if (call === 61) y.toldOfSceptor = true; else if (call < 66) y.healerGone[NEWS[call - 63].town] = true; else { y.caretakerLast = R.int(s.turns); y.caretakerTales++; } tellText(g, call);
}
/** Will you look for the crown and the sceptor? He gives the iron key, and either way the talk is over. 4467-4470 */
function* offer(g: Game): Turn {
  const s = g.s, y = s.story; tellText(g, 59); if (!(yield* g.yes('museum.acceptOffer'))) return; tellText(g, 70); y.accepted = true; y.toldOfCrown = y.toldOfSceptor = false; g.give(ITEM.ironKey, 1 - s.items[ITEM.ironKey]);
  if (s.items[ITEM.crown] > 0) { tellText(g, 61); y.toldOfSceptor = true; } callFor(g, true);
}
/** A level, or two at once. The most hit points you can have go up with it; those you have do not. 9000-9004 */
function raise(g: Game, level: number) { g.tell({ e: 'scene', id: 'level' }); g.say('museum.doneWell'); toLevel(g, level); }
function toLevel(g: Game, level: number) { g.put('level', level); g.say('museum.byMyPower'); g.sound(39); g.told('museum.levelNow', { level }); g.put('maxHp', R.maxHpAt(level)); }
/** The scroll goes back into its case, and Tarmalon is saved. 4459-4460 */
function compendiumHome(g: Game) {
  const s = g.s; g.tell({ e: 'scene', id: 'compendiumHome' }); s.story.exhibits[EXHIBIT.artifact] = 1; g.give(ITEM.compendium, -s.items[ITEM.compendium]); g.put('hp', 3000); if (s.hero.gold < 50000) g.put('gold', 50000); g.sound(39); tellText(g, 74); toLevel(g, 10); tellText(g, 75);
}
/** The Galactic Medal of Honor, and the end. 4454-4455 */
function* medal(g: Game, used: number | null): Turn { g.tell({ e: 'scene', id: 'medal' }); tellText(g, 71); g.sound(36); tellText(g, 72); leave(g, used, true); yield* others.ending(g); if (!g.s.over) back(g); /* only until the ending is built: the original never comes back */ g.enough(); }

// ---- going ----------------------------------------------------------------------------------------------
/** What is settled on the way out: the display you leave by counts as used, and where you stand is kept, but that whoever goes from Thornberry's
 *  display or the Caretaker's comes back at the door. 8000-8003 */
function leave(g: Game, used: number | null, end = false) {
  const s = g.s, m = s.museum; if (used !== null) { s.story.exhibits[m.display] = used; } if (used !== null || end) settle(g);
  if ((m.x === 6 && m.y === 1 && m.facing === 0) || (m.x === 12 && m.y === 7 && m.facing === 3)) Object.assign(m, { x: 8, y: 1, facing: 0 }); g.sound(2); if (s.hero.level > 7 && !end) summon(g);
}
/** 8010-8016. Nobody is sent below without climbing gear. */
function goThrough(g: Game, to: 'overworld' | 'town' | 'dungeon', which?: number, used: number | null = null): never {
  const s = g.s; leave(g, used); if (to === 'dungeon') { s.museum.facing = 0; if (!s.items[ITEM.climbingGear]) g.give(ITEM.climbingGear); } g.go(to, which === undefined ? undefined : { which });
}
