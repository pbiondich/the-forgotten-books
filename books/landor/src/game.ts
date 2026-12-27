// The running game: one plain, saveable state object and the actions that change it.
// No drawing here, so the whole game can be driven from a test.
import type { Wonder } from './wonders.ts';
import type { Who } from './cast.ts';
import { DATA } from './data.ts';
import * as R from './rules.ts';
import { CASTLE, CRAMFORD, ENTRANCES, ISLE, LANDS, RUINS, SEACREST, TOWNS, entranceAt, inside, isleTerrain, setLand, tileAt, type Room, type Shop, type Town } from './world.ts';
import * as Q from './story.ts';
import { after as delveTurn, cast as delveCast, danger, enterDungeon, inSight, mobsHere, type Deed, type Delve } from './dungeon.ts';
import { terms, type Ease } from './ease.ts';
import type { Mark } from './tale.ts';
import { unheard } from './folk.ts'; import { dreadKnown, journal, pointer, tell, type Guide, type Heard } from './rumours.ts';
import { chestAsk } from './warn.ts';
import { RULES, beastName, type Ahead, type Here, type PlaceRules } from './places.ts';

export type Tone = 'plain' | 'good' | 'bad' | 'gold' | 'dim';
export interface Person { id: number; kind: 'guard' | 'keeper' | 'folk' | 'beast'; tile: number; x: number; y: number; hp: number; max: number; under: number; cast?: Who;
  safe?: boolean /* cannot be struck */; still?: boolean /* does not wander or hunt */; beast?: number /* which tomb creature */ }
export interface Fight { monster: number; stranger: boolean; foes: { hp: number; max: number }[]; frozen: number; offer: R.Offer | null; terrain: number; boss?: Boss; set?: 'tomb' | 'throne' | 'dungeon';
  known?: boolean; // the hero has met this kind of creature before, so the fight may be settled on the map (src/brush.ts)
  tale?: { rounds: number; dealt: number; taken: number }; // several rounds told as one
  cast?: string; alias?: string } // a figure from src/cast.ts and a name, for foes that are not one of the 32
/** A fight with ceremony: a name card, a set of its own, a bigger figure and a longer fall. How it is shown is in src/spectacle.ts. */
export interface Boss {
  key: string; // handed to `bossFell` when it dies
  might?: number; // strikes by the rule of the tombs, with this strength, and not as its creature would in the open
  name: string; title?: string; // "Mantor", "Sorcerer of Evil"
  says?: string; // one line, under the name card
  size?: number; // times the usual size of the figure; 1.7 if left out
  glow?: 'ember' | 'shadow' | 'frost' | 'venom' | 'gold'; // the light it gives off
  set?: 'land' | 'tomb' | 'throne' | 'dungeon'; // where it is fought; the open land if left out
  figure?: string | ['isle' | 'town' | 'castle', number, number]; // someone from src/cast.ts, or a picture sheet and its two poses, if it should not look like its creature
}
export interface TownVisit { id: number; people: Person[]; bodies: { x: number; y: number }[]; hostile: boolean; frozen: number; tries: number[]; served: boolean[]; open?: number[]; taught?: boolean;
  taken?: number[]; flags?: Record<string, number>; above?: { id: number; x: number; y: number } } // things emptied, what else has happened on this visit, and where the stairs lead back to
export interface State {
  v: 1; hero: R.Hero; x: number; y: number; dir: number; riding: number;
  land: number; // 0 Landor, 1 the Realm of Sorcerers
  parked: ({ x: number; y: number; land?: number } | null)[]; // by transport slot
  back: { x: number; y: number }; town: TownVisit | null; fight: Fight | null;
  wanted: { town: number; until: number } | null;
  log: { t: string; tone: Tone; n: number }[]; seen: string; far: string; // the parts of each land you have seen
  charts: Record<string, string>; // and of each tomb
  met?: number[]; // kinds of creature met on the road
  wares?: Record<number, number[]>; // the prices last seen at each town's magic shop, by spell; 0 for one it never sells
  heard?: Heard[]; idle?: number; guide?: Guide; // rumours heard (src/rumours.ts), whether the last one was no help, and how much the journal says
  folk?: number[]; // which of Folman’s townsfolk have had their say (src/folk.ts)
  deck: number[]; over: 'dead' | null; quest: Q.Quest;
  falls?: number; // times you have gone back to the Conclave's edge, on the Casual setting
  sea?: number; // squares of the open sea between the lands already behind you, if something has stopped you there
  brink?: string; // the hero and the quest as they were on coming into the Conclave, to go back to
  ease?: Ease; // how hard the game is (src/ease.ts); the gentler 'story' if not said
  tale?: Mark[]; // the hero's own story, for the journal (src/tale.ts)
  hour?: number; // the time of day (light.ts counts it), so that a loaded game goes on at its own
  tour?: boolean; // a visit (src/visits.ts), which is never saved
  delve?: Delve | null; // inside one of the two dungeons (src/dungeon.ts)
}
/** Things that just happened, for the screen to animate. */
export type Event =
  | { e: 'hurt'; amount: number; by?: number; blows?: number } | { e: 'hitFoe'; i: number; amount: number; blows?: number } | { e: 'missFoe'; i: number } | { e: 'foeMiss'; by?: number }
  | { e: 'hitPerson'; id: number; amount: number; x: number; y: number } | { e: 'bolt'; tx: number; ty: number; spell: number } | { e: 'spellFoe'; i: number; spell: number }
  | { e: 'aura'; spell: number } | { e: 'cross'; land: number } | { e: 'enter' } | { e: 'leave' } | { e: 'meet' } | { e: 'rank'; /** the rank just won, if one was */ to?: number; gains?: string }
  | { e: 'win'; gold: number } | { e: 'mend'; amount: number } | { e: 'fizzle' } | { e: 'backfire' }
  | { e: 'finale' } | { e: 'dare'; text: string } | { e: 'zap' } | { e: 'delve'; what: Deed; id?: number; amount?: number; x?: number; y?: number; kind?: number }
  | { e: 'door' } | { e: 'chest' } | { e: 'prize' } | { e: 'banish'; x: number; y: number } | { e: 'wonder'; what: Wonder; x: number; y: number } | { e: 'scene'; who: Who | 'moral' | null; title: string; text: string }; // who is null when a place speaks for itself

export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const; // north east south west
const GUARD = 80, KEEPER = 81, MYSTIC = 82, FOLK = 83;
/** Whether one stands next to the other, at the corners too if `all`. */
export const reach = (a: { x: number; y: number }, b: { x: number; y: number }, all: boolean) => { const x = Math.abs(a.x - b.x), y = Math.abs(a.y - b.y); return all ? Math.max(x, y) === 1 : x + y === 1; };

/** Where the original may wake you, all in Landor. */
const WAKE = [[24, 7], [29, 23], [45, 17], [55, 47], [34, 59], [11, 49], [19, 43], [39, 38]];
/** Sums of a thousand or more are written with a comma, wherever they stand. */
const commas = (t: string) => t.replace(/\b\d{4,}\b/g, (n) => (+n).toLocaleString('en'));
export class Game {
  s: State; r: R.Rand; events: Event[] = [];
  constructor(r: R.Rand = R.systemRand, saved?: State) { this.r = r; const s = (this.s = saved ?? Game.fresh('Hero')); // an older save lacks whatever was added since
    s.quest = { ...Q.newQuest(), ...s.quest }; s.land ??= 0; s.far ??= '0'.repeat(LANDS[1].grid.w * LANDS[1].grid.h); s.charts ??= {}; setLand(s.land); if (!s.quest.won) Q.gives(s.quest, Q.BOOK); if (s.town && RULES[s.town.id]?.wake) RULES[s.town.id].wake!(this); }

  static fresh(name: string): State {
    const s: State = {
      v: 1, hero: R.newHero(name), land: 0, x: LANDS[0].grid.x, y: LANDS[0].grid.y, dir: 2, riding: 0, parked: [null, null, null, null, null, null],
      back: { x: LANDS[0].grid.x, y: LANDS[0].grid.y }, town: null, fight: null, wanted: null, log: [], seen: '', far: '', charts: {}, deck: [], over: null, quest: Q.newQuest(),
    };
    s.seen = '0'.repeat(LANDS[0].grid.w * LANDS[0].grid.h); s.far = '0'.repeat(LANDS[1].grid.w * LANDS[1].grid.h);
    return s;
  }
  /** A new game is played on the original's numbers unless `ease` says otherwise; one saved before there was a choice stays on the gentler ones. */
  begin() { this.s.ease ??= '1988'; this.s.guide ??= 'journal'; this.look(); this.say('You stand on the shore road of Landor. The town of Folman lies just to the north.', 'dim'); this.say('On Landor, Mesron can reach you only in the Hall of Visions at Redstone Castle, far to the southwest.', 'gold'); }

