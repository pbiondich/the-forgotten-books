// The running game: one plain, saveable state object and the actions that change it.
// No drawing here, so the whole game can be driven from a test.
import type { Who } from './cast.ts';
import { DATA } from './data.ts';
import * as R from './rules.ts';
import { CASTLE, ENTRANCES, ISLE, TOWNS, entranceAt, inside, isleTerrain, tileAt, type Room, type Shop, type Town } from './world.ts';
import * as Q from './story.ts';
import { after as delveTurn, enterDungeon, type Deed, type Delve } from './dungeon.ts';

export type Tone = 'plain' | 'good' | 'bad' | 'gold' | 'dim';
export interface Person { id: number; kind: 'guard' | 'keeper' | 'folk'; tile: number; x: number; y: number; hp: number; max: number; under: number; cast?: Who }
export interface Fight { monster: number; stranger: boolean; foes: { hp: number; max: number }[]; frozen: number; offer: R.Offer | null; terrain: number; guardian?: boolean; boss?: Boss; set?: 'tomb' | 'throne' | 'dungeon';
  cast?: string; alias?: string } // a figure from src/cast.ts and a name, for foes that are not one of the 32
/** A fight with ceremony: a name card, a set of its own, a bigger figure and a longer fall. How it is shown is in src/spectacle.ts. */
export interface Boss {
  key: string; // handed to `bossFell` when it dies
  name: string; title?: string; // "Mantor", "Sorcerer of Evil"
  says?: string; // one line, under the name card
  size?: number; // times the usual size of the figure; 1.7 if left out
  glow?: 'ember' | 'shadow' | 'frost' | 'venom' | 'gold'; // the light it gives off
  set?: 'land' | 'tomb' | 'throne' | 'dungeon'; // where it is fought; the open land if left out
  figure?: string | ['isle' | 'town' | 'castle', number, number]; // someone from src/cast.ts, or a picture sheet and its two poses, if it should not look like its creature
}
export interface TownVisit { id: number; people: Person[]; bodies: { x: number; y: number }[]; hostile: boolean; frozen: number; tries: number[]; served: boolean[]; open?: number[]; taught?: boolean }
export interface State {
  v: 1; hero: R.Hero; x: number; y: number; dir: number; riding: number;
  parked: ({ x: number; y: number } | null)[]; // by transport slot
  back: { x: number; y: number }; town: TownVisit | null; fight: Fight | null;
  wanted: { town: number; until: number } | null;
  log: { t: string; tone: Tone; n: number }[]; seen: string; deck: number[]; over: 'dead' | null; quest: Q.Quest;
  delve?: Delve | null; // inside one of the two dungeons (src/dungeon.ts)
}
/** Things that just happened, for the screen to animate. */
export type Event =
  | { e: 'hurt'; amount: number; by?: number } | { e: 'hitFoe'; i: number; amount: number } | { e: 'missFoe'; i: number } | { e: 'foeMiss'; by?: number }
  | { e: 'hitPerson'; id: number; amount: number; x: number; y: number } | { e: 'bolt'; tx: number; ty: number; spell: number } | { e: 'spellFoe'; i: number; spell: number }
  | { e: 'aura'; spell: number } | { e: 'enter' } | { e: 'leave' } | { e: 'meet' } | { e: 'rank' }
  | { e: 'win'; gold: number } | { e: 'mend'; amount: number } | { e: 'fizzle' } | { e: 'backfire' }
  | { e: 'finale' } | { e: 'delve'; what: Deed; id?: number; amount?: number; x?: number; y?: number; kind?: number }
  | { e: 'door' } | { e: 'chest' } | { e: 'prize' } | { e: 'scene'; who: Who | 'moral'; title: string; text: string };

export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const; // north east south west
const GUARD = 80, KEEPER = 81, MYSTIC = 82, FOLK = 83;

export class Game {
  s: State; r: R.Rand; events: Event[] = [];
  constructor(r: R.Rand = R.systemRand, saved?: State) { this.r = r; this.s = saved ?? Game.fresh('Hero'); this.s.quest ??= Q.newQuest(); }

  static fresh(name: string): State {
    const s: State = {
      v: 1, hero: R.newHero(name), x: ISLE.x, y: ISLE.y, dir: 2, riding: 0, parked: [null, null, null, null, null, null],
      back: { x: ISLE.x, y: ISLE.y }, town: null, fight: null, wanted: null, log: [], seen: '', deck: [], over: null, quest: Q.newQuest(),
    };
    s.seen = '0'.repeat(ISLE.w * ISLE.h);
    return s;
  }
  begin() { this.look(); this.say('You stand on the shore road of Landor. The town of Folman lies just to the north.', 'dim'); this.say('Mesron the wizard has sent for you. He waits in the Hall of Visions at Redstone Castle, far to the southwest.', 'gold'); }

