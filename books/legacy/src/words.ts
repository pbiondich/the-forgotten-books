// Every line the game says, by name. Each module keeps its own in src/words/<module>.ts, so that two builders never edit one file.
//
// An entry is [where, text]: where the original says it (program:line, more lines after spaces), and the line itself. The words are the
// original's, set in sentences instead of capitals, with curly quotes; nothing is reworded, because the copy edit is Paul's. Then the first part
// still says what the original line was. test/words.test.ts holds every entry against the original, word for word, until Paul has edited it.
// {name} is filled in by the rules. In the original, names of things and creatures come from its tables: so here (pack.ts).
import { COMMON } from './words/common.ts';
import { OVERWORLD } from './words/overworld.ts';

export type Entry = readonly [where: string, text: string];
export type Said = Record<string, string | number>;
/** One line per module: 'overworld.sick' is `sick` in src/words/overworld.ts. */
export const WORDS = { common: COMMON, overworld: OVERWORLD } as const;
type Book = typeof WORDS;
export type WordId = { [M in keyof Book & string]: `${M}.${keyof Book[M] & string}` }[keyof Book & string];

export function entry(id: WordId): Entry { const [m, k] = id.split('.') as [keyof Book, string]; return (WORDS[m] as Record<string, Entry>)[k]; }
/** A line with its names and numbers in it. */
export const words = (id: WordId, said: Said = {}) => entry(id)[1].replace(/\{(\w+)\}/g, (_, k: string) => { if (!(k in said)) throw new Error(`${id} wants {${k}}`); return String(said[k]); });
