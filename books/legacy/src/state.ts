// Everything a game is, as plain data. It can be written out as it stands and read back (save.ts).
//
// Each field says in brackets which variable of the 1987 BASIC it was, so that a builder can find it in the source and
// in docs/port-map.md. ST%(n) is the original's list of story numbers, PI%(n) what is carried, EX%(n) the exhibits.
// Add fields with a value in `newState`; never rename or drop one. A visit (town, castle, dungeon, museum) belongs to
// the module that plays it, and is null when the hero is somewhere else.
import { commodore, type Commodore } from './dice.ts';

export type Dir = 0 | 1 | 2 | 3; // north, east, south, west; indoors in the first person also ahead, right, back, left
export type Place = 'overworld' | 'town' | 'castle' | 'fortress' | 'dungeon' | 'museum';
export interface Spot { x: number; y: number }
/** Squares of a map that are no longer as the map has them: square number to tile. Square number is x + y * width. */
export type Changes = Record<number, number>;

export interface Hero {
  hp: number; // hit points, and they have fractions, as in the original [HP]
  maxHp: number; // [ST%(19)]
  food: number; // days of it, with fractions [FO]
  gold: number; // with fractions until a town rounds it down [GD]
  bank: number; // [BU]
  level: number; // 1 to 8, and 10 once the Compendium is home [LV]
  strength: number; // [ZT]
  agility: number; // the original also calls it dexterity [AG]
  endurance: number; // [EN]
  charm: number; // [KA]
  intelligence: number; // [SM]
}

/** A weapon or armour: `kind` 1 to 8 is a weapon, 9 to 13 armour, 0 an empty place [PW%]; `quality` 0 shoddy to 4 superb [PQ%]. */
export interface Arm { kind: number; quality: number }
/** What is in hand or worn. `kind` is kept beside `slot` because the original does, and the two can part company:
 *  the museum's knives are put in place 4 even when what you wield is there. */
export interface Worn { slot: number | null /* [WN, AN; 99 is null] */; kind: number /* [WT, AT] */ }

/** What is carried, by the original's numbers [PI%]. */
export const ITEM = {
  nothing: 0, armband: 1, climbingGear: 2, herbs: 3, ironKey: 4, copperKey: 5, brassKey: 6, stoneKey: 7, seeds: 8, mail: 9, tulip: 10, compass: 11, magicIce: 12, sceptor: 13, guardJewel: 14,
  compendium: 15, crown: 16, jadeCoin: 17, topazCoin: 18, amethystCoin: 19, sapphireCoin: 20, turquoiseCoin: 21, rubyCoin: 22, diamondCoin: 23,
  flame: 24, firebolt: 25, befuddle: 26, psychoStrength: 27, killFlash: 28, seek: 29,
} as const;

/** The museum's displays, by the original's numbers [index of EX%; display n is bit n - 1 of ST%(11)]. */
export const EXHIBIT = {
  artifact: 0, weaponry: 1, thornberry: 2, fountain: 3, juton: 4, pirates: 5, currency: 6, stones: 7, tapestry: 8, knights: 9, lostDisplays: 10, guardian: 11, jewels: 12, pegasus: 13, caretaker: 14, welcome: 15,
} as const;

/** The story so far. */
export interface Story {
  /** Whether each display has done what it is there for [ST%(11), bit n - 1 for display n]. Pirates, knights and jewels are set by
   *  coming out of the three dungeons with their treasure, juton by eating the fruit, fountain by bringing the tulip, caretaker by
   *  meeting the Caretaker, the rest by reading to the end. */
  learned: boolean[];
  /** How many times each display has been used; -2 to -1 when it is closed [EX%]. */
  exhibits: number[];
  coinStage: number; // 0 to 7: which coins people may have to sell, and what the Caretaker waits for [ST%(10)]
  coins: [number, number, number]; // coins on offer, next one first, as item numbers; 0 is none [ST%(30), and $1AF3 while playing]
  accepted: boolean; // the Caretaker's offer to look for the crown and sceptor [ST%(3), 1]
  toldOfCrown: boolean; // where the crown is, on bringing the sceptor [ST%(3), 2]
  toldOfSceptor: boolean; // where the sceptor is, on bringing the crown [ST%(3), 4]
  caretakerTales: number; // 0 to 3: how much of the stolen scroll's story has been told [ST%(4)]
  caretakerLast: number; // `turns` when the last was told; -3000 once the scroll is stolen [ST%(22)]
  beenBelow: boolean; // in any dungeon [ST%(37)]
  guardians: number; // Guardians of the Scroll: 0 unknown, 1 marked, 2 told of the jewels, 3 told of the fortress, 4 the fortress is rubble [ST%(18)]
  healerGone: boolean[]; // by town: the Caretaker has told that its healer (or a merchant there) is lost, and the healer's counter stands empty from then on; only ever 4, 9 and 10 [ST%(35), a bit per town; 13A:4473, 154:970]
  potion: boolean; // the wizard of potions has helped [ST%(23)]
  casandra: boolean; // Casandra has helped [ST%(24)]
  gasRoom: number; // which of the fortress's two trap rooms has caught you: 0, 8 or 9 [ST%(17)]
}

