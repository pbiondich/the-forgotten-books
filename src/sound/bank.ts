// Makes each sound the first time it is wanted and keeps it. The work happens in a background
// worker; where a page may not start one, it is done here in the gaps between pictures.
import { makeSynth, type Clip } from './synth.ts';

/** `v` an instrument at a pitch, `x` an effect and its version, `b` a bed of weather, `h` the hall. */
export type Key = `v:${string}:${number}` | `x:${string}:${number}` | `b:${string}` | 'h';
type Synth = ReturnType<typeof makeSynth>;
const make = (s: Synth, key: string): Clip => { const [kind, name, n] = key.split(':'); return kind === 'v' ? s.voice(name, +n) : kind === 'x' ? s.effect(name, +n) : kind === 'b' ? s.bed(name) : s.hall(2.9, 0.62); };

export class Bank {
  private kept = new Map<string, AudioBuffer>(); private queue: string[] = []; private asked = new Set<string>(); private waiting = new Map<string, ((b: AudioBuffer) => void)[]>();
  private worker: Worker | null = null; private own: Synth | null = null; private idle = true;
  /** Seconds of work done, for testing. */ spent = 0; slow = false;
  constructor(background = true) {
    if (background) try {
      const url = URL.createObjectURL(new Blob([`const s=(${makeSynth.toString()})();const make=(${`function(key){const p=key.split(':'),n=+p[2];return p[0]==='v'?s.voice(p[1],n):p[0]==='x'?s.effect(p[1],n):p[0]==='b'?s.bed(p[1]):s.hall(2.9,.62)}`});onmessage=(e)=>{const c=make(e.data);postMessage({key:e.data,c},[...new Set(c.ch.map((x)=>x.buffer))])};postMessage({key:''})`], { type: 'text/javascript' }));
      const w = new Worker(url); let alive = false;
      w.onmessage = (e) => { if (!e.data.key) { alive = true; return; } this.idle = true; this.keep(e.data.key, e.data.c); this.pump(); };
      const quit = () => { if (this.worker !== w) return; this.worker = null; w.terminate(); this.idle = true; this.queue = [...this.asked].filter((k) => !this.kept.has(k)); this.pump(); };
      w.onerror = (e) => { e.preventDefault(); quit(); }; setTimeout(() => { if (!alive) quit(); }, 2500); this.worker = w;
    } catch { this.worker = null; }
  }
  has(key: Key) { return this.kept.get(key) ?? null; }
  /** Ask for sounds. Urgent ones go to the head of the queue. */
  want(keys: Iterable<Key>, urgent = false) {
    const fresh: string[] = []; for (const k of keys) { if (this.kept.has(k)) continue; if (this.asked.has(k)) { if (urgent) { const i = this.queue.indexOf(k); if (i > 0) { this.queue.splice(i, 1); fresh.push(k); } } continue; } this.asked.add(k); fresh.push(k); }
    if (urgent) this.queue.unshift(...fresh); else this.queue.push(...fresh); this.pump();
  }
  get(key: Key): Promise<AudioBuffer> { const b = this.kept.get(key); if (b) return Promise.resolve(b); return new Promise((ok) => { const l = this.waiting.get(key); if (l) l.push(ok); else this.waiting.set(key, [ok]); this.want([key], true); }); }
  get left() { return this.asked.size - this.kept.size; }
  private keep(key: string, c: Clip) {
    const b = new AudioBuffer({ length: c.ch[0].length, numberOfChannels: c.ch.length, sampleRate: c.rate }); c.ch.forEach((x, i) => b.copyToChannel(x as Float32Array<ArrayBuffer>, i)); Object.assign(b, { loopAt: c.loop, note: c.note });
    this.kept.set(key, b); for (const f of this.waiting.get(key) ?? []) f(b); this.waiting.delete(key);
  }
  private pump() {
    if (!this.idle || !this.queue.length) return; this.idle = false;
    if (this.worker) { this.worker.postMessage(this.queue.shift()); return; }
    const work = () => { const key = this.queue.shift(); if (key) { this.own ??= makeSynth(); const t = performance.now(); this.keep(key, make(this.own, key)); this.spent += performance.now() - t; } this.idle = true; this.pump(); };
    const later = (globalThis as any).requestIdleCallback; if (later) later(work, { timeout: 200 }); else setTimeout(work, 16);
  }
}
export const loopOf = (b: AudioBuffer) => (b as any).loopAt as [number, number] | null;
export const noteOf = (b: AudioBuffer) => (b as any).note as number;
