// What the page has shown so far. The rules settle a whole turn at once, so `g.s` is always ahead of the picture; this follows behind, event by event, and is
// what a look draws from. When everything has been shown the two agree (`agrees`; test/page-seen.test.ts plays whole games and asks after every turn).
//
// It reads events, the state and the maps, and never the inside of a module, so a place that is ported later is shown without a change here.
import { tableOf, type Table } from './table.ts';
import type { ArenaNow, BoardNow } from './boards.ts';
import type { Fight } from './fight.ts';
import type { Event } from '../src/events.ts';
import type { Game } from '../src/game.ts';
import { seaZone } from '../src/land.ts';
import { MAPS as DUNGEONS } from '../src/pack/dungeon.ts';
import { MAP as MUSEUM } from '../src/pack/museum.ts';
import { squares } from '../src/pack-from-data.ts';
import { TOWNS } from '../src/pack/town.ts';
import type { Changes, Dir, Hero, Place, Spot, State } from '../src/state.ts';
import castle1 from '../data/maps/castle-1.json' with { type: 'json' };
import castle2 from '../data/maps/castle-2.json' with { type: 'json' };
import fortress1 from '../data/maps/fortress-1.json' with { type: 'json' };
import fortress2 from '../data/maps/fortress-2.json' with { type: 'json' };

export type Water = 'calm' | 'storm' | 'outer';
/** Which way a figure looks: it walks north or south alike, and east or west. */
export interface Figure { x: number; y: number; face: Dir }
export interface Ground { width: number; height: number; tiles: Uint8Array; outside: number; kind: 'town' | 'castle' | 'fortress' }
export interface Card { kind: number; from: Dir | null }
const LAID = { castle: [castle1, castle2], fortress: [fortress1, fortress2] }, maps = new Map<string, { width: number; height: number; tiles: Uint8Array }>();
function keep(place: 'castle' | 'fortress', floor: 1 | 2) { const k = place + floor, had = maps.get(k); if (had) return had; const rows = LAID[place][floor - 1].rows as string[], m = { width: rows[0].length / 2, height: rows.length, tiles: squares(rows) }; maps.set(k, m); return m; }
const lay = (tiles: Uint8Array, changed: Changes) => { const t = tiles.slice(); for (const [c, v] of Object.entries(changed)) t[+c] = v; return t; };

