// The training schools: blocking firebolts with armour, for endurance, or shooting them down, for agility. The original's program 172, "STADEF": read it
// beside data/listings/172-training.bas. Its machine code is file 173.
//
// WHAT IT ASKS OF THE PLAYER: to be quick. You stand in the middle, and firebolts come at you from four sides, never two in a row from the same. In armour you
// need only face the one that arrives, at the moment it arrives; with a bow you must face it and let go in time, for facing alone does not help, and no more
// than two arrows are in the air at once. A bolt is on its way for a second and a half at first and under one at the end. Five hits, and the session is over.
//
// The arena is a small machine of its own, `Arena`, that runs in beats and knows no clock. The page runs it with what the player presses and tells the rules
// how many hits it came to; a program can run it as fast as it likes. test/contests.test.ts runs it beside the original's own machine code, beat by beat.
import { byte, type Dice } from '../dice.ts';
import type { Game } from '../game.ts';
import { PATHS, SHAPES, SPEEDS } from '../pack/contests.ts';
import { int } from '../rules.ts';
import type { Dir } from '../state.ts';
import type { Question, Turn } from '../turn.ts';
import { machine, seedOf } from './chance.ts';

/** Steps to the middle; beats that an arrow flies; steps that each of the two pictures of a burst stays, less one; the lines of the old screen, and of one of its figures; bolts at once. */
const REACH = 70, FLIGHT = 34, BURST = 5, LINES = 262, TALL = 21, PLACES = 6;
/** `from` is the side it comes from: 0 above, 1 right, 2 below, 3 left. `burst` is 0 while it flies, then 1 and 2 for the two pictures of its end. x and y are its upper left corner, in 256ths of a dot of the old screen. */
export interface Bolt { from: Dir; steps: number; burst: 0 | 1 | 2; timer: number; shape: number; x: number; y: number }
export interface Arrow { to: Dir; beats: number; shape: number; x: number; y: number }
/** `last` is the side the last bolt came from, which is carried on from wave to wave and begins at 0, so that the first bolt of a visit is never from above. One more hit after `limit` of them ends it.
 *  `weapon` is 1 for bow and arrow. */
export interface ArenaTerms { attackers: number; limit: number; speed: number; hits: number; weapon: number; last: number }

/** One wave. [SYS 28755] */
export class Arena {
  bolts: (Bolt | null)[] = Array(PLACES).fill(null); arrows: (Arrow | null)[] = [null, null]; facing: Dir = 0; waiting: number; hits: number; last: number; over = false;
  /** What the last beat brought, for a page to show and sound: which place a bolt has, and for an arrow which of the two. */
  news: { what: 'launched' | 'blocked' | 'hit' | 'shot' | 'arrow'; at: number }[] = [];
  private d: Dice; private speed; private limit: number; private weapon: boolean; private free = [0, 1, 2, 3, 4, 5]; private pause: number; private misses = 0; private wait: number; private held: number; private lock = 0;
  private from = 0; private line = 0; private sum: number; // the lines of the screen at which this beat began and the last one did, and the counter they come from
  constructor(seed: number, { attackers, limit, speed, hits, weapon, last }: ArenaTerms) {
    this.d = machine(seed).dice; this.speed = SPEEDS[speed]; this.waiting = attackers; this.limit = limit; this.hits = hits; this.weapon = !!weapon; this.last = last;
    this.held = this.speed.fireHeld; /* the button is up as it begins: the original looks once more before the first beat, and is up to three beats quicker with whoever holds it down already */ this.pause = this.between(); this.wait = this.speed.divider; this.sum = this.speed.rasterStep;
  }
  /** How many beats make a second, about: 98 at first and 68 when it gets hard. The old screen drew 15,734 lines a second. */
  get beats() { return 15734 / this.speed.rasterStep; }
  private between() { return this.speed.pause + (byte(this.d) & 31); }

