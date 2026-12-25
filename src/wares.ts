// Small pictures of what the shops sell, drawn by these few lines at 32 by 32 dots: all invented, as the original sold by name alone.
export type P = [number, number]; export type C = string;
const N = 32, EDGE = '#150d1c';
export class Pic {
  readonly c = document.createElement('canvas'); private g: CanvasRenderingContext2D;
  constructor() { this.c.width = this.c.height = N; this.g = this.c.getContext('2d', { willReadFrequently: true })!; }
  dot(x: number, y: number, c: C) { this.g.fillStyle = c; this.g.fillRect(Math.round(x), Math.round(y), 1, 1); return this; }
  box(x: number, y: number, w: number, h: number, c: C) { this.g.fillStyle = c; this.g.fillRect(x, y, w, h); return this; }
  /** A filled shape with hard edges. */
  poly(p: P[], c: C | ((x: number, y: number) => C | null)) {
    const ys = p.map((q) => q[1]); for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(N - 1, Math.ceil(Math.max(...ys))); y++) for (let x = 0; x < N; x++) { let inside = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [d, e] = p[j], X = x + 0.5, Y = y + 0.5; if (b > Y !== e > Y && X < ((d - a) * (Y - b)) / (e - b) + a) inside = !inside; } if (inside) { const k = typeof c === 'string' ? c : c(x, y); if (k) this.dot(x, y, k); } } return this;
  }
  disc(x: number, y: number, r: number, c: C | ((x: number, y: number) => C | null)) { for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) if (Math.hypot(i + 0.5 - x, j + 0.5 - y) <= r) { const k = typeof c === 'string' ? c : c(i, j); if (k) this.dot(i, j, k); } return this; }
  line(a: P, b: P, c: C) { const n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))) || 1; for (let i = 0; i <= n; i++) this.dot(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, c); return this; }
  /** A dark line round everything drawn, as the figures have. */
  done() { const d = this.g.getImageData(0, 0, N, N).data, on = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N && d[(y * N + x) * 4 + 3] > 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) this.dot(x, y, EDGE); return this.c; }
  // things held slantwise: u runs along the shaft from the bottom left, v across it
  at(u: number, v: number): P { return [5 + (u + v) * 0.7, 27 - (u - v) * 0.7]; }
  slant(p: P[], c: C) { return this.poly(p.map(([u, v]) => this.at(u, v)), c); }
  /** A bar with a lit upper side and a dark lower one; it comes to a point if `tip` is given. */
  rod(a: number, b: number, w: number, [lit, dark]: [C, C], tip = 0) { this.slant([[a, -w], [b, -w], [b + tip, 0], [a, 0]], lit); return this.slant([[a, 0], [b + tip, 0], [b, w], [a, w]], dark); }
}
export const STEEL: [C, C] = ['#e6eef6', '#8b9bb4'], WOOD: [C, C] = ['#a9713f', '#6d4022'], GOLD: [C, C] = ['#ffdc7a', '#b9822a'], GRIP: [C, C] = ['#8a3a34', '#561f24'], IRON: [C, C] = ['#7f8aa0', '#4b5468'];
const hilt = (p: Pic, w: number) => p.rod(2, 9, 1.5, GRIP).rod(0, 2.5, 2, GOLD).rod(8.500, 11, w, GOLD);
const ARM: ((p: Pic) => void)[] = [
  (p) => hilt(p, 5).rod(11, 21, 2.4, STEEL, 5),
  (p) => p.rod(1, 26, 1.4, WOOD).slant([[21, -7], [29, -7], [29, 0], [21, 0]], STEEL[0]).slant([[21, 0], [29, 0], [29, 7], [21, 7]], STEEL[1]),
  (p) => p.rod(1, 28, 1.4, WOOD).slant([[20, 1], [27, 1], [30, 9], [24, 10], [18, 8]], STEEL[1]).slant([[18, 8], [24, 10], [30, 9], [29, 7], [24, 8], [18.500, 6.500]], STEEL[0]),
  (p) => p.rod(0, 33, 1.5, WOOD).rod(0, 4, 2.2, GOLD).rod(29, 33, 2.2, GOLD),
  (p) => { p.slant([[1, -1.2], [26, -4], [30, -3], [31, 0], [1, 0]], '#b98250').slant([[1, 0], [31, 0], [30, 3], [26, 4], [1, 1.2]], '#6d4022'); for (const [u, v] of [[20, -2], [25, 1], [18, 1.500], [27, -2]]) p.dot(...p.at(u, v), '#ffe9b0'); },
  (p) => { const [x, y] = p.at(8, 0); p.rod(10, 31, 1, STEEL, 4).rod(1, 7, 1.4, GRIP).disc(x, y, 4, (i, j) => (i + j < x + y ? GOLD[0] : GOLD[1])); },
  (p) => p.rod(0, 31, 1.5, WOOD).slant([[19, 1], [28, 1], [31, 9], [25, 11], [17, 9]], STEEL[1]).slant([[19, -1], [28, -1], [31, -9], [25, -11], [17, -9]], STEEL[0]).rod(18, 30, 2.2, IRON),
  (p) => p.rod(-1, 21, 1.4, WOOD).rod(19, 22, 2.6, GOLD).slant([[22, -2], [30, -1], [36, 6], [27, 6], [22, 2]], STEEL[1]).slant([[27, 6], [36, 6], [34, 3.500], [27, 4]], STEEL[0]),
  (p) => { const up: P[] = [], low: P[] = [], mid: P[] = []; for (let i = 0; i <= 8; i++) { const u = 10 + i * 2.8, b = -Math.sin((i / 8) * 2.6) * 5; up.push([u, b - 2]); mid.push([u, b]); low.push([u, b + 2 * (1 - i / 8)]); } p.slant([...up, ...mid.reverse()], STEEL[0]); p.slant([...mid.reverse(), ...low.reverse()], STEEL[1]); p.rod(1, 9, 1.5, GRIP).rod(8.500, 11, 4.500, GOLD); },
  (p) => { const [x, y] = p.at(13, 0); p.rod(-1, 25, 1.3, WOOD).disc(x, y, 3.6, (i, j) => (i + j < x + y ? IRON[0] : IRON[1])).slant([[24, 0], [28, -4], [36, 0]], STEEL[0]).slant([[24, 0], [36, 0], [28, 4]], STEEL[1]); },
  (p) => p.rod(-2, 28, 1.2, WOOD).rod(25, 27, 5, IRON).rod(27, 32, 1.8, STEEL, 5),
  (p) => { let was: P | null = null; for (let i = 0; i <= 24; i++) { const a = i / 24, q = p.at(1 + a * 32, -Math.sin(a * Math.PI) * 9), r = p.at(1 + a * 32, -Math.sin(a * Math.PI) * 7.500); if (was) p.line(was, q, i > 9 && i < 15 ? GRIP[0] : WOOD[0]); p.dot(r[0], r[1], i > 9 && i < 15 ? GRIP[1] : WOOD[1]); p.dot(r[0] + 1, r[1], i > 9 && i < 15 ? GRIP[1] : WOOD[1]); was = q; } p.line(p.at(1, 0), p.at(33, 0), '#efe6cf'); },
  (p) => hilt(p, 7.500).rod(11, 28, 3.4, STEEL, 6).rod(11, 26, 0.8, ['#aebcd0', '#6f7f9a']),
  (p) => { p.rod(0, 28, 2, WOOD).slant([[0, 0], [8, 0], [6, 5], [0, 5]], WOOD[1]); for (const s of [-1, 1]) { p.slant([[25, 0], [28, 0], [22, s * 13], [19, s * 13]], s < 0 ? STEEL[0] : STEEL[1]); p.line(p.at(20, s * 12), p.at(13, 0), '#efe6cf'); } p.rod(13, 30, 0.7, ['#ffe9b0', '#c9a25a'], 3); },
];
const COAT: P[] = [[11, 4], [13, 7], [19, 7], [21, 4], [26, 6], [30, 14], [25, 17], [24, 14], [24, 28], [8, 28], [8, 14], [7, 17], [2, 14], [6, 6]];
const shade = (x: number, [a, b, c]: C[]) => (x < 12 ? a : x < 21 ? b : c);
const MAIL: ((x: number, y: number) => C)[] = [
  (x, y) => (y === 27 || (x === 16 && y % 3) ? '#e2bf8c' : shade(x + ((y * 7 + x * 3) % 5 === 0 ? 5 : 0), ['#b98553', '#9c6a3f', '#7b4f2e'])),
  (x, y) => (x % 4 === 0 && y % 4 === 1 ? '#ffdc7a' : shade(x, ['#7a4a35', '#623827', '#48281e'])),
  (x, y) => ((x + (y & 2)) % 4 < 2 && y % 2 === 0 ? '#d7dfea' : shade(x, ['#7c6650', '#665240', '#4d3d31'])),
  (x, y) => (y % 5 < 3 ? shade(x, y % 5 === 0 ? ['#f2f6fb', '#cfd8e4', '#a3b0c4'] : ['#c2ccda', '#98a5b9', '#6f7c93']) : '#5c4034'),
  (x, y) => ((x + y) & 1 ? shade(x, ['#c9d3e0', '#a5b1c4', '#7d8aa0']) : shade(x, ['#8592a8', '#69768c', '#4d586d'])),
  (x, y) => (y === 17 || y === 22 ? '#66748c' : x === 16 ? '#ffffff' : shade(x, ['#f4f8fc', '#c4d0df', '#8b9bb4'])),
  (x, y) => (y > 25 || y === 16 ? '#ffd257' : (x - 16) % 4 === 0 ? '#6d7b96' : shade(x, ['#ffffff', '#d6e0ee', '#9aaac4'])),
];
const glow = (p: Pic, x: number, y: number, r: number, c: C[]) => c.forEach((k, i) => p.disc(x, y, r * (1 - i / c.length), k));
const SPELL: ((p: Pic) => void)[] = [
  (p) => { p.poly([[2, 30], [16, 9], [23, 16]], '#2b5bd0').poly([[5, 27], [17, 11], [21, 15]], '#5e9bff'); glow(p, 21, 11, 8, ['#2b5bd0', '#5e9bff', '#a9d2ff', '#ffffff']); },
  (p) => { p.poly([[16, 1], [20, 8], [25, 6], [28, 18], [24, 28], [8, 28], [4, 18], [8, 9], [12, 11]], '#d63a17').poly([[16, 7], [20, 13], [24, 13], [25, 20], [21, 28], [11, 28], [7, 19], [11, 15], [13, 16]], '#ff8a1e'); glow(p, 16, 22, 6, ['#ffc23a', '#ffe98a', '#fffbe0']); },
  (p) => { for (const [r, c] of [[14, '#7a35c8'], [10, '#b06bff'], [6, '#e3c4ff']] as const) for (let a = -1; a <= 1; a += 0.03) { p.dot(6 + Math.cos(a) * r * 1.5, 16 + Math.sin(a) * r, c).dot(5 + Math.cos(a) * r * 1.5, 16 + Math.sin(a) * r, c); } p.poly([[2, 12], [6, 12], [10, 8], [10, 24], [6, 20], [2, 20]], (x) => (x < 6 ? '#ffdc7a' : '#b9822a')); },
  (p) => p.box(7, 2, 18, 3, GOLD[0]).box(7, 27, 18, 3, GOLD[1]).poly([[9, 5], [23, 5], [23, 9], [17, 16], [23, 23], [23, 27], [9, 27], [9, 23], [15, 16], [9, 9]], '#bfe6f2').poly([[11, 9], [21, 9], [16, 15]], '#ffc86a').poly([[10, 27], [22, 27], [16, 20]], '#ffc86a').box(16, 14, 1, 8, '#ffc86a').box(10, 6, 1, 3, '#ffffff'),
];
const ROPE = (p: Pic) => { for (const [r, y] of [[9, 19], [7, 18], [9, 23]]) for (let a = 0; a < 6.3; a += 0.05) { const x = 14 + Math.cos(a) * r, Y = y + Math.sin(a) * r * 0.55; p.dot(x, Y, Math.floor(a * 5) % 2 ? '#d9b478' : '#a87c45').dot(x, Y + 1, '#8a6133'); } p.line([22, 18], [24, 8], '#d9b478').rod(0, 0, 0, STEEL); p.box(23, 4, 2, 6, STEEL[0]); for (const s of [-1, 1]) p.line([24, 9], [24 + s * 5, 7], STEEL[1]).line([24 + s * 5, 7], [24 + s * 6, 3], STEEL[0]); };
const coin = (p: Pic, x: number, y: number) => p.poly([[x - 4, y], [x - 2, y - 2], [x + 3, y - 2], [x + 5, y], [x + 3, y + 2], [x - 2, y + 2]], '#ffdc7a').box(x - 3, y + 1, 7, 1, '#d79a2e').box(x - 3, y + 2, 7, 1, '#8f5c16');
const SCENE = {
  coin: (p: Pic) => { p.disc(16, 16, 13, '#b9822a').disc(16, 15.500, 12, '#ffcf55').disc(16, 16, 9, '#e0a638'); p.poly([[16, 8], [18, 14], [24, 14], [19, 18], [21, 24], [16, 20], [11, 24], [13, 18], [8, 14], [14, 14]], '#fff0b4'); },
  food: (p: Pic) => { p.poly([[2, 17], [6, 12], [20, 10], [27, 13], [28, 18], [25, 22], [6, 23], [2, 21]], (x, y) => (y < 14 ? '#f0b765' : y < 18 ? '#d68f42' : '#a8632b')); for (const x of [8, 14, 20]) p.line([x, 12], [x + 3, 16], '#ffe3a8'); p.disc(22, 24, 6, (x, y) => (x + y < 44 ? '#ff7a5a' : '#c22f2c')).line([22, 18], [24, 15], '#5a7d2c').dot(20, 21, '#ffd9c4'); },
  heal: (p: Pic) => p.box(13, 3, 6, 4, '#c89a62').box(12, 7, 8, 2, '#d7eef4').poly([[13, 9], [19, 9], [19, 13], [26, 20], [26, 26], [23, 29], [9, 29], [6, 26], [6, 20], [13, 13]], (x, y) => (y < 17 ? '#c5e6ee' : x < 11 ? '#ff8d86' : x < 20 ? '#e0383d' : '#a51d2c')).box(15, 19, 2, 8, '#fff').box(12, 22, 8, 2, '#fff'),
  inn: (p: Pic) => p.box(2, 8, 3, 21, WOOD[1]).box(27, 15, 3, 14, WOOD[1]).box(5, 19, 22, 7, '#8a2432').box(5, 17, 22, 3, '#c23b48').box(5, 14, 9, 4, '#fff6e2').box(5, 17, 9, 1, '#cfc3b4').box(14, 17, 13, 1, '#e8747a').box(2, 8, 1, 21, WOOD[0]),
  barber: (p: Pic) => { for (const s of [-1, 1]) { p.poly([[16 - s * 1, 18], [16 + s * 1.500, 18], [16 + s * 9, 2], [16 + s * 6, 3]], s < 0 ? STEEL[0] : STEEL[1]); for (let a = 0; a < 6.3; a += 0.1) p.dot(16 - s * 6 + Math.cos(a) * 4, 25 + Math.sin(a) * 4, '#ffcf55').dot(16 - s * 6 + Math.cos(a) * 3.2, 25 + Math.sin(a) * 3.2, '#b9822a'); } p.disc(16, 18, 1.500, '#ffcf55'); },
  mystic: (p: Pic) => { p.poly([[7, 30], [10, 25], [22, 25], [25, 30]], GOLD[1]).box(10, 24, 12, 2, GOLD[0]); p.disc(16, 14, 11, '#3c2a86').disc(15, 13, 9, '#6a4fc8').disc(18, 16, 5, '#a98bff').disc(19, 17, 2.500, '#e6dcff').disc(11, 9, 2, '#fff'); },
  tavern: (p: Pic) => { for (let a = -1.500; a < 1.6; a += 0.05) p.dot(22 + Math.cos(a) * 6, 18 + Math.sin(a) * 6, WOOD[0]).dot(22 + Math.cos(a) * 5, 18 + Math.sin(a) * 5, WOOD[1]); p.box(6, 9, 17, 20, WOOD[1]).box(7, 9, 5, 20, WOOD[0]).box(12, 9, 1, 20, '#523019').box(17, 9, 1, 20, '#523019').box(6, 13, 17, 2, IRON[0]).box(6, 24, 17, 2, IRON[0]); for (const [x, y, r] of [[8, 8, 3.500], [13, 6, 4], [19, 7, 3.500], [22, 9, 2.500], [7, 11, 2]]) p.disc(x, y, r, '#fff6e2'); },
};
export type Scene = keyof typeof SCENE;
export type Kind = 'spell' | 'weapon' | 'armor' | 'rope';
const made = new Map<string, HTMLCanvasElement>();
export function keep(key: string, draw: (p: Pic) => void) { let c = made.get(key); if (!c) { const p = new Pic(); draw(p); made.set(key, (c = p.done())); } const o = document.createElement('canvas'); o.width = o.height = N; o.getContext('2d')!.drawImage(c, 0, 0); return o; }
export const ware = (k: Kind, i: number) => keep(k + i, (p) => (k === 'spell' ? SPELL[i]?.(p) : k === 'weapon' ? ARM[i]?.(p) : k === 'armor' ? p.poly(COAT, MAIL[i] ?? MAIL[0]) : ROPE(p)));
export const scene = (k: Scene) => keep(k, SCENE[k]);
/** A heap of coins that grows with the sum. */
export function heap(sum: number) {
  const n = sum < 1 ? 0 : Math.min(26, 1 + Math.floor(Math.log2(sum) * 1.9));
  return keep('heap' + n, (p) => { const rows = [[4, 12, 20, 28], [8, 16, 24], [6, 14, 22], [10, 18], [12, 20], [16], [15]]; let left = n; const all: P[] = []; for (let r = 0; r < 14 && left > 0; r++) for (const x of rows[Math.min(6, Math.floor(r / 2))]) { if (left-- <= 0) break; all.push([Math.min(26, Math.max(5, x + (r % 2 ? 1 : -1))), 28 - r * 2]); } for (const q of all) coin(p, ...q); if (!n) p.box(5, 29, 22, 1, '#3a2f63'); });
}
