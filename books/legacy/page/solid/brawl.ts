// Blows in a town: a guard struck or striking, a merchant struck down. The rules settle it all first; here somebody crosses the gap between two people, touches, and goes back. Nobody leaves his square.
import type { Dir } from '../../src/state.ts';
import type { Staged } from '../show.ts';
import { clamp, ease, lerp } from './kit.ts';

const OUT = 0.11, HOLD = 0.09, HOME = 0.16; export const LONG = (OUT + HOLD + HOME) * 1000;
const BOWS = new Set([6, 8]);
export interface Act { t: number; /** The guard who strikes or is struck; -1 for nobody or a merchant. */ guard: number; mine: boolean; hit: boolean; with: number; spell: boolean; /** Towards whom, and how far there is to go. */ dx: number; dy: number; landed: boolean }
export class Brawl {
  act: Act | null = null; white = new Map<number, number>(); red = 0;
  play(s: Staged, you: { x: number; y: number; face: Dir }, guards: readonly { x: number; y: number }[], pace: number): number {
    if (s.what === 'open') return 0; const at = s.at ?? -1, g = guards[at], far = g && g.x < 250 ? [g.x - you.x, g.y - you.y] : [[0, -2.4], [2.4, 0], [0, 2.4], [-2.4, 0]][you.face], l = Math.hypot(far[0], far[1]) || 1, go = Math.max(0.35, Math.min(2.2, l - 1.25)), k = s.what === 'blow' ? 1 : -1;
    this.act = { t: 0, guard: at, mine: s.what === 'blow', hit: s.hit, with: s.what === 'blow' ? s.with : -1, spell: s.what === 'blow' && s.spell, dx: (far[0] / l) * go * k, dy: (far[1] / l) * go * k, landed: false }; return LONG / pace;
  }
  /** Goes on by a moment; true in the one when the blow lands. */
  run(dt: number, pace: number): boolean { for (const [i, w] of this.white) if (w <= 0) this.white.delete(i); else this.white.set(i, w - dt * 5); this.red = Math.max(0, this.red - dt * 4); const a = this.act; if (!a) return false; a.t += dt * pace; if (a.t > OUT + HOLD + HOME) { this.act = null; return false; } if (a.t < OUT || a.landed) return false; a.landed = true; if (a.hit) { if (a.mine) this.white.set(a.guard, 1); else this.red = 1; } return true; }
  /** How far somebody is out of his place: -1 is the hero. */
  off(who: number): [number, number] {
    const a = this.act; if (!a) return [0, 0]; const shot = a.mine && (a.spell || BOWS.has(a.with)), k = a.t < OUT ? (a.t / OUT) ** 1.6 : a.t < OUT + HOLD ? 1 : 1 - ease(0, HOME, a.t - OUT - HOLD), struck = a.landed ? Math.sin(clamp((a.t - OUT) / (HOLD + HOME)) * Math.PI) * (a.hit ? 0.3 : 0.5) : 0, l = Math.hypot(a.dx, a.dy) || 1;
    if (a.mine ? who === -1 : who === a.guard) return shot ? [(-a.dx / l) * 0.18 * k, (-a.dy / l) * 0.18 * k] : [a.dx * k, a.dy * k]; if (a.mine ? who === a.guard && who >= 0 : who === -1) return [(a.dx / l) * struck, (a.dy / l) * struck]; return [0, 0];
  }
  /** The weapon in the hero's hand for the moment, and how it is turned. */
  get hand(): { with: number; turn: number; left: boolean } | null { const a = this.act; if (!a?.mine || a.spell || a.with <= 0) return null; return { with: a.with, turn: BOWS.has(a.with) ? 0 : a.t < OUT * 0.55 ? 6 : a.t < OUT ? 2 : -1, left: a.dx < -0.05 }; }
}
void lerp;
