// The band's instruments, made from arithmetic: no recording is played anywhere. Adapted from Landor's synthesizer (books/landor/src/sound/synth.ts); the way of working is the same, the recipes are this book's.
// Everything lives inside one function that refers to nothing outside itself, so that its text can be handed to a background worker, or run in Node (tools/music/render.ts).
//
// Each recipe is a table: at a few pitches, how strong each overtone is, in decibels against the first of them. The numbers were measured in the stems of the
// recording Paul had made (docs/music.md says how, and which of them had to be guessed); between two pitches of a table the strengths are drawn out evenly.

export interface Clip { rate: number; ch: Float32Array[]; loop: [number, number] | null; note: number }

export function makeSynth() {
  const SR = 44100, TAU = Math.PI * 2;
  let seed = 1; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, bi = () => rnd() * 2 - 1;
  const reseed = (s: string) => { seed = 2166136261; for (let i = 0; i < s.length; i++) seed = Math.imul(seed ^ s.charCodeAt(i), 16777619) >>> 0; };
  const hz = (m: number) => 440 * 2 ** ((m - 69) / 12), clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), amp = (db: number) => 10 ** (db / 20);
  const hill = (f: number, at: number, w: number) => Math.exp(-((Math.log2(f / at) / w) ** 2));

  // ---- the tables: [pitch, first overtone, second, ...] in decibels ---------------------------------------------------
  type Table = [number, ...number[]][];
  const FLUTE: Table = [[72, 0, -25, -18, -31, -33, -42, -46], [74, 0, -18, -16, -31, -34, -41, -48], [76, 0, -15, -14, -32, -32, -40, -40], [77, 0, -10, -9, -31, -27, -38, -38], [79, 0, -20, -21, -33, -33, -46, -48], [81, 0, -22, -28, -39, -42, -51, -52], [84, 0, -27, -25, -44, -42, -52, -54]];
  // the even ones (second, fourth ...) cannot be told from the flute an octave above in the recording; they are a recorder's by common knowledge
  const RECORDER: Table = [[60, 0, -20, -12, -26, -20, -32, -34], [64, 0, -20, -19, -28, -19, -34, -32], [67, 0, -22, -14, -30, -25, -36, -36], [69, 0, -24, -17, -32, -35, -38, -46], [72, 0, -25, -20, -34, -32, -42, -40]];
  const FIDDLE: Table = [[60, 0, -4, -12, -17, -19, -23, -24, -28, -20, -34, -29, -34, -35, -38], [64, 0, -7, -9, -12, -12, -15, -14, -20, -20, -26, -23, -28, -31, -34], [65, 0, -3, -15, -17, -14, -15, -15, -23, -23, -30, -25, -30, -35, -37], [67, 0, -11, -5, -10, -10, -13, -15, -19, -21, -25, -29, -33, -38, -40], [69, 0, -13, -26, -26, -17, -30, -30, -34, -30, -35, -41, -43, -48, -50], [72, 0, -11, -16, -17, -20, -20, -24, -30, -33, -36, -40, -41, -46, -47]];
  const VIOLINS: Table = [[60, 0, -9, -14, -16, -23, -25, -21, -24, -28, -31, -30, -35], [62, 0, -7, -10, -12, -18, -15, -17, -17, -24, -25, -27, -30], [65, 0, -12, -4, -12, -15, -11, -11, -17, -20, -24, -23, -28], [67, 0, -18, -18, -20, -24, -26, -28, -34, -33, -36, -38, -40], [69, 0, -3, -14, -13, -7, -15, -18, -17, -23, -27, -33, -34], [72, 0, -10, -14, -11, -19, -20, -23, -30, -34, -38], [77, 0, -5, -8, -9, -14, -18, -24, -30], [81, 0, -9, -8, -11, -15, -21, -26, -32]];
  const CELLOS: Table = [[36, 0, -14, -20, -18, -21, -26, -35, -24, -30, -33, -37, -40], [38, 0, -12, -11, -22, -19, -20, -26, -30, -27, -30, -38, -38], [40, 0, -9, -17, -15, -22, -19, -15, -26, -25, -34, -33, -33], [41, 0, -6, -13, -12, -7, -12, -11, -22, -18, -24, -25, -28], [43, 0, -8, -13, -13, -14, -15, -13, -22, -22, -24, -28, -30], [53, 0, -5, -18, -19, -14, -26, -29, -29, -28, -28, -34, -34], [60, 0, -9, -14, -14, -22, -23, -20, -22, -28, -29, -28, -34]];
  const HORN: Table = [[53, -1, 0, -7, -14, -21, -26, -34, -40, -46], [60, 0, -6, -13, -23, -28, -38, -50, -54, -58], [62, 0, -10, -10, -21, -28, -35, -46, -52, -57], [64, 0, -13, -23, -21, -35, -43, -54, -58, -62], [72, 0, -17, -27, -34, -46, -56]];
  const LUTE: Table = [[36, -5, 0, -6, -10, -17, -14, -22, -20, -23, -28, -32, -31], [41, -2, 0, -10, -9, -21, -14, -20, -17, -25, -26, -36, -35], [43, 0, -5, -16, -25, -24, -25, -21, -38, -33, -35, -42, -42], [45, 0, -8, -30, -29, -20, -41, -34, -45, -46, -29, -40, -48], [47, 0, -3, -21, -10, -30, -32, -33, -35, -38, -29, -42, -38], [48, 0, -2, -12, -25, -22, -28, -20, -38, -30, -30, -29, -43], [50, 0, -13, -15, -26, -32, -27, -37, -31, -34, -38, -44, -40], [52, 0, -11, -19, -23, -33, -31, -31, -30, -39, -46, -41, -44], [53, 0, -14, -30, -24, -37, -39, -30, -38, -40, -47, -51, -47], [55, 0, -4, -15, -22, -28, -22, -21, -32, -32, -43, -45, -47], [57, 0, -12, -25, -23, -21, -20, -34, -34, -39, -44, -41, -46], [59, 0, -5, -16, -36, -26, -29, -27, -39, -38, -44, -46, -54], [60, 0, -21, -29, -36, -29, -40, -43, -46, -47, -51, -54, -49]];
  const HARP: Table = [[36, 0, -12, -18, -18, -22, -27, -33, -28, -32, -34], [48, -4, 0, -7, -19, -23, -22, -31, -30, -32, -34], [50, 0, -7, -6, -16, -27, -26, -28, -30, -31, -32], [52, 0, -11, -12, -21, -34, -24, -33, -33, -38, -40], [53, 0, -7, -10, -21, -25, -25, -30, -31, -36, -38], [55, 0, -4, -15, -16, -29, -23, -33, -36, -41, -41], [64, 0, -11, -20, -28, -36, -40]];
  /** The strengths at one pitch, as plain numbers. A table's last overtone is its end: the recording has nothing above it that could be measured. */
  function at(t: Table, m: number): number[] {
    let i = 0; while (i < t.length - 2 && t[i + 1][0] < m) i++; const a = t[i], b = t[i + 1], u = clamp((m - a[0]) / (b[0] - a[0]), 0, 1), n = u < 0.5 ? a.length : b.length, out: number[] = [];
    for (let k = 1; k < n; k++) { const x = a[k] ?? a[a.length - 1] - 6 * (k - a.length + 1), y = b[k] ?? b[b.length - 1] - 6 * (k - b.length + 1); out.push(amp(x + (y - x) * u)); } return out;
  }

  // ---- tools ----------------------------------------------------------------------------------------------------------------
  const level = (x: Float32Array, rms: number) => { let s = 0; for (const v of x) s += v * v; const k = rms / Math.sqrt(s / x.length || 1); for (let i = 0; i < x.length; i++) x[i] *= k; return x; };
  const peak = (x: Float32Array, to: number) => { let m = 1e-9; for (const v of x) m = Math.max(m, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] *= to / m; return x; };
  type Shape = 'low' | 'band' | 'high';
  /** A puff of noise through a filter that slides from f0 to f1. `fall` is how fast it dies. */
  function noise(sec: number, shape: Shape, f0: number, f1: number, q: number, attack: number, fall: number): Float32Array {
    const N = Math.ceil(sec * SR), out = new Float32Array(N); let low = 0, band = 0; const A = Math.max(1, attack * SR);
    for (let i = 0; i < N; i++) {
      const u = i / N, f = f0 * (f1 / f0) ** u, g = Math.tan((Math.PI * Math.min(f, SR * 0.45)) / SR), k = 1 / q, x = bi(), a1 = 1 / (1 + g * (g + k)), v3 = x - low, v1 = a1 * band + a1 * g * v3, v2 = low + g * v1; band = 2 * v1 - band; low = 2 * v2 - low;
      out[i] = (shape === 'low' ? v2 : shape === 'band' ? v1 * k : x - k * v1 - v2) * Math.min(1, i / A) * Math.exp(-Math.max(0, i / SR - attack) * fall) * Math.min(1, (N - i) / 200);
    }
    return out;
  }
  /** A tone that slides from f0 to f1 and dies. */
  function glide(sec: number, f0: number, f1: number, o: { attack?: number; fall: number; bend?: number }): Float32Array {
    const N = Math.ceil(sec * SR), out = new Float32Array(N), A = Math.max(1, (o.attack ?? 0.004) * SR); let p = 0;
    for (let i = 0; i < N; i++) { const f = f0 * (f1 / f0) ** ((i / N) ** (o.bend ?? 1)); p += f / SR; out[i] = Math.sin(TAU * p) * Math.min(1, i / A) * Math.exp((-i / SR) * o.fall) * Math.min(1, (N - i) / 200); } return out;
  }
  /** Partials that ring and die. */
  function ring(parts: [f: number, gain: number, t60: number][], sec: number, attack = 0.001): Float32Array {
    const N = Math.ceil(sec * SR), out = new Float32Array(N);
    for (const [f, g, t60] of parts) { if (f > SR * 0.42 || g < 1e-6) continue; const w = (TAU * f) / SR, r = 10 ** (-3 / (t60 * SR)), c = 2 * r * Math.cos(w), rr = r * r, ph = rnd() * 0.6; let a = Math.sin(ph - w) / r, b = Math.sin(ph - 2 * w) / rr; const end = Math.min(N, Math.ceil(t60 * SR * 1.15)); for (let i = 0; i < end; i++) { const y = c * a - rr * b; b = a; a = y; out[i] += g * y; } }
    const A = Math.max(1, attack * SR); for (let i = 0; i < A; i++) out[i] *= i / A; const F = Math.min(N, 0.04 * SR); for (let i = 0; i < F; i++) out[N - 1 - i] *= i / F; return out;
  }
  const mix = (sec: number, ...parts: [x: Float32Array, gain: number, at?: number][]) => { const N = Math.ceil(sec * SR), out = new Float32Array(N); for (const [x, g, from = 0] of parts) { const o = Math.floor(from * SR); for (let i = 0; i < x.length && i + o < N; i++) out[i + o] += x[i] * g; } return out; };
  const shotOf = (x: Float32Array, to = 0.8): Clip => ({ rate: SR, ch: [peak(x, to)], loop: null, note: 0 });

  // ---- somebody holding a note ---------------------------------------------------------------------------------------------
  /** vib: cents; rate: turns a second; trem: how much each overtone swells with it; breath: noise against the tone; air: how wide that noise is, in octaves; scoop: cents below at the start; speak: seconds until the whole tone is there; rove: cents of slow wandering */
  interface Player { vib: number; rate: number; trem: number; breath: number; breathAt: number; air?: number; chiff?: number; scoop?: number; speak?: number; rove?: number; late?: number }
  /** One player: a steady tone whose vibrato arrives late, with a loop that fits it exactly. */
  function solo(f0: number, over: number[], o: Player, loop = 2): Float32Array {
    const head = 1, L = loop * SR, H = head * SR, N = H + L, f = Math.round(f0 * loop) / loop, out = new Float32Array(N), cyc = Math.round(o.rate * loop) / loop, late = o.late ?? 0.2;
    const w1 = rnd(), w2 = rnd(), rove = (t: number) => (o.rove ?? 2) * (Math.sin(TAU * (t / loop + w1)) + 0.6 * Math.sin(TAU * ((2 * t) / loop + w2)));
    const phase = new Float64Array(N), sway = new Float32Array(N); let p = 0, q = 0;
    for (let i = 0; i < N; i++) { const t = i / SR, on = clamp((t - late) / 0.5, 0, 1); sway[i] = Math.sin(TAU * cyc * (t - head)) * on; phase[i] = p; q = f * 2 ** ((o.vib * sway[i] + rove(t) - (o.scoop ?? 0) * Math.exp(-t * 28)) / 1200); p += q / SR; }
    const turns = phase[N - 1] + q / SR - phase[H], fix = (Math.round(turns) - turns) / L; for (let i = H; i < N; i++) phase[i] += fix * (i - H); // land on a whole number of turns across the loop
    over.forEach((a, j) => { const k = j + 1; if (k * f > SR * 0.4 || a < 3e-4) return; const off = rnd(), tr = o.trem * (k === 1 ? 0.7 : 0.6 + rnd() * 1.1) * (k > 2 && rnd() < 0.35 ? -1 : 1), up = (1 + j * 0.3) / ((o.speak ?? 0.05) * SR); for (let i = 0; i < N; i++) out[i] += a * Math.min(1, i * up < 1 ? i * up : 1) ** (1 + j * 0.25) * (1 + tr * sway[i]) * Math.sin(TAU * (phase[i] * k + off)); });
    level(out, 0.12);
    if (o.breath) { // hissing that joins at the loop: the same noise, crossed over with itself
      const nz = level(hiss(N + L, o.breathAt, o.air ?? 0.9), 0.12 * o.breath);
      for (let i = 0; i < N; i++) { const t = i / SR, u = i < H ? 0 : (i - H) / L; out[i] += (nz[i + L] * Math.cos((u * Math.PI) / 2) + nz[i] * Math.sin((u * Math.PI) / 2)) * (1 + (o.chiff ?? 0) * Math.exp(-t * 30)); }
    }
    return out;
  }
  /** Steady noise round a pitch. */
  function hiss(N: number, f: number, wide: number) { const q = 1 / (2 ** (wide / 2) - 2 ** (-wide / 2)), g = Math.tan((Math.PI * Math.min(f, 15000)) / SR), k = 1 / q, a1 = 1 / (1 + g * (g + k)), out = new Float32Array(N), top = 1 - Math.exp((-TAU * 2 * f) / SR); let low = 0, band = 0, soft = 0; for (let i = -2000; i < N; i++) { const v3 = bi() - low, v1 = a1 * band + a1 * g * v3, v2 = low + g * v1; band = 2 * v1 - band; low = 2 * v2 - low; soft += (v1 - soft) * top; if (i >= 0) out[i] = soft; } return out; }
  const one = (m: number, t: Table, o: Player): Clip => ({ rate: SR, ch: [solo(hz(m), at(t, m), o)], loop: [1, 3], note: 0 });
  /** A few players on one note, sitting apart: each has a vibrato, a pitch and a moment of beginning of his own. `wide` is how far they spread, 0 to 1. Of two, the second only shadows the first: two equals would cancel each other whenever their pitches drift apart. */
  function several(m: number, t: Table, n: number, cents: number, wide: number, o: Player, loop = 2): Clip {
    const over = at(t, m), N = (1 + loop) * SR, L = new Float32Array(N), R = new Float32Array(N);
    for (let j = 0; j < n; j++) {
      const off = n === 2 ? j * cents : ((j / (n - 1)) * 2 - 1) * cents, mine = over.map((a, k) => a * amp(bi() * (k ? 2 : 0.5))), x = solo(hz(m) * 2 ** (off / 1200), mine, { ...o, vib: o.vib * (0.7 + rnd() * 0.6), rate: o.rate + bi() * 0.7, late: 0.1 + rnd() * 0.2, speak: (o.speak ?? 0.05) * (0.7 + rnd() * 0.8), rove: (o.rove ?? 2) * 1.5 }, loop);
      const p = wide * (n === 2 ? (j ? 1 : -0.2) : ((j * 2 + 1) % (n | 1)) / (n - 1) * 2 - 1), part = n === 2 && j ? 0.35 : 1, l = part * Math.cos(((p + 1) * Math.PI) / 4), r = part * Math.sin(((p + 1) * Math.PI) / 4); for (let i = 0; i < N; i++) { L[i] += x[i] * l; R[i] += x[i] * r; }
    }
    let s = 0; for (let i = SR; i < N; i++) s += L[i] * L[i] + R[i] * R[i]; const k = 0.12 / Math.sqrt(s / (2 * (N - SR))); for (let i = 0; i < N; i++) { L[i] *= k; R[i] *= k; } return { rate: SR, ch: [L, R], loop: [1, 1 + loop], note: 0 };
  }

  // ---- somebody plucking a string --------------------------------------------------------------------------------------------
  /** t60: seconds the first overtone rings; damp: how much sooner the high ones die; snap: a quick part of the tone that is gone at once; course: a second string this many cents off; pick: noise of the finger */
  function pluck(m: number, t: Table, o: { t60: number; damp: number; snap: number; snapFor: number; course?: number; pick?: number; pickAt?: number; sec: number; soft: number }): Clip {
    const f = hz(m), parts: [number, number, number][] = [];
    at(t, m).forEach((a, j) => { const k = j + 1, g = k * f * (1 + 0.00005 * k * k), t60 = o.t60 / (1 + o.damp * j); parts.push([g, a, t60], [g * 1.0004, a * o.snap, o.snapFor / (1 + 0.15 * j)]); if (o.course) parts.push([g * 2 ** (o.course / 1200), a * 0.5, t60 * 0.8]); });
    const x = ring(parts, o.sec, o.soft); peak(x, 0.8); if (o.pick) { const n = noise(0.03, 'band', o.pickAt ?? 1500, (o.pickAt ?? 1500) * 0.7, 0.8, 0.001, 130); for (let i = 0; i < n.length; i++) x[i] += n[i] * o.pick; } return shotOf(x);
  }

  // ---- the band ----------------------------------------------------------------------------------------------------------------
  const players: Record<string, (m: number) => Clip> = {
    flute: (m) => one(m, FLUTE, { vib: 5, rate: 5.3, trem: 0.13, breath: 0.018, breathAt: hz(m) * 1.6, air: 1.4, chiff: 8, scoop: 12, speak: 0.05, rove: 1.2 }),
    recorder: (m) => one(m, RECORDER, { vib: 4, rate: 5.3, trem: 0.08, breath: 0.02, breathAt: hz(m) * 2.2, air: 1.2, chiff: 9, scoop: 22, speak: 0.035, rove: 1.2 }),
    fiddle: (m) => several(m, FIDDLE, 2, 3, 0.8, { vib: 14, rate: 5.2, trem: 0.13, breath: 0.03, breathAt: 1500, air: 2, chiff: 2, scoop: 18, speak: 0.12, rove: 2 }),
    violins: (m) => several(m, VIOLINS, 5, 9, 1, { vib: 11, rate: 5.6, trem: 0.13, breath: 0.09, breathAt: 900, air: 2.4, scoop: 10, speak: 0.14, rove: 2 }),
    cellos: (m) => several(m, CELLOS, m < 48 ? 3 : 4, m < 48 ? 6 : 8, 0.5, { vib: 9, rate: 5, trem: 0.13, breath: 0.12, breathAt: 260, air: 2.4, scoop: 10, speak: 0.08, rove: 2 }, m < 52 ? 4 : 2),
    horn: (m) => several(m, HORN, 2, 4, 0.4, { vib: 2, rate: 4.6, trem: 0.05, breath: 0.03, breathAt: hz(m) * 2, air: 1.4, scoop: 26, speak: 0.05, rove: 2 }),
    lute: (m) => pluck(m, LUTE, { t60: clamp(2.6 - (m - 40) * 0.02, 1.6, 2.8), damp: 0.1, snap: 0.8, snapFor: 0.32, course: 2, pick: 0.09, pickAt: 2200, sec: 2.2, soft: 0.006 }),
    harp: (m) => pluck(m, HARP, { t60: clamp(4 - (m - 40) * 0.05, 1.6, 4), damp: 0.12, snap: 0.5, snapFor: 0.5, sec: 3, soft: 0.004, pick: 0.03, pickAt: 1600 }),
    pizz: (m) => pluck(m, CELLOS, { t60: clamp(2.4 - (m - 36) * 0.05, 0.8, 2.4), damp: 0.14, snap: 0.5, snapFor: 0.3, sec: 1.8, soft: 0.006, pick: 0.03, pickAt: 700 }),
    // a kettledrum's skin sounds at 1, 1.5, 1.99, 2.44 ... of its lowest true note, over a thud that has none
    timpani: (m) => { const f = hz(m); return shotOf(mix(1.8, [ring([[f, 1, 1.5], [f * 1.004, 0.5, 1.1], [f * 1.504, 0.3, 0.9], [f * 1.99, 0.16, 0.7], [f * 2.44, 0.08, 0.5], [f * 2.9, 0.04, 0.4]], 1.8, 0.004), 1], [noise(0.12, 'low', 420, 120, 0.7, 0.002, 38), 0.5])); },
  };
  const kit: Record<string, () => Clip> = {
    // a big frame drum struck with the flat of the hand: the skin starts high and settles near 45 Hz, the wood and the higher modes of the skin answer, and under it lies a soft slap that takes a while to go
    frame: () => shotOf(mix(1.1, [glide(1, 74, 41, { fall: 10, bend: 0.22, attack: 0.003 }), 1], [ring([[104, 1, 1], [139, 0.9, 0.9], [167, 0.8, 0.7], [213, 0.5, 0.7], [306, 0.35, 0.6], [402, 0.2, 0.5], [570, 0.14, 0.4]], 1, 0.002), 0.17], [noise(0.7, 'low', 900, 500, 0.7, 0.0015, 11), 0.2], [noise(0.6, 'band', 2600, 1900, 0.6, 0.001, 12), 0.05], [noise(0.05, 'band', 2300, 1700, 0.8, 0.001, 70), 0.1])),
    // the same drum touched with the fingers near the rim: mostly the brush of the skin
    finger: () => shotOf(mix(0.4, [glide(0.22, 92, 66, { fall: 22, bend: 0.3, attack: 0.002 }), 0.12], [ring([[152, 0.7, 0.3], [205, 1, 0.24], [318, 0.6, 0.18], [512, 0.3, 0.1]], 0.3, 0.001), 0.2], [noise(0.12, 'band', 3800, 3200, 0.6, 0.0012, 34), 0.3], [noise(0.09, 'band', 1200, 900, 0.7, 0.0008, 40), 0.35])),
  };
  function voice(name: string, note: number): Clip { reseed(name + note); const c = kit[name] ? kit[name]() : players[name](note); c.note = kit[name] ? 60 : note; if (c.loop) { const l = c.loop[1] - c.loop[0], f = hz(note), g = Math.round(f * l) / l; if (c.ch.length === 1) c.note = note + 12 * Math.log2(g / f); } return c; } // a lone player's pitch was nudged to fit the loop

  /** The sound of a hall, for the echo unit: a strong answer from the walls close by, which is what spreads the band to left and right, and a long faint one from the rest. */
  function hall(sec: number, bright: number): Clip {
    reseed('hall'); const N = Math.ceil(sec * SR), ch = [0, 1].map(() => {
      const x = new Float32Array(N); let a = 0, b = 0; const pre = 0.018 * SR;
      for (let i = pre | 0; i < N; i++) { const t = (i - pre) / SR, u = t / sec, cut = bright * Math.exp(-t * 1.5) + 0.05, w = bi() * (0.8 * Math.exp(-t * 24) + 0.24 * Math.exp(-6.2 * u)) * Math.min(1, t * 60 + 0.3) * (1 - u); a += (w - a) * cut; b += (a - b) * Math.min(1, cut * 1.6); x[i] = b; }
      for (let k = 0; k < 9; k++) { const from = ((0.011 + 0.075 * rnd()) * SR) | 0, g = (0.5 - k * 0.04) * (rnd() < 0.5 ? -1 : 1) * 0.5; for (let j = 0; j < 24; j++) x[from + j] += g * Math.exp(-j / 6) * (1 - j / 24); }
      let m = 0; for (let i = 0; i < N; i++) { m += (x[i] - m) * 0.012; x[i] -= m; } return x; // no rumble in the tail
    });
    let e = 0; for (const x of ch) for (const v of x) e += v * v; const k = 1 / Math.sqrt(e / 2); for (const x of ch) for (let i = 0; i < N; i++) x[i] *= k; return { rate: SR, ch, loop: null, note: 0 };
  }
  return { voice, hall, SR, voices: Object.keys(players), drums: Object.keys(kit) };
}
