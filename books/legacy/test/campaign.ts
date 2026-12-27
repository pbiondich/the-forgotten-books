// A whole game, from a new hero to the ending. The bot of bot.ts walks the open country and the museum by the real rules; here it learns what to do next in the story, and what to
// ask for in the places that are only stood in for (stand-ins.ts). When one of them is ported, its part here goes and the bot learns to walk there.
import type { Game } from '../src/game.ts'; import { PACK } from '../src/pack.ts'; import { EXHIBIT, ITEM, type Dir, type Spot } from '../src/state.ts'; import type { Event } from '../src/events.ts';
import { Bot, coinOf, route, townsOnFoot } from './bot.ts'; import { COUNTER, counters, doorOf } from './stand-ins.ts';

const MUSEUM: Spot = { x: 178, y: 106 }, CASTLE: Spot = { x: 136, y: 136 }, FORTRESS: Spot = { x: 166, y: 76 }, PEGASUS: Spot = { x: 175, y: 76 }, LAIR: Spot = { x: 72, y: 70 }, GATE: Spot = { x: 166, y: 98 }, HOLLOW = doorOf(11), RAFTS = 2;
/** What of the game was real, counted: for the report of a run. `calls` is how many calls and answers were made in each place, `atTables` how many of those in a contest. */
export interface Played { contests: Record<string, number>; story: string[]; standIn: string[]; calls: Record<string, number>; atTables: number }

