// Holds every sound. The recorded effects come from one tape (tools/takes.py cuts it); everything else is
// made the first time it is wanted and kept, as are the recorded ones should the tape not play here. The work happens in a background
// worker; where a page may not start one, it is done here in the gaps between pictures.
import { makeSynth, type Clip } from './synth.ts';
import tape from './takes.mp3';
import cuts from './takes.json';

/** `v` an instrument at a pitch, `x` an effect and its version, `b` a bed of weather, `h` the hall. */
export type Key = `v:${string}:${number}` | `x:${string}:${number}` | `b:${string}` | 'h';
type Synth = ReturnType<typeof makeSynth>;
const make = (s: Synth, key: string): Clip => { const [kind, name, n] = key.split(':'); return kind === 'v' ? s.voice(name, +n) : kind === 'x' ? s.effect(name, +n) : kind === 'b' ? s.bed(name) : s.hall(2.9, 0.62); };

export class Bank {
  private kept = new Map<string, AudioBuffer>(); private queue: string[] = []; private asked = new Set<string>(); private waiting = new Map<string, ((b: AudioBuffer) => void)[]>();
  private free: Worker[] = []; private crew = 0; private own: Synth | null = null; private busy = false;
  /** The recorded effects: [start, length, loudness] of each take on the tape. Null once the tape has failed. */
  private takes: Record<string, number[][]> | null = cuts; private rolling = true; private held: string[] = [];
  /** How many recorded takes a sound has, if any. */
  recorded(name: string) { return this.takes?.[name]?.length ?? 0; }
  private async roll() {
    try {
      const raw = atob(tape), bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      const b = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(bytes.buffer), x = b.getChannelData(0), rate = b.sampleRate;
      let mark = 0; while (mark < rate / 5 && Math.abs(x[mark]) < 0.3) mark++; if (mark >= rate / 5) throw new Error('no mark'); mark -= Math.round(0.05 * rate); // a click at 50 ms shows how much silence the decoder put in front
      for (const [name, rows] of Object.entries(this.takes!)) rows.forEach(([at, long, k], i) => { const from = mark + Math.round(at * rate), y = x.slice(from, from + Math.round(long * rate)); for (let j = 0; j < y.length; j++) y[j] *= k; const key = `x:${name}:${i}`; this.asked.add(key); this.keep(key, { rate, ch: [y], loop: null, note: 0 }); });
      this.held = [];
    } catch { this.takes = null; } // the code-made sounds stand in
    this.rolling = false; this.queue.unshift(...this.held); this.held = []; this.pump();
  }
  constructor(background = true) { void this.roll(); if (background) for (let i = 0; i < ((navigator.hardwareConcurrency ?? 2) > 3 ? 2 : 1); i++) this.hire(); }
  private hire() {
    try {
      const url = URL.createObjectURL(new Blob([`const s=(${makeSynth.toString()})();const make=function(key){const p=key.split(':'),n=+p[2];return p[0]==='v'?s.voice(p[1],n):p[0]==='x'?s.effect(p[1],n):p[0]==='b'?s.bed(p[1]):s.hall(2.9,.62)};onmessage=(e)=>{const c=make(e.data);postMessage({key:e.data,c},[...new Set(c.ch.map((x)=>x.buffer))])};postMessage({key:''})`], { type: 'text/javascript' }));
      const w = new Worker(url); let alive = false, gone = false, job = ''; this.crew++;
      const quit = () => { if (gone) return; gone = true; w.terminate(); this.crew--; this.free = this.free.filter((q) => q !== w); if (job) this.queue.unshift(job); this.pump(); };
      w.onmessage = (e) => { if (gone) return; job = ''; if (e.data.key) this.keep(e.data.key, e.data.c); alive = true; this.free.push(w); this.pump(); }; w.onerror = (e) => { e.preventDefault(); quit(); };
      const post = w.postMessage.bind(w); w.postMessage = (m: string) => { job = m; post(m); }; setTimeout(() => { if (!alive) quit(); }, 4000);
    } catch { /* not allowed here */ }
  }
  /** How many workers are at it; none means the page does the work itself. */ get hands() { return this.crew; }
  has(key: Key) { return this.kept.get(key) ?? null; }
  /** Ask for sounds. Urgent ones go to the head of the queue. */
  want(keys: Iterable<Key>, urgent = false) {
    const fresh: string[] = []; for (const k of keys) { if (this.kept.has(k)) continue; if (this.asked.has(k)) { if (urgent) { const i = this.queue.indexOf(k); if (i > 0) { this.queue.splice(i, 1); fresh.push(k); } } continue; } this.asked.add(k); fresh.push(k); }
    if (this.rolling) for (let i = fresh.length; i--;) { const [kind, name] = fresh[i].split(':'); if (kind === 'x' && this.recorded(name)) this.held.push(...fresh.splice(i, 1)); }
    if (urgent) this.queue.unshift(...fresh); else this.queue.push(...fresh); this.pump();
  }
  get(key: Key): Promise<AudioBuffer> { const b = this.kept.get(key); if (b) return Promise.resolve(b); return new Promise((ok) => { const l = this.waiting.get(key); if (l) l.push(ok); else this.waiting.set(key, [ok]); this.want([key], true); }); }
  get left() { return this.asked.size - this.kept.size; }
  private keep(key: string, c: Clip) {
    const b = new AudioBuffer({ length: c.ch[0].length, numberOfChannels: c.ch.length, sampleRate: c.rate }); c.ch.forEach((x, i) => b.copyToChannel(x as Float32Array<ArrayBuffer>, i)); Object.assign(b, { loopAt: c.loop, note: c.note });
    this.kept.set(key, b); for (const f of this.waiting.get(key) ?? []) f(b); this.waiting.delete(key);
  }
  private pump() {
    while (this.free.length && this.queue.length) this.free.pop()!.postMessage(this.queue.shift()!);
    if (this.crew || this.busy || !this.queue.length) return; this.busy = true;
    const work = () => { const key = this.queue.shift(); if (key) { this.own ??= makeSynth(); this.keep(key, make(this.own, key)); } this.busy = false; this.pump(); };
    const later = (globalThis as any).requestIdleCallback; if (later) later(work, { timeout: 200 }); else setTimeout(work, 16);
  }
}
export const loopOf = (b: AudioBuffer) => (b as any).loopAt as [number, number] | null;
export const noteOf = (b: AudioBuffer) => (b as any).note as number;