  /** One beat. `turn` is the side the player points to, null for none, or for two at once; the hero goes on facing the last. `fire` is whether the button is down. [$721F] */
  step(turn: Dir | null, fire: boolean) {
    if (this.over) return; this.news = []; const touching = this.touching();
    this.arrows.forEach((a, i) => { if (!a) return; if (a.beats === FLIGHT) this.arrows[i] = null; else { a.x += PATHS.arrowStepX[a.to]; a.y += PATHS.arrowStepY[a.to]; a.beats++; } }); // $7420
    if (this.weapon) this.strike(touching); if (turn !== null) this.facing = turn; if (this.weapon) this.trigger(fire);
    this.from = this.line; this.sum = this.line = (this.sum + this.speed.rasterStep) % LINES; if (--this.wait) return; this.wait = this.speed.divider;
    this.burn(); this.launch(); this.advance(); if (!this.waiting && this.bolts.every((b) => !b)) this.over = true;
  }

  /** What touches what, as the old video chip kept it: a bit for each bolt, 128 and 64 for the two arrows, set for all that shared a dot with any other in the lines drawn since the last beat. [$D01E] */
  private touching(): number {
    if (!this.weapon) return 0; const all = [...this.bolts, null, ...this.arrows].flatMap((v, i) => (v ? [{ bit: i < PLACES ? 1 << i : i === 7 ? 128 : 64, x: Math.floor(v.x / 256), y: Math.floor(v.y / 256), rows: SHAPES[v.shape] }] : [])); let out = 0;
    const drawn = (line: number) => (this.from < this.line ? line >= this.from && line < this.line : line >= this.from || line < this.line);
    for (let i = 0; i < all.length; i++) for (let k = i + 1; k < all.length; k++) {
      const [a, b] = all[i].x <= all[k].x ? [all[i], all[k]] : [all[k], all[i]], across = b.x - a.x; if (across > 23 || Math.abs(a.y - b.y) >= TALL || (out & a.bit && out & b.bit)) continue;
      for (let line = Math.max(a.y, b.y) + 1; line <= Math.min(a.y, b.y) + TALL; line++) if (drawn(line) && a.rows[line - a.y - 1] & (b.rows[line - b.y - 1] >> across)) { out |= a.bit | b.bit; break; }
    }
    return out;
  }
  /** An arrow destroys a bolt that it touches and that comes from where it flies to; the one that has flown farther is looked at first. $747F */
  private strike(touching: number) {
    const [a, b] = this.arrows; for (const i of a && b && a.beats < b.beats ? [1, 0] : [0, 1]) {
      const arrow = this.arrows[i]; if (!arrow || !(touching & (128 >> i))) continue;
      for (let k = PLACES - 1; k >= 0; k--) { const bolt = this.bolts[k]; if (touching & (1 << k) && bolt && !bolt.burst && bolt.from === arrow.to) { touching &= ~(1 << k); this.arrows[i] = null; this.end(bolt); this.news.push({ what: 'shot', at: k }); } }
    }
  }
  /** The button: held for a few beats before it counts, then an arrow every so often for as long as it stays down and one is free. $7682 */
  private trigger(fire: boolean) {
    if (this.lock) { this.lock--; return; } if (!fire) { this.held = this.speed.fireHeld; return; } if (this.held) { this.held--; return; }
    const i = this.arrows.indexOf(null), to = this.facing; if (i < 0) return; this.arrows[i] = { to, beats: 0, shape: PATHS.arrowShape[to], x: PATHS.arrowX[to], y: PATHS.arrowY[to] }; this.lock = this.speed.betweenArrows; this.news.push({ what: 'arrow', at: i });
  }
  private end(b: Bolt) { b.burst = 1; b.timer = BURST; b.shape = 0; }
  /** What has burst makes room for another only when both its pictures have been seen. $73BC */
  private burn() {
    for (let i = PLACES - 1; i >= 0; i--) { const b = this.bolts[i]; if (!b?.burst || b.timer--) continue; if (b.burst === 1) { b.burst = 2; b.shape = 1; b.timer = BURST; } else { this.bolts[i] = null; this.free.push(i); } }
  }
  /** Another bolt, if there is room, the pause is over and the throw is good, or has been bad too often. $72C1 */
  private launch() {
    if (!this.free.length || !this.waiting) return; if (this.pause) { this.pause--; return; } if (this.misses < this.speed.mostMisses && byte(this.d) >= this.speed.chance) { this.misses++; return; }
    this.waiting--; let from: number; do from = byte(this.d) & 3; while (from === this.last); this.last = from; const at = this.free.pop()!; this.misses = 0;
    this.bolts[at] = { from: from as Dir, steps: 0, burst: 0, timer: 0, shape: PATHS.boltShapes[from][0], x: PATHS.boltX[from], y: PATHS.boltY[from] }; this.pause = this.between(); this.news.push({ what: 'launched', at });
  }
  /** All go one step on. What has gone seventy is upon the hero: armour that faces it stops it, and nothing else does. $734B, $7752 */
  private advance() {
    const there = this.bolts.map((b) => b?.steps === REACH);
    for (let i = PLACES - 1; i >= 0; i--) {
      const b = this.bolts[i]; if (!b) continue; if (!there[i]) { b.steps++; b.x += PATHS.boltStepX[b.from]; b.y += PATHS.boltStepY[b.from]; if (!b.burst && b.steps % 3 === 0) { const [first, last] = PATHS.boltShapes[b.from]; b.shape = b.shape === last ? first : b.shape + 1; } continue; }
      if (b.burst) continue; const stopped = !this.weapon && this.facing === b.from; this.news.push({ what: stopped ? 'blocked' : 'hit', at: i }); if (!stopped) { if (this.hits === this.limit) { this.hits += 2; this.over = true; this.bolts.fill(null); this.arrows.fill(null); return; } this.hits++; } this.end(b);
    }
  }
}
/** The wave that a question asks for. For a page, a bot and the tests. */
export const arenaOf = (q: Question & { ask: 'contest' }) => new Arena(q.seed, q.terms as unknown as ArenaTerms);

