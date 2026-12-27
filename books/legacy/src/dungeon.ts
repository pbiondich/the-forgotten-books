// The three dungeons, eight levels each: the Pirate's Lair, the catacombs of Armak, the Four Jewel Dungeon. The original's program 118, "DUNDRV":
// read it beside data/listings/118-dungeon.bas. Each part says which lines it is. test/dungeon.test.ts plays thousands of turns here and in those
// lines, on the same dice, and compares everything.
//
// The hero stands on one square and faces one way, as in the museum. `dungeon.here` is what is on that square (src/pack/dungeon.ts says what the numbers
// are) and `dungeon.changed` whatever is no longer as the map has it, on all eight levels. The beasts have no numbers of their own: their hit points come
// from the dungeon and their blows from the level. They keep their squares when the hero takes a ladder, and stand on the next level where they stood on
// this one, but levels 1 to 4 and 5 to 8 have different beasts, and nobody crosses between them.
import type { Game, PlaceModule } from './game.ts';
import { BEASTS, CELLS, MAPS, WIDTH } from './pack/dungeon.ts';
import { PACK } from './pack.ts';
import * as R from './rules.ts';
import { EXHIBIT, ITEM, type Dir, type DungeonVisit, type State } from './state.ts';
import type { Command, Turn } from './turn.ts';
import type { WordId } from './words.ts';

const COMPASS = ['north', 'east', 'south', 'west'] as const;
/** One step each way. [VL] */
const STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
/** The bottom, and the last level of the first set of beasts. */
const BOTTOM = 8, UPPER = 4;
/** Things you can see. 8 less is the same thing hidden, and what is less than 8 is hidden. 4102-4108 */
const SEEN = 8, HOLE = 10, WAY_UP = 13, CHEST = 14, WALL = 255;
/** A hidden way up is no trap: you walk over it and know nothing. */
const HIDDEN_WAY_UP = WAY_UP - SEEN, HIDDEN_HOLE = HOLE - SEEN;
const here = (g: Game) => g.s.dungeon!;
type Beast = NonNullable<DungeonVisit['beasts'][number]>;

export const dungeon: PlaceModule = {
  commands: ['armor', 'climb', 'fight', 'hold', 'magic', 'open', 'pass', 'use', 'weapon', 'xamine'],
  lowAt: (s) => 50 + 50 * (s.dungeon?.id ?? lostWay(s)),
  *arrive(g, _from, how) { arrive(g, (how.which ?? 1) as DungeonVisit['id']); },
  // 400-409: the hero, then the beasts, then hunger and death.
  *turn(g, call) {
    if (!g.s.dungeon) arrive(g, lostWay(g.s)); const v = here(g), h = g.s.hero;
    if (v.befuddled > 0) { v.befuddled--; g.say('dungeon.befuddled'); g.sound(27); } // whatever you wanted to do
    else if (call.do === 'move') walk(g, call.way); else if (call.do !== 'arrive') yield* command(g, call.do);
    if (v.confused <= 0) { beastsStep(g); if (v.close) beastsAttack(g); else appear(g); } else v.confused--;
    if (h.hp <= 0 || h.food <= 0) die(g);
  },
};
/** A game saved in a dungeon before there were any has no visit. Which it was, the land and the display last read still tell. */
const lostWay = (s: State): DungeonVisit['id'] => (s.road.land === 1 ? 1 : s.museum.display === EXHIBIT.jewels ? 3 : 2);

// ---- coming in ------------------------------------------------------------------------------------------
/** 120, 30000-30020. The map is new each time: chests are full again, and whatever was found is hidden. Armak begins at the bottom. */
function arrive(g: Game, id: DungeonVisit['id']) {
  const v: DungeonVisit = (g.s.dungeon = { id, level: id === 2 ? BOTTOM : 1, x: 0, y: 1, facing: 1, here: 0, changed: {}, beasts: Array(8).fill(null), close: 0, confused: 0, befuddled: 0, strong: 0, richAt: g.s.hero.gold + id * 9000 + 8000 });
  g.s.story.beenBelow = true; v.here = cell(v, v.x, v.y); g.sound(6);
}

