// What the towns' houses wear: the shape, colours and pattern of every roof, one line to a wing. They belong to the house and identify it, because no sign ever says what it is
// (docs/distinctives.md, 2; sources/art/descriptions/06-town-houses.md). Read off the original's roofs: the upper left plane is the bright one, the lower right in shade.
import { M } from './mason.ts';
export interface Wing { x: number; y: number; w: number; d: number; /** `hip`: four planes; `x`, `z`: two, by the way the ridge runs. */ shape: 'hip' | 'x' | 'z'; rise: number; /** Where the ridge lies across the wing, 0 to 1; the middle if not said. */ ridge?: number; /** It runs into another wing at this end, where that one's ridge is. */ joins?: 'n' | 'e' | 's' | 'w'; /** So much higher than the others, on a square tower of its own. */ lift?: number; /** Colours of the bright planes (north and west) and of the shaded ones (south and east), two to each. */ up: readonly [number, number]; down: readonly [number, number]; kind: number; kind2?: number }
export interface Roof { wings: readonly Wing[]; chimneys: readonly (readonly [number, number, number?])[] }
export interface Style { /** By the number of the tile its walls are drawn with: two colours and what they are made of. */ walls: Record<number, readonly [number, number, number]>; roofs: readonly Roof[] }
const YELLOW = 0xf0c552, ORANGE = 0xd8762f, BLUE = 0x2c3fc4, NAVY = 0x18236e, RUST = 0xb0552a, RED = 0x9a2a1c, OX = 0x5e1712, WHITE = 0xf0ead8, PURPLE = 0xa653bd, PLUM = 0x4e2160, CYAN = 0xaee6dc, STRAW = 0xe9c873, ASH = 0x9c958c, BLACK = 0x2a1f1a, GREY = 0x8a8792;
export const WALLS: Style['walls'] = { 169: [0x8e2c1e, 0x6f5f62, M.brick], 72: [0xf0dfae, 0xd8893f, M.ashlar], 168: [0x9c3526, 0x7a6a6c, M.brick], 47: [0xd27a30, 0x8f4a1c, M.brick], 165: [0x9a8f88, 0xb3764a, M.ashlar], 91: [0x8a1f18, 0x4a120f, M.brick], 177: [0x4a55a8, 0xb87848, M.brick], 167: [0x8d5fa0, 0xb0714a, M.brick], 164: [0x3f4fae, 0x9a7a62, M.brick], 78: [0x8f8b93, 0x4e4a55, M.ashlar], 79: [0xb9b5b8, 0x8d8a92, M.ashlar] };
export const STYLES: Record<number, Style> = {
  5: { walls: WALLS, roofs: [
    { wings: [{ x: 5, y: 4, w: 20, d: 10, shape: 'hip', rise: 3.1, up: [YELLOW, 0xe6a63c], down: [ORANGE, 0xc0601f], kind: M.tile }], chimneys: [[10.9, 9], [18.9, 9]] },
    { wings: [{ x: 5, y: 25, w: 21, d: 10, shape: 'hip', rise: 3.1, up: [BLUE, 0x3a55dd], down: [0x4a4fb4, RUST], kind: M.slate, kind2: M.chequer }], chimneys: [[6, 30], [16, 25.6, 0.7], [19, 34.2, 0.7]] },
    { wings: [{ x: 40, y: 4, w: 11, d: 6, shape: 'x', rise: 2.2, up: [YELLOW, 0xe6a63c], down: [RED, 0xc04a30], kind: M.tile }, { x: 40, y: 7, w: 7, d: 5, joins: 'n', shape: 'z', rise: 2.2, ridge: 0.57, up: [YELLOW, 0xe6a63c], down: [RED, 0xc04a30], kind: M.tile }], chimneys: [[48, 9.4, 0.7]] },
    { wings: [{ x: 57, y: 2, w: 8, d: 9, shape: 'z', rise: 2.5, up: [YELLOW, BLACK], down: [ORANGE, BLACK], kind: M.hatch }], chimneys: [] },
    { wings: [{ x: 35, y: 24, w: 14, d: 7, shape: 'x', rise: 2.3, up: [0xdcc046, 0x3a2f18], down: [RED, OX], kind: M.slats }, { x: 43, y: 21, w: 6, d: 6.5, joins: 's', shape: 'z', rise: 2.3, up: [0xdcc046, 0x3a2f18], down: [0xb99a34, 0x3a2f18], kind: M.slats }], chimneys: [[48, 26.4, 0.7]] },
    { wings: [{ x: 53, y: 27, w: 17, d: 8, shape: 'x', rise: 2.5, up: [WHITE, 0xd8b088], down: [PURPLE, PLUM], kind: M.slats }], chimneys: [[66, 34.6, 0.9]] },
    { wings: [{ x: 65, y: 15, w: 6, d: 5, shape: 'z', rise: 2.0, up: [GREY, 0x3e50b8], down: [BLUE, NAVY], kind: M.slate }, { x: 63, y: 18, w: 10, d: 5, shape: 'z', rise: 2.6, up: [GREY, 0x3e50b8], down: [BLUE, NAVY], kind: M.slate }], chimneys: [[71, 22.2, 0.7]] },
  ] },
  10: { walls: WALLS, roofs: [
    { wings: [{ x: 0, y: 0, w: 10, d: 12, shape: 'z', rise: 2.9, up: [YELLOW, 0x9a7a2a], down: [ORANGE, 0x8a4a20], kind: M.tile }], chimneys: [[8, 11.4, 0.7]] },
    { wings: [{ x: 18, y: 1, w: 10, d: 12, shape: 'z', rise: 2.8, up: [WHITE, GREY], down: [BLUE, NAVY], kind: M.slate }], chimneys: [[26, 2.2, 0.9]] },
    { wings: [{ x: 31, y: 0, w: 16, d: 10, shape: 'x', rise: 2.8, up: [0xdcc046, 0x3a2f18], down: [RED, OX], kind: M.slats }], chimneys: [[33, 9.4, 0.7]] },
    { wings: [{ x: 50, y: 4, w: 10, d: 11, shape: 'z', rise: 2.8, up: [WHITE, 0xe0a070], down: [PURPLE, PLUM], kind: M.chequer, kind2: M.slats }], chimneys: [[58, 13.8, 0.9]] },
    { wings: [{ x: 66, y: 4, w: 10, d: 11, shape: 'z', rise: 2.8, up: [0xb4ece2, 0x6aa8a0], down: [PURPLE, PLUM], kind: M.tile }], chimneys: [[73, 14.4, 0.7]] },
    { wings: [{ x: 3, y: 24, w: 12, d: 13, shape: 'z', rise: 3.1, up: [WHITE, GREY], down: [RED, GREY], kind: M.chequer }, { x: 10, y: 29, w: 13, d: 8, joins: 'w', shape: 'x', rise: 2.5, up: [WHITE, GREY], down: [RED, GREY], kind: M.chequer }, { x: 3, y: 24, w: 2, d: 2, shape: 'hip', rise: 1.3, lift: 1.5, up: [WHITE, WHITE], down: [GREY, 0x6d6a76], kind: M.slate }, { x: 13, y: 24, w: 2, d: 2, shape: 'hip', rise: 1.3, lift: 1.5, up: [WHITE, WHITE], down: [GREY, 0x6d6a76], kind: M.slate }, { x: 7, y: 23, w: 4, d: 4, shape: 'hip', rise: 2.3, lift: 2.2, up: [WHITE, WHITE], down: [GREY, 0x6d6a76], kind: M.slate }], chimneys: [] },
    { wings: [{ x: 68, y: 22, w: 10, d: 15, shape: 'hip', rise: 3.1, up: [YELLOW, 0xe6a63c], down: [ORANGE, 0xc0601f], kind: M.tile }], chimneys: [[75.6, 36.2, 0.7]] },
  ] },
  1: { walls: WALLS, roofs: [
    { wings: [{ x: 16, y: 4, w: 8, d: 9, shape: 'z', rise: 2.4, up: [YELLOW, ORANGE], down: [ORANGE, 0xc0601f], kind: M.tile }], chimneys: [] },
    { wings: [{ x: 37, y: 2, w: 12, d: 6, shape: 'hip', rise: 2.3, up: [BLUE, 0x3a55dd], down: [0x4a4fb4, RUST], kind: M.slate, kind2: M.chequer }], chimneys: [[47, 3.4, 0.7]] },
    { wings: [{ x: 55, y: 4, w: 17, d: 8, shape: 'x', rise: 2.5, up: [YELLOW, BLACK], down: [ORANGE, BLACK], kind: M.chequer }], chimneys: [[70, 10, 0.8]] },
    { wings: [{ x: 32, y: 12, w: 10, d: 10, shape: 'hip', rise: 3.4, up: [WHITE, 0xdcd4c4], down: [GREY, 0x6d6a76], kind: M.slate }, { x: 36, y: 20, w: 6, d: 5, shape: 'x', rise: 1.7, up: [WHITE, 0xdcd4c4], down: [WHITE, ASH], kind: M.slats }, { x: 35, y: 23, w: 7, d: 7, shape: 'hip', rise: 2.5, up: [WHITE, 0xdcd4c4], down: [GREY, 0x6d6a76], kind: M.slate }, { x: 42, y: 23, w: 7, d: 7, shape: 'hip', rise: 2.5, up: [WHITE, 0xdcd4c4], down: [GREY, 0x6d6a76], kind: M.slate }], chimneys: [] },
    { wings: [{ x: 13, y: 26, w: 10, d: 10, shape: 'x', rise: 2.7, up: [WHITE, ASH], down: [NAVY, BLUE], kind: M.slats }], chimneys: [[21, 34.6, 0.8]] },
    { wings: [{ x: 52, y: 30, w: 8, d: 8, shape: 'z', rise: 2.4, up: [CYAN, BLACK], down: [PURPLE, BLACK], kind: M.chequer }], chimneys: [] },
    { wings: [{ x: 64, y: 21, w: 11, d: 10, shape: 'x', rise: 2.7, up: [GREY, 0x3e50b8], down: [BLUE, NAVY], kind: M.slate }], chimneys: [[66, 29.4, 0.8]] },
  ] },
  2: { walls: WALLS, roofs: [
    { wings: [{ x: 13, y: 0, w: 15, d: 8, shape: 'x', rise: 2.5, up: [ORANGE, RED], down: [RED, 0xc05a2c], kind: M.chequer }], chimneys: [[13.6, 2.4, 0.8]] },
    { wings: [{ x: 29, y: 4, w: 22, d: 10, shape: 'x', rise: 2.4, up: [GREY, 0x9fc8c4], down: [0x7a7782, 0x8fb4b2], kind: M.slate }, { x: 41, y: 0, w: 10, d: 9, joins: 's', shape: 'z', rise: 2.2, up: [GREY, 0x9fc8c4], down: [0x7a7782, 0x8fb4b2], kind: M.slate }], chimneys: [] },
    { wings: [{ x: 62, y: 0, w: 17, d: 10, shape: 'x', rise: 2.8, up: [WHITE, ASH], down: [NAVY, BLUE], kind: M.slats }, { x: 68, y: 5, w: 10, d: 19, joins: 'n', shape: 'z', rise: 2.6, up: [STRAW, ASH], down: [OX, RED], kind: M.tile }], chimneys: [[62.6, 2.4, 0.8], [74, 22.6, 0.8]] },
    { wings: [{ x: 16, y: 8, w: 11, d: 11, shape: 'hip', rise: 3.1, up: [YELLOW, 0xe6a63c], down: [ORANGE, 0xc0601f], kind: M.tile }], chimneys: [[25.6, 12.4, 0.7]] },
    { wings: [{ x: 23, y: 19, w: 13, d: 13, shape: 'z', rise: 3, up: [GREY, 0x3e50b8], down: [BLUE, NAVY], kind: M.slate }], chimneys: [[31, 30.6, 0.8]] },
    { wings: [{ x: 5, y: 24, w: 17, d: 10, shape: 'x', rise: 2.8, up: [CYAN, 0xd8a078], down: [PURPLE, BLACK], kind: M.chequer }], chimneys: [[21, 29, 0.8]] },
    { wings: [{ x: 46, y: 16, w: 15, d: 15, shape: 'hip', rise: 4, up: [WHITE, 0xdcd4c4], down: [GREY, 0x6d6a76], kind: M.slate }], chimneys: [] },
  ] },
  3: { walls: WALLS, roofs: [
    { wings: [{ x: 13, y: 0, w: 14, d: 8, shape: 'x', rise: 2.5, up: [YELLOW, BLACK], down: [RED, GREY], kind: M.chequer }], chimneys: [[24, 6.8, 0.8]] },
    { wings: [{ x: 26, y: 17, w: 10, d: 9, shape: 'z', rise: 2.5, up: [CYAN, STRAW], down: [0x4a55b8, 0x34408f], kind: M.tile }], chimneys: [[28, 18.2, 0.8]] },
    { wings: [{ x: 3, y: 23, w: 10, d: 10, shape: 'z', rise: 2.7, up: [STRAW, 0xc89a4a], down: [RED, BLACK], kind: M.tile, kind2: M.chequer }], chimneys: [[8, 32.6, 0.7]] },
    { wings: [{ x: 32, y: 31, w: 14, d: 8, shape: 'x', rise: 2.5, up: [STRAW, 0xc89a4a], down: [RED, 0xc05a2c], kind: M.tile, kind2: M.chequer }], chimneys: [[43, 38, 0.7]] },
    { wings: [{ x: 49, y: 1, w: 10, d: 11, shape: 'z', rise: 3.2, up: [WHITE, 0xe2dccc], down: [GREY, 0x6d6a76], kind: M.slate }], chimneys: [] },
    { wings: [{ x: 65, y: 15, w: 14, d: 8, shape: 'x', rise: 2.5, up: [STRAW, ASH], down: [RED, GREY], kind: M.tile, kind2: M.chequer }], chimneys: [[67, 15.8, 0.7]] },
    { wings: [{ x: 56, y: 26, w: 14, d: 13, shape: 'z', rise: 3, up: [CYAN, STRAW], down: [0x4a55b8, 0x34408f], kind: M.tile }], chimneys: [[57, 37.6, 0.8]] },
  ] },
  6: { walls: WALLS, roofs: [
    { wings: [{ x: 23, y: 0, w: 15, d: 8, shape: 'x', rise: 2.5, up: [YELLOW, BLACK], down: [ORANGE, BLACK], kind: M.chequer }], chimneys: [[36.6, 1.4, 0.8]] },
    { wings: [{ x: 44, y: 6, w: 8, d: 10, shape: 'z', rise: 2.5, up: [WHITE, ASH], down: [GREY, BLACK], kind: M.hatch }], chimneys: [[46, 15, 0.7]] },
    { wings: [{ x: 69, y: 1, w: 10, d: 10, shape: 'z', rise: 2.6, up: [YELLOW, BLACK], down: [OX, BLACK], kind: M.slats }], chimneys: [[77.6, 10.2, 0.7]] },
    { wings: [{ x: 28, y: 14, w: 10, d: 9, shape: 'z', rise: 2.5, up: [STRAW, 0x7a4a20], down: [RED, ORANGE], kind: M.chequer, kind2: M.tile }], chimneys: [[36, 22, 0.7]] },
    { wings: [{ x: 5, y: 17, w: 12, d: 8, shape: 'x', rise: 2.5, up: [CYAN, 0xd8a078], down: [PURPLE, BLACK], kind: M.chequer }], chimneys: [[15, 24.2, 0.7]] },
    { wings: [{ x: 5, y: 31, w: 18, d: 7, shape: 'x', rise: 2.2, up: [YELLOW, 0xcdb06a], down: [ASH, STRAW], kind: M.tile }], chimneys: [[8, 37.2, 0.7], [20, 37.2, 0.7]] },
    { wings: [{ x: 41, y: 33, w: 18, d: 6, shape: 'x', rise: 2.1, up: [CYAN, 0x8fd0c8], down: [0x4a55b8, 0x34408f], kind: M.slate }, { x: 49, y: 30, w: 10, d: 6, joins: 's', shape: 'z', rise: 2, up: [CYAN, 0x8fd0c8], down: [CYAN, 0x7abdb6], kind: M.slate }], chimneys: [[56, 38.2, 0.7]] },
  ] },
  9: { walls: WALLS, roofs: [
    { wings: [{ x: 4, y: 4, w: 10, d: 10, shape: 'z', rise: 2.7, up: [YELLOW, BLACK], down: [OX, BLACK], kind: M.slats }], chimneys: [[12, 13.2, 0.8]] },
    { wings: [{ x: 42, y: 4, w: 18, d: 8, shape: 'hip', rise: 2.6, up: [BLUE, 0x3a55dd], down: [0x4a4fb4, RUST], kind: M.slate, kind2: M.chequer }], chimneys: [[54, 11, 0.7]] },
    { wings: [{ x: 63, y: 12, w: 12, d: 11, shape: 'z', rise: 2.8, up: [YELLOW, BLACK], down: [RED, ORANGE], kind: M.chequer }], chimneys: [[72, 12.8, 0.8]] },
    { wings: [{ x: 42, y: 20, w: 10, d: 16, shape: 'hip', rise: 3, up: [CYAN, STRAW], down: [GREY, 0x7a7782], kind: M.tile, kind2: M.slate }], chimneys: [[49, 34.6, 0.8]] },
  ] },
};
export const styled = (town: number) => town in STYLES;
