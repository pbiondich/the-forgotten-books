// A whole game, from a new hero to the ending. The bot of bot.ts walks the open country, the museum and the dungeons by the real rules, and town-bot.ts the streets; here they learn
// what to do next in the story, what to buy for it, and how to live by the tables; and castle-bot.ts goes to the castle and the fortress for it. Nothing is stood in for.
import type { Game } from '../src/game.ts'; import { EXHIBIT, ITEM, type Dir, type Spot, type State } from '../src/state.ts'; import type { Event } from '../src/events.ts'; import type { Answer, Question } from '../src/turn.ts'; import { COUNTER as C } from '../src/town/counter.ts'; import { PACK } from '../src/pack.ts';
import { Bot, coinOf, LAIR, route, townsOnFoot } from './bot.ts'; import { Townsman, type Errand } from './town-bot.ts'; import { Castellan, type Errands } from './castle-bot.ts'; import type { Purse } from './contest-player.ts';

const doorOf = (town: number): Spot => ({ x: PACK.townSquares[town][0], y: PACK.townSquares[town][1] });
const MUSEUM: Spot = { x: 178, y: 106 }, CASTLE: Spot = { x: 136, y: 136 }, FORTRESS: Spot = { x: 166, y: 76 }, PEGASUS: Spot = { x: 175, y: 76 }, GATE: Spot = { x: 166, y: 98 }, HOLLOW = doorOf(11), ALANVILLE = 2;
/** What of the game was played where, for the report of a run: how many calls and answers in each place, and how many of those at a table. */
export interface Played { contests: Record<string, number>; story: string[]; castles: string[]; calls: Record<string, number>; atTables: number }

/** How many herbs he wants before he goes below. */
const HERBS = [0, 8, 12, 14], FOR_THE_FORTRESS = 22; /* more than 24 the Compendium would only burn */
const best = (s: State, armor: boolean) => s.arms.reduce((b, a, i) => ((armor ? i > 4 : i < 5) && a.kind && (b < 0 || a.kind > s.arms[b].kind || (a.kind === s.arms[b].kind && a.quality > s.arms[b].quality)) ? i : b), -1);