// ---- the map --------------------------------------------------------------------------------------------
const at = (v: DungeonVisit, x: number, y: number) => x + y * WIDTH + (v.level - 1) * CELLS;
/** What is on a square of this level: a thing, hidden or not, or a wall. 1310-1320 */
const cell = (v: DungeonVisit, x: number, y: number) => v.changed[at(v, x, y)] ?? MAPS[v.id - 1][at(v, x, y)];
/** Which beast stands there, by its place in the list; -1 for none. One that came down into solid rock is not to be seen. */
const beastAt = (v: DungeonVisit, x: number, y: number) => (cell(v, x, y) === WALL ? -1 : v.beasts.findIndex((b) => b?.x === x && b.y === y));
const free = (v: DungeonVisit, x: number, y: number) => cell(v, x, y) !== WALL && beastAt(v, x, y) < 0;
/** The square before you, or behind. The edges meet. 1300 */
function ahead(v: DungeonVisit, back = false, from: { x: number; y: number } = v) { const [dx, dy] = STEPS[v.facing], way = back ? -1 : 1; return { x: (from.x + way * dx) & 15, y: (from.y + way * dy) & 15 }; }
function alter(g: Game, x: number, y: number, tile: number) { const v = here(g), c = at(v, x, y); v.changed[c] = tile; g.tell({ e: 'altered', cells: [c] }); }
const thing = (g: Game, tile: number) => g.text(`dungeon.thing${tile}` as WordId);

// ---- walking --------------------------------------------------------------------------------------------
/** 1000-1140. The keys go by the way you face: ahead, right, back, left. Back is a step backwards. Turning costs a turn, but no food. */
function walk(g: Game, way: Dir) {
  const s = g.s, v = here(g), compass = s.items[ITEM.compass] > 0;
  if (way === 1 || way === 3) { v.facing = ((v.facing + way) & 3) as Dir; g.tell({ e: 'turned', facing: v.facing }); g.told(compass ? 'dungeon.turnTo' : 'dungeon.turn', { way: COMPASS[v.facing] }); return g.sound(38); }
  const back = way === 2, to = ahead(v, back), goes = free(v, to.x, to.y), tile = cell(v, to.x, to.y);
  if (goes) { v.here = tile; v.x = to.x; v.y = to.y; g.tell({ e: 'moved', x: v.x, y: v.y, how: 'step' }); g.change('food', -0.05); s.days += 0.05; s.turns++; } else g.tell({ e: 'bump' });
  g.told(compass ? 'dungeon.moveTo' : 'dungeon.move', { way: COMPASS[(v.facing + way) & 3] }); g.sound(goes ? 38 : 30); if (goes && tile > 0 && tile < SEEN && tile !== HIDDEN_WAY_UP) trap(g, tile);
}
/** What was hidden springs, and is hidden no more. In plain sight none of it does anything. 1070, 1140-1181 */
function trap(g: Game, hidden: number) {
  const v = here(g), what = (v.here = hidden + SEEN), hole = hidden === HIDDEN_HOLE; alter(g, v.x, v.y, what); g.sound(12); g.tell({ e: 'sprung', what }); if (hole) g.say('dungeon.fallThrough'); else g.say('dungeon.ambushed', { thing: thing(g, what) });
  hurt(g, R.trapHurts(g.dice, v.id, hole)); if (hole) toLevel(g, 1, 'fall');
}
/** 1181 */
function hurt(g: Game, amount: number) { g.tell({ e: 'attacked', by: 'trap', blows: [], total: amount }); g.told('dungeon.hitPointsLost', { amount }); g.change('hp', -amount); }

