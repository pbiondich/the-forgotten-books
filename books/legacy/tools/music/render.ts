// Plays a tune of page/music without a browser and writes the sound to files: node --experimental-strip-types tools/music/render.ts OUT [plain]
//   OUT/theme.f32          the whole band, 32-bit floats, two channels, 44100 a second
//   OUT/INSTRUMENT.f32     each instrument alone, with its echo
//   `recipes` plays the instruments made from arithmetic instead of the real notes; `with DIR` takes from DIR/takes.mp3 and takes.json whatever instruments are there, before our own
//   `plain` instead plays the bare transcription with plain tones, to OUT/plain.f32
//   `notes FILE.json` instead plays a list of single notes [{ i, m, t, d, v }] in seconds, to OUT/notes.f32
// It does what the browser's audio engine would do with the same orders (page/music/band.ts): the clip played at another speed, the gain drawn along its line, the balance of left and right, the echo of the hall.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { lay, type Laid } from '../../page/music/band.ts';
import { read, type Note } from '../../page/music/notes.ts';
import { Choice, lift, start, type Table } from '../../page/music/takes.ts';
import { makeSynth, type Clip } from '../../page/music/synth.ts';
import { COUNTS, ORDER, SPEED, theme, VOICES } from '../../page/music/theme.ts';

const [out, mode, list] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const SR = 44100, synth = makeSynth(), clips = new Map<string, Clip>(); let spent = 0;
const clip = (inst: string, m: number) => { const k = inst + m; let c = clips.get(k); if (!c) { const t = performance.now(); clips.set(k, (c = synth.voice(inst, m))); spent += performance.now() - t; } return c; };

/** The tapes, first come first served. ffmpeg does what the browser's decoder would. */
const tapes = (mode === 'recipes' ? [] : [mode === 'with' ? list : '', new URL('../../page/music', import.meta.url).pathname]).filter((d) => d && existsSync(`${d}/takes.json`)).map((dir) => {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', `${dir}/takes.mp3`, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 1 << 30 }), all = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), ch = [0, 1].map((c) => { const x = new Float32Array(all.length / 2); for (let i = 0; i < x.length; i++) x[i] = all[2 * i + c]; return x; });
  const table = JSON.parse(readFileSync(`${dir}/takes.json`, 'utf8')) as Table; return { choice: new Choice(table), silent: table.silent ?? [], gain: table.gain ?? {}, ch, from: start(ch[0], SR) };
});
/** The clip for a note and how it is to be laid. */
function find(n: Note, count: number): [Laid, Clip, number] {
  for (const t of tapes) { const k = t.choice.pick(n.i, n.m, n.v); if (!k) continue; const id = `${tapes.indexOf(t)} ${k.at}`; let c = clips.get(id); if (!c) { const w = performance.now(); clips.set(id, (c = lift(t.ch, t.from, SR, t.choice.kind(n.i), k))); spent += performance.now() - w; } const l = lay(n, count, 0, true), g = t.gain[n.i] ?? 1; for (const q of l.moves) q.to *= g; return [l, c, t.choice.touch()]; }
  const l = lay(n, count); return [l, clip(l.inst, l.make), 1];
}

/** The gain at every sample of a note, as the browser works it out. */
function gains(l: Laid, from: number, n: number): Float32Array {
  const g = new Float32Array(n); let v = 0, t0 = l.from, k = 0; const M = l.moves;
  for (let i = 0; i < n; i++) {
    const t = (from + i) / SR; while (k < M.length) { const q = M[k]; if (q.how === 'fall' ? t < q.at : t < q.at) break; if (q.how !== 'fall') { v = q.to; t0 = q.at; k++; } else break; }
    const q = M[k]; if (!q) g[i] = v; else if (q.how === 'line') g[i] = v + (q.to - v) * Math.max(0, (t - t0) / (q.at - t0)); else if (q.how === 'fall' && t >= q.at) g[i] = q.to + (v - q.to) * Math.exp(-(t - q.at) / q.over); else g[i] = t < l.from ? 0 : v;
  }
  return g;
}
type Two = [Float32Array, Float32Array];
function put([l, c, touch]: [Laid, Clip, number], dry: Two, wet: Two) {
  const rate = (l.m === 0 ? 1 : 2 ** ((l.m - c.note) / 12)) * (c.rate / SR) * touch, from = Math.max(0, Math.round(l.from * SR)), n = Math.min(dry[0].length - from, Math.ceil((l.stop - l.from) * SR)), g = gains(l, from, n), lone = c.ch.length === 1, p = l.seat.pan;
  const x = lone ? ((p + 1) / 2) * (Math.PI / 2) : ((p <= 0 ? p + 1 : p) * Math.PI) / 2, cl = Math.cos(x), cr = Math.sin(x); // the browser's stereo panner, for one channel and for two
  let at = l.skip * c.rate; const end = c.ch[0].length - 1, L = c.ch[0], R = c.ch[c.ch.length - 1], loop = c.loop && [Math.round(c.loop[0] * c.rate), Math.round(c.loop[1] * c.rate)];
  for (let i = 0; i < n; i++) {
    if (loop && at >= loop[1]) at -= loop[1] - loop[0]; if (!loop && at >= end) break; const j = at | 0, u = at - j, j2 = loop && j + 1 >= loop[1] ? loop[0] : j + 1, a = (L[j] + (L[j2] - L[j]) * u) * g[i], b = lone ? a : (R[j] + (R[j2] - R[j]) * u) * g[i]; at += rate;
    const y = lone ? a * cl : p <= 0 ? a + b * cl : a * cl, z = lone ? a * cr : p <= 0 ? b * cr : b + a * cr; dry[0][from + i] += y; dry[1][from + i] += z; wet[0][from + i] += a * l.seat.hall; wet[1][from + i] += b * l.seat.hall;
  }
}
const BLOCK = 1 << 17, SIZE = BLOCK * 2, COS = Float64Array.from({ length: BLOCK }, (_, k) => Math.cos((2 * Math.PI * k) / SIZE)), SIN = Float64Array.from({ length: BLOCK }, (_, k) => Math.sin((2 * Math.PI * k) / SIZE));
function fft(re: Float64Array, im: Float64Array, back = false) {
  const n = SIZE; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) { const h = len >> 1, step = n / len; for (let a = 0; a < n; a += len) for (let k = 0, w = 0; k < h; k++, w += step) { const p = a + k, q = p + h, wr = COS[w], wi = back ? SIN[w] : -SIN[w], xr = re[q] * wr - im[q] * wi, xi = re[q] * wi + im[q] * wr; re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi; } }
  if (back) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
