// The pictures the page draws with, read from the files, for tests.
import type { Arts } from '../../page/art.ts'; import { readArt } from './png.ts';
export const at = (p: string) => new URL(`../../data/pictures/${p}`, import.meta.url), sheet = (n: string) => readArt(at(`sheets/${n}.png`));
const own = (n: string) => readArt(new URL(`../../page/art/${n}.png`, import.meta.url));
export const arts: Arts = { torches: own('torches'), moving: own('moving'), games: own('games'), ending: sheet('ending'), 'town-brick': sheet('tiles-town-brick'), 'town-stone': sheet('tiles-town-stone'), castle: sheet('tiles-castle'), fortress: sheet('tiles-fortress'), overworld: sheet('tiles-overworld'), figures: sheet('figures'), pegasus: sheet('figures-pegasus'), creatures: sheet('creatures'), beasts: sheet('dungeon-creatures'), exhibits: sheet('exhibits'), cards: sheet('cards'), dice: sheet('dice') };