/** Debts, letters and grudges. */
export interface Dealings {
  loan: number; // what is owed [ST%(5)]
  loanDue: number; // the day, -1 for none [ST%(6)]
  bankDay: number; // the day interest was last reckoned from [ST%(36)]
  mint: number; // gold in the mints [ST%(0)]
  mailTo: number | null; // the town a letter is for [ST%(7), -1 is null]
  fortune: number; // the next fortune to be told, 1 to 37 [ST%(8)]
  wantedIn: number | null; // the town whose guards will know you [ST%(31), below 0 is null]
  enduranceTraining: number; // best mark at blocking [ST%(20)]
  agilityTraining: number; // best mark at shooting [ST%(21)]
  flipFlop: { won: number; lost: number; level: number }; // the house's reckoning [ST%(14), ST%(15), ST%(16)]
  stonesNerve: number; // how unlikely a bid must look before the dealer at Stones challenges it [ST%(33)]
}

/** Someone met in the open [AF and what goes with it]. */
export interface Meeting {
  /** `coming`: not yet made out, somewhere off to `from` [AF 1 to 4]. `hostile` [AF 11] or `friendly` [AF 12]: it stands before you. */
  stage: 'coming' | 'hostile' | 'friendly';
  from: Dir | null; // the side it came from, or stands on; null if it was never seen coming [AF - 1, S7 - 1]
  count: number; // still standing [V0%]
  met: number; // how many there were [V1]
  kind: number; // which of the 32 creatures; -1 while it is not made out [V%]
  hp: number[]; // of each; blows fall on the last one standing [AH%(1..)]
  strength: number; agility: number; weakness: number; // [V8, V9, V4]
  blocked: number; // times it has kept you from leaving [V2]
}
/** The hero out of doors. Always there, because the hero comes back to it. */
export interface Road {
  x: number; y: number; // 64 to 190; the hero covers this square and the ones east, south and southeast of it [XP, YP]
  land: 0 | 1 | 2 | 3; // 0 Tarmalon, 1 the Three Sisters, 2 the fortress's island, 3 on the way there on Pegasus [ST%(12)]
  terrain: number; // what the hero stands on: 0 mixed, 1 grass, 2 forest, 3 swamp, 4 desert, 5 foothills, 6 mountains, 7 water, 8 and up a place [TC]
  aboard: boolean; // on a raft (or, for the crossing, on Pegasus) [V0; ST%(9) between visits]
  rafts: (Spot | null)[]; // five places for a raft left somewhere; the original's table at $2FD5
  raftsAtHome: (Spot | null)[]; // Tarmalon's rafts while the hero is in another land [ST%(26..29)]
  raftsBought: number; // [ST%(13)]
  lastStep: number; // what the last step came to, as `STEP` in land.ts has it; storms go by it [$2F64]
  stormSteps: number; // steps in the outer sea; the raft sinks at 8 [VB]
  stepped: boolean; // the last move was a real step, so that somebody may be met [S2 = -9]
  armorValue: number; weaponValue: number; // reckoned on arriving and on choosing; losing a weapon does not change it [V6, V7]
  faintAt: number; // if a blow leaves you here or lower, but alive, you fall unconscious; -1000 is never [V5]
  oddsOther: number; oddsFriendly: number; // for the ground you were last asked about [S3, S4]
  mealSteps: number; mealRisk: number; // steps until a doubtful meal can no longer hurt, and the chance at each [VA, VD]
  meeting: Meeting | null;
}

