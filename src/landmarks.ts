// What stands on the open land in the 3D world: towns, cathedrals, the castle, the mouths of the dungeons and the
// Great Fortress, seen from outside, and the colours each land is built and lit in. The original gives each of them
// one or two map squares and a small picture; the buildings here are invented, and stand where it puts them.
import * as T from 'three';
import { clamp, hash } from './redraw.ts';
import { LANDS, TOWNS, type ENTRANCES } from './world.ts';
import { Mason, brick, loop, step, swatch, tiles, type Ink, type Stuff } from './mason.ts';
import type { Drift } from './weather3d.ts';

export const PLAIN = 0.42; // height of the plain above the sea
type Gate = (typeof ENTRANCES)[number]; type Mix = [number, number, number];
interface Inks { stone: string[]; plaster: string[]; roof: string[]; lead: string[]; wood: string[]; glass: [number, number]; cloth: number }
/** How a land looks: its rock and clay, the snow on its peaks (in shade and in light) and how high it starts, how strange its sea is, what its daylight is multiplied by, and what drifts in its air. */
interface Dress { rock: string[]; clay: string[]; frost: [Mix, Mix]; snow: number; tide: number; light: Mix; high: number; drift?: Drift; inks: Inks }
export const DRESS: Dress[] = [
  { rock: ['4a4652', '5d5964', '75707a', '908a90', 'aaa4a6'], clay: ['4a3226', '5c3e2c', '73503a', '8a6446', 'a37b58'], frost: [[0.42, 0.5, 0.64], [0.7, 0.74, 0.82]], snow: 1.98, tide: 0, light: [1, 1, 1], high: 1,
    inks: { stone: ['6b6570', '7f7883', '969099', 'aea7ae', 'c0b9bd'], plaster: ['b39b78', 'cbb48e', 'dcc8a4', 'ead9b8'], roof: ['7a2a22', '96382b', 'b54c36', 'cc6748'], lead: ['2f4552', '3e5a69', '527686', '6b92a0'], wood: ['3e2616', '57371f', '714a2c', '87603a'], glass: [0x2b2634, 0xffa642], cloth: 0xc8322a } },
  { rock: ['2c283c', '3f3a52', '57516a', '716a84', '8d859e'], clay: ['241f30', '342c42', '483f56', '60556c', '786b82'], frost: [[0.3, 0.27, 0.56], [0.66, 0.62, 0.88]], snow: 2.62, tide: 1, light: [0.98, 0.93, 1.07], high: 1.16, drift: 'motes',
    inks: { stone: ['4a4660', '5d5874', '746e8a', '8d86a0', 'a49cb2'], plaster: ['8a8496', 'a49daf', 'beb7c6', 'd6d0da'], roof: ['1c3e48', '295662', '3b727c', '579298'], lead: ['362a50', '4a3a66', '624f80', '80699c'], wood: ['231a24', '35272f', '4a383c', '62504e'], glass: [0x2b2634, 0xffb45a], cloth: 0x7a4ac8 } },
];
const strata = (r: string[], k: number, sx: number, sy: number): Ink => (x, y) => step(r, clamp(0.5 + (loop(x, y, 96, sx, sy, k) - 0.5) * 1.15 + (loop(x, y, 96, 5, 3, k + 1) - 0.5) * 0.7), x, y);
export const soils = (land: number) => ({ rock: swatch(96, strata(DRESS[land].rock, 220, 9, 17)), clay: swatch(96, strata(DRESS[land].clay, 224, 7, 22)) });
/** The big places need more room than their squares on the map, so nothing grows close behind them. */
export const crowded = (i: number, j: number, gates: Gate[]) => gates.some((e) => (e.id === 28 || !TOWNS[e.id]) && i >= e.x - 1 && i <= e.x + e.w && j >= e.y - 2 && j <= e.y + e.h);