  say(t: string, tone: Tone = 'plain') {
    t = commas(t);
    const log = this.s.log, last = log[log.length - 1];
    if (last && last.t === t) last.n++; else log.push({ t, tone, n: 1 });
    if (log.length > 60) log.splice(0, log.length - 60);
  }
  hurt(amount: number, by?: number) { this.s.hero.hp = Math.max(0, this.s.hero.hp - amount); this.events.push({ e: 'hurt', amount, by }); }
  heal(amount: number) { const h = this.s.hero, was = h.hp; h.hp = Math.min(Math.max(R.hpCap(h.rank), h.hp), h.hp + amount); return h.hp - was; }
  earn(g: number) { this.s.hero.gold = Math.min(65535, this.s.hero.gold + g); }

  get townDef(): Town | null { return this.s.town ? TOWNS[this.s.town.id] : null; }
  get rules(): PlaceRules | null { return this.s.town ? RULES[this.s.town.id] ?? null : null; }
  get goal(): Q.Goal { if (this.s.town?.id === 31) return { title: 'Reach the sorcerers’ circle', text: 'The circle waits at the far northeast end of the road. No weapon can touch Mantor. Step inside the circle and read Destruct from your Book of Magic. Keep 120 hit points ready to cast it.', at: null, land: this.s.land }; if (this.s.delve?.id === 27 && this.s.quest.stage >= 7) return { title: 'Go down to the sorcerers', text: `A pit on the eighth and lowest level drops straight into their Conclave. ${this.s.hero.hp < terms(this.s).toll ? `Mantor will scorch you along the road ahead, so jump with at least ${terms(this.s).toll.toLocaleString('en')} hit points.` : 'There’s no way to them but down.'}`, at: null, land: this.s.land }; return journal(this.s, terms(this.s).toll); }
  get busy() { return !!this.s.fight || !!this.s.over; }

  // ---- time ---------------------------------------------------------------
  tire(points: number) {
    const t = R.tire(this.s.hero, points);
    if (t.starved) { this.say(`Starving! HP -${t.starved}`, 'bad'); this.events.push({ e: 'hurt', amount: t.starved }); }
    if (t.ate && this.s.hero.food === 20) this.say('Down to 20 food. Time to stock up in town.', 'bad');
    if (t.interest) this.say(`The bank adds ${t.interest} gold in interest.`, 'gold');
    if (t.ate + t.starved && !this.s.town && !this.s.delve) this.seacrest(t.ate + t.starved / 10);
    const w = this.s.wanted; if (w && this.s.hero.day >= w.until && !this.s.town) this.s.wanted = null;
    this.checkDeath();
  }
  checkDeath() {
    if (this.s.hero.hp > 0 || this.s.over) return false;
    this.s.over = 'dead'; this.s.fight = null; this.say('You have died…', 'bad'); return true;
  }
  /** Seacrest holds out for 39 meals eaten on the road. */
  private seacrest(meals: number) {
    const q = this.s.quest; if (q.clock < 1 || q.clock >= Q.LOST) return; if (this.s.hero.day % 3 < 3 - 3 / terms(this.s).meals - 0.01) return; const was = q.clock; q.clock = Math.min(Q.LOST, q.clock + meals);
    if (q.clock === Q.LOST) this.say('A red glow stands over the west of Landor all night. Seacrest is gone.', 'bad'); else for (const n of [20, 30, 35]) if (was < n && q.clock >= n) this.say(`Seacrest cannot hold out much longer. ${R.count(Q.LOST - q.clock, 'more meal')} on the road, and it falls.`, 'bad');
  }
  /** INVENTED, on the Casual setting: you may also wake where you last stood outside a gate, in either land. */
  get nearby() { return this.s.over === 'dead' && terms(this.s).soft; }
  resurrect(near = false) {
    const s = this.s, h = s.hero; if (s.over !== 'dead') return; if (!terms(s).soft) { this.reborn(); return; }
    // INVENTED: the Casual death leaves you what you carry, and half your gold where that is more than the original's 200
    const had = h.gold; h.gold = Math.max(200, had >> 1); const lost = had - h.gold; h.hp = 200; h.food = Math.max(200, h.food);
    if (s.riding) s.parked[s.riding] = { x: s.x, y: s.y, land: s.land }; // it waits where you fell
    const at = near && this.nearby ? { x: s.back.x, y: s.back.y, land: s.land } : { x: LANDS[0].grid.x, y: LANDS[0].grid.y, land: 0 }; delete s.brink; delete s.sea;
    Object.assign(s, { over: null, town: null, fight: null, delve: null, riding: 0, wanted: null, ...at, dir: 2 }); setLand(s.land);
    this.say('Mesron pulls you back from the winds of time.', 'good');
    if (lost > 0) this.say(`${lost} gold didn’t survive the trip back.`, 'bad');
    this.look();
  }

  /** Death as the original has it (disassembly at e4c and d54). Hit points, food and gold become 200 each, up or down. Magic, weapons,
   *  bread, rope and whatever you rode are gone, and armour mostly. You keep the bank, your rank, scores, keys and the story. */
  private reborn() {
    const s = this.s, h = s.hero, q = s.quest, even = () => !!(this.r() & 1), [x, y] = WAKE[this.r() % WAKE.length];
    Object.assign(h, { hp: 200, food: 200, gold: 200, rope: false, weapon: 0, armor: -1, spells: h.spells.map(() => 0), weapons: h.weapons.map((_, i) => (i ? 0 : 1)), armors: h.armors.map((n, i) => (!i ? 1 : n && even() ? 1 : 0)) });
    q.bread = 0; q.has = q.has.filter((i) => i !== Q.BREAD); q.chests = q.chests.filter(even); if (q.fort) q.fort = q.fort.filter(even); // about half the opened chests are full again
    delete s.brink; delete s.sea; Object.assign(s, { over: null, town: null, fight: null, delve: null, riding: 0, wanted: null, land: 0, x, y, dir: 2 }); setLand(0);
    this.say('Mesron pulls you back from the winds of time.', 'good'); this.say(`You wake with 200 gold, a dagger and ${this.spare > 0 ? 'your' : 'some'} ${R.ARMORS[this.spare]} to put on.`, 'dim'); this.look();
  }

  /** INVENTED, on the Casual setting: whoever falls in the Conclave may choose to stand at its edge again, just as they were. */
  get second() { return this.s.over === 'dead' && !!this.s.brink && terms(this.s).soft; }
  retry() {
    const s = this.s; if (!this.second) return; const was = JSON.parse(s.brink!) as { hero: R.Hero; quest: Q.Quest; back: { x: number; y: number } };
    Object.assign(s, { over: null, town: null, fight: null, delve: null, hero: was.hero, quest: was.quest, x: was.back.x, y: was.back.y });
    s.falls = (s.falls ?? 0) + 1; this.enterPlace(31);
  }

  // ---- walking ------------------------------------------------------------
  look() { // chart the land around you
    const { x, y } = this.s, seen = this.charted.split('');
    for (let j = -6; j <= 6; j++) for (let i = -8; i <= 8; i++) if (i * i / 1.7 + j * j < 42 && inside(ISLE, x + i, y + j)) seen[(y + j) * ISLE.w + x + i] = '1';
    this.s[this.s.land ? 'far' : 'seen'] = seen.join('');
  }
  /** The parts of this land you have seen, a character to a square. */
  get charted() { return this.s.land ? this.s.far : this.s.seen; }
  parkedAt(x: number, y: number) { return this.s.parked.findIndex((p) => !!p && p.x === x && p.y === y && (p.land ?? 0) === this.s.land); }

  /** Can a planned walk go through here? */
  open(x: number, y: number): boolean {
    if (this.s.town) return this.townOpen(x, y) && (this.rules?.known?.(this, x, y) ?? true) && !this.rules?.out?.(this, x, y);
    const t = isleTerrain(x, y);
    if (t === R.TOWN || this.parkedAt(x, y) > 0) return false;
    return R.stepRule(this.s.riding, t, this.s.hero.rope) === 'ok';
  }
  townOpen(x: number, y: number): boolean {
    const m = this.townDef!.map;
    if (!inside(m, x, y) || this.personAt(x, y)) return false;
    const d = this.lockAt(x, y); return d >= 0 ? Q.fits(this.s.quest, this.townDef!.doors![d].key) : this.cell(x, y) >= m.walk;
  }
  /** The town tile at a spot, with people lifted off the floor they stand on. */
  cell(x: number, y: number): number {
    const def = this.townDef!, rule = this.rules; let t = tileAt(def.map, x, y); if (rule?.cell) t = rule.cell(this, x, y, t);
    if (def.doors && t < def.map.walk && t !== GUARD) {
      if (t === 89 && Q.holds(this.s.quest, Q.ORB)) return 88;
      if (t >= 74 && t <= 77 && !rule && this.s.quest.chests.includes(y * 100 + x - (t & 1))) return 78 + (t & 1);
      if (t >= 51 && t <= 55 && this.lockAt(x, y) < 0) return def.floor;
    }
    return t >= GUARD && t <= FOLK || t === 91 ? this.floorUnder(def, x, y) : t;
  }
  /** The locked door at a spot, if it is still shut. */
  lockAt(x: number, y: number): number {
    const def = this.townDef, t = def?.doors ? tileAt(def.map, x, y) : 0; if (t < 51 || t > 55) return -1;
    const i = def!.doors!.findIndex((d) => x >= d.x1 && x <= d.x2 && y >= d.y1 && y <= d.y2); return this.s.town!.open?.includes(i) ? -1 : i;
  }
  /** What stands right in front of you that you could open or take. */
  get ahead(): Ahead | null {
    const s = this.s; if (!s.town || !(this.townDef?.doors || this.rules?.ahead)) return null; const x = s.x + DIRS[s.dir][0], y = s.y + DIRS[s.dir][1], t = this.cell(x, y);
    if (this.rules?.ahead) return this.rules.ahead(this, x, y, t);
    return t >= 74 && t <= 77 ? { kind: 'chest', x: x - (t & 1), y, label: 'Open the chest', ask: chestAsk(s, 'castle') } : t === 89 ? { kind: 'orb', x, y, label: 'Take the Orb' } : null;
  }
  /** Open or take what stands in front of you. */
  take() { const a = this.ahead; if (!a || this.busy) return; if (this.rules?.open) this.rules.open(this, a); else if (a.kind === 'orb') this.takeOrb(); else this.openChest(); }
  /** What the side panel should say here, in a place that is not a town. */
  get here(): Here | null { return this.rules?.here?.(this) ?? null; }
  private floorUnder(def: Town, x: number, y: number): number {
    if (def.floor >= 120 && DIRS.some(([dx, dy]) => { const t = tileAt(def.map, x + dx, y + dy); return t >= 120 && t <= 125; })) return def.floor;
    for (const [dx, dy] of DIRS) { const t = tileAt(def.map, x + dx, y + dy); if (t >= def.map.walk && t !== 91) return t; }
    return def.floor;
  }

