// The instruments, made from arithmetic: no recordings are used anywhere in the game.
// Everything lives inside one function that refers to nothing outside itself, so that its text
// can be handed to a background worker (see bank.ts) and the game never stutters while it plays.

export interface Clip { rate: number; ch: Float32Array[]; loop: [number, number] | null; note: number }

export function makeSynth() {
  const SR = 44100, TAU = Math.PI * 2;
  let seed = 1; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, bi = () => rnd() * 2 - 1;
  const reseed = (s: string) => { seed = 2166136261; for (let i = 0; i < s.length; i++) seed = Math.imul(seed ^ s.charCodeAt(i), 16777619) >>> 0; };
  const hz = (m: number) => 440 * 2 ** ((m - 69) / 12), clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
  /** A smooth hill in frequency, one octave-wide unit at `w`. */
  const hill = (f: number, at: number, w: number) => Math.exp(-((Math.log2(f / at) / w) ** 2));

  // ---- endless tones: spectra with random phases, which join perfectly at any loop point -------
  function fft(re: Float64Array, im: Float64Array) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let len = 2; len <= n; len <<= 1) {
      const h = len >> 1, wr = new Float64Array(h), wi = new Float64Array(h); for (let k = 0; k < h; k++) { wr[k] = Math.cos((TAU * k) / len); wi[k] = Math.sin((TAU * k) / len); }
      for (let i = 0; i < n; i += len) for (let k = 0; k < h; k++) { const a = i + k, b = a + h, xr = re[b] * wr[k] - im[b] * wi[k], xi = re[b] * wi[k] + im[b] * wr[k]; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; }
    }
  }
  /** Turn a list of strengths, one to a frequency step, into sound that repeats for ever. */
  function bloom(amp: Float64Array, n: number): Float32Array {
    const re = new Float64Array(n), im = new Float64Array(n); for (let i = 1; i < n / 2; i++) if (amp[i]) { const p = rnd() * TAU; re[i] = amp[i] * Math.cos(p); im[i] = amp[i] * Math.sin(p); }
    fft(re, im); return Float32Array.from(re);
  }
  const level = (x: Float32Array, rms: number) => { let s = 0; for (const v of x) s += v * v; const k = rms / Math.sqrt(s / x.length || 1); for (let i = 0; i < x.length; i++) x[i] *= k; return x; };
  const peak = (x: Float32Array, to: number) => { let m = 1e-9; for (const v of x) m = Math.max(m, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] *= to / m; return x; };
  /** Many players on one note: each partial is a little cloud of frequencies rather than a line. */
  function choirOf(f: number, n: number, cents: number, spread: number, tone: (k: number, f: number) => number, air = 0, airTone: (f: number) => number = () => 1): Clip {
    const amp = new Float64Array(n / 2), step = SR / n;
    for (let k = 1; k * f < SR * 0.42 && k < 90; k++) {
      const a = tone(k, k * f); if (a < 1e-5) continue; const c = (k * f) / step, w = Math.max(0.7, ((2 ** (cents / 1200) - 1) * f * k ** spread) / step), lo = Math.max(1, Math.floor(c - w * 4)), hi = Math.min(n / 2 - 1, Math.ceil(c + w * 4));
      for (let i = lo; i <= hi; i++) amp[i] += (a / Math.sqrt(w)) * Math.exp(-(((i - c) / w) ** 2)) * (0.75 + rnd() * 0.5);
    }
    if (air) for (let i = 1; i < n / 2; i++) amp[i] += air * airTone(i * step) * rnd() * Math.sqrt(step / 4);
    const a = level(bloom(amp, n), 0.12), b = new Float32Array(n); b.set(a.subarray(n * 0.5)); b.set(a.subarray(0, n * 0.5), n * 0.5); // the other ear hears the same players half a loop later
    return { rate: SR, ch: [a, b], loop: [0, n / SR], note: 0 };
  }

  // ---- one player: a steady tone whose vibrato arrives late, with a loop that fits it exactly ----
  function solo(f0: number, tone: (k: number, f: number) => number, o: { vib: number; rate: number; trem: number; breath: number; breathAt: number; chiff?: number; scoop?: number }): Clip {
    const loop = 2, head = 1, L = loop * SR, H = head * SR, N = H + L, f = Math.round(f0 * loop) / loop, out = new Float32Array(N), cyc = Math.round(o.rate * loop) / loop;
    const parts: [number, number][] = []; for (let k = 1; k * f < SR * 0.4 && k < 40; k++) { const a = tone(k, k * f); if (a > 2e-4) parts.push([k, a]); }
    const phase = new Float64Array(N); let p = 0, q = 0;
    for (let i = 0; i < N; i++) { const t = i / SR, on = clamp((t - 0.22) / 0.6, 0, 1), v = Math.sin(TAU * cyc * (t - head)) * on, sc = (o.scoop ?? 0) * Math.exp(-t * 28); phase[i] = p; q = f * 2 ** ((o.vib * v - sc) / 1200); p += q / SR; }
    // land the phase on a whole number of turns across the loop
    const turns = phase[N - 1] + q / SR - phase[H], fix = (Math.round(turns) - turns) / L; for (let i = H; i < N; i++) phase[i] += fix * (i - H);
    for (const [k, a] of parts) { const off = rnd(), soft = 1 + k * 0.35; for (let i = 0; i < N; i++) { const t = i / SR, on = clamp((t - 0.22) / 0.6, 0, 1), v = Math.sin(TAU * cyc * (t - head)) * on, bright = Math.min(1, t * (26 / soft) + 0.02); out[i] += a * bright * (1 + o.trem * v * Math.min(1.5, 0.4 + k * 0.22)) * Math.sin(TAU * (phase[i] * k + off)); } }
    level(out, 0.12);
    if (o.breath) { const amp = new Float64Array(32768); const st = SR / 65536; for (let i = 1; i < 32768; i++) amp[i] = hill(i * st, o.breathAt, 0.9) + 0.12 * hill(i * st, 6000, 1); const nz = level(bloom(amp, 65536), 0.12 * o.breath); for (let i = 0; i < N; i++) { const t = i / SR, j = i < H ? i + L - H : i - H; const w = j / L, u = nz[j % 65536], z = nz[(j + L * 0 + 65536 - (L % 65536)) % 65536]; out[i] += (u * (1 - w) + z * w) * (1 + (o.chiff ?? 0) * Math.exp(-t * 30)); } }
    return { rate: SR, ch: [out], loop: [head, head + loop], note: 0 };
  }

  // ---- struck and plucked things: partials that ring and die ------------------------------------
  function ring(parts: [f: number, gain: number, t60: number][], sec: number, attack = 0.001): Float32Array {
    const N = Math.ceil(sec * SR), out = new Float32Array(N);
    for (const [f, g, t60] of parts) { if (f > SR * 0.42 || g < 1e-5) continue; const w = (TAU * f) / SR, r = 10 ** (-3 / (t60 * SR)), c = 2 * r * Math.cos(w), rr = r * r, ph = rnd() * 0.6; let a = Math.sin(ph - w) / r, b = Math.sin(ph - 2 * w) / rr; const end = Math.min(N, Math.ceil(t60 * SR * 1.15)); for (let i = 0; i < end; i++) { const y = c * a - rr * b; b = a; a = y; out[i] += g * y; } }
    const A = Math.max(1, attack * SR); for (let i = 0; i < A; i++) out[i] *= i / A; const F = Math.min(N, 0.04 * SR); for (let i = 0; i < F; i++) out[N - 1 - i] *= i / F; return out;
  }
  function pluck(f: number, o: { at: number; fall: number; t60: number; damp: number; body?: (f: number) => number; pick?: number; course?: number; octave?: number; sec: number; soft?: number }): Clip {
    const parts: [number, number, number][] = [], strings = [[f, 1]]; if (o.course) strings.push([f * 2 ** (o.course / 1200), 0.8]); if (o.octave) strings.push([f * 2.003, o.octave]);
    for (const [g, v] of strings) for (let k = 1; k < 46 && k * g < 15000; k++) parts.push([k * g * (1 + 0.00006 * k * k), v * Math.abs(Math.sin(Math.PI * k * o.at)) / k ** o.fall * (o.body?.(k * g) ?? 1), o.t60 / (1 + o.damp * k * (k * g / 1000))]);
    const x = ring(parts, o.sec, o.soft ?? 0.001); peak(x, 0.8); if (o.pick) { const n = noise(0.02, 'band', 2600, 2600, 0.8, 0.0005, 5); for (let i = 0; i < n.length; i++) x[i] += n[i] * o.pick; }
    return { rate: SR, ch: [peak(x, 0.8)], loop: null, note: 0 };
  }

  // ---- filtered noise -----------------------------------------------------------------------------
  type Shape = 'low' | 'band' | 'high';
  /** A puff of noise through a filter that slides from f0 to f1. `fall` is how fast it dies (0: a plain swell). */
  function noise(sec: number, shape: Shape, f0: number, f1: number, q: number, attack: number, fall: number, src?: (i: number) => number): Float32Array {
    const N = Math.ceil(sec * SR), out = new Float32Array(N); let low = 0, band = 0; const A = Math.max(1, attack * SR);
    for (let i = 0; i < N; i++) {
      const u = i / N, f = f0 * (f1 / f0) ** u, g = Math.tan((Math.PI * Math.min(f, SR * 0.45)) / SR), k = 1 / q, x = src ? src(i) : bi();
      const a1 = 1 / (1 + g * (g + k)), v3 = x - low, v1 = a1 * band + a1 * g * v3, v2 = low + g * v1; band = 2 * v1 - band; low = 2 * v2 - low; // state-variable filter, stable when swept
      const y = shape === 'low' ? v2 : shape === 'band' ? v1 * k : x - k * v1 - v2, t = i / SR;
      out[i] = y * Math.min(1, i / A) * (fall ? Math.exp(-Math.max(0, t - attack) * fall) : Math.sin(Math.PI * Math.min(1, 0.5 + u / 2)) ) * Math.min(1, (N - i) / 200);
    }
    return out;
  }
  /** A gliding tone. wave 0 is pure; more adds edge. */
  function glide(sec: number, f0: number, f1: number, o: { edge?: number; attack?: number; fall?: number; vib?: number; vibRate?: number; rough?: number; bend?: number } = {}): Float32Array {
    const N = Math.ceil(sec * SR), out = new Float32Array(N); let p = rnd(), jit = 0; const e = o.edge ?? 0, A = Math.max(1, (o.attack ?? 0.004) * SR);
    for (let i = 0; i < N; i++) {
      const u = i / N, t = i / SR; if (i % 64 === 0) jit = jit * 0.7 + bi() * 0.3; const f = f0 * (f1 / f0) ** (u ** (o.bend ?? 1)) * (1 + (o.vib ?? 0) * Math.sin(TAU * (o.vibRate ?? 6) * t) + (o.rough ?? 0) * jit); p += f / SR;
      let y = Math.sin(TAU * p); if (e) { const top = Math.min(24, Math.floor((SR * 0.4) / f)); for (let k = 2; k <= top; k++) y += (e ** (k * 0.35) / k) * Math.sin(TAU * p * k); }
      out[i] = y * Math.min(1, i / A) * (o.fall ? Math.exp(-t * o.fall) : Math.sin(Math.PI * Math.min(1, 0.5 + u / 2))) * Math.min(1, (N - i) / 200);
    }
    return out;
  }
  const mix = (sec: number, ...parts: [x: Float32Array, gain: number, at?: number][]) => { const N = Math.ceil(sec * SR), out = new Float32Array(N); for (const [x, g, at = 0] of parts) { const o = Math.floor(at * SR); for (let i = 0; i < x.length && i + o < N; i++) out[i + o] += x[i] * g; } return out; };
  const shotOf = (x: Float32Array, to = 0.8): Clip => ({ rate: SR, ch: [peak(x, to)], loop: null, note: 0 });

  // ---- the orchestra --------------------------------------------------------------------------------
  const BIG = 131072, MID = 65536;
  const wood = (f: number) => 0.55 + 0.7 * hill(f, 280, 0.45) + 0.45 * hill(f, 480, 0.4) + 0.35 * hill(f, 1100, 0.6) + 0.5 * hill(f, 2700, 0.5);
  const lid = (f: number, at: number, slope: number) => 1 / (1 + (f / at) ** slope);
  const players: Record<string, (m: number) => Clip> = {
    strings: (m) => choirOf(hz(m), BIG, 26, 0.85, (k, f) => k ** -1.05 * wood(f) * lid(f, 3600, 2.2)),
    // one bowed string, close by: for tunes that should sound like a person
    fiddle: (m) => solo(hz(m), (k, f) => k ** -1 * (1 - 0.35 * (k % 2 ? 0 : 1)) * wood(f) * lid(f, 4200, 2.4), { vib: 15, rate: 5.5, trem: 0.16, breath: 0.05, breathAt: 2500, scoop: 25 }),
    cello: (m) => solo(hz(m), (k, f) => k ** -0.95 * (0.5 + 0.8 * hill(f, 220, 0.5) + 0.6 * hill(f, 550, 0.5) + 0.3 * hill(f, 1500, 0.6)) * lid(f, 2600, 2.4), { vib: 13, rate: 5, trem: 0.15, breath: 0.05, breathAt: 1500, scoop: 30 }),
    flute: (m) => solo(hz(m), (k, f) => [0, 1, 0.42, 0.2, 0.07, 0.035, 0.015, 0.006][k] ?? 0, { vib: 9, rate: 5, trem: 0.2, breath: 0.13, breathAt: hz(m) * 2, chiff: 3, scoop: 20 }),
    recorder: (m) => solo(hz(m), (k) => [0, 1, 0.09, 0.26, 0.05, 0.07, 0.02, 0.012][k] ?? 0, { vib: 5, rate: 5, trem: 0.1, breath: 0.09, breathAt: hz(m) * 1.5, chiff: 5, scoop: 30 }),
    oboe: (m) => solo(hz(m), (k, f) => (k === 1 ? 0.55 : k === 2 ? 0.95 : k ** -0.85) * (0.3 + hill(f, 1050, 0.55) + 0.55 * hill(f, 2900, 0.35)) * lid(f, 4500, 3), { vib: 9, rate: 5.5, trem: 0.13, breath: 0.03, breathAt: 2000, scoop: 15 }),
    horn: (m) => choirOf(hz(m), MID, 9, 0.8, (k, f) => k ** -0.7 * (0.25 + hill(f, 430, 0.8) + 0.25 * hill(f, 900, 0.6)) * lid(f, 1500, 3.2)),
    trumpet: (m) => choirOf(hz(m), MID, 8, 0.8, (k, f) => k ** -0.42 * (0.35 + hill(f, 1250, 0.8) + 0.3 * hill(f, 2600, 0.5)) * lid(f, 4300, 3.4)),
    trombone: (m) => choirOf(hz(m), MID, 9, 0.8, (k, f) => k ** -0.42 * (0.4 + hill(f, 550, 0.8) + 0.35 * hill(f, 1500, 0.6)) * lid(f, 2900, 3)),
    choir: (m) => choirOf(hz(m), BIG, 30, 0.85, (k, f) => k ** -0.9 * (0.04 + hill(f, m > 64 ? 850 : 660, 0.32) + 0.5 * hill(f, 1180, 0.2) + 0.32 * hill(f, 2850, 0.16) + 0.16 * hill(f, 3600, 0.14) + (k === 1 ? 0.55 : 0)), 0.0011, (f) => hill(f, 3200, 0.8)),
    hush: (m) => choirOf(hz(m), BIG, 26, 0.85, (k, f) => k ** -1.3 * (0.03 + hill(f, 370, 0.45) + 0.28 * hill(f, 780, 0.25) + 0.05 * hill(f, 2700, 0.18) + (k === 1 ? 0.7 : 0)), 0.0016, (f) => hill(f, 2400, 0.9)),
    organ: (m) => choirOf(hz(m), BIG, 2.4, 1, (k, f) => ({ 1: 1, 2: 0.75, 3: 0.32, 4: 0.55, 5: 0.12, 6: 0.26, 8: 0.36, 10: 0.07, 12: 0.12, 16: 0.12 } as Record<number, number>)[k] * lid(f, 5200, 2.5) || 0, 0.0004, (f) => hill(f, 3000, 1)),
    pipe: (m) => choirOf(hz(m), BIG, 3, 1, (k) => [0, 1, 0.22, 0.12, 0.04, 0.015][k] ?? 0, 0.0008, (f) => hill(f, hz(m) * 2, 0.8)), // the soft stops
    glass: (m) => choirOf(hz(m), BIG, 14, 1, (k) => [0, 1, 0.1, 0.32, 0, 0.12, 0, 0.05][k] ?? 0, 0.0006, (f) => hill(f, 5000, 0.7)),
    deep: (m) => choirOf(hz(m), BIG, 34, 0.9, (k, f) => k ** -1.25 * lid(f, 420, 2.4)), // a drone more felt than heard
    harp: (m) => pluck(hz(m), { at: 0.42, fall: 1.55, t60: clamp(5.2 - (m - 40) * 0.055, 1.6, 5.2), damp: 0.16, sec: clamp(3.4 - (m - 50) * 0.03, 1.6, 3.4), soft: 0.0022, body: (f) => 0.8 + 0.5 * hill(f, 300, 0.7) }),
    lute: (m) => pluck(hz(m), { at: 0.17, fall: 1.12, t60: clamp(3 - (m - 45) * 0.035, 1, 3), damp: 0.4, sec: 2, course: 4, pick: 0.1, body: (f) => 0.6 + 0.8 * hill(f, 210, 0.4) + 0.5 * hill(f, 420, 0.4) }),
    harpsichord: (m) => pluck(hz(m), { at: 0.12, fall: 0.72, t60: clamp(3.2 - (m - 45) * 0.03, 1.2, 3.2), damp: 0.13, sec: 2.2, course: 2, octave: 0.35, pick: 0.13 }),
    pizz: (m) => pluck(hz(m), { at: 0.23, fall: 1.35, t60: clamp(0.95 - (m - 40) * 0.012, 0.3, 0.95), damp: 0.35, sec: 0.9, soft: 0.0015, pick: 0.06, body: wood }),
    celesta: (m) => shotOf(ring([[hz(m), 1, 2.2], [hz(m) * 2.002, 0.1, 1.3], [hz(m) * 4.02, 0.24, 0.7], [hz(m) * 9.1, 0.05, 0.16]], 2.2, 0.0015)),
    glock: (m) => shotOf(ring([[hz(m), 1, 2.4], [hz(m) * 2.76, 0.35, 1.1], [hz(m) * 5.4, 0.16, 0.45], [hz(m) * 8.9, 0.07, 0.15]], 2.4, 0.0008)),
    bell: (m) => { const f = hz(m); return shotOf(ring([[f * 0.5, 0.55, 7], [f, 0.9, 4.6], [f * 1.003, 0.4, 4.6], [f * 1.19, 0.55, 3.6], [f * 1.5, 0.3, 2.8], [f * 2, 0.8, 2.6], [f * 2.52, 0.3, 1.6], [f * 2.66, 0.26, 1.4], [f * 3.01, 0.24, 1.2], [f * 4.17, 0.2, 0.8], [f * 5.43, 0.12, 0.5], [f * 6.8, 0.08, 0.3]], 5.5, 0.0015)); },
    timpani: (m) => { const f = hz(m); return shotOf(mix(2.2, [ring([[f, 1, 1.9], [f * 1.504, 0.55, 1.4], [f * 1.98, 0.3, 1], [f * 2.44, 0.18, 0.7], [f * 2.9, 0.1, 0.5], [f * 0.85, 0.35, 0.3]], 2.2, 0.002), 1], [noise(0.09, 'low', 700, 180, 0.7, 0.001, 45), 0.9])); },
  };
  const kit: Record<string, () => Clip> = {
    taiko: () => shotOf(mix(1.6, [glide(1.5, 96, 58, { fall: 4.2, bend: 0.25, attack: 0.002 }), 1], [glide(0.7, 168, 118, { fall: 11, bend: 0.3 }), 0.35], [noise(0.1, 'low', 1500, 260, 0.8, 0.0008, 42), 0.9])),
    boom: () => shotOf(mix(2.6, [glide(2.5, 62, 36, { fall: 2.1, bend: 0.3, attack: 0.004 }), 1], [noise(0.5, 'low', 240, 60, 0.7, 0.002, 10), 1.6])),
    frame: () => shotOf(mix(0.8, [glide(0.7, 132, 96, { fall: 8.5, bend: 0.3, attack: 0.0015 }), 1], [noise(0.06, 'band', 900, 500, 0.8, 0.0008, 60), 0.7])),
    tap: () => shotOf(mix(0.3, [glide(0.2, 340, 270, { fall: 26, attack: 0.001 }), 0.7], [noise(0.05, 'band', 2100, 1300, 1, 0.0005, 80), 1])),
    snare: () => shotOf(mix(0.5, [ring([[186, 1, 0.16], [332, 0.6, 0.11]], 0.3), 0.6], [noise(0.42, 'high', 1300, 1700, 0.7, 0.0006, 15), 0.55], [noise(0.42, 'band', 3400, 3000, 0.7, 0.0006, 11), 0.35])),
    tamb: () => { const p: [number, number, number][] = []; for (let i = 0; i < 26; i++) p.push([4200 + rnd() * 7600, 0.4 + rnd() * 0.6, 0.1 + rnd() * 0.26]); return shotOf(mix(0.4, [ring(p, 0.35), 0.4], [ring(p.map(([f, g, t]) => [f * 1.02, g, t]), 0.3), 0.3, 0.021], [noise(0.12, 'high', 6200, 7000, 0.8, 0.001, 32), 0.7])); },
    shaker: () => shotOf(noise(0.12, 'band', 6500, 7200, 0.9, 0.028, 36)),
    block: () => shotOf(ring([[880, 1, 0.09], [2210, 0.45, 0.05], [3600, 0.2, 0.03]], 0.2)),
    // a crash is hundreds of clashing partials with a hiss that dies sooner than the body
    crash: () => { const p: [number, number, number][] = []; for (let i = 0; i < 210; i++) { const f = 260 * 42 ** rnd(); p.push([f, (0.5 + rnd()) * (f < 900 ? 0.5 : 1), clamp(3.6 - f / 4200, 0.7, 3.4) * (0.7 + rnd() * 0.6)]); } return shotOf(mix(3.6, [ring(p, 3.6, 0.004), 0.05], [noise(2.4, 'high', 4200, 3200, 0.7, 0.002, 2.6), 0.75])); },
    swell: () => { const p: [number, number, number][] = []; for (let i = 0; i < 110; i++) p.push([420 * 20 ** rnd(), 1, 6]); const x = ring(p, 2.4), n = noise(2.4, 'high', 3000, 5200, 0.7, 2.3, 60), N = x.length; for (let i = 0; i < N; i++) { const u = i / N; x[i] = (x[i] * 0.09 + bi() * 0 + n[i] * 0.9) * u * u * u * (i > N - 1500 ? (N - i) / 1500 : 1); } return shotOf(x); },
    gong: () => { const p: [number, number, number][] = [[62, 1, 7], [93, 0.7, 6], [131, 0.8, 6], [176, 0.6, 5]]; for (let i = 0; i < 90; i++) p.push([190 * 16 ** rnd(), 0.16 + rnd() * 0.22, 1.2 + rnd() * 3]); return shotOf(ring(p, 6, 0.03)); },
  };
  const KIT_NOTE = 60;
  function voice(name: string, note: number): Clip { reseed(name + note); const c = kit[name] ? kit[name]() : players[name](note); c.note = kit[name] ? KIT_NOTE : note; if (c.loop && c.ch.length === 1) { /* a solo player: true pitch was nudged to fit the loop */ const f = hz(note), g = Math.round(f * 2) / 2; c.note = note + 12 * Math.log2(g / f); } return c; }

  /** The sound of a large stone hall, for the echo unit. */
  function hall(sec: number, bright: number): Clip {
    reseed('hall'); const N = Math.ceil(sec * SR), ch = [0, 1].map(() => {
      const x = new Float32Array(N); let a = 0, b = 0; const pre = 0.018 * SR;
      for (let i = pre | 0; i < N; i++) { const t = (i - pre) / SR, u = t / sec, cut = bright * Math.exp(-t * 1.5) + 0.05, w = bi() * Math.exp(-6.2 * u) * Math.min(1, t * 22 + 0.25) * (1 - u); a += (w - a) * cut; b += (a - b) * Math.min(1, cut * 1.6); x[i] = b; }
      for (let k = 0; k < 9; k++) { const at = ((0.011 + 0.075 * rnd()) * SR) | 0, g = (0.5 - k * 0.04) * (rnd() < 0.5 ? -1 : 1) * 0.5; for (let j = 0; j < 24; j++) x[at + j] += g * Math.exp(-j / 6) * (1 - j / 24); }
      let m = 0; for (let i = 0; i < N; i++) { m += (x[i] - m) * 0.012; x[i] -= m; } // no rumble in the tail
      return x;
    });
    let e = 0; for (const x of ch) for (const v of x) e += v * v; const k = 1 / Math.sqrt(e / 2); for (const x of ch) for (let i = 0; i < N; i++) x[i] *= k; return { rate: SR, ch, loop: null, note: 0 };
  }

  // ---- things that happen ------------------------------------------------------------------------------
  const r = (a: number, b: number) => a + (b - a) * rnd();
  const thump = (f: number, sec: number, fall: number) => glide(sec, f * 1.7, f, { fall, bend: 0.22, attack: 0.0015 });
  /** Air parted by a weapon. It is loudest 70 ms in, so call it that long before the blow. */
  const whoosh = (sec: number, lo: number, hi: number, q = 1.1) => mix(sec, [noise(0.1, 'band', lo, hi, q, 0.07, 45), 1], [noise(sec - 0.07, 'band', hi, lo * 0.8, q, 0.012, 3.2 / (sec - 0.07)), 0.75, 0.065]);
  const clang = (f: number, sec: number, n = 9) => { const p: [number, number, number][] = []; for (let i = 0; i < n; i++) p.push([f * (1 + i * 0.83 + rnd() * 0.5), 1 / (1 + i * 0.35), sec * r(0.4, 1) / (1 + i * 0.16)]); return ring(p, sec); };
  const crackle = (sec: number, count: number, f0: number, f1: number, fall = 0) => { const out = new Float32Array(Math.ceil(sec * SR)); for (let i = 0; i < count; i++) { const at = fall ? sec * rnd() ** fall : sec * rnd(), n = noise(r(0.004, 0.018), 'band', r(f0, f1), r(f0, f1), 1.4, 0.0004, r(200, 500)), o = (at * SR) | 0, g = r(0.25, 1) ** 2; for (let j = 0; j < n.length && j + o < out.length; j++) out[j + o] += n[j] * g; } return out; };
  const tune = (notes: [m: number, at: number, t60: number, g?: number][], sec: number, over: [number, number, number][] = [[1, 1, 1], [2.002, 0.22, 0.6], [4.02, 0.2, 0.3]]) => { const parts: [Float32Array, number, number][] = notes.map(([m, at, t, g = 1]) => [ring(over.map(([k, a, d]) => [hz(m) * k, a, t * d]), Math.min(sec - at, t * 1.1), 0.0015), g, at]); return mix(sec, ...parts); };
  const vox = (sec: number, f0: number, f1: number, form: [number, number][], o: { rough?: number; vib?: number; vibRate?: number; air?: number; fall?: number; bend?: number; attack?: number } = {}) => { // a throat: a buzzing glide through a mouth
    const src = glide(sec, f0, f1, { edge: 0.98, rough: o.rough, vib: o.vib, vibRate: o.vibRate, fall: o.fall, bend: o.bend, attack: o.attack ?? 0.03 }); const out = new Float32Array(src.length);
    for (const [f, g] of form) { const y = noise(sec, 'band', f, f * r(0.86, 1), 5, 0.001, 0.0001, (i) => src[i] + bi() * (o.air ?? 0.1) * Math.abs(src[i])); for (let i = 0; i < out.length; i++) out[i] += y[i] * g; } return out;
  };
  // feet: a soft, low weight, then whatever the sole disturbs, then a lighter push from the toe. Nothing here starts with a click
  const sole = (f: number) => noise(0.15, 'low', f, f * 0.5, 0.7, 0.007, 30), puff = (sec: number, lo: number, hi: number, attack: number, fall: number) => noise(sec, 'band', lo, hi, 0.7, attack, fall);
  const grit = (sec: number, count: number, f0: number, f1: number) => { const out = new Float32Array(Math.ceil(sec * SR)); for (let i = 0; i < count; i++) { const f = r(f0, f1), n = noise(r(0.008, 0.022), 'band', f, f * 0.8, 1, 0.003, r(90, 220)), u = rnd() * rnd() * 0.9, o = (u * sec * SR) | 0, g = r(0.3, 1) ** 1.6; for (let j = 0; j < n.length && j + o < out.length; j++) out[j + o] += n[j] * g; } return out; };
  const dull = (x: Float32Array, f: number) => { const k = 1 - Math.exp((-TAU * f) / SR); let a = 0, b = 0; for (let i = 0; i < x.length; i++) { a += (x[i] - a) * k; b += (a - b) * k; x[i] = b; } return x; };
  const fx: Record<string, () => Float32Array> = {
    // the page itself
    tap: () => mix(0.07, [ring([[1150, 1, 0.05], [2400, 0.3, 0.03]], 0.07), 0.6], [noise(0.02, 'band', 2600, 1800, 1, 0.0005, 160), 0.5]),
    open: () => mix(0.22, [ring([[620, 1, 0.09], [1510, 0.3, 0.05]], 0.12), 0.7], [ring([[930, 1, 0.11], [2260, 0.3, 0.05]], 0.14), 0.7, 0.055], [noise(0.12, 'band', 1500, 3600, 1, 0.04, 26), 0.35]),
    close: () => mix(0.22, [ring([[930, 1, 0.09], [2260, 0.3, 0.05]], 0.12), 0.7], [ring([[620, 1, 0.11], [1510, 0.3, 0.05]], 0.14), 0.7, 0.055], [noise(0.12, 'band', 3000, 1300, 1, 0.02, 30), 0.35]),
    page: () => mix(0.32, [noise(0.3, 'band', 1800, 5200, 0.8, 0.1, 13), 1], [crackle(0.24, 14, 2500, 6500), 0.4]),
    coin: () => mix(0.55, [clang(r(3300, 3700), 0.4, 5), 0.8], [clang(r(4100, 4600), 0.45, 5), 0.7, 0.055], [clang(r(3700, 4100), 0.35, 4), 0.4, 0.13]),
    coins: () => mix(1, ...Array.from({ length: 11 }, (_, i): [Float32Array, number, number] => [clang(r(2900, 4900), 0.32, 4), r(0.35, 0.9), i * 0.05 + r(0, 0.05)])),
    deny: () => mix(0.3, [glide(0.12, 175, 165, { edge: 0.4, fall: 14 }), 1], [glide(0.17, 139, 128, { edge: 0.4, fall: 13 }), 1, 0.11]),
    equip: () => mix(0.45, [clang(r(1500, 1800), 0.3, 6), 0.5, 0.05], [noise(0.12, 'band', 1400, 3000, 1, 0.05, 30), 0.6], [thump(120, 0.12, 36), 0.8, 0.06]),
    eat: () => mix(0.5, [crackle(0.09, 16, 900, 3200), 1], [crackle(0.09, 14, 800, 2700), 0.8, 0.17], [crackle(0.08, 11, 700, 2400), 0.6, 0.33]),
    card: () => mix(0.16, [noise(0.09, 'band', 2600, 5200, 1, 0.03, 45), 0.8], [noise(0.03, 'band', 1700, 1200, 1, 0.0005, 130), 0.9, 0.08]),
    'card.flip': () => mix(0.14, [noise(0.03, 'band', 2200, 3800, 1, 0.004, 90), 0.7], [noise(0.03, 'band', 1500, 1000, 1, 0.0005, 120), 1, 0.045]),
    'card.shuffle': () => mix(1.1, [crackle(0.95, 46, 1800, 5200), 1], [noise(0.12, 'band', 1600, 900, 1, 0.01, 40), 0.7, 0.96]),
    chip: () => mix(0.12, [clang(r(2400, 3000), 0.06, 4), 0.8], [noise(0.02, 'band', 3500, 2500, 1, 0.0005, 160), 0.6]),
    'chips.lost': () => mix(0.6, [noise(0.45, 'band', 900, 1500, 0.9, 0.12, 7), 0.8], ...Array.from({ length: 5 }, (_, i): [Float32Array, number, number] => [clang(r(2200, 3000), 0.05, 4), r(0.15, 0.35), 0.05 + i * 0.08])),
    payout: () => mix(0.6, ...Array.from({ length: 5 }, (_, i): [Float32Array, number, number] => [clang(r(3000, 4600), 0.25, 4), r(0.4, 0.9), i * 0.07])),
    'payout.big': () => mix(1.7, ...Array.from({ length: 24 }, (_, i): [Float32Array, number, number] => [clang(r(2800, 4900), 0.32, 4), r(0.35, 0.9), i * 0.055 + r(0, 0.04)])),
    ball: () => mix(0.09, [ring([[r(1000, 1300), 1, 0.035], [r(2400, 2900), 0.4, 0.02]], 0.08), 1], [noise(0.01, 'band', 3000, 2000, 1, 0.0005, 200), 0.4]),
    'ball.rest': () => mix(0.45, ...[0, 0.09, 0.155, 0.2].map((t, i): [Float32Array, number, number] => [ring([[1050 - i * 40, 1, 0.04], [2500, 0.35, 0.02]], 0.08), 0.8 * 0.6 ** i, t]), [thump(150, 0.12, 34), 0.7, 0.2]),
    roll: () => mix(1.5, ...Array.from({ length: 17 }, (_, i): [Float32Array, number, number] => [ring([[r(900, 1300), 1, 0.05], [r(2300, 2900), 0.5, 0.03]], 0.07), 1 - i * 0.045, 0.045 * i + 0.0019 * i * i])),
    drink: () => mix(0.6, ...[0, 0.16, 0.33].map((t): [Float32Array, number, number] => [glide(0.09, r(230, 280), r(400, 480), { attack: 0.02, fall: 9 }), 0.9, t])),
    // feet
    'step.grass': () => dull(mix(0.28, [sole(r(230, 280)), 0.9], [puff(0.2, 1000, r(2200, 2900), 0.045, 20), 0.42], [puff(0.16, 1400, 2800, 0.03, 26), 0.28, r(0.07, 0.1)], [grit(0.22, 9, 1600, 3800), 0.22]), 2300),
    'step.forest': () => dull(mix(0.32, [sole(r(220, 270)), 0.8], [puff(0.2, 900, 2300, 0.04, 20), 0.3], [grit(0.28, (r(18, 30)) | 0, 1300, 4400), 0.6], ...(rnd() < 0.3 ? [[ring([[r(900, 1200), 1, 0.022], [2150, 0.5, 0.012]], 0.04, 0.001), 0.22, r(0.03, 0.08)] as [Float32Array, number, number]] : [])), 3000),
    'step.sand': () => dull(mix(0.32, [sole(190), 0.45], [grit(0.28, 130, 800, 2900), 0.62], [puff(0.26, 800, 1600, 0.04, 15), 0.5]), 2100),
    'step.snow': () => dull(mix(0.34, [sole(210), 0.55], [grit(0.3, 150, 500, 1700), 0.6], [noise(0.2, 'band', 620, 900, 2, 0.05, 14), 0.5, 0.03]), 1700), // packs down under the boot
    'step.stone': () => mix(0.24, [noise(0.07, 'low', r(950, 1200), 380, 0.9, 0.0025, 58), 1], [ring([[r(190, 220), 1, 0.045], [r(395, 440), 0.5, 0.03], [880, 0.14, 0.018]], 0.08, 0.002), 0.42], [noise(0.08, 'band', 950, 600, 0.7, 0.009, 46), 0.42, r(0.075, 0.1)]),
    'step.wood': () => mix(0.3, [ring([[r(140, 158), 1, 0.11], [r(252, 276), 0.9, 0.08], [r(420, 460), 0.5, 0.05], [760, 0.2, 0.025]], 0.18, 0.003), 0.8], [noise(0.06, 'low', 700, 300, 0.8, 0.003, 55), 0.7], [ring([[r(138, 156), 1, 0.08], [262, 0.5, 0.06]], 0.12, 0.004), 0.3, r(0.08, 0.1)]),
    'step.mud': () => mix(0.32, [noise(0.2, 'band', 300, 640, 1.2, 0.045, 18), 1], [sole(180), 0.6], [noise(0.1, 'band', 700, 380, 1.5, 0.02, 30), 0.35, 0.11]),
    'step.rock': () => dull(mix(0.28, [sole(r(240, 290)), 0.8], [grit(0.2, 32, 500, 1900), 0.8], [puff(0.14, 700, 1300, 0.02, 30), 0.25]), 2600), 'step.carpet': () => mix(0.2, [sole(190), 1], [puff(0.13, 520, 350, 0.02, 28), 0.3]),
    'step.water': () => mix(0.7, [noise(0.6, 'band', 520, 1500, 0.9, 0.16, 7), 0.9], [noise(0.3, 'high', 2600, 3600, 0.7, 0.07, 14), 0.24, 0.05], ...[0.1, 0.22, 0.34, 0.41].map((t): [Float32Array, number, number] => [glide(0.05, r(420, 800), r(900, 1500), { attack: 0.008, fall: 26 }), 0.2, t])),
    'step.hoof': () => mix(0.34, ...[0, r(0.1, 0.12)].map((t, i): [Float32Array, number, number] => [mix(0.16, [ring([[r(300, 350), 1, 0.04], [r(690, 780), 0.4, 0.022]], 0.08, 0.002), 0.5], [sole(r(280, 340)), 1.1]), i ? 0.7 : 1, t])),
    'step.wing': () => mix(0.6, [noise(0.42, 'band', 260, 620, 0.8, 0.13, 10), 1], [noise(0.3, 'band', 1300, 2400, 0.8, 0.1, 14), 0.22]),
    // doors and finds
    door: () => mix(1.3, [clang(1900, 0.12, 4), 0.35], [clang(1500, 0.14, 4), 0.35, 0.11], [vox(0.75, 88, 124, [[620, 1], [1240, 0.7], [2100, 0.35]], { rough: 0.05, air: 0.05 }), 0.34, 0.2], [thump(68, 0.4, 13), 1, 0.9], [noise(0.2, 'low', 700, 180, 0.7, 0.001, 22), 0.9, 0.9]),
    gate: () => mix(2, [noise(1.4, 'low', 240, 330, 1.6, 0.2, 0), 1.2], [crackle(1.4, 60, 300, 1500), 0.5], [thump(48, 0.8, 7), 1.5, 1.35], [noise(0.4, 'low', 500, 120, 0.7, 0.001, 12), 1.2, 1.35]),
    bump: () => mix(0.3, [sole(300), 1.1], [thump(92, 0.16, 26), 0.6], [puff(0.12, 700, 420, 0.004, 34), 0.3]), // a shoulder against a wall
    arrive: () => tune([[62, 0, 2.2], [69, 0.02, 1.6, 0.4], [74, 0.34, 2.2, 0.7]], 2.6, [[1, 1, 1], [2.4, 0.25, 0.5], [3.01, 0.12, 0.3]]), // a town's small bell
    slab: () => mix(1.5, [noise(1, 'low', 300, 420, 0.9, 0.25, 0), 0.9], [grit(1, 90, 250, 900), 0.6], [thump(52, 0.5, 9), 1.1, 0.95], [noise(0.3, 'low', 480, 140, 0.7, 0.003, 14), 0.9, 0.95]), // stone dragged over stone
    rumble: () => mix(2.4, [noise(2.3, 'low', 130, 70, 0.8, 0.35, 2), 1.4], [glide(2.2, 47, 34, { rough: 0.05, attack: 0.3 }), 0.8], [grit(2, 40, 200, 700), 0.25]), // the ground before something very large
    spark: () => { const n = noise(0.7, 'band', 2600, 1500, 0.8, 0.002, 6), b = glide(0.7, 118, 92, { edge: 0.9, rough: 0.3, attack: 0.002, fall: 5 }); let g = 1; for (let i = 0; i < n.length; i++) { if (i % 330 === 0) g = rnd() < 0.55 ? r(0.5, 1) : 0.1; n[i] = (n[i] * 0.9 + (b[i] ?? 0) * 0.5) * g; } return mix(0.8, [n, 1], [thump(84, 0.2, 18), 0.6]); }, // lightning, close by
    locked: () => mix(0.4, [clang(1300, 0.09, 4), 0.7], [clang(1200, 0.09, 4), 0.7, 0.1], [thump(120, 0.12, 34), 0.8, 0.1]),
    chest: () => mix(1.1, [clang(2300, 0.1, 4), 0.4], [vox(0.4, 150, 230, [[800, 1], [1700, 0.6]], { rough: 0.05 }), 0.22, 0.09], [thump(100, 0.2, 24), 0.8, 0.46], [tune([[79, 0, 0.9, 0.7], [83, 0.07, 0.9, 0.7], [86, 0.14, 1, 0.8]], 0.75), 0.34, 0.34]),
    trap: () => mix(0.8, [clang(2600, 0.3, 7), 0.8], [noise(0.2, 'band', 1200, 4200, 2, 0.08, 20), 0.6, 0.05], [thump(70, 0.3, 16), 1, 0.2]),
    stairs: () => mix(1.6, ...[0, 0.27, 0.54, 0.81, 1.08].map((t, i): [Float32Array, number, number] => [fx['step.stone'](), 1 - i * 0.17, t])),
    prize: () => tune([[74, 0, 1.2], [78, 0.09, 1.2], [81, 0.18, 1.2], [86, 0.27, 1.9, 1.2], [90, 0.36, 1.6, 0.5], [93, 0.41, 1.6, 0.4]], 2.1),
    heal: () => mix(1.7, [tune([[69, 0, 1], [73, 0.08, 1], [76, 0.16, 1], [81, 0.24, 1.3], [85, 0.32, 1.2, 0.6]], 1.7), 0.8], [noise(1.3, 'band', 2600, 6500, 1.6, 0.6, 5), 0.16]),
    // arms. `swing` is the air, the rest is what the air ends in
    swing: () => whoosh(r(0.22, 0.26), 420, r(1300, 1700)), 'swing.heavy': () => whoosh(0.34, 180, r(700, 850), 1), 'swing.thrust': () => whoosh(0.18, 800, r(2300, 2700), 1.3),
    bow: () => mix(0.4, [ring([[r(172, 190), 1, 0.16], [402, 0.5, 0.1], [655, 0.3, 0.06]], 0.25), 0.9], [noise(0.02, 'band', 2300, 1400, 1, 0.0004, 160), 0.7], [noise(0.22, 'band', 3400, 1500, 1.4, 0.01, 14), 0.35, 0.015]),
    'hit.blade': () => mix(0.45, [noise(0.09, 'band', 5200, 1500, 0.9, 0.0008, 32), 0.8], [noise(0.13, 'low', 1300, 260, 0.8, 0.002, 26), 1.1], [thump(92, 0.2, 21), 1], [clang(r(2500, 2900), 0.36, 6), 0.13]),
    'hit.blunt': () => mix(0.5, [thump(66, 0.34, 13), 1.3], [noise(0.12, 'low', 900, 170, 0.8, 0.001, 28), 1.4], [crackle(0.08, 9, 500, 1700), 0.6, 0.006]),
    'hit.arrow': () => mix(0.35, [noise(0.05, 'band', 1500, 600, 1, 0.0005, 70), 1], [thump(112, 0.13, 32), 1], [glide(0.24, 74, 70, { edge: 0.5, vib: 0.05, vibRate: 34, fall: 13 }), 0.35]),
    'hit.armor': () => mix(0.8, [clang(r(900, 1100), 0.7, 11), 0.55], [noise(0.05, 'high', 2600, 2600, 0.8, 0.0004, 70), 0.6], [thump(105, 0.16, 28), 0.8]),
    crit: () => mix(1, [thump(50, 0.7, 7), 1.6], [noise(0.3, 'low', 2400, 200, 0.7, 0.0008, 14), 1.4], [clang(1700, 0.8, 10), 0.3], [crackle(0.2, 18, 700, 3000, 1.6), 0.7]),
    miss: () => noise(0.26, 'band', 1300, 480, 0.9, 0.03, 15), // the end of the swing, going past
    block: () => mix(0.8, [clang(r(1250, 1500), 0.75, 10), 0.7], [noise(0.03, 'high', 3000, 3000, 0.8, 0.0004, 110), 0.7]),
    hurt: () => mix(0.5, [thump(76, 0.26, 17), 1.2], [noise(0.12, 'low', 1500, 240, 0.8, 0.001, 24), 1], [vox(0.26, 178, 116, [[640, 1], [1150, 0.6], [2500, 0.2]], { rough: 0.02, air: 0.5, fall: 10 }), 0.2, 0.02]),
    fall: () => mix(1, [thump(58, 0.5, 10), 1.2], [noise(0.25, 'low', 700, 150, 0.7, 0.002, 15), 1], [thump(70, 0.2, 18), 0.6, 0.19], [crackle(0.5, 26, 900, 3800, 1.7), 0.35, 0.05]),
    dust: () => mix(1.2, [crackle(1.1, 90, 1600, 6500, 1.8), 0.6], [noise(1.1, 'band', 3400, 1300, 0.8, 0.04, 4), 0.7]), // a foe crumbles away
    meet: () => mix(1.8, [thump(54, 1.1, 5), 1.5], [noise(0.3, 'low', 900, 120, 0.7, 0.001, 13), 1], [clang(410, 1.4, 14), 0.2], [thump(54, 0.8, 6), 1, 0.2]),
    alarm: () => mix(2.4, ...[0, 0.42, 0.84, 1.26].map((t): [Float32Array, number, number] => [ring([[660, 0.7, 1.1], [1320, 1, 0.9], [1577, 0.5, 0.7], [1985, 0.4, 0.5], [2690, 0.4, 0.4], [3550, 0.25, 0.25]], 1.1), 0.8, t])),
    // voices of the wild, chosen by what the creature is (see CRIES in sound.ts)
    'cry.growl': () => mix(0.95, [vox(0.9, r(84, 98), 62, [[380, 1], [900, 0.6], [2100, 0.2]], { rough: 0.16, vib: 0.1, vibRate: 27, air: 0.5 }), 1]),
    'cry.roar': () => mix(1.4, [vox(1.3, 128, 66, [[520, 1], [1080, 0.8], [2600, 0.3]], { rough: 0.2, vib: 0.12, vibRate: 31, air: 0.8, bend: 1.6 }), 1], [noise(1.2, 'low', 500, 160, 0.8, 0.12, 2.4), 0.5]),
    'cry.hiss': () => mix(1, [noise(0.95, 'band', 4700, 6600, 1.3, 0.16, 2.6), 1], [noise(0.8, 'band', 2700, 3300, 3, 0.1, 4), 0.4]),
    'cry.buzz': () => mix(1.1, [glide(1.05, 172, 196, { edge: 0.95, vib: 0.06, vibRate: 9, rough: 0.05 }), 0.7], [glide(1.05, 231, 214, { edge: 0.9, vib: 0.07, vibRate: 7, rough: 0.05 }), 0.5]),
    'cry.shriek': () => mix(0.8, [vox(0.75, 760, 480, [[1500, 1], [2900, 0.9], [4200, 0.4]], { rough: 0.09, vib: 0.05, vibRate: 21, air: 0.4, bend: 1.5 }), 1]),
    'cry.moan': () => mix(1.6, [vox(1.5, 118, 84, [[420, 1], [820, 0.5], [2450, 0.12]], { rough: 0.03, vib: 0.03, vibRate: 4.6, air: 0.3, attack: 0.3 }), 1]),
    'cry.squelch': () => mix(0.8, [noise(0.4, 'band', 260, 900, 3, 0.1, 6), 1], [noise(0.35, 'band', 800, 240, 3, 0.05, 8), 1, 0.26], ...[0.08, 0.2, 0.31, 0.47, 0.55].map((t): [Float32Array, number, number] => [glide(0.07, r(150, 260), r(380, 620), { attack: 0.012, fall: 18 }), 0.5, t])),
    'cry.click': () => mix(0.8, ...Array.from({ length: 13 }, (_, i): [Float32Array, number, number] => [ring([[r(1700, 2300), 1, 0.03], [r(3400, 4200), 0.7, 0.02]], 0.04), r(0.5, 1), i * 0.045 + r(0, 0.02)]), [noise(0.6, 'band', 3100, 4200, 2, 0.1, 5), 0.3]),
    'cry.shout': () => mix(0.6, [vox(0.45, 172, 124, [[690, 1], [1180, 0.8], [2600, 0.3]], { rough: 0.05, air: 0.2, bend: 2 }), 1]),
    'cry.splash': () => mix(1.1, [noise(0.9, 'band', 700, 2400, 0.8, 0.05, 5), 1], [noise(0.6, 'high', 3000, 4200, 0.7, 0.09, 7), 0.4], [thump(80, 0.3, 14), 0.7]),
    // magic. The .cast sounds rise for about 0.3 s, so that the blow can land where they end
    'missile.cast': () => mix(0.9, [glide(0.5, 520, 2100, { edge: 0.12, vib: 0.03, vibRate: 28, attack: 0.1, fall: 3 }), 0.55], [glide(0.5, 783, 3140, { vib: 0.03, vibRate: 23, attack: 0.12, fall: 4 }), 0.35], [noise(0.5, 'band', 2400, 8000, 2, 0.25, 8), 0.4]),
    'missile.hit': () => mix(1, [noise(0.3, 'high', 3000, 1600, 0.7, 0.0006, 16), 0.6], [tune([[93, 0, 0.5], [98, 0.02, 0.5], [101, 0.05, 0.5], [105, 0.09, 0.4]], 0.9), 0.6], [thump(120, 0.3, 14), 0.8]),
    'fire.cast': () => mix(1, [noise(0.75, 'low', 280, 2400, 1.1, 0.3, 5), 1.1], [crackle(0.7, 34, 900, 4200), 0.35], [thump(74, 0.4, 9), 0.6]),
    'fire.hit': () => mix(2.2, [noise(1.9, 'low', 2600, 130, 0.7, 0.004, 2.9), 1.5], [thump(42, 1.2, 4.5), 1.6], [noise(0.3, 'band', 2200, 700, 0.7, 0.001, 12), 0.8], [crackle(1.7, 90, 700, 4200, 1.9), 0.55]),
    sonic: () => mix(2.3, [glide(1.9, 2900, 640, { edge: 0.25, vib: 0.05, vibRate: 13, attack: 0.05, bend: 0.7 }), 0.5], [glide(1.9, 3080, 655, { edge: 0.25, vib: 0.05, vibRate: 11, attack: 0.05, bend: 0.7 }), 0.45], [glide(1.9, 96, 41, { edge: 0.3, attack: 0.2 }), 0.9], [noise(1.2, 'low', 1700, 120, 0.8, 0.004, 4), 0.8, 0.85]),
    'time.stop': () => mix(2.6, ...Array.from({ length: 11 }, (_, i): [Float32Array, number, number] => [ring([[1760 - i * 74, 1, 0.12], [3900 - i * 160, 0.4, 0.06]], 0.14), 0.8 - i * 0.045, 0.06 * i + 0.0105 * i * i]), [glide(2.2, 392, 97, { edge: 0.2, attack: 0.5, bend: 1.8 }), 0.4], [tune([[84, 0, 2], [88, 0.02, 2], [91, 0.04, 2]], 2), 0.18, 0.2]),
    'time.go': () => mix(0.9, [glide(0.6, 98, 392, { edge: 0.2, attack: 0.3 }), 0.5], ...Array.from({ length: 6 }, (_, i): [Float32Array, number, number] => [ring([[1100 + i * 110, 1, 0.1]], 0.12), 0.7, 0.42 * (1 - (1 - i / 6) ** 2)])),
    fizzle: () => mix(0.8, [noise(0.6, 'band', 4200, 700, 1.4, 0.02, 7), 0.8], [glide(0.6, 900, 160, { vib: 0.09, vibRate: 17, fall: 5 }), 0.4], [crackle(0.6, 18, 1500, 5000, 1.5), 0.4]),
    ward: () => mix(1.6, [tune([[62, 0, 1.4], [69, 0, 1.4], [74, 0.03, 1.4], [81, 0.05, 1.2, 0.6]], 1.6), 0.7], [noise(1, 'band', 1200, 4200, 2, 0.4, 6), 0.3]),
    curse: () => mix(1.9, [vox(1.7, 74, 55, [[420, 1], [700, 0.8], [1900, 0.3]], { rough: 0.12, vib: 0.05, vibRate: 7, attack: 0.2 }), 1], [glide(1.7, 311, 220, { edge: 0.3, vib: 0.02, attack: 0.5 }), 0.3], [glide(1.7, 330, 208, { edge: 0.3, vib: 0.02, attack: 0.5 }), 0.3]),
    vanish: () => mix(1.6, [noise(1.3, 'band', 900, 7200, 2, 0.7, 6), 0.6], [tune([[96, 0, 0.7], [93, 0.09, 0.7], [89, 0.18, 0.7], [86, 0.27, 0.8], [81, 0.36, 1]], 1.6), 0.5]),
    // the world, now and then
    thunder: () => { const p: [Float32Array, number, number][] = [[noise(0.25, 'low', 2600, 500, 0.7, 0.002, 12), 0.9, 0]]; for (let i = 0; i < 9; i++) p.push([noise(r(0.8, 1.7), 'low', r(170, 420), 60, 0.8, r(0.05, 0.25), r(1.8, 3)), r(0.5, 1.3), i * r(0.22, 0.42)]); return mix(5.5, ...p); },
    'thunder.far': () => { const p: [Float32Array, number, number][] = []; for (let i = 0; i < 8; i++) p.push([noise(r(1, 1.9), 'low', r(90, 170), 50, 0.8, r(0.25, 0.5), r(1.6, 2.6)), r(0.5, 1.1), i * r(0.25, 0.45)]); return mix(5.5, ...p); },
    'bird.a': () => { const f = r(3200, 4200), p: [Float32Array, number, number][] = []; for (let i = 0, t = 0; i < 3 + ((rnd() * 4) | 0); i++) { p.push([glide(0.075, f * r(0.92, 1.05), f * r(1.12, 1.32), { attack: 0.012, fall: 14 }), r(0.6, 1), t]); t += r(0.1, 0.15); } return mix(1.1, ...p); },
    'bird.b': () => { const f = r(2300, 2900); return mix(1, [glide(0.28, f * 1.22, f * 1.2, { attack: 0.03, vib: 0.012, vibRate: 30 }), 0.8], [glide(0.36, f, f * 0.98, { attack: 0.03 }), 0.9, 0.34]); },
    'bird.c': () => { const f = r(4300, 5200), p: [Float32Array, number, number][] = []; for (let i = 0; i < 12; i++) p.push([glide(0.035, f * 1.12, f * 0.88, { attack: 0.006, fall: 20 }), 0.4 + 0.6 * Math.sin((i / 11) * Math.PI), i * 0.052]); return mix(0.75, ...p); },
    'bird.d': () => { const f = r(1900, 2300); return mix(1.5, ...[[1, 0], [1.26, 0.2], [1.5, 0.38], [1.26, 0.55], [1.68, 0.74]].map(([k, t]): [Float32Array, number, number] => [glide(0.17, f * k * 0.97, f * k * 1.02, { attack: 0.02, vib: 0.01, vibRate: 24 }), r(0.6, 1), t])); },
    gull: () => mix(1.5, ...[0, 0.36, 0.68].map((t, i): [Float32Array, number, number] => [vox(0.34, 1050 - i * 60, 760, [[1900, 1], [3200, 0.7]], { rough: 0.03, attack: 0.05, bend: 1.6 }), 1 - i * 0.2, t])),
    crow: () => mix(1.2, ...[0, 0.42].map((t): [Float32Array, number, number] => [vox(0.3, 470, 380, [[1250, 1], [2100, 0.7]], { rough: 0.14, vib: 0.1, vibRate: 48, air: 0.5 }), 1, t])),
    owl: () => mix(2.1, ...[[0, 0.16], [0.36, 0.13], [0.55, 0.13], [0.86, 0.42]].map(([t, d]): [Float32Array, number, number] => [glide(d + 0.12, 368, 338, { edge: 0.08, attack: 0.05, vib: 0.01, vibRate: 7 }), 1, t])),
    wolf: () => mix(3.2, [vox(3, 330, 372, [[620, 1], [1050, 0.35]], { vib: 0.012, vibRate: 5, attack: 0.5, bend: 0.35 }), 1]),
    frog: () => mix(0.7, ...[0, 0.24].map((t): [Float32Array, number, number] => [vox(0.17, 145, 168, [[520, 1], [1250, 0.7]], { vib: 0.35, vibRate: 42, attack: 0.02 }), 1, t])),
    drip: () => { const f = r(900, 1700); return mix(0.5, [glide(0.09, f, f * 1.7, { attack: 0.002, fall: 32 }), 1], [glide(0.07, f * 1.35, f * 2.1, { attack: 0.002, fall: 40 }), 0.35, r(0.12, 0.2)]); },
    toll: () => { const f = 146.8; return ring([[f * 0.5, 0.6, 6], [f, 1, 5], [f * 1.19, 0.5, 4], [f * 1.5, 0.3, 3], [f * 2, 0.8, 2.6], [f * 2.66, 0.25, 1.5], [f * 3.01, 0.22, 1.2]], 5.5, 0.004); },
    anvil: () => mix(0.9, [clang(1980, 0.85, 8), 0.8], [noise(0.02, 'high', 3000, 3000, 1, 0.0004, 160), 0.5]),
    chatter: () => { const p: [Float32Array, number, number][] = []; let t = 0; const f = r(105, 215); for (let i = 0; i < 4 + rnd() * 5; i++) { const d = r(0.09, 0.2); p.push([vox(d + 0.04, f * r(0.9, 1.25), f * r(0.85, 1.1), [[r(320, 780), 1], [r(900, 2100), 0.6], [2700, 0.2]], { rough: 0.02, attack: 0.02, air: 0.15 }), r(0.5, 1), t]); t += d + (rnd() < 0.2 ? 0.14 : 0); } return mix(1.9, ...p); },
    creak: () => mix(1, [vox(0.9, 96, 142, [[560, 1], [1300, 0.6], [2300, 0.3]], { rough: 0.12, attack: 0.1, air: 0.05 }), 1]),
  };
  const CHOICE = /^(step|hit|swing|bird|cry|miss|hurt|coin|drip|crow|gull|chatter|block|thunder|creak|card|chip|ball|tap)/;
  /** How many versions there are of a sound that is heard again and again. */
  const versions = (name: string) => (CHOICE.test(name) ? (name.startsWith('step') ? 8 : 3) : 1);
  const peak1 = (x: Float32Array) => { let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); return m > 0.95 ? peak(x, 0.95) : x; };
  function effect(name: string, version: number): Clip { reseed(name + '#' + version); const x = fx[name] ? fx[name]() : new Float32Array(64); if (!name.startsWith('step')) return shotOf(x, 0.8);
    let m = 0, e = 0; const w = 2646; for (let i = 0; i < x.length; i++) { e += x[i] * x[i] - (i >= w ? x[i - w] * x[i - w] : 0); m = Math.max(m, e); } const k = 0.16 / Math.sqrt(m / w || 1); for (let i = 0; i < x.length; i++) x[i] *= k; return { rate: SR, ch: [peak1(x)], loop: null, note: 0 }; } // footfalls match in loudness, not in height

  // ---- weather and places: long beds of sound that join end to start ------------------------------------
  const BR = 22050, BN = 262144; // 11.9 seconds
  function bed(name: string): Clip {
    reseed('bed' + name); const st = BR / BN, hiss = (shape: (f: number) => number) => { const a = new Float64Array(BN / 2); for (let i = 1; i < BN / 2; i++) a[i] = shape(i * st) * (0.4 + rnd()); return level(bloom(a, BN), 0.2); };
    const wave = (n: number, p = 0) => (i: number) => 0.5 + 0.5 * Math.sin(TAU * ((n * i) / BN + p)); // comes round exactly
    const sow = (out: Float32Array, count: number, make: () => Float32Array, g: () => number) => { for (let c = 0; c < count; c++) { const x = make(), o = (rnd() * BN) | 0, k = g(); for (let i = 0; i < x.length; i += 2) out[(o + (i >> 1)) % BN] += x[i] * k; } }; // made at 44100, kept at half
    let out = new Float32Array(BN);
    if (name === 'sea') { const low = hiss((f) => hill(f, 160, 1.3)), mid = hiss((f) => hill(f, 700, 1)), top = hiss((f) => hill(f, 3600, 1.1)), a = wave(2), b = wave(3, 0.3), c = wave(1, 0.6); for (let i = 0; i < BN; i++) { const s = (a(i) * 0.6 + b(i) * 0.4) ** 2.2, late = (a((i + BN - 9000) % BN) * 0.6 + b((i + BN - 9000) % BN) * 0.4) ** 3.4; out[i] = low[i] * (0.35 + 0.8 * s) + mid[i] * (0.12 + 0.95 * s) + top[i] * (0.03 + 0.85 * late * (0.6 + 0.4 * c(i))); } }
    if (name === 'rain') { const a = hiss((f) => hill(f, 5200, 1.2) + 0.25 * hill(f, 1300, 1)), b = hiss((f) => hill(f, 420, 0.8)), w = wave(2), v = wave(5, 0.2); for (let i = 0; i < BN; i++) out[i] = a[i] * (0.62 + 0.15 * w(i) + 0.08 * v(i)) + b[i] * 0.2; sow(out, 420, () => glide(0.03, r(1500, 3800), r(1900, 4600), { attack: 0.001, fall: 110 }), () => r(0.02, 0.2)); }
    if (name === 'wind') { const a = hiss((f) => hill(f, 260, 0.9)), b = hiss((f) => hill(f, 620, 0.28)), c = hiss((f) => hill(f, 980, 0.2)), u = wave(1), v = wave(3, 0.4), w = wave(4, 0.7); for (let i = 0; i < BN; i++) out[i] = a[i] * (0.35 + 0.65 * u(i) * (0.6 + 0.4 * v(i))) + b[i] * 0.5 * v(i) ** 2 * u(i) + c[i] * 0.3 * w(i) ** 3; }
    if (name === 'leaves') { const a = hiss((f) => hill(f, 3400, 0.9)), u = wave(2, 0.1), v = wave(5, 0.5), w = wave(3); for (let i = 0; i < BN; i++) out[i] = a[i] * (0.12 + 0.9 * (u(i) * 0.5 + v(i) * 0.2 + w(i) * 0.3) ** 3); }
    if (name === 'night') { const air = hiss((f) => hill(f, 300, 1.2)); for (let i = 0; i < BN; i++) out[i] = air[i] * 0.1; for (const [f, pulses, per, g] of [[4300, 3, 14, 0.12], [4720, 4, 11, 0.08], [3890, 3, 17, 0.06], [5150, 2, 19, 0.035]]) { const off = rnd(); for (let c = 0; c < per; c++) for (let k = 0; k < pulses; k++) { const o = Math.round(((c + off) / per) * BN + k * 0.042 * BR), L = (0.027 * BR) | 0, ph = rnd() * 6; for (let i = 0; i < L; i++) out[(o + i) % BN] += g * Math.sin((Math.PI * i) / L) ** 1.5 * Math.sin((TAU * f * i) / BR + ph); } } }
    if (name === 'fire') { const a = hiss((f) => hill(f, 190, 1.1)), b = hiss((f) => hill(f, 1500, 1.2)), u = wave(7), v = wave(11, 0.3); for (let i = 0; i < BN; i++) out[i] = a[i] * (0.45 + 0.35 * u(i) * v(i)) + b[i] * 0.07; sow(out, 190, () => noise(r(0.004, 0.02), 'band', r(900, 4200), r(700, 3000), 1.4, 0.0004, r(150, 420)), () => r(0.1, 1) ** 2.4 * 2.2); }
    if (name === 'cave') { const a = hiss((f) => hill(f, 72, 0.7)), b = hiss((f) => hill(f, 230, 0.35)), c = hiss((f) => hill(f, 1700, 1.4)), u = wave(1), v = wave(2, 0.5); for (let i = 0; i < BN; i++) out[i] = a[i] * (0.6 + 0.4 * u(i)) + b[i] * 0.3 * v(i) ** 2 + c[i] * 0.05; }
    if (name === 'crowd') { const said = Array.from({ length: 11 }, () => fx.chatter()); sow(out, 46, () => said[(rnd() * 11) | 0], () => r(0.1, 0.5)); const a = hiss((f) => hill(f, 480, 0.8)); for (let i = 0; i < BN; i++) out[i] += a[i] * 0.12; }
    if (name === 'marsh') { const a = hiss((f) => hill(f, 240, 1)); for (let i = 0; i < BN; i++) out[i] = a[i] * 0.14; const croak = Array.from({ length: 6 }, () => fx.frog()); sow(out, 26, () => croak[(rnd() * 6) | 0], () => r(0.05, 0.4)); sow(out, 60, () => glide(0.07, r(170, 330), r(400, 700), { attack: 0.01, fall: 24 }), () => r(0.04, 0.22)); }
    if (name === 'magic') { const a = hiss((f) => [220, 330, 440, 554.4, 660, 880, 1108.7, 1318.5].reduce((s, g, i) => s + Math.exp(-(((f - g) / (g * 0.004)) ** 2)) / (1 + i * 0.35), 0)), u = wave(2), v = wave(5, 0.2); for (let i = 0; i < BN; i++) out[i] = a[i] * (0.5 + 0.3 * u(i) + 0.2 * v(i)); }
    level(out, 0.12); let m = 0; for (const v of out) m = Math.max(m, Math.abs(v)); if (m > 0.95) for (let i = 0; i < BN; i++) out[i] = Math.tanh(out[i] / 0.9) * 0.9;
    const far = new Float32Array(BN); far.set(out.subarray(BN / 2)); far.set(out.subarray(0, BN / 2), BN / 2); return { rate: BR, ch: [out, far], loop: [0, BN / BR], note: 0 };
  }
  return { voice, hall, effect, versions, bed, SR, effects: Object.keys(fx), voices: Object.keys(players), drums: Object.keys(kit) };
}
