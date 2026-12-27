// A player who never tires: plays through the same calls a person has, one to a tick. It knows the maps, obeys every rule, spends only what
// it has, and can die. So far it plays the open country; each module that is ported adds what to do in its place (`play` below).
import type { Game } from '../src/game.ts'; import * as L from '../src/land.ts';
import { ITEM, type Dir, type Road, type Spot } from '../src/state.ts'; import type { Answer, Question } from '../src/turn.ts'; import type { Event } from '../src/events.ts'; import type { WordId } from '../src/words.ts'; import { Townsman } from './town-bot.ts';

export interface Tally { turns: number; deaths: number; faints: number; met: number; slain: number; deals: number; entered: string[]; starved: number; robbed: number }
const at = (p: Spot) => p.x * 256 + p.y;

export class Bot {
  g: Game; goals: Spot[]; tally: Tally = { turns: 0, deaths: 0, faints: 0, met: 0, slain: 0, deals: 0, entered: [], starved: 0, robbed: 0 }; done = ''; events: Event[] = [];
  /** One visit in so many is a crime. 0 is an honest life. */
  rogue = 0; crimes = { counters: 0, robbed: 0, killed: 0, jailed: 0, fled: 0 }; private townsman: Townsman | null = null; private visits = 0; private wary = false; // who has died does not begin the next visit with a crime, or would never get out of the first town
  private path: Leg[] = []; private blows = 0; private starving = false;
  /** `goals` are doors to go in at, in turn. */
  constructor(g: Game, goals: Spot[]) { this.g = g; this.goals = [...goals]; }

  /** One call, or one answer. False when there is nothing left to do. */
  tick(): boolean {
    const g = this.g; if (this.done) return false; if (g.question) { if (!g.answer(this.answer(g.question))) throw new Error(`no answer to ${g.question.id}`); } else { this.tally.turns++; this.play(); }
    for (const e of g.take()) this.note(e); return !this.done;
  }
  private note(e: Event) {
    const t = this.tally; if (e.e === 'change' && e.what === 'food') this.starving = e.now <= 0; this.events.push(e); if (this.events.length > 40) this.events.shift();
    if (e.e === 'fell') { if (e.how === 'died') { t.deaths++; this.wary = true; if (this.starving) t.starved++; } else t.faints++; this.path = []; } if (e.e === 'met') t.met++; if (e.e === 'slain') t.slain++; if (e.e === 'parted' && e.why === 'dealt') t.deals++; if (e.e === 'scene' && e.id === 'ambush') t.robbed++; if (e.e === 'entered') { const w = this.townsman; if (w) { for (const k of Object.keys(w.tally) as (keyof typeof w.tally)[]) this.crimes[k] += w.tally[k]; } this.townsman = null; if (e.place !== 'overworld') t.entered.push(e.place + e.which); if (e.place === 'town') { this.townsman = new Townsman(this.g, this.rogue > 0 && ++this.visits % this.rogue === 0 && !this.wary); this.wary = false; } } if (e.e === 'say' && e.id === 'town.latestOffer' && this.townsman) this.townsman.last = e.text; if (e.e === 'moved' && e.how === 'put') this.path = [];
  }

