// The hall, worked out: a room 22 metres wide, 36 long and 13 high, the listener 5.5 metres before the stage. Every seat has its own answer from the walls nearby, by where it stands; the long echo is one for all.
// Each comes as the samples of an impulse for the browser's echo unit (ConvolverNode, `normalize` off).
import { dice, SEATS } from './band.ts';

const W = 22, B = 36, H = 13, EAR = [0, -5.5, 2.6], BACK = 11, SOUND = 343, EARLY = 0.42, TAIL = 0.2;
const throws = (seed: number) => { const u = dice(seed); return { u, n: () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u()) }; };
const soften = (x: Float32Array, hz: number, rate: number) => { const k = Math.tan((Math.PI * Math.min(hz, rate * 0.45)) / rate), b = k / (1 + k), a = (1 - k) / (1 + k); let was = 0, y = 0; for (let i = 0; i < x.length; i++) { const v = x[i]; y = b * (v + was) + a * y; was = v; x[i] = y; } };
const far = (i: string) => Math.hypot(SEATS[i].right, SEATS[i].back + 5.5);
/** The straight way and the first answers from the walls. Four channels: left to left, left to right, right to left, right to right. */
export function seat(i: string, rate: number): Float32Array[] {
  const { right: x, back: y, send = 1 } = SEATS[i], n = Math.floor(0.13 * rate), d = throws(Math.abs(Math.floor(x * 77 + y * 991)) + 5), E = [new Float32Array(n), new Float32Array(n)], d0 = Math.hypot(x - EAR[0], y - EAR[1], 1.2 - EAR[2]), mid = BACK - B / 2;
  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let c = -1; c <= 1; c++) {
    const k = Math.abs(a) + Math.abs(b) + Math.abs(c); if (!k || k > 3) continue; const v = [a * W + (a % 2 ? -x : x) - EAR[0], b * B + mid + (b % 2 ? mid - y : y - mid) - EAR[1], (c === 0 ? 1.2 : c < 0 ? -1.2 : 2 * H - 1.2) - EAR[2]], dist = Math.hypot(...v), at = Math.floor(((dist - d0) / SOUND + d.u() * 0.0012) * rate), g = (d0 / dist) * 0.78 ** k, side = v[0] / dist, th = ((side * 0.9 + 1) * Math.PI) / 4, w = Math.round(((24 + 18 * k) * rate) / 44100), burst = new Float32Array(w); let e = 0;
    for (let j = 0; j < w; j++) { burst[j] = d.n() * (0.5 - 0.5 * Math.cos((2 * Math.PI * j) / (w - 1))); e += burst[j] ** 2; } e = Math.sqrt(e); // a rough wall scatters
    [Math.cos(th), Math.sin(th)].forEach((q, ch) => { const j0 = at + Math.floor(Math.max(0, ch ? -side : side) * 0.0006 * rate); if (j0 + w < n) for (let j = 0; j < w; j++) E[ch][j0 + j] += (g * q * burst[j]) / e; });
  }
  for (const x of E) soften(x, 5200, rate);
  const dist = far(i), side = x / dist, th = ((clamp(side * 1.1) + 1) * Math.PI) / 4, q = [Math.cos(th) * Math.SQRT2, Math.sin(th) * Math.SQRT2], near = Math.sqrt(8.5 / dist), lag = Math.floor(Math.abs(side) * 0.0005 * rate), IN = [[0.9, 0.1], [0.1, 0.9]]; // left and right of the recording are drawn a little together
  return [0, 1, 2, 3].map((c) => { const from = c >> 1, to = c & 1, h = new Float32Array(n); h[(to ? side < 0 : side > 0) ? lag : 0] = IN[to][from] * q[to] * near; soften(h, Math.max(5000, 20000 - 1100 * dist), rate); for (let j = 0; j < n; j++) h[j] += 0.5 * EARLY * send * E[to][j]; return h; });
}
const clamp = (x: number) => Math.max(-0.8, Math.min(0.8, x));
/** How much of a seat goes to the long echo. */
export const toTail = (i: string) => TAIL * (SEATS[i].send ?? 1) * (0.75 + (0.25 * far(i)) / 8.5);
/** The long echo, for one channel in and two out: the low tones last two seconds, the high ones less than one. */
export function tail(rate: number): Float32Array[] {
  const n = Math.floor(2.8 * rate), d = throws(1987), BANDS = [[40, 125, 2, 0.8], [125, 250, 2.1, 0.95], [250, 500, 2, 1], [500, 1000, 1.9, 1], [1000, 2000, 1.7, 0.95], [2000, 4000, 1.35, 0.85], [4000, 9000, 0.9, 0.7]]; let e = 0;
  const out = [0, 1].map(() => { const x = new Float32Array(n); for (const [lo, hi, t60, g] of BANDS) { const z = new Float32Array(n); let r = 0; for (let i = 0; i < n; i++) z[i] = d.n(); for (const [hz, high] of [[lo, 1], [hi, 0], [lo, 1], [hi, 0]]) pass(z, hz, !!high, rate); for (const v of z) r += v * v; const k = (g * Math.sqrt(hi - lo)) / Math.sqrt(r / n); for (let i = 0; i < n; i++) x[i] += z[i] * k * 10 ** ((-3 * i) / rate / t60); }
    for (let i = 0; i < n; i++) { const t = i / rate; x[i] *= Math.max(0, Math.min(1, (t - 0.018) / 0.05)) ** 1.5 * Math.sqrt(1 - i / n); e += x[i] ** 2; } return x; });
  const k = 1 / Math.sqrt(e / 2); for (const x of out) for (let i = 0; i < n; i++) x[i] *= k; return out;
}
function pass(x: Float32Array, hz: number, high: boolean, rate: number) {
  const w = (2 * Math.PI * Math.min(hz, rate * 0.45)) / rate, c = Math.cos(w), al = Math.sin(w) / Math.SQRT2, a0 = 1 + al, b1 = (high ? -(1 + c) : 1 - c) / a0, b0 = Math.abs(b1) / 2, a1 = (-2 * c) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * (v + x2) + b1 * x1 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; }
}
