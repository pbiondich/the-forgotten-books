// Copied from Landor (books/landor/src/badges.ts); to move to shared/.
// The four pictures on the buttons that are always there: a folded map, a worn book, a leather satchel and a hanging board. Drawn by these
// lines at 24 by 24 dots, all invented. They are SVG, not canvas, so `patch` keeps the same picture on the same button.
const N = 24, EDGE = '#150d1c', NS = 'http://www.w3.org/2000/svg';
type Dots = (string | undefined)[];
class Sheet {
  readonly d: Dots = Array(N * N).fill(undefined);
  dot(x: number, y: number, c: string) { if (x >= 0 && y >= 0 && x < N && y < N) this.d[y * N + x] = c; return this; }
  box(x: number, y: number, w: number, h: number, c: string) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.dot(x + i, y + j, c); return this; }
  dots(c: string, ...p: [number, number][]) { for (const [x, y] of p) this.dot(x, y, c); return this; }
  /** A dark line round everything drawn, as the figures and the wares have. */
  done() { const on = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N && !!this.d[y * N + x], was = this.d.map((_, i) => on(i % N, (i / N) | 0) || on((i % N) - 1, (i / N) | 0) || on((i % N) + 1, (i / N) | 0) || on(i % N, ((i / N) | 0) - 1) || on(i % N, ((i / N) | 0) + 1)); return this.d.map((c, i) => c ?? (was[i] ? EDGE : undefined)); }
}
/** Parchment in three folds, with a coast, a trail and a red cross. */
function map(s: Sheet) {
  for (let x = 1; x < 23; x++) {
    const fold = x < 8 ? 0 : x < 16 ? 1 : 2, into = x - [1, 8, 16][fold], top = 3 + (x === 22 ? 2 : fold === 1 ? 3 - (into >> 1) : into >> 1), c = ['#f0dcae', '#d3b57c', '#e9d2a0'][fold];
    s.box(x, top, 1, 16, c).dot(x, top, fold === 1 ? '#e6cd98' : '#fff3d0').dot(x, top + 15, '#a98450');
    if (into === 0 && fold) s.box(x, top + 1, 1, 14, '#a98450');
    const sea = [5, 5, 4, 4, 5, 4, 3, 3, 2, 2, 1][x - 1]; if (sea) s.box(x, top + 1, 1, sea, fold === 1 ? '#4c8a95' : '#66a9ad').dot(x, top + 1 + sea, fold === 1 ? '#8a9a52' : '#a3b264');
  }
  s.dots('#7a4a2a', [4, 17], [6, 16], [8, 16], [10, 15], [11, 13], [13, 12], [15, 12]);
  return s.dots('#c2302f', [17, 9], [18, 10], [19, 11], [20, 12], [20, 9], [19, 10], [18, 11], [17, 12]);
}
/** A worn red book, shut, with brass corners, a clasp and a ribbon. */
function journal(s: Sheet) {
  s.box(4, 2, 15, 18, '#a3383a').box(4, 2, 15, 1, '#cf5f52').box(4, 2, 3, 18, '#6f1f2b').box(4, 2, 1, 18, '#8f2d34').box(7, 3, 1, 16, '#c14e47').box(5, 18, 14, 3, '#efdfb6').box(5, 19, 14, 1, '#c9b07c').box(4, 18, 1, 3, '#6f1f2b').box(5, 21, 14, 1, '#7d2630');
  s.box(4, 6, 3, 1, '#d9a441').box(4, 14, 3, 1, '#d9a441');
  for (const [x, y, i, j] of [[18, 2, -1, 1], [18, 17, -1, -1]] as const) s.dots('#ffdc7a', [x, y], [x + i, y], [x, y + j]).dots('#b9822a', [x + 2 * i, y], [x + i, y + j], [x, y + 2 * j]);
  for (let i = 0; i < 4; i++) s.box(12 - i, 6 + i, 2 + 2 * i, 1, '#ffdc7a').box(12 - i, 12 - i, 2 + 2 * i, 1, '#b9822a'); s.box(9, 9, 8, 1, '#ffdc7a').box(12, 8, 2, 3, '#7d2630').box(11, 9, 4, 1, '#7d2630');
  return s.dots('#86302f', [9, 4], [14, 15], [11, 16], [16, 14]).dots('#c98a6a', [8, 17], [12, 17], [18, 8], [18, 11]).box(15, 19, 2, 4, '#4d9a8c').dot(15, 22, '#2f6b66');
}
/** A leather satchel with a flap, a strap and a brass buckle. */
function satchel(s: Sheet) {
  s.box(7, 1, 10, 1, '#c98d52').box(5, 2, 14, 1, '#9c6a3f').box(4, 3, 2, 5, '#b98553').box(18, 3, 2, 5, '#7b4f2e');
  s.box(3, 8, 18, 13, '#8a5a35').box(2, 11, 20, 8, '#8a5a35').box(4, 21, 16, 1, '#5b3820').box(18, 9, 3, 12, '#6b4326').box(21, 11, 1, 8, '#5b3820').box(4, 19, 14, 1, '#774b2b');
  s.box(4, 7, 16, 1, '#e2b277').box(3, 8, 18, 5, '#bd8148').box(4, 13, 16, 1, '#bd8148').box(6, 14, 12, 1, '#bd8148').box(17, 8, 4, 5, '#9c6a3f').box(17, 13, 3, 1, '#9c6a3f').box(2, 11, 1, 8, '#a56f40');
  s.dots('#5b3820', [3, 13], [4, 14], [5, 14], [18, 14], [19, 14], [20, 13]).box(6, 15, 12, 1, '#5b3820').dots('#edc791', [5, 12], [7, 13], [9, 13], [15, 13], [17, 13], [19, 12], [4, 10], [20, 10]);
  return s.box(10, 12, 4, 6, '#b9822a').box(10, 12, 4, 1, '#ffeeb0').box(10, 13, 1, 4, '#ffdc7a').box(11, 14, 2, 2, '#4a2a18').dot(12, 15, '#ffdc7a');
}
/** Three planks hung on ropes: a board to read, and still the three lines everyone knows. */
function board(s: Sheet) {
  s.box(5, 1, 1, 21, '#d8c08c').box(18, 1, 1, 21, '#d8c08c').dots('#8f7446', [5, 2], [18, 2], [5, 8], [18, 8], [5, 14], [18, 14]);
  for (const [y, l, r] of [[3, 2, 22], [10, 1, 21], [17, 2, 21]]) {
    s.box(l, y, r - l, 5, '#a9713f').box(l, y, r - l, 1, '#dba666').box(l, y + 4, r - l, 1, '#6d4022').box(r - 1, y, 1, 5, '#7d4d2a').box(l + 7, y + 2, 5, 1, '#865529').box(r - 5, y + 3, 3, 1, '#865529').box(l + 1, y + 3, 3, 1, '#865529');
    s.dots('#ffe9b0', [5, y + 1], [18, y + 1]).dots('#4a2a18', [5, y + 2], [18, y + 2]);
  }
  return s;
}
const DRAW: Record<string, (s: Sheet) => Sheet> = { map, quest: journal, satchel, menu: board }, kept = new Map<string, [string, string][]>();
/** One path for each colour, each a set of runs of dots. */
function runs(name: string) {
  const had = kept.get(name); if (had) return had; const d = DRAW[name](new Sheet()).done(), by = new Map<string, string>();
  for (let y = 0; y < N; y++) for (let x = 0; x < N;) { const c = d[y * N + x]; let w = 1; while (x + w < N && d[y * N + x + w] === c) w++; if (c) by.set(c, (by.get(c) ?? '') + `M${x} ${y}h${w}v1h-${w}z`); x += w; }
  const all = [...by]; kept.set(name, all); return all;
}
/** The pixel picture of that name, if there is one. */
export function badge(name: string): SVGElement | null {
  if (!(name in DRAW)) return null; const s = document.createElementNS(NS, 'svg');
  for (const [k, v] of Object.entries({ viewBox: `0 0 ${N} ${N}`, class: 'badge', 'aria-hidden': 'true' })) s.setAttribute(k, v);
  for (const [c, d] of runs(name)) { const p = document.createElementNS(NS, 'path'); p.setAttribute('fill', c); p.setAttribute('d', d); s.append(p); } return s;
}
