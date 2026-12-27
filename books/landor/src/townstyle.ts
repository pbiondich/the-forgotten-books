// What each town looks like in 3D: its walls, roofs, cloth and trees. All of this is invented; the
// original gives every town the same walls. The plans themselves come from the original maps.
export type WallKind = 'field' | 'stone' | 'brick' | 'timber' | 'log' | 'white' | 'sand';
export type RoofKind = 'tile' | 'slate' | 'thatch' | 'shingle';
export interface Style {
  wall: WallKind; roof: RoofKind; roofs: number[]; // colours to choose a roof from
  trim: number; shutter: number; cloth: [number, number]; // woodwork, shutters, awnings and flags
  trees: 'leafy' | 'pine' | 'mixed'; road: string[];
  livery: number; // hue of the guards' coats, in degrees
  hens?: number; ducks?: number; cats?: number; rocks?: number; // creatures, and boulders among the trees
  turf?: string[]; // the colour of the grass, dark to light
  leaf?: [number, number, number][]; // how much red, green and blue to give the trees; each tree takes one
  sea?: [number, number, number][]; // deep, open and shallow water, and foam
  soot?: number; // colour laid over the walls
  drift?: 'snow' | 'petals' | 'leaves' | 'ash'; // what is always in the air
  haze?: number; // mist that never quite lifts, 0 to 1
  /** A ruined town: no roofs, broken walls, cold lamps, weeds in the floors. From 0 to 1. */
  ruined?: number;
}
const RED_ROAD = ['7b4f42', '8d6455', '9c7262', 'ac8170', 'bb917e'], GREY_ROAD = ['5f5c63', '736f76', '87828a', '9a959b', 'aea8ac'], PALE_ROAD = ['8f8068', 'a3937a', 'b5a68c', 'c6b89e', 'd6cab2'];
export const STYLES: Record<number, Style> = {
  2: { wall: 'field', roof: 'slate', roofs: [0x7f93a6, 0x6d8296, 0x8b98a0], trim: 0x5b4a3c, shutter: 0x4d6b72, cloth: [0x4d7f8c, 0xe8dcc0], trees: 'mixed', road: GREY_ROAD, livery: 205, hens: 2, ducks: 4, rocks: 0.3 }, // Hidden Rock
  3: { wall: 'white', roof: 'tile', roofs: [0x4f86b8, 0x3f74a6, 0x5f97c4], trim: 0x8a6a4a, shutter: 0x2f6fa5, cloth: [0x2f6fa5, 0xf4efe2], trees: 'leafy', road: PALE_ROAD, livery: 212, hens: 2, ducks: 4, cats: 1 }, // Bay View
  4: { wall: 'timber', roof: 'thatch', roofs: [0xd8b25e], trim: 0x6b4529, shutter: 0x7d8b3a, cloth: [0xb5452f, 0xf0e2c0], trees: 'leafy', road: PALE_ROAD, livery: 90, hens: 6, cats: 1 }, // Folman
  5: { wall: 'sand', roof: 'tile', roofs: [0xc9713f, 0xbb6236, 0xd4824c], trim: 0x7a4a2c, shutter: 0x2f8076, cloth: [0xd07a2c, 0xf3e3bd], trees: 'leafy', road: PALE_ROAD, livery: 28, hens: 3, ducks: 2, cats: 1 }, // Ontaga
  6: { wall: 'log', roof: 'shingle', roofs: [0x7f8f5a, 0x6f8450, 0x8a8a58], trim: 0x5a3a22, shutter: 0x9c3f2c, cloth: [0x3f6b3a, 0xe6d9b4], trees: 'pine', road: GREY_ROAD, livery: 120, hens: 3, ducks: 4 }, // Crooked Pine
  7: { wall: 'brick', roof: 'tile', roofs: [0xb0604a, 0xa3543f, 0xbc7058], trim: 0x4d3426, shutter: 0x2e5a48, cloth: [0xa82c34, 0xf2e4c4], trees: 'leafy', road: RED_ROAD, livery: 350, hens: 1, cats: 2 }, // Santor
  8: { wall: 'stone', roof: 'slate', roofs: [0x8a7aa8, 0x7a6c98, 0x9688b0], trim: 0x54424c, shutter: 0x6a4a8c, cloth: [0x6a4a9c, 0xeee4d4], trees: 'mixed', road: GREY_ROAD, livery: 272, hens: 3, cats: 1 }, // Long View
  9: { wall: 'stone', roof: 'tile', roofs: [0x3f9a8a], trim: 0x6a4a34, shutter: 0x2f7f76, cloth: [0x1f8f80, 0xf4ecd6], trees: 'leafy', road: PALE_ROAD, livery: 172, hens: 2, cats: 2 }, // Lyton
  10: { wall: 'white', roof: 'tile', roofs: [0x3fa7a0, 0xd9785a, 0x4d92b8, 0xd8a04c], trim: 0x8c7a62, shutter: 0x2f8f94, cloth: [0xe0704c, 0xf8f0dc], trees: 'leafy', road: PALE_ROAD, livery: 188, ducks: 6, cats: 1 }, // Seacrest
  11: { wall: 'timber', roof: 'thatch', roofs: [0xd6ac58, 0xc89c4c], trim: 0x5b3a22, shutter: 0x4d7a3a, cloth: [0xc8932c, 0x5a7a34], trees: 'leafy', road: PALE_ROAD, livery: 48, hens: 5, ducks: 6, cats: 1 }, // Octapoint
  12: { wall: 'timber', roof: 'shingle', roofs: [0xa8504a, 0x96464a, 0x8c5650], trim: 0x3f2a22, shutter: 0x8c3a3a, cloth: [0x7c2f4a, 0xeedcc0], trees: 'pine', road: GREY_ROAD, livery: 325, hens: 3, cats: 1, rocks: 0.08 }, // Cramford
  // The Realm of Sorcerers, stranger and further from home
  17: { wall: 'stone', roof: 'slate', roofs: [0x9fb4c8, 0x8ca4bc], trim: 0x4a4e60, shutter: 0x5a7fa8, cloth: [0x4f7fb8, 0xf0f4f8], trees: 'pine', road: GREY_ROAD, livery: 222, rocks: 0.32, cats: 1, turf: ['4a6a66', '5e827a', '7a9c92', '98b6ac', 'bcd2ca'], leaf: [[2.6, 1.7, 7], [1.8, 1.4, 4.5]], drift: 'snow' }, // Slippery Rock: frost and boulders
  18: { wall: 'sand', roof: 'tile', roofs: [0xc65a8a, 0xb04c7c], trim: 0x5a3350, shutter: 0x7a3f8c, cloth: [0xc23f86, 0xf8e8c8], trees: 'leafy', road: PALE_ROAD, livery: 318, hens: 2, cats: 2, turf: ['4a5a2c', '667634', '86923e', 'a4aa50', 'c2c26c'], leaf: [[4, 1.1, 7], [1, 1, 1], [1.6, 1.1, 0.8]] }, // Lookout Point: Fab's town, dressed to be seen
  19: { wall: 'log', roof: 'thatch', roofs: [0xc89a4a, 0xb48840], trim: 0x4a3020, shutter: 0x5a7a30, cloth: [0x8a5a2a, 0xe8d8a8], trees: 'leafy', road: PALE_ROAD, livery: 72, hens: 4, ducks: 3, turf: ['2f5a2e', '3c6c34', '4d8040', '62964e', '7eae62'], leaf: [[0.6, 0.75, 0.8], [0.9, 0.9, 0.9]] }, // Big Oak: deep green wood
  20: { wall: 'field', roof: 'shingle', roofs: [0x5f8f86, 0x528078], trim: 0x3f3a34, shutter: 0x2f6a60, cloth: [0x2f7a6a, 0xe6e0c4], trees: 'mixed', road: GREY_ROAD, livery: 158, ducks: 7, hens: 2, turf: ['2f5548', '3c6856', '4e7e68', '66967c', '86b096'], sea: [[0.01, 0.09, 0.1], [0.02, 0.19, 0.18], [0.14, 0.46, 0.36], [0.78, 0.9, 0.82]], haze: 0.45 }, // Demph: fen and mist
  21: { wall: 'brick', roof: 'slate', roofs: [0x5c5a74, 0x4e4c66, 0x6a6684], trim: 0x2e2a36, shutter: 0x8a2f3a, cloth: [0x8a2432, 0xd8d0c8], trees: 'pine', road: GREY_ROAD, livery: 356, cats: 2, turf: ['3a4a34', '4a5a3e', '5e6e4a', '748258', '8e9a6c'] }, // Grissold: a walled ring of dark roofs
  22: { wall: 'white', roof: 'tile', roofs: [0xc8685c, 0xb85a54, 0xd47a68], trim: 0x7a5a48, shutter: 0x4a8a5a, cloth: [0xe07a9a, 0xfdf2ee], trees: 'leafy', road: PALE_ROAD, livery: 338, ducks: 6, hens: 2, leaf: [[6.4, 1.15, 7.5], [5.4, 0.8, 6.2], [7, 2.1, 10.5], [1, 1, 1]], drift: 'petals' }, // Orchard Lake: orchards in blossom
  23: { wall: 'timber', roof: 'shingle', roofs: [0x9a6a3c, 0x8a5c34], trim: 0x46301f, shutter: 0xa8562a, cloth: [0xc8642c, 0xf0e0bc], trees: 'leafy', road: GREY_ROAD, livery: 22, hens: 4, cats: 1, turf: ['5a5a2a', '72702e', '8c8638', 'a69c48', 'c0b262'], leaf: [[4.2, 0.8, 0.5], [3.6, 1.2, 0.5], [3.8, 0.35, 0.5], [2.4, 1.1, 0.6]], drift: 'leaves' }, // Brantown: always autumn
  24: { wall: 'sand', roof: 'tile', roofs: [0xa8482c, 0x983e28], trim: 0x4a2a1e, shutter: 0x6a3020, cloth: [0xd8582a, 0x3a2a26], trees: 'mixed', road: RED_ROAD, livery: 8, hens: 1, rocks: 0.15, turf: ['6a4a2a', '84602f', '9c7638', 'b48e48', 'ccaa62'], leaf: [[2.6, 0.9, 0.6], [1.8, 0.65, 0.8]], soot: 0xe8c8b0 }, // Burnside: scorched earth
};
for (const id of [10, 12]) STYLES[id + 100] = wrecked(STYLES[id]); // Seacrest and Cramford, lost
/** What Mantor leaves behind. The original redraws a lost town with cracked grey walls, dead grass and blood-red water. */
export function wrecked(s: Style): Style { return { ...s, ruined: 0.6, drift: 'ash', haze: 0.3, soot: 0x9a9294, hens: 0, ducks: 0, cats: 0, turf: ['3a2c20', '4e3a28', '644a30', '7c5e3a', '96764c'], leaf: [[1.5, 0.22, 1], [0.8, 0.13, 1], [2, 0.34, 1.4]], sea: [[0.09, 0.004, 0.008], [0.21, 0.012, 0.014], [0.4, 0.06, 0.04], [0.62, 0.3, 0.24]] }; }
export const styleOf = (id: number): Style => STYLES[id] ?? { ...STYLES[2], hens: 0, ducks: 0, cats: 0 };
