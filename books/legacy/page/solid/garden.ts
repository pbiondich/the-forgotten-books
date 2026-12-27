// What grows about the houses and in the meadows: grass in one flat green with tufts of a second one, clipped hedges in the leaves of the trees, and flowers drawn as flat
// pictures of a few dots, on bare earth, as the original has them (data/pictures/places). Wind moves the tufts by one dot, and never the light on the lawn.
import * as T from 'three';
import { dotted, glsl, hash, paint } from './kit.ts';

/** Grass at a spot: hard-edged tufts of five dots by three, thicker here and thinner there. */
export const turf = (green: number, light: number, dark: number) => `vec3 turf(vec2 p, float time) { vec2 d = floor(p * 30.); vec3 c = ${glsl(paint(green))}; float lush = .16 + .62 * smoothstep(.3, .75, noise2(p * .19 + 3.));
  for (int k = 0; k < 2; k++) { vec2 s = k == 0 ? vec2(13., 9.) : vec2(19., 15.), q = d + float(k) * vec2(5., 3.); q.x += floor(q.y / s.y) * 6.; vec2 i = floor(q / s); if (hash2(i + float(k) * 31.) > lush) continue;
    vec2 o = floor(vec2(hash2(i + 7.), hash2(i + 13.)) * (s - vec2(6., 4.))), l = q - i * s - o; float wind = step(.56, noise2(i * s * .008 + vec2(-time * .55, time * .16))); if (l.y < 1.) l.x -= wind;
    if (l.y >= 0. && l.y < 3. && l.x >= 0. && l.x < 5. && (l.y < 1. ? mod(l.x, 2.) < 1. : l.y < 2. || (l.x > .5 && l.x < 3.5))) c = l.y < 2. ? ${glsl(paint(light))} : ${glsl(paint(dark))}; }
  return c; }`;

const PETALS = ['#f8f2e6', '#f6d346', '#ef7a2c', '#e25cd2'], HEARTS = ['#f0b82e', '#c8641e', '#8e2410', '#f8e27a'], CELL = 16;
/** Four kinds, five to seven dots across, in clumps of two or three with their leaves. */
const KINDS = [['..#..', '.###.', '##o##', '.###.', '..#..'], ['.#.#.#.', '#######', '.##o##.', '#######', '.#.#.#.'], ['#.#.#', '#####', '#####', '.###.'], ['.##.', '#oo#', '#oo#', '.##.']];
function sheet() {
  const c = document.createElement('canvas'); c.width = CELL * 8; c.height = CELL; const g = c.getContext('2d')!, dot = (x: number, y: number, i: string) => { g.fillStyle = i; g.fillRect(x, y, 1, 1); };
  for (let n = 0; n < 8; n++) { const k = n & 3, heads = n < 4 ? [[4, 2], [11, 5], [6, 8]] : [[3, 5], [9, 2]]; // stems and leaves first, then the heads over them
    for (const [x, y] of heads) { for (let j = y + 3; j < CELL; j++) dot(n * CELL + x, j, j & 1 ? '#1f7a2c' : '#2f9c38'); for (const [a, b] of [[-1, 12], [-2, 11], [1, 13], [2, 12], [1, 10], [-1, 14], [2, 14]]) dot(n * CELL + x + a, b, b & 1 ? '#3fb648' : '#17602a'); }
    for (const [x, y] of heads) { const s = KINDS[k], w = s[0].length, x0 = n * CELL + x - (w >> 1); s.forEach((r, j) => [...r].forEach((q, i) => { if (q !== '.') { const X = Math.max(n * CELL, Math.min(n * CELL + CELL - 1, x0 + i)); dot(X, y + j - 1 < 0 ? 0 : y + j - 1, q === 'o' ? HEARTS[k] : PETALS[k]); } })); } }
  return dotted(new T.CanvasTexture(c));
}
/** Beds of flowers, a few clumps to a square. They face whoever looks, which never changes, and take the light the ground has. */
export function flowers(cells: readonly (readonly [number, number])[], tilt: number): T.InstancedMesh | null {
  if (!cells.length) return null; const s = CELL / 32, g = new T.PlaneGeometry(s, s).translate(0, s / 2, 0).rotateX(tilt - Math.PI / 2 + 0.25), n = g.getAttribute('normal') as T.BufferAttribute; for (let i = 0; i < 4; i++) n.setXYZ(i, -0.3, 0.9, 0.2); const each = 6, kind = new Float32Array(cells.length * each), m = new T.MeshLambertMaterial({ map: sheet(), alphaTest: 0.5, side: T.DoubleSide });
  m.onBeforeCompile = (p) => { p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nattribute float kind;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vec2((vMapUv.x + kind) / 8., vMapUv.y);'); p.fragmentShader = p.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); }; m.customProgramCacheKey = () => 'flowers';
  const q = new T.InstancedMesh(g, m, cells.length * each), M = new T.Matrix4(); cells.forEach(([x, y], c) => { for (let i = 0; i < each; i++) { const n = c * each + i; M.makeScale(hash(x * 3 + i, y, 61) > 0.5 ? 1 : -1, 1, 1); M.setPosition(Math.round((x + 0.17 + (i % 3) * 0.33 + (hash(x, y * 5 + i, 62) - 0.5) * 0.2) * 36) / 36, 0.01, y + 0.34 + Math.floor(i / 3) * 0.48 + (hash(x * 5 + i, y, 63) - 0.5) * 0.2); q.setMatrixAt(n, M); kind[n] = Math.floor(hash(Math.floor((x + i * 0.5) / 2), y >> 1, 64) * 2.2 + hash(x * 7 + i, y * 3, 65) * 2) % 4 + (hash(x, y + i * 9, 66) > 0.5 ? 4 : 0); } });
  g.setAttribute('kind', new T.InstancedBufferAttribute(kind, 1)); q.receiveShadow = true; q.frustumCulled = false; return q;
}