/** Goes about a town for what the story needs next. Everything he pays for he has won, found or earned. */
class Shopper extends Townsman {
  private me: Campaign; private buying = 0;
  constructor(g: Game, me: Campaign) {
    super(g, false); this.me = me; const weapon = g.s.town!.id === 2 || g.s.town!.id === 9, it = () => this.g.s.items, mark = (s: State) => (weapon ? s.dealings.agilityTraining : s.dealings.enduranceTraining), eaten = (s: State) => s.story.exhibits[EXHIBIT.juton] > 0;
    this.errands = [
      { tile: C.healer, why: (s) => (s.story.guardians === 1 && s.town!.id === 11) || (s.story.guardians === 2 && s.items[ITEM.guardJewel] >= 4) }, { tile: C.food, why: (s) => s.hero.food < 70 || s.dealings.mailTo === s.town!.id },
      { tile: C.bank, why: (s) => s.hero.gold < 300 && s.hero.bank > 0 }, { tile: C.flipflop, why: (s) => s.hero.gold >= 8 && s.hero.gold < 5000, times: 2 }, { tile: C.blackjack, why: (s) => s.hero.gold > 40 && s.hero.gold < 5000 && this.me.fancy() }, { tile: C.school, why: (s) => s.hero.gold > 150 && mark(s) < 14 },
      { tile: C.armor, why: (s) => s.hero.gold > 60 }, { tile: C.weapons, why: (s) => s.hero.gold > 60 }, { tile: C.travel, why: (s) => (!s.items[ITEM.climbingGear] && s.hero.gold > 60) || this.me.wantsRaft(s), times: 2 },
      { tile: C.healer, why: (s) => s.hero.gold > 60 && s.hero.hp < s.hero.maxHp * 0.7 }, { tile: C.healer, why: (s) => eaten(s) && s.hero.gold > 200 && it()[ITEM.herbs] < this.me.herbs },
      { tile: C.magic, why: (s) => s.hero.gold > 700 && !!this.spell(s), times: 3 }, { tile: C.bank, why: (s) => s.hero.gold > 1500 }, { tile: C.food, why: () => this.me.shortOfCoins(), times: 6 }, // a merchant now and then has a coin to sell, to somebody who only looks
    ] satisfies Errand[];
  }
  /** What helps below, by its place in the shop's list: Befuddle 3, Psycho Strength 4, Kill Flash 5. */
  private spell(s: State): number { return s.items[ITEM.killFlash] < 3 ? 5 : s.items[ITEM.befuddle] < 3 ? 3 : s.items[ITEM.psychoStrength] < 3 ? 4 : 0; }
  override tick(): boolean { this.buying = 0; return super.tick(); }
  override answer(q: Question): Answer | null {
    const s = this.g.s, h = s.hero, gold = h.gold, most = q.ask === 'amount' ? q.most : 0, price = Number(/(\d+) gold/.exec(q.text)?.[1] ?? 0);
    switch (q.id) {
      case 'town.playSome': case 'town.sessionCost': return true; case 'town.readFortune': return false; case 'town.wantRaft': return this.me.wantsRaft(s) && gold >= price; case 'town.howAbout': return !s.items[ITEM.climbingGear] && gold >= price; case 'town.museumCoin': return gold >= price;
      case 'town.mostFood': return h.food >= 120 ? 0 : Math.min(most, Math.ceil(120 - h.food), Math.floor(gold * 0.5)); case 'town.depositHowMuch': return Math.min(most, Math.max(0, Math.floor(gold - 600))); case 'town.withdrawHowMuch': return Math.min(most, 1200);
      case 'town.howMany': return Math.max(1, Math.min(most, this.buying === C.healer ? this.me.herbs - s.items[ITEM.herbs] : 1));
      case 'town.makeChoice': if (q.ask !== 'pick') break; if (this.stands(C.bank)) return gold > 1500 ? 1 : 2; if (this.stands(C.magic)) return this.spell(s); // the Guardians let him through whatever he wants of the healer first
        if (this.stands(C.healer)) { this.buying = C.healer; const cost = (id: number) => q.choices.find((c) => c.id === id)?.price ?? 1e9; return h.hp < h.maxHp * 0.7 && gold >= cost(1) ? 1 : s.story.exhibits[EXHIBIT.juton] > 0 && gold >= cost(2) && s.items[ITEM.herbs] < this.me.herbs ? 2 : 0; }
    } return super.answer(q);
  }
}

