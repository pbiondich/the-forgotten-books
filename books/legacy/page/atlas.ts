// The map: what the hero has seen of the land, of the town he is in, or, with the compass, of a dungeon's level. INVENTED; the original had none (Paul, 26 December 2026,
// for dungeons and for the houses of a town). It is laid out from the original's own tiles, at half their size, and shows nothing that has not been in the picture:
// no house by its trade until its keeper has served you, no town by its name until you have been in it, nothing hidden in a dungeon.
import { shown } from '../src/land.ts';
import { MAPS } from '../src/pack/dungeon.ts';
import { PACK } from '../src/pack.ts';
import { TOWNS } from '../src/pack/town.ts';
import { ITEM, type State } from '../src/state.ts';
import type { Arts } from './art.ts';
import { h } from './dom.ts';
import { STONE } from './flat.ts';
import type { Memory } from './memory.ts';
import { zoomNow } from './prefs.ts';
import { PALETTE, Screen, WHITE, type Art } from './screen.ts';
import type { Seen } from './seen.ts';
import { W } from './words.ts';

export interface Sheet { title: string; note: string; view: HTMLElement | null }
/** A square of a map from an original tile, every second dot of it, a row in turn from the even and from the odd ones: so a chequered ground stays chequered. */
function half(s: Screen, sheet: Art, n: number, x: number, y: number) { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) s.dots[(y * 4 + j) * s.w + x * 4 + i] = sheet.dots[((n >> 4) * 8 + j * 2 + (j & 1)) * sheet.w + (n & 15) * 8 + i * 2]; }
function canvas(s: Screen, cls: string) { const c = document.createElement('canvas'); c.width = s.w; c.height = s.h; const g = c.getContext('2d')!, d = g.createImageData(s.w, s.h); s.paint(new Uint32Array(d.data.buffer)); g.putImageData(d, 0, 0); c.className = cls;
  const r = devicePixelRatio || 1, z = zoomNow(), w = Math.min(1120, innerWidth - 40) * r, t = Math.max(200, innerHeight - (cls.includes('deep') ? 250 : 190) * z) * r, n = Math.max(1, Math.min(cls.includes('deep') ? 6 * r : 4 * r, Math.floor(Math.min(w / s.w, t / s.h)))); c.style.width = `${(s.w * n) / r / z}px`; c.style.height = `${(s.h * n) / r / z}px`; return c; } // by whole dots
const label = (x: number, y: number, t: string, cls = '') => h('span', { cls: `label ${cls}`, style: `left:${(x * 100).toFixed(2)}%;top:${(y * 100).toFixed(2)}%` }, t);
/** Only the part that has been seen, with a little room about it, so that a small known land is not lost in a great dark one. */
function crop(s: Screen, has: (x: number, y: number) => boolean, w: number, t: number, cell: number, least: [number, number]) {
  let [x0, y0, x1, y1] = [w, t, 0, 0]; for (let y = 0; y < t; y++) for (let x = 0; x < w; x++) if (has(x, y)) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1); } if (x1 <= x0) return null; const grow = (a: number, b: number, most: number, min: number) => { const by = Math.max(4, min - (b - a)) / 2; let p = Math.floor(a - by), q = Math.ceil(b + by); if (p < 0) { q -= p; p = 0; } if (q > most) { p = Math.max(0, p - (q - most)); q = most; } return [p, q]; }; [x0, x1] = grow(x0, x1, w, least[0]); [y0, y1] = grow(y0, y1, t, least[1]);
  const o = new Screen((x1 - x0) * cell, (y1 - y0) * cell); for (let y = 0; y < o.h; y++) o.dots.set(s.dots.subarray((y + y0 * cell) * s.w + x0 * cell, (y + y0 * cell) * s.w + x1 * cell), y * o.w); return { o, at: (x: number, y: number) => [(x - x0) / (x1 - x0), (y - y0) / (y1 - y0)] as const };
}
const frame = (c: HTMLElement, labels: HTMLElement[]) => h('div', { cls: 'chart' }, c, ...labels);