// ---- the school -----------------------------------------------------------------------------------------
type School = 'armor' | 'weapon';
/** The page plays a wave by hand: `arenaOf` makes it from `seed` and `terms`, and the answer is what stands in it when it is over, `hits` and `last`. 550-560, 9310 */
function* wave(g: Game, id: 'contests.wave' | 'contests.practice', said: { level: number; wave: number } | undefined, terms: ArenaTerms): Turn {
  const a = (yield { ask: 'contest', id, text: g.text(id, said), contest: 'stadium', seed: seedOf(g), terms: { ...terms } }) as Record<string, number>, most = Math.min(terms.hits + terms.attackers, terms.limit + 2);
  terms.hits = Math.max(terms.hits, Math.min(most, Math.floor(a.hits || 0))); if ([0, 1, 2, 3].includes(a.last)) terms.last = a.last;
}
/** The mark you get for how far you came: a point for each wave, and up to three more. 2000 */
export const markFor = (level: number, wave: number) => { const s = (level - 1) * 3 + wave - 1; return s + +(s > 0) + +(s > 3) + +(s > 6); };
/** The level a session begins at, from the best mark. 500 */
export const beginsAt = (mark: number) => Math.max(1, int((mark - +(mark > 0) - +(mark > 4) - +(mark > 8)) / 3));
/** How many bolts there are in a wave. 520 */
export const boltsIn = (level: number, wave: number) => (level > 2 ? [25, 35, 40] : [20, 30, 25])[wave - 1];

