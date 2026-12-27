// A player who never tires: plays through the same calls a person has, one to a tick. It knows the maps, obeys every rule, spends only what
// it has, and can die. So far it plays the open country, the museum, the dungeons, the towns (town-bot.ts), the castle and the fortress (castle-bot.ts) and the contests (contest-player.ts); campaign.ts makes it follow the story to its end. Each module that is ported adds what to do in its place (`play` below).
import { Game } from '../src/game.ts'; import * as L from '../src/land.ts';
import { EXHIBIT, ITEM, type Dir, type Road, type Spot, type State } from '../src/state.ts'; import { HEIGHT, MAP, WIDTH } from '../src/pack/museum.ts'; import { MAPS } from '../src/pack/dungeon.ts'; import type { Answer, Question } from '../src/turn.ts'; import type { Event } from '../src/events.ts'; import type { WordId } from '../src/words.ts'; import { Townsman } from './town-bot.ts'; import { Castellan } from './castle-bot.ts';
import { StateDice } from '../src/dice.ts'; import { atTheTable, type Purse } from './contest-player.ts';
import displays from '../data/maps/museum.json' with { type: 'json' };

export interface Tally { turns: number; deaths: number; faints: number; met: number; slain: number; deals: number; entered: string[]; starved: number; robbed: number; displays: number[]; levels: number[]; dungeons: number[]; opened: number; prizes: number; strength: number[] }
const at = (p: Spot) => p.x * 256 + p.y;

export class Bot {
  g: Game; goals: Spot[]; tally: Tally = { turns: 0, deaths: 0, faints: 0, met: 0, slain: 0, deals: 0, entered: [], starved: 0, robbed: 0, displays: [], levels: [], dungeons: [], opened: 0, prizes: 0, strength: [] }; done = ''; events: Event[] = [];
  /** One visit in so many is a crime. 0 is an honest life. */
  rogue = 0; crimes = { counters: 0, robbed: 0, killed: 0, jailed: 0, fled: 0 }; protected townsman: Townsman | null = null; private visits = 0; private wary = false; // who has died does not begin the next visit with a crime, or would never get out of the first town
  protected castellan: Castellan | null = null;
  protected path: Leg[] = []; private blows = 0; private starving = false; private asked = false; private round = new Set<number>(); private lair = false;
  /** `goals` are doors to go in at, in turn. */
  constructor(g: Game, goals: Spot[]) { this.g = g; this.goals = [...goals]; }

  /** One call, or one answer. False when there is nothing left to do. */
  tick(): boolean {
    const g = this.g; if (this.done) return false; if (g.question) { if (!g.answer(this.answer(g.question))) throw new Error(`no answer to ${g.question.id}`); } else { this.tally.turns++; this.play(); }
    for (const e of g.take()) this.note(e); return !this.done;
  }
  protected note(e: Event) {
    const t = this.tally; if (e.e === 'change' && e.what === 'food') this.starving = e.now <= 0; this.events.push(e); if (this.events.length > 40) this.events.shift();
    if (e.e === 'fell') { if (e.how === 'died') { t.deaths++; this.wary = true; if (this.starving) t.starved++; } else t.faints++; this.path = []; } if (e.e === 'met') t.met++; if (e.e === 'slain') t.slain++; if (e.e === 'parted' && e.why === 'dealt') t.deals++; if (e.e === 'scene' && e.id === 'ambush') t.robbed++; if (e.e === 'entered') { const w = this.townsman; if (w) { for (const k of Object.keys(w.tally) as (keyof typeof w.tally)[]) this.crimes[k] += w.tally[k]; } this.townsman = null; this.castellan = null; if (e.place !== 'overworld') t.entered.push(e.place + e.which); if (e.place === 'town') { this.townsman = new Townsman(this.g, this.rogue > 0 && ++this.visits % this.rogue === 0 && !this.wary); this.wary = false; } } if (e.e === 'say' && e.id === 'town.latestOffer' && this.townsman) this.townsman.last = e.text; if (e.e === 'moved' && e.how === 'put') this.path = [];
    if (e.e === 'entered') { this.path = []; this.round.clear(); } if (e.e === 'entered') { if (e.place === 'dungeon') { t.dungeons.push(e.which); this.lair = true; } else if (e.place === 'museum') this.lair = false; } if (e.e === 'opened') t.opened++; if (e.e === 'scene' && e.id === 'prize') t.prizes++; if (e.e === 'change' && e.what === 'strength') t.strength.push(e.now); if (e.e === 'case' && e.open) t.displays.push(e.display); if (e.e === 'change' && e.what === 'level') t.levels.push(e.now);
  }

