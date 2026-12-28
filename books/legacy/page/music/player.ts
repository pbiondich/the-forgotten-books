// Plays a piece in the browser: fetches the tapes of the instruments that are in it, keeps only the notes it plays, sets up the hall, and hands the browser's audio engine its orders a little ahead of time.
//
//   const band = new Player(ctx, ctx.destination, 'music/', table);   // the folder with the tapes, and takes.json
//   await band.play('land');                                          // whatever was playing fades and is let go first, so that never more than one piece is in memory
//   band.layer('drum', 0, 4);                                         // take a layer of it out, over four seconds
//   band.stop();
import { MASTER, needs, perform, type Play } from './band.ts';
import { seat, tail, toTail } from './hall.ts';
import { PIECES } from './pieces.ts';
import { lift, start, type Table } from './takes.ts';

const AHEAD = 1.6, EVERY = 400;
interface Going { out: GainNode; layers: Map<string, GainNode[]>; stop: () => void }
export class Player {
  private ctx: BaseAudioContext; private to: AudioNode; private where: string; private table: Table; private now: Going | null = null; private turn = 0; private levels = new Map<string, number>();
  /** for whoever measures: bytes kept for the piece, and how long it took to make ready */
  bytes = 0; ready = 0; private times = new Set<[number, number]>(); /** how many notes sound at this moment */ get sounding() { let n = 0; for (const x of this.times) if (x[1] < this.ctx.currentTime) this.times.delete(x); else if (x[0] <= this.ctx.currentTime) n++; return n; }
  constructor(ctx: BaseAudioContext, to: AudioNode, where: string, table: Table) { this.ctx = ctx; this.to = to; this.where = where; this.table = table; }
  /** Loads a piece and plays it: once, or round and round if it is one of those. Fails if a tape cannot be had; the page then keeps to the original's own sound. */
  async play(name: string, fade = 2) {
    const turn = ++this.turn, tune = PIECES[name](), began = performance.now(); if (this.now) { this.stop(fade, false); await new Promise((r) => setTimeout(r, fade * 1000)); } if (turn !== this.turn) return;
    const clips = new Map<string, [AudioBuffer, [number, number] | null]>(); let bytes = 0;
    let since = performance.now(), slice = 8; /** Lets the page draw now and then: seldom enough that a slow page does not take ten times as long over it, for as much work goes into each turn as the last wait for one took. */ const breath = async () => { const t = performance.now(); if (t - since < slice) return; await new Promise((r) => setTimeout(r)); since = performance.now(); slice = Math.max(8, Math.min(60, since - t)); };
    for (const [tape, list] of needs(tune, this.table)) {
      const answer = await fetch(`${this.where}${tape}.mp3`); if (!answer.ok) throw new Error(`no tape ${tape}`); const b = await new OfflineAudioContext(1, 1, this.table.tapes[tape].rate).decodeAudioData(await answer.arrayBuffer()), ch = Array.from({ length: b.numberOfChannels }, (_, c) => b.getChannelData(c)), from = start(ch[0], b.sampleRate);
      for (const { id, how, take, until } of list) { if (turn !== this.turn) return; const c = lift(ch, from, b.sampleRate, how, take, until), kept = new AudioBuffer({ length: c.ch[0].length, numberOfChannels: c.ch.length, sampleRate: c.rate }); c.ch.forEach((x, i) => kept.copyToChannel(x as Float32Array<ArrayBuffer>, i)); clips.set(id, [kept, c.loop]); bytes += kept.length * kept.numberOfChannels * 4; await breath(); }
    }
    if (turn !== this.turn) return; this.bytes = bytes; this.ready = performance.now() - began;
    const ctx = this.ctx, rate = ctx.sampleRate, out = ctx.createGain(), layers = new Map<string, GainNode[]>(), chairs = new Map<string, GainNode>(), seats = new Map<string, GainNode>(); out.gain.value = MASTER; out.connect(this.to);
    const echo = (ch: Float32Array[]) => { const n = ctx.createConvolver(), b = ctx.createBuffer(ch.length, ch[0].length, rate); ch.forEach((x, i) => b.copyToChannel(x as Float32Array<ArrayBuffer>, i)); n.normalize = false; n.buffer = b; n.connect(out); return n; };
    const far = echo(tail(rate)), wide = (g: GainNode, n: number) => { g.channelCount = n; g.channelCountMode = 'explicit'; return g; };
    const chair = (p: Play) => {
      const id = `${p.i} ${p.layer}`, had = chairs.get(id); if (had) return had; let s = seats.get(p.i); if (!s) { s = wide(ctx.createGain(), 2); s.connect(echo(seat(p.i, rate))); const g = wide(ctx.createGain(), 1); g.gain.value = toTail(p.i); s.connect(g).connect(far); seats.set(p.i, s); }
      const g = ctx.createGain(); if (p.layer) { g.gain.value = this.levels.get(p.layer) ?? 1; layers.set(p.layer, [...(layers.get(p.layer) ?? []), g]); } g.connect(s); chairs.set(id, g); return g;
    };
    const sound = (p: Play, zero: number) => {
      const [buffer, loop] = clips.get(p.kind + p.take)!, src = ctx.createBufferSource(), g = ctx.createGain(), t = (x: number) => Math.max(0, zero + x); src.buffer = buffer; if (loop) { src.loop = true; src.loopStart = loop[0]; src.loopEnd = loop[1]; }
      src.playbackRate.value = p.rate; if (p.vib) { const [wait, over, deep, fast] = p.vib, n = Math.ceil((p.stop - p.at) * 100), c = new Float32Array(n + 1); for (let i = 0; i <= n; i++) c[i] = p.rate * 2 ** ((Math.max(0, Math.min(1, (i / 100 - wait) / over)) * deep * Math.sin((2 * Math.PI * fast * i) / 100)) / 12); src.playbackRate.setValueCurveAtTime(c, t(p.at), n / 100); }
      for (const m of p.moves) if (m.how === 'set') g.gain.setValueAtTime(m.to, t(m.at)); else if (m.how === 'line') g.gain.linearRampToValueAtTime(m.to, t(m.at)); else g.gain.setTargetAtTime(m.to, t(m.at), m.over);
      src.connect(g).connect(chair(p)); src.start(t(p.at), p.skip); src.stop(t(p.stop)); this.times.add([t(p.at), t(p.stop)]); src.onended = () => g.disconnect();
    };
    const len = (tune.len * 60) / tune.bpm, sorted = (r: number) => perform(tune, this.table, r).sort((a, b) => a.at - b.at), zero0 = ctx.currentTime + 0.15; let round = 0, plays = sorted(0), k = 0;
    const more = (until: number) => { for (;;) { if (k === plays.length) { if (!tune.round) return; round++; plays = sorted(round); k = 0; } if (zero0 + round * len + plays[k].at > until) return; sound(plays[k], zero0 + round * len); k++; } };
    if (ctx instanceof OfflineAudioContext) { more(AHEAD); for (let t = 0.4; t < ctx.length / rate; t += 0.4) void ctx.suspend(t).then(() => { more(t + AHEAD); return ctx.resume(); }); this.now = { out, layers, stop: () => {} }; return; } more(ctx.currentTime + AHEAD); const clock = setInterval(() => more(ctx.currentTime + AHEAD), EVERY); this.now = { out, layers, stop: () => clearInterval(clock) };
  }
  /** Brings a layer in or takes it out; it stays so for the pieces that follow. */
  layer(name: string, level: number, over = 3) { this.levels.set(name, level); for (const g of this.now?.layers.get(name) ?? []) g.gain.setTargetAtTime(level, this.ctx.currentTime, over / 3); }
  stop(fade = 2, all = true) { if (all) this.turn++; const g = this.now; this.now = null; this.times.clear(); if (!g) return; g.stop(); g.out.gain.setTargetAtTime(0, this.ctx.currentTime, fade / 5); setTimeout(() => g.out.disconnect(), fade * 1000 + 200); }
}
