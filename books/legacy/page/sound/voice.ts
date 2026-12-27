// The engine beside the page, where the browser's sound is made (an audio worklet). Built into web/voice.js.
import { Engine } from './engine.ts';
declare const sampleRate: number; declare function registerProcessor(name: string, c: unknown): void; declare class AudioWorkletProcessor { readonly port: MessagePort }
registerProcessor('voice', class extends AudioWorkletProcessor {
  private e = new Engine(sampleRate);
  constructor() { super(); this.port.onmessage = (m) => this.e.hear(m.data); }
  process(_: unknown, out: Float32Array[][]) { const [first, ...more] = out[0]; if (first) { this.e.mix(first); for (const c of more) c.set(first); } return true; }
});
