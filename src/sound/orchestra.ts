// Plays the written music: who sits where, how each note starts and stops, and the echo of the hall.
// Works on a live audio engine and on an offline one, so that the score can be measured in a test.
import { Bank, loopOf, noteOf, type Key } from './bank.ts';
import type { Layer, Tune } from './score.ts';

interface Seat { gain: number; pan: number; hall: number; a: number; r: number; /** lowpass, as multiples of the note at soft and loud */ open?: [number, number]; /** seconds a short bow stroke rings */ stroke?: number; from?: string; low?: number }
/** The orchestra as you would see it from the stalls: violins left, basses right, brass and drums behind. */
export const SEATS: Record<string, Seat> = {
  strings: { gain: 0.508, pan: -0.12, hall: 0.4, a: 0.16, r: 0.42 }, violins: { gain: 0.6, pan: -0.34, hall: 0.38, a: 0.07, r: 0.26, from: 'strings' }, basses: { gain: 0.72, pan: 0.26, hall: 0.24, a: 0.06, r: 0.25, from: 'strings' },
  spicc: { gain: 1.33, pan: -0.2, hall: 0.3, a: 0.006, r: 0.09, stroke: 0.15, open: [7, 20], from: 'strings' }, chug: { gain: 1.2, pan: 0.2, hall: 0.24, a: 0.006, r: 0.1, stroke: 0.17, open: [9, 26], from: 'strings' }, tremolo: { gain: 0.5, pan: -0.1, hall: 0.4, a: 0.25, r: 0.4, from: 'strings' },
  fiddle: { gain: 0.63, pan: -0.24, hall: 0.3, a: 0.045, r: 0.13 }, cello: { gain: 0.682, pan: 0.18, hall: 0.36, a: 0.07, r: 0.22 }, flute: { gain: 0.708, pan: 0.12, hall: 0.42, a: 0.04, r: 0.12 }, recorder: { gain: 0.612, pan: 0.16, hall: 0.3, a: 0.022, r: 0.07 }, oboe: { gain: 0.704, pan: -0.06, hall: 0.4, a: 0.035, r: 0.12 },
  horn: { gain: 0.662, pan: -0.3, hall: 0.55, a: 0.055, r: 0.24, open: [4, 14] }, trumpet: { gain: 0.567, pan: 0.22, hall: 0.46, a: 0.022, r: 0.14, open: [4, 16] }, trombone: { gain: 0.6, pan: 0.34, hall: 0.44, a: 0.035, r: 0.2, open: [5, 22] },
  choir: { gain: 0.56, pan: 0, hall: 0.7, a: 0.2, r: 0.55 }, chant: { gain: 0.7, pan: 0, hall: 0.6, a: 0.03, r: 0.2, from: 'choir' }, hush: { gain: 0.44, pan: 0.06, hall: 0.75, a: 0.4, r: 0.9 }, organ: { gain: 0.66, pan: 0, hall: 0.75, a: 0.03, r: 0.12 }, pipe: { gain: 0.42, pan: -0.1, hall: 0.7, a: 0.04, r: 0.14 }, glass: { gain: 0.3, pan: 0.2, hall: 0.8, a: 0.6, r: 1.2 }, deep: { gain: 0.468, pan: 0, hall: 0.2, a: 0.8, r: 1.4 },
  harp: { gain: 0.285, pan: 0.38, hall: 0.42, a: 0, r: 0.9 }, lute: { gain: 0.374, pan: -0.2, hall: 0.24, a: 0, r: 0.16 }, harpsichord: { gain: 0.52, pan: 0.26, hall: 0.34, a: 0, r: 0.1 }, pizz: { gain: 0.5, pan: 0.14, hall: 0.36, a: 0, r: 0.3 }, celesta: { gain: 0.34, pan: 0.32, hall: 0.6, a: 0, r: 0.8 }, glock: { gain: 0.143, pan: 0.3, hall: 0.55, a: 0, r: 1.2 }, bell: { gain: 0.528, pan: -0.36, hall: 0.6, a: 0, r: 3 },
  timpani: { gain: 0.62, pan: 0.16, hall: 0.4, a: 0, r: 0.6 }, taiko: { gain: 0.48, pan: -0.08, hall: 0.36, a: 0, r: 0.8 }, boom: { gain: 0.6, pan: 0, hall: 0.3, a: 0, r: 1 }, frame: { gain: 0.672, pan: 0.1, hall: 0.26, a: 0, r: 0.4 }, tap: { gain: 0.528, pan: 0.18, hall: 0.24, a: 0, r: 0.2 }, snare: { gain: 0.884, pan: 0.06, hall: 0.36, a: 0, r: 0.3 }, tamb: { gain: 0.51, pan: 0.34, hall: 0.26, a: 0, r: 0.3 }, shaker: { gain: 0.384, pan: -0.36, hall: 0.18, a: 0, r: 0.1 }, block: { gain: 0.6, pan: 0.36, hall: 0.36, a: 0, r: 0.1 }, crash: { gain: 0.476, pan: 0.2, hall: 0.34, a: 0, r: 2 }, swell: { gain: 0.442, pan: 0.2, hall: 0.34, a: 0, r: 0.3 }, gong: { gain: 0.7, pan: -0.2, hall: 0.4, a: 0, r: 3 },
};
export const DRUMS = new Set(['taiko', 'boom', 'frame', 'tap', 'snare', 'tamb', 'shaker', 'block', 'crash', 'swell', 'gong']);
/** Each instrument is made at every fourth note, and moved up or down by two at the most. */
export const keyOf = (inst: string, m: number): Key => (DRUMS.has(inst) ? `v:${inst}:60` : `v:${SEATS[inst].from ?? inst}:${Math.round(m / 4) * 4}`);
export const needs = (t: Tune): Set<Key> => new Set(t.notes.map((n) => keyOf(n.i, n.m)));

