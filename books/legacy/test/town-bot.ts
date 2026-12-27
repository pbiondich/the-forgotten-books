// What the player who never tires (bot.ts) does in a town: goes about on foot to the counters it has something to do at, and now and then takes to crime.
import type { Game } from '../src/game.ts'; import { PACK } from '../src/pack.ts'; import { TOWNS } from '../src/pack/town.ts'; import { COUNTER } from '../src/town/counter.ts'; import { groundOf, swapRoof, tileOf } from '../src/town/ground.ts'; import { TREAD, tryStep, under } from '../src/guards.ts'; import { ITEM, type Dir, type State, type TownVisit } from '../src/state.ts'; import type { Answer, Question } from '../src/turn.ts'; 

type Wanted = (tile: number, x: number, y: number, v: TownVisit) => boolean;
/** The way on foot to a square where the highest tile is what is wanted, through the doors, whose roofs come off as they do in the game; or out of the town if
 *  that is null. Guards are gone round as they stand. Null if there is none. */
export function routeIn(from: TownVisit, wanted: Wanted | null, avoid = true): Dir[] | null {
  interface At { x: number; y: number; v: TownVisit; back: number; way: Dir } const copy = (v: TownVisit): TownVisit => ({ ...v, changed: { ...v.changed }, behind: { ...v.behind }, opened: [...v.opened], lifted: [...v.lifted] }), key = (x: number, y: number, v: TownVisit) => `${x},${y},${+v.indoors},${v.lifted.join('.')}`;
  const list: At[] = [{ x: from.x, y: from.y, v: copy(from), back: -1, way: 0 }], seen = new Set([key(from.x, from.y, from)]), trail = (i: number, last: Dir[]) => { const out = last; for (; list[i].back >= 0; i = list[i].back) out.unshift(list[i].way); return out; };
  for (let i = 0; i < list.length && i < 60000; i++) { const s = list[i], g = groundOf(s.v); if (wanted?.(under(g, s.x, s.y), s.x, s.y, s.v)) return trail(i, []);
    for (const way of [0, 1, 2, 3] as Dir[]) {
      const t = tryStep(g, avoid ? from.guards : [], avoid ? from.acting : 0, s.x, s.y, way); if (t.tread === TREAD.out) { if (!wanted) return trail(i, [way]); continue; } if (t.tread !== TREAD.fine) continue;
      let v = s.v; if (t.floor && (t.floor === 1) !== v.indoors) { v = copy(v); v.indoors = t.floor === 1; swapRoof(v, t.x, t.y, v.indoors && v.alarm); } const k = key(t.x, t.y, v); if (seen.has(k)) continue; seen.add(k); list.push({ x: t.x, y: t.y, v, back: i, way });
    } }
  return null;
}