/** A visit to a town. `town.ts` plays it. */
export interface TownVisit {
  id: number; // 0 to 11 [VC]
  x: number; y: number;
  alarm: boolean; // the guards are after you [AF]
  guards: { x: number; y: number; hp: number }[]; // all in the town's list; 255, 255 is gone. The place in the list is the original's creature number [$178A, $17CA, AH%]
  acting: number; // how many from the head of the list take part, reckoned on arriving (guards.ts) [$1B79]
  guardsLeft: number; // [V%]
  close: number; // how many can reach you [VF]
  indoors: boolean; // [V2]
  changed: Changes; // buildings opened, bars and barriers gone, merchants killed
  opened: number[]; // buildings that will not close again, by their place in the town's list [$FF in $B900]
  lifted: number[]; // buildings whose roof is off now, for the moment or for good; `changed` has their insides
  house: number | null; // the building whose roof came off or went on last [$218F]
  behind: Changes; // what was altered inside a building, while its roof is on: place in the town's store to tile (town/ground.ts) [$B900 and on]
  stock: number[]; // which qualities of each kind are on the shelves, a bit each, thinned on arrival [$8EC2]
  cell: boolean; // the town has a jail, and you have not paid your way out of it on this visit [V5 not 0]
  theft: number; // steps since a merchant was killed in secret; found out after 19 [V8]
  mailOnArrival: number | null; // [V3]
  fortunes: number; // told this visit; no more after 3 [V4]
  taken: { food: number; bank: number; weapons: number; armor: number; other: number; mint: boolean }; // robberies [V6, V7, V9, VA, V1%, V1]
  lenderWaits: boolean; // shops will not serve you until you have paid [V0%]
}

/** A visit to the castle or the fortress. `castle.ts` plays it. */
export interface CastleVisit {
  floor: 1 | 2; // [V1]
  x: number; y: number;
  alarm: boolean; // [AF]
  guards: { x: number; y: number; hp: number }[]; acting: number; guardsLeft: number; close: number; // as in a town [$178A, $17CA, AH%], [$1B79], [V8], [VF]
  changed: Changes; // the floor you are on; a new floor starts fresh
  guise: 'none' | 'invisible' | 'uniform'; // [V3: 1, 11, 7]
  seedsLeft: boolean; // on the strange plant [V4]
  gas: number; // how much each action in gas costs at least; 0 is no gas [V2]
  suspicion: boolean; // the guards have eyed you warily [I]
  box: 0 | 1 | 2; // the box with the guard's armour: shut, open, empty [V9]
  frozen: boolean; // the foul water in the fortress [VA]
  held: 0 | 1 | 2; // the Warlord's scene: not yet, cannot move, free again [VC]
  attack: number; // strength of the Compendium's attack, 0 when it is not attacking [VD]
  herbsAtRisk: number; // [V0%]
  warlord: number; // the Warlord's hit points once he attacks; 0 before and after [V1%]
  grabbed: boolean; // the Compendium, on this visit [V0]
  siren: number; // 0 is silent. Counts up by 3 with each step to 15,800 and a little, and the alarm sounds a note higher every 42 steps [S0%]
  alarmLevel: 0 | 1 | 2; // the lower fortress's alarm tiles. The original keeps this in the colour of the border [53280]
  beyond?: number; // the tile that is drawn beyond the map's edge: 104 round the castle, 191 on its private level, 75, the sea, round the fortress; two squares of the fortress change it [SYS 6190]
}

/** A visit to a dungeon. `dungeon.ts` plays it. */
export interface DungeonVisit {
  id: 1 | 2 | 3; // the Pirate's Lair, Armak, the Four Jewels [V2]
  level: number; // 1 to 8 [V5]
  x: number; y: number; facing: Dir; // [X, Y, V6]
  here: number; // what is in this square [TC]
  changed: Changes; // things found, opened and climbed through: x + y * 16 + (level - 1) * 256
  beasts: ({ x: number; y: number; kind: number; hp: number; side: number } | null)[]; // eight places; `side` 0 not beside you, 1 north to 4 west [$6CB4 and on, AH%]
  close: number; // how many are beside you [V0]
  confused: number; // turns the beasts stand still for [V1]
  befuddled: number; // turns you do nothing for [V1%]
  strong: number; // blows left of the strength spell [VE]
  richAt: number; // chests are empty for anybody with more gold than this [VF]
}

/** A visit to the museum. `museum.ts` plays it. Where you stand is kept when you leave. */
export interface MuseumVisit {
  x: number; y: number; facing: Dir; // [ST%(1); X, Y, VD]
  here: number; // the tile you stand on [TC]
  changed: Changes; // doors opened
  display: number; // the last one you read the plaque of [V2]
  close: boolean; // you are looking into a case [PEEK(2768) = 0]
  call: number; // what the Caretaker has for you, as the original numbers it; -10 is nothing [V7]
  dim: boolean; // the light is low; the original keeps this in the colour of the floor [53283, 11 and not 8]
  stale: boolean; // a plaque has been read, so the next step draws the view again even if a wall stops it, and the torches are heard [V3]
}

/** What lies on the table in a game that is going on, as the player may see it, so that a page can draw it from the state alone, also after a saved game is loaded in
 *  the middle of a question. The contests write it and never read it: what they go by is in the turn. */