export class Campaign extends Bot {
  record: Played = { contests: {}, story: [], castles: [], calls: {}, atTables: 0 }; private tour: Spot[] = townsOnFoot(); private sat = 0; private lastTalk = 0; private left_ = ''; private aside = 0; private poor = 0; private fell = 0;
  constructor(g: Game) { super(g, []); }
  override tick(): boolean { const s = this.g.s, p = s.place; if (this.townsman) this.townsman.g = this.g; if (s.table) this.record.atTables++; this.record.calls[p] = (this.record.calls[p] ?? 0) + 1; return super.tick(); }
  protected override note(e: Event) {
    super.note(e); if (['entered', 'fell', 'packs'].includes(e.e) || (e.e === 'moved' && e.how !== 'step')) this.set_ = null; if (e.e === 'fell' && e.how === 'died') this.fell++;
    if (e.e === 'game' && e.on) this.record.contests[e.game] = (this.record.contests[e.game] ?? 0) + 1; if (e.e === 'scene' && ['guardians', 'wizard', 'baron', 'casandra', 'ending'].includes(e.id)) this.record.story.push(e.id);
    if (e.e !== 'entered') return; if (e.place === 'castle' || e.place === 'fortress') this.record.castles.push(e.place);
    if (e.place === 'town') { this.townsman = new Shopper(this.g, this); const d = doorOf(e.which), i = this.tour.findIndex((t) => t.x === d.x && t.y === d.y); if (i >= 0) this.tour.push(...this.tour.splice(i, 1)); }
  }
  protected override answer(q: Question): Answer {
    if (q.id === 'town.playSome' || q.id === 'town.sessionCost') { const s = this.g.s, gold = s.hero.gold, limit = Math.min(2500, 800 + Math.floor(s.days / 500) * 500); this.purse = { bet: Math.max(5, Math.floor(gold / 6)), came: gold, games: q.id === 'town.sessionCost' ? 2 : 40, goal: Math.min(1000, limit * 0.7), limit } satisfies Purse; }
    return super.answer(q);
  }
  /** Flies to the fortress as soon as he can, with the herbs he happens to have. */
  careless = false;
  /** How many herbs he buys up to. */
  get herbs() { return this.g.s.story.guardians === 3 && !this.careless ? FOR_THE_FORTRESS : 16; }
  /** One time in four he feels like cards. */
  fancy() { return this.sat++ % 4 === 0; }
  wantsRaft(s: State) { return s.road.land ? !route(s.road, LAIR, true) && !s.story.learned[EXHIBIT.pirates] : s.town?.id === ALANVILLE && !route(s.road, CASTLE, true); }
  /** Whether there is a display that would do something for him, if he had the coin. */
  shortOfCoins() { const s = this.g.s; return s.hero.gold > 60 && [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13].some((d) => !s.items[coinOf(d)] && coinOf(d) - ITEM.jadeCoin <= s.story.coinStage && !s.story.learned[d]); }
  /** Fit to go below: herbs in the pack, and something in the hand. The first time it is enough to have been there. */
  private fit(dungeon: 1 | 2 | 3) { const s = this.g.s; return s.items[ITEM.herbs] >= HERBS[dungeon] && best(s, false) >= 0 && s.hero.hp > s.hero.maxHp / 2; }

