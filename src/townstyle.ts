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
  7: { wall: 'brick', roof: 'tile', roofs: [0xb84a34, 0xa84030, 0xc65a3e], trim: 0x4d3426, shutter: 0x2e5a48, cloth: [0xa82c34, 0xf2e4c4], trees: 'leafy', road: RED_ROAD, livery: 350, hens: 1, cats: 2 }, // Santor
  8: { wall: 'stone', roof: 'slate', roofs: [0x8a7aa8, 0x7a6c98, 0x9688b0], trim: 0x54424c, shutter: 0x6a4a8c, cloth: [0x6a4a9c, 0xeee4d4], trees: 'mixed', road: GREY_ROAD, livery: 272, hens: 3, cats: 1 }, // Long View
  9: { wall: 'stone', roof: 'tile', roofs: [0x3f9a8a], trim: 0x6a4a34, shutter: 0x2f7f76, cloth: [0x1f8f80, 0xf4ecd6], trees: 'leafy', road: PALE_ROAD, livery: 172, hens: 2, cats: 2 }, // Lyton
  10: { wall: 'white', roof: 'tile', roofs: [0x3fa7a0, 0xd9785a, 0x4d92b8, 0xd8a04c], trim: 0x8c7a62, shutter: 0x2f8f94, cloth: [0xe0704c, 0xf8f0dc], trees: 'leafy', road: PALE_ROAD, livery: 188, ducks: 6, cats: 1 }, // Seacrest
  11: { wall: 'timber', roof: 'thatch', roofs: [0xd6ac58, 0xc89c4c], trim: 0x5b3a22, shutter: 0x4d7a3a, cloth: [0xc8932c, 0x5a7a34], trees: 'leafy', road: PALE_ROAD, livery: 48, hens: 5, ducks: 6, cats: 1 }, // Octapoint
  12: { wall: 'timber', roof: 'shingle', roofs: [0xa8504a, 0x96464a, 0x8c5650], trim: 0x3f2a22, shutter: 0x8c3a3a, cloth: [0x7c2f4a, 0xeedcc0], trees: 'pine', road: GREY_ROAD, livery: 325, hens: 3, cats: 1, rocks: 0.08 }, // Cramford
};
export const styleOf = (id: number): Style => STYLES[id] ?? { ...STYLES[2], hens: 0, ducks: 0, cats: 0 };