  /** One step. Returns true if the hero moved or something interrupted the walk was triggered. */
  step(dir: number): 'moved' | 'turned' | 'stopped' {
    const s = this.s; if (this.busy) return 'stopped';
    if (s.sea && dir !== s.dir) return this.turnBack();
    s.dir = dir; const x = s.x + DIRS[dir][0], y = s.y + DIRS[dir][1];
    return s.town ? this.townStep(x, y) : this.isleStep(x, y);
  }
  private isleStep(x: number, y: number): 'moved' | 'turned' | 'stopped' {
    const s = this.s, h = s.hero;
    if (!inside(ISLE, x, y)) { this.say(this.horizon ? `Open sea as far as the eye can see. ${LANDS[1 - s.land].name} lies somewhere beyond it.` : 'Only open sea lies beyond.', 'dim'); return 'stopped'; }
    const ride = this.parkedAt(x, y);
    if (ride > 0) {
      if (s.riding) this.dismount(true);
      if (s.riding) return 'stopped';
      s.riding = ride; s.parked[ride] = null; s.x = x; s.y = y; this.look();
      this.say(`You ${ride === 2 ? 'board the' : 'mount your'} ${R.TRANSPORTS[ride].toLowerCase()}.`); return 'moved';
    }
    const t = isleTerrain(x, y), rule = R.stepRule(s.riding, t, h.rope);
    if (rule === 'boat') { this.say('You’ll need a boat for that!', 'dim'); return 'stopped'; }
    if (rule === 'rope') { this.say('You need Rope & Hooks to climb mountains.', 'dim'); return 'stopped'; }
    if (rule === 'no') return 'stopped';
    if (t === R.TOWN && s.riding !== 1) { // ride up, tie up, walk in
      if (s.riding && !this.dismount(true)) return 'stopped';
      return this.enter(x, y);
    }
    if (rule === 'dismount' && !this.dismount(true)) return 'stopped';
    s.x = x; s.y = y; this.dared = 0; this.look();
    this.tire(R.stepFatigue(s.riding, t)); if (s.over) return 'stopped';
    return s.riding !== 1 && t <= R.MOUNTAIN && this.meets(t, s.land) ? 'stopped' : 'moved';
  }
  /** Whether something finds you on ground of this kind. If it does, it stands before you. */
  private meets(t: number, land: number, where = ''): boolean {
    const s = this.s, m = R.rollEncounter(this.r, s.hero, t, land); if (!m) return false;
    const known = !!s.met?.includes(m.monster); if (!known) (s.met ??= []).push(m.monster);
    s.fight = {
      known: known && !where /* out at sea there is no map to fight on */, monster: m.monster, stranger: m.stranger, terrain: t, frozen: 0, offer: null,
      foes: Array.from({ length: m.count }, () => { const hp = R.rollMonsterHp(this.r, m.monster); return { hp, max: hp }; }),
    };
    this.events.push({ e: 'meet' });
    const n = R.monsterName(m.monster), said = m.stranger ? `A stranger approaches: ${n}.` : m.count > 1 ? `${m.count} ${plural(n)} block your way!` : `${an(n)} blocks your way!`;
    this.say(where ? `${where}, ${said[0].toLowerCase()}${said.slice(1)}` : said, m.stranger ? 'plain' : 'bad'); return true;
  }
  /** Leave the mount or boat where it stands. */
  dismount(quiet = false): boolean {
    const s = this.s; if (!s.riding || s.town) return false;
    const t = isleTerrain(s.x, s.y), ashore = DIRS.some(([a, b]) => inside(ISLE, s.x + a, s.y + b) && ['ok', 'enter'].includes(R.stepRule(0, isleTerrain(s.x + a, s.y + b), s.hero.rope)));
    if (s.sea || (s.riding === 2 && !ashore) /* or you would be left standing in the water */ || s.riding === 1 && (t === R.WATER || t === R.TOWN || (t === R.MOUNTAIN && !s.hero.rope)) || this.parkedAt(s.x, s.y) > 0) { this.say("Can’t dismount here.", 'dim'); return false; }
    s.parked[s.riding] = { x: s.x, y: s.y, land: s.land };
    if (!quiet) this.say(`You leave the ${R.TRANSPORTS[s.riding].toLowerCase()} here.`);
    s.riding = 0; return true;
  }

  /** The way from the boat on to land you can walk on, straight ahead if it can be; -1 where there is none. The boat waits at the water's edge. */
  get shore(): number {
    const s = this.s; if (s.riding !== 2 || s.sea || s.town) return -1;
    return [0, 1, 3, 2].map((k) => (s.dir + k) & 3).find((d) => { const x = s.x + DIRS[d][0], y = s.y + DIRS[d][1]; return inside(ISLE, x, y) && this.parkedAt(x, y) < 1 && R.stepRule(0, isleTerrain(x, y), s.hero.rope) === 'ok'; }) ?? -1;
  }
  /** Get off what you ride, on to the land if it is a boat, or back on to what you left where you stand. */
  alight() { const d = this.shore; if (this.mount) this.board(); else if (d >= 0) this.step(d); else this.dismount(); }
  /** What you left on the square you stand on, and could get back on, or 0. */
  get mount(): number { const s = this.s; return s.riding || s.town || s.delve || s.fight ? 0 : Math.max(0, this.parkedAt(s.x, s.y)); }
  board() { const s = this.s, r = this.mount; if (!r) return; s.riding = r; s.parked[r] = null; this.say(`You ${r === 2 ? 'board the' : 'mount your'} ${R.TRANSPORTS[r].toLowerCase()}.`); }

  /** You are at the edge of the map, looking out to sea, aboard something that could cross it. */
  get horizon(): boolean { const s = this.s; return !s.town && !s.delve && !s.fight && (s.riding === 1 || s.riding === 2) && !inside(ISLE, s.x + DIRS[s.dir][0], s.y + DIRS[s.dir][1]); }
  /** Sail or fly to the other land. Sixty squares of open sea lie between the two maps, half of them off either coast. In the original you steer
   *  every one, and whatever lives in the water finds a boat there as it does inshore. Here the squares go by unasked, and only what you
   *  meet stops you. INVENTED: on the Casual setting nothing does. */
  crossSea() {
    const s = this.s; if (!this.horizon) return; const [dx, dy] = DIRS[s.dir], to = 1 - s.land, g = LANDS[to].grid;
    if (this.afloat(s.sea ?? 0, 60, (n) => (n < 30 ? s.land : to))) return; delete s.sea;
    this.arrive(to, dx ? (dx > 0 ? 0 : g.w - 1) : Math.min(g.w - 1, s.x), dy ? (dy > 0 ? 0 : g.h - 1) : Math.min(g.h - 1, s.y)); this.say(`Days of empty water, and then a coast. ${s.land ? 'You have reached the Realm of Sorcerers.' : 'You are home, in Landor.'}`, 'gold');
  }
  /** Squares of open sea, one after another, until they are done or something stops you. */
  private afloat(from: number, to: number, land: (n: number) => number): boolean {
    const s = this.s; for (let n = from; n < to; n++) {
      this.tire(R.stepFatigue(s.riding, R.WATER)); if (s.over) return true;
      if (s.riding !== 1 && !terms(s).soft && this.meets(R.WATER, land(n), 'Out of sight of land')) { s.sea = n + 1; return true; }
    }
    return false;
  }
  /** Give the crossing up: the squares behind you have to be sailed again. */
  private turnBack(): 'stopped' {
    const s = this.s, land = s.land, gone = s.sea!; if (this.afloat(60 - gone, 60, (n) => (n < 30 ? 1 - land : land))) { if (s.sea) { s.sea = 60 - s.sea; if (!s.sea) delete s.sea; } return 'stopped'; }
    delete s.sea; s.dir = (s.dir + 2) & 3; this.say(`You turn back. The coast of ${LANDS[land].name.replace('The', 'the')} rises ahead once more.`, 'dim'); return 'stopped';
  }
  /** Morle the Magician sends you, on foot, with the power of the Orb. */
  transport() {
    const s = this.s; if (!Q.holds(s.quest, Q.ORB)) return; s.town = null; s.riding = 0; this.arrive(1, 50, 50); s.dir = 2; this.events.push({ e: 'wonder', what: 'passage', x: s.x, y: s.y });
    this.say('Light pours out of the Orb. When it fades, you are standing under a different sky.', 'gold'); this.say('This is the Realm of Sorcerers.', 'gold');
  }
  arrive(land: number, x: number, y: number) { const s = this.s; s.land = land; setLand(land); s.x = x; s.y = y; s.back = { x, y }; s.wanted = null; this.events.push({ e: 'cross', land }); this.look(); }