/** Train until the hero leaves; the town has asked the first time and checked for 50 gold, and this takes it. */
export function* stadium(g: Game, school: School): Turn {
  const s = g.s, h = s.hero, weapon = +(school === 'weapon'), what = weapon ? 'agility' : 'endurance', stat = g.text(weapon ? 'contests.dexterity' : 'contests.endurance'), Stat = stat.charAt(0).toUpperCase() + stat.slice(1);
  let last = 0; const table = (level: number, wave: number, hits: number) => { s.table = { game: 'stadium', school, level, wave, hits }; };
  g.change('gold', -50); g.tell({ e: 'game', game: 'stadium', on: true }); table(0, 0, 0); g.sound(39); g.say(weapon ? 'contests.weaponTraining' : 'contests.armorTraining');
  if (yield* g.yes('contests.needBriefing')) { // 9000-9320. Practice is offered only to those who listen
    do { g.sound(1); for (const id of ['brief1', 'brief2', 'brief3', 'brief4', 'brief5', 'brief6', ...(weapon ? ['brief7' as const] : []), 'brief8'] as const) g.say(`contests.${id}`, SAID[id]?.(weapon, stat)); } while (yield* g.yes('contests.repeatBriefing'));
    while (yield* g.yes('contests.wantPractice')) { const t: ArenaTerms = { attackers: 10, limit: 10, speed: 0, hits: 0, weapon, last }; yield* wave(g, 'contests.practice', undefined, t); last = t.last; }
  }
  for (;;) {
    let level = beginsAt(best(g, school)), n = 1; const t: ArenaTerms = { attackers: 0, limit: 4, speed: 0, hits: 0, weapon, last };
    for (;;) { // 520-630
      t.attackers = boltsIn(level, n); t.speed = level; table(level, n, t.hits); g.sound(1); yield* wave(g, 'contests.wave', { level, wave: n }, t); t.hits = Math.min(5, t.hits); table(level, n, t.hits); g.tell({ e: 'wave', level, wave: n, hits: t.hits }); if (t.hits > 4) break;
      g.say('contests.completed', { level, wave: n, hits: t.hits }); g.sound(1); if (++n > 3) { n = 1; if (++level > 7) break; }
    }
    last = t.last; g.say('contests.endOfSession');
    const by = markFor(level, n) - best(g, school); // 2000-2340. What you lose for a bad day you lose for good, too
    if (!by) { g.sound(30); g.say('contests.noGains', { stat }); } else {
      g.sound(by > 0 ? 36 : 29); g.say(by > 0 ? 'contests.goneWell' : 'contests.wastedTime'); s.dealings[weapon ? 'agilityTraining' : 'enduranceTraining'] += by; g.change(what, by);
      g.say(by > 0 ? (by > 1 ? 'contests.increaseMany' : 'contests.increaseOne') : by < -1 ? 'contests.decreaseMany' : 'contests.decreaseOne', { stat: Stat, by: Math.abs(by) }); if (by > 0) g.sound(2);
    }
    g.say('contests.currentStat', { stat, now: h[what] }); if (!(yield* g.yes('contests.trainMore'))) break; if (h.gold < 50) { g.say('contests.noGoldToTrain'); break; } g.change('gold', -50); // 2900-2940
  }
  g.sound(1); s.table = null; g.tell({ e: 'game', game: 'stadium', on: false }); // 2960
}
/** Your best mark, which is also your last. [ST%(20), ST%(21)] */
const best = (g: Game, school: School) => g.s.dealings[school === 'weapon' ? 'agilityTraining' : 'enduranceTraining'];
/** What is filled into the briefing. 9030, 9080 */
const SAID: Record<string, ((weapon: number, stat: string) => Record<string, string>) | undefined> = {
  brief1: (w) => ({ what: w ? 'weapons' : 'armor' }), brief3: (w) => ({ what: w ? 'weapon' : 'armor', verb: w ? 'shoot' : 'block' }), brief4: (_, stat) => ({ stat }), brief5: (_, stat) => ({ stat }),
};
