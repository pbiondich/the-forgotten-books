// The original's own drawing code, run on the small processor of test/original/cpu.ts, and what its picture chip would have made of it.
// After tools/lib/darkroom.py.
import { file, Machine64 } from '../original/cpu.ts'; import { CLEAR, Screen, type Ground } from '../../page/screen.ts';
const load = (...ids: (string | [string, number])[]) => ids.map((i) => (typeof i === 'string' ? ([i, ADDRESS[i]] as [string, number]) : i));
const ADDRESS: Record<string, number> = { '108': 0x800, '109': 0x33c, '10C': 0x10d0, '10D': 0x2c00, '10F': 0x1700, '119': 0x6c80, '11A': 0x6000, '11F': 0xa00, '11C': 0x2200, '11D': 0x2200, '11E': 0x2200, '13B': 0x6000, '13C': 0xa00 };
export function dungeonMachine(id: number, deep: boolean) {
  const m = new Machine64(load('108', '109', '10C', '10D', '10F', '11A', '119', '11F', ['', '11C', '11D', '11E'][id], [deep ? '121' : '120', 0x74ee])); m.m.fill(255, 0x2200 + file('11C').length, 0x2a00);
  m.m.set([0, 11, id === 2 ? 9 : 6], 0xd021); m.m[0xd015] = m.m[0xd01c] = 255; m.sys(0x6c92); return m;
}
/** The museum prints its titles through the resident code: `print` gets what that would have printed, and where. */
export function museumMachine() {
  const m = new Machine64(load('108', '109', '10C', '10D', '10F', '13B', '13C')), b = m.m; b.set([0, 11, 8], 0xd021); b[0xd015] = b[0xd01c] = 255; b[0xd025] = 11; b[0xd026] = 7; for (const i of [0, 2, 4, 6]) { b[0xd027 + i] = 1; b[0xd028 + i] = 14; }
  for (let i = 0; i < 8; i++) b[0x7f8 + i] = 208 + i; b.set([1, 1, 3, 0, 2], 0x756c); b[0xdc04] = 1; /* the chip's clock, from which it takes its chances */ const COLOUR: Record<number, number> = { 5: 1, 28: 2, 30: 5, 31: 6, 144: 0, 156: 4, 158: 7, 159: 3 };
  const line = (c: { x: number }) => { let at = 0x7f59; for (let n = c.x; n; n--) at = b.indexOf(0, at) + 1; const [row, col, tint] = b.subarray(at, at + 3); for (let i = 0, k; (k = b[at + 3 + i]); i++) { b[0x400 + row * 40 + col + i] = k & 63; b[0xd800 + row * 40 + col + i] = COLOUR[tint]; } }; m.hooks.set(0x7f23, line); return m;
}
/** Making a machine is slow; one that has been used can be put back to how it was new. */
export const fresh = (m: Machine64) => { const kept = m.m.slice(); return () => { m.m.set(kept); return m; }; };
const VIEW = { col: 16, row: 1, w: 23, h: 17 };
export function develop(m: Machine64, sprites: 'multi' | 'none' = 'multi'): Screen {
  const s = new Screen(VIEW.w * 8, VIEW.h * 8), b = m.m, ground = [b[0xd021] & 15, b[0xd022] & 15, b[0xd023] & 15] as unknown as Ground, shapes = b.subarray(0x800, 0x1000);
  for (let r = 0; r < VIEW.h; r++) for (let c = 0; c < VIEW.w; c++) { const at = (r + VIEW.row) * 40 + c + VIEW.col; s.glyph(c * 8, r * 8, shapes, b[0x400 + at], b[0xd800 + at] & 15, ground); }
  if (sprites === 'none') return s;
  for (let n = 7; n >= 0; n--) {
    if (!((b[0xd015] >> n) & 1)) continue; const x = b[0xd000 + 2 * n] + ((b[0xd010] >> n) & 1) * 256, y = b[0xd001 + 2 * n]; if (!x) continue; const wide = 1 + ((b[0xd01d] >> n) & 1), tall = 1 + ((b[0xd017] >> n) & 1), at = b[0x7f8 + n] * 64, pick = [CLEAR, b[0xd025] & 15, b[0xd027 + n] & 15, b[0xd026] & 15];
    for (let j = 0; j < 21; j++) for (let i = 0; i < 24; i++) { const c = pick[(b[at + j * 3 + (i >> 3)] >> (6 - (i & 6))) & 3]; if (c === CLEAR) continue; for (let jj = 0; jj < tall; jj++) for (let ii = 0; ii < wide; ii++) { const px = x - 24 - VIEW.col * 8 + i * wide + ii, py = y - 50 - VIEW.row * 8 + j * tall + jj; if (px >= 0 && px < s.w && py >= 0 && py < s.h) s.dots[py * s.w + px] = c; } }
  }
  return s;
}
/** How many dots differ, and where the first one is. */
export function apart(a: Screen, b: Screen) { let n = 0, first = ''; a.dots.forEach((c, i) => { if (c !== b.dots[i]) { n++; first ||= `${i % a.w},${Math.floor(i / a.w)}: ${c} there, ${b.dots[i]} here`; } }); return n ? `${n} dots, first ${first}` : ''; }