  // ---- towns --------------------------------------------------------------
  private enter(x: number, y: number): 'moved' | 'stopped' {
    const e = entranceAt(x, y); if (!e || this.warned(e.id)) return 'stopped'; this.dared = 0; return this.enterPlace(e.id);
  }
  private dared = 0;
  /** Whether something is said at the way down before you take it. It is said once: the next step goes in. */
  warned(id: number) { const risk = danger(this, id); if (!risk || this.dared === id) return false; this.dared = id; this.events.push({ e: 'dare', text: risk }); return true; }
  /** What a place's number means today: Mantor leaves ruins where he has been. */
  private placeNow(id: number) { const q = this.s.quest; return (id === CRAMFORD && q.stage >= 4) || (id === SEACREST && q.clock === Q.LOST) ? id + RUINS : id; }
  /** Walk into a place by its original number. `at` puts you somewhere other than its gate, as when you climb back up from a tomb. */
  enterPlace(which: number, at?: { x: number; y: number }, above?: TownVisit['above']): 'moved' | 'stopped' {
    if (which === 26 || which === 27) return enterDungeon(this, which);
    const s = this.s, id = this.placeNow(which), def = TOWNS[id], rule = RULES[id]; if (!def) { this.say('That place is not built yet.', 'dim'); return 'stopped'; }
    const no = rule?.gate?.(this); if (no) { this.say(no, 'dim'); return 'stopped'; }
    if (!s.town) s.back = { x: s.x, y: s.y }; const m = def.map, people: Person[] = [], q = s.quest, siege = id === SEACREST && q.clock > 0 && q.clock < Q.LOST;
    const hostile = siege || (!!s.wanted && s.wanted.town === id && s.hero.day < s.wanted.until); if (!q.been.includes(id)) q.been.push(id);
    s.town = { id, people, bodies: [], hostile, frozen: 0, tries: def.shops.map(() => R.LOOT_TRIES), served: def.shops.map(() => false), open: [], taken: [], flags: {}, ...(above && { above }) };
    for (let i = 0; i < m.cells.length; i++) {
      const t = m.cells[i], px = i % m.w, py = (i / m.w) | 0; if (t < GUARD || t > FOLK) continue;
      if (def.ruined) s.town.bodies.push({ x: px, y: py }); else people.push(this.person(t, px, py));
    }
    for (const sh of def.shops) if (!people.some((p) => p.x === sh.kx && p.y === sh.ky)) people.push(this.person(KEEPER, sh.kx, sh.ky)); // Santor's stable has no keeper on the original map
    if (siege) people.push({ ...this.person(MYSTIC, 6, 15), cast: 'mantor', still: true });
    s.x = at?.x ?? m.x; s.y = at?.y ?? m.y; s.dir = at ? 2 : m.facing & 3; rule?.enter?.(this); if (!at) this.tire(R.stepFatigue(0, R.TOWN));
    this.events.push({ e: 'enter' });
    this.say(def.ruined ? `Nothing moves in ${called(def.name)}.` : `You enter ${called(def.name)}.`, def.ruined ? 'bad' : 'plain');
    if (!at && (def.kind === 'castle' || def.kind === 'fortress' || def.kind === 'tomb')) this.remind();
    if (siege) { this.say('The bells are ringing. Mantor is here, and the guards do his bidding!', 'bad'); this.events.push({ e: 'scene', who: 'mantor', title: 'Mantor', text: 'The streets of Seacrest are wrong. Every guard turns to look at you at once.\nBeyond them stands a tall man in black, smiling, with one hand raised over the town.' }); }
    else if (hostile) this.say('The guards remember you, and not fondly!', 'bad');
    return 'moved';
  }
  /** A word at the door of a place where dying is likely and costs dear. Paul's choice, in place of a save the game makes by itself. */
  remind() { if (!this.s.tour) this.say('Now might be a good time to save your game.', 'gold'); }
  /** Remember what the magic shop asks, so that the map can say it later. */
  private browse() { const q = this.shop, mod = this.townDef!.mod; if (q?.type === 1 && this.open4business) (this.s.wares ??= {})[this.s.town!.id] = q.stock!.map((rank, i) => (rank > 4 ? 0 : R.spellPrice(i, mod))); }
  /** Down a stair into the place beneath, and back up to where you stood. */
  goBelow(id: number, x: number, y: number) { const s = this.s, up = { id: s.town!.id, x, y }; if (s.town!.hostile) s.wanted = { town: up.id, until: s.hero.day + 40 }; this.enterPlace(id, undefined, up); }
  private person(tile: number, x: number, y: number): Person {
    const hp = tile === GUARD ? (this.s.town?.id === CASTLE ? R.castleGuardHp(this.r) : (this.rules?.guards?.hp ?? R.guardHp)(this.r)) : R.townsfolkHp(this.r);
    return { id: y * 100 + x, kind: tile === GUARD ? 'guard' : tile === FOLK ? 'folk' : 'keeper', tile, x, y, hp, max: hp, under: 0 };
  }
  personAt(x: number, y: number) { return this.s.town?.people.find((p) => p.x === x && p.y === y); }
  leave() {
    const s = this.s; if (!s.town) return; const up = s.town.above;
    if (up) { this.say(`You climb back up to ${TOWNS[up.id].name}.`); this.enterPlace(up.id, up); return; }
    if (s.town.hostile && s.town.id !== CASTLE) s.wanted = { town: s.town.id, until: s.hero.day + 40 };
    this.say(`You leave ${called(this.townDef!.name)}.`); s.town = null; s.x = s.back.x; s.y = s.back.y; const door = DIRS.findIndex(([x, y]) => entranceAt(s.x + x, s.y + y)); s.dir = door < 0 ? 2 : (door + 2) % 4; /* with your back to the door */ this.events.push({ e: 'leave' }); this.look();
  }
  private townStep(x: number, y: number): 'moved' | 'turned' | 'stopped' {
    const s = this.s, m = this.townDef!.map;
    const rule = this.rules; if (!inside(m, x, y) || rule?.out?.(this, x, y)) { this.leave(); return 'moved'; }
    const p = this.personAt(x, y);
    if (p) { if ((s.town!.hostile && p.kind === 'guard') || p.kind === 'beast' || p.cast === 'mantor') this.townStrike(p); else this.greet(p); return 'stopped'; }
    if (rule?.bar?.(this, x, y)) return 'stopped';
    const lock = this.lockAt(x, y);
    if (lock >= 0) {
      const k = this.townDef!.doors![lock].key; if (!Q.fits(s.quest, k)) { this.say(`This door is locked. The lock is ${METAL[k]}.`, 'dim'); return 'turned'; }
      s.town!.open = [...(s.town!.open ?? []), lock]; this.say(`Your ${Q.ITEMS[Q.holds(s.quest, k) ? k : [Q.RUBY, Q.AGATE, Q.SAPPHIRE].includes(k) ? Q.OPAL : Q.SILVER].name} unlocks the door.`, 'good'); this.events.push({ e: 'door' });
    } else if (this.cell(x, y) < m.walk) return 'turned';
    const was = this.room; s.x = x; s.y = y; this.dared = 0; this.browse(); this.tire(rule?.pace?.(this) ?? 1); if (!s.over) this.townTurn();
    if (!s.over && s.town && rule?.step?.(this)) return 'stopped';
    if (!s.over && this.room === 'visions' && was !== 'visions') { this.vision(); return 'stopped'; }
    return 'moved';
  }

