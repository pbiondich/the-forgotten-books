// What the player who never tires (bot.ts) does in a town: goes about on foot to the counters it has something to do at, and now and then takes to crime.
import { groundOf, swapRoof } from '../src/town/ground.ts'; import { TREAD, tryStep, under } from '../src/guards.ts'; import type { Dir, TownVisit } from '../src/state.ts'; 

/** The way on foot to a square where the highest tile is what is wanted, through the doors, whose roofs come off as they do in the game; or out of the town if
 *  that is null. Guards are gone round as they stand. Null if there is none. */
export function routeIn(from: TownVisit, wanted: ((tile: number) => boolean) | null, avoid = true): Dir[] | null {
  interface At { x: number; y: number; v: TownVisit; back: number; way: Dir } const copy = (v: TownVisit): TownVisit => ({ ...v, changed: { ...v.changed }, behind: { ...v.behind }, opened: [...v.opened], lifted: [...v.lifted] }), key = (x: number, y: number, v: TownVisit) => `${x},${y},${+v.indoors},${v.lifted.join('.')}`;
  const list: At[] = [{ x: from.x, y: from.y, v: copy(from), back: -1, way: 0 }], seen = new Set([key(from.x, from.y, from)]), trail = (i: number, last: Dir[]) => { const out = last; for (; list[i].back >= 0; i = list[i].back) out.unshift(list[i].way); return out; };
  for (let i = 0; i < list.length && i < 60000; i++) { const s = list[i], g = groundOf(s.v); if (wanted?.(under(g, s.x, s.y))) return trail(i, []);
    for (const way of [0, 1, 2, 3] as Dir[]) {
      const t = tryStep(g, avoid ? from.guards : [], avoid ? from.acting : 0, s.x, s.y, way); if (t.tread === TREAD.out) { if (!wanted) return trail(i, [way]); continue; } if (t.tread !== TREAD.fine) continue;
      let v = s.v; if (t.floor && (t.floor === 1) !== v.indoors) { v = copy(v); v.indoors = t.floor === 1; swapRoof(v, t.x, t.y, v.indoors && v.alarm); } const k = key(t.x, t.y, v); if (seen.has(k)) continue; seen.add(k); list.push({ x: t.x, y: t.y, v, back: i, way });
    } }
  return null;
}
