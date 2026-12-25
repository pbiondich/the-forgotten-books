// The things the story turns on: a small picture of each, and the moment you find one. The things are the original's, which
// knew them only by name; the pictures (32 by 32 dots, drawn by these lines) and the moment are invented.
import { Pic, STEEL, WOOD, GOLD, keep, ware, type P, type C } from './wares.ts';
import * as Q from './story.ts';
import type { Effects } from './fx3d.ts';

type Two = [C, C];
/** A key held slantwise, with a stone in its bow if it is named after one. */
function key(p: Pic, [lit, dark]: Two, stone?: [C, C, C]) {
  const [x, y] = p.at(4, 0); p.rod(8, 31, 1.7, [lit, dark]).slant([[22, 0], [25.5, 0], [25.5, 7], [22, 7]], dark).slant([[27.5, 0], [31, 0], [31, 5.5], [27.5, 5.5]], dark).rod(11, 13.5, 3, [lit, dark]);
  p.disc(x, y, 7, (i, j) => { const d = Math.hypot(i + 0.5 - x, j + 0.5 - y); return d < 3.6 ? (stone ? (d < 1.7 && i + j < x + y ? stone[0] : i + j < x + y + 1 ? stone[1] : stone[2]) : null) : i + j < x + y ? lit : dark; });
}
const glow = (p: Pic, x: number, y: number, r: number, c: C[]) => { c.forEach((k, i) => p.disc(x, y, r * (1 - i / c.length), k)); return p; };
const cup = (p: Pic, body: (x: number, y: number) => C, [lit, dark]: Two, rim: C) => p.poly([[7, 4], [25, 4], [24, 11], [20, 17], [12, 17], [8, 11]], body).box(7, 3, 18, 2, rim).box(15, 17, 2, 7, lit).box(17, 17, 1, 7, dark).box(13, 19, 6, 2, lit).poly([[9, 29], [12, 25], [20, 25], [23, 29]], (x) => (x < 17 ? lit : dark)).box(8, 28, 16, 2, dark);
const DRAW: Record<number, (p: Pic) => void> = {
  [Q.GOLD]: (p) => key(p, ['#ffe07a', '#c08a26']), [Q.IRON]: (p) => key(p, ['#8f9bb2', '#4f5a72']), [Q.BRASS]: (p) => key(p, ['#e8c869', '#8f7030']), [Q.COPPER]: (p) => key(p, ['#f0a070', '#a3552f']), [Q.SILVER]: (p) => key(p, ['#f6fbff', '#9fb0c8']),
  [Q.BLACK]: (p) => key(p, ['#6a5f86', '#2c2440'], ['#ff9a9a', '#e0283a', '#7c0e22']),
  [Q.OPAL]: (p) => key(p, ['#fff3d6', '#c9ab72'], ['#ffffff', '#bfe9ff', '#ffb8e6']), [Q.EMERALD]: (p) => key(p, ['#ffe07a', '#c08a26'], ['#d8ffe6', '#2fd06c', '#0d7a3c']), [Q.ONYX]: (p) => key(p, ['#d5dcea', '#8390a8'], ['#9aa0b8', '#23202f', '#0c0a14']),
  [Q.RUBY]: (p) => key(p, ['#ffe07a', '#c08a26'], ['#ffd2d2', '#f03348', '#8d1026']), [Q.AGATE]: (p) => key(p, ['#e8c869', '#8f7030'], ['#ffe9c9', '#d98242', '#7d3b1c']), [Q.SAPPHIRE]: (p) => key(p, ['#f6fbff', '#9fb0c8'], ['#dbe8ff', '#3468f0', '#132c92']),
  [Q.DIAMOND]: (p) => p.poly([[9, 6], [23, 6], [30, 13], [16, 29], [2, 13]], '#9fdcf5').poly([[9, 6], [23, 6], [20, 13], [12, 13]], '#f4fdff').poly([[2, 13], [12, 13], [16, 29]], '#d2f1fc').poly([[20, 13], [30, 13], [16, 29]], '#5eb2dc').poly([[12, 13], [20, 13], [16, 29]], '#aee4f8').dot(12, 9, '#ffffff').dot(13, 8, '#ffffff'),
  [Q.HORN]: (p) => { p.slant([[1, -4.5], [35, 0], [1, 0]], '#fff8e8').slant([[1, 0], [35, 0], [1, 4.5]], '#d9c3a0'); for (let u = 3; u < 32; u += 4.2) { const w = 4.4 * (1 - u / 36); p.line(p.at(u, -w), p.at(u + 2.6, w), '#b08d5a'); } p.rod(-1, 2, 5, GOLD); },
  [Q.WAND]: (p) => { p.rod(0, 25, 1.7, ['#f5ead6', '#a98f6c']).rod(0, 3, 2.4, GOLD).rod(20, 23, 2.6, GOLD); const [x, y] = p.at(28, 0); for (let a = 0; a < 8; a++) p.line([x, y], [x + Math.cos(a * 0.785) * (a % 2 ? 6 : 9), y + Math.sin(a * 0.785) * (a % 2 ? 6 : 9)], '#8fd0ff'); glow(p, x, y, 5, ['#4f8cff', '#9fd4ff', '#ffffff']); },
  [Q.FLAME]: (p) => { p.poly([[6, 23], [26, 23], [22, 29], [10, 29]], (x) => (x < 16 ? GOLD[0] : GOLD[1])).box(5, 21, 22, 3, GOLD[0]).box(12, 29, 8, 2, GOLD[1]); p.poly([[16, 0], [20, 7], [24, 6], [26, 14], [23, 21], [9, 21], [6, 14], [9, 8], [12, 10]], '#ff9a1e').poly([[16, 6], [19, 11], [22, 11], [22, 17], [19, 21], [12, 21], [9, 16], [12, 12], [14, 13]], '#ffd44a'); glow(p, 16, 17, 4.5, ['#fff2a8', '#ffffff']); },
  [Q.BOOK]: (p) => { p.poly([[5, 4], [24, 3], [27, 6], [27, 28], [8, 29], [5, 26]], '#efe3c4').poly([[5, 3], [23, 2], [23, 25], [5, 26]], (x, y) => (x < 8 ? '#4a1530' : (x + y) % 9 === 0 ? '#86294f' : '#6e2142')).box(8, 27, 18, 1, '#bfae86').box(24, 7, 2, 20, '#cdbd95'); for (const [x, y] of [[9, 5], [20, 4], [9, 21], [20, 21]]) p.box(x, y, 3, 3, GOLD[0]); glow(p, 15.5, 14, 5, ['#c08a26', '#ffe07a', '#7be0ff', '#ffffff']); },
  [Q.GOBLET]: (p) => { cup(p, (x, y) => (y > 8 && y < 11 ? '#eaffff' : x < 12 ? '#dff7ff' : x < 19 ? '#a9dcf2' : '#6fb0d6'), ['#e6faff', '#7fbcdc'], '#ffffff'); p.box(10, 6, 1, 7, '#ffffff'); },
  [Q.CHALICE]: (p) => { cup(p, (x, y) => (y < 6 ? '#7c1630' : x < 12 ? '#fff0b0' : x < 19 ? '#f2bd45' : '#b57a22'), GOLD, '#fff3c0'); for (const [x, c] of [[11, '#e0283a'], [16, '#2f7bf0'], [21, '#2fc06c']] as const) p.disc(x, 11, 1.6, c); },
  [Q.AMULET]: (p) => { for (let a = 0; a <= 1; a += 0.012) { const x = 4 + a * 24, y = 2 + Math.sin(a * Math.PI) * 13; if (Math.floor(a * 40) % 2) p.dot(x, y, GOLD[0]).dot(x, y + 1, GOLD[1]); else p.dot(x, y, GOLD[0]); } p.disc(16, 21, 8.5, (x, y) => (x + y < 37 ? GOLD[0] : GOLD[1])); glow(p, 16, 21, 6.5, ['#7fa6e8', '#b9d6ff', '#eef6ff']); p.disc(13.5, 18.5, 1.5, '#ffffff'); },
  [Q.ORB]: (p) => { p.poly([[8, 30], [11, 24], [21, 24], [24, 30]], (x) => (x < 16 ? GOLD[0] : GOLD[1])); p.disc(16, 14, 12, '#1c4f8e').disc(15, 13, 10.5, '#2f86c8').disc(14, 12, 8, '#5cc4e6'); for (let a = 0; a < 5; a += 0.04) p.dot(16 + Math.cos(a * 2) * (1.5 + a * 1.7), 14 + Math.sin(a * 2) * (1.2 + a * 1.5), '#d9fbff'); p.disc(11, 8, 2, '#ffffff'); },
  [Q.SCROLL]: (p) => { p.poly([[7, 6], [25, 6], [25, 26], [7, 26]], '#f1dfb4').box(4, 3, 24, 5, '#d8bd84').box(4, 3, 24, 2, '#fff0cc').box(4, 24, 24, 5, '#c7a86c').box(4, 24, 24, 2, '#ecd6a4').box(3, 4, 2, 3, WOOD[1]).box(27, 4, 2, 3, WOOD[1]).box(3, 25, 2, 3, WOOD[1]).box(27, 25, 2, 3, WOOD[1]); for (const [x, y, w, k] of [[10, 10, 5, 1], [10, 13, 1, 7], [15, 10, 1, 6], [15, 15, 6, 1], [21, 11, 1, 9], [12, 19, 9, 1]]) p.box(x, y, w, k, '#8a5a34'); p.box(18, 12, 2, 2, '#c22f2c'); },
  [Q.BREAD]: (p) => { p.poly([[3, 19], [6, 12], [12, 9], [20, 9], [26, 12], [29, 19], [27, 24], [5, 24]], (x, y) => (y < 13 ? '#ffd693' : y < 19 ? '#e3a154' : '#b1702f')); for (const x of [9, 15, 21]) p.line([x, 11], [x + 2, 17], '#fff1cc'); for (const [x, y] of [[16, 2], [6, 5], [26, 5]]) p.line([x - 2, y], [x + 2, y], '#ffe58a').line([x, y - 2], [x, y + 2], '#ffe58a').dot(x, y, '#ffffff'); },
};
/** The picture of a thing, as a fresh canvas to put on the page. */
export function relic(i: number) { const c = i === Q.ROPE ? ware('rope', 0) : keep('relic' + i, DRAW[i] ?? DRAW[Q.DIAMOND]); c.className = 'relic'; c.setAttribute('aria-hidden', 'true'); return c; }
/** The colour each one shines, for the light it throws. */
const SHINE: Record<number, [number, number, number]> = { [Q.EMERALD]: [0.25, 1, 0.5], [Q.RUBY]: [1, 0.3, 0.3], [Q.SAPPHIRE]: [0.35, 0.5, 1], [Q.SILVER]: [0.75, 0.85, 1], [Q.OPAL]: [0.85, 0.8, 1], [Q.ONYX]: [0.55, 0.5, 0.8], [Q.BLACK]: [0.9, 0.25, 0.4], [Q.WAND]: [0.45, 0.7, 1], [Q.ORB]: [0.35, 0.8, 1], [Q.AMULET]: [0.65, 0.8, 1], [Q.GOBLET]: [0.6, 0.9, 1], [Q.DIAMOND]: [0.8, 0.95, 1] };