  // ---- where to ----
  /** Something to bring to the museum: a coin with a use, or what the Caretaker or the fountain waits for. */
  private get homeward(): boolean {
    const s = this.g.s, it = s.items, y = s.story; if ((it[ITEM.compendium] && y.guardians > 3) || y.exhibits[EXHIBIT.artifact] > 0) return true; if (it[ITEM.crown] && it[ITEM.sceptor]) return true; if (it[ITEM.tulip] && it[ITEM.jadeCoin]) return true; if (it[ITEM.crown] && !y.accepted) return true;
    if (s.turns > this.lastTalk + 2500) return true; if (it.join() === this.left_) return false; // what he has now did not help him the last time
    return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].some((d) => it[coinOf(d)] && y.exhibits[d] >= 0 && this.wants(d));
  }
  protected override wants(d: number): boolean {
    const s = this.g.s, y = s.story; if (d === EXHIBIT.pegasus) return y.guardians === 3 && !s.items[ITEM.compendium] && (this.careless || (y.potion && s.items[ITEM.herbs] >= FOR_THE_FORTRESS - 2)) && s.hero.hp > s.hero.maxHp * 0.8;
    if (d === EXHIBIT.pirates) return y.guardians === 1 || (!y.learned[d] && s.items[ITEM.climbingGear] > 0 && s.hero.gold + s.hero.bank >= 400 && (!y.beenBelow || this.fit(1))); // the Lair lies behind the sea and among mountains
    if (d === EXHIBIT.knights) return !y.learned[d] && this.fit(2); if (d === EXHIBIT.jewels) return s.items[ITEM.guardJewel] < 4 && y.guardians === 2 && this.fit(3); if (d === EXHIBIT.fountain) return y.exhibits[d] === 0 || s.items[ITEM.tulip] > 0; return super.wants(d);
  }
  /** Thought over again only when something has changed, because it takes looking for ways over the whole map. */
  private set_: Spot | null = null;
  protected override get goal(): Spot { return (this.set_ ??= this.next()); }
  private next(): Spot {
    const s = this.g.s, y = s.story, r = s.road, it = s.items, gear = it[ITEM.climbingGear] > 0; if (r.land === 1) return y.guardians === 1 ? HOLLOW : y.learned[EXHIBIT.pirates] || this.tally.dungeons.at(-1) === 1 && this.back1 ? GATE : route(r, LAIR, gear) ? LAIR : s.hero.gold < 300 ? GATE : HOLLOW;
    if (r.land === 2) return it[ITEM.compendium] ? PEGASUS : FORTRESS; if (this.homeward) return MUSEUM;
    const castle = this.forCastle().chests.length + this.forCastle().people.length > 0 && s.hero.hp > s.hero.maxHp * 0.7 && (s.hero.level < 3 || it[ITEM.herbs] > 3 || this.poor++ > 40); // healed first, and not without herbs once he can have them
    if (castle && s.hero.food > 40) { if (route(r, CASTLE, gear)) return CASTLE; if (s.hero.gold > 400) return doorOf(ALANVILLE); } return this.tour[0];
  }
  /** He has been down the Lair on this journey, and has not come back with its treasure: home first. */
  private back1 = false;
  protected override road() {
    const s = this.g.s, r = s.road; if (r.land !== 1) this.back1 = false; if (!r.meeting && this.dress()) return; const goal = this.goal;
    if (!r.meeting && s.items[ITEM.climbingGear] && s.held !== ITEM.climbingGear && !(s.hero.hp < s.hero.maxHp / 2 && s.items[ITEM.herbs])) { this.g.do('hold', ITEM.climbingGear); return; } // it helps only in the hand
    if (!r.meeting && r.x === goal.x && r.y === goal.y) { this.path = []; this.g.move((this.aside++ & 3) as Dir); return; } super.road(); // in again where he has just come out: a step away first
  }
  /** Puts on the best he has. */
  private dress(): boolean { const s = this.g.s, a = best(s, true); return a >= 0 && s.armor.slot !== a && this.g.do('armor', a); }

  // ---- what to do there ----
  protected override play() {
    const g = this.g, s = g.s; if (s.over || s.place === 'museum') { this.lastTalk = Math.max(this.lastTalk, s.turns); this.left_ = s.items.join(); return super.play(); }
    if (this.castellan) this.castellan.g = g; if (s.place === 'dungeon') { this.back1 = true; if (this.dress()) return; } if (s.place === 'town' && !s.town!.alarm && this.dress()) return; super.play();
  }
  /** What he goes to the castle for now: the tulip for the fountain, the Sceptor for the Caretaker, the turquoise coin once he has the ice to get at it, and the Baron once he has the password. While he is
   *  there and strong enough, the gold on the ground floor and the two who help for the asking. */
  private forCastle(): Errands {
    const s = this.g.s, y = s.story, it = s.items, out: Errands = { chests: [], people: [] }, want = (c: number, when: boolean) => { if (when && s.chests[c] > 0) out.chests.push(c); };
    want(28, !it[ITEM.tulip] && y.exhibits[EXHIBIT.fountain] > 0 && !y.learned[EXHIBIT.fountain]); want(4, y.accepted && it[ITEM.ironKey] > 0 && !it[ITEM.sceptor] && !it[ITEM.magicIce]); want(41, it[ITEM.magicIce] > 0 && !it[ITEM.turquoiseCoin] && y.exhibits[EXHIBIT.guardian] === 0);
    for (const c of [34, 35, 36, 38, 39]) want(c, y.guardians === 3 && it[ITEM.magicIce] > 0 && s.hero.gold + s.hero.bank < 12000); // what the way to the fortress costs in herbs
    if (!y.potion && it[ITEM.magicIce] && s.hero.gold > 2600 && y.guardians > 1) out.people.push(210); if (s.hero.strength > 25 && y.guardians === 0 && it[ITEM.magicIce] && y.exhibits[EXHIBIT.guardian]) out.people.push(204); return out;
  }
  protected override castellanFor(): Castellan {
    const s = this.g.s, y = s.story, plan = this.forCastle(), strong = s.hero.hp > 600 && s.items[ITEM.herbs] > 3; if (strong) { plan.gold = s.chests.flatMap((c, i) => (c > 99 && (i < 28 || s.items[ITEM.magicIce]) ? [i] : [])); if (!y.casandra) plan.people.push(211); } if (!y.potion && s.items[ITEM.magicIce] && !plan.people.includes(210)) plan.people.push(210); return new Castellan(this.g, false, plan);
  }
}
