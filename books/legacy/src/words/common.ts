// Lines that several places share. `where` names one of them; the others say the same.
import type { Entry } from '../words.ts';
const book = <T extends Record<string, Entry>>(t: T) => t;
export const COMMON = book({
  chooseAbove: ['154:1230', '– choose above'], selectAbove: ['14E:2030', '– select above'],
  usesItem: ['14E:5000', '{verb} {item}.'],
  notBuilt: ['', 'That place is not built yet.'], // ours, until every module is here
});