export type Table =
  | { game: 'blackjack'; bet: number; hero: number[]; dealer: (number | null)[] } // cards, 1 to 10; null lies face down
  | { game: 'flipflop'; bet: number; red: boolean; bucket: number; seed: number; bumpers: number; since: number; interval: number } // the last four are how the board stands: `boardAt` in contests/flipflop.ts. 0 for `interval` is a board at rest
  | { game: 'stones'; hero: number[]; dealer: (number | null)[]; bid: { by: 'hero' | 'dealer'; count: number; value: number } | null } // dice; the dealer's are null while they are covered
  | { game: 'stadium'; school: 'armor' | 'weapon'; level: number; wave: number; hits: number }; // level 0 is practice

export interface State {
  v: 1;
  dice: number; // where the even dice of the gaming houses stand (dice.ts)
  commodore: Commodore; // where the Commodore's two generators stand, which everything else goes by
  name: string; // [NA$]
  place: Place; // [ST%(34)]
  over: 'won' | null; // the ending has been shown. Death is not an end: the museum brings you back
  hero: Hero;
  days: number; // days gone by, with fractions [TM]
  turns: number; // the original's measure of how far along the game is: steps, mostly. It decides what is for sale and who is about [TQ]
  arms: Arm[]; // eight: weapons in 0 to 4, armour in 5 to 7, always sorted [PW%, PQ%]
  weapon: Worn; armor: Worn;
  items: number[]; // how many of each, by ITEM [PI%]
  held: number; // the thing in your hand that Use uses, by ITEM. Climbing gear works only while it is held [IT]
  magic: number; // the spell last chosen, by ITEM; 0 for none [MT]
  chests: number[]; // 42 in the castle: gold if over 25, else an item; below 0 once emptied [CC%]
  story: Story; dealings: Dealings;
  road: Road; museum: MuseumVisit; town: TownVisit | null; castle: CastleVisit | null; dungeon: DungeonVisit | null;
  table: Table | null; // null when no game is going on. Invented: the original had it on the screen
}

/** A new hero, exactly as the original starts one (its file 112; research/extraction/interface-ledger/legacy_8000-9FFF_and_variables.json, new_character_state). */
export function newState(name: string, seed: number): State {
  return {
    v: 1, dice: seed >>> 0, commodore: commodore(seed), name, place: 'museum', over: null,
    hero: { hp: 200, maxHp: 200, food: 40, gold: 20, bank: 0, level: 1, strength: 15, agility: 15, endurance: 15, charm: 15, intelligence: 15 },
    days: 0, turns: 0,
    arms: [0, 0, 0, 0, 0, 9, 0, 0].map((kind) => ({ kind, quality: 0 })), weapon: { slot: null, kind: 0 }, armor: { slot: 5, kind: 9 },
    items: Array.from({ length: 30 }, (_, i) => (i === ITEM.jadeCoin ? 2 : i === ITEM.armband || i === ITEM.compendium ? 1 : 0)), held: ITEM.armband, magic: 0,
    chests: [7, 400, 350, 350, 13, 500, 220, 950, 450, 150, 170, 200, 170, 250, 350, 200, 100, 130, 180, 140, 120, 140, 160, 180, 120, 150, 175, 1200, 10, 300, 420, 320, 350, 320, 2000, 1500, 1700, 5, 1300, 2000, 5, 21],
    story: {
      learned: Array(16).fill(false), exhibits: [-1, ...Array(15).fill(0)], coinStage: 0, coins: [0, 0, 0], accepted: false, toldOfCrown: false, toldOfSceptor: false, caretakerTales: 0, caretakerLast: 32000,
      beenBelow: false, guardians: 0, healerGone: Array(12).fill(false), potion: false, casandra: false, gasRoom: 0,
    },
    dealings: { loan: 0, loanDue: -1, bankDay: 0, mint: 1500, mailTo: null, fortune: 1, wantedIn: null, enduranceTraining: 0, agilityTraining: 0, flipFlop: { won: 99, lost: 99, level: 1 }, stonesNerve: 0 },
    road: {
      x: 178, y: 106, land: 0, terrain: 2, aboard: false, rafts: Array(5).fill(null), raftsAtHome: Array(4).fill(null), raftsBought: 0, lastStep: 0, stormSteps: 0, stepped: false,
      armorValue: 0, weaponValue: 0, faintAt: -1000, oddsOther: 0, oddsFriendly: 0, mealSteps: 0, mealRisk: 0, meeting: null,
    },
    museum: { x: 3, y: 1, facing: 3, here: 0, changed: {}, display: 0, close: false, call: -10, dim: false, stale: false },
    town: null, castle: null, dungeon: null, table: null,
  };
}
