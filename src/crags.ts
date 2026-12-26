// The lie of the mountains, and the shader that makes stone of them. The map says which squares are mountain; where the
// summits stand among them, and how the ridges run down, is invented.
import { A, amount, clamp, hash, noise } from './redraw.ts';
import { MOUNTAIN } from './rules.ts';
import { ENTRANCES, LAND } from './world.ts';
import { DRESS, crowded } from './landmarks.ts';
import { NOISE } from './mason.ts';

interface Peak { x: number; z: number; r: number; h: number; k: number; /** How many spurs run down from it, which way they point and how far they stand out. */ n: number; t: number; s: number; /** A lesser point beside it. */ twin?: Peak }
const RANGES = new Map<number, Peak[]>() /* for the land the hero is in */, SUMMITS = new Map<number, Peak | null>(), hill = (i: number, j: number) => amount(MOUNTAIN, (i + 0.5) * A, (j + 0.5) * A) > 0.99;
export const forget = () => { RANGES.clear(); SUMMITS.clear(); };
/** Rock that stands before a gate is held down, so that the gate can be seen over it: how much of its height it keeps. */
export function held(a: number, b: number) { if (crowded(a, b - 1, ENTRANCES) || crowded(a, b - 2, ENTRANCES)) return 0.42; for (const e of ENTRANCES) if (a >= e.x && a < e.x + e.w && b >= e.y + e.h && b < e.y + e.h + 3) return [0.42, 0.56, 0.78][b - e.y - e.h]; return 1; }
/** The summit on one mountain square. One in five or so lords it over its neighbours; the rest are shoulders and foothills. */
function summitOn(a: number, b: number): Peak | null {
  const key = (b + 9) * 999 + a, had = SUMMITS.get(key); if (had !== undefined) return had; let out: Peak | null = null;
  if (hill(a, b)) {
    let n = 0, chief = true; const own = hash(a, b, 255); for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) if (hill(a + p, b + q)) { n++; if ((p || q) && Math.abs(p) + Math.abs(q) < 3 && hash(a + p, b + q, 255) > own) chief = false; }
    let back = 0; while (back < 4 && hill(a, b - 1 - back)) back++; // open ground close behind must not be hidden by a great peak
    const big = clamp((n - 2) / 17), great = chief && n > 11, r1 = hash(a, b, 253), h1 = hash(a, b, 254), keep = held(a, b), high = great ? Math.min(1.5 + back * 0.6, 2.5 + h1 * 0.95) : (0.6 + big * 0.5) * (0.62 + h1 * 0.76);
    out = { x: a + 0.5 + (hash(a, b, 250) - 0.5) * 0.5, z: b + 0.5 + (hash(a, b, 251) - 0.5) * 0.5, r: great ? 1.75 + r1 * 0.55 : 0.66 + big * 0.5 + r1 * 0.3, h: high * DRESS[LAND].high * keep, k: great ? 1.3 + h1 * 0.2 : 1.08 + big * 0.2, n: great ? 5 : 3 + Math.floor(hash(a, b, 256) * 3), t: hash(a, b, 252) * 6.28, s: great ? 0.4 : 0.32 };
    if (n < 6) { const t = hash(a, b, 257) * 6.28, far = 0.3 + hash(a, b, 258) * 0.14; if (keep < 0.5) { out.h *= 0.58; out.z = Math.max(out.z, b + 0.62); } else out.h *= 1.18; out.r *= 0.86; out.twin = { ...out, x: out.x + Math.cos(t) * far, z: out.z + Math.sin(t) * far * 0.7, r: out.r * 0.72, h: out.h * (0.42 + h1 * 0.26), t: out.t + 2, twin: undefined }; } // a rock by itself is a cluster, not a cone
  }
  SUMMITS.set(key, out); return out;
}
/** The peaks that can reach a tile. */
export function peaks(i: number, j: number): Peak[] {
  const key = (j + 9) * 999 + i, had = RANGES.get(key); if (had) return had; const out: Peak[] = []; for (let b = j - 2; b <= j + 2; b++) for (let a = i - 2; a <= i + 2; a++) { const p = summitOn(a, b); if (p) { out.push(p); if (p.twin) out.push(p.twin); } } RANGES.set(key, out); return out;
}
/** How high the rock stands at a spot, and how near that is to the top of its peak, 0 to 1. */
export function rise(near: Peak[], x: number, z: number): [number, number] {
  const u = x + (noise(x / 0.55, z / 0.55, 203) - 0.5) * 0.34, v = z + (noise(x / 0.55, z / 0.55, 207) - 0.5) * 0.34; let top = 0, next = 0, tall = 1;
  for (const q of near) { const dx = u - q.x, dz = v - q.z, d = Math.hypot(dx, dz); if (d > q.r * 1.3) continue; const a = Math.atan2(dz, dx), spur = Math.abs(Math.sin((a * q.n) / 2 + q.t + d * 0.6)), away = (d / q.r) * (0.86 + q.s * 2 * (1 - spur) * Math.min(1, (d / q.r) * 2.4)); if (away >= 1) continue; const up = q.h * Math.pow(1 - away, q.k); if (up > top) { next = top; top = up; tall = q.h; } else if (up > next) next = up; }
  const ridge = 1 - Math.abs(noise(x / 0.42, z / 0.42, 206) - 0.5) * 2, fine = 1 - Math.abs(noise(x / 0.2, z / 0.2, 204) - 0.5) * 2; return [(top + next * 0.12) * (0.84 + ridge * 0.24) + (ridge * 0.1 + fine * 0.06) * Math.min(1, top * 1.6), top / tall];
}

