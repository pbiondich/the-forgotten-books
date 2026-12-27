// A brush with a creature you have met before: settled on the map, where you stand, as every meeting was in the original.
// The rules and the odds are those of any other fight; only the telling is short. First meetings and bosses get src/spectacle.ts.
import type { Event, Fight } from './game.ts';

export type Meet = 'first' | 'all' | 'none';
/** Whether this fight stays on the map. `f.known` says the hero has met this creature before. */
export const settledHere = (f: Fight | null | undefined, meet: Meet = 'first') => !!f && !f.boss && !f.set && !f.cast && (meet === 'none' || (meet === 'first' && !!f.known));

const AROUND: [number, number][] = [[1, 0], [-1, 0], [1, -1], [-1, -1], [1, 1], [-1, 1], [0, -1], [0, 1]]; // beside the hero first, so that nobody hides him
export interface Foe { i: number; x: number; y: number; hp: number; max: number; /** 0 standing to 1 gone */ gone: number }
/** How long the sword takes to land, and a foe to fall. */
const LANDS = 100, FALLS = 260;

export class Brush {
  readonly f: Fight; readonly spots: { x: number; y: number }[]; private hp: number[]; private fell = new Map<number, number>(); private over = Infinity;
  /** `good` says whether a square is a likely place for a creature to stand. */
  constructor(f: Fight, x: number, y: number, dir: number, good: (x: number, y: number) => boolean) {
    this.f = f; this.hp = f.foes.map((q) => q.hp); f.foes.forEach((q, i) => { if (q.hp <= 0) this.fell.set(i, -1e9); });
    const all = AROUND.map(([a, b]) => ({ x: x + (dir === 3 ? -a : a), y: y + b })), liked = all.filter((p) => good(p.x, p.y)); this.spots = [...liked, ...all.filter((p) => !liked.includes(p))].slice(0, f.foes.length);
  }
  /** Take in what the rules have just settled, and say it as things that happen on the map. */
  take(events: readonly Event[], now: number): Event[] {
    const bolt = events.some((e) => e.e === 'spellFoe'), whine = events.some((e) => e.e === 'aura'); this.f.foes.forEach((q, i) => { if (q.hp <= 0 && !this.fell.has(i)) this.fell.set(i, now + (bolt || whine ? 230 : LANDS)); this.hp[i] = Math.max(0, q.hp); });
    return events.flatMap((e): Event[] => { const p = 'i' in e ? this.spots[e.i] : null; if (!p) return e.e === 'win' || e.e === 'meet' ? [] : [e];
      return e.e === 'spellFoe' ? [{ e: 'bolt', tx: p.x, ty: p.y, spell: e.spell }] : e.e === 'hitFoe' || e.e === 'missFoe' ? [{ e: 'hitPerson', id: e.i, amount: e.e === 'hitFoe' ? e.amount : 0, ...p }] : [e]; });
  }
  /** The fight is over; what is falling may finish falling. */
  end(now: number) { this.over = now + LANDS + FALLS + 150; }
  done(now: number) { return now > this.over; }
  /** Those still to be drawn. */
  foes(now: number): Foe[] { return this.spots.flatMap((p, i) => { const t = this.fell.get(i), gone = t === undefined ? 0 : Math.min(1, Math.max(0, (now - t) / FALLS)); return gone >= 1 ? [] : [{ i, ...p, hp: this.hp[i], max: this.f.foes[i].max, gone }]; }); }
  at(x: number, y: number) { return this.spots.findIndex((p, i) => p.x === x && p.y === y && this.hp[i] > 0); }
}