let card: HTMLElement | null = null, timer = 0;
/** Hold it up for all to see: the thing itself, its name and what it is for. It never gets in the way of a key or a tap. */
export function behold(i: number, note: string, still: boolean, long = 4200) {
  if (!card) { card = document.createElement('div'); card.id = 'find'; card.setAttribute('aria-hidden', 'true'); document.getElementById('stage')!.append(card); }
  clearTimeout(timer); const [r, g, b] = SHINE[i] ?? [1, 0.8, 0.4], halo = document.createElement('i'), name = document.createElement('b'), said = document.createElement('small'); name.textContent = Q.ITEMS[i]?.name ?? 'Something'; said.textContent = note;
  card.style.setProperty('--shine', `${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)}`); card.replaceChildren(halo, relic(i), name, said); card.className = ''; void card.offsetWidth; card.style.setProperty('--long', long + 'ms'); card.className = still ? 'on still' : 'on'; timer = window.setTimeout(unhold, long);
}
export function unhold() { clearTimeout(timer); if (card) card.className = ''; }
/** The light it throws on whoever holds it, in the 3D world. */
export function acclaim(fx: Effects, y: number, x: number, z: number, i: number, calm: boolean) {
  const color = SHINE[i] ?? [1, 0.8, 0.4], [r, g, b] = color; fx.flare({ x, y: y + 1.6, z: z + 0.5, color, power: 5, reach: 7, life: 2600 }); fx.shape({ kind: 'circle', x, y: y + 0.03, z, size: 1.3, life: 2600, color: [r * 0.6, g * 0.6, b * 0.6], lie: 'ground' }); if (calm) return;
  fx.shape({ kind: 'column', x, y: y + 1.6, z: z - 0.3, size: 1.8, wide: 0.55, life: 1900, color: [r * 0.3, g * 0.3, b * 0.3], lie: 'stand' }); for (let k = 0; k < 2; k++) fx.shape({ kind: 'ring', x, y: y + 0.03, z, size: 2.2 + k * 1.4, life: 900 + k * 300, delay: k * 180, color, lie: 'ground' });
  fx.sparks(44, () => { const a = Math.random() * 6.28, d = 0.3 + Math.random() * 0.7; return { x: x + Math.cos(a) * d, y: y + Math.random() * 0.3, z: z + Math.sin(a) * d * 0.6, vx: -Math.sin(a) * 0.5, vy: 0.8 + Math.random() * 1.5, vz: Math.cos(a) * 0.3, drag: 0.5, life: 1.1 + Math.random() * 1.1, c0: [r * 1.3, g * 1.3, b * 1.3], c1: [1, 0.75, 0.35], s0: 0.075, s1: 0.015 }; });
}