const C = COUNTER, at = (s: State, tile: number) => under(groundOf(s.town!), s.town!.x, s.town!.y) === tile;
/** An errand: the counter, whether there is reason to go, and whether to speak or to rob there. */
export interface Errand { tile: number; why: (s: State) => boolean; times?: number /* how often in one visit; once if it is not said */ }
const ERRANDS: Errand[] = [
  { tile: C.lender, why: (s) => (s.dealings.loan > 0 ? s.hero.gold > 60 : s.hero.gold < 40 && s.hero.food < 60) }, { tile: C.healer, why: (s) => s.hero.gold > 80 && (s.hero.hp < s.hero.maxHp * 0.7 || s.story.exhibits[4] > 0) },
  { tile: C.buyback, why: (s) => s.arms.filter((a, i) => a.kind && s.weapon.slot !== i && s.armor.slot !== i).length > 1 }, { tile: C.food, why: (s) => s.dealings.mailTo === s.town!.id || (s.hero.gold > 10 && s.hero.food < 160) || (s.dealings.mailTo === null && s.hero.gold > 1) },
  { tile: C.weapons, why: (s) => s.hero.gold > 60 }, { tile: C.armor, why: (s) => s.hero.gold > 60 }, { tile: C.travel, why: (s) => s.hero.gold > 120 && !s.items[ITEM.climbingGear] }, { tile: C.magic, why: (s) => s.hero.gold > 300 },
  { tile: C.fortune, why: (s) => s.hero.gold > 30 }, { tile: C.bank, why: (s) => s.hero.gold > 200 || s.hero.bank > 0 },
];
/** Whether a merchant can be struck from here, and which way. */
const merchantBeside = (v: TownVisit, x: number, y: number): Dir | null => { const is = (a: number, b: number) => { const c = tileOf(v, a, b); return c >= 0xb2 && c < 0xc0; }; return is(x, y - 1) || is(x + 1, y - 1) ? 0 : is(x + 2, y) || is(x + 2, y + 1) ? 1 : is(x, y + 2) || is(x + 1, y + 2) ? 2 : x > 0 && (is(x - 1, y) || is(x - 1, y + 1)) ? 3 : null; };
/** What the bot does in one town, from coming to going. It does not gamble or train; the one that follows the story does (campaign.ts). */
export class Townsman {
  tally = { counters: 0, robbed: 0, killed: 0, jailed: 0, fled: 0 }; g: Game; protected done = new Set<number>(); private times = new Map<Errand, number>(); private errand: Errand | null = null; errands = ERRANDS; private path: Dir[] = []; private goal = -1; private rogue: boolean; private tried = 0;
  /** `rogue`: kills the merchant at the first counter, and robs what it can on the way out. */
  constructor(g: Game, rogue: boolean) { this.g = g; this.rogue = rogue; }
  /** Whether he stands at that counter. */
  protected stands(tile: number) { return at(this.g.s, tile); }
  /** One call. False if it did not know what to do. */
  tick(): boolean {
    const g = this.g, s = g.s, v = s.town!; if (++this.tried > 1500) return g.do('leave');
    if (at(s, C.jailer) && v.cell) { this.path = []; this.goal = -1; this.tally.jailed++; return g.do('speak'); }
    if (s.hero.hp < s.hero.maxHp / 2 && s.items[ITEM.herbs]) return s.held === ITEM.herbs ? g.do('use') : g.do('hold', ITEM.herbs);
    if (v.alarm || this.rogue) return this.crime();
    if (this.goal >= 0 && at(s, this.goal)) { const e = this.errand!, n = (this.times.get(e) ?? 0) + 1; this.times.set(e, n); this.goal = -1; this.path = []; this.tally.counters++; return g.do('speak'); }
    if (this.goal < 0) { const e = this.errands.find((e) => !this.done.has(e.tile) && (this.times.get(e) ?? 0) < (e.times ?? 1) && e.why(s) && TOWNS[v.id].houses.some((h) => h.inside.includes(e.tile))); if (!e) return g.do('leave'); this.errand = e; this.goal = e.tile; this.path = []; }
    return this.walk((t) => t === this.goal, () => { this.done.add(this.goal); this.goal = -1; });
  }
  /** Along the path, found anew when somebody stands in it. */
  private walk(wanted: Wanted | null, lost: () => void): boolean {
    const g = this.g, v = g.s.town!; if (!this.path.length) { const p = routeIn(v, wanted) ?? routeIn(v, wanted, false); if (!p) { lost(); return g.pass(); } this.path = p; }
    const x = v.x, y = v.y, way = this.path.shift()!; g.move(way); if (g.s.town && v.x === x && v.y === y) { this.path = []; if (v.alarm) return g.do('fight', way); } return true;
  }
  private crime(): boolean {
    const g = this.g, s = g.s, v = s.town!, tile = under(groundOf(v), v.x, v.y), till = (Object.values(C) as number[]).includes(tile) && !this.done.has(1000 + tile), beside = ([0, 1, 2, 3] as Dir[]).find((w) => { const t = tryStep(groundOf(v), v.guards, v.acting, v.x, v.y, w); return t.tread === TREAD.guard; });
    if (till && tile !== C.jailer && (v.alarm || v.theft > 0 || (this.tally.killed && (tile === C.bank || tile === C.mint)))) { this.done.add(1000 + tile); this.tally.robbed++; this.path = []; return g.do('rob'); }
    if (!v.alarm && !v.theft && this.tally.killed < 3) { const way = merchantBeside(v, v.x, v.y); if (way !== null) { this.tally.killed++; this.path = []; return g.do('fight', way); } if (!this.done.has(999)) return this.walk((_t, x, y, v) => merchantBeside(v, x, y) !== null, () => { this.done.add(999); }); }
    if (v.alarm && beside !== undefined && this.tried % 3) return g.do('fight', beside); const loot = [C.bank, C.mint, C.food, C.weapons, C.armor].find((t) => !this.done.has(1000 + t) && TOWNS[v.id].houses.some((h) => h.inside.includes(t)));
    if (loot !== undefined && s.hero.hp > s.hero.maxHp / 3 && this.tried < 600) { if (this.goal !== loot) { this.goal = loot; this.path = []; } return this.walk((t) => t === loot, () => { this.done.add(1000 + loot); }); }
    if (this.goal !== -2) { this.goal = -2; this.path = []; } this.tally.fled++; return this.walk(null, () => {});
  }
  /** An answer to a question of the town's, or null if it is not one. */
  answer(q: Question): Answer | null {
    const s = this.g.s, h = s.hero, gold = h.gold; if (!q.id.startsWith('town.')) return null; const most = q.ask === 'amount' ? q.most : 0, best = (kinds: number[]) => Math.max(0, ...kinds.map((i) => s.arms[i].kind));
    switch (q.id) {
      case 'town.mostFood': return Math.min(most, Math.max(1, Math.min(120, Math.floor(gold / 2)))); case 'town.depositHowMuch': return Math.max(0, Math.min(most, Math.floor(gold - 100))); case 'town.withdrawHowMuch': return gold < 100 ? Math.min(most, 100) : 0; case 'town.borrowHowMuch': return Math.min(most, 100);
      case 'town.payHowMuch': case 'town.payAtLeast': return Math.min(Math.floor(gold), s.dealings.loan); case 'town.howMany': return Math.min(most, 3); case 'town.earnGold': case 'town.letYouOut': return true; case 'town.readFortune': return true;
      case 'town.museumCoin': return gold >= Number(/\d+/.exec(q.text)![0]); case 'town.wantRaft': case 'town.playSome': case 'town.sessionCost': return false; case 'town.howAbout': return true; case 'town.payExactly': case 'town.finalOffer': return true;
      case 'town.offer': return this.tried++ % 3 === 0; case 'town.sellFor': return Math.floor(Number(/\d+/.exec(this.last)?.[0] ?? 40) * 1.6) + 1; case 'town.select': return s.arms.slice(0, 5).filter((a) => a.kind).length > 1 ? 1 : 2;
      case 'town.weapons': case 'town.armor': return 2; case 'town.whichMagic': return 11;
    }
    if (q.ask === 'pick' && q.id.startsWith('town.whatSell')) return q.choices.find((c) => c.id >= 0 && s.weapon.slot !== c.id && s.armor.slot !== c.id)?.id ?? -1;
    if (q.ask === 'pick' && q.id === 'town.makeChoice') {
      const pay = q.choices.filter((c) => c.price !== undefined), rob = this.g.s.town!.alarm || this.g.s.town!.theft > 0; if (at(s, C.bank)) return gold > 200 ? 1 : gold < 50 && h.bank > 0 ? 2 : 3; if (at(s, C.healer)) return s.story.exhibits[4] && gold > 300 ? 2 : 1;
      if (at(s, C.magic)) return gold > 2000 ? 5 : 2; const armor = at(s, C.armor), have = best(armor ? [5, 6, 7] : [0, 1, 2, 3, 4]), c = pay.find((c) => rob || (c.price! < gold * 0.7 && PACK.arms.findIndex((a) => c.label.endsWith(a)) > have)); return c?.id ?? 0;
    }
    return q.ask === 'yes' ? q.usual : q.ask === 'pick' ? q.usual : q.ask === 'way' ? 0 : 0;
  }
  /** The shop's last offer. */
  last = '';
}
