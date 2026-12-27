// The tables of pack.ts, out of the data pack (books/legacy/data/, whose README.md says what each file holds).
// The files are imported, not read, so a page can be built from this as it is. test/pack.test.ts holds them to the original.
import type { Pack } from './pack.ts';
import tarmalon from '../data/maps/tarmalon.json' with { type: 'json' };
import sisters from '../data/maps/three-sisters.json' with { type: 'json' };
import flight from '../data/maps/flight.json' with { type: 'json' };
import expansion from '../data/maps/expansion.json' with { type: 'json' };
import creatures from '../data/tables/creatures.json' with { type: 'json' };
import townTable from '../data/tables/towns.json' with { type: 'json' };
import names from '../data/text/names.json' with { type: 'json' };

/** The original's names are all capitals: "BOW & ARROW" becomes "Bow & Arrow". */
export const named = (s: string) => s.toLowerCase().replace(/(^|[ &-])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
/** One of the original's lists of names, by the number the rules use. */
export const list = (which: string): string[] => names.texts.filter((t) => t.list === which).sort((a, b) => a.index - b.index).map((t) => t.text);
/** A map's rows, two hexadecimal digits to a square, as one run of numbers. */
export const squares = (rows: string[]): Uint8Array => Uint8Array.from(rows.join('').match(/../g)!, (h) => parseInt(h, 16));

export function fromData(): Pack {
  const { 'MA%': power, 'MW%': life, 'MF%': loot } = creatures.raw;
  return {
    lands: [{ name: 'Tarmalon', tiles: squares(tarmalon.macro) }, { name: 'The Three Sisters', tiles: squares(sisters.macro) }, { name: 'The Fortress Isle', tiles: squares(flight.macro) }],
    landTiles: Uint8Array.from(expansion.macros.flat()),
    townSquares: townTable.towns.map((t) => [t.x, t.y] as const),
    foes: list('MN$').map((name, i) => ({ name: named(name), strength: power[i] & 255, agility: power[i] / 256, hp: life[i] & 255, weakness: life[i] >> 8, gold: loot[i] & 255, food: loot[i] / 256 })),
    towns: list('TW$').map(named), items: list('IT$').map(named), uses: list('OP$').map(named), arms: list('WA$').map(named), qualities: list('QU$').map((q) => q.toLowerCase()),
  };
}