/** The ground of the open country. Needs `vCrag` (how far up the rock: -1 well away, 0 at its foot), `vTip` (how near a summit), `vAt`, `vUp`. */
export const GROUND_HEAD = `varying float vCrag, vTip, vBog; varying vec3 vAt, vUp; uniform vec3 rock[4], clay[4], frost[2]; uniform float snowline, time, snow; uniform vec3 pool; uniform vec4 arena; uniform float night; vec3 lean = vec3(0.); float gleam = 0., pond = 0.; ${NOISE}
/** Stone breaks into faces. For a spot: which way its face leans (x, y), how near its edge is, and a number of its own. */
vec4 faces(vec2 p) { vec2 id = floor(p), f = fract(p); float a = 9., b = 9.; vec2 own = vec2(0.), at = vec2(0.); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j), c = id + g, o = g + vec2(hash2(c), hash2(c + 17.3)) - f; float d = dot(o, o); if (d < a) { b = a; a = d; own = c; at = o; } else if (d < b) b = d; } float e = sqrt(b) - sqrt(a); return vec4(hash2(own + 5.1) - .5 - at.x * .45, hash2(own + 9.7) - .5 - at.y * .3, e, hash2(own + 2.9)); }
vec3 shade4(vec3 r[4], float t) { t = clamp(t, 0., .999) * 3.; return t < 1. ? mix(r[0], r[1], t) : t < 2. ? mix(r[1], r[2], t - 1.) : mix(r[2], r[3], t - 2.); }`;
export const GROUND = `#include <map_fragment>
  { vec3 n = normalize(vUp); bool east = abs(n.x) > abs(n.z) * 1.15; vec2 w = floor(vAt.xz * 48.) / 48., side = (floor((east ? vAt.zy : vAt.xy) * 40.) + .5) / 40.; float stony = step(-.02, vCrag), steep = 1. - n.y;
    float shaky = noise2(w * 9.) - .5, brow = (.385 + shaky * .07 + (hash2(floor(w * 24.)) - .5) * .05) * smoothstep(.06, .42, n.z), bank = (1. - stony) * step(.3, steep + shaky * .16) * step(.1, n.z) * step(-.02, vAt.y) * step(vAt.y, brow), wall = max(bank, step(.05 + shaky * .1, vCrag)), foot = smoothstep(-.9, .04, vCrag);
    vec3 grass = diffuseColor.rgb; if (vBog > .5 && distance(grass, pool) >= .035) grass = mix(grass, vec3(.068, .076, .028) * (.8 + .4 * noise2(w * 14.)), .62 * smoothstep(.5, .62, vBog)); grass *= 1. - .42 * foot * foot; 
    if (wall > .5) {
      float s = stony > .5 ? 1. : 1.5; vec2 q = side * s; q += vec2(noise2(q * 2.1), noise2(q * 2.1 + 7.)) * .3; q.x += q.y * .22; vec4 A = faces(q * vec2(2.7, 1.55)), B = faces(q * vec2(6.6, 4.1) + 11.); vec3 along = east ? vec3(0., 0., 1.) : vec3(1., 0., 0.);
      lean = along * (A.x * 1.05 + B.x * .55) + vec3(0., 1., 0.) * (A.y * .7 + B.y * .5); float g = .5 + (A.w - .5) * .34 + (B.w - .5) * .3 + (noise2(side * vec2(9., 3.)) - .5) * .3 - smoothstep(.09, .0, A.z) * .3 - smoothstep(.07, .0, B.z) * .14;
      float high = smoothstep(0., 1.4, vCrag); vec3 stone;
      if (stony > .5) { stone = shade4(rock, g * .86 - .04 + high * .1 + (noise2(w * 1.3) - .5) * .3); stone = mix(stone, stone * vec3(1.12, .98, .82), smoothstep(.45, .8, noise2(vAt.xz * .8 + 3.)) * .7); stone *= .62 + .38 * smoothstep(0., .5, vCrag);
        float moss = smoothstep(.55, .85, n.y + (g - .5) * .5) * smoothstep(.75, .1, vCrag + shaky * .5); stone = mix(stone, grass * .7, moss * .85); }
      else { float bed = side.y * 11. + noise2(side * vec2(1.7, 3.)) * 1.6, seam = fract(bed); // earth laid down in beds, some hard and pale, some soft
        stone = shade4(clay, g * .7 + .02 + smoothstep(.0, .4, vAt.y) * .2 + (hash2(vec2(floor(bed), 3.)) - .5) * .36); stone *= 1. - .34 * smoothstep(.2, .05, seam); lean.y += smoothstep(.35, .0, seam) * .5 - smoothstep(.75, 1., seam) * .25;
        stone *= mix(.42, 1., smoothstep(.0, .1, vAt.y + shaky * .05)); float under = brow - vAt.y; // the turf hangs over the edge, and shades what is below it
        stone *= mix(.5, 1., smoothstep(.03, .13, under)); if (under < .025 + .07 * pow(hash2(vec2(floor(side.x * 40.), 4.)), 2.)) { stone = grass * (.62 + .3 * hash2(floor(side * 40.))); lean *= .2; } }
      diffuseColor.rgb = stone; }
    else if (distance(grass, pool) < .035) { vec2 p = w * vec2(1.3, 3.1); float a = noise2(p * 2.3 + time * .16), b = noise2(p * 5.1 - time * .21); diffuseColor.rgb = pool * .55; pond = smoothstep(.52, .8, a * .6 + b * .4) * .55 + .1; }
    else { float soak = smoothstep(.02, .42, vBog + shaky * .3) * (1. - smoothstep(.6, .75, vBog)); diffuseColor.rgb = mix(grass, grass * vec3(.6, .62, .5) + vec3(.012, .012, .002), soak); if (vBog > .16 && vBog < .55 && noise2(w * 3.4 + 20.) + vBog * .8 + shaky * .3 > 1.02) { diffuseColor.rgb = pool * .4; pond = .3 + .3 * noise2(w * 3. + time * .1); } if (hash2(floor(vAt.xz * 22.)) > 1. - .07 * foot * foot) diffuseColor.rgb = rock[2] * .8;
      float damp = smoothstep(.16, .03, vAt.y + shaky * .05); diffuseColor.rgb *= 1. - .42 * damp; gleam = damp; } // sand the sea has just left
    if (arena.w > 0. && wall < .5) { // a stage for a fight: the grass is worn through where they circle, and darkens towards us
      vec2 o = vAt.xz - arena.xy; float worn = 1. - smoothstep(.35, 1., length(vec2(o.x / (arena.z * .82), (o.y - .25) / 1.05)) + (noise2(w * 1.7 + 9.) - .5) * .55 + (noise2(w * 6.) - .5) * .4 + shaky * .12); vec3 earth = mix(clay[1], clay[3], .35 + noise2(w * 11.) * .5); if (hash2(floor(vAt.xz * 24.)) > .965) earth = rock[3] * .9;
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, earth * 1.15, .85), smoothstep(.12, .5, worn)); diffuseColor.rgb *= 1. - .45 * smoothstep(1.2, 3.6, o.y); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.5, .86, 1.25), night * .75); }
    if (snow > .02 && wall < .5 && pond < .01) { // new snow, thick in the open and thin round the roots of the grass
      float deep = noise2(w * .7 + 5.) * .5 + noise2(w * 2.3 + 1.) * .3 + noise2(w * 8.) * .12 + noise2(w * 21.) * .08, lie = smoothstep(1.02 - snow * .95, 1.16 - snow * .95, deep + smoothstep(.75, 1., foot) * .08) * smoothstep(.1, .22, vAt.y + shaky * .1);
      float roll = noise2(w * 1.6 + 3.) * .6 + noise2(w * 4.7) * .4, near = noise2(w * 1.6 + vec2(3.05, 2.93)) * .6 + noise2(w * 4.7 + vec2(.12, -.16)) * .4; lean += vec3(.7, 0., .9) * (roll - near) * lie * 4.;
      diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(.11, .12, .045), snow * .55), mix(vec3(.4, .49, .64), vec3(.6, .66, .76), smoothstep(.0, .75, lie)) * (.94 + .06 * step(.5, hash2(floor(vAt.xz * 48.)))), smoothstep(.02, .35, lie)); }
    if (stony > .5) { float lie = min(vAt.y - snowline, (vTip - .6) * 1.7) + (n.y - .55) * .9 + (noise2(w * 5.) - .5) * .3 + (noise2(side * vec2(13., 3.)) - .5) * .34; if (snow > .02) lie = max(lie, (n.y - 1.02 + snow * .42) * 1.3 + (noise2(w * 5.) - .5) * .4 + (noise2(w * 17.) - .5) * .16); if (lie > 0.) { diffuseColor.rgb = mix(frost[0], frost[1], smoothstep(.0, .24, lie)); lean *= .22; } } }`;
/** Turns the stone's grain into light and shade. */
export const GROUND_LEAN = `#include <normal_fragment_maps>\nnormal = normalize(normal + mat3(viewMatrix) * lean);`;
export const GROUND_GLOW = `#include <emissivemap_fragment>\n#if NUM_HEMI_LIGHTS > 0\ntotalEmissiveRadiance += hemisphereLights[0].skyColor * pond * vec3(.3, .4, .42);\n#endif`; // the sky lies on the pools of the swamp