// ---- the buildings -----------------------------------------------------------------------------------
function raise(e: Gate, b: Mason) {
  const y = PLAIN, x = e.x, z = e.y, r = (k: number) => hash(e.id * 17, k, 210);
  if (!TOWNS[e.id].kind) {
    for (const [i, hx, hz] of [[0, 0.22, 0.2], [1, 0.62, 0.12], [2, 1.2, 0.14], [3, 1.52, 0.26], [4, 0.3, 0.52], [5, 1.32, 0.52]] as const) { const w = 0.27 + r(i) * 0.08, h = 0.3 + r(i + 9) * 0.14 + (hz < 0.3 ? 0.12 : 0), d = 0.24; b.box('plaster', x + hx, y, z + hz, w, h, d, null); b.gable(r(i + 20) > 0.25 ? 'roof' : 'lead', 'plaster', x + hx, y + h, z + hz, w, d, 0.17 + r(i + 30) * 0.05, r(i + 40) > 0.6 ? 'z' : 'x'); b.pane(x + hx + 0.05, y + h - 0.13, z + hz + d); b.pane(x + hx + w - 0.11, y + h - 0.13, z + hz + d); }
    b.tower(x + 1, y, z + 0.42, 0.13, 0.78, 0.42); b.box('stone', x + 0.06, y - 0.1, z + 0.84, 1.88, 0.36, 0.1); b.box('stone', x + 0.06, y - 0.1, z + 0.06, 0.09, 0.36, 0.82); b.box('stone', x + 1.85, y - 0.1, z + 0.06, 0.09, 0.36, 0.82); b.box('stone', x + 0.06, y - 0.1, z + 0.04, 1.88, 0.36, 0.08); b.teeth(x + 0.06, y + 0.26, z + 0.04, 1.88, 0.9);
    for (const [i, j] of [[0.1, 0.9], [1.9, 0.9], [0.1, 0.08], [1.9, 0.08]]) b.tower(x + i, y - 0.1, z + j, 0.12, 0.54, 0.3); b.box('stone', x + 0.82, y - 0.1, z + 0.8, 0.36, 0.5, 0.18); b.teeth(x + 0.82, y + 0.4, z + 0.8, 0.36, 0.18); b.door(x + 0.91, y - 0.02, z + 0.98, 0.18, 0.27);
  } else if (TOWNS[e.id].kind === 'cathedral') {
    b.box('stone', x + 0.55, y, z + 0.2, 0.9, 0.85, 1.5, null); b.gable('lead', 'stone', x + 0.55, y + 0.85, z + 0.2, 0.9, 1.5, 0.5, 'z'); for (const s of [0.25, 1.45]) { b.box('stone', x + s, y, z + 0.35, 0.3, 0.45, 1.25, 'lead'); } b.box('stone', x + 0.3, y, z + 0.6, 1.4, 0.8, 0.45, null); b.gable('lead', 'stone', x + 0.3, y + 0.8, z + 0.6, 1.4, 0.45, 0.4, 'x');
    for (const s of [0.3, 1.32]) { b.box('stone', x + s, y, z + 1.42, 0.38, 1.3, 0.38); b.teeth(x + s, y + 1.3, z + 1.42, 0.38, 0.38); b.spire('lead', x + s + 0.19, y + 1.3, z + 1.61, 0.22, 0.75, 4); for (const h of [0.45, 0.95]) b.pane(x + s + 0.13, y + h, z + 1.8, 0.12, 0.22); }
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832, c = ((i + 1) / 8) * 6.2832, Z = z + 1.708; b.face('glass', [[x + 1, y + 0.92, Z], [x + 1 + Math.cos(a) * 0.17, y + 0.92 + Math.sin(a) * 0.17, Z], [x + 1 + Math.cos(c) * 0.17, y + 0.92 + Math.sin(c) * 0.17, Z]], [0, 0, 1], [[0, 0], [1, 0], [1, 1]]); } b.door(x + 0.84, y, z + 1.7, 0.32, 0.46);
  } else {
    b.box('stone', x + 0.5, y, z + 0.3, 1, 1.05, 0.8); b.teeth(x + 0.5, y + 1.05, z + 0.3, 1, 0.8); for (const [i, j, h] of [[0.5, 0.3, 1.35], [1.5, 0.3, 1.35], [0.5, 1.1, 1.25], [1.5, 1.1, 1.25]]) b.tower(x + i, y, z + j, 0.17, h, 0.5); b.tower(x + 1, y + 1, z + 0.6, 0.2, 0.55, 0.55); for (let i = 0; i < 4; i++) b.pane(x + 0.7 + i * 0.18, y + 0.75, z + 1.1, 0.08, 0.14);
    b.box('stone', x + 0.08, y, z + 1.72, 1.84, 0.46, 0.14); b.box('stone', x + 0.08, y, z + 0.1, 0.12, 0.46, 1.7); b.box('stone', x + 1.8, y, z + 0.1, 0.12, 0.46, 1.7); b.box('stone', x + 0.08, y, z + 0.06, 1.84, 0.46, 0.12); b.teeth(x + 0.08, y + 0.46, z + 0.06, 1.84, 1.8); for (const [i, j] of [[0.14, 1.8], [1.86, 1.8], [0.14, 0.12], [1.86, 0.12]]) b.tower(x + i, y, z + j, 0.16, 0.72, 0.4);
    b.box('stone', x + 0.74, y, z + 1.62, 0.52, 0.68, 0.28); b.teeth(x + 0.74, y + 0.68, z + 1.62, 0.52, 0.28); b.door(x + 0.86, y, z + 1.9, 0.28, 0.4); for (const i of [0.5, 1.5]) { b.box('wood', x + i - 0.01, y + 1.7, z + 1.1, 0.02, 0.3, 0.02); b.face('cloth', [[x + i, y + 2, z + 1.11], [x + i + 0.22, y + 1.93, z + 1.11], [x + i, y + 1.86, z + 1.11]], [0, 0, 1], [[0, 0], [1, 0], [1, 1]]); b.face('cloth', [[x + i, y + 2, z + 1.11], [x + i + 0.22, y + 1.93, z + 1.11], [x + i, y + 1.86, z + 1.11]], [0, 0, -1], [[0, 0], [1, 0], [1, 1]]); }
  }
}

