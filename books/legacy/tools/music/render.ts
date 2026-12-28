// Plays a piece of page/music without a browser and writes the sound to files: node --experimental-strip-types tools/music/render.ts OUT [PIECE] [each] [twice]
//   OUT/PIECE.f32          the whole band, 32-bit floats, two channels, 44100 a second; the piece is `theme` if none is named
//   OUT/INSTRUMENT.f32     with `each`, every instrument alone as well, with its share of the hall
//   `twice` plays a piece that goes round two times over, so that the join can be heard
//   PIECE `plain` is the bare transcription of the theme in plain tones
// It does what the browser's audio engine would do with the same orders (page/music/band.ts, player.ts): the recorded note played at another speed, the gain drawn along its line, the echo units of the hall.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { MASTER, needs, perform, type Play } from '../../page/music/band.ts';
import { seat, tail, toTail } from '../../page/music/hall.ts';
import { read } from '../../page/music/notes.ts';
import { PIECES } from '../../page/music/pieces.ts';
import { lift, start, type Clip, type Table } from '../../page/music/takes.ts';
import { COUNTS, ORDER, SPEED, VOICES } from '../../page/music/theme.ts';

const [out, piece = 'theme', ...how] = process.argv.slice(2), SR = 44100, HERE = new URL('../../page/music/', import.meta.url).pathname; mkdirSync(out, { recursive: true });
type Two = [Float32Array, Float32Array];
const save = (name: string, x: Two, k = 1) => { const y = new Float32Array(x[0].length * 2); for (let i = 0; i < x[0].length; i++) { y[2 * i] = x[0][i] * k; y[2 * i + 1] = x[1][i] * k; } writeFileSync(`${out}/${name}.f32`, Buffer.from(y.buffer)); };
const two = (sec: number): Two => [new Float32Array(Math.ceil(sec * SR)), new Float32Array(Math.ceil(sec * SR))];