  // ---- Redstone Castle and the quest ----------------------------------------
  /** The castle room whose occupant you can speak with from here. */
  get room(): Room | null {
    const s = this.s, rooms = this.townDef?.rooms; if (!rooms) return null;
    for (const [k, [x1, y1, x2, y2]] of Object.entries(rooms)) if (s.x >= x1 && s.x <= x2 && s.y >= y1 && s.y <= y2) return k as Room; return null;
  }
  /** Elfron or the keeper of the maps, if they are alive and well disposed. */
  get host(): Person | null {
    const at = this.room === 'elfron' ? [2, 33] : this.room === 'maps' ? [5, 18] : null; return at && !this.s.town!.hostile ? this.personAt(at[0], at[1]) ?? null : null;
  }
  vision() {
    const s = this.s, was = s.quest.stage, v = Q.vision(s.hero, s.quest);
    this.events.push({ e: 'scene', who: 'mesron', title: 'The Hall of Visions', text: v.text });
    if (!v.rose) { this.say('Mesron flickers and vanishes. “Keep faith and press on.”', 'dim'); return; }
    const n = R.RANKS[v.rank ?? 0]; if (v.rank !== null) this.say(`Mesron names you ${n}!${v.kept ? ' You already held that rank, so your stats stay as they are.' : ` ${v.gains}.`}`, 'good'); else if (v.gains) this.say(`${v.gains}.`, 'good');
    if (was === 2) this.say('Mesron gives you the Silver Key.', 'gold'); if (was === 3) this.say('Cramford has fallen to Mantor. Nothing can be done for it now.', 'bad'); if (was === 4) this.say(`Mantor is attacking Seacrest! The town can hold out for ${Q.LOST - 1} meals on the road.`, 'bad'); if (v.rank !== null || v.gains) this.events.push(v.rank !== null && !v.kept ? { e: 'rank', to: v.rank, gains: v.gains } : { e: 'rank' });
  }
  /** Take the lid off the chest in front of you. Any chest brings the guards. */
  openChest() {
    const s = this.s, a = this.ahead; if (this.busy || a?.kind !== 'chest') return; const q = s.quest, rich = tileAt(this.townDef!.map, a.x, a.y) === 74;
    q.chests.push(a.y * 100 + a.x); this.events.push({ e: 'chest' });
    if (rich) {
      const c = Q.CACHE.find((k) => !Q.holds(q, k.item) && !(k.item <= Q.COPPER && Q.holds(q, Q.SILVER)));
      if (c) { q.has.push(c.item); this.say(`You find the ${Q.ITEMS[c.item].name}!`, 'gold'); this.events.push({ e: 'prize' }); if (c.strength) { Q.gain(s.hero, { strength: c.strength }); this.say(`Strength +${c.strength}!`, 'good'); } } else this.say('Empty!', 'dim');
    } else { const g = R.chestGold(this.r); this.earn(g); this.say(`You find ${g} gold.`, 'gold'); }
    this.alarm(); this.townTurn();
  }
  takeOrb() {
    const s = this.s; if (this.busy || this.ahead?.kind !== 'orb') return;
    if (s.hero.rank < 2) { this.say('Come back when you’re better.', 'dim'); return; }
    s.quest.has.push(Q.ORB); this.say('You take the Orb.', 'gold'); this.events.push({ e: 'prize' }); this.townTurn();
  }
  /** Elfron's next lesson, or null when he has nothing more to teach, or not on this visit. */
  get lesson() { return this.s.town?.taught ? null : Q.LESSONS[this.s.quest.lessons] ?? null; }
  learnCharm() {
    const l = this.lesson; if (this.room !== 'elfron' || !this.host || !l || !this.pay(l.cost)) return;
    this.s.quest.lessons++; this.s.town!.taught = true; Q.gain(this.s.hero, { charisma: l.charisma }); this.say(`Elfron works his magic on your manners. Charisma +${l.charisma}.`, 'good'); this.events.push({ e: 'prize' });
  }
  buyMaps() { if (this.room !== 'maps' || !this.host || this.s.quest.maps || !this.pay(1000)) return; this.s.quest.maps = true; this.say('The maps are yours to view whenever you like.', 'good'); this.events.push({ e: 'prize' }); }
  /** The Wand mends you, three times in all. */
  waveWand() {
    const s = this.s, q = s.quest; if (s.over || !Q.holds(q, Q.WAND) || q.wand <= 0) return; const n = this.heal(200); if (!n) { this.say('You’re already at full health.', 'dim'); return; }
    q.wand--; this.events.push({ e: 'mend', amount: n }); this.say(`You wave the Wand of Power. HP +${n}.`, 'good'); if (s.fight) this.foesTurn(); else if (s.delve) delveTurn(this); else if (s.town) this.townTurn();
  }
  /** Use a thing you carry: eat bread, rub the Moonstone, blow the Horn, gaze into the Orb, wave the Wand. */
  use(item: number) {
    const s = this.s, q = s.quest, h = s.hero; if (s.over || !Q.holds(q, item)) return;
    if (item === Q.WAND) { this.waveWand(); return; }
    if (item === Q.BREAD) { const n = this.heal(100); if (!n) { this.say('You’re already at full health.', 'dim'); return; } if (--q.bread <= 0) Q.loses(q, Q.BREAD); this.events.push({ e: 'mend', amount: n }); this.say(`You eat the Bread of Life. HP +${n}.`, 'good'); }
    else if (item === Q.AMULET) { if (q.amulet <= 0) { this.say('The Moonstone stays cold.', 'dim'); return; } const n = 60 + (this.r() & 127); q.amulet--; h.food = Math.min(65535, h.food + n); this.say(`The Moonstone glows, and your pack grows heavy. Food +${n}.`, 'good'); this.events.push({ e: 'prize' }); }
    else if (item === Q.HORN) { this.hurt(10); this.say('The note rattles your teeth. Definitely not meant for you. HP -10.', 'bad'); if (this.checkDeath()) return; }
    else if (item === Q.ORB) { const n = 5 + (this.r() & 15); this.say(`You gaze into the Orb and lose ${n} turns staring into the light.`, 'bad'); for (let i = 0; i < n && !s.over; i++) this.pass(); return; }
    else return;
    this.pass();
  }
  /** Whoever else is here takes a turn. */
  private pass() { const s = this.s; if (s.fight) this.foesTurn(); else if (s.delve) delveTurn(this); else if (s.town) this.townTurn(); }
  /** Start a boss fight. Its blows and defence are those of `monster`; `hp` replaces the rolled hit points. */
  challenge(boss: Boss, monster: number, count = 1, hp = 0) {
    this.s.fight = { monster, stranger: false, terrain: R.FIELD, frozen: 0, offer: null, boss, set: boss.set === 'land' ? undefined : boss.set, foes: Array.from({ length: count }, () => { const n = hp || R.rollMonsterHp(this.r, monster); return { hp: n, max: n }; }) };
    this.events.push({ e: 'meet' }); this.say(boss.says ?? `${boss.name} stands before you!`, 'bad');
  }
  /** What the story does when a boss dies; `s.fight` is already over. Story code adds its keys here. */
  bossFell(key: string) {
    if (this.s.town && (key === 'warden' || key === 'gloom')) (this.s.town.flags ??= {}).boss = 1;
    if (key === 'warden') this.say('The coils go slack. The Wand of Power is there for the taking.', 'good');
    if (key === 'gloom') this.say('The dark comes apart like smoke. Something small and black is left lying in the chest.', 'good');
  }
  wait() { const s = this.s; if (this.busy) return; if (s.delve) { delveTurn(this); return; } this.tire(s.town ? this.rules?.pace?.(this) ?? 1 : 3); if (s.town && !s.over) this.townTurn(); }
  /** One of the townsfolk right beside you, someone with something to say first. */
  get company(): Person | null { const s = this.s, near = s.town && !s.town.hostile ? s.town.people.filter((p) => p.kind === 'folk' && Math.abs(p.x - s.x) + Math.abs(p.y - s.y) === 1) : []; return near.find((p) => unheard(s, p.id)) ?? near[0] ?? null; }
  chat() { const p = this.company; if (p) this.greet(p); }
  private greet(p: Person) {
    if (p.cast && p.cast !== 'guard' && this.rules) this.say({ priest: 'The priest bows his head.', blindpriest: 'His eyes are white. He turns to the sound of you.', ghost: 'You can see the wall through him.', fortguard: 'The guard of the fortress watches you pass.', simon: 'He grins at you, and then at the wall.' }[p.cast as string] ?? 'They wait for you to speak.', 'dim');
    else if (p.kind === 'guard') this.say('The guard watches you pass.', 'dim');
    else if (p.kind === 'folk' && pointer(this.s, p.id)) { this.say(`“${pointer(this.s, p.id)}”`); if (!this.s.folk?.includes(p.id)) (this.s.folk ??= []).push(p.id); }
    else if (p.kind === 'folk') this.say(`“Good day to you, ${R.RANKS[this.s.hero.rank]}.”`, 'dim');
    else if (this.s.town!.id === CASTLE) this.say(p.y === 33 ? 'You see a stout man flashing a smile of gold-capped teeth.' : 'The keeper of the maps looks up from a chart.', 'dim');
    else { const sh = this.townDef!.shops.find((q) => q.kx === p.x && q.ky === p.y); if (sh) this.say(`“Welcome to ${sh.name}. Step up to the counter.”`, 'dim'); }
  }
  /** The shop whose counter you are standing at. */
  get shop(): Shop | null { const s = this.s; return this.townDef?.shops.find((q) => s.x >= q.x1 && s.x <= q.x2 && s.y >= q.y1 && s.y <= q.y2) ?? null; }
  get keeper(): Person | null { const q = this.shop; return q ? this.personAt(q.kx, q.ky) ?? null : null; }
  get open4business() { return !!this.keeper && !this.s.town!.hostile; }

