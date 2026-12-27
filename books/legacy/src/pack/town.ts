// The twelve towns as the original has them, out of data/maps/towns: the map with its roofs, what is under the roofs, who walks about, what the
// shops have before the town is entered, and the town's own numbers. test/town-map.test.ts holds all of it against the original's files.
import isleCity from '../../data/maps/towns/isle-city.json' with { type: 'json' };
import cobbleton from '../../data/maps/towns/cobbleton.json' with { type: 'json' };
import alanville from '../../data/maps/towns/alanville.json' with { type: 'json' };
import grandLedge from '../../data/maps/towns/grand-ledge.json' with { type: 'json' };
import bigRapids from '../../data/maps/towns/big-rapids.json' with { type: 'json' };
import thornberry from '../../data/maps/towns/thornberry.json' with { type: 'json' };
import mazelton from '../../data/maps/towns/mazelton.json' with { type: 'json' };
import thompsonCrossing from '../../data/maps/towns/thompson-crossing.json' with { type: 'json' };
import merchantSquare from '../../data/maps/towns/merchant-square.json' with { type: 'json' };
import laingsburg from '../../data/maps/towns/laingsburg.json' with { type: 'json' };
import holyPoint from '../../data/maps/towns/holy-point.json' with { type: 'json' };
import eagleHollow from '../../data/maps/towns/eagle-hollow.json' with { type: 'json' };
import { TOWN_SCALE } from '../rules.ts';
import { list, named, squares } from '../pack-from-data.ts';

/** The words of the original's short menus [CH$]: buy, sell, neither are 2 to 4; flame, bolt, nothing 9 to 11. */
export const CHOICES: readonly string[] = list('CH$').map(named);
export const WIDTH = 80, HEIGHT = 40;
/** The shops with a name over the door, in the original's order [B$]. */
export const SHOPS = ['food', 'weapons', 'armor', 'magic', 'travel', 'healer', 'buyback', 'fortune', 'training', 'casino'] as const;
export type Shop = (typeof SHOPS)[number];
/** What is under the roof of a house: the squares it covers and what is there, in the original's order. Several doors may open one house. */
export interface House { squares: readonly number[]; inside: readonly number[]; /** Where this house begins when the squares of all houses of the town are counted through. */ first: number }
export interface Town {
  tiles: Uint8Array; // 80 x 40, the houses closed [$8200]
  entry: { x: number; y: number }; // where you come in [$8E80]
  doors: readonly { x: number; y: number; house: number }[]; houses: readonly House[]; // [$B900]
  people: readonly ({ x: number; y: number } | null)[]; // guards, all 32 places; null is empty [$8E82, $8EA2]
  stock: readonly number[]; // which qualities of each kind (1 to 13) the shops may have, a bit each [$8EC2]
  outside: number; // the tile beyond the edge of the map [$8EC2 itself, PEEK 36546]
  jail: { x: number; y: number } | null; // the square by the jail's door from where the guards open it; null if the town has no jail [tile 211]
  guardHp: number; guard: number; might: number; rate: number; // what guards have [VE], how hard they are to hit [VD], how hard they hit [VB], and what everything costs [V0]
  names: Record<Shop, string>; // empty where there is no such shop
}
interface File {
  rows: string[]; entry: { x: number; y: number }; outsideTile: number; doors: { x: number; y: number; building: number }[]; buildings: { parts: { x: number; y: number; width: number; rows: string[] }[] }[];
  people: (number[] | null)[]; stock: Record<string, { byte: number }>; shops: Record<string, string | null>; parameters: { guardHitPoints: number; guardDefenceTimes99: number; guardAttackTimes99: number; priceTimes99: number };
}
/** "SLEW 'N SLAY" becomes "Slew ’n Slay". */
const sign = (s: string | null) => named(s ?? '').replace(/'/g, '’');
function make(f: File): Town {
  const tiles = squares(f.rows), at = tiles.indexOf(JAIL), p = f.parameters; let first = 0;
  const houses = f.buildings.map((b) => { const on: number[] = [], inside: number[] = []; for (const part of b.parts) part.rows.forEach((row, j) => squares([row]).forEach((t, i) => { on.push(part.x + i + (part.y + j) * WIDTH); inside.push(t); })); const h = { squares: on, inside, first }; first += on.length; return h; });
  return {
    tiles, entry: f.entry, doors: f.doors.map((d) => ({ x: d.x, y: d.y, house: d.building })), houses, people: Array.from({ length: 32 }, (_, i) => (f.people[i] ? { x: f.people[i]![0], y: f.people[i]![1] } : null)),
    stock: Array.from({ length: 14 }, (_, i) => f.stock[i]?.byte ?? 0), outside: f.outsideTile, jail: at < 0 ? null : { x: at % WIDTH, y: Math.floor(at / WIDTH) },
    guardHp: p.guardHitPoints, guard: p.guardDefenceTimes99 / TOWN_SCALE, might: p.guardAttackTimes99 / TOWN_SCALE, rate: p.priceTimes99 / TOWN_SCALE,
    names: Object.fromEntries(SHOPS.map((s) => [s, sign(f.shops[s])])) as Record<Shop, string>,
  };
}
const JAIL = 211;
/** By town number [VC]. */
export const TOWNS: readonly Town[] = ([isleCity, cobbleton, alanville, grandLedge, bigRapids, thornberry, mazelton, thompsonCrossing, merchantSquare, laingsburg, holyPoint, eagleHollow] as unknown as File[]).map(make);
