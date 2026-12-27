// What the page remembers for the player, beside the game's own state: what has been seen of the lands, towns and dungeons, what the houses turned out to be, and which
// creatures have been fought. INVENTED; the original had no map and kept no notes. It is saved with the game (saves.ts, `Card.memory`) and changes nothing in it.
import { PACK } from '../src/pack.ts';
import { TOWNS } from '../src/pack/town.ts';
import { ITEM, type State } from '../src/state.ts';
import type { Seen } from './seen.ts';

/** Squares that have been seen, a bit each, kept as text. */
export class Bits {
  readonly b: Uint8Array; constructor(n: number, text?: string) { this.b = new Uint8Array(n >> 3); if (text) try { this.b.set(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).subarray(0, this.b.length)); } catch { /* begin again */ } }
  has(i: number) { return !!((this.b[i >> 3] >> (i & 7)) & 1); } set(i: number) { this.b[i >> 3] |= 1 << (i & 7); } get any() { return this.b.some(Boolean); }
  text() { let s = ''; for (const v of this.b) s += String.fromCharCode(v); return btoa(s); }
}
/** One counter in a house: what is done there (`at` as src/town/counter.ts has it) and the name over it. */
export interface Counter { at: string; name: string }
export interface Kept { met: number[]; lands: string[]; towns: Record<string, string>; been: number[]; houses: Record<string, Record<string, Counter[]>>; dungeons: Record<string, string>; told?: string[]; /** Creatures whose first fight has been staged in full, in the new look. */ staged?: number[] }
const SIDE = 128, TOWN = 80 * 40, DEEP = 8 * 256;
export class Memory {
  /** Which of the page's few hints have been given. */ told: Set<string>; met: Set<number>; staged: Set<number>; lands: Bits[]; private streets = new Map<number, Bits>(); private deep = new Map<number, Bits>(); /** Towns the hero has been in. */ been: Set<number>; houses: Record<string, Record<string, Counter[]>>;
  constructor(k?: Kept) { this.told = new Set(k?.told); this.met = new Set(k?.met); this.staged = new Set(k?.staged); this.lands = [0, 1, 2].map((i) => new Bits(SIDE * SIDE, k?.lands?.[i])); for (const [i, t] of Object.entries(k?.towns ?? {})) this.streets.set(+i, new Bits(TOWN, t)); for (const [i, t] of Object.entries(k?.dungeons ?? {})) this.deep.set(+i, new Bits(DEEP, t)); this.been = new Set(k?.been); this.houses = structuredClone(k?.houses ?? {}); }
  town(id: number) { let b = this.streets.get(id); if (!b) this.streets.set(id, (b = new Bits(TOWN))); return b; }
  dungeon(id: number) { let b = this.deep.get(id); if (!b) this.deep.set(id, (b = new Bits(DEEP))); return b; }
  kept(): Kept { const all = (m: Map<number, Bits>) => Object.fromEntries([...m].map(([i, b]) => [i, b.text()])); return { met: [...this.met], lands: this.lands.map((b) => b.text()), towns: all(this.streets), been: [...this.been], houses: this.houses, dungeons: all(this.deep), told: [...this.told], staged: [...this.staged] }; }
  /** After a turn: what is in the picture has been seen. In a dungeon only somebody with the compass keeps a map (Paul, 26 December 2026). */
  look(v: Seen, s: State) {
    const { x, y } = v.you;
    if (v.place === 'overworld') { const b = this.lands[Math.min(v.land, 2)]; for (let j = y - 7; j < y + 10; j++) for (let i = x - 11; i < x + 12; i++) if (i > 63 && j > 63 && i < 192 && j < 192) b.set(i - 64 + (j - 64) * SIDE); }
    if (v.place === 'town') { this.been.add(v.which); const b = this.town(v.which); for (let j = y - 7; j < y + 10; j++) for (let i = x - 11; i < x + 14; i++) if (i >= 0 && j >= 0 && i < 80 && j < 40) b.set(i + j * 80); }
    if (v.place === 'dungeon' && s.items[ITEM.compass] > 0) { const b = this.dungeon(v.which), [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][v.you.face], at = (i: number, j: number) => (v.floor - 1) * 256 + (j & 15) * 16 + (i & 15); for (let n = 0; n < 5; n++) { const i = x + dx * n, j = y + dy * n; if (i < 0 || j < 0 || i > 15 || j > 15) break; /* the picture ends at the edge of the map, though the way may not */ if (v.corridor[at(i, j)] === 255) break; b.set(at(i, j)); } }
  }
  /** Somebody served you, or was robbed: from now on the house is known for it. */
  served(v: Seen, s: State, c: Counter) { const h = s.town?.house; if (v.place !== 'town' || h === null || h === undefined || h < 0) return; const t = (this.houses[v.which] ??= {}), l = (t[h] ??= []); if (!l.some((o) => o.at === c.at)) l.push({ at: c.at, name: c.name }); }
  /** The houses known in a town, each with the square its name is written on. */
  known(town: number) { return Object.entries(this.houses[town] ?? {}).map(([h, counters]) => { const q = TOWNS[town].houses[+h].squares, xs = q.map((c) => c % 80), ys = q.map((c) => Math.floor(c / 80)); return { house: +h, counters, x: (Math.min(...xs) + Math.max(...xs) + 1) / 2, y: (Math.min(...ys) + Math.max(...ys) + 1) / 2 }; }); }
  get towns() { return [...this.been].map((id) => ({ id, name: PACK.towns[id] })); }
}