  /** People in reach of your weapon, nearest first. */
  targets(range = R.weaponRange(this.s.hero.weapon)): { p: Person; d: number }[] {
    const s = this.s; if (!s.town) return [];
    // along any of eight directions, as in the original; up, down and aslant no further than its window showed
    return s.town.people.filter((p) => !p.safe).map((p) => ({ p, d: Math.max(Math.abs(p.x - s.x), Math.abs(p.y - s.y)) }))
      .filter(({ p, d }) => d > 0 && d <= (p.y === s.y ? range : Math.min(range, 4)) && (p.x === s.x || p.y === s.y || Math.abs(p.x - s.x) === Math.abs(p.y - s.y)) && (d === 1 || this.clear(p.x, p.y)))
      .sort((a, b) => Number(b.p.cast === 'mantor') - Number(a.p.cast === 'mantor') || a.d - b.d || (a.p.kind === 'guard' ? -1 : 1)); // one blow is enough for him, so no guard draws it off
  }
  /** Nothing solid between you and that square. */
  private sees(x: number, y: number) {
    const s = this.s, m = this.townDef!.map, n = Math.max(Math.abs(x - s.x), Math.abs(y - s.y)); for (let i = 1; i < n; i++) if (this.cell(Math.round(s.x + ((x - s.x) * i) / n), Math.round(s.y + ((y - s.y) * i) / n)) < m.walk) return false; return true;
  }
  private clear(x: number, y: number) {
    const s = this.s, dx = Math.sign(x - s.x), dy = Math.sign(y - s.y);
    for (let cx = s.x + dx, cy = s.y + dy; cx !== x || cy !== y; cx += dx, cy += dy) if (this.personAt(cx, cy) || (this.townDef!.kind === 'tomb' && this.cell(cx, cy) < 29)) return false;
    return true;
  }
  townStrike(p: Person) {
    const s = this.s, h = s.hero, d = Math.max(Math.abs(p.x - s.x), Math.abs(p.y - s.y));
    this.face(p); if (p.kind !== 'beast' && !s.town!.hostile) this.alarm(); if (this.rules?.struck?.(this, p)) { this.townTurn(); return; } if (p.cast === 'mantor') { this.banish(p); return; }
    const dmg = R.townAttack(this.r, h, d, s.land) * terms(s).force;
    if (d > 1) this.events.push({ e: 'bolt', tx: p.x, ty: p.y, spell: -1 });
    this.wound(p, dmg); if (!dmg) this.say(`You miss the ${label(p)}.`, 'dim');
    this.townTurn();
  }
  private face(p: { x: number; y: number }) { const s = this.s, dx = p.x - s.x, dy = p.y - s.y; s.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0; }
  /** Mantor will not stand and fight. One blow that reaches him, of any kind, and Seacrest is free. */
  private banish(p: Person) {
    const s = this.s, t = s.town!; this.events.push({ e: 'hitPerson', id: p.id, amount: 0, x: p.x, y: p.y }, { e: 'banish', x: p.x, y: p.y }, { e: 'prize' }); s.quest.clock = Q.SAVED; s.wanted = null; const { x, y, dir } = s; this.enterPlace(t.id, { x, y }, t.above); s.dir = dir;
    this.say('The spell is broken! Seacrest has been saved!', 'gold'); this.events.push({ e: 'scene', who: 'mantor', title: 'Mantor', text: 'Before your blow can land, Mantor vanishes!\nThe spell is broken! Seacrest is saved!' });
  }
  alarm() { const t = this.s.town!; if (!t.hostile) { t.hostile = true; this.say(this.rules?.alarm ? this.rules.alarm : t.id === CASTLE ? 'The alarm rings out. The castle guards are on their way!' : 'The town turns on you. Guards!', 'bad'); } }
  private wound(p: Person, dmg: number) {
    const t = this.s.town!; this.events.push({ e: 'hitPerson', id: p.id, amount: dmg, x: p.x, y: p.y });
    if (!dmg) return; p.hp -= dmg;
    if (p.hp > 0) { this.say(`You hit the ${label(p)} for ${dmg}.`); return; }
    t.people.splice(t.people.indexOf(p), 1); if (p.kind === 'beast') this.s.hero.wins++; else t.bodies.push({ x: p.x, y: p.y }); this.say(`You kill the ${label(p)}.`, p.kind === 'guard' || p.kind === 'beast' ? 'good' : 'bad');
  }
  townTurn() {
    const s = this.s, t = s.town!; if (!t || this.rules?.turn?.(this)) return;
    if (t.frozen > 0) { t.frozen--; if (!t.frozen) this.say('The guards shake off the freeze!', 'dim'); return; }
    const { watch, swift } = terms(s); let press = terms(s).press;
    for (const p of [...t.people]) {
      if (p.still) continue; if (p.kind === 'folk') { if (Math.abs(p.x - s.x) + Math.abs(p.y - s.y) < 4 && unheard(s, p.id)) continue; /* waits for you to come up */ if (this.r() % 4 === 0) { const [dx, dy] = DIRS[this.r() & 3]; if (this.free(p.x + dx, p.y + dy)) { p.x += dx; p.y += dy; } } continue; }
      if (p.kind !== 'guard' || !t.hostile) continue;
      const dx = s.x - p.x, dy = s.y - p.y, beside = () => reach(s, p, swift), was = beside();
      if (!was && Math.abs(dx) <= watch[0] && Math.abs(dy) <= watch[1]) {
        const a: [number, number] = [Math.sign(dx), 0], b: [number, number] = [0, Math.sign(dy)];
        for (const [mx, my] of [...(swift && dx && dy ? [[a[0], b[1]]] : []), ...(Math.abs(dx) >= Math.abs(dy) ? [a, b] : [b, a])]) if ((mx || my) && this.free(p.x + mx, p.y + my)) { p.x += mx; p.y += my; break; }
      }
      if (beside() && (was || swift)) {
        if (press-- <= 0) continue;
        const dmg = R.guardAttack(this.r, s.hero, this.rules?.guards?.extra ?? (s.land ? 211 : 0));
        if (dmg) { this.hurt(dmg, p.id); this.say(`A guard hits you for ${dmg}.`, 'bad'); if (this.checkDeath()) return; } else this.events.push({ e: 'foeMiss', by: p.id });
      }
    }
  }
  free(x: number, y: number) { return this.lockAt(x, y) < 0 && this.townOpen(x, y) && !(x === this.s.x && y === this.s.y); }

  loot() {
    const s = this.s, q = this.shop; if (!q || this.busy) return;
    const i = this.townDef!.shops.indexOf(q), t = s.town!;
    if (this.keeper) { this.say("The merchant isn’t having any of that.", 'dim'); return; }
    if (t.tries[i] <= 0) { this.say('Nothing to loot.', 'dim'); return; }
    t.tries[i]--; this.alarm();
    if (!R.lootWorks(this.r, s.hero)) this.say("Nothing within arm’s reach.", 'dim');
    else {
      const g = R.lootYield(this.r, s.hero, q.type), h = s.hero;
      if (g.kind === 'gold') { this.earn(g.amount); this.say(`You loot ${g.amount} gold.`, 'gold'); }
      else if (g.kind === 'food') { h.food += g.amount; this.say(`You loot ${g.amount} food.`, 'good'); }
      else if (g.kind === 'weapon') { h.weapons[g.item]++; this.say(`You loot a ${R.WEAPONS[g.item]}.`, 'good'); }
      else if (g.kind === 'armor') { h.armors[g.item]++; this.say(`You loot ${R.ARMORS[g.item]}.`, 'good'); }
      else if (g.kind === 'rope') { h.rope = true; this.say('You loot Rope & Hooks. The mountains are open to you.', 'good'); }
      else this.say('Nothing here is worth taking.', 'dim');
    }
    this.townTurn();
  }