  protected play() { const g = this.g; if (g.s.over) { this.done = g.s.over; return; } if (g.s.place === 'museum') return this.museum(); if (g.s.place === 'dungeon') return this.below(); if (g.s.place === 'town' && g.s.town) { this.townsman ??= new Townsman(g, false); this.townsman.g = g; this.townsman.tick(); return; } if (g.s.place === 'castle' || g.s.place === 'fortress') { const c = (this.castellan ??= this.castellanFor()); c.g = g; if (!c.tick()) this.done = c.done || `at a loss in the ${g.s.place}`; return; } if (g.s.place !== 'overworld') { if (!g.do('leave')) this.done = `cannot leave the ${g.s.place}`; return; } this.road(); }
  /** Who goes about the castle or the fortress for it. Without the Caretaker's key he only looks in. */
  protected castellanFor(): Castellan { return new Castellan(this.g, this.g.s.hero.maxHp < 1000 || !this.g.s.items[ITEM.ironKey]); }
  /** A round of the museum, as somebody would go it who has read the signs: the welcome, the way into the rest, the Caretaker, every case there is a coin
   *  for and that has something new, and out at the nearest door. What is behind a wall waits for another visit. */
  protected museum(): void {
    const g = this.g, s = g.s, m = s.museum, ex = s.story.exhibits, shut = (x: number, y: number) => (m.changed[x + y * WIDTH] ?? 0) >= 126, round = this.round;
    if (m.display === EXHIBIT.caretaker && m.close && !this.asked) { this.asked = true; g.do('speak'); return; } // once more, in case
    const wants = (d: number) => (d === EXHIBIT.welcome ? shut(3, 10) : d === EXHIBIT.caretaker || d === EXHIBIT.artifact ? ex[d] >= 0 : s.items[coinOf(d)] > 0 && this.wants(d));
    let way: Dir[] | null = null, goal = -1;
    for (const d of [EXHIBIT.welcome, EXHIBIT.artifact, EXHIBIT.caretaker, 1, 3, 4, 6, 8, 10, 11, 7, 2, 5, 9, 12, 13]) if (!round.has(d) && wants(d) && (way = indoors(s, (x, y, f) => before(d, x, y, f)))) { goal = d; break; }
    if (!way && shut(12, 13)) way = indoors(s, (x, y) => x === 12 && y === 13);
    if (way && !way.length) { round.add(goal); this.asked = false; g.do('xamine'); return; } if (way) { g.move(way[0]); return; }
    way = indoors(s, (x, y) => MAP[x + y * WIDTH] === 115); if (!way) { this.done = `shut in the museum at ${m.x},${m.y}`; return; } if (way.length) g.move(way[0]); else if (s.held !== ITEM.armband) g.do('hold', ITEM.armband); else g.do('use');
  }
  /** Whether a display that there is a coin for is worth it. */
  protected wants(d: number): boolean { const s = this.g.s, ex = s.story.exhibits; return ex[d] === 0 || (d === EXHIBIT.weaponry && ex[d] === 1) || (d === EXHIBIT.fountain && s.items[ITEM.tulip] > 0); }
  /** Down to what the dungeon is for, and out again, opening whatever lies on the way; searching before each hidden thing it knows of; and out at once when it
   *  goes badly. It turns to whatever stands beside it and fights that first. */
  protected below(): void {
    const g = this.g, s = g.s, v = s.dungeon!, h = s.hero, it = s.items, step = (f: number) => ({ x: (v.x + AHEAD[f][0]) & 15, y: (v.y + AHEAD[f][1]) & 15 }), low = h.hp < h.maxHp * 0.4, toward = (f: number): Dir => (((f - v.facing) & 3) as Dir);
    if (v.befuddled) { g.pass(); return; } if (low && it[ITEM.herbs]) { if (s.held !== ITEM.herbs) g.do('hold', ITEM.herbs); else g.do('use'); return; }
    const beside = ([0, 1, 2, 3] as Dir[]).filter((f) => { const p = step(f); return v.beasts.some((b) => b?.x === p.x && b.y === p.y) && square(s, v.level, p.x, p.y) !== 255; });
    if (low && beside.length && it[ITEM.killFlash]) { g.do('magic', 0, ITEM.killFlash); return; } if (beside.length > 1 && it[ITEM.befuddle] && v.confused <= 0) { g.do('magic', 0, ITEM.befuddle); return; }
    if (beside.length) { const f = beside.includes(v.facing) ? v.facing : beside[0]; if (f !== v.facing) { g.move(toward(f) === 2 ? 1 : toward(f)); return; } if (it[ITEM.psychoStrength] && v.strong <= 0) { g.do('magic', 0, ITEM.psychoStrength); return; } const best = this.dreaded(-1); if (best !== null && s.weapon.slot !== best) g.do('weapon', best); else g.do('fight'); return; }
    if (v.here > 13) { g.do('open'); return; } const p = below(s, h.hp < h.maxHp * 0.25 ? () => false : wanted(s)); if (p === null) { this.done = `no way out of dungeon ${v.id} from ${v.level}: ${v.x},${v.y}`; return; }
    if (p === 'climb') { g.do(v.here === 5 ? 'xamine' : 'climb'); return; } if (p !== v.facing) { g.move(toward(p) === 2 ? 1 : toward(p)); return; } const to = step(p), t = square(s, v.level, to.x, to.y); if (t > 0 && t < 5) { g.do('xamine'); return; } g.move(0);
  }
  /** On another land, unless the next goal is a door there, the way home; but on the Three Sisters the Pirate's Lair first, once in a journey, while its treasure is still to be won. */
  protected get goal(): Spot | undefined { const r = this.g.s.road, goal = this.goals[0]; return goal && r.land && L.groundAt(r.land, goal.x, goal.y) > 7 ? goal : r.land === 1 ? (this.lair || this.g.s.story.learned[EXHIBIT.pirates] ? SISTERS_GATE : LAIR) : r.land === 2 ? { x: 175, y: 76 } : this.goals[0]; }
  protected road(): void {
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
  /** How it plays at a table, and with what in mind: see contest-player.ts. */
  protected purse: Purse = { bet: 40, came: 0, games: 0 }; private chance = new StateDice({ dice: 1 });
  protected answer(q: Question): Answer {
    const game = atTheTable(q, this.g.s.table, this.g.s.hero.gold, this.purse, () => this.chance.rnd()); if (game !== null) return game;
    const own = this.castellan?.answer(q) ?? this.townsman?.answer(q); if (own !== undefined && own !== null) return own;
    const h = this.g.s.hero, price = Number((/for (\d+) gold/.exec(q.text) ?? [])[1] ?? 0), id: WordId = q.id;
    if (q.ask === 'yes') {
      if (id === 'overworld.enter' || id === 'overworld.returnTo') { const goal = this.goal, r = this.g.s.road; return !!goal && Math.abs(goal.x - r.x) + Math.abs(goal.y - r.y) === 1; }
      if (id.startsWith('museum.') || id === 'overworld.backToMuseum') return true; if (id === 'overworld.useFlesh' || id === 'overworld.useFleshMany') return h.food < 300; if (id === 'overworld.buyPotion') return h.gold >= price && h.hp < h.maxHp * 0.7; if (id === 'overworld.buyFood') return h.gold >= price && h.food < 120; return h.gold >= price * 1.3;
    }
    return q.ask === 'way' ? 0 : q.ask === 'pick' ? q.usual : 0;
  }
}

/** The gate back to the museum on the Three Sisters. */
const door = (kind: number): Spot => { for (let y = 64; y < 192; y++) for (let x = 64; x < 192; x++) if (L.groundAt(1, x, y) === kind) return { x, y }; throw new Error('no such door'); };
const SISTERS_GATE = door(L.TERRAIN.museum2);
/** The door of the first dungeon, on the same land. */
export const LAIR = door(L.TERRAIN.dungeon);
/** The coin a display takes, from data/maps/museum.json and not from the rules. */
export const coinOf = (d: number) => displays.exhibits.find((e) => e.number === d)?.coin ?? 0;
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
/** What is on a square of a dungeon, beasts apart. */
const square = (s: State, level: number, x: number, y: number) => { const v = s.dungeon!, c = x + y * 16 + (level - 1) * 256; return v.changed[c] ?? MAPS[v.id - 1][c]; };
/** The chests a dungeon is entered for: the coin's and the crown's in the first, any at the bottom of the third until there are four jewels. */
export function wanted(s: State) { const v = s.dungeon!, it = s.items; return (l: number, x: number, y: number) => l === 8 && square(s, l, x, y) === 14 && (v.id === 1 ? y === 8 && ((x === 9 && !it[ITEM.sapphireCoin]) || (x === 11 && !it[ITEM.crown] && !(it[ITEM.magicIce] && s.story.learned[EXHIBIT.pirates]))) : v.id === 3 && it[ITEM.guardJewel] < 4); }
/** Which way to go, or to climb, for the nearest square that is wanted, or for the way out if there is none; null if there is no way. It knows where everything hidden is. */
export function below(s: State, want: (level: number, x: number, y: number) => boolean): Dir | 'climb' | null {
  const v = s.dungeon!, from = v.x + v.y * 16 + (v.level - 1) * 256, first = new Map<number, Dir | 'climb'>(), line = [from]; let out: Dir | 'climb' | null = null; const seen = new Set(line);
  for (let i = 0; i < line.length; i++) {
    const c = line[i], x = c & 15, y = (c >> 4) & 15, l = (c >> 8) + 1, t = square(s, l, x, y), go = (n: number, how: Dir | 'climb') => { if (!seen.has(n)) { seen.add(n); first.set(n, first.get(c) ?? how); line.push(n); } }; if (c !== from && want(l, x, y)) return first.get(c)!;
    for (const f of [0, 1, 2, 3] as Dir[]) { const a = (x + AHEAD[f][0]) & 15, b = (y + AHEAD[f][1]) & 15; if (square(s, l, a, b) !== 255) go(a + b * 16 + (l - 1) * 256, f); }
    if (t === 13 || t === 5) { if (l === 1) out ??= first.get(c) ?? 'climb'; else go(c - 256, 'climb'); } else if (t === 10 || t === 2) go(c + 256, 'climb');
  } return out;
}
/** A hero in the middle of a game, at the beginning of a dungeon: as strong as the story makes one by then, or a fifth of it. */
export function wellFitted(id: 1 | 2 | 3, seed: number, fit = true): Game {
  const g = Game.begin('Bot', seed), s = g.s, hp = 1500 * (fit ? [0, 0.8, 1.2, 1.6][id] : 0.2); Object.assign(s.hero, { level: 4, hp, maxHp: hp, food: 300, strength: 30, agility: 40, intelligence: 30 }); s.items[ITEM.compendium] = 0; if (fit) { s.items[ITEM.herbs] = 15; for (let i = 24; i < 29; i++) s.items[i] = 5; }
  s.arms[0] = { kind: 7, quality: 2 }; s.arms[5] = { kind: 12, quality: 2 }; s.armor = { slot: 5, kind: 12 }; if (id === 1) { s.place = 'overworld'; Object.assign(s.road, { land: 1, x: LAIR.x, y: LAIR.y }); } enter(g, id); g.take(); return g;
}
/** The same for the castle and the fortress: as strong as somebody is who has come that far, or a quarter of it, with the Caretaker's key and ice and the four jewels. */
export function wellFittedInside(place: 'castle' | 'fortress', seed: number, fit = true): Game {
  const g = Game.begin('Bot', seed), s = g.s, hp = fit ? 2900 : 700, it = s.items; Object.assign(s.hero, { level: 7, hp, maxHp: hp, food: 300, strength: 45, agility: 36, endurance: 38, intelligence: 35 }); it[ITEM.compendium] = 0; it[ITEM.herbs] = 39; it[ITEM.magicIce] = 1; it[ITEM.flame] = it[ITEM.firebolt] = 9; if (place === 'castle') it[ITEM.ironKey] = 1; else it[ITEM.guardJewel] = 4;
  s.arms[0] = { kind: 7, quality: 2 }; s.arms[5] = { kind: 13, quality: 2 }; s.armor = { slot: 5, kind: 13 }; s.story.exhibits[EXHIBIT.guardian] = 1; s.place = 'overworld'; Object.assign(s.road, place === 'castle' ? { land: 0, x: 136, y: 136 } : { land: 2, x: 166, y: 76 }); goInside(g, place); g.take(); return g;
}
/** In at the door of the castle or the fortress, as the land sends you. */
export const goInside = (g: Game, place: 'castle' | 'fortress') => (g as unknown as { play(c: object, a: []): boolean }).play({ do: 'arrive', at: place }, []);
/** In at a dungeon's door, as the land and the museum send you. */
export const enter = (g: Game, id: number) => (g as unknown as { play(c: object, a: []): boolean }).play({ do: 'arrive', at: 'dungeon', how: { which: id } }, []);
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
