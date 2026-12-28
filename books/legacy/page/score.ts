// The band in the page: which piece belongs where, and the coming and going of the pieces. page/music/ has the pieces and plays them; page/sound.ts asks for them, and keeps to the original's own
// sound wherever the band cannot be had. A trial (docs/decisions.md, 27 December 2026, midnight).
//
// There is never more than one piece, and one player for all of them. Nobody waits for it: a piece is made ready beside the game and comes in softly. The theme is a recording and begins with its first note.
import type { Where } from './noise.ts';

export type Piece = 'theme' | 'land' | 'museum';
/** Places without a piece of their own have none; nothing is stretched over them. The sea is open country until it has its own. */
const AT: Partial<Record<Where['place'], Piece>> = { overworld: 'land', museum: 'museum' };
export const pieceAt = (w: Where | null): Piece | null => (w && !w.fight && !w.alarm && AT[w.place]) || null;

/** What plays: page/music/player.ts and, for the theme, page/music/recording.ts, or something like them in a test. */
export interface Plays { play(name: string, fade?: number): Promise<void>; stop(fade?: number): void; readonly ready: number; readonly sounding: number }
/** The room it plays in: loud or silent, and its clock stopped or going. */
export interface Hall { player: Plays; /** To 0 or 1, over so many seconds. */ gate(to: number, over: number): void; run(on: boolean): void }
export interface Clock { set(f: () => void, ms: number): unknown; clear(t: unknown): void; now(): number }
const CLOCK: Clock = { set: (f, ms) => setTimeout(f, ms), clear: (t) => clearTimeout(t as number), now: () => performance.now() };
/** Thousandths of a second. A change of place counts only once it has lasted: whoever is in and out of a door hears nothing of it. */
export const PATIENCE = 1200, /** From one place to the next. */ FADE = 1600, /** The theme is stopped. */ BRISK = 450, /** It comes in. */ SOFT = 1500,
  /** How long a piece is kept, standing still, while the hero is where none plays; it goes on from there when he comes back. */ KEEP = 120_000, /** After this the theme is not waited for any more, */ LATE = 8000, /** and what could not be had is not asked for again so soon. */ SULK = 60_000;

export class Band {
  private hall: Hall; private clock: Clock; private lost: (p: Piece) => void;
  /** The piece that is there: heard, being made ready, or kept. */ now: Piece | null = null; private wish: Piece | null = null; private heard = false; private made = false; private held = false; private seen = true; private load = 0; private turn = 0; private timer: unknown; private letting: unknown; private late: unknown; private bad = new Map<Piece, number>();
  /** `lost` is told when a piece cannot be had. */
  constructor(hall: Hall, lost: (p: Piece) => void = () => {}, clock: Clock = CLOCK) { this.hall = hall; this.lost = lost; this.clock = clock; }
  can(p: Piece) { return (this.bad.get(p) ?? -1) < this.clock.now(); }
  /** What should be heard from now on. `soon` is for places. `keep` holds on to what was playing, for whoever is only away for a while. */
  want(p: Piece | null, soon: boolean, keep: boolean) {
    if (p && !this.can(p)) p = null; if (p === this.wish && (p !== null || keep)) return; this.wish = p; this.clock.clear(this.timer); if (p === this.now && (this.heard || !p)) return;
    this.timer = this.clock.set(() => void this.change(keep, soon), !soon || (p && p === this.now) ? 0 : PATIENCE);
  }
  private async change(keep: boolean, soon: boolean) {
    const p = this.wish, turn = ++this.turn; this.clock.clear(this.letting);
    if (p && p === this.now) { this.heard = true; this.held = false; this.go(); if (this.made) this.hall.gate(1, SOFT / 1000); return; } // on from where it was
    if (this.now) { const over = soon ? FADE : BRISK; if (this.heard && this.made) { this.heard = false; this.hall.gate(0, over / 1000); await new Promise<void>((ok) => this.clock.set(ok, over)); if (turn !== this.turn) return; } this.heard = false; if (!p && keep) { this.held = true; this.go(); this.letting = this.clock.set(() => this.drop(), KEEP); return; } }
    this.drop(); if (!p) return; const load = ++this.load; this.now = p; this.heard = true; this.go(); this.hall.gate(p === 'theme' ? 1 : 0, 0); if (p === 'theme') this.late = this.clock.set(() => this.fail(p, load), LATE);
    try { await this.hall.player.play(p, 0); } catch { this.fail(p, load); return; } if (load !== this.load) return; this.clock.clear(this.late); this.made = true; if (this.heard && p !== 'theme') this.hall.gate(1, SOFT / 1000);
  }
  private fail(p: Piece, load: number) { if (load !== this.load) return; this.bad.set(p, this.clock.now() + SULK); this.drop(); this.wish = null; this.lost(p); }
  private drop() { this.load++; this.clock.clear(this.late); this.clock.clear(this.letting); if (this.now) this.hall.player.stop(0); this.now = null; this.heard = this.made = this.held = false; this.go(); }
  private go() { this.hall.run(this.seen && !!this.now && !this.held); }
  /** Out of sight it stands still. */
  show(on: boolean) { this.seen = on; this.go(); }
  /** What it costs: sounds at once, and the milliseconds the last piece took to be ready. Null when nothing is heard. */
  cost() { return this.made && this.heard ? { sounds: this.hall.player.sounding, ready: this.hall.player.ready } : null; }
}
