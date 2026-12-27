// The three lands: what lies on each square, whether a step may be taken, and what it costs.
// From the original's machine code at $2C00 (its file 10D), called by the BASIC as SYS 11264 to 11309. The rules are written out in
// research/extraction/interface-ledger/legacy_low_2C00_misc.json; test/land.test.ts runs that very code beside this on every square.
//
// A land is 64 x 64 tiles, each two squares wide and high, numbered from 64 to 191 both ways. The hero covers two by two squares, and
// (x, y) is the one at the top left. Each square shows one character, and the rules go by those: how many of the four under the hero are
// forest, water and so on.
import { PACK } from './pack.ts';
import type { Dir, Road, Spot } from './state.ts';

export const TERRAIN = { mixed: 0, grass: 1, forest: 2, swamp: 3, desert: 4, foothills: 5, mountains: 6, water: 7, town: 8, castle: 9, museum: 10, dungeon: 11, castle2: 12, museum2: 13 } as const;
/** What a step comes to. The numbers are the original's, and `lastStep` keeps them, because a storm goes by the step before. */
export const STEP = { fine: 0, blocked: 1, raft: 2, place: 3, calm: 4, storm: 5, stillStorm: 6, backToStorm: 7, outer: 8 } as const;
export const WAYS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
export const EMPTY_SEA = 0x25;

/** The character on a square; open water beyond the edge of the map. */
export function shown(land: number, x: number, y: number): number {
  const i = x - 64, j = y - 64; if (i < 0 || j < 0 || i > 127 || j > 127) return EMPTY_SEA;
  return PACK.landTiles[4 * PACK.lands[land].tiles[64 * (j >> 1) + (i >> 1)] + 2 * (j & 1) + (i & 1)];
}
/** The tile a square is part of. */
export const tileAt = (land: number, x: number, y: number) => PACK.lands[land].tiles[64 * ((y - 64) >> 1) + ((x - 64) >> 1)];
/** Which land's map belongs to `road.land`: on the way there on Pegasus it is already the fortress's. */
export const mapOf = (land: Road['land']) => Math.min(land, 2);

/** What somebody on foot stands on at a square. */
export function groundAt(land: number, x: number, y: number): number {
  const c = [shown(land, x, y), shown(land, x + 1, y), shown(land, x, y + 1), shown(land, x + 1, y + 1)], count = (lo: number, hi: number) => c.filter((v) => v >= lo && v <= hi).length;
  const place = [0x9f, 0xa3, 0xa7, 0xab, 0xaf, 0xb3].indexOf(c[0]); if (place >= 0) return 8 + place;
  if (count(0x25, 0x34) >= 1 || count(0x25, 0x3c) >= 2) return 7; if (count(0x66, 0x67) >= 1) return 6; if (count(0x68, 0x77) >= 1) return 5; if (count(0x78, 0x89) >= 2) return 4;
  if (count(0x93, 0x9e) >= 2) return 3; if (count(0x5d, 0x5e) >= 2) return 2; if (count(0x5f, 0x5f) >= 2) return 1; return 0;
}
/** What a raft floats over: 7 water, or 1 or 2 for a shore it cannot pass. Only the hero's lower half counts. */
export function seaAt(land: number, x: number, y: number): number { const a = shown(land, x, y + 1), b = shown(land, x + 1, y + 1); return a >= 0x55 || b >= 0x55 ? 2 : a >= 0x35 && b >= 0x35 ? 1 : 7; }
/** How far out to sea: 0 calm, 1 stormy, 2 where rafts sink. The other lands have less calm water about them. */
export function seaZone(area: number, x: number, y: number): 0 | 1 | 2 {
  const out = (e: number, right: number, bottom: number) => x > e && x <= right - e && y > e && y <= bottom - e;
  if (!area) return out(40, 255, 255) ? 0 : out(32, 255, 255) ? 1 : 2;
  if (x > 50 && x <= 205 && y > 50 && y <= 130) return 0; return out(x <= 50 || y <= 50 ? 43 : 42, 255, 180) ? 1 : 2; // the 43 is a slip of the original's; kept
}

/** How the hero may cross ground: `climb` over mountains (climbing gear in hand), `any` over everything (the game itself puts the hero there). */
export type Can = 'walk' | 'climb' | 'any';
export interface Tried { terrain: number; step: number }
/** Whether the hero can stand at a square, and what that would be. Nothing moves; the caller keeps `lastStep`. `area` says whose storms
 *  to go by, the land's own unless said (the original draws the view afresh with Tarmalon's, wherever you are). */
export function tryStep(road: Pick<Road, 'land' | 'aboard' | 'rafts' | 'lastStep'>, x: number, y: number, can: Can, area: number = road.land): Tried {
  const map = mapOf(road.land);
  if (road.aboard) {
    const terrain = seaAt(map, x, y); if (terrain !== 7) return { terrain, step: can === 'any' ? STEP.fine : STEP.blocked };
    const zone = seaZone(area, x, y), last = road.lastStep;
    return { terrain, step: zone === 0 ? (last >= STEP.storm ? STEP.calm : STEP.fine) : zone === 1 ? (last === STEP.outer ? STEP.backToStorm : last >= STEP.storm ? STEP.stillStorm : STEP.storm) : STEP.outer };
  }
  const terrain = groundAt(map, x, y); if (terrain >= 8) return { terrain, step: STEP.place };
  if (terrain === 6) return { terrain, step: can === 'walk' ? STEP.blocked : STEP.fine };
  if (terrain === 7) {
    if (raftAt(road.rafts, x, y) >= 0) return { terrain, step: STEP.raft }; // even when the game puts the hero there
    return { terrain, step: can === 'any' || WAYS.some(([a, b]) => raftAt(road.rafts, x + a, y + b) >= 0) ? STEP.fine : STEP.blocked };
  }
  return { terrain, step: STEP.fine };
}
/** What standing there costs, in twentieths of a day and of a day's food. `terrain` is what the last step found. */
export function costOf(land: Road['land'], aboard: boolean, terrain: number, x: number, y: number): number {
  if (aboard) return terrain === 7 ? 2 : 5;
  if (terrain >= 7) return 2; if (terrain === 1 || terrain === 2) return 5; if (terrain !== 6) return 10;
  const wet = (from: number, to: number) => { let k = 0; for (let j = from; j <= to; j++) for (let i = from; i <= to; i++) if (shown(mapOf(land), x + i, y + j) < 0x30) k++; return k; };
  return wet(-1, 2) >= 2 && wet(-3, 4) >= 4 ? 2 : 15; // mountains by the sea are as easy as the sea, because the original starts the sound of waves there. Kept
}
/** The town whose gate is on a square, or null. */
export const townAt = (x: number, y: number) => { const i = PACK.townSquares.findIndex(([a, b]) => a === x && b === y); return i < 0 ? null : i; };

// ---- rafts: five places, and the highest empty one is used first ---------------------------------------
export function raftAt(rafts: (Spot | null)[], x: number, y: number) { for (let i = 4; i >= 0; i--) if (rafts[i]?.x === x && rafts[i]?.y === y) return i; return -1; }
/** Leave a raft on a square. With all five places full the one in place 0 is forgotten. */
export function leaveRaft(rafts: (Spot | null)[], x: number, y: number) { let i = 4; while (i > 0 && rafts[i]) i--; rafts[i] = { x, y }; }
export function takeRaft(rafts: (Spot | null)[], x: number, y: number) { const i = raftAt(rafts, x, y); if (i >= 0) rafts[i] = null; }
export const beside = (x: number, y: number, d: Dir): Spot => ({ x: x + WAYS[d][0], y: y + WAYS[d][1] });