/** A tape as the browser unpacks it, at the rate its table gives. */
function unpack(name: string, rate: number, chs: number) { const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', `${HERE}takes/${name}.mp3`, '-f', 'f32le', '-ac', String(chs), '-ar', String(rate), '-'], { maxBuffer: 1 << 30 }), all = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)); return Array.from({ length: chs }, (_, c) => { const x = new Float32Array(all.length / chs); for (let i = 0; i < x.length; i++) x[i] = all[chs * i + c]; return x; }); }

/** The gain at every sample of a note, as the browser works it out. */
function gains(p: Play, zero: number, from: number, n: number): Float32Array {
  const g = new Float32Array(n), M = p.moves; let v = 0, t0 = p.at, k = 0;
  for (let i = 0; i < n; i++) {
    const t = (from + i) / SR - zero; while (k < M.length && M[k].how !== 'fall' && t >= M[k].at) { v = M[k].to; t0 = M[k].at; k++; }
    const q = M[k]; g[i] = !q ? v : q.how === 'line' ? v + (q.to - v) * Math.max(0, (t - t0) / (q.at - t0)) : q.how === 'fall' && t >= q.at ? q.to + (v - q.to) * Math.exp(-(t - q.at) / q.over) : v;
  }
  return g;
}
function put(p: Play, zero: number, c: Clip, to: Two) {
  const from = Math.max(0, Math.round((p.at + zero) * SR)), n = Math.min(to[0].length - from, Math.ceil((p.stop - p.at) * SR)), g = gains(p, zero, from, n), L = c.ch[0], R = c.ch[c.ch.length - 1], end = L.length - 1, loop = c.loop && [Math.round(c.loop[0] * c.rate), Math.round(c.loop[1] * c.rate)], base = (p.rate * c.rate) / SR; let at = p.skip * c.rate;
  for (let i = 0; i < n; i++) {
    if (loop && at >= loop[1]) at -= loop[1] - loop[0]; if (!loop && at >= end) break; const j = at | 0, u = at - j, j2 = loop && j + 1 >= loop[1] ? loop[0] : j + 1; to[0][from + i] += (L[j] + (L[j2] - L[j]) * u) * g[i]; to[1][from + i] += (R[j] + (R[j2] - R[j]) * u) * g[i];
    if (p.vib) { const [wait, over, deep, fast] = p.vib, t = i / SR; at += base * 2 ** ((Math.max(0, Math.min(1, (t - wait) / over)) * deep * Math.sin(2 * Math.PI * fast * t)) / 12); } else at += base;
  }
}
const BLOCK = 1 << 17, SIZE = BLOCK * 2, COS = Float64Array.from({ length: BLOCK }, (_, k) => Math.cos((2 * Math.PI * k) / SIZE)), SIN = Float64Array.from({ length: BLOCK }, (_, k) => Math.sin((2 * Math.PI * k) / SIZE));
function fft(re: Float64Array, im: Float64Array, back = false) {
  const n = SIZE; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) { const h = len >> 1, step = n / len; for (let i = 0; i < n; i += len) for (let k = 0; k < h; k++) { const c = COS[k * step], s = back ? SIN[k * step] : -SIN[k * step], a = i + k, b = a + h, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
}
/** One channel through an echo unit; two impulses at once, the second in the imaginary part. */
function echo(x: Float32Array, a: Float32Array, b: Float32Array, k: number, to: Two) {
  const hr = new Float64Array(SIZE), hi = new Float64Array(SIZE); hr.set(a); hi.set(b); fft(hr, hi);
  for (let at = 0; at < x.length; at += BLOCK) {
    const re = new Float64Array(SIZE), im = new Float64Array(SIZE); let any = false; for (let i = 0; i < BLOCK && at + i < x.length; i++) if ((re[i] = x[at + i] * k)) any = true; if (!any) continue;
    fft(re, im); for (let i = 0; i < SIZE; i++) { const r = re[i] * hr[i] - im[i] * hi[i]; im[i] = re[i] * hi[i] + im[i] * hr[i]; re[i] = r; } fft(re, im, true); for (let i = 0; i < SIZE && at + i < x.length; i++) { to[0][at + i] += re[i] / SIZE; to[1][at + i] += im[i] / SIZE; }
  }
}

if (piece === 'plain') { // the first four overtones, no hall, no life: only to be laid beside the original
  const x = two(152), c = 60 / SPEED; let bar = 0;
  for (const part of ORDER) { const v = VOICES[part]; for (const text of [v.tune, v.middle, v.bass]) for (const n of read(text)) { if (n.m === null) continue; const a = Math.round((bar * COUNTS + n.t) * c * SR), len = Math.round((n.d * c - 0.02) * SR), f = 440 * 2 ** ((n.m - 69) / 12); for (let i = 0; i < len; i++) { const t = i / SR, e = Math.min(1, i / 300, (len - i) / 300) * 0.1; let y = 0; for (let k = 1; k <= 4; k++) y += Math.sin(2 * Math.PI * f * k * t) / k; x[0][a + i] += y * e; x[1][a + i] += y * e; } } bar += v.bars; }
  save('plain', x);
} else {
  const table = JSON.parse(readFileSync(HERE + 'takes.json', 'utf8')) as Table, tune = PIECES[piece](), clips = new Map<string, Clip>(); let bytes = 0, most = 0;
  for (const [name, list] of needs(tune, table)) { const { rate, wide } = table.tapes[name], tape = unpack(name, rate, wide ? 2 : 1), from = start(tape[0], rate); most = Math.max(most, tape[0].length * (wide ? 8 : 4)); for (const { id, how, take, until } of list) { const c = lift(tape, from, rate, how, take, until); clips.set(id, c); bytes += c.ch.length * c.ch[0].length * 4; } }
  const len = (tune.len * 60) / tune.bpm, plays = [0, ...(how.includes('twice') && tune.round ? [1] : [])].flatMap((r) => perform(tune, table, r).map((p) => ({ p, zero: r * len }))), sec = Math.max(...plays.map(({ p, zero }) => p.stop + zero)) + 3, all = two(sec), send = new Float32Array(all[0].length);
  for (const i of new Set(plays.map(({ p }) => p.i))) {
    const dry = two(sec), wet = two(sec), H = seat(i, SR), k = toTail(i); for (const { p, zero } of plays) if (p.i === i) put(p, zero, clips.get(p.kind + p.take)!, dry); echo(dry[0], H[0], H[1], 1, wet); echo(dry[1], H[2], H[3], 1, wet);
    for (let j = 0; j < send.length; j++) { all[0][j] += wet[0][j]; all[1][j] += wet[1][j]; send[j] += ((dry[0][j] + dry[1][j]) / 2) * k; } if (how.includes('each')) { const [a, b] = tail(SR), m = dry[0].map((v, j) => (v + dry[1][j]) / 2); echo(m, a, b, k, wet); save(i, wet, MASTER); }
  }
  const [a, b] = tail(SR); echo(send, a, b, 1, all); save(piece, all, MASTER); let top = 0; for (const x of all) for (const v of x) top = Math.max(top, Math.abs(v)); const at = plays.flatMap(({ p, zero }) => [[p.at + zero, 1], [p.stop + zero, -1]]).sort((x, y) => x[0] - y[0]); let now = 0, voices = 0; for (const [, d] of at) voices = Math.max(voices, (now += d));
  console.log(`${piece}: ${len.toFixed(1)} s, ${tune.notes.length} notes, ${plays.length} orders, at most ${voices} at once; ${clips.size} recorded notes kept, ${(bytes / 1e6).toFixed(0)} MB, largest tape while unpacking ${(most / 1e6).toFixed(0)} MB; peak ${(top * MASTER).toFixed(2)}`);
}
