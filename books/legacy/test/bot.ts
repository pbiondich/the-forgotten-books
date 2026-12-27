// A player who never tires: plays through the same calls a person has, one to a tick. It knows the maps, obeys every rule, spends only what
// it has, and can die. So far it plays the open country, the museum and the towns (town-bot.ts); each module that is ported adds what to do in its place (`play` below).
import type { Game } from '../src/game.ts'; import * as L from '../src/land.ts';
import { EXHIBIT, ITEM, type Dir, type Road, type Spot, type State } from '../src/state.ts'; import { HEIGHT, MAP, WIDTH } from '../src/pack/museum.ts'; import type { Answer, Question } from '../src/turn.ts'; import type { Event } from '../src/events.ts'; import type { WordId } from '../src/words.ts'; import { Townsman } from './town-bot.ts';
import displays from '../data/maps/museum.json' with { type: 'json' };

export interface Tally { turns: number; deaths: number; faints: number; met: number; slain: number; deals: number; entered: string[]; starved: number; robbed: number; displays: number[]; levels: number[] }
const at = (p: Spot) => p.x * 256 + p.y;

export class Bot {
  g: Game; goals: Spot[]; tally: Tally = { turns: 0, deaths: 0, faints: 0, met: 0, slain: 0, deals: 0, entered: [], starved: 0, robbed: 0, displays: [], levels: [] }; done = ''; events: Event[] = [];
  /** One visit in so many is a crime. 0 is an honest life. */
  rogue = 0; crimes = { counters: 0, robbed: 0, killed: 0, jailed: 0, fled: 0 }; private townsman: Townsman | null = null; private visits = 0; private wary = false; // who has died does not begin the next visit with a crime, or would never get out of the first town
  private path: Leg[] = []; private blows = 0; private starving = false; private asked = false; private round = new Set<number>();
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
    if (e.e === 'entered') { this.path = []; this.round.clear(); } if (e.e === 'case' && e.open) t.displays.push(e.display); if (e.e === 'change' && e.what === 'level') t.levels.push(e.now);
  }

  private play() { const g = this.g; if (g.s.over) { this.done = g.s.over; return; } if (g.s.place === 'museum') return this.museum(); if (g.s.place === 'town' && g.s.town) { this.townsman ??= new Townsman(g, false); this.townsman.g = g; this.townsman.tick(); return; } if (g.s.place !== 'overworld') { if (!g.do('leave')) this.done = `cannot leave the ${g.s.place}`; return; } this.road(); }
  /** A round of the museum, as somebody would go it who has read the signs: the welcome, the way into the rest, the Caretaker, every case there is a coin
   *  for and that has something new, and out at the nearest door. What is behind a wall waits for another visit. */
  private museum(): void {
    const g = this.g, s = g.s, m = s.museum, ex = s.story.exhibits, shut = (x: number, y: number) => (m.changed[x + y * WIDTH] ?? 0) >= 126, round = this.round;
    if (m.display === EXHIBIT.caretaker && m.close && !this.asked) { this.asked = true; g.do('speak'); return; } // once more, in case
    const wants = (d: number) => (d === EXHIBIT.welcome ? shut(3, 10) : d === EXHIBIT.caretaker || d === EXHIBIT.artifact ? ex[d] >= 0 : s.items[coinOf(d)] > 0 && (ex[d] === 0 || (d === EXHIBIT.weaponry && ex[d] === 1) || (d === EXHIBIT.fountain && s.items[ITEM.tulip] > 0)));
    let way: Dir[] | null = null, goal = -1;
    for (const d of [EXHIBIT.welcome, EXHIBIT.artifact, EXHIBIT.caretaker, 1, 3, 4, 6, 8, 10, 11, 7, 2, 5, 9, 12, 13]) if (!round.has(d) && wants(d) && (way = indoors(s, (x, y, f) => before(d, x, y, f)))) { goal = d; break; }
    if (!way && shut(12, 13)) way = indoors(s, (x, y) => x === 12 && y === 13);
    if (way && !way.length) { round.add(goal); this.asked = false; g.do('xamine'); return; } if (way) { g.move(way[0]); return; }
    way = indoors(s, (x, y) => MAP[x + y * WIDTH] === 115); if (!way) { this.done = `shut in the museum at ${m.x},${m.y}`; return; } if (way.length) g.move(way[0]); else if (s.held !== ITEM.armband) g.do('hold', ITEM.armband); else g.do('use');
  }
  /** On another land, unless the next goal is a door there, the way home. */
  private get goal(): Spot | undefined { const r = this.g.s.road, goal = this.goals[0]; return goal && r.land && L.groundAt(r.land, goal.x, goal.y) > 7 ? goal : r.land === 1 ? SISTERS_GATE : r.land === 2 ? { x: 175, y: 76 } : this.goals[0]; }
  private road(): void {
    const g = this.g, s = g.s, h = s.hero, r = s.road, m = r.meeting;
    if (m?.stage === 'friendly') { g.do('speak'); return; }
    if (m?.stage === 'hostile') { this.blows++; const best = this.dreaded(m.weakness); if (best !== null && s.weapon.slot !== best) { g.do('weapon', best); return; } if (h.hp < 45 && this.blows % 5) { this.path = []; g.move((((m.from ?? 0) + 2) & 3) as Dir); return; } g.do('fight'); return; }
    this.blows = 0; if (h.hp < h.maxHp / 2 && s.items[ITEM.herbs]) { if (s.held !== ITEM.herbs) g.do('hold', ITEM.herbs); else g.do('use'); return; }
    const goal = this.goal; if (!goal) { this.done = 'every goal reached'; return; } if (r.x === goal.x && r.y === goal.y) { this.goals.shift(); this.path = []; return this.road(); }
    if (!this.path.length) { const p = route(r, goal, s.held === ITEM.climbingGear); if (!p) { this.done = `no way to ${goal.x},${goal.y} from ${r.x},${r.y}`; return; } this.path = p; }
    const leg = this.path.shift()!, from = at(r); if (leg.ashore) g.do('disembark', leg.way); else g.move(leg.way); if (!g.question && at(g.s.road) === from) this.path = [];
  }
  /** Where the weapon a creature dreads is, if it is carried; otherwise the best one. */
  private dreaded(weakness: number): number | null { const a = this.g.s.arms.slice(0, 5), i = a.findIndex((v) => v.kind && v.kind === weakness); if (i >= 0) return i; let best = -1; a.forEach((v, k) => { if (v.kind > (best < 0 ? 0 : a[best].kind)) best = k; }); return best < 0 ? null : best; }
  private answer(q: Question): Answer {
    const own = this.townsman?.answer(q); if (own !== undefined && own !== null) return own;
    const h = this.g.s.hero, price = Number((/for (\d+) gold/.exec(q.text) ?? [])[1] ?? 0), id: WordId = q.id;
    if (q.ask === 'yes') {
      if (id === 'overworld.enter' || id === 'overworld.returnTo') { const goal = this.goal, r = this.g.s.road; return !!goal && Math.abs(goal.x - r.x) + Math.abs(goal.y - r.y) === 1; }
      if (id.startsWith('museum.') || id === 'overworld.backToMuseum') return true; if (id === 'overworld.useFlesh' || id === 'overworld.useFleshMany') return h.food < 300; if (id === 'overworld.buyPotion') return h.gold >= price && h.hp < h.maxHp * 0.7; if (id === 'overworld.buyFood') return h.gold >= price && h.food < 120; return h.gold >= price * 1.3;
    }
    return q.ask === 'way' ? 0 : q.ask === 'pick' ? q.usual : 0;
  }
}

