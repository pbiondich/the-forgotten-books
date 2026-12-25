// Playing cards, casino chips and the stone ball, drawn here in chunky pixels. All invented: the original's cards were plain.
// The court are people of the game: Simon the jester is the jack, King Kelfar the king, and the queen was painted for the cards, to match the king (tools/queen.py).
const RANK: Record<string, string> = {
  A: '01110 11011 11011 11111 11011 11011 11011', 2: '11110 00011 00011 01110 11000 11000 11111', 3: '11110 00011 00011 01110 00011 00011 11110', 4: '11011 11011 11011 11111 00011 00011 00011',
  5: '11111 11000 11110 00011 00011 11011 01110', 6: '01110 11000 11000 11110 11011 11011 01110', 7: '11111 00011 00011 00110 00110 01100 01100', 8: '01110 11011 11011 01110 11011 11011 01110',
  9: '01110 11011 11011 01111 00011 00011 01110', 10: '11001110 11011011 11011011 11011011 11011011 11011011 11001110', J: '00111 00011 00011 00011 00011 11011 01110', Q: '01110 11011 11011 11011 11011 11110 00111', K: '11011 11011 11110 11100 11110 11011 11011',
};
/** Diamonds, hearts, clubs, spades, as the original numbers them. */
const SUIT = [
  '000010000 000111000 001111100 011111110 111111111 011111110 001111100 000111000 000010000', '011000110 111101111 111111111 111111111 111111111 011111110 001111100 000111000 000010000',
  '000111000 001111100 001111100 011111110 111111111 111111111 011010110 000111000 001111100', '000010000 000111000 001111100 011111110 111111111 111111111 011010110 000111000 001111100',
];
const INK = [['#c8262b', '#f0685c'], ['#c8262b', '#f0685c'], ['#2b2150', '#5f4f9c'], ['#2b2150', '#5f4f9c']];
export const SUITS = ['diamonds', 'hearts', 'clubs', 'spades'], NAMES = ['ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'jack', 'queen', 'king'];
export const nameOf = (c: number) => `${NAMES[c % 13]} of ${SUITS[(c / 13) | 0]}`;
/** One drawn dot of a card is three of the picture's, so the court's finer portraits keep their detail. */
const U = 3, W = 48, H = 68;
const picture = (src: string) => { const i = new Image(); i.decoding = 'async'; i.src = src; return i; };
let court: HTMLImageElement[] | null = null;
const people = () => (court ??= [picture('art/cast/simon.webp'), picture('art/cast/queen.webp'), picture('art/cast/kelfar.webp')]);
/** Fetch the court's pictures before they are dealt. */
export const warm = () => void people();

function stamp(g: CanvasRenderingContext2D, bits: string, x: number, y: number, z: number, ink: string[], flip = false) {
  const rows = bits.split(' '); rows.forEach((r, j) => [...r].forEach((b, i) => { if (b === '1') { const jj = flip ? rows.length - 1 - j : j; g.fillStyle = ink[1] && j < 3 && i < r.length / 2 && rows[j - 1]?.[i] !== '1' ? ink[1] : ink[0]; g.fillRect(Math.round((x + i * z) * U), Math.round((y + jj * z) * U), Math.round(z * U), Math.round(z * U)); } }));
}
function blank(paper: string, edge: string) {
  const c = document.createElement('canvas'); c.width = W * U; c.height = H * U; const g = c.getContext('2d')!; const box = (x: number, y: number, w: number, h: number, f: string) => { g.fillStyle = f; g.fillRect(x * U, y * U, w * U, h * U); };
  box(2, 0, W - 4, H, edge); box(0, 2, W, H - 4, edge); box(1, 1, W - 2, H - 2, edge); box(2, 1, W - 4, H - 2, paper); box(1, 2, W - 2, H - 4, paper); return { c, g, box };
}
const PIPS: [number, number][][] = (() => { const L = 18, M = 27, R = 36, t = 5, b = 54, m = 29.5, u = 21, d = 38; return [[], [], [[M, t], [M, b]], [[M, t], [M, m], [M, b]], [[L, t], [R, t], [L, b], [R, b]], [[L, t], [R, t], [M, m], [L, b], [R, b]], [[L, t], [R, t], [L, m], [R, m], [L, b], [R, b]], [[L, t], [R, t], [M, 17], [L, m], [R, m], [L, b], [R, b]], [[L, t], [R, t], [M, 17], [L, m], [R, m], [M, 42], [L, b], [R, b]], [[L, t], [R, t], [L, u], [R, u], [M, m], [L, d], [R, d], [L, b], [R, b]], [[L, t], [R, t], [M, 13], [L, u], [R, u], [L, d], [R, d], [M, 46], [L, b], [R, b]]] as [number, number][][]; })();
export function cardFace(card: number): HTMLCanvasElement {
  const s = (card / 13) | 0, v = card % 13, { c, g, box } = blank('#fff6e0', '#3a2a1c'), ink = INK[s], mark = v === 0 ? 'A' : v < 10 ? String(v + 1) : 'JQK'[v - 10]; box(2, H - 3, W - 4, 1, '#e3cfa6'); box(W - 3, 2, 1, H - 4, '#e3cfa6');
  if (v > 9) {
    const i = people()[v - 10], ground = ['#4a3c86', '#7b2a4b', '#24506b'][v - 10], lit = ['#6a59b4', '#a5415f', '#36708c'][v - 10];
    const put = () => { box(15, 4, 30, 60, '#c99a35'); box(16, 5, 28, 58, ground); for (let y = 5; y < 63; y += 6) for (let x = 16 + ((y / 6) & 1) * 3; x < 44; x += 6) box(x, y, 1, 1, lit); box(16, 47, 28, 16, '#c99a35'); box(16, 48, 28, 15, '#fff6e0');
      g.save(); g.beginPath(); g.rect(16 * U, 5 * U, 28 * U, 42 * U); g.clip(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      if (i.complete && i.naturalWidth) { g.drawImage(i, v === 10 ? 20 : 10, 0, 490, 490, (v === 10 ? 7.5 : 9) * U, (v === 10 ? 5 : 6) * U, 42 * U, 42 * U); } g.restore(); stamp(g, SUIT[s], 26, 51, 1, ink); };
    put(); if (!i.complete) i.addEventListener('load', put, { once: true });
  } else if (v === 0) { for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, r = k & 1 ? 13 : 16; for (let q = 12; q < r + 3; q += 1.5) box(Math.round(30 + Math.cos(a) * q), Math.round(37 + Math.sin(a) * q), 1, 1, '#e0ac3a'); } stamp(g, SUIT[s], 21, 28, 2, ink); }
  else for (const [x, y] of PIPS[v + 1]) stamp(g, SUIT[s], x - 1, Math.floor(y), 1, ink, y > 34 && s !== 0);
  box(2, 2, v === 9 ? 15 : 12, 27, '#fff6e0'); stamp(g, RANK[mark], v === 9 ? 7 / 3 : 3, 4, v === 9 ? 5 / 3 : 2, [ink[0]]); stamp(g, SUIT[s], v === 9 ? 4 : 10 / 3, 20, 1, ink); return c;
}
export function cardBack(): HTMLCanvasElement {
  const { c, box } = blank('#fff6e0', '#3a2a1c'); box(4, 4, W - 8, H - 8, '#c99a35'); box(5, 5, W - 10, H - 10, '#2f2560');
  for (let y = 5; y < H - 5; y++) for (let x = 5; x < W - 5; x++) { const a = (x + y) % 8, b = (x - y + 80) % 8; if (a === 0 || b === 0) box(x, y, 1, 1, '#51458a'); else if ((a === 4 && b === 4)) box(x, y, 1, 1, '#c99a35'); }
  box(13, 23, 22, 22, '#c99a35'); box(14, 24, 20, 20, '#1b1638'); // the open book of the title painting, shining
  const book = '000000000000000000 000000010100000000 000001001001000000 000000101010000000 000010001000100000 000000000000000000 011111100011111100 122222210122222210 122222221222222210 121111221221111210 122222221222222210 121111221221111210 122222221222222210 111111121211111110 011111112111111100 000000001000000000';
  book.split(' ').forEach((r, j) => [...r].forEach((b, i) => { if (b !== '0') box(15 + i, 26 + j, 1, 1, j < 5 ? '#ffe08a' : b === '1' ? '#d3952c' : '#fff6dc'); })); return c;
}
export const CHIP: Record<number, [string, string, string]> = { 1: ['#e9dfc6', '#a89a78', '#2a1f12'], 5: ['#d4453f', '#8c1f22', '#fff6e0'], 25: ['#4f9a3c', '#2c6226', '#fff6e0'], 100: ['#3d5fb8', '#243a78', '#fff6e0'], 500: ['#7d58c4', '#49307f', '#fff6e0'], 1000: ['#f2c14e', '#a8701c', '#2a1503'] };
/** A chip seen from above, its worth written over it by the page. */
export function chipTop(n: number): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = 24; const g = c.getContext('2d')!, [a, b] = CHIP[n];
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) { const dx = x - 11.5, dy = y - 11.5, r = Math.hypot(dx, dy); if (r > 11.8) continue; const t = ((Math.atan2(dy, dx) / Math.PI) * 6 + 12.5) % 2; g.fillStyle = r > 10.8 ? '#160f22' : r > 7.6 ? (t < 0.85 ? '#fff6e0' : a) : r > 6.8 ? b : a; g.fillRect(x, y, 1, 1); if (r < 10.8 && r > 9.8 && dy < -5) { g.fillStyle = '#ffffff50'; g.fillRect(x, y, 1, 1); } }
  return c;
}
/** The stake as stacks of chips seen from the side. */
export function chipPile(bet: number): HTMLCanvasElement {
  const all: number[] = []; for (const n of [1000, 500, 100, 25, 5, 1]) while (bet >= n && all.length < 18) { all.push(n); bet -= n; } const c = document.createElement('canvas'); const stacks = Math.max(1, Math.ceil(all.length / 6)), left = 0; c.width = stacks * 16; c.height = 33; const g = c.getContext('2d')!;
  const dot = (x: number, y: number, w: number, h: number, f: string) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
  all.forEach((n, i) => { const x = left + ((i / 6) | 0) * 16, y = 27 - (i % 6) * 4, [a, b] = CHIP[n]; dot(x + 1, y + 1, 14, 5, '#160f22'); dot(x + 2, y + 2, 12, 3, b); dot(x + 3, y + 2, 2, 3, '#fff6e0'); dot(x + 7, y + 2, 2, 3, '#fff6e0'); dot(x + 11, y + 2, 2, 3, '#fff6e0'); dot(x + 2, y - 1, 12, 3, a); dot(x + 4, y - 2, 8, 1, a); dot(x + 5, y - 1, 6, 1, '#ffffff40'); });
  return c;
}
export function coin(): HTMLCanvasElement { const c = document.createElement('canvas'); c.width = c.height = 10; const g = c.getContext('2d')!; '0011111100 0122222210 1223333221 1233222321 1232212321 1232212321 1232222321 1223333221 0122222210 0011111100'.split(' ').forEach((r, y) => [...r].forEach((b, x) => { if (b !== '0') { g.fillStyle = ['', '#6b3f0c', '#f2c14e', '#ffe9a0'][+b]; g.fillRect(x, y, 1, 1); } })); return c; }
export function ball(): HTMLCanvasElement { const c = document.createElement('canvas'); c.width = c.height = 14; const g = c.getContext('2d')!; for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) { const r = Math.hypot(x - 6.5, y - 6.5), l = Math.hypot(x - 4.5, y - 4); if (r > 7) continue; g.fillStyle = r > 6 ? '#160f22' : l < 1.6 ? '#ffffff' : l < 4 ? '#e6f0ff' : l < 6.4 ? '#a5c8ff' : '#5f7fc0'; g.fillRect(x, y, 1, 1); } return c; }