  private play() { const g = this.g; if (g.s.place === 'town' && g.s.town) { this.townsman ??= new Townsman(g, false); this.townsman.g = g; this.townsman.tick(); return; } if (g.s.place !== 'overworld') { if (!g.do('leave')) this.done = `cannot leave the ${g.s.place}`; return; } this.road(); }
  private road(): void {
    const g = this.g, s = g.s, h = s.hero, r = s.road, m = r.meeting;
    if (m?.stage === 'friendly') { g.do('speak'); return; }
    if (m?.stage === 'hostile') { this.blows++; const best = this.dreaded(m.weakness); if (best !== null && s.weapon.slot !== best) { g.do('weapon', best); return; } if (h.hp < 45 && this.blows % 5) { this.path = []; g.move((((m.from ?? 0) + 2) & 3) as Dir); return; } g.do('fight'); return; }
    this.blows = 0; if (h.hp < h.maxHp / 2 && s.items[ITEM.herbs]) { if (s.held !== ITEM.herbs) g.do('hold', ITEM.herbs); else g.do('use'); return; }
    const goal = this.goals[0]; if (!goal) { this.done = 'every goal reached'; return; } if (r.x === goal.x && r.y === goal.y) { this.goals.shift(); this.path = []; return this.road(); }
    if (!this.path.length) { const p = route(r, goal, s.held === ITEM.climbingGear); if (!p) { this.done = `no way to ${goal.x},${goal.y} from ${r.x},${r.y}`; return; } this.path = p; }
    const leg = this.path.shift()!, from = at(r); if (leg.ashore) g.do('disembark', leg.way); else g.move(leg.way); if (!g.question && at(g.s.road) === from) this.path = [];
  }
  /** Where the weapon a creature dreads is, if it is carried; otherwise the best one. */
  private dreaded(weakness: number): number | null { const a = this.g.s.arms.slice(0, 5), i = a.findIndex((v) => v.kind && v.kind === weakness); if (i >= 0) return i; let best = -1; a.forEach((v, k) => { if (v.kind > (best < 0 ? 0 : a[best].kind)) best = k; }); return best < 0 ? null : best; }
  private answer(q: Question): Answer {
    const own = this.townsman?.answer(q); if (own !== undefined && own !== null) return own;
    const h = this.g.s.hero, price = Number((/for (\d+) gold/.exec(q.text) ?? [])[1] ?? 0), id: WordId = q.id;
    if (q.ask === 'yes') {
      if (id === 'overworld.enter' || id === 'overworld.returnTo') { const goal = this.goals[0], r = this.g.s.road; return !!goal && Math.abs(goal.x - r.x) + Math.abs(goal.y - r.y) === 1; }
      if (id === 'overworld.useFlesh' || id === 'overworld.useFleshMany') return h.food < 300; if (id === 'overworld.buyPotion') return h.gold >= price && h.hp < h.maxHp * 0.7; if (id === 'overworld.buyFood') return h.gold >= price && h.food < 120; return h.gold >= price * 1.3;
    }
    return q.ask === 'way' ? 0 : q.ask === 'pick' ? q.usual : 0;
  }
}

/** One thing to do on the way: a step, or getting off the raft on that side. */
export interface Leg { way: Dir; ashore?: true }
/** The way from where the hero is to a square, going round doors, on to rafts that lie in the way, and off them wherever there is dry land. Null if there is none. */
export function route(from: Road, to: Spot, climb: boolean): Leg[] | null {
  const seen = new Map<number, { back: number; leg: Leg }>(), key = (p: Spot, a: boolean) => at(p) * 2 + (a ? 1 : 0), start = key(from, from.aboard); let edge: { p: Spot; aboard: boolean }[] = [{ p: from, aboard: from.aboard }]; seen.set(start, { back: -1, leg: { way: 0 } });
  while (edge.length) {
    const next: typeof edge = [];
    for (const { p, aboard } of edge) for (const way of [0, 1, 2, 3] as Dir[]) {
      const q = L.beside(p.x, p.y, way), t = L.tryStep({ land: from.land, aboard, rafts: from.rafts, lastStep: 0 }, q.x, q.y, climb ? 'climb' : 'walk'), home = q.x === to.x && q.y === to.y; let on = aboard || t.step === L.STEP.raft, leg: Leg = { way };
      if (aboard && t.step === L.STEP.blocked && L.groundAt(from.land, q.x, q.y) < 6) { on = false; leg = { way, ashore: true }; } else if (t.step === L.STEP.blocked || t.step === L.STEP.outer || (t.step === L.STEP.place && !home)) continue;
      const k = key(q, on); if (seen.has(k)) continue; seen.set(k, { back: key(p, aboard), leg });
      if (home) { const out: Leg[] = []; let c = k; while (c !== start) { const s = seen.get(c)!; out.push(s.leg); c = s.back; } return out.reverse(); } next.push({ p: q, aboard: on });
    }
    edge = next;
  }
  return null;
}
/** Every town of Tarmalon that can be walked to from the museum, nearest first from one to the next. */
export function townsOnFoot(from: Spot = { x: 178, y: 106 }): Spot[] {
  const road = { land: 0, aboard: false, rafts: [], lastStep: 0 } as unknown as Road, left: Spot[] = []; for (let y = 64; y < 192; y++) for (let x = 64; x < 192; x++) if (L.groundAt(0, x, y) === L.TERRAIN.town) left.push({ x, y });
  const out: Spot[] = []; let here = from; for (;;) { const ways = left.map((p) => ({ p, d: route({ ...road, ...here }, p, false)?.length ?? Infinity })).sort((a, b) => a.d - b.d); if (!ways.length || ways[0].d === Infinity) return out; here = ways[0].p; out.push(here); left.splice(left.indexOf(here), 1); }
}
