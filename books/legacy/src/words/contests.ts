// What is said in the module of that name. See src/words.ts for how an entry is written; docs/port-map.md says which program the lines come from.
import type { Entry } from '../words.ts';
const book = <T extends Record<string, Entry>>(t: T) => t;
export const CONTESTS = book({
});
