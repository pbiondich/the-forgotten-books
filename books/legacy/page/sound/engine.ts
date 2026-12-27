// Plays the original's sounds out of its SID files (data/sounds): its own sound program runs on a small processor and tells the chip what to do, sixty times a second.
// There are three machines, so that what goes on (a torch, the hum of a case, the surf) is not cut off by a step or a blow: `near` for those, `deed` for everything
// that happens, and `theme` for the music. The original had one chip for all.
import { Chip } from './chip.ts';
import { Cpu } from './cpu.ts';
import type { Pokes } from './made.ts';

export type Part = 'near' | 'deed' | 'theme';
/** `ticks` is how long it lasts, 0 if it goes on until something stops it. `cut` is how many ticks to leave out at the beginning. */
export interface Order { part: Part; file: string; song: number; ticks: number; cut: number }
const TICKS = 60;
class Machine {
  private cpu = new Cpu(); chip: Chip; private play = 0; private wait = 0; private left = 0; on = false; private per: number; private rate: number; private fade = 1; private going = false; private soft = 0; /** Values put straight into the chip, for sounds that have no program (made.ts): when, which register, what. */ private pokes: Pokes = []; private made = false; private t = 0;
  constructor(rate: number) { this.rate = rate; this.per = rate / TICKS; this.chip = new Chip(rate); }
  start(sid: Uint8Array, o: Order) {
    this.made = false;
    const word = (i: number) => (sid[i] << 8) | sid[i + 1], from = word(6); let at = word(8), data = sid.subarray(from); const init = word(10); this.play = word(12); if (!at) { at = data[0] | (data[1] << 8); data = data.subarray(2); }
    this.cpu = new Cpu(); this.chip = new Chip(this.rate); this.cpu.chip = this.chip; this.cpu.m.set(data.subarray(0, 65536 - at), at); this.cpu.a = o.song - 1; this.cpu.call(init || at); for (let i = 0; i < o.cut; i++) this.cpu.call(this.play); this.left = o.ticks || Infinity; this.wait = 0; this.on = true; this.fade = o.part === 'near' ? 0 : 1; this.soft = 1 / (0.08 * this.rate); this.going = false; // what goes on comes in without a thump
  }
  /** Several of these sound together, as they did on the one chip; what has a program silences them. */
  poke(list: Pokes) {
    if (!this.on || !this.made || this.going) { this.chip = new Chip(this.rate); this.pokes = []; this.made = this.on = true; this.going = false; this.fade = 1; this.wait = this.t = this.left = 0; }
    for (const [at, r, v] of list) { this.pokes.push([this.t + at, r, v]); this.left = Math.max(this.left, at + 2 * TICKS); } this.pokes.sort((a, b) => a[0] - b[0]);
  }
  private beat() { if (!this.made) return this.cpu.call(this.play); while (this.pokes.length && this.pokes[0][0] <= this.t) { const [, r, v] = this.pokes.shift()!; this.chip.write(r, v); } this.t++; }
  stop() { this.going = true; }
  add(out: Float32Array, gain: number) {
    if (!this.on) return; for (let i = 0; i < out.length; i++) {
      if (this.wait <= 0) { this.wait += this.per; if (this.left-- > 0) this.beat(); else if (this.left < -4 * TICKS || this.chip.still) { this.on = false; return; } } this.wait--;
      if (this.going) { this.fade -= 1 / (0.02 * this.rate); if (this.fade <= 0) { this.on = false; return; } } else if (this.fade < 1) this.fade += this.soft; out[i] += this.chip.sample() * gain * this.fade;
    }
  }
}
export class Engine {
  private files = new Map<string, Uint8Array>(); private parts: Record<Part, Machine>; gain: Record<Part, number> = { near: 0.5, deed: 1, theme: 0.8 };
  constructor(rate: number) { this.parts = { near: new Machine(rate), deed: new Machine(rate), theme: new Machine(rate) }; }
  file(name: string, bytes: Uint8Array) { this.files.set(name, bytes); }
  start(o: Order) { const f = this.files.get(o.file); if (f) this.parts[o.part].start(f, o); }
  poke(list: Pokes) { this.parts.deed.poke(list); }
  stop(part?: Part) { for (const [k, m] of Object.entries(this.parts)) if (!part || k === part) m.stop(); }
  mix(out: Float32Array) { out.fill(0); for (const [k, m] of Object.entries(this.parts)) m.add(out, this.gain[k as Part]); for (let i = 0; i < out.length; i++) { const v = out[i]; out[i] = v > 0.8 || v < -0.8 ? Math.tanh(v) : v; } }
  /** What the page sends across, from whichever side of the wall the engine runs on. */
  hear(m: any) { if (m.file) this.file(m.file, m.bytes); if (m.start) this.start(m.start); if (m.pokes) this.poke(m.pokes); if ('stop' in m) this.stop(m.stop ?? undefined); if (m.gain) Object.assign(this.gain, m.gain); }
}
