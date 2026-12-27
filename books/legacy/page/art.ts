// The original's pictures as the page carries them: the sheets of data/pictures, taken in when the page is built and turned back into dots by colour number.
import type { Art } from './screen.ts';
import { CLEAR, PALETTE } from './screen.ts';
import torches from './art/torches.png';
import moving from './art/moving.png';
import games from './art/games.png';
import brick from '../data/pictures/sheets/tiles-town-brick.png';
import stone from '../data/pictures/sheets/tiles-town-stone.png';
import castle from '../data/pictures/sheets/tiles-castle.png';
import fortress from '../data/pictures/sheets/tiles-fortress.png';
import overworld from '../data/pictures/sheets/tiles-overworld.png';
import figures from '../data/pictures/sheets/figures.png';
import pegasus from '../data/pictures/sheets/figures-pegasus.png';
import creatures from '../data/pictures/sheets/creatures.png';
import beasts from '../data/pictures/sheets/dungeon-creatures.png';
import exhibits from '../data/pictures/sheets/exhibits.png';
import ending from '../data/pictures/sheets/ending.png';
import cards from '../data/pictures/sheets/cards.png';
import dice from '../data/pictures/sheets/dice.png';

const FILES = { torches, moving, games, ending, 'town-brick': brick, 'town-stone': stone, castle, fortress, overworld, figures, pegasus, creatures, beasts, exhibits, cards, dice };
export type Arts = Record<keyof typeof FILES, Art>;
const NUMBER = new Map<number, number>(PALETTE.map((c, i) => [c, i] as const));
async function read(src: string): Promise<Art> {
  const img = new Image(); img.src = src; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data, dots = new Uint8Array(c.width * c.height); for (let i = 0; i < dots.length; i++) dots[i] = d[i * 4 + 3] < 128 ? CLEAR : (NUMBER.get((d[i * 4] << 16) | (d[i * 4 + 1] << 8) | d[i * 4 + 2]) ?? CLEAR); return { w: c.width, h: c.height, dots };
}
export async function loadArts(): Promise<Arts> { const all = await Promise.all(Object.entries(FILES).map(async ([k, src]) => [k, await read(src)] as const)); return Object.fromEntries(all) as Arts; }
