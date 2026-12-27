// Walking in the solid world. The rules move by squares and this does not change that: a step is asked of them for every square, one after another, and nothing
// is walked that they have not granted. What is new is only how it looks in between. The hero glides at an even pace, half his own width to a square, and
// while a direction is held the next step is asked for in the very picture in which the last one ends, so that he walks on without a stop. Two directions
// held together are two steps, one each way, seen as one slant (docs/how-it-works.md, "The solid world"). No drawing and no clock here: test/solid.test.ts drives it.
import type { Dir } from '../../src/state.ts';

/** What the rules say to a walker. */
export interface Rules { /** Whether a step may be asked for at all just now. */ free(): boolean; /** Whether a step that way would be taken, or would lead to something: a door, a raft. */ open(way: Dir): boolean; /** Take the step. True if the walk may go on at once; false if something has happened that has to be told first. */ step(way: Dir): boolean; /** Where the rules have him now. */ at(): { x: number; y: number } }
/** Steps on the way somewhere, for a press on the picture. */
export type Road = Dir[];
const SLANT = 0.76;

/** Seen from above: in towns and out of doors. */
export class Stride {
  x = 0; y = 0; /** How far he has walked, for his legs. */ gone = 0; moving = false; face: Dir = 2; road: Road = []; /** 4, to compare: then no slant. */ ways: 4 | 8 = 8;
  private held: Dir[] = []; private pulse: Dir | null = null; private pushed = ''; private first = true; private warm = 0;
  /** Put him somewhere without walking. */
  put(x: number, y: number) { this.x = x; this.y = y; this.moving = false; this.pushed = ''; }
  /** Go by a road, and then do something. */ private done: (() => void) | null = null; go(road: Road, done: (() => void) | null) { this.held = []; this.pulse = null; this.road = road; this.done = done; if (!road.length && done) { this.done = null; done(); } }
  press(way: Dir) { this.held = [...this.held.filter((d) => d !== way), way]; this.pulse = way; this.pushed = ''; this.road = []; }
  release(way?: Dir) { this.held = way === undefined ? [] : this.held.filter((d) => d !== way); this.pushed = ''; if (way === undefined) this.pulse = null; }
  /** Lean this way: up to two directions at a right angle, the stronger first. For a stick, or a pointer held down. */
  lean(ways: readonly Dir[]) { if (ways.join() === this.held.join()) return; this.held = [...ways]; this.pushed = ''; if (ways.length) { this.road = []; this.pulse = ways[0]; } }
  get wants() { return this.held.length > 0 || this.pulse !== null || this.road.length > 0; }
  private wish(): Dir[] { if (this.road.length) return [this.road[0]]; const l = this.held.length ? this.held : this.pulse !== null ? [this.pulse] : [], last = l.at(-1); if (last === undefined) return []; const other = this.ways === 8 ? [...l].reverse().find((d) => (d & 1) !== (last & 1)) : undefined; return other === undefined ? [last] : [last, other]; }
  /** A moment goes by. `pace` is squares a second. */
  run(dt: number, pace: number, r: Rules) {
    /* from a standstill he takes a moment to come up to his pace, so that a short tap is one step */ this.warm = this.moving ? this.warm + dt : 0; pace *= 0.62 + 0.38 * Math.min(1, this.warm / 0.16); let left = dt; const was = [this.x, this.y]; this.moving = false; if (this.first) { this.first = false; const p = r.at(); this.put(p.x, p.y); }
    for (let n = 0; n < 12; n++) {
      const to = { ...r.at() }, dx = to.x - this.x, dy = to.y - this.y, far = Math.max(Math.abs(dx), Math.abs(dy)); if (far > 2.6) { this.put(to.x, to.y); return; }
      if (far > 1e-6) { const each = pace * (Math.abs(dx) > 1e-6 && Math.abs(dy) > 1e-6 ? SLANT : 1), need = far / each; this.moving = true; if (need > left) { this.x += clampTo(dx, each * left); this.y += clampTo(dy, each * left); this.walked(was); return; } this.x = to.x; this.y = to.y; left -= need; }
      if (left <= 0) break; if (this.done && !this.road.length) { const f = this.done; this.done = null; if (r.free() && !this.held.length) f(); break; } const wish = this.wish(); if (!wish.length || !r.free()) break; const go = wish.filter((d) => r.open(d));
      if (!go.length) { const k = `${wish}@${to.x},${to.y}`; if (this.road.length) { this.road = []; this.done = null; } else if (this.pushed !== k) { this.pushed = k; this.face = wish[0]; this.pulse = null; r.step(wish[0]); } this.pulse = null; break; } // a push against what is in the way is told once
      this.face = go[0]; let on = true, turned = false; for (const d of go) { if (turned && !r.open(d)) continue; on = r.step(d); turned = true; if (!on || !r.free()) { on = false; break; } } this.pulse = null; if (this.road.length) this.road.shift(); if (!on) { this.road = []; this.done = null; }
      const now = r.at(); if (now.x === to.x && now.y === to.y) { this.road = []; this.done = null; break; }
    }
    this.walked(was);
  }
  private walked([x, y]: number[]) { this.gone += Math.hypot(this.x - x, this.y - y); }
}
const clampTo = (d: number, by: number) => Math.sign(d) * Math.min(Math.abs(d), by);

