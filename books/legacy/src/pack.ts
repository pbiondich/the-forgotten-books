// What the rules need of the original's tables and maps, and where they get it.
//
// The interface below is the contract. Rules read tables through `PACK` and from nowhere else, so that the data pack
// (branch legacy/data, books/legacy/data/) can take over by changing one line here. A module that needs a table that is
// not here yet adds it to the interface with a sentence on what it is, and to pack-from-research.ts for the time being.
import { fromResearch } from './pack-from-research.ts'; // TEMPORARY: reads research/, works only under Node. See that file.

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
export const PACK: Pack = fromResearch();
