// The Commodore's sound chip, a MOS 6581, made of arithmetic: three voices, each a counter whose upper bits are a wave and an envelope that rises and falls, and one
// filter. Written for this book from what is generally known of the chip; no library is used. It is worked out four times for every sample that is heard, which
// is enough to keep the harsh waves from whistling. Not modelled: the small quirks of the envelope counter, the grit of the filter, and how two waves
// asked for at once pull each other down (they are simply combined bit by bit).
export const CLOCK = 1022727;
const FINE = 4;
/** Cycles for one step of the envelope, by the four bits that set it. A fall is slower the lower it gets. */
const RATE = [9, 32, 63, 95, 149, 220, 267, 313, 392, 977, 1954, 3126, 3907, 11720, 19532, 31251];
const slow = (level: number) => (level > 93 ? 1 : level > 54 ? 2 : level > 26 ? 4 : level > 14 ? 8 : level > 6 ? 16 : 30);
/** How high the filter lets through, in hertz, at some of its 2,048 settings; a 6581 has a kink in the middle. */
const CUT: [number, number][] = [[0, 220], [128, 230], [256, 250], [384, 300], [512, 420], [640, 780], [768, 1600], [832, 2300], [896, 3200], [960, 4300], [992, 5000], [1008, 5400], [1023, 6000], [1024, 4600], [1056, 5300], [1120, 6600], [1152, 7200], [1280, 9500], [1408, 12000], [1536, 14500], [1664, 16000], [1792, 17100], [2047, 18000]];
const cut = (n: number) => { let i = 1; while (CUT[i][0] < n) i++; const [a, x] = CUT[i - 1], [b, y] = CUT[i]; return x + ((y - x) * (n - a)) / (b - a); };
interface Voice { at: number; was: number; noise: number; level: number; phase: 0 | 1 | 2; tick: number; gate: boolean; turned: boolean }

export class Chip {
  readonly r = new Uint8Array(32); private v: Voice[] = [0, 1, 2].map(() => ({ at: 0, was: 0, noise: 0x7ffff8, level: 0, phase: 2, tick: 0, gate: false, turned: false })); private step: number; private low = 0; private band = 0; private f = 0; private q = 1; private smooth = 0; private dc = 0; private a: number; private b: number;
  constructor(rate: number) { this.step = CLOCK / rate / FINE; this.rate = rate; this.a = 1 - Math.exp((-2 * Math.PI * 15000) / rate); this.b = 1 - Math.exp((-2 * Math.PI * 12) / rate); this.tune(); }
  private rate: number;
  write(n: number, byte: number) {
    this.r[n] = byte; if (n > 20) { if (n < 24) this.tune(); return; } const i = Math.floor(n / 7); if (n % 7 !== 4) return; const v = this.v[i], on = !!(byte & 1); if (on && !v.gate) v.phase = 0; if (!on && v.gate) v.phase = 2; v.gate = on; if (byte & 8) { v.at = 0; v.noise = 0x7ffff8; }
  }
  /** What a program can read back: the third voice's wave and its envelope, which some use for chance. */
  read(n: number) { return n === 27 ? this.wave(2) >> 4 : n === 28 ? Math.floor(this.v[2].level) : 0; }
  private tune() { const n = (this.r[21] & 7) | (this.r[22] << 3); this.f = 2 * Math.sin((Math.PI * Math.min(cut(n), this.rate * FINE * 0.15)) / (this.rate * FINE)); this.q = 1 / (0.707 + (this.r[23] >> 4) / 15); }
  private wave(i: number) {
    const v = this.v[i], c = this.r[i * 7 + 4], kind = c >> 4; if (!kind) return 0x800; let w = 0xfff;
    if (kind & 1) { const ring = c & 4 ? this.v[(i + 2) % 3].at : 0, up = (v.at ^ ring) & 0x800000; w &= ((up ? ~v.at : v.at) >> 11) & 0xfff; } if (kind & 2) w &= v.at >> 12; if (kind & 4) w &= c & 8 || v.at >> 12 >= (this.r[i * 7 + 2] | ((this.r[i * 7 + 3] & 15) << 8)) ? 0xfff : 0;
    if (kind & 8) { const n = v.noise; w &= ((n >> 11) & 0x800) | ((n >> 10) & 0x400) | ((n >> 7) & 0x200) | ((n >> 5) & 0x100) | ((n >> 4) & 0x80) | ((n >> 1) & 0x40) | ((n << 1) & 0x20) | ((n << 2) & 0x10); } return w;
  }
  private envelope(i: number) {
    const v = this.v[i], ad = this.r[i * 7 + 5], sr = this.r[i * 7 + 6]; v.tick += this.step;
    for (;;) {
      const goal = (sr >> 4) * 17; if (v.phase === 1 && v.level <= goal) { v.tick = Math.min(v.tick, 1); return; } if (v.phase === 2 && !v.level) { v.tick = 0; return; }
      const need = v.phase === 0 ? RATE[ad >> 4] : RATE[v.phase === 1 ? ad & 15 : sr & 15] * slow(v.level); if (v.tick < need) return; v.tick -= need; if (v.phase === 0) { if (++v.level >= 255) { v.level = 255; v.phase = 1; } } else v.level--;
    }
  }
  /** One sample, about -1 to 1. */
  sample() {
    const r = this.r; let sum = 0;
    for (let k = 0; k < FINE; k++) {
      for (let i = 0; i < 3; i++) { const v = this.v[i], c = r[i * 7 + 4]; v.was = v.at; if (c & 8) { v.at = 0; v.turned = false; continue; } const by = (r[i * 7] | (r[i * 7 + 1] << 8)) * this.step, to = v.at + by; v.turned = !(v.was & 0x800000) && (to % 0x1000000 >= 0x800000 || to >= 0x1800000); if (c & 128) for (let n = Math.floor((to + 0x80000) / 0x100000) - Math.floor((v.at + 0x80000) / 0x100000); n > 0; n--) v.noise = ((v.noise << 1) | (((v.noise >> 22) ^ (v.noise >> 17)) & 1)) & 0x7fffff; v.at = Math.floor(to) % 0x1000000; }
      for (let i = 0; i < 3; i++) if (r[i * 7 + 4] & 2 && this.v[(i + 2) % 3].turned) this.v[i].at = 0;
      let dry = 0, wet = 0; for (let i = 0; i < 3; i++) { this.envelope(i); const o = ((this.wave(i) - 0x800) / 0x800) * (this.v[i].level / 255); if ((r[23] >> i) & 1) wet += o; else if (i < 2 || !(r[24] & 128)) dry += o; }
      const high = wet - this.low - this.q * this.band; this.band += this.f * high; this.low += this.f * this.band; const m = r[24]; if (m & 16) dry += this.low; if (m & 32) dry += this.band; if (m & 64) dry += high; sum += dry;
    }
    const out = ((sum / FINE) * (r[24] & 15)) / 15 / 3; this.smooth += this.a * (out - this.smooth); this.dc += this.b * (this.smooth - this.dc); return this.smooth - this.dc;
  }
  /** Nothing sounds any more, and nothing will by itself. */
  get still() { return this.v.every((v) => !v.level && !v.gate); }
}
