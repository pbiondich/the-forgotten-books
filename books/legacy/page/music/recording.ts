// The theme of the new look: Paul's orchestral recording, page/music/recording/ (docs/music.md says where it comes from). It is a stream and not a score: the browser plays it while it comes in, and little of it is ever in memory.
export const RECORDING = 'medieval-orchestral.mp3';
/** It was made 2.7 decibels louder than our band's setting (−14.2 LUFS against −16.9), and is brought down to it. */
const LEVEL = 0.733;
/** A moment of nothing. A browser that lets an element play only after a touch lets it play ever after, also at the ending, where nobody touches anything. */
const NOTHING = 'data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQgAAACAgICAgICAgA==';

export class Recording {
  private el = new Audio(); private where: string; private wanted = false; private on = false; private free = false; private no: ((e: unknown) => void) | null = null;
  /** how long the last start took, for whoever measures */ ready = 0;
  constructor(ctx: AudioContext, to: AudioNode, where: string) { const g = ctx.createGain(); g.gain.value = LEVEL; this.where = where; this.el.preload = 'none'; ctx.createMediaElementSource(this.el).connect(g).connect(to); }
  get sounding() { return this.wanted && !this.el.paused && !this.el.ended ? 1 : 0; }
  /** At every touch, until it was once let through. */
  touched() { if (this.free || this.wanted) return; this.el.src = NOTHING; this.el.play().then(() => { this.free = true; }, () => {}); }
  /** From the beginning, once. Settled as soon as it sounds; fails if it cannot be had or may not play. */
  play() {
    const began = performance.now(), el = this.el; this.wanted = true; this.no?.(new Error('begun again'));
    return new Promise<void>((ok, no) => { this.no = no; el.onplaying = () => { if (!this.wanted) return; this.free = true; this.ready = performance.now() - began; ok(); }; el.onerror = () => no(new Error('no recording')); el.src = this.where + RECORDING; this.go(); });
  }
  /** Out of sight it stands still, and goes on from there. */
  run(on: boolean) { this.on = on; this.go(); }
  private go() { if (!this.wanted) return; if (!this.on) return this.el.pause(); if (this.el.ended) return; this.el.play().catch((e) => { if (e?.name !== 'AbortError') this.no?.(e); }); }
  stop() { if (!this.wanted) return; this.wanted = false; this.el.pause(); this.no?.(new Error('stopped')); this.no = null; this.el.onplaying = this.el.onerror = null; this.el.removeAttribute('src'); this.el.load(); }
}