export function sheetOf(a: Arts, m: Memory, v: Seen, s: State, floor: number): Sheet {
  if (v.place === 'dungeon') return below(m, v, s, floor); if (v.place === 'town') return streets(a, m, v); if (v.place === 'castle' || v.place === 'fortress') return { title: v.place === 'castle' ? W.castle : W.fortress, note: W.map.none, view: null }; if (v.place === 'museum' && !m.lands[0].any) return { title: W.museum, note: W.map.none, view: null }; return land(a, m, v);
}
function land(a: Arts, m: Memory, v: Seen): Sheet {
  const n = v.place === 'museum' ? 0 : Math.min(v.land, 2), b = m.lands[n], s = new Screen(512, 512); s.fill(0); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) if (b.has(x + y * 128)) half(s, a.overworld, shown(n, x + 64, y + 64), x, y);
  const c = crop(s, (x, y) => b.has(x + y * 128), 128, 128, 4, [64, 44]); if (!c) return { title: W.lands[n], note: W.map.unseen, view: null };
  const on = n < 2 ? PACK.townSquares.map(([x, y], i) => ({ x, y, i })).filter((t) => (t.i === 11) === (n === 1) && m.been.has(t.i)) : [], labels = on.map((t) => label(...c.at(t.x - 63, t.y - 64), PACK.towns[t.i])); if (!n && b.has(115 + 42 * 128)) labels.push(label(...c.at(115, 42), W.museum)); if (v.place === 'overworld') labels.push(label(...c.at(v.you.x - 63, v.you.y - 63), '', 'you'));
  return { title: W.lands[n], note: '', view: frame(canvas(c.o, 'map'), labels) };
}
function streets(a: Arts, m: Memory, v: Seen): Sheet {
  const id = v.which, b = m.town(id), t = TOWNS[id], sheet = STONE.has(id) ? a['town-stone'] : a['town-brick'], s = new Screen(320, 160); s.fill(0); for (let y = 0; y < 40; y++) for (let x = 0; x < 80; x++) if (b.has(x + y * 80)) { const n = t.tiles[x + y * 80]; half(s, sheet, n < 192 ? n : 0, x, y); }
  const labels = m.known(id).map((k) => label(k.x / 80, k.y / 40, k.counters.map((c) => W.trades[c.at as keyof typeof W.trades] ?? c.name).join(', '), 'house-label')); labels.push(label((v.you.x + 1) / 80, (v.you.y + 1) / 40, '', 'you')); return { title: PACK.towns[id], note: W.map.houses, view: frame(canvas(s, 'map'), labels) };
}
/** One level, a square of it nine dots wide: floor where he has seen floor, rock where he has not. */
function below(m: Memory, v: Seen, st: State, floor: number): Sheet {
  const title = `${W.dungeons[v.which]}, ${W.floor(floor)}`; if (!st.items[ITEM.compass]) return { title, note: W.map.noCompass, view: null }; const b = m.dungeon(v.which), C = 9, s = new Screen(16 * C, 16 * C), base = (floor - 1) * 256, rock = v.which === 2 ? 9 : 6; const there = new Set<number>(); s.fill(0);
  const box = (x: number, y: number, w: number, t: number, c: number) => { for (let j = 0; j < t; j++) for (let i = 0; i < w; i++) s.dots[(y + j) * s.w + x + i] = c; };
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { if (!b.has(base + x + y * 16)) continue; const X = x * C, Y = y * C; box(X, Y, C, C, 11); const wall = (i: number, j: number) => x + i < 0 || y + j < 0 || x + i > 15 || y + j > 15 || MAPS[v.which - 1][base + ((x + i) & 15) + ((y + j) & 15) * 16] === 255; if (wall(0, -1)) box(X, Y, C, 1, rock); if (wall(0, 1)) box(X, Y + C - 1, C, 1, rock); if (wall(-1, 0)) box(X, Y, 1, C, rock); if (wall(1, 0)) box(X + C - 1, Y, 1, C, rock); const t = v.corridor[base + x + y * 16]; if (t >= 9 && t <= 15) { there.add(t - 9); box(X + 3, Y + 3, 3, 3, THING[t - 9]); } }
  if (floor === v.floor) ARROW.forEach((row, j) => [...row].forEach((c, i) => { if (c === '.') return; const [a, b] = [[i, j], [6 - j, i], [6 - i, 6 - j], [j, 6 - i]][v.you.face]; s.dots[(v.you.y * C + 1 + b) * s.w + v.you.x * C + 1 + a] = WHITE; }));
  return { title, note: '', view: h('div', { cls: 'deepmap' }, frame(canvas(s, 'map deep'), []), there.size ? h('p', { cls: 'legend' }, ...[...there].sort().map((t) => h('span', {}, h('i', { style: `background:#${PALETTE[THING[t]].toString(16).padStart(6, '0')}` }), W.map.things[t]))) : null) };
}
/** The hero, seven dots by seven, looking north. */
const ARROW = ['...#...', '..###..', '.#####.', '#######', '..###..', '..###..', '..###..'];
/** Vent, hole down, slime, wire, hole up, chest, box. */
const THING = [5, 1, 13, 15, 3, 8, 7];