export class Campaign extends Bot {
  record: Played = { contests: {}, story: [], standIn: [], calls: {}, atTables: 0 }; private round_: Spot[] = townsOnFoot(); private asked_ = new Set<number>(); private sat = 0;
  constructor(g: Game) { super(g, []); }
  override tick(): boolean { const s = this.g.s, p = s.place; if (s.table) this.record.atTables++; this.record.calls[p] = (this.record.calls[p] ?? 0) + 1; return super.tick(); }
  protected override note(e: Event) {
    super.note(e); if (['entered', 'fell', 'packs'].includes(e.e) || (e.e === 'moved' && e.how !== 'step')) this.set_ = null; if (e.e === 'game' && e.on) this.record.contests[e.game] = (this.record.contests[e.game] ?? 0) + 1; if (e.e === 'entered') { this.asked_.clear(); if (e.place !== 'museum' && e.place !== 'overworld') this.record.standIn.push(`${e.place}${e.which}`); }
    if (e.e === 'scene' && ['guardians', 'wizard', 'baron', 'casandra', 'ending'].includes(e.id)) this.record.story.push(e.id);
  }
  // ---- where to ----
  /** Something to bring to the museum: a coin with a use, or what the Caretaker or the fountain waits for. */
  private get homeward(): boolean {
    const s = this.g.s, it = s.items, y = s.story; if ((it[ITEM.compendium] && y.guardians > 3) || y.exhibits[EXHIBIT.artifact] > 0) return true; if (it[ITEM.crown] && it[ITEM.sceptor]) return true; if (it[ITEM.tulip] && it[ITEM.jadeCoin]) return true; if (it[ITEM.crown] && !y.accepted) return true;
    if (it.join() === this.left_) return false; // what he has now did not help him the last time
    for (const d of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]) if (it[coinOf(d)] && this.wants(d) && y.exhibits[d] >= 0) return true; return s.turns > this.lastTalk + 2500;
  }
  private lastTalk = 0; private left_ = '';
  protected override wants(d: number): boolean {
    const s = this.g.s, y = s.story; if (d === EXHIBIT.pegasus) return y.guardians === 3 && !s.items[ITEM.compendium]; if (d === EXHIBIT.pirates) return (!y.learned[d] && s.hero.gold >= 400 && s.items[ITEM.climbingGear] > 0) || y.guardians === 1; /* the Lair lies behind the sea and among mountains */ if (d === EXHIBIT.knights || d === EXHIBIT.jewels) return !y.learned[d];
    if (d === EXHIBIT.fountain) return y.exhibits[d] === 0 || s.items[ITEM.tulip] > 0; return super.wants(d);
  }
  /** Thought over again only when something has changed, because it takes looking for ways over the whole map. */
  private set_: Spot | null = null;
  protected override get goal(): Spot { return (this.set_ ??= this.next()); }
  private next(): Spot {
    const s = this.g.s, y = s.story, r = s.road, it = s.items; if (r.land === 1) return !y.learned[EXHIBIT.pirates] ? (route(r, LAIR, it[ITEM.climbingGear] > 0) ? LAIR : s.hero.gold < 300 ? GATE : HOLLOW) : y.guardians === 1 ? HOLLOW : GATE; if (r.land === 2) return it[ITEM.compendium] ? PEGASUS : FORTRESS;
    if (this.homeward) return MUSEUM; const castle = (!it[ITEM.tulip] && y.exhibits[EXHIBIT.fountain] > 0 && !y.learned[EXHIBIT.fountain]) || (y.accepted && !it[ITEM.sceptor] && !it[ITEM.magicIce]) || (s.hero.strength > 25 && y.guardians === 0);
    if (castle && s.hero.food > 40) { if (route(r, CASTLE, it[ITEM.climbingGear] > 0)) return CASTLE; return s.hero.gold > 400 || it[ITEM.tulip] ? doorOf(RAFTS) : this.nextTown; } return this.nextTown;
  }
  private get nextTown(): Spot { return this.round_[0]; }

  /** Going in again where he has just come out: a step away first, any that can be taken. */
  private aside = 0;
  protected override road() {
    const s = this.g.s, r = s.road, goal = this.goal; if (!r.meeting && s.items[ITEM.climbingGear] && s.held !== ITEM.climbingGear && !(s.hero.hp < s.hero.maxHp / 2 && s.items[ITEM.herbs])) { this.g.do('hold', ITEM.climbingGear); return; } // it helps only in the hand
    if (!r.meeting && r.x === goal.x && r.y === goal.y) { this.path = []; this.g.move((this.aside++ & 3) as Dir); return; } super.road();
  }

  // ---- what to do there ----
  protected override play() {
    const g = this.g, s = g.s; if (s.over || s.place === 'museum') { this.lastTalk = Math.max(this.lastTalk, s.turns); this.left_ = s.items.join(); return super.play(); } if (s.place === 'overworld') return super.play();
    if (s.place === 'fortress') return void g.do('take'); if (s.place === 'dungeon') return void g.do('climb'); if (s.place === 'castle') return this.castle(); this.town();
  }
  private once(id: number) { if (this.asked_.has(id)) return false; this.asked_.add(id); return true; }
  private castle() {
    const g = this.g, s = g.s, y = s.story; if (this.once(0)) { g.do('speak', 0); return; } if (s.hero.strength > 25 && y.guardians === 0 && this.once(204)) { g.do('speak', 204); return; } if (!y.casandra && this.once(211)) { g.do('speak', 211); return; } if (!y.potion && s.hero.gold > 3500 && this.once(210)) { g.do('speak', 210); return; } g.do('leave');
  }
  private town() {
    const g = this.g, s = g.s, h = s.hero, here = this.round_.findIndex((t) => t.x === PACK.townSquares[s.town!.id][0] && t.y === PACK.townSquares[s.town!.id][1]); if (here >= 0) this.round_.push(...this.round_.splice(here, 1)); const has = counters(g), weapon = s.town!.id === 2 || s.town!.id === 9, mark = weapon ? s.dealings.agilityTraining : s.dealings.enduranceTraining, wants: [number, boolean][] = [
      // First what keeps him alive, then the tables: he lives by them, as a good hand at Flip-Flop could, and learns to fight at the schools.
      [COUNTER.guardians, true], [COUNTER.food, h.food < 40], [COUNTER.flipflop, h.gold >= 10 && h.gold < 4000], [COUNTER.blackjack, h.gold >= 20 && h.gold < 4000 && this.sat++ % 5 === 0], [COUNTER.school, h.gold > 150 && mark < 14], [COUNTER.arms, true], [COUNTER.cure, h.hp < h.maxHp * 0.8 || !s.items[ITEM.herbs]],
      [COUNTER.gear, !s.items[ITEM.climbingGear]], [COUNTER.raft, h.gold >= 298 && !route(s.road, s.road.land ? LAIR : CASTLE, s.items[ITEM.climbingGear] > 0)], [COUNTER.coin, true]];
    for (const [c, now] of wants) if (now && has.includes(c) && this.once(c)) { this.purse = { bet: Math.min(500, Math.max(5, Math.floor(h.gold / 6))), came: h.gold, games: c === COUNTER.school ? 2 : c === COUNTER.blackjack ? 4 : 40, ...(c === COUNTER.flipflop && { goal: 650 }) }; g.do('speak', c); return; }
    g.do('leave');
  }
}