const HALL = 2.7, BRIGHT = 0.5; let ir: [Float64Array, Float64Array][] | null = null; // the hall is shorter than a block
function echo(wet: Two, dry: Two) {
  ir ??= synth.hall(HALL, BRIGHT).ch.map((x) => { const re = new Float64Array(SIZE), im = new Float64Array(SIZE); re.set(x); fft(re, im); return [re, im]; });
  for (const c of [0, 1] as const) for (let o = 0; o < wet[c].length; o += BLOCK) { const re = new Float64Array(SIZE), im = new Float64Array(SIZE), [hr, hi] = ir[c]; re.set(wet[c].subarray(o, o + BLOCK)); fft(re, im); for (let i = 0; i < SIZE; i++) { const a = re[i] * hr[i] - im[i] * hi[i]; im[i] = re[i] * hi[i] + im[i] * hr[i]; re[i] = a; } fft(re, im, true); for (let i = 0; i < SIZE && o + i < dry[c].length; i++) dry[c][o + i] += re[i]; }
}
const save = (name: string, x: Two) => { const y = new Float32Array(x[0].length * 2); for (let i = 0; i < x[0].length; i++) { y[2 * i] = x[0][i]; y[2 * i + 1] = x[1][i]; } writeFileSync(`${out}/${name}.f32`, Buffer.from(y.buffer)); };
const two = (sec: number): Two => [new Float32Array(Math.ceil(sec * SR)), new Float32Array(Math.ceil(sec * SR))];

if (mode === 'plain') { // the first four overtones, no hall, no life: only to be laid beside the original
  const x = two(152), c = 60 / SPEED; let bar = 0;
  for (const part of ORDER) { const v = VOICES[part]; for (const text of [v.tune, v.middle, v.bass]) for (const n of read(text)) { if (n.m === null) continue; const a = Math.round((bar * COUNTS + n.t) * c * SR), len = Math.round((n.d * c - 0.02) * SR), f = 440 * 2 ** ((n.m - 69) / 12); for (let i = 0; i < len; i++) { const t = i / SR, e = Math.min(1, i / 300, (len - i) / 300) * 0.1; let y = 0; for (let k = 1; k <= 4; k++) y += Math.sin(2 * Math.PI * f * k * t) / k; x[0][a + i] += y * e; x[1][a + i] += y * e; } } bar += v.bars; }
  save('plain', x);
} else {
  const notes: Note[] = mode === 'notes' ? JSON.parse(readFileSync(list, 'utf8')) : theme().notes.filter((n) => !tapes.some((t) => t.silent.includes(n.i))), count = mode === 'notes' ? 1 : 60 / SPEED, sec = Math.max(...notes.map((n) => (n.t + n.d) * count)) + 3.4, all = two(sec);
  for (const inst of [...new Set(notes.map((n) => n.i))]) { const dry = two(sec), wet = two(sec); for (const n of notes) if (n.i === inst) put(find(n, count), dry, wet); echo(wet, dry); if (mode !== 'notes') save(inst, dry); for (const c of [0, 1] as const) for (let i = 0; i < all[c].length; i++) all[c][i] += dry[c][i]; }
  save(mode === 'notes' ? 'notes' : 'theme', all); console.log(`${notes.length} notes, ${clips.size} clips made in ${(spent / 1000).toFixed(1)} s, ${[...clips.values()].reduce((s, c) => s + c.ch.reduce((q, x) => q + x.length * 4, 0), 0) >> 20} MB`);
}