export interface Mood { night: number; heat: number }
const share = (l: Layer, m: Mood) => (l === 'day' ? 1 - m.night : l === 'night' ? m.night : l === 'heat' ? m.heat : l === 'calm' ? 1 - m.heat : 1);

/** One performance of one tune. */
export class Player {
  tune: Tune; private ctx: BaseAudioContext; private bank: Bank; private bus: GainNode; private wet: GainNode; private chairs = new Map<string, { seat: Seat; in: GainNode }>(); private layers = new Map<Layer, GainNode[]>();
  private i = 0; private zero: number; private spb: number; private mood: Mood; ended = Infinity; private sounding = new Set<AudioBufferSourceNode>(); missed = 0;
  constructor(ctx: BaseAudioContext, bank: Bank, tune: Tune, dry: AudioNode, hall: AudioNode, at: number, mood: Mood, from = 0, fadeIn = 0) {
    this.ctx = ctx; this.bank = bank; this.tune = tune; this.spb = 60 / tune.bpm; this.zero = at - from * this.spb; this.mood = { ...mood };
    this.bus = ctx.createGain(); this.wet = ctx.createGain(); this.bus.connect(dry); this.wet.connect(hall);
    for (const g of [this.bus.gain, this.wet.gain]) { const to = tune.gain * (g === this.wet.gain ? tune.room : 1); if (fadeIn) { g.setValueAtTime(0.0001, at); g.linearRampToValueAtTime(to, at + fadeIn); } else g.value = to; }
    this.i = tune.notes.findIndex((n) => n.t >= from - 1e-6); if (this.i < 0) this.i = 0;
  }
  /** Where the music has got to, in beats. */
  beat(at: number) { return (at - this.zero) / this.spb; }
  /** The next time a bar begins. */
  bar(after: number) { const b = Math.ceil(this.beat(after) / this.tune.beats - 0.02) * this.tune.beats; return this.zero + b * this.spb; }
  /** The start of the part now playing, or of the next if this one is mostly done, so that a tune can be taken up again later. */
  mark(at: number) { const b = this.beat(at), m = this.tune.marks; let i = m.length - 1; while (i > 0 && m[i] > b) i--; const end = m[i + 1] ?? this.tune.len; return b > m[i] + (end - m[i]) * 0.4 ? m[i + 1] ?? this.tune.back : m[i]; }
  private chair(inst: string, layer: Layer) {
    const id = inst + layer; let c = this.chairs.get(id); if (c) return c; const seat = SEATS[inst], g = this.ctx.createGain(), pan = this.ctx.createStereoPanner(), send = this.ctx.createGain(); g.gain.value = share(layer, this.mood); pan.pan.value = seat.pan; send.gain.value = seat.hall; g.connect(pan); pan.connect(this.bus); g.connect(send).connect(this.wet);
    if (layer) this.layers.set(layer, [...(this.layers.get(layer) ?? []), g]); c = { seat, in: g }; this.chairs.set(id, c); return c;
  }
  setMood(m: Mood, at: number, sec: number) { this.mood = { ...m }; for (const [l, gs] of this.layers) for (const g of gs) g.gain.setTargetAtTime(share(l, m), at, sec / 3); }
  /** Lay out everything due before `until`. */
  schedule(until: number) {
    const { notes, len, back, loop, rest } = this.tune; if (!notes.length) return;
    for (let guard = 0; guard < 4000; guard++) {
      if (this.i >= notes.length) { if (!loop) { this.ended = Math.min(this.ended, this.zero + len * this.spb); return; } this.zero += (len - back) * this.spb + rest; this.i = notes.findIndex((n) => n.t >= back - 1e-6); }
      const n = notes[this.i], at = this.zero + n.t * this.spb; if (at >= until || at >= this.ended) return; this.i++;
      if (at > this.ctx.currentTime - 0.03) this.sound(n.i, n.m, at, n.d * this.spb, n.v, n.l);
    }
  }
  private sound(inst: string, m: number, at: number, dur: number, v: number, layer: Layer) {
    if (layer && share(layer, this.mood) < 0.02) return; const b = this.bank.has(keyOf(inst, m)); if (!b) { this.missed++; this.bank.want([keyOf(inst, m)], true); return; }
    const c = this.ctx, { seat, in: to } = this.chair(inst, layer), src = c.createBufferSource(), g = c.createGain(), lp = loopOf(b), drum = DRUMS.has(inst); at = Math.max(at, c.currentTime); src.buffer = b;
    src.playbackRate.value = drum ? 2 ** (m / 12) : 2 ** ((m - noteOf(b)) / 12); const top = seat.gain * v ** 1.45 * 0.8; let end: number;
    if (lp) {
      src.loop = true; src.loopStart = lp[0]; src.loopEnd = lp[1]; const hold = seat.stroke ? Math.min(dur, seat.stroke) : dur, a = Math.min(seat.a * (1.25 - v * 0.5), hold * 0.6);
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(top, at + a);
      if (seat.stroke) g.gain.setTargetAtTime(top * 0.35, at + a, 0.05); else if (hold > 1.1) { g.gain.linearRampToValueAtTime(top * 1.12, at + hold * 0.5); g.gain.linearRampToValueAtTime(top * 0.86, at + hold); } // long notes breathe
      const off = Math.max(at + a, at + hold - 0.01); g.gain.setTargetAtTime(0, off, seat.r / 3.2); end = off + seat.r * 1.9;
    } else { g.gain.setValueAtTime(top, at); const off = at + Math.max(dur, 0.05); g.gain.setTargetAtTime(0, off, seat.r / 2.5); end = Math.min(at + b.duration / src.playbackRate.value, off + seat.r * 2.4); }
    let tail: AudioNode = src; if (seat.open) { const f = c.createBiquadFilter(), base = 440 * 2 ** ((m - 69) / 12), full = Math.min(16000, base * (seat.open[0] + (seat.open[1] - seat.open[0]) * v * v)); f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.setValueAtTime(full * 0.35, at); f.frequency.linearRampToValueAtTime(full, at + (seat.stroke ? 0.012 : 0.09)); f.frequency.setTargetAtTime(full * 0.72, at + 0.12, 0.3); src.connect(f); tail = f; }
    tail.connect(g).connect(to); src.start(at, lp && b.numberOfChannels > 1 ? lp[0] + Math.random() * (lp[1] - lp[0]) : 0); src.stop(end); this.sounding.add(src); src.onended = () => { this.sounding.delete(src); g.disconnect(); };
  }
  /** Fade away, starting at a moment, and stop writing notes. */
  fade(at: number, sec: number) {
    this.ended = Math.min(this.ended, at + sec); for (const g of [this.bus.gain, this.wet.gain]) { if ('cancelAndHoldAtTime' in g) (g as any).cancelAndHoldAtTime(at); else (g as AudioParam).cancelScheduledValues(at); g.setTargetAtTime(0, at, sec / 4); }
    for (const s of this.sounding) try { s.stop(at + sec * 1.5); } catch { /* already over */ }
  }
  shut() { this.bus.disconnect(); this.wet.disconnect(); }
}