  // ---- shops --------------------------------------------------------------
  pay(cost: number) { const h = this.s.hero; if (h.gold < cost) { this.say("You can’t afford that.", 'dim'); return false; } h.gold -= cost; return true; }
  buy(slot: number): boolean {
    const q = this.shop, h = this.s.hero, mod = this.townDef?.mod ?? 0;
    if (!q?.stock || !this.open4business || (q.stock[slot] ?? 9) > h.rank) return false;
    if (q.type === 1) { if (h.spells[slot] >= 99 || !this.pay(R.spellPrice(slot, mod))) return false; h.spells[slot]++; this.say(`You buy a ${R.SPELLS[slot]}.`, 'good'); }
    else if (q.type === 2) { if (!this.pay(R.weaponPrice(slot, mod))) return false; h.weapons[slot]++; h.weapon = Math.max(h.weapon, slot); this.say(`You buy a ${R.WEAPONS[slot]}.`, 'good'); }
    else if (q.type === 3) { if (!this.pay(R.armorPrice(slot, mod))) return false; h.armors[slot]++; h.armor = Math.max(h.armor, slot); this.say(`You buy ${R.ARMORS[slot]}.`, 'good'); }
    else if (slot === 0) { if (h.rope) { this.say('You already own Rope & Hooks.', 'dim'); return false; } if (!this.pay(R.goodsPrice(0, mod))) return false; h.rope = true; this.say('You buy Rope & Hooks. The mountains are open to you.', 'good'); }
    else {
      if (!this.pay(R.goodsPrice(slot, mod))) return false;
      const kind = R.GOOD_TO_TRANSPORT[slot], p = q.park!, at = kind === 2 ? { x: p[0], y: p[1] } : { x: p[2], y: p[3] };
      const old = this.parkedAt(at.x, at.y); if (old > 0) this.s.parked[old] = null;
      this.s.parked[kind] = { ...at, land: this.s.land }; this.say(`Your ${R.GOODS[slot]} is waiting for you outside.`, 'good');
    }
    return true;
  }
  sell(kind: 'weapon' | 'armor', i: number): boolean {
    const h = this.s.hero, own = kind === 'weapon' ? h.weapons : h.armors, mod = this.townDef?.mod ?? 0; if (!own[i] || !this.open4business) return false;
    if (h[kind] === i && own[i] === 1 && own.filter(Boolean).length === 1) { this.say('Better hang onto your last one.', 'dim'); return false; }
    const g = R.sellPrice(this.r, kind === 'weapon' ? R.weaponPrice(i, mod) : R.armorPrice(i, mod), h);
    own[i]--; this.earn(g); if (!own[i] && h[kind] === i) h[kind] = own.reduce((best, n, k) => (n ? k : best), 0);
    this.say(`Sold for ${g} gold.`, 'gold'); return true;
  }
  buyFood(gold: number) { const h = this.s.hero, n = Math.min(gold, h.gold); if (n < 1 || !this.open4business) return; h.gold -= n; const f = n * R.foodPerGold(h); h.food = Math.min(65535, h.food + f); this.say(`You buy ${f} food.`, 'good'); }
  buyHealing(points: number) { const h = this.s.hero, n = Math.min(points, h.gold, R.hpCap(h.rank) - h.hp); if (n < 1 || !this.open4business) return; h.gold -= n; this.heal(n); this.say(`You gain ${R.count(n, 'hit point')}.`, 'good'); }
  bank(amount: number) { // positive deposits, negative withdraws
    const h = this.s.hero; if (!this.open4business) return;
    const n = amount > 0 ? Math.min(amount, h.gold, 65535 - h.bank) : -Math.min(-amount, h.bank, 65535 - h.gold); if (!n) return;
    h.gold -= n; h.bank += n; this.say(n > 0 ? `You deposit ${n} gold.` : `You withdraw ${-n} gold.`, 'gold');
  }
  service(): boolean {
    const q = this.shop, t = this.s.town!; if (!q || !this.open4business) return false;
    const i = this.townDef!.shops.indexOf(q); if (t.served[i]) return false;
    if (!this.pay(R.serviceCost(this.s.hero))) return false; t.served[i] = true;
    if (q.type === 7) { const got = this.heal(this.r() & 7); if (got) this.say(`You rest and gain ${R.count(got, 'hit point')}.`, 'good'); }
    this.rumour(`${({ 7: 'The inn', 8: 'The barber', 9: 'The mystic', 10: 'The tavern' } as Record<number, string>)[q.type] ?? 'Someone'} in ${this.townDef!.name}`); return true;
  }
  /** Someone tells you something, and you write it down. */
  private rumour(from: string) { const t = tell(this.s, this.r, from); this.say(`“${t.text}”`, 'gold'); if (t.fresh) this.say('You jot it down in your journal.', 'dim'); }
  /** Casino games settle here; `times` is the net multiple of the bet. */
  settle(bet: number, times: number) {
    const h = this.s.hero; if (times < 0) h.gold = Math.max(0, h.gold - bet); else this.earn(bet * times);
    this.say(times < 0 ? `You lose ${bet} gold.` : times ? `You win ${bet * times} gold!` : 'A tie. You keep your bet.', times < 0 ? 'bad' : times ? 'gold' : 'dim');
  }
  draw(): number { if (this.s.deck.length < 11) this.s.deck = R.shuffled(this.r); return this.s.deck.pop()!; }

  /** INVENTED: in the middle of a fight, changing weapons takes your turn. */
  /** The best armour you own while you wear none, as after a death in 1988, or -1. Blows land twice as hard on bare skin as on Rawhide. */
  get spare() { const h = this.s.hero; return h.armor < 0 ? h.armors.reduce((b, n, i) => (n ? i : b), -1) : -1; }
  equip(kind: 'weapon' | 'armor', i: number) { const h = this.s.hero, f = this.s.fight; if (f && h[kind] === i) return; if ((kind === 'weapon' ? h.weapons : h.armors)[i]) { h[kind] = i; this.say(`You ${kind === 'weapon' ? 'wield' : 'wear'} the ${kind === 'weapon' ? R.WEAPONS[i] : R.ARMORS[i]}.`, 'dim'); if (f && !f.stranger) { this.foesTurn(); } } }