/** 3000-3040 */
function climb(g: Game) { const v = here(g); if (v.here !== HOLE && v.here !== WAY_UP) return g.say('dungeon.nothingToClimb'); const down = v.here === HOLE; g.told(down ? 'dungeon.down' : 'dungeon.up'); toLevel(g, down ? 1 : -1, 'climb'); }
/** A level further, on the same square, whatever was there: it now has the other end of the way you came by. 3060-3093 */
function toLevel(g: Game, by: 1 | -1, how: 'climb' | 'fall') {
  const v = here(g), deep = v.level > UPPER; v.level += by; if (!v.level) return out(g); g.tell({ e: 'floor', floor: v.level, how }); g.told('dungeon.levelNow', { level: v.level }); if (v.level > UPPER !== deep) clear(g, 'vanished');
  v.here = v.here === WAY_UP ? HOLE : WAY_UP; alter(g, v.x, v.y, v.here);
}

// ---- coming out -----------------------------------------------------------------------------------------
/** 3100-3300 */
function out(g: Game): never {
  const s = g.s, v = here(g), h = s.hero; g.say('dungeon.climbOut'); const won = prize(s, v.id);
  if (won) { s.story.learned[won] = true; const strength = R.dungeonStrength(v.id); if (h.strength < strength) { g.told('dungeon.strength', { amount: strength - h.strength }); g.sound(36); g.put('strength', strength); g.sound(2); } }
  g.go(v.id === 1 ? 'overworld' : 'museum');
}
/** The display whose task is done, or 0: the crown and the sapphire coin brought out of the first, oneself out of the second, four jewels out of the third. 3250-3270 */
function prize(s: State, id: DungeonVisit['id']) { if (id === 1) return s.items[ITEM.sapphireCoin] > 0 && s.items[ITEM.crown] > 0 ? EXHIBIT.pirates : 0; return id === 2 ? EXHIBIT.knights : s.items[ITEM.guardJewel] > 3 ? EXHIBIT.jewels : 0; }
/** Whichever dungeon it was, the hero is in the open next, where the dead wake. Who has starved gets there with hit points left and dies once more after the
 *  first turn. What was not brought out before is lost. 410-435 */
function die(g: Game): never {
  const s = g.s, v = here(g), h = s.hero, lose = (...items: number[]) => { for (const i of items) if (s.items[i]) g.give(i, -s.items[i]); }; if (h.hp < 0) g.put('hp', 0); if (h.food < 0) g.put('food', 0); g.tell({ e: 'fell', how: 'died' }); g.told('dungeon.died');
  if (v.id === 1 && !s.story.learned[EXHIBIT.pirates]) lose(ITEM.sapphireCoin, ITEM.crown); if (v.id === 3 && !s.story.learned[EXHIBIT.jewels]) lose(ITEM.guardJewel); g.go('overworld');
}

// ---- commands -------------------------------------------------------------------------------------------
/** 500 */
function* command(g: Game, what: Command): Turn {
  switch (what) {
    case 'armor': case 'weapon': return yield* g.chooseArm(what); // 2000-2040
    case 'hold': return yield* g.chooseHeld();
    case 'climb': return climb(g);
    case 'fight': return fight(g);
    case 'magic': return yield* magic(g);
    case 'open': return open(g);
    case 'use': return use(g);
    case 'xamine': return xamine(g);
  }
}
/** What armour, weapon and a beast's blow are worth. The original keeps them and works them out again when one of them changes; so they are always this. 2050-2053 */
const reckon = (s: State) => ({ weapon: R.weaponBelow(s.arms, s.weapon), might: R.beastMight(s.dungeon!.id, s.dungeon!.level, R.armorBelow(s.arms, s.armor)) });

/** What lies ahead: your own square and four more, as far as a wall or a beast, and a beast one square beyond that. `what` is the first thing you can see, 0 for
 *  none; `beast` stands before it, and is what counts; `away` is how far off it or the wall is, or 5. To `search` is to find what is hidden. 4200-4250 */