/** The mouth of a dungeon: a stone porch in the side of a crag, with a fire on each side. */
function mouth(e: Gate, b: Mason, crag: Mason) {
  const y = PLAIN, x = e.x, z = e.y; for (const [i, j, r, h, n] of [[1, -0.35, 0.95, 2, 7], [0.3, -0.05, 0.6, 1.25, 6], [1.72, -0.1, 0.62, 1.45, 6], [1.35, -0.6, 0.8, 1.6, 5]]) crag.spire('stone', x + i, y - 0.25, z + j, r, h, n);
  for (const s of [0.46, 1.28]) { b.box('stone', x + s, y, z + 0.3, 0.26, 0.98, 0.6); b.box('stone', x + s - 0.04, y, z + 0.28, 0.34, 0.14, 0.66); } b.box('stone', x + 0.36, y + 0.98, z + 0.26, 1.28, 0.2, 0.62); b.box('stone', x + 0.62, y + 1.18, z + 0.36, 0.76, 0.14, 0.4); b.box('stone', x + 0.9, y + 1.32, z + 0.4, 0.2, 0.22, 0.26); b.box('stone', x + 0.5, y - 0.06, z + 0.86, 1, 0.1, 0.22); b.box('stone', x + 0.6, y - 0.06, z + 1.02, 0.8, 0.07, 0.18);
  crag.face('wood', [[x + 0.72, y + 0.04, z + 0.86], [x + 1.28, y + 0.04, z + 0.86], [x + 1.28, y + 0.7, z + 0.86], [x + 1.14, y + 0.94, z + 0.86], [x + 0.86, y + 0.94, z + 0.86], [x + 0.72, y + 0.7, z + 0.86]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [1, 1], [0, 1], [0, 1]]); for (const s of [0.88, 1.05]) crag.face('glass', [[x + s, y + 0.46, z + 0.87], [x + s + 0.07, y + 0.44, z + 0.87], [x + s + 0.07, y + 0.49, z + 0.87]], [0, 0, 1], [[0, 0], [1, 0], [1, 1]]);
  for (const s of [0.24, 1.76]) { b.drum('stone', x + s, y, z + 0.92, 0.09, 0.36, 6); b.box('stone', x + s - 0.13, y + 0.36, z + 0.79, 0.26, 0.06, 0.26); crag.spire('glass', x + s, y + 0.42, z + 0.92, 0.1, 0.32, 5); crag.spire('glass', x + s + 0.05, y + 0.42, z + 0.95, 0.06, 0.2, 5); }
}
/** The Great Fortress. It rises a square further back than its gate, higher than anything else in either land. */
function fortress(e: Gate, b: Mason) {
  const y = PLAIN, x = e.x, z = e.y; for (const s of [0.02, 1.24]) b.box('stone', x + s, y - 0.1, z + 0.72, 0.74, 0.76, 0.17); for (const s of [0.02, 1.83]) b.box('stone', x + s, y - 0.1, z - 0.9, 0.15, 0.76, 1.7); b.box('stone', x + 0.02, y - 0.1, z - 0.98, 1.96, 0.76, 0.15); b.teeth(x + 0.02, y + 0.66, z - 0.98, 1.96, 1.87);
  b.box('stone', x + 0.68, y, z + 0.6, 0.64, 1.04, 0.38); b.teeth(x + 0.68, y + 1.04, z + 0.6, 0.64, 0.38); b.door(x + 0.83, y, z + 0.98, 0.34, 0.56); for (const s of [0.64, 1.36]) b.tower(x + s, y - 0.1, z + 0.88, 0.14, 1.36, 0.72); b.pane(x + 0.95, y + 0.74, z + 0.98, 0.1, 0.16);
  for (const [i, j] of [[0.08, 0.8], [1.92, 0.8], [0.08, -0.9], [1.92, -0.9]]) b.tower(x + i, y - 0.1, z + j, 0.18, 1.14, 0.82, 'lead');
  b.box('stone', x + 0.4, y, z - 0.74, 1.2, 1.62, 1); b.teeth(x + 0.4, y + 1.62, z - 0.74, 1.2, 1); b.box('stone', x + 0.6, y + 1.62, z - 0.6, 0.8, 0.86, 0.72); b.teeth(x + 0.6, y + 2.48, z - 0.6, 0.8, 0.72);
  for (const [i, j, h] of [[0.4, -0.72, 2.1], [1.6, -0.72, 2.3], [0.4, 0.26, 1.95], [1.6, 0.26, 1.95]]) b.tower(x + i, y, z + j, 0.14, h, 0.72, 'lead'); for (const s of [0.6, 1.4]) b.tower(x + s, y + 1.62, z + 0.12, 0.1, 1.02, 0.56); b.tower(x + 1, y + 2.4, z - 0.24, 0.22, 0.92, 1.25);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) b.pane(x + 0.58 + i * 0.25, y + 0.62 + j * 0.32, z + 0.26, 0.08, 0.17); for (let i = 0; i < 3; i++) b.pane(x + 0.74 + i * 0.22, y + 1.92, z + 0.12, 0.08, 0.24);
}
function shaped(b: Mason, inks: Inks, rough: boolean, group: T.Group, lit: T.MeshLambertMaterial[]) {
  const ink = (m: Stuff): T.Texture | null => m === 'stone' ? swatch(rough ? 96 : 48, rough ? strata(inks.stone, 226, 9, 15) : brick(inks.stone, 8, 4, 230)) : m === 'plaster' ? swatch(48, (x, y) => step(inks.plaster, clamp(0.55 + (loop(x, y, 48, 9, 7, 231) - 0.5) * 0.9 - (x % 24 < 2 || y % 24 < 2 ? 0.5 : 0)), x, y)) : m === 'roof' ? swatch(48, tiles(inks.roof, 232)) : m === 'lead' ? swatch(48, tiles(inks.lead, 233)) : m === 'wood' && !rough ? swatch(48, (x, y) => step(inks.wood, clamp(0.5 - (x % 6 === 0 ? 0.4 : 0) + (loop(x, y, 48, 3, 19, 234) - 0.5) * 0.7), x, y)) : null;
  for (const [m, o] of b.parts) {
    for (let i = 1; i < o.p.length; i += 3) o.p[i] = PLAIN + (o.p[i] - PLAIN) * 0.84; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(o.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(o.u, 2));
    const map = ink(m), mat = new T.MeshLambertMaterial(map ? { map } : m === 'glass' ? { color: inks.glass[0], emissive: inks.glass[1] } : { color: m === 'wood' ? 0x040306 : inks.cloth }); if (m === 'glass') lit.push(mat); const mesh = new T.Mesh(g, mat); mesh.castShadow = m !== 'glass'; mesh.receiveShadow = true; group.add(mesh);
  }
}
/** Everything built on one land. `lit` are the windows, which glow after dark; `fires` burn by day as well. */
export function landmarks(land: number): { group: T.Group; lit: T.MeshLambertMaterial[]; fires: T.MeshLambertMaterial[] } {
  const group = new T.Group(), lit: T.MeshLambertMaterial[] = [], fires: T.MeshLambertMaterial[] = [], d = DRESS[land], plain = new Mason(), crag = new Mason(), dark = new Mason();
  for (const e of LANDS[land].gates) if (!TOWNS[e.id]) mouth(e, plain, crag); else if (TOWNS[e.id].kind === 'fortress') fortress(e, dark); else raise(e, plain);
  shaped(plain, d.inks, false, group, lit); shaped(crag, { ...d.inks, stone: d.rock, glass: [0x40180a, 0xff7a22] }, true, group, fires); shaped(dark, { ...d.inks, stone: ['1c1926', '2a2636', '3b364a', '4f4960', '675f78'], roof: ['2a1220', '431b2c', '61283c', '843c50'], lead: ['221a34', '332648', '4a375f', '654e7c'], glass: [0x2a0a10, 0xff3a1c], cloth: 0x8a1420 }, false, group, fires);
  return { group, lit, fires };
}