  // ---- fights on the road -------------------------------------------------
  /** The chance, in 100, that your own blow lands. */
  aim(monster: number) { return Math.min(100, Math.round((R.playerHitChance(monster, this.s.hero) / 102) * 100)); }
  /** The same as far as the hero can tell: a weapon the creature dreads looks like any other until someone has said so, or a blow has shown it. */
  odds(monster: number) { return dreadKnown(this.s, monster) ? this.aim(monster) : Math.min(100, Math.round((R.usualHitChance(monster, this.s.hero) / 102) * 100)); }
  private blowAt(monster: number) { return R.playerAttack(this.r, monster, this.s.hero, this.s.land) * terms(this.s).force; }
  attack(i = 0) {
    const f = this.s.fight, h = this.s.hero; if (!f) return; if (!f.foes[i] || f.foes[i].hp <= 0) i = f.foes.findIndex((q) => q.hp > 0);
    if (f.tale) f.tale.rounds++; const n = foeName(f), dmg = this.blowAt(f.monster); f.stranger = false; f.offer = null;
    if (!dmg) { this.events.push({ e: 'missFoe', i }); this.tell(`You miss ${n}.`, 'dim'); }
    else { f.foes[i].hp -= dmg; this.events.push({ e: 'hitFoe', i, amount: dmg }); if (f.tale) f.tale.dealt += dmg; const dread = DATA.monsters.weak[f.monster] === h.weapon; this.tell(`You hit ${n} for ${dmg}${dread ? '. It dreads that weapon!' : '.'}`);
      if (dread && !dreadKnown(this.s, f.monster)) { (this.s.heard ??= []).push({ id: `dread${f.monster}`, day: h.day, from: 'A blow of your own' }); this.say(`${upper(n)} shrinks from the ${R.WEAPONS[h.weapon]}. There is nothing it dreads more!`, 'gold'); } }
    this.foesTurn(true);
  }
  /** Lines of a single blow, left out while several rounds are told as one. */
  private tell(t: string, tone: Tone = 'plain') { if (!this.brisk) this.say(t, tone); }
  private brisk = false;
  /** Up to `rounds` rounds against the same foe, told in one line, which grows as the fight goes on. It stops early when one falls or the hero is down to `floor`. */
  brawl(i: number, rounds: number, floor: number) {
    const s = this.s, f = s.fight; if (!f || f.stranger || f.offer) return; const n = f.foes.length, who = n > 1 ? `${n} ${plural(foeName(f).slice(4))}` : foeName(f), up = () => f.foes.filter((q) => q.hp > 0).length, standing = up(), was = f.tale && this.telling(f, who);
    f.tale ??= { rounds: 0, dealt: 0, taken: 0 }; const last = s.log.at(-1); if (last && last.t === was) s.log.pop();
    for (let k = 0; k < rounds && s.fight === f; k++) { this.brisk = true; this.attack(i); this.brisk = false; if (s.hero.hp < floor || up() < standing) break; }
    const t = f.tale, lost = t.taken ? `, losing ${R.count(t.taken, 'hit point')}` : ' without a scratch';
    if (s.over) this.say(`${upper(who)} ${n > 1 ? 'were' : 'was'} too much for you.`, 'bad'); else if (!s.fight) { const e = this.events.find((q) => q.e === 'win'); this.say(`You beat ${who} in ${t.rounds === 1 ? 'one round' : `${t.rounds} rounds`}${lost}. You find ${e?.e === 'win' ? e.gold : 0} gold.`, 'gold'); } else this.say(this.telling(f, who));
  }
  private telling(f: Fight, who: string) { const t = f.tale!; return commas(`You trade ${t.rounds === 1 ? 'a blow' : 'blows'} with ${who}: ${t.dealt} dealt, ${t.taken} taken.`); }
  cast(spell: number, i = 0) {
    const s = this.s, h = s.hero; if (!h.spells[spell] || s.over) return;
    const f = s.fight;
    if (!f && !s.town) { this.say('Nothing here to cast that on.', 'dim'); return; }
    if (f) {
      if (f.boss && spell === 2) { this.say(`${f.boss.name} is too strong for Sonic Whine.`, 'dim'); return; } // the original only allows it on creatures of the open land
      h.spells[spell]--; f.stranger = false; f.offer = null; if (!f.foes[i] || f.foes[i].hp <= 0) i = f.foes.findIndex((q) => q.hp > 0);
      if (spell < 2) { const d = R.boltDamage(this.r, h, spell as 0 | 1, 1) * terms(s).force; this.events.push({ e: 'spellFoe', i, spell }); if (d) { f.foes[i].hp -= d; this.events.push({ e: 'hitFoe', i, amount: d }); this.say(`Your ${R.SPELLS[spell]} strikes for ${d}!`, 'good'); } else { this.events.push({ e: 'fizzle' }); this.say('The spell fizzles out.', 'dim'); } }
      else if (spell === 2) { this.events.push({ e: 'aura', spell }); f.foes.forEach((q, k) => { if (q.hp > 0) this.events.push({ e: 'hitFoe', i: k, amount: q.hp }); q.hp = 0; }); this.say('The monsters dissolve.', 'good'); }
      else { const t = R.timeSap(this.r); if (t.backfire) { this.events.push({ e: 'backfire' }); this.say('The Time Sap backfires! You’re frozen solid!', 'bad'); for (let k = 0; k < t.turns && s.fight; k++) this.foesTurn(); return; } f.frozen = t.turns; this.events.push({ e: 'aura', spell }); this.say('Your Time Sap freezes the monsters!', 'good'); }
      this.foesTurn(spell < 2); return;
    }
    const t = s.town!;
    const no = this.rules?.hush?.(this, spell); if (no) { this.say(no, 'dim'); return; } const tomb = this.townDef!.kind === 'tomb'; if (spell === 2) { this.say('Sonic Whine does nothing here.', 'dim'); return; }
    if (spell === 3) { h.spells[3]--; t.frozen = tomb ? 7 + (this.r() & 7) : 3; this.events.push({ e: 'aura', spell }); this.say(tomb ? 'Everything in the dark stands frozen in time.' : 'The town stands frozen in time.', 'good'); return; }
    const aim = this.targets(6).sort((a, b) => Number(b.p.kind === 'guard') - Number(a.p.kind === 'guard') || a.d - b.d)[0];
    if (!aim) { this.say('Nobody is lined up with your spell.', 'dim'); return; }
    h.spells[spell]--; this.face(aim.p); if (aim.p.kind !== 'beast') this.alarm(); this.events.push({ e: 'bolt', tx: aim.p.x, ty: aim.p.y, spell }); if (this.rules?.struck?.(this, aim.p)) { this.townTurn(); return; } if (aim.p.cast === 'mantor') { this.banish(aim.p); return; }
    const d = R.boltDamage(this.r, h, spell as 0 | 1, aim.d) * terms(s).force; if (d) this.wound(aim.p, d); else this.say('The spell fizzles out.', 'dim');
    this.townTurn();
  }
  /** Why a spell from the Book of Magic would be wasted here and now, or '' if it would not. The original takes its price for a spell that does nothing too, and your last hit point. */
  unread(spell: number): string {
    const s = this.s, f = s.fight, d = s.delve, t = s.town, kind = this.townDef?.kind, bolt = spell < 2, calm = 'Nobody here means you harm.', held = 'They’re already frozen.';
    const why = spell > 3 ? 'Nothing here deserves this. Not yet.'
      : f ? (f.stranger || f.offer ? calm : f.boss && spell === 2 ? `${f.boss.name} is too strong for it.` : f.frozen && spell === 3 ? held : '')
      : d ? (bolt ? (inSight(this, 4) ? '' : 'There is nothing in sight.') : spell === 2 ? (mobsHere(d).some((m) => Math.abs(m.x - d.x) + Math.abs(m.y - d.y) === 1) ? '' : 'There is nothing beside you.') : d.frozen ? held : mobsHere(d).length ? '' : 'There is nothing near.')
      : t ? this.rules?.hush?.(this, spell) || (spell === 2 ? 'That spell only works out in the wild.' : spell === 3 ? (t.frozen ? held : '') : !t.hostile && (!kind || kind === 'castle') ? calm : this.targets(6).length ? '' : 'Nobody is lined up with it.')
      : 'Nothing here to cast a spell on.';
    return why || (s.hero.hp > R.BLOOD[spell] ? '' : 'Not enough hit points.');
  }
  /** Read a spell from the Book of Magic: the same spell the towns sell, paid for in hit points. Every hero has the Book from the first day. */
  read(spell: number, i = 0) {
    const s = this.s, h = s.hero, cost = R.BLOOD[spell]; if (s.over || spell > 3 || !Q.holds(s.quest, Q.BOOK)) return; const no = this.unread(spell); if (no) { this.say(no, 'dim'); return; }
    this.hurt(cost); this.say(`The Book of Magic drains ${cost} of your hit points.`, 'bad'); const had = h.spells[spell]++; if (s.delve) delveCast(this, spell); else this.cast(spell, i); h.spells[spell] = Math.min(h.spells[spell], had);
  }
  /** The foes' go. `traded`: you have just struck at them. On the Casual setting blows count double, yours and theirs, so that a fight is over in half
   *  the time for the same harm. That is fair only while both sides give them, so one you take while running, mending or changing weapon counts once. */
  private foesTurn(traded = false) {
    const s = this.s, f = s.fight!, h = s.hero, alive = f.foes.filter((q) => q.hp > 0).length;
    if (!alive) {
      const g = R.killGold(this.r, f.monster, f.foes.length); this.earn(g); h.wins += f.foes.length; s.fight = null; this.events.push({ e: 'win', gold: g });
      if (!this.brisk) this.say(`Victory! You find ${g} gold.`, 'gold');
      if (f.boss) this.bossFell(f.boss.key);
      return;
    }
    if (f.frozen > 0) { f.frozen--; if (!f.frozen) this.say('The monsters thaw out and move again!', 'dim'); return; }
    this.tire(1); if (s.over) return;
    for (const [i, q] of f.foes.entries()) {
      if (q.hp <= 0) continue; const d = (f.boss?.might ? R.beastAttack(this.r, h, f.boss.might) : R.monsterAttack(this.r, f.monster, h)) * (traded ? terms(s).force : 1);
      if (d) { this.hurt(d, i); if (f.tale) f.tale.taken += d; this.tell(`${upper(foeName(f))} hits you for ${d}.`, 'bad'); if (this.checkDeath()) return; } else this.events.push({ e: 'foeMiss', by: i });
    }
  }
  flee() {
    const s = this.s, f = s.fight; if (!f) return;
    if (f.stranger) { s.fight = null; this.say('You walk on.', 'dim'); return; }
    if (f.frozen || R.tryFlee(this.r, s.hero, f.foes.filter((q) => q.hp > 0).length)) { s.fight = null; this.say('You get away.', 'good'); return; }
    this.say("You don’t get away.", 'bad'); this.foesTurn();
  }
  talk() { const f = this.s.fight; if (f?.stranger && !f.offer) f.offer = R.strangerOffer(this.r, this.s.hero); }
  accept() {
    const f = this.s.fight, o = f?.offer, h = this.s.hero; if (!o || !this.pay(o.cost)) return;
    if (o.kind === 'hp') this.say(`You gain ${R.count(this.heal(o.amount), 'hit point')}.`, 'good');
    else if (o.kind === 'news') this.rumour(`A stranger on the road in ${LANDS[this.s.land].name.replace('The ', 'the ')}`);
    else if (o.kind === 'weapon') { h.weapons[o.item]++; this.say(`You buy a ${R.WEAPONS[o.item]}.`, 'good'); }
    else { h.armors[o.item]++; this.say(`You buy ${R.ARMORS[o.item]}.`, 'good'); }
    this.s.fight = null;
  }
  decline() {
    const f = this.s.fight; if (!f?.offer) return; f.offer = null;
    if (this.r() & 1) { this.s.fight = null; this.say('The stranger shrugs and leaves.', 'dim'); } else { f.stranger = false; this.say('The stranger takes offence and attacks!', 'bad'); this.foesTurn(); }
  }
}
const METAL: Record<number, string> = { [Q.GOLD]: 'gold', [Q.IRON]: 'iron', [Q.BRASS]: 'brass', [Q.COPPER]: 'copper', [Q.RUBY]: 'ruby', [Q.AGATE]: 'agate', [Q.SAPPHIRE]: 'sapphire' };
const label = (p: Person): string => (p.kind === 'beast' ? beastName(p) : p.kind === 'folk' ? 'townsperson' : p.kind === 'keeper' ? (p.tile === MYSTIC ? 'mystic' : 'merchant') : p.cast === 'demon' ? 'demon' : p.cast === 'sorcerer' ? 'sorcerer' : p.cast === 'mantor' ? 'sorcerer' : 'guard');
const upper = (t: string) => t[0].toUpperCase() + t.slice(1);
/** "the Troll", or a boss by name. */
/** A place's name in the middle of a sentence. */
const called = (name: string) => name.replace(/^(The|A) /, (w) => w.toLowerCase());
export const foeName = (f: Fight) => (f.boss ? f.boss.name.replace(/^The /, 'the ') : `the ${f.alias ?? R.monsterName(f.monster)}`);
export const an = (n: string) => (/^[AEIOU]/.test(n) ? 'An ' : 'A ') + n;
export const plural = (n: string) => n.replace(/y$/, 'ie') + 's';
export { ENTRANCES };
