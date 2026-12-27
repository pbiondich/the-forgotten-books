// Runs the two games that are played by hand, Flip-Flop and the stadium: keeps their machines (src/contests/) going at the right pace, takes what the player presses, and
// gives the rules their answer. The rules decide; see docs/port-map.md, "Contests played by hand".
//
// Both stand still while the menu is open or the page is out of sight. The stadium begins when the player says so, and so does a ball that was waiting in a saved
// game; everything else keeps the original's times.
import { boardAt, LONGEST, SCRAMBLE, type Board } from '../src/contests/flipflop.ts';
import { arenaOf, type Arena } from '../src/contests/stadium.ts';
import { FALL, PAYS, SEEN_AT_ROW, SEEN_DOWN } from '../src/pack/contests.ts';
import type { Dir, Table } from '../src/state.ts';
import type { Answer, Question } from '../src/turn.ts';
import type { ArenaNow, BoardNow } from './boards.ts';
import { ballAt, bucketAt } from './boards.ts';
import { button, h } from './dom.ts';
import type { Noise } from './noise.ts';
import { icon } from './prefs.ts';
import { arena as ARENA_SOUNDS, ball as BALL, click, done, sweeps, sweepsLast, tick } from './sound/made.ts';
import { W } from './words.ts';

type Asked = Extract<Question, { ask: 'contest' }>;
type Phase = 'rest' | 'ready' | 'scramble' | 'choose' | 'let go' | 'fall' | 'after' | 'title' | 'run';
export interface Host { noise: Noise; answer(a: Answer): void; draw(): void; /** The edge of the picture turns red, or back. */ late(on: boolean): void; hurt(): void; gold(): number; /** On a phone: the bet and the colour, which the picture there leaves out. */ told(): HTMLElement | null }
const EASY = 2, HASTE = 8, AFTER = 130, /** The ball lies in its bucket for a moment before anybody speaks. */ RESTS = 50, /** Beats for which a touch counts at the least, so that a quick one is not missed between two looks. */ TOUCH = 7;

export class Contest {
  private o: Host; private phase: Phase = 'rest'; private q: Asked | null = null; private over = 0;
  // Flip-Flop
  private board: Board | null = null; private key = ''; private turned: number | null = null; private t = 0; private before = 0; private way: number[] | null = null; private fallen: (() => void) | null = null; private number: number | null = null;
  // the stadium
  private arena: Arena | null = null; private to: Dir | null = null; private fire = false; private least = 0; private firing = 0; private begun = false;
  constructor(o: Host) { this.o = o; }

  /** What lies on the table has changed: a board goes on from there, unless it is the one that is running already. */
  sync(t: Table | null) {
    if (t?.game !== 'flipflop') { if (this.board) this.stop(); if (t?.game !== 'stadium') this.arena = null; return; }
    const key = [t.seed, t.bumpers, t.since, t.interval].join(); if (key !== this.key) { this.key = key; this.board = boardAt(t); this.before = 0; if (this.phase === 'after' || this.phase === 'let go') this.phase = 'rest'; }
  }
  stop() { this.phase = 'rest'; this.q = null; this.board = null; this.key = ''; this.arena = null; this.number = null; this.way = null; this.o.late(false); this.fallen?.(); this.fallen = null; this.hands(null, false); }
  /** A question of this kind is put. `cold` when nobody has seen it coming, because a saved game was taken up in the middle of it. */
  ask(q: Asked, cold: boolean) { if (this.q === q) return; this.q = q; this.over = 0; if (q.contest === 'flipflop') { this.number = null; if (cold) this.phase = 'ready'; else this.scramble(); } else { this.arena = arenaOf(q); this.begun = false; this.phase = 'ready'; } }
  /** Whether the player's hands belong to this game now, and not to the buttons. */
  get live() { return this.phase === 'run' || this.phase === 'title'; }

