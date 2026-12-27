// TEMPORARY. Reads the tables of pack.ts straight out of research/, so that the rules could be written before the data
// pack existed. It needs Node's file system, so it can never go into a page. When books/legacy/data/ is there: write the
// same interface from those files, change the import in pack.ts, and delete this file. test/pack.test.ts holds for both.
import { readFileSync } from 'node:fs';
import type { Foe, Pack } from './pack.ts';

const FILES = new URL('../../../research/extraction/', import.meta.url), bytes = (path: string) => readFileSync(new URL(path, FILES));
/** The original's names are all capitals: "BOW & ARROW" becomes "Bow & Arrow". */
const named = (s: string) => s.toLowerCase().replace(/(^|[ &-])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());

export function fromResearch(): Pack {
  // File 112 is a complete picture of BASIC's memory for a new game: the numbers of its arrays begin at $9229, their names are above.
  const image = bytes('files/legacy/020_112_9000.bin'), at = (a: number) => image[a - 0x9000], word = (a: number) => at(a) | (at(a + 1) << 8), arrays = new Map<string, number[] | string[]>();
  for (let a = word(0x9802); a < word(0x9804); a += word(a + 2)) {
    const whole = !!(at(a) & 128), text = !whole && !!(at(a + 1) & 128), name = String.fromCharCode(at(a) & 127) + (at(a + 1) & 127 ? String.fromCharCode(at(a + 1) & 127) : '') + (whole ? '%' : text ? '$' : '');
    let count = 1; const dims = at(a + 4); for (let i = 0; i < dims; i++) count *= (at(a + 5 + 2 * i) << 8) | at(a + 6 + 2 * i); const p = a + 5 + 2 * dims;
    if (whole) arrays.set(name, Array.from({ length: count }, (_, i) => (at(p + 2 * i) << 8) | at(p + 2 * i + 1)));
    if (text) arrays.set(name, Array.from({ length: count }, (_, i) => Array.from({ length: at(p + 3 * i) }, (_, k) => String.fromCharCode(at(word(p + 3 * i + 1) + k))).join('')));
  }
  const num = (name: string) => arrays.get(name) as number[], str = (name: string) => arrays.get(name) as string[], names = str('MN$'), power = num('MA%'), life = num('MW%'), loot = num('MF%');
  const foes: Foe[] = names.map((name, i) => ({ name: named(name), strength: power[i] & 255, agility: power[i] / 256, hp: life[i] & 255, weakness: life[i] >> 8, gold: loot[i] & 255, food: loot[i] / 256 }));
  return {
    lands: [['Tarmalon', '14F'], ['The Three Sisters', '150'], ['The Fortress Isle', '151']].map(([name, id]) => ({ name, tiles: bytes(`maps/legacy_${id}_overworld.bin`) })),
    landTiles: bytes('files/legacy/014_10B_1C00.bin'),
    townSquares: [[180, 122], [168, 174], [132, 142], [116, 170], [70, 172], [82, 120], [74, 96], [106, 72], [128, 106], [138, 86], [178, 70], [174, 68]], // interface-ledger/legacy_low_2C00_misc.json, SYS 11294
    foes, towns: str('TW$').map(named), items: str('IT$').map(named), uses: str('OP$').map(named), arms: str('WA$').map(named), qualities: str('QU$').map((q) => q.toLowerCase()),
  };
}
