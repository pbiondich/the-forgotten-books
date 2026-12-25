// What can be seen underground: the room or passage you stand in, as far as its doors, and a memory of everywhere you have been.
import type { Game } from './game.ts';

export interface Sight { w: number; h: number; lit: Uint8Array; seen: Uint8Array; stamp: number; at: string } // `stamp` changes whenever the picture does
const cache = new Map<number, { visit: object; sight: Sight }>();
const pack = (a: Uint8Array) => { const b = new Uint8Array((a.length + 7) >> 3); for (let i = 0; i < a.length; i++) if (a[i]) b[i >> 3] |= 1 << (i & 7); let s = ''; for (const c of b) s += String.fromCharCode(c); return btoa(s); };
const unpack = (s: string | undefined, n: number) => { const a = new Uint8Array(n); if (s) { const b = atob(s); for (let i = 0; i < n; i++) if (b.charCodeAt(i >> 3) >> (i & 7) & 1) a[i] = 1; } return a; };
const REACH = 11, WIDE = 9, HIGH = 7;

/** Look about from where the hero stands. `wall` is anything light does not pass, `door` lets it in but not beyond. */
export function look(g: Game, wall: (x: number, y: number) => boolean, door: (x: number, y: number) => boolean): Sight {
  const s = g.s, t = s.town!, m = g.townDef!.map, had = cache.get(t.id); let v = had && had.visit === t ? had.sight : null;
  if (!v) { v = { w: m.w, h: m.h, lit: new Uint8Array(m.w * m.h), seen: unpack(s.charts[t.id], m.w * m.h), stamp: (had?.sight.stamp ?? 0) + 1, at: '' }; cache.clear(); cache.set(t.id, { visit: t, sight: v }); }
  const at = `${s.x},${s.y},${JSON.stringify(t.flags ?? {})}`; if (v.at === at) return v; v.at = at; v.stamp++; v.lit.fill(0);
  const far = new Map<number, number>(), queue: [number, number][] = [[s.x, s.y]]; far.set(s.y * m.w + s.x, 0); let fresh = false;
  const show = (x: number, y: number) => { if (x < 0 || y < 0 || x >= m.w || y >= m.h) return; const i = y * m.w + x; v!.lit[i] = 1; if (!v!.seen[i]) { v!.seen[i] = 1; fresh = true; } };
  for (const [x, y] of queue) {
    const d = far.get(y * m.w + x)!; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) show(x + i, y + j);
    if (d >= REACH || (d && door(x, y))) continue;
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + i, b = y + j, k = b * m.w + a; if (a < 0 || b < 0 || a >= m.w || b >= m.h || far.has(k) || Math.abs(a - s.x) > WIDE || Math.abs(b - s.y) > HIGH || wall(a, b)) continue; far.set(k, d + 1); queue.push([a, b]); }
  }
  if (fresh) s.charts[t.id] = pack(v.seen); return v;
}
/** The last look, for drawing; null where there is no darkness. */
export const sightOf = (g: Game): Sight | null => { const t = g.s.town, c = t && cache.get(t.id); return c && c.visit === t ? c.sight : null; };