function lookAhead(g: Game, search: boolean) {
  const v = here(g); let p: { x: number; y: number } = v, what = 0, away = 5, found = false;
  for (let i = 0; i <= 5; i++, p = ahead(v, false, p)) {
    const beast = beastAt(v, p.x, p.y); if (beast >= 0) return { what, beast, away: i, found }; if (i > 4) break; let tile = cell(v, p.x, p.y); if (tile === WALL) { away = i; break; }
    if (search && tile > 0 && tile < SEEN) { found = true; tile += SEEN; alter(g, p.x, p.y, tile); } if (!what && tile >= SEEN) what = tile;
  }
  return { what, beast: -1, away, found };
}
/** 4000-4060. Of several things it names the first, and says you stand next to it whenever there is anything where you stand. */
function xamine(g: Game) {
  const v = here(g); g.tone(240, 10, 1, 7); const { what, beast, found } = lookAhead(g, true); if (!what && beast < 0) return g.say('dungeon.nothingInSight');
  if (v.here === HIDDEN_WAY_UP) v.here = WAY_UP; if (found) { g.tone(240, 30, 1, 7); g.say('dungeon.hiddenFound'); }
  if (beast >= 0) return g.say('dungeon.stalking', { beast: BEASTS[v.beasts[beast]!.kind] }); g.say(v.here ? 'dungeon.standingNext' : 'dungeon.inSight', { thing: thing(g, what) });
}
/** 5000-5020 */
function use(g: Game) {
  const s = g.s; g.told('common.usesItem', { verb: PACK.uses[s.held], item: PACK.items[s.held] }); if (s.held === ITEM.herbs) return g.eatHerb(R.herbHeals(s.hero.hp, s.hero.maxHp, false));
  g.say(s.held === ITEM.compass ? 'dungeon.working' : 'dungeon.nothingHappens');
}

// ---- chests and boxes -----------------------------------------------------------------------------------
/** 4500-4515 */
function open(g: Game) { const v = here(g); if (v.here < CHEST) return g.say('dungeon.nothingToOpen'); const chest = v.here === CHEST; g.told(chest ? 'dungeon.chest' : 'dungeon.box'); g.sound(23); if (chest) openChest(g); else openBox(g); emptied(g); }
/** It is gone once it has been opened. 4570 */
function emptied(g: Game) { const v = here(g); v.here = 0; alter(g, v.x, v.y, 0); }
/** 4516-4583. A chest has nothing for somebody who has grown rich enough on this visit. */
function openChest(g: Game) {
  const s = g.s, v = here(g), h = s.hero, d = g.dice, chest = (holds: 'nothing' | 'trap' | 'gold' | 'arm' | 'item', kind = 0) => g.tell({ e: 'opened', what: CHEST, holds, kind });
  if (v.level === BOTTOM && treasure(g)) return; if (h.gold > v.richAt) { chest('nothing'); return g.say('dungeon.chestEmpty'); }
  const safe = d.rnd() < 0.97; if (v.level > 2 && !safe) { chest('trap'); g.say('dungeon.boobyTrapped'); let harm = R.int(h.hp / 4); if (harm > 500) harm = R.int(450 + d.rnd() * 50); g.sound(12); g.tell({ e: 'sprung', what: CHEST }); return hurt(g, harm); }
  for (;;) {
    if (d.rnd() >= 0.84) {
      if (d.rnd() < 0.3) { const coin = g.nextCoin(); if (!coin) continue; chest('item', coin); return findCoin(g, coin, 28); } // none is left: the chest is looked into afresh
      const armor = s.arms[7].kind === 0; if (armor || s.arms[4].kind === 0) { const a = R.findBelow(d, armor, s.turns); chest('arm', a.kind); g.say('dungeon.findArm', { quality: PACK.qualities[a.quality], thing: PACK.arms[a.kind] }); return g.stow(armor ? 7 : 4, a.kind, a.quality); }
    }
    const gold = R.chestGold(d, v.id, v.level); chest('gold'); g.say('dungeon.findGold', { gold }); return g.change('gold', gold);
  }
}
/** 4582-4583 */
function findCoin(g: Game, coin: number, sound: number) { g.say(coin === ITEM.amethystCoin ? 'dungeon.findCoinAn' : 'dungeon.findCoin', { coin: PACK.items[coin] }); g.sound(sound); g.give(coin); }
/** What each dungeon is for lies in the chests at the bottom: the first has the sapphire coin in one and the crown in another, unless you have it or have had the
 *  Caretaker's ice for it; in the third any of them has a jewel, until there are four. 4590-4598
 *  One thing differs from the original on purpose. There the ice keeps the crown away for good, also from somebody who once brought out the crown without
 *  the coin: who then never has both, never has done the Pirate's Lair, and stays at the third level for ever. Here the crown is there until both were
 *  brought out together. docs/OPEN.md, "Dungeons" */
