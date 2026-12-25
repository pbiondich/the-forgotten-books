// The noises of a home computer of the time, made from nothing: cardboard, a sleeve, keys, and a disk drive that hums, knocks and steps. INVENTED.
export type Noise = { kind: 'card' | 'clack' | 'stop' } | { kind: 'slide' | 'motor'; long: number } | { kind: 'key'; low?: boolean } | { kind: 'knock' | 'step'; n: number };
let motor: (() => void) | null = null, hiss: AudioBuffer | null = null;
/** Stop the drive's motor. */
export function hum(_: null) { motor?.(); motor = null; }
export function noise(c: AudioContext, out: AudioNode, n: Noise) {
  const to = c.createGain(); to.gain.value = 1.8; to.connect(out); // as loud as the game's other small sounds
  const t = c.currentTime + 0.01; if (!hiss || hiss.sampleRate !== c.sampleRate) { hiss = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  /** A burst of hiss through a filter: at, how long, how loud, and its pitch at the start and the end. */
  const puff = (at: number, long: number, v: number, f: number, g = f, q = 1, type: BiquadFilterType = 'bandpass') => { const s = c.createBufferSource(), b = c.createBiquadFilter(), k = c.createGain(); s.buffer = hiss; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, at); b.frequency.exponentialRampToValueAtTime(g, at + long); k.gain.setValueAtTime(0.0001, at); k.gain.exponentialRampToValueAtTime(v, at + Math.min(0.01, long / 4)); k.gain.exponentialRampToValueAtTime(0.0001, at + long); s.connect(b).connect(k).connect(to); s.start(at, Math.random() * 0.8); s.stop(at + long + 0.02); s.onended = () => k.disconnect(); };
  const tone = (at: number, long: number, v: number, f: number, type: OscillatorType = 'square') => { const o = c.createOscillator(), k = c.createGain(), b = c.createBiquadFilter(); o.type = type; o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(f * 0.7, at + long); b.type = 'lowpass'; b.frequency.value = f * 5; k.gain.setValueAtTime(v, at); k.gain.exponentialRampToValueAtTime(0.0001, at + long); o.connect(b).connect(k).connect(to); o.start(at); o.stop(at + long + 0.01); o.onended = () => k.disconnect(); };
  switch (n.kind) {
    case 'stop': hum(null); break;
    case 'card': puff(t, 0.32, 0.16, 500, 1500, 0.8); puff(t + 0.05, 0.05, 0.25, 260, 200, 2); puff(t + 0.34, 0.09, 0.14, 900, 500); break;
    case 'slide': puff(t, n.long, 0.09, 1800, 3600, 0.7); puff(t + n.long, 0.04, 0.2, 420, 300, 2); break;
    case 'clack': tone(t, 0.05, 0.12, 190); puff(t, 0.05, 0.4, 1300, 700, 1.5); puff(t + 0.07, 0.06, 0.45, 700, 350, 1.5); break;
    case 'key': puff(t, 0.025, n.low ? 0.3 : 0.2, n.low ? 1300 : 1900 + Math.random() * 700, 1100, 1.2); puff(t + 0.055, 0.02, 0.09, 2600, 1800, 1.2); tone(t, 0.03, 0.05, n.low ? 140 : 190, 'triangle'); break;
    case 'knock': for (let i = 0; i < n.n; i++) { tone(t + 0.35 + i * 0.062, 0.05, 0.13, 118); puff(t + 0.35 + i * 0.062, 0.035, 0.22, 620, 380, 2.5); } break;
    case 'step': for (let i = 0; i < n.n; i++) { tone(t + i * 0.03, 0.026, 0.07, 236); puff(t + i * 0.03, 0.02, 0.1, 900, 700, 3); } break;
    case 'motor': { hum(null); const k = c.createGain(), b = c.createBiquadFilter(), s = c.createBufferSource(), o = c.createOscillator(), w = c.createGain(); s.buffer = hiss; s.loop = true; b.type = 'bandpass'; b.frequency.value = 480; b.Q.value = 0.6; o.type = 'triangle'; o.frequency.setValueAtTime(38, t); o.frequency.exponentialRampToValueAtTime(100, t + 0.35); w.gain.value = 0.35; k.gain.setValueAtTime(0.0001, t); k.gain.linearRampToValueAtTime(0.055, t + 0.3); s.connect(b).connect(k); o.connect(w).connect(k); k.connect(to); s.start(t); o.start(t); const end = (at: number) => { k.gain.cancelScheduledValues(at); k.gain.setTargetAtTime(0.0001, at, 0.12); s.stop(at + 0.8); o.stop(at + 0.8); }; end(t + n.long); motor = () => { try { k.gain.cancelScheduledValues(c.currentTime); k.gain.setTargetAtTime(0.0001, c.currentTime, 0.08); s.stop(c.currentTime + 0.5); o.stop(c.currentTime + 0.5); } catch { /* it had stopped by itself */ } }; s.onended = () => k.disconnect(); break; }
  }
}