export class Seen {
  place: Place = 'museum'; land = 0; hero: Hero; level = 0; you: Figure = { x: 0, y: 0, face: 2 };
  /** Outdoors. */ aboard = false; flying = false; rafts: (Spot | null)[] = []; water: Water = 'calm'; card: Card | null = null; /** The picture has drawn near for a fight. */ fight: Fight | null = null; /** What lies on a gaming table. */ table: Table | null = null; /** How the two games played by hand stand at this moment; page/contest.ts puts it here. */ board: BoardNow | null = null; arena: ArenaNow | null = null; /** Which of the ending's five pictures hangs before you. */ ending: number | null = null; name = '';
  /** In a town, the castle or the fortress. */ which = 0; ground: Ground | null = null; guards: Figure[] = []; alarm = false; siren = 0; guise: 'none' | 'invisible' | 'uniform' = 'none';
  /** In the first person: the map of the museum, or of the level of the dungeon. */ corridor: Uint8Array = MUSEUM; floor = 1; beasts: ({ x: number; y: number; kind: number } | null)[] = []; dim = false;
  /** The display whose plaque is before you, and what is behind the glass once it opens. */ plaque: number | null = null; open: { display: number; second: boolean } | null = null;
  constructor(s: State) { this.hero = { ...s.hero }; this.all(s); }
  /** Everything as the state has it now. */
  all(s: State) {
    this.ending = s.over === 'won' ? (this.ending ?? 5) : null; this.hero = { ...s.hero }; this.name = s.name; this.table = tableOf(s); this.place = s.place; this.land = s.road.land; const [v, m, d, c] = [s.town, s.museum, s.dungeon, s.castle], face = this.you.face; this.card = null; this.fight = null; this.plaque = null; this.open = null; this.guards = []; this.alarm = false; this.beasts = []; this.ground = null; this.dim = false; this.siren = 0; this.guise = 'none';
    switch (s.place) {
      case 'overworld': { const r = s.road; this.you = { x: r.x, y: r.y, face }; this.aboard = r.aboard; this.rafts = r.rafts.map((p) => p && { ...p }); this.look(s); const q = r.meeting; if (q && q.stage !== 'coming') this.card = { kind: q.kind, from: q.from }; break; }
      case 'town': if (v) { this.which = v.id; this.you = { x: v.x, y: v.y, face }; const t = TOWNS[v.id]; this.ground = { kind: 'town', width: 80, height: 40, tiles: lay(t.tiles, v.changed), outside: t.outside }; this.guards = v.guards.map((o, i) => (i < v.acting ? { x: o.x, y: o.y, face: 2 as Dir } : { x: 255, y: 255, face: 2 as Dir })); this.alarm = v.alarm; } break;
      case 'castle': case 'fortress': if (c) { const k = keep(s.place, c.floor); this.floor = c.floor; this.you = { x: c.x, y: c.y, face }; this.ground = { kind: s.place, width: k.width, height: k.height, tiles: lay(k.tiles, c.changed), outside: beyond(s.place, c.floor, c) }; this.guards = c.guards.map((o) => ({ x: o.x, y: o.y, face: 2 })); this.alarm = c.alarm; this.siren = c.alarmLevel; this.guise = c.guise; } break;
      case 'museum': this.you = { x: m.x, y: m.y, face: m.facing }; this.corridor = lay(MUSEUM, m.changed); this.dim = m.dim; if (m.close) { this.plaque = m.display; this.open = { display: m.display, second: secondOf(s, m.display) }; } break;
      case 'dungeon': if (d) { this.which = d.id; this.floor = d.level; this.you = { x: d.x, y: d.y, face: d.facing }; this.corridor = lay(DUNGEONS[d.id - 1], d.changed); this.beasts = d.beasts.map((b) => b && { x: b.x, y: b.y, kind: b.kind }); } break;
    }
  }
  /** The end of a turn: whatever was missed is put right, but the plaque before you stays. Only the page knows that one is up; the state knows what is behind the glass. */
  settle(s: State) { const { x, y, face } = this.you, guards = this.guards, town = this.place, up = this.place === 'museum' ? this.plaque : null, f = this.fight; this.all(s); if (this.place === town) this.guards.forEach((o, i) => { const q = guards[i]; if (q) o.face = this.alarm && q.x === o.x && q.y === o.y && o.x < 250 ? facing(o, this.you) : q.face; }); if (this.card && f && s.road.meeting) this.fight = { ...f, count: s.road.meeting.count }; if (up !== null && s.place === 'museum' && this.you.x === x && this.you.y === y && this.you.face === face) this.plaque = up; }
  /** One thing that happened. */
  apply(e: Event, g: Game) {
    const s = g.s, y = this.you;
    switch (e.e) {
      case 'change': this.hero[e.what] = e.now; break;
      case 'entered': this.place = e.place; this.fight = null; if (e.place === s.place) { this.all(s); this.start(e.place, s); } else this.ground = null; break;
      case 'moved': {
        if (e.how === 'step' && (e.x !== y.x || e.y !== y.y) && this.above) y.face = wayTo(y, e); y.x = e.x; y.y = e.y; this.plaque = this.open = null; if (this.place !== 'overworld') break;
        this.land = s.road.land; this.rafts = s.road.rafts.map((p) => p && { ...p }); if (e.how === 'aboard') this.aboard = true; if (e.how === 'ashore' || e.how === 'put' || e.how === 'flight') this.aboard = false; this.look(s); break;
      }
      case 'turned': y.face = e.facing as Dir; this.plaque = this.open = null; break;
      case 'met': this.card = { kind: e.kind, from: e.from as Dir | null }; break;
      case 'parted': this.card = this.fight = null; break;
      case 'walks': { const o = this.place === 'dungeon' ? null : this.guards[e.at], b = this.beasts[e.at]; if (o) { o.face = wayTo(o, e); o.x = e.x; o.y = e.y; } if (this.place === 'dungeon' && b) { b.x = e.x; b.y = e.y; } break; }
      case 'arrives': if (this.place === 'dungeon') { const b = s.dungeon?.beasts[e.at]; this.beasts[e.at] = { x: e.x, y: e.y, kind: b?.kind ?? 0 }; } else this.guards[e.at] = { x: e.x, y: e.y, face: 2 }; break;
      case 'slain': case 'vanished': if (this.fight && this.fight.count > 1) this.fight.count--; if (this.place === 'dungeon') this.beasts[e.at] = null; else if (this.place !== 'overworld' && this.guards[e.at]) this.guards[e.at].x = this.guards[e.at].y = 255; break;
      case 'alarm': this.alarm = e.on; if (e.on) for (const o of this.guards) if (o.x < 250) o.face = facing(o, y); break; // all of them turn at once (docs/distinctives.md, 3)
      case 'roof': case 'altered': { const at = this.place === 'museum' ? s.museum.changed : this.place === 'dungeon' ? s.dungeon?.changed : this.place === 'town' ? s.town?.changed : s.castle?.changed, tiles = this.place === 'museum' || this.place === 'dungeon' ? this.corridor : this.ground?.tiles; const told = (e as { tiles?: number[] }).tiles; /* the castle says what each becomes, because some change again in the same turn */ if (tiles && at) e.cells.forEach((c, i) => { tiles[c] = told?.[i] ?? at[c] ?? this.base(c); }); break; }
      case 'light': this.dim = e.dim; break;
      case 'plaque': this.plaque = e.display; if (this.open?.display !== e.display) this.open = null; break; // read once more while the case stands open: nothing says so again, and it stays open
      case 'case': if (e.open) { this.plaque = e.display; this.open = { display: e.display, second: e.second }; } else this.plaque = this.open = null; break;
      case 'floor': this.floor = e.floor; if (this.ground && s.castle && (this.place === 'castle' || this.place === 'fortress')) this.all(s); break;
      default: this.more(e as { e: string } & Record<string, any>, s.table); break;
    }
  }
  /** How the water is about a raft: the original makes it quicker and fuller of light as the storm rises. */
  private look(s: State) { this.water = this.aboard ? (['calm', 'storm', 'outer'] as const)[seaZone(s.road.land, this.you.x, this.you.y)] : 'calm'; }
  /** Things that places not ported yet will tell; by name, so that this file needs no change when they come. */
  private more(e: { e: string } & Record<string, any>, now: Table | null) { const t = this.table; if (e.e === 'game') this.table = e.on ? BEGINS[e.game as Table['game']]() : null; if (e.e === 'wave' && t?.game === 'stadium') Object.assign(t, { level: e.level, wave: e.wave, hits: e.hits });
    if (e.e === 'card' && e.card === null && t?.game === 'blackjack') { t.hero = []; t.dealer = []; } /* a card that lies face down is the first of a new hand */ if (e.e === 'card' && t?.game === 'blackjack') (e.to === 'hero' ? t.hero : t.dealer)[e.place] = e.card; if (e.e === 'dice' && t?.game === 'stones') { if (!e.dealer) t.bid = null; t.hero = [...e.hero]; t.dealer = e.dealer ? [...e.dealer] : Array.from({ length: now?.game === 'stones' ? now.dealer.length : 5 }, () => null); /* how many he has left is not told */ } if (e.e === 'bid' && t?.game === 'stones') t.bid = { by: e.by, count: e.count, value: e.value };
    if (e.e === 'scene' && /^ending\d$/.test(e.id)) this.ending = +e.id.slice(6); if (e.e === 'guise') this.guise = e.guise; if (e.e === 'siren') this.siren = e.level; if (e.e === 'beyond' && this.ground) this.ground.outside = e.tile; }
  /** A visit begins as the map has it: what else the same turn does there is told after `entered`. */
  private start(p: Place, s: State) { if (p === 'overworld') this.card = null; if (p === 'dungeon') this.beasts = this.beasts.map(() => null); }
  private base(c: number) { return this.place === 'museum' ? MUSEUM[c] : this.place === 'dungeon' ? DUNGEONS[this.which - 1][c] : this.place === 'town' ? TOWNS[this.which].tiles[c] : keep(this.place as 'castle' | 'fortress', this.floor as 1 | 2).tiles[c]; }
  /** Seen from above, as against through the hero's eyes. */
  get above() { return this.place !== 'museum' && this.place !== 'dungeon'; }
  /** Whether this is what the state says too. Which way figures look is the page's own. */
  agrees(s: State): string[] {
    const other = new Seen(s), out: string[] = [], same = (k: string, a: unknown, b: unknown) => { const [x, y] = [JSON.stringify(a), JSON.stringify(b)]; if (x !== y) out.push(`${k}: ${x?.slice(0, 90)} shown, ${y?.slice(0, 90)} so`); }, bare = (l: Figure[]) => l.map((o) => [o.x, o.y]);
    same('place', this.place, other.place); same('you', [this.you.x, this.you.y], [other.you.x, other.you.y]); same('hero', this.hero, other.hero); same('card', this.card, other.card); same('guards', bare(this.guards), bare(other.guards)); same('beasts', this.beasts, other.beasts); same('alarm', this.alarm, other.alarm); same('dim', this.dim, other.dim); same('open', this.open, other.open);
    if (!this.above) { same('facing', this.you.face, other.you.face); if (this.corridor.some((t, i) => t !== other.corridor[i])) out.push('the corridor'); } if (this.ground?.tiles.some((t, i) => t !== other.ground?.tiles[i])) out.push('the ground'); if (this.place === 'overworld') { same('rafts', this.rafts, other.rafts); same('aboard', this.aboard, other.aboard); } return out;
  }
}
/** How a table looks as you sit down, before the rules have laid anything on it. */
const BEGINS: Record<Table['game'], () => Table> = { blackjack: () => ({ game: 'blackjack', bet: 0, hero: [], dealer: [] }), stones: () => ({ game: 'stones', hero: [], dealer: [], bid: null }), flipflop: () => ({ game: 'flipflop', bet: 0, red: true, bucket: 1, seed: 1, bumpers: 0xffffffff, since: 0, interval: 0 }), stadium: () => ({ game: 'stadium', school: 'armor', level: 0, wave: 0, hits: 0 }) };
/** Which way one looks from here to see somebody there. */
export const facing = (a: Spot, b: Spot): Dir => (Math.abs(b.x - a.x) > Math.abs(b.y - a.y) ? (b.x > a.x ? 1 : 3) : b.y < a.y ? 0 : 2);
const wayTo = (a: Spot, b: Spot): Dir => (b.x > a.x ? 1 : b.x < a.x ? 3 : b.y < a.y ? 0 : 2);
/** What the display holds: the staff and not the knife, the Compendium and not the bare pedestal. As src/museum.ts tells it when a case opens. */
const secondOf = (s: State, d: number) => (d === 0 ? s.story.exhibits[0] > 0 : d === 1 && s.story.exhibits[1] === -1);
const beyond = (p: Place, floor: number, c: object) => (c as { beyond?: number }).beyond ?? (p === 'castle' ? (floor === 1 ? 104 : 191) : 75);