function treasure(g: Game): boolean {
  const s = g.s, v = here(g), spot = (x: number) => v.id === 1 && v.x === x && v.y === 8, take = (item: number) => { g.tell({ e: 'scene', id: 'prize' }); g.tell({ e: 'opened', what: CHEST, holds: 'item', kind: item }); };
  if (spot(9)) { take(ITEM.sapphireCoin); findCoin(g, ITEM.sapphireCoin, 39); return true; }
  if (spot(11) && s.items[ITEM.crown] <= 0 && (s.items[ITEM.magicIce] <= 0 || !s.story.learned[EXHIBIT.pirates])) { take(ITEM.crown); g.say('dungeon.findCrown'); g.give(ITEM.crown); g.sound(39); return true; }
  if (v.id === 3 && s.items[ITEM.guardJewel] < 4) { take(ITEM.guardJewel); g.say('dungeon.findJewel'); g.give(ITEM.guardJewel); g.sound(39); return true; } return false;
}
/** 4600-4630. A box heals, but for the first compass, which is never on the first level. */
function openBox(g: Game) {
  const s = g.s, v = here(g), h = s.hero, d = g.dice, box = (holds: 'nothing' | 'item' | 'health', kind = 0) => g.tell({ e: 'opened', what: 15, holds, kind }), none = d.rnd() < 0.6;
  if (v.level > 1 && s.items[ITEM.compass] <= 0 && !none) { box('item', ITEM.compass); g.say('dungeon.findCompass'); g.sound(39); return g.give(ITEM.compass); }
  const had = h.hp, heals = R.boxHeals(d, h.level), to = Math.min(h.maxHp, had + heals), gained = R.int(to - had); box(gained > 0 ? 'health' : 'nothing'); g.put('hp', to); if (gained <= 0) return g.say('dungeon.findNothing'); g.told('dungeon.hitPointsGained', { amount: gained }); g.sound(28);
}

// ---- the beasts -----------------------------------------------------------------------------------------
/** Each comes a square nearer, along the longer way first, unless it is beside you already. Hidden things do not hinder them, nor do they spring them. They
 *  look only at the squares, not for a way round. [SYS 27782] */
function beastsStep(g: Game) {
  const v = here(g); v.close = 0;
  for (let i = v.beasts.length - 1; i >= 0; i--) {
    const b = v.beasts[i]; if (!b) continue; const dx = v.x - b.x, dy = v.y - b.y; b.side = 0;
    if (Math.abs(dx) + Math.abs(dy) < 2) { if (cell(v, b.x, b.y) !== WALL) { v.close++; b.side = dx ? 3 + dx : 2 - dy; } continue; }
    const across = { x: b.x + Math.sign(dx), y: b.y }, along = { x: b.x, y: b.y + Math.sign(dy) }, tries = Math.abs(dx) >= Math.abs(dy) ? [across, along] : [along, across], to = tries.find((p) => free(v, p.x, p.y)); // a way it need not go is its own square, which is not free
    if (to) { Object.assign(b, to); g.tell({ e: 'walks', at: i, x: b.x, y: b.y }); }
  }
}
const FROM = ['dungeon.attackedRight', 'dungeon.attackedBehind', 'dungeon.attackedLeft'] as const;
/** They strike one after another, all of them, even when you have fallen. 6010-6100 */
function beastsAttack(g: Game) {
  const s = g.s, v = here(g), h = s.hero, d = g.dice;
  v.beasts.forEach((b, i) => {
    if (!b?.side) return; const from = (b.side - 1 - v.facing) & 3; if (from) g.told(FROM[from - 1]); else g.told('dungeon.attackedBy', { beast: BEASTS[b.kind] });
    if (!from && special(g, b)) return; const hit = R.beastHits(d, h.agility), amount = hit ? R.beastBlow(d, reckon(s).might) : 0; g.sound(hit ? 12 : 14); g.tell({ e: 'attacked', by: 'beast', blows: [{ at: i, amount }], total: amount });
    if (hit) { g.told('dungeon.hitBy', { amount }); g.change('hp', -amount); } else g.told('dungeon.attackMissed');
  });
}
/** What three of them do now and then in place of a blow, when you face them: true if it was done. 6210-6232. The original asks whether the second place of the
 *  packs is filled, and not whether you have a second weapon in mind: nobody's only one is taken. */