/** The gate back to the museum on the Three Sisters. */
const SISTERS_GATE: Spot = (() => { for (let y = 64; y < 192; y++) for (let x = 64; x < 192; x++) if (L.groundAt(1, x, y) === L.TERRAIN.museum2) return { x, y }; throw new Error('no gate'); })();
/** The coin a display takes, from data/maps/museum.json and not from the rules. */
const coinOf = (d: number) => displays.exhibits.find((e) => e.number === d)?.coin ?? 0;
const AHEAD = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
const CASES = displays.exhibits.map((e) => e.at), before = (d: number, x: number, y: number, f: Dir) => x + AHEAD[f][0] === CASES[d][0] && y + AHEAD[f][1] === CASES[d][1];
/** The keys to press to stand somewhere in the museum: 0 ahead, 1 and 3 turn. Empty if the hero is there, null if there is no way. */
export function indoors(s: State, there: (x: number, y: number, f: Dir) => boolean): Dir[] | null {
  const m = s.museum, key = (x: number, y: number, f: number) => (x + y * WIDTH) * 4 + f, from = key(m.x, m.y, m.facing), back = new Int32Array(WIDTH * HEIGHT * 4).fill(-1), line = [from]; back[from] = -2; // where from, and the key that was pressed
  for (let i = 0; i < line.length; i++) {
    const k = line[i], f = (k & 3) as Dir, x = (k >> 2) % WIDTH, y = Math.floor((k >> 2) / WIDTH);
    if (there(x, y, f)) { const out: Dir[] = []; for (let c = k; c !== from; c = back[c] >> 2) out.push((back[c] & 3) as Dir); return out.reverse(); }
    const to = [x + AHEAD[f][0], (y + AHEAD[f][1]) & (HEIGHT - 1)], c = to[0] + to[1] * WIDTH, next: [number, Dir][] = [[key(x, y, (f + 1) & 3), 1], [key(x, y, (f + 3) & 3), 3]]; if ((m.changed[c] ?? MAP[c]) < 128) next.unshift([key(to[0], to[1], f), 0]);
    for (const [n, way] of next) if (back[n] === -1) { back[n] = k * 4 + way; line.push(n); }
  }
  return null;
}
/** Straight out of the museum, for a test that is about something else: the hero is put at a door, and turns the armband there. */
export function stepOut(g: Game): boolean { Object.assign(g.s.museum, { x: 8, y: 1, facing: 2, here: 115 }); g.s.held = ITEM.armband; return g.do('use'); }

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