/** Through the hero's own eyes: steps ahead and back, and turns by quarters, all of them glides. The rules know a square and one of four ways to face; the picture goes there. */
export class Gait {
  x = 0; y = 0; /** In quarters, and it does not come round: 5 is east again. */ turn = 0; moving = false; turning = false; road: Road = []; /** Which way to look at the end of the road, and what to do then. */ end: Dir | null = null; done: (() => void) | null = null;
  private held: Dir[] = []; private queue: Dir[] = []; private pushed = ''; private first = true;
  put(x: number, y: number, face: Dir) { this.x = x; this.y = y; this.turn = face; this.moving = this.turning = false; }
  press(way: Dir) { this.held = [...this.held.filter((d) => d !== way), way]; if (this.queue.length < 2) this.queue.push(way); this.pushed = ''; this.stop(); }
  release(way?: Dir) { this.held = way === undefined ? [] : this.held.filter((d) => d !== way); this.pushed = ''; if (way === undefined) this.queue = []; }
  lean(ways: readonly Dir[]) { const w = ways.slice(0, 1); if (w.join() === this.held.join()) return; this.held = [...w]; this.pushed = ''; if (w.length) { this.stop(); this.queue = [w[0]]; } else this.queue = []; }
  /** Go by a road, look that way at the end of it, and then do something. */
  go(road: Road, end: Dir | null, done: (() => void) | null) { this.road = road; this.end = end; this.done = done; this.held = []; this.queue = []; }
  stop() { this.road = []; this.end = null; this.done = null; }
  get wants() { return this.held.length > 0 || this.queue.length > 0 || this.road.length > 0 || this.end !== null; }
  private since = 0;
  run(dt: number, pace: number, spin: number, r: Rules & { facing(): Dir }) {
    if (this.first) { this.first = false; const p = r.at(); this.put(p.x, p.y, r.facing()); } let left = dt; this.moving = this.turning = false; this.since += dt;
    const swing = () => { let by = (((r.facing() - this.turn) % 4) + 6) % 4 - 2; if (by === -2) by = 2; return by; };
    { const by = swing(), most = spin * dt, soft = Math.abs(by) * (1 - Math.exp(-dt * 13)), go = Math.min(Math.abs(by), Math.max(Math.min(most, soft * 1.35), dt * 0.4)); if (Math.abs(by) > 1e-4) { this.turning = Math.abs(by) > 0.02; this.turn += Math.sign(by) * go; } else this.turn = Math.round(this.turn); }
    for (let n = 0; n < 8; n++) {
      const to = { ...r.at() }, dx = to.x - this.x, dy = to.y - this.y, far = Math.max(Math.abs(dx), Math.abs(dy)); if (far > 2.2) { this.put(to.x, to.y, r.facing()); return; }
      if (far > 1e-6) { const need = far / pace; this.moving = true; if (need > left) { this.x += clampTo(dx, pace * left); this.y += clampTo(dy, pace * left); return; } this.x = to.x; this.y = to.y; left -= need; }
      if (!this.road.length && this.end === r.facing() && !this.queue.length) { const f = this.done; this.stop(); if (f && Math.abs(swing()) < 0.5) f(); else if (f) { this.end = r.facing(); this.done = f; } break; }
      const way = this.next(r.facing()); if (way === null || !r.free()) break; const side = way === 1 || way === 3; if (Math.abs(swing()) > (side ? 0.5 : 0.42)) break; // the next thing begins while the last turn is still coming round
      if (side) { if (!this.queue.length && !this.road.length && this.end === null && this.since < 0.36) break; this.since = 0; if (!this.road.length) this.queue.shift(); if (!r.step(way)) this.stop(); continue; }
      if (!r.open(way)) { const k = `${way}@${to.x},${to.y},${r.facing()}`; this.queue.shift(); this.stop(); if (this.pushed !== k) { this.pushed = k; r.step(way); } break; }
      if (this.road.length) this.road.shift(); else this.queue.shift(); if (!r.step(way)) { this.stop(); break; }
    }
  }
  /** What to do next, as the keys have it: 0 ahead, 1 turn right, 2 back, 3 turn left. A road is in the ways of the map, and is turned into that. */
  private next(facing: Dir): Dir | null { const to = this.road[0] ?? this.end; if (to !== undefined && to !== null) { const by = (to - facing + 4) & 3; return by === 0 ? (this.road.length ? 0 : null) : by === 3 ? 3 : 1; } return this.queue[0] ?? this.held.at(-1) ?? null; }
}