function special(g: Game, b: Beast): boolean {
  const s = g.s, d = g.dice, spoil = (what: 'weapon' | 'armor') => g.tell({ e: 'spoiled', what, kind: s.arms[s[what].slot!].kind });
  switch (b.kind) {
    case 5: { const luck = d.rnd() < 0.97; if (s.weapon.slot === null || !s.weapon.kind || !s.arms[1].kind || luck) return false; spoil('weapon'); g.told('dungeon.weaponBroken', { weapon: PACK.arms[s.arms[s.weapon.slot].kind] }); g.loseWeapon(); return true; }
    case 6: { const luck = d.rnd() < 0.94, t = s.dealings; if (luck || t.enduranceTraining < 3) return false; g.sound(18); const lost = R.int(1 + d.rnd() * 3); g.told('dungeon.enduranceDrain', { amount: lost }); g.change('endurance', -lost); t.enduranceTraining -= lost; return true; }
    case 10: { const luck = d.rnd() < 0.97; if (s.armor.slot === null || !s.armor.kind || !s.arms[6].kind || luck) return false; spoil('armor'); g.told('dungeon.armorEaten', { beast: BEASTS[b.kind], armor: PACK.arms[s.arms[s.armor.slot].kind] }); g.loseArmor(); return true; }
    default: return false;
  }
}
/** Now and then, when none is beside you, another comes, anywhere on the level that is open: four at once in the first dungeon, six, eight. 6500-6530 */
function appear(g: Game) {
  const v = here(g), d = g.dice; if (d.rnd() > 0.055 || v.beasts.filter(Boolean).length >= 2 + 2 * v.id) return;
  let x: number, y: number; do { x = R.int(d.rnd() * 14 + 1); y = R.int(d.rnd() * 14 + 1); } while (!free(v, x, y) || (x === v.x && y === v.y));
  const kind = R.int((d.rnd() + (v.level > UPPER ? 1 : 0)) * 6), i = v.beasts.lastIndexOf(null); v.beasts[i] = { x, y, kind, hp: R.beastHp(d, kind, v.id), side: 0 }; g.tell({ e: 'arrives', at: i, x, y });
}
/** One is no more, or no longer here. [SYS 27791] */
function gone(g: Game, i: number, how: 'slain' | 'vanished') { here(g).beasts[i] = null; g.tell({ e: how, at: i }); }
/** [SYS 27794] */
function clear(g: Game, how: 'slain' | 'vanished') { for (let i = 7; i >= 0; i--) if (here(g).beasts[i]) gone(g, i, how); }

// ---- fighting -------------------------------------------------------------------------------------------
/** 7000-7036. Bows reach as far as you see; everything else the next square. */
function fight(g: Game) {
  const s = g.s, v = here(g), d = g.dice, { beast: i, away } = lookAhead(g, false), kind = s.weapon.kind; if (i < 0) return g.say('dungeon.nothingToFight'); const beast = BEASTS[v.beasts[i]!.kind], weapon = PACK.arms[kind];
  if (!R.isBow(kind) && away > 1) return kind ? g.say('dungeon.outOfRangeOf', { beast, weapon }) : g.say('dungeon.outOfRange', { beast });
  g.told('dungeon.hitWith', { beast, weapon }); if (!R.hitsBeast(d, s.hero.agility)) { g.sound(13); struck(g, i, kind, false, 0); return g.told('dungeon.misses'); }
  const damage = R.strikesBeast(d, s.hero.strength, reckon(s).weapon, v.strong > 0); if (v.strong > 0) v.strong--; g.sound(11); wound(g, i, kind, false, damage);
}
function struck(g: Game, i: number, with_: number, spell: boolean, amount: number) { g.tell({ e: 'struck', at: i, with: with_, spell, hit: amount > 0, amount, left: Math.max(0, here(g).beasts[i]?.hp ?? 0) }); }
/** 7035-7080 */
function wound(g: Game, i: number, with_: number, spell: boolean, damage: number) {
  const v = here(g), b = v.beasts[i]!; b.hp -= damage; struck(g, i, with_, spell, damage); g.told('dungeon.enemyHit', { damage }); if (v.strong > 0 && !spell) g.say('dungeon.psycho'); if (b.hp > 0) return;
  g.sound(15); g.told('dungeon.dies', { beast: BEASTS[b.kind] }); gone(g, i, 'slain');
}