  // ---- the clock
  frame(ms: number, calm: boolean) {
    const n = Math.min(100, ms) / 1000; this.turned = null;
    if (this.phase === 'title') { this.t -= ms; if (this.t <= 0) { this.phase = 'run'; this.o.draw(); } return; } if (this.phase === 'run') return this.beats(n); if (!this.board) return;
    this.over += n * 60; const ticks = Math.floor(this.over); this.over -= ticks; for (let i = 0; i < ticks && this.board; i++) this.tick(calm);
  }
  private tick(calm: boolean) {
    const b = this.board!, turn = () => { const i = b.tick(); if (i !== null) { this.turned = i; this.o.noise.poke(click()); } };
    switch (this.phase) {
      case 'rest': if (b.interval && !calm && this.before < LONGEST) { turn(); this.before++; } break; // while he thinks about his bet
      case 'scramble': { const was = b.interval; b.interval = EASY; turn(); b.interval = was; if (++this.t >= SCRAMBLE) { this.phase = 'choose'; this.t = 0; this.pass(); this.o.draw(); } break; }
      case 'choose': turn(); if (++this.t >= this.q!.terms.limit) this.go(6); else this.pass(); break;
      case 'fall': { if (this.t >= SEEN_DOWN) { if (++this.t >= SEEN_DOWN + RESTS) { this.phase = 'after'; this.t = 0; this.fallen?.(); this.fallen = null; } break; } const was = this.t++, count = (t: number) => Math.floor((t * FALL) / SEEN_DOWN); if (count(this.t) > count(was)) turn(); /* the board counts a little more slowly than the time goes by */ break; }
      case 'after': { if (!this.q || !b.interval || this.t++ > AFTER) break; const was = b.interval; b.interval = HASTE; turn(); b.interval = was; break; }
    }
  }

  // ---- Flip-Flop
  private scramble() { this.phase = 'scramble'; this.t = 0; this.over = 0; }
  /** The house counts: a tick at the start of each round of waiting. */
  private pass() {
    const { limit, passes, practice } = this.q!.terms, long = limit / passes, n = Math.floor(this.t / long), left = passes - n; const bar = document.getElementById('time'); if (bar) bar.style.width = `${100 * (1 - this.t / limit)}%`; if (this.t && Math.floor((this.t - 1) / long) === n) return;
    this.o.noise.poke(tick(practice ? 10 : left > 3 ? 10 : left > 1 ? 12 : 16)); if (left === 1 && !practice) this.o.late(true);
  }
  private go(bucket: number) { if (this.phase !== 'choose') return; const ticks = this.t; this.phase = 'let go'; this.number = bucket; this.o.late(false); this.o.answer({ ticks, bucket, before: this.before }); }
  /** The ball falls as the rules have it. */
  fall(way: number[]) { if (!this.board) return Promise.resolve(); this.phase = 'fall'; this.way = way; this.t = 0; this.over = 0; this.o.noise.poke(BALL(SEEN_AT_ROW, SEEN_DOWN)); return new Promise<void>((ok) => { this.fallen = ok; }); }
  /** A press on the picture. */
  bucket(x: number, y: number, wide: number) { const n = this.phase === 'choose' ? bucketAt(x + 320 - wide, y) : null; if (n) this.go(n); }
  boardNow(t: Table & { game: 'flipflop' }): BoardNow { const up = this.phase === 'fall' || this.phase === 'after'; return { bumpers: this.board?.bumpers ?? boardAt(t).bumpers, turned: this.turned, ball: up && this.way ? ballAt(this.way, this.phase === 'after' ? SEEN_DOWN : Math.min(this.t, SEEN_DOWN)) : ballAt([], 0), gold: this.o.gold(), bet: t.bet, number: this.number, red: t.bet ? t.red : null }; }

