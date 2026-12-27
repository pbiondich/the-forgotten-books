// What the rules need of the original's tables and maps, and where they get it.
//
// The interface below is the contract: rules read tables through `PACK` and from nowhere else. A table that only one module
// needs goes in src/pack/<module>.ts, made from the data in the same way (`list`, `named` and `squares` are there to use).
import { fromData } from './pack-from-data.ts';

export interface Foe {
  name: string; // [MN$]
  strength: number; agility: number; // low byte, and all of it over 256, of [MA%]
  hp: number; // low byte of [MW%]
  weakness: number; // the weapon it dreads, by kind; 99 for none. High byte of [MW%]
  gold: number; food: number; // low and high byte of [MF%]; food over 63 is doubtful flesh
}
export interface Pack {
  /** Tarmalon, the Three Sisters, the fortress's island: 64 x 64 tiles each, row by row. */
  lands: { name: string; tiles: ArrayLike<number> }[];
  /** The four characters each tile of a land is drawn with: top left, top right, bottom left, bottom right. The step rules go by these. */
  landTiles: ArrayLike<number>;
  /** Where each town stands, by town number; the last one is on the Three Sisters. */
  townSquares: readonly (readonly [number, number])[];
  foes: Foe[]; // the 32 of the open country
  towns: string[]; // [TW$]
  items: string[]; // by ITEM [IT$]
  uses: string[]; // the word for using each item [OP$]
  arms: string[]; // bare hands, eight weapons, five armours [WA$]
  qualities: string[]; // shoddy to superb [QU$]
}
export const PACK: Pack = fromData();