// ---- magic ----------------------------------------------------------------------------------------------
/** 8000-8050. Flame and bolt are asked for first; the three that work only down here are behind "other". */
function* magic(g: Game): Turn {
  const s = g.s, d = g.dice, more = [ITEM.befuddle, ITEM.psychoStrength, ITEM.killFlash].some((i) => s.items[i] > 0), choices = [ITEM.flame, ITEM.firebolt].map((id) => ({ id: id as number, label: PACK.items[id], count: s.items[id] }));
  const spell = yield* g.pick('dungeon.whichMagic', undefined, [...choices, { id: 0, label: more ? g.text('dungeon.other') : PACK.items[0] }], s.magic === ITEM.flame || s.magic === ITEM.firebolt ? s.magic : 0);
  if (!spell) { if (!more) return g.say('dungeon.noMagic'); const other = yield* g.chooseItem([ITEM.befuddle, ITEM.killFlash], s.magic); if (other !== null) s.magic = other; return s.magic ? cast(g, s.magic) : g.say('dungeon.noMagic'); } // 8100-8110
  s.magic = spell; if (s.items[spell] < 1) return g.say('dungeon.haveNo', { spell: PACK.items[spell] }); g.give(spell, -1); g.told('dungeon.shoot', { spell: PACK.items[spell] });
  const { beast: i, away } = lookAhead(g, false), bolt = spell === ITEM.firebolt; // it flies as far as the beast, the wall, or out of sight, and that is how loud it is
  if (R.fizzlesBelow(d, s.hero.intelligence)) { g.sound(bolt ? 34 : 33, away - 1); struck(g, i, spell, true, 0); return g.told('dungeon.fizzles'); }
  g.sound(bolt ? 32 : 31, away - 1); if (i < 0) { struck(g, i, spell, true, 0); return g.say('dungeon.noEffect'); } wound(g, i, spell, true, R.burnsBelow(d, spell, away));
}
/** 8120-8260 */
function cast(g: Game, spell: number) {
  const s = g.s, v = here(g), d = g.dice, done = (worked: boolean) => g.tell({ e: 'cast', spell, worked }); g.give(spell, -1); g.told('dungeon.cast', { spell: PACK.items[spell] });
  if (spell === ITEM.befuddle) { // every beast stands still for a while. One time in fourteen, for somebody with 250 hit points or more, it is you who does
    const { beast: i } = lookAhead(g, false), well = d.rnd() < 0.93; if (!well && s.hero.hp >= 250) { done(false); g.sound(12); g.say('dungeon.backfires'); v.confused = 0; v.befuddled = R.int(5 + 5 * d.rnd()); return; }
    done(true); v.confused = v.confused / 2 + R.int(d.rnd() * 10 + 25); if (i >= 0) g.say('dungeon.confused', { beast: BEASTS[v.beasts[i]!.kind] }); return;
  }
  if (spell === ITEM.psychoStrength) { if (v.strong > 0) { done(false); g.give(spell); return g.say('dungeon.inEffect'); } done(true); g.sound(28); g.say('dungeon.strong'); v.strong = 20 + d.rnd() * 10; return; } // that many blows that hit
  done(true); g.sound(35); clear(g, 'slain');
}