  // ---- the stadium
  private begin() { if (this.phase !== 'ready' || !this.arena) return; const level = this.q!.terms.speed; this.begun = true; this.phase = 'title'; if (level) { this.o.noise.poke(sweeps(level)); this.t = sweepsLast(level) + 300; } else this.t = 500; this.o.draw(); }
  /** What the player points to, and whether he shoots. */
  hands(to: Dir | null, fire: boolean) { if (to !== null || !this.least) this.to = to; if (to !== null) this.least = TOUCH; if (fire) this.firing = TOUCH; this.fire = fire; this.let = to === null; }
  private let = true;
  turn(d: Dir | -1) { this.hands(d < 0 ? null : (d as Dir), this.fire); }
  shoot(on: boolean) { this.fire = on; if (on) this.firing = TOUCH; }
  private beats(n: number) {
    const a = this.arena!; this.over += n * a.beats; const beats = Math.floor(this.over); this.over -= beats;
    for (let i = 0; i < beats && !a.over; i++) { a.step(this.to, this.fire || this.firing > 0); if (this.least && !--this.least && this.let) this.to = null; if (this.firing) this.firing--; for (const x of a.news) if (x.what !== 'arrow') { this.o.noise.poke(ARENA_SOUNDS[x.what](a.beats)); if (x.what === 'hit') this.o.hurt(); } }
    if (a.over) { this.phase = 'rest'; this.hands(null, false); this.o.noise.poke(done()); this.o.answer({ hits: a.hits, last: a.last }); }
  }
  arenaNow(t: Table & { game: 'stadium' }): ArenaNow { const a = this.arena; return { weapon: t.school === 'weapon', facing: a?.facing ?? 0, bolts: a?.bolts ?? [], arrows: a?.arrows ?? [], waiting: a?.waiting ?? 0, hits: Math.min(this.q?.terms.limit === 4 ? 5 : 11, a?.hits ?? t.hits), title: (this.phase === 'ready' || this.phase === 'title') && this.q ? this.q.text : null }; }

  // ---- beside the picture
  /** While the ball falls: what has been chosen, still in its place. */
  standing(): HTMLElement | null { return this.q?.contest === 'flipflop' && this.board ? this.panel(this.q) : null; }
  panel(q: Asked): HTMLElement {
    const wait = this.phase === 'scramble', head = h('h2', {}, wait ? W.contest.wait : q.text);
    if (q.contest === 'flipflop') {
      if (this.phase === 'ready') return h('div', { cls: 'asks' }, head, button(W.contest.go, () => { this.scramble(); this.o.draw(); }, { cls: 'main', k: 'go' }));
      return h('div', { cls: 'asks picks buckets' }, head, ...[1, 2, 3, 4, 5, 6].map((n) => { const b = button(String(n), () => this.go(n), { k: 'bucket' + n, note: W.contest.pays(PAYS[n - 1]), cls: this.number === n ? 'taken' : '' }) as HTMLButtonElement; b.disabled = this.phase !== 'choose'; return b; }), this.o.told(), q.terms.practice ? null : h('div', { cls: 'time', role: 'presentation' }, h('i', { id: 'time' })));
    }
    const weapon = !!q.terms.weapon, how = h('p', {}, `${weapon ? W.contest.shoot : W.contest.block} ${matchMedia('(pointer: coarse)').matches ? W.contest.touch : weapon ? W.contest.shootKeys : W.contest.blockKeys}`); if (this.phase === 'ready') return h('div', { cls: 'asks' }, head, how, button(W.contest.go, () => this.begin(), { cls: 'main', k: 'go', key: 'Enter' }));
    const arrow = (k: 'north' | 'east' | 'south' | 'west', d: Dir) => { const b = button(icon({ north: 'up', east: 'right', south: 'down', west: 'left' }[k]) as unknown as Node, () => { /* by the finger, below */ }, { k: 'face' + k, cls: `way ${k}`, label: W[k] }), up = () => this.hands(null, false); b.addEventListener('pointerdown', (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* gone already */ } this.hands(d, weapon); }); for (const e of ['pointerup', 'pointercancel'] as const) b.addEventListener(e, up); return b; };
    return h('div', { cls: 'asks ways arena' }, head, arrow('north', 0), arrow('west', 3), arrow('east', 1), arrow('south', 2));
  }
  /** What is to be done, said once more under the picture for whoever has a keyboard. */
  get started() { return this.begun; }
}