  say(t: string, tone: Tone = 'plain') {
    const log = this.s.log, last = log[log.length - 1];
    if (last && last.t === t) last.n++; else log.push({ t, tone, n: 1 });
    if (log.length > 60) log.splice(0, log.length - 60);
  }
  hurt(amount: number, by?: number) { this.s.hero.hp = Math.max(0, this.s.hero.hp - amount); this.events.push({ e: 'hurt', amount, by }); }
  heal(amount: number) { const h = this.s.hero, was = h.hp; h.hp = Math.min(Math.max(R.hpCap(h.rank), h.hp), h.hp + amount); return h.hp - was; }
  earn(g: number) { this.s.hero.gold = Math.min(65535, this.s.hero.gold + g); }

  get townDef(): Town | null { return this.s.town ? TOWNS[this.s.town.id] : null; }
  get busy() { return !!this.s.fight || !!this.s.over; }

  // ---- time ---------------------------------------------------------------
  tire(points: number) {
    const t = R.tire(this.s.hero, points);
    if (t.starved) { this.say(`Starving! HP -${t.starved}`, 'bad'); this.events.push({ e: 'hurt', amount: t.starved }); }
    if (t.ate && this.s.hero.food === 20) this.say('Only 20 food left. Buy more in a town.', 'bad');
    if (t.interest) this.say(`The bank adds ${t.interest} gold in interest.`, 'gold');
    const w = this.s.wanted; if (w && this.s.hero.day >= w.until && !this.s.town) this.s.wanted = null;
    this.checkDeath();
  }
  checkDeath() {
    if (this.s.hero.hp > 0 || this.s.over) return false;
    this.s.over = 'dead'; this.s.fight = null; this.say('You have died...', 'bad'); return true;
  }
  /** STAND-IN: the original has Mesron resurrect you; what it costs you was not recovered.
   *  Its own hint ("Put money in the bank, in case of death") says you lose the gold you carry. */
  resurrect() {
    const s = this.s, h = s.hero; if (s.over !== 'dead') return;
    const lost = h.gold; h.gold = 0; h.hp = 200; h.food = Math.max(h.food, 50);
    Object.assign(s, { over: null, town: null, fight: null, delve: null, riding: 0, wanted: null, x: ISLE.x, y: ISLE.y, dir: 2 });
    this.say('Mesron resurrects you from the winds of time.', 'good');
    if (lost) this.say(`The ${lost} gold you carried is gone.`, 'bad');
    this.look();
  }

  // ---- walking ------------------------------------------------------------
  look() { // chart the land around you
    const { x, y } = this.s, seen = this.s.seen.split('');
    for (let j = -6; j <= 6; j++) for (let i = -8; i <= 8; i++) if (i * i / 1.7 + j * j < 42 && inside(ISLE, x + i, y + j)) seen[(y + j) * ISLE.w + x + i] = '1';
    this.s.seen = seen.join('');
  }
  parkedAt(x: number, y: number) { return this.s.parked.findIndex((p) => !!p && p.x === x && p.y === y); }

  /** Can a planned walk go through here? */
  open(x: number, y: number): boolean {
    if (this.s.town) return this.townOpen(x, y);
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
    const def = this.townDef!, t = tileAt(def.map, x, y);
    if (def.doors && t < def.map.walk && t !== GUARD) {
      if (t === 89 && Q.holds(this.s.quest, Q.ORB)) return 88;
      if (t >= 74 && t <= 77 && this.s.quest.chests.includes(y * 100 + x - (t & 1))) return 78 + (t & 1);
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
  get ahead(): { kind: 'chest' | 'orb'; x: number; y: number } | null {
    const s = this.s; if (!this.townDef?.doors) return null; const x = s.x + DIRS[s.dir][0], y = s.y + DIRS[s.dir][1], t = this.cell(x, y);
    return t >= 74 && t <= 77 ? { kind: 'chest', x: x - (t & 1), y } : t === 89 ? { kind: 'orb', x, y } : null;
  }
  private floorUnder(def: Town, x: number, y: number): number {
    if (def.floor >= 120 && DIRS.some(([dx, dy]) => { const t = tileAt(def.map, x + dx, y + dy); return t >= 120 && t <= 125; })) return def.floor;
    for (const [dx, dy] of DIRS) { const t = tileAt(def.map, x + dx, y + dy); if (t >= def.map.walk && t !== 91) return t; }
    return def.floor;
  }

  /** One step. Returns true if the hero moved or something interrupted the walk was triggered. */
  step(dir: number): 'moved' | 'turned' | 'stopped' {
    const s = this.s; if (this.busy) return 'stopped';
    s.dir = dir; const x = s.x + DIRS[dir][0], y = s.y + DIRS[dir][1];
    return s.town ? this.townStep(x, y) : this.isleStep(x, y);
  }
  private isleStep(x: number, y: number): 'moved' | 'turned' | 'stopped' {
    const s = this.s, h = s.hero;
    if (!inside(ISLE, x, y)) { this.say('Only open sea lies beyond.', 'dim'); return 'stopped'; }
    const ride = this.parkedAt(x, y);
    if (ride > 0) {
      if (s.riding) this.dismount(true);
      if (s.riding) return 'stopped';
      s.riding = ride; s.parked[ride] = null; s.x = x; s.y = y; this.look();
      this.say(`You ${ride === 2 ? 'board the' : 'mount your'} ${R.TRANSPORTS[ride].toLowerCase()}.`); return 'moved';
    }
    const t = isleTerrain(x, y), rule = R.stepRule(s.riding, t, h.rope);
    if (rule === 'boat') { this.say('You need a boat!', 'dim'); return 'stopped'; }
    if (rule === 'rope') { this.say('You need Rope & Hooks to climb mountains.', 'dim'); return 'stopped'; }
    if (rule === 'no') return 'stopped';
    if (t === R.TOWN && s.riding !== 1) { // ride up, tie up, walk in
      if (s.riding && !this.dismount(true)) return 'stopped';
      return this.enter(x, y);
    }
    if (rule === 'dismount' && !this.dismount(true)) return 'stopped';
    s.x = x; s.y = y; this.look();
    this.tire(R.stepFatigue(s.riding, t)); if (s.over) return 'stopped';
    if (s.riding !== 1 && t <= R.MOUNTAIN) {
      const m = R.rollEncounter(this.r, h, t);
      if (m) {
        s.fight = {
          monster: m.monster, stranger: m.stranger, terrain: t, frozen: 0, offer: null,
          foes: Array.from({ length: m.count }, () => { const hp = R.rollMonsterHp(this.r, m.monster); return { hp, max: hp }; }),
        };
        this.events.push({ e: 'meet' });
        const n = R.monsterName(m.monster);
        this.say(m.stranger ? `A stranger approaches: ${n}.` : m.count > 1 ? `${m.count} ${plural(n)} block your way!` : `${an(n)} blocks your way!`, m.stranger ? 'plain' : 'bad');
        return 'stopped';
      }
    }
    return 'moved';
  }
  /** Leave the mount or boat where it stands. */
  dismount(quiet = false): boolean {
    const s = this.s; if (!s.riding || s.town) return false;
    const t = isleTerrain(s.x, s.y);
    if (s.riding === 1 && (t === R.WATER || t === R.TOWN || (t === R.MOUNTAIN && !s.hero.rope)) || this.parkedAt(s.x, s.y) > 0) { this.say("Can't dismount here.", 'dim'); return false; }
    s.parked[s.riding] = { x: s.x, y: s.y };
    if (!quiet) this.say(`You leave the ${R.TRANSPORTS[s.riding].toLowerCase()} here.`);
    s.riding = 0; return true;
  }

  /** Walk into a place by its original number, without stepping onto its entrance. */
  enterPlace(id: number): 'moved' | 'stopped' { if (id === 26 || id === 27) return enterDungeon(this, id); this.say('That place is not built yet.', 'dim'); return 'stopped'; }

  // ---- towns --------------------------------------------------------------
  private enter(x: number, y: number): 'moved' | 'stopped' {
    const e = entranceAt(x, y); const s = this.s;
    if (!e) return 'stopped';
    if (e.id === 14 && s.quest.stage === 1 && !Q.holds(s.quest, Q.WAND)) { this.guardian(); return 'stopped'; }
    if (!TOWNS[e.id]) { this.say(`The gates of ${e.name} are shut. (Not built yet in this version.)`, 'dim'); return 'stopped'; }
    s.back = { x: s.x, y: s.y };
    const def = TOWNS[e.id], m = def.map, people: Person[] = [];
    const hostile = !!s.wanted && s.wanted.town === e.id && s.hero.day < s.wanted.until;
    s.town = { id: e.id, people, bodies: [], hostile, frozen: 0, tries: def.shops.map(() => R.LOOT_TRIES), served: def.shops.map(() => false), open: [] };
    for (let i = 0; i < m.cells.length; i++) {
      const t = m.cells[i], px = i % m.w, py = (i / m.w) | 0;
      if (t >= GUARD && t <= FOLK) people.push(this.person(t, px, py));
    }
    for (const sh of def.shops) if (!people.some((p) => p.x === sh.kx && p.y === sh.ky)) people.push(this.person(KEEPER, sh.kx, sh.ky)); // Santor's stable has no keeper on the original map
    s.x = m.x; s.y = m.y; s.dir = m.facing & 3; this.tire(R.stepFatigue(0, R.TOWN));
    this.events.push({ e: 'enter' });
    this.say(`You enter ${e.name}.`); if (hostile) this.say('The guards remember you!', 'bad');
    return 'moved';
  }
  private person(tile: number, x: number, y: number): Person {
    const hp = tile === GUARD ? (this.s.town?.id === CASTLE ? R.castleGuardHp(this.r) : R.guardHp(this.r)) : R.townsfolkHp(this.r);
    return { id: y * 100 + x, kind: tile === GUARD ? 'guard' : tile === FOLK ? 'folk' : 'keeper', tile, x, y, hp, max: hp, under: 0 };
  }
  personAt(x: number, y: number) { return this.s.town?.people.find((p) => p.x === x && p.y === y); }
  leave() {
    const s = this.s; if (!s.town) return;
    if (s.town.hostile && s.town.id !== CASTLE) s.wanted = { town: s.town.id, until: s.hero.day + 40 };
    this.say(`You leave ${this.townDef!.name}.`); s.town = null; s.x = s.back.x; s.y = s.back.y; s.dir = 2; this.events.push({ e: 'leave' }); this.look();
  }
  private townStep(x: number, y: number): 'moved' | 'turned' | 'stopped' {
    const s = this.s, m = this.townDef!.map;
    if (!inside(m, x, y)) { this.leave(); return 'moved'; }
    const p = this.personAt(x, y);
    if (p) { if (s.town!.hostile && p.kind === 'guard') this.townStrike(p); else this.greet(p); return 'stopped'; }
    const lock = this.lockAt(x, y);
    if (lock >= 0) {
      const k = this.townDef!.doors![lock].key; if (!Q.fits(s.quest, k)) { this.say(`This door is locked. The lock is ${METAL[k]}.`, 'dim'); return 'turned'; }
      s.town!.open = [...(s.town!.open ?? []), lock]; this.say(`Your ${Q.ITEMS[Q.holds(s.quest, k) ? k : Q.SILVER].name} unlocks the door.`, 'good'); this.events.push({ e: 'door' });
    } else if (this.cell(x, y) < m.walk) return 'turned';
    const was = this.room; s.x = x; s.y = y; this.tire(1); if (!s.over) this.townTurn();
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
    if (!v.rose) { this.say('Mesron flickers and vanishes. "Have faith and continue adventuring."', 'dim'); return; }
    const n = R.RANKS[s.quest.stage]; this.say(`Mesron appoints you ${n}!${v.kept ? ' You already held that rank, so your scores stay as they are.' : ` ${['Agility +5, Strength +5', 'Stamina +10', 'Strength +10'][was]}.`}`, 'good');
    if (s.quest.stage === 3) this.say('Mesron gives you the Silver Key.', 'gold'); this.events.push({ e: 'rank' });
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
    if (s.hero.rank < 2) { this.say('Come back when you are better.', 'dim'); return; }
    s.quest.has.push(Q.ORB); this.say('You take the Orb.', 'gold'); this.events.push({ e: 'prize' }); this.townTurn();
  }
  /** Elfron's next lesson, or null when he has nothing more to teach, or not on this visit. */
  get lesson() { return this.s.town?.taught ? null : Q.LESSONS[this.s.quest.lessons] ?? null; }
  learnCharm() {
    const l = this.lesson; if (this.room !== 'elfron' || !this.host || !l || !this.pay(l.cost)) return;
    this.s.quest.lessons++; this.s.town!.taught = true; Q.gain(this.s.hero, { charisma: l.charisma }); this.say(`Elfron teaches you to charm. Charisma +${l.charisma}.`, 'good'); this.events.push({ e: 'prize' });
  }
  buyMaps() { if (this.room !== 'maps' || !this.host || this.s.quest.maps || !this.pay(1000)) return; this.s.quest.maps = true; this.say('The maps are yours to consult whenever you like.', 'good'); this.events.push({ e: 'prize' }); }
  /** The Wand mends you, three times in all. */
  waveWand() {
    const s = this.s, q = s.quest; if (s.over || !Q.holds(q, Q.WAND) || q.wand <= 0) return; const n = this.heal(200); if (!n) { this.say('You are already in full health.', 'dim'); return; }
    q.wand--; this.events.push({ e: 'mend', amount: n }); this.say(`You wave the Wand of Power. Hit points +${n}.`, 'good'); if (s.fight) this.foesTurn(); else if (s.delve) delveTurn(this); else if (s.town) this.townTurn();
  }
  /** STAND-IN: the original hides the Wand and the Brass Key in the tomb under Rivercrest Cathedral.
   *  Until that is built, three sets of guardians come out to meet you at its gates. */
  private guardian() {
    const s = this.s, g = GUARDIANS[s.quest.guardians] ?? GUARDIANS[2];
    s.fight = { monster: g.monster, stranger: false, terrain: R.FIELD, frozen: 0, offer: null, guardian: true, foes: Array.from({ length: g.count }, () => { const hp = R.rollMonsterHp(this.r, g.monster); return { hp, max: hp }; }) };
    this.events.push({ e: 'meet' }); this.say(g.says, 'bad');
  }
  /** Start a boss fight. Its blows and defence are those of `monster`; `hp` replaces the rolled hit points. */
  challenge(boss: Boss, monster: number, count = 1, hp = 0) {
    this.s.fight = { monster, stranger: false, terrain: R.FIELD, frozen: 0, offer: null, boss, set: boss.set === 'land' ? undefined : boss.set, foes: Array.from({ length: count }, () => { const n = hp || R.rollMonsterHp(this.r, monster); return { hp: n, max: n }; }) };
    this.events.push({ e: 'meet' }); this.say(boss.says ?? `${boss.name} stands before you!`, 'bad');
  }
  /** What the story does when a boss dies; `s.fight` is already over. Story code adds its keys here. */
  bossFell(_key: string) {}
  private guardianFell() {
    const s = this.s, q = s.quest; q.guardians++;
    if (q.guardians < 3) { this.say(q.guardians === 1 ? 'The tomb gates shudder. Two guardians remain.' : 'The tomb gates open a hand wide. One guardian remains.', 'good'); return; }
    q.has.push(Q.WAND, Q.BRASS); q.wand = 3; const [who, says] = DATA.castle.moral;
    this.say('You have the Wand of Power!', 'gold'); this.say('Moral the Magician gives you the Brass Key.', 'gold');
    this.events.push({ e: 'prize' }, { e: 'scene', who: 'moral', title: 'Moral the Magician', text: `${who.split('\n').pop()}\n${says}\nAmong the dust of the last guardian lies the Wand of Power.` });
  }
  wait() { const s = this.s; if (this.busy) return; if (s.delve) { delveTurn(this); return; } this.tire(s.town ? 1 : 3); if (s.town && !s.over) this.townTurn(); }
  private greet(p: Person) {
    if (p.kind === 'guard') this.say('The guard watches you pass.', 'dim');
    else if (p.kind === 'folk') this.say(`"Good day to you, ${R.RANKS[this.s.hero.rank]}."`, 'dim');
    else if (this.s.town!.id === CASTLE) this.say(p.y === 33 ? 'You see a stout man with gold capped teeth.' : 'The keeper of the maps looks up from a chart.', 'dim');
    else { const sh = this.townDef!.shops.find((q) => q.kx === p.x && q.ky === p.y); if (sh) this.say(`"Welcome to ${sh.name}. Step up to the counter."`, 'dim'); }
  }
  /** The shop whose counter you are standing at. */
  get shop(): Shop | null { const s = this.s; return this.townDef?.shops.find((q) => s.x >= q.x1 && s.x <= q.x2 && s.y >= q.y1 && s.y <= q.y2) ?? null; }
  get keeper(): Person | null { const q = this.shop; return q ? this.personAt(q.kx, q.ky) ?? null : null; }
  get open4business() { return !!this.keeper && !this.s.town!.hostile; }

  /** People in reach of your weapon, nearest first. */
  targets(range = R.weaponRange(this.s.hero.weapon)): { p: Person; d: number }[] {
    const s = this.s; if (!s.town) return [];
    return s.town.people.map((p) => ({ p, d: Math.abs(p.x - s.x) + Math.abs(p.y - s.y) }))
      .filter(({ p, d }) => d <= range && (d === 1 || ((p.x === s.x || p.y === s.y) && (p.x === s.x ? d <= Math.min(range, 4) : true) && this.clear(p.x, p.y))))
      .sort((a, b) => a.d - b.d || (a.p.kind === 'guard' ? -1 : 1));
  }
  private clear(x: number, y: number) {
    const s = this.s, dx = Math.sign(x - s.x), dy = Math.sign(y - s.y);
    for (let cx = s.x + dx, cy = s.y + dy; cx !== x || cy !== y; cx += dx, cy += dy) if (this.personAt(cx, cy)) return false;
    return true;
  }
  townStrike(p: Person) {
    const s = this.s, h = s.hero, d = Math.abs(p.x - s.x) + Math.abs(p.y - s.y);
    this.face(p); this.alarm();
    const dmg = R.townAttack(this.r, h, d);
    if (d > 1) this.events.push({ e: 'bolt', tx: p.x, ty: p.y, spell: -1 });
    this.wound(p, dmg); if (!dmg) this.say(`You miss the ${label(p)}.`, 'dim');
    this.townTurn();
  }
  private face(p: { x: number; y: number }) { const s = this.s, dx = p.x - s.x, dy = p.y - s.y; s.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0; }
  private alarm() { const t = this.s.town!; if (!t.hostile) { t.hostile = true; this.say(t.id === CASTLE ? 'The alarm is raised. The castle guards come for you!' : 'The town turns on you. Guards!', 'bad'); } }
  private wound(p: Person, dmg: number) {
    const t = this.s.town!; this.events.push({ e: 'hitPerson', id: p.id, amount: dmg, x: p.x, y: p.y });
    if (!dmg) return; p.hp -= dmg;
    if (p.hp > 0) { this.say(`You hit the ${label(p)} for ${dmg}.`); return; }
    t.people.splice(t.people.indexOf(p), 1); t.bodies.push({ x: p.x, y: p.y }); this.say(`You kill the ${label(p)}.`, p.kind === 'guard' ? 'good' : 'bad');
  }
  private townTurn() {
    const s = this.s, t = s.town!; if (!t) return;
    if (t.frozen > 0) { t.frozen--; if (!t.frozen) this.say('The guards can move again.', 'dim'); return; }
    for (const p of [...t.people]) {
      if (p.kind === 'folk') { if (this.r() % 4 === 0) { const [dx, dy] = DIRS[this.r() & 3]; if (this.free(p.x + dx, p.y + dy)) { p.x += dx; p.y += dy; } } continue; }
      if (p.kind !== 'guard' || !t.hostile) continue;
      const dx = s.x - p.x, dy = s.y - p.y;
      if (Math.abs(dx) + Math.abs(dy) === 1) {
        const dmg = R.guardAttack(this.r, s.hero);
        if (dmg) { this.hurt(dmg, p.id); this.say(`A guard hits you for ${dmg}.`, 'bad'); if (this.checkDeath()) return; } else this.events.push({ e: 'foeMiss', by: p.id });
      } else if (Math.abs(dx) <= 6 && Math.abs(dy) <= 4) {
        const a: [number, number] = [Math.sign(dx), 0], b: [number, number] = [0, Math.sign(dy)];
        for (const [mx, my] of Math.abs(dx) >= Math.abs(dy) ? [a, b] : [b, a]) if ((mx || my) && this.free(p.x + mx, p.y + my)) { p.x += mx; p.y += my; break; }
      }
    }
  }
  private free(x: number, y: number) { return this.lockAt(x, y) < 0 && this.townOpen(x, y) && !(x === this.s.x && y === this.s.y); }

  loot() {
    const s = this.s, q = this.shop; if (!q || this.busy) return;
    const i = this.townDef!.shops.indexOf(q), t = s.town!;
    if (this.keeper) { this.say("The merchant won't let you.", 'dim'); return; }
    if (t.tries[i] <= 0) { this.say('Nothing to loot.', 'dim'); return; }
    t.tries[i]--; this.alarm();
    if (!R.lootWorks(this.r, s.hero)) this.say("You can't reach any items.", 'dim');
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
  private pay(cost: number) { const h = this.s.hero; if (h.gold < cost) { this.say("You can't afford that.", 'dim'); return false; } h.gold -= cost; return true; }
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
      this.s.parked[kind] = at; this.say(`Your ${R.GOODS[slot]} is waiting for you outside.`, 'good');
    }
    return true;
  }
  sell(kind: 'weapon' | 'armor', i: number): boolean {
    const h = this.s.hero, own = kind === 'weapon' ? h.weapons : h.armors, mod = this.townDef?.mod ?? 0; if (!own[i] || !this.open4business) return false;
    if (h[kind] === i && own[i] === 1 && own.filter(Boolean).length === 1) { this.say('You keep your last one.', 'dim'); return false; }
    const g = R.sellPrice(this.r, kind === 'weapon' ? R.weaponPrice(i, mod) : R.armorPrice(i, mod), h);
    own[i]--; this.earn(g); if (!own[i] && h[kind] === i) h[kind] = own.reduce((best, n, k) => (n ? k : best), 0);
    this.say(`Sold for ${g} gold.`, 'gold'); return true;
  }
  buyFood(gold: number) { const h = this.s.hero, n = Math.min(gold, h.gold); if (n < 1 || !this.open4business) return; h.gold -= n; const f = n * R.foodPerGold(h); h.food = Math.min(65535, h.food + f); this.say(`You buy ${f} food.`, 'good'); }
  buyHealing(points: number) { const h = this.s.hero, n = Math.min(points, h.gold, 1000, R.hpCap(h.rank) - h.hp); if (n < 1 || !this.open4business) return; h.gold -= n; this.heal(n); this.say(`You gain ${n} hit points.`, 'good'); }
  bank(amount: number) { // positive deposits, negative withdraws
    const h = this.s.hero; if (!this.open4business) return;
    const n = amount > 0 ? Math.min(amount, h.gold, 65535 - h.bank) : -Math.min(-amount, h.bank, 65535 - h.gold); if (!n) return;
    h.gold -= n; h.bank += n; this.say(n > 0 ? `You deposit ${n} gold.` : `You withdraw ${-n} gold.`, 'gold');
  }
  service(): boolean {
    const q = this.shop, t = this.s.town!; if (!q || !this.open4business) return false;
    const i = this.townDef!.shops.indexOf(q); if (t.served[i]) return false;
    if (!this.pay(R.serviceCost(this.s.hero))) return false; t.served[i] = true;
    if (q.type === 7) { const got = this.heal(this.r() & 7); if (got) this.say(`You rest and gain ${got} hit points.`, 'good'); }
    this.say(`"${DATA.hints[this.r() % DATA.hints.length]}"`, 'gold'); return true;
  }
  /** Casino games settle here; `times` is the net multiple of the bet. */
  settle(bet: number, times: number) {
    const h = this.s.hero; if (times < 0) h.gold = Math.max(0, h.gold - bet); else this.earn(bet * times);
    this.say(times < 0 ? `You lose ${bet} gold.` : times ? `You win ${bet * times} gold!` : 'A tie. You keep your bet.', times < 0 ? 'bad' : times ? 'gold' : 'dim');
  }
  draw(): number { if (this.s.deck.length < 11) this.s.deck = R.shuffled(this.r); return this.s.deck.pop()!; }

  equip(kind: 'weapon' | 'armor', i: number) { const h = this.s.hero; if ((kind === 'weapon' ? h.weapons : h.armors)[i]) { h[kind] = i; this.say(`You ${kind === 'weapon' ? 'wield' : 'wear'} the ${kind === 'weapon' ? R.WEAPONS[i] : R.ARMORS[i]}.`, 'dim'); } }

  // ---- fights on the road -------------------------------------------------
  attack(i = 0) {
    const f = this.s.fight, h = this.s.hero; if (!f) return; if (!f.foes[i] || f.foes[i].hp <= 0) i = f.foes.findIndex((q) => q.hp > 0);
    const n = foeName(f), dmg = R.playerAttack(this.r, f.monster, h); f.stranger = false; f.offer = null;
    if (!dmg) { this.events.push({ e: 'missFoe', i }); this.say(`You miss ${n}.`, 'dim'); }
    else { f.foes[i].hp -= dmg; this.events.push({ e: 'hitFoe', i, amount: dmg }); this.say(`You hit ${n} for ${dmg}${DATA.monsters.weak[f.monster] === h.weapon ? '. It dreads that weapon!' : '.'}`); }
    this.foesTurn();
  }
  cast(spell: number, i = 0) {
    const s = this.s, h = s.hero; if (!h.spells[spell] || s.over) return;
    const f = s.fight;
    if (!f && !s.town) { this.say('There is nothing here to cast that on.', 'dim'); return; }
    if (f) {
      if (f.boss && spell === 2) { this.say(`${f.boss.name} is too strong for Sonic Whine.`, 'dim'); return; } // the original only allows it on creatures of the open land
      h.spells[spell]--; f.stranger = false; f.offer = null; if (!f.foes[i] || f.foes[i].hp <= 0) i = f.foes.findIndex((q) => q.hp > 0);
      if (spell < 2) { const d = R.boltDamage(this.r, h, spell as 0 | 1, 1); this.events.push({ e: 'spellFoe', i, spell }); if (d) { f.foes[i].hp -= d; this.events.push({ e: 'hitFoe', i, amount: d }); this.say(`Your ${R.SPELLS[spell]} strikes for ${d}!`, 'good'); } else { this.events.push({ e: 'fizzle' }); this.say('The spell fizzles.', 'dim'); } }
      else if (spell === 2) { this.events.push({ e: 'aura', spell }); f.foes.forEach((q, k) => { if (q.hp > 0) this.events.push({ e: 'hitFoe', i: k, amount: q.hp }); q.hp = 0; }); this.say('The monsters dissolve.', 'good'); }
      else { const t = R.timeSap(this.r); if (t.backfire) { this.events.push({ e: 'backfire' }); this.say('The Time Sap backfires! You are frozen.', 'bad'); for (let k = 0; k < t.turns && s.fight; k++) this.foesTurn(); return; } f.frozen = t.turns; this.events.push({ e: 'aura', spell }); this.say('Your Time Sap freezes the monsters!', 'good'); }
      this.foesTurn(); return;
    }
    const t = s.town!;
    if (spell === 2) { this.say('Sonic Whine does nothing in a town.', 'dim'); return; }
    if (spell === 3) { h.spells[3]--; t.frozen = 3; this.events.push({ e: 'aura', spell }); this.say('The town stands frozen in time.', 'good'); return; }
    const aim = this.targets(6).sort((a, b) => Number(b.p.kind === 'guard') - Number(a.p.kind === 'guard') || a.d - b.d)[0];
    if (!aim) { this.say('No one is in line with your spell.', 'dim'); return; }
    h.spells[spell]--; this.face(aim.p); this.alarm(); this.events.push({ e: 'bolt', tx: aim.p.x, ty: aim.p.y, spell });
    const d = R.boltDamage(this.r, h, spell as 0 | 1, aim.d); if (d) this.wound(aim.p, d); else this.say('The spell fizzles.', 'dim');
    this.townTurn();
  }
  private foesTurn() {
    const s = this.s, f = s.fight!, h = s.hero, alive = f.foes.filter((q) => q.hp > 0).length;
    if (!alive) {
      const g = R.killGold(this.r, f.monster, f.foes.length); this.earn(g); h.wins += f.foes.length; s.fight = null; this.events.push({ e: 'win', gold: g });
      this.say(`Victory! You find ${g} gold.`, 'gold');
      if (f.guardian) this.guardianFell();
      if (f.boss) this.bossFell(f.boss.key);
      return;
    }
    if (f.frozen > 0) { f.frozen--; if (!f.frozen) this.say('The monsters can move again.', 'dim'); return; }
    this.tire(1); if (s.over) return;
    for (const [i, q] of f.foes.entries()) {
      if (q.hp <= 0) continue; const d = R.monsterAttack(this.r, f.monster, h);
      if (d) { this.hurt(d, i); this.say(`${upper(foeName(f))} hits you for ${d}.`, 'bad'); if (this.checkDeath()) return; } else this.events.push({ e: 'foeMiss', by: i });
    }
  }
  flee() {
    const s = this.s, f = s.fight; if (!f) return;
    if (f.stranger) { s.fight = null; this.say('You walk on.', 'dim'); return; }
    if (f.frozen || R.tryFlee(this.r, s.hero, f.foes.filter((q) => q.hp > 0).length)) { s.fight = null; this.say('You get away.', 'good'); return; }
    this.say("You don't get away.", 'bad'); this.foesTurn();
  }
  talk() { const f = this.s.fight; if (f?.stranger && !f.offer) f.offer = R.strangerOffer(this.r, this.s.hero); }
  accept() {
    const f = this.s.fight, o = f?.offer, h = this.s.hero; if (!o || !this.pay(o.cost)) return;
    if (o.kind === 'hp') this.say(`You gain ${this.heal(o.amount)} hit points.`, 'good');
    else if (o.kind === 'news') this.say(`"${DATA.hints[this.r() % DATA.hints.length]}"`, 'gold');
    else if (o.kind === 'weapon') { h.weapons[o.item]++; this.say(`You buy a ${R.WEAPONS[o.item]}.`, 'good'); }
    else { h.armors[o.item]++; this.say(`You buy ${R.ARMORS[o.item]}.`, 'good'); }
    this.s.fight = null;
  }
  decline() {
    const f = this.s.fight; if (!f?.offer) return; f.offer = null;
    if (this.r() & 1) { this.s.fight = null; this.say('The stranger shrugs and leaves.', 'dim'); } else { f.stranger = false; this.say('The stranger takes offence and attacks!', 'bad'); this.foesTurn(); }
  }
}
const METAL: Record<number, string> = { [Q.GOLD]: 'gold', [Q.IRON]: 'iron', [Q.BRASS]: 'brass', [Q.COPPER]: 'copper' };
const GUARDIANS = [
  { monster: 14, count: 2, says: 'Rivercrest Cathedral is silent. Two great serpents uncoil from the tomb gates beside it!' },
  { monster: 18, count: 2, says: 'Living vines drag themselves up out of the tomb!' },
  { monster: 24, count: 2, says: 'The last guardians pour out of the tomb, vermin as big as hounds!' },
] as const;
const label = (p: Person) => (p.kind === 'folk' ? 'townsperson' : p.kind === 'keeper' ? (p.tile === MYSTIC ? 'mystic' : 'merchant') : 'guard');
const upper = (t: string) => t[0].toUpperCase() + t.slice(1);
/** "the Troll", or a boss by name. */
export const foeName = (f: Fight) => (f.boss ? f.boss.name : `the ${f.alias ?? R.monsterName(f.monster)}`);
export const an = (n: string) => (/^[AEIOU]/.test(n) ? 'An ' : 'A ') + n;
export const plural = (n: string) => n.replace(/y$/, 'ie') + 's';
export { ENTRANCES };
