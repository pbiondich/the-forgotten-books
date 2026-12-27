// The Galactic Museum, solid: the vaulted corridors of the original's map in hand-made brick, torches that light what is round them, a black polished floor
// that holds the light of both, and the display cases, each a standing sheet of dancing light in the colour of its coin (docs/distinctives.md, 1).
//
// One square is 2 units wide; north is -z. The light of torches and cases is worked out once for every corner of the building, with walls in its way
// (`bake`), so a hundred torches cost a phone nothing; what moves is their flicker and how brightly each case burns.
import * as T from 'three';
import type { Arts } from '../art.ts';
import { glassOf, letters, TITLES } from '../corridor.ts';
import { Screen } from '../screen.ts';
import type { State } from '../../src/state.ts';
import type { Seen } from '../seen.ts';
import { Build, clamp, dotted, ease, hash, lerp, NOISE, paint, type V3 } from './kit.ts';
import { GLASS } from './colours.ts';
import { ACROSS, DOWN, isOpen, plan, route, WAYS, type Plan, type Side } from './museum-plan.ts';
import { pictureOf } from './pictures.ts';

const SPRING = 1.34, RISE = 0.52, CROWN = SPRING + RISE; /** The hole a case fills: half its width, its foot and its head. */ const HOLE = { w: 0.7, lo: 0.535, hi: 1.282 }, GATE = { w: 0.56, side: 0.98, top: 1.46 };
export const EYE = 1.0;
export const GROUND = 10, SLIME = 11, WOOD = 12, IRON = 13;
export const BRICK = 0, RIB = 1, FLOOR = 2, BRONZE = 3, GOLD = 4, SLATE = 5, DARK = 6, GLOW = 7, THREAD = 8, SIGN = 9;
const arch = (s: number) => SPRING + RISE * Math.sqrt(Math.max(0, 1 - s * s));
/** How long the curve of the vault is from its foot to a place `s` from the middle, stretched a hair to come out in whole courses of brick (17). */
const BEND = (() => { const n = 200, out = [0]; for (let i = 1; i <= n; i++) { const a = ((i - 1) / n) * 1.5708, c = (i / n) * 1.5708; out.push(out[i - 1] + Math.hypot(Math.cos(a) - Math.cos(c), RISE * (Math.sin(c) - Math.sin(a)))); } const k = ((4 / 56) * 17) / out[n]; return out.map((v) => v * k); })(), bend = (s: number) => { const t = (Math.acos(clamp(s)) / 1.5708) * 200, i = Math.min(199, Math.floor(t)); return lerp(BEND[i], BEND[i + 1], t - i); };
export const middle = (x: number, y: number): [number, number] => [x * 2 + 1, y * 2 + 1];
/** What a press on the picture may mean. */
export interface Aim { x: number; y: number; /** The wall's face that was pressed, if it was a wall. */ way: number | null; on: Side['on'] | 'floor' }

// ---- the brick, painted once -----------------------------------------------------------------------------------
/** What walls are laid in: six tones from dark to light, the mortar, how many courses to four units, how long a stone is, and whether it is below ground, where no light is but the hero's own. */
export interface Stone { tones: readonly number[]; ash: number; rows: number; long: number; below?: boolean }
const BRICKS: Stone = { tones: [0x4a1712, 0x6b2318, 0x86321f, 0xa24a26, 0xb9622f, 0xc77a3e], ash: 0x3d3431, rows: 56, long: 25.6 };
/** The flat grey in which sight ends below. */ export const GREY = [0.042, 0.042, 0.046] as const;
/** 1024 by 512 dots for 8 units by 4: four squares of the museum before it comes round again. Colour, and beside it which way each dot leans. */
function brickwork(o: Stone): { skin: T.DataTexture; lean: T.DataTexture } {
  const W = 1024, H = 512, rows = o.rows, long = o.long, course = H / rows, h = new Float32Array(W * H), c = new Uint8Array(W * H * 4), l = new Uint8Array(W * H * 4), wrap = (v: number, n: number) => ((v % n) + n) % n;
  /** Soft noise that joins up with itself, worked out once for each size. */ const field = (s: number, k: number) => { const w = W / s, q = H / s, at = new Float32Array(w * q); for (let j = 0; j < q; j++) for (let i = 0; i < w; i++) at[j * w + i] = hash(i, j, k); return (x: number, y: number) => { const u = x / s, v = y / s, a = Math.floor(u), b = Math.floor(v), f = u - a, g = v - b, F = f * f * (3 - 2 * f), G = g * g * (3 - 2 * g), a1 = (a + 1) % w, b1 = (b + 1) % q; return lerp(lerp(at[b * w + a], at[b * w + a1], F), lerp(at[b1 * w + a], at[b1 * w + a1], F), G); }; };
  const sagF = field(64, 1), chewF = field(8, 5), fineF = field(2, 6), bigF = field(256, 8), sootF = field(64, 9), midF = field(16, 12), tones = o.tones.map(paint), ash = paint(o.ash), glaze = paint(0x1c1218), light = (v: number) => Math.round(255 * clamp(v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const Y = y + (sagF(x, y) - 0.5) * 2.6, row = wrap(Math.floor(Y / course), rows), fy = Y - Math.floor(Y / course) * course, X = wrap(x + (row % 2) * (long / 2) + (hash(row, 7, 2) - 0.5) * 9, W), i = Math.floor(X / long), fx = X - i * long, id = hash(i, row, 3), id2 = hash(i, row, 4), id3 = hash(i, row, 13), shrink = id3 * 0.9;
    const chew = (chewF(x, y) - 0.5) * 2.2, edge = Math.min(fx, long - fx, fy, course - fy) + chew * 0.6 - shrink, on = clamp((edge - 0.55) / 1.5), grain = fineF(x, y) * 0.55 + hash(x, y, 7) * 0.45, mid = midF(x, y), pit = mid > 0.8 && id > 0.5 ? 0.3 : 0;
    h[y * W + x] = on * (0.62 + id2 * 0.38 - pit) + grain * 0.14 * on; const t = clamp(0.05 + id * 0.66 + (bigF(x, y) - 0.5) * 0.6 + (mid - 0.5) * 0.3 + (grain - 0.5) * 0.2) * 4.999, k = Math.floor(t), f = Math.floor((t - k) * 4) / 4, black = id2 > 0.962, dim = 0.74 + sootF(x, y) * 0.42;
    for (let q = 0; q < 3; q++) { const brick = black ? glaze[q] * (0.7 + grain) : lerp(tones[k][q], tones[Math.min(5, k + 1)][q], f) * (1 - pit); c[(y * W + x) * 4 + q] = light(lerp(ash[q] * (0.4 + grain * 0.6), brick * dim, on)); } c[(y * W + x) * 4 + 3] = black ? 90 : 255;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const at = (i: number, j: number) => h[wrap(y + j, H) * W + wrap(x + i, W)], o = (y * W + x) * 4; l[o] = clamp(0.5 + (at(-1, 0) - at(1, 0)) * 0.42) * 255; l[o + 1] = clamp(0.5 + (at(0, -1) - at(0, 1)) * 0.42) * 255; l[o + 2] = at(0, 0) * 200; l[o + 3] = 255; }
  const make = (d: Uint8Array, colour: boolean) => { const t = new T.DataTexture(d, W, H, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.NearestFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (colour) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; }; return { skin: make(c, true), lean: make(l, false) };
}

// ---- the building's one material -----------------------------------------------------------------------------------
const FLICKER = `float flicker(float who, float t) { float a = noise2(vec2(t * 2.6 + who * 37., who * 11.)), b = noise2(vec2(t * 7.5 + who * 19., 4.)); return .8 + .26 * a + .1 * b; }`;
const WALL_V = `attribute vec4 make; attribute vec2 run; attribute vec4 fire; attribute vec4 cold; attribute float who; uniform vec3 glow[18]; uniform float time; varying vec4 vMake, vFire; varying vec2 vRun; varying vec3 vP, vN, vCold; varying float vFar, vBeat; ${NOISE} ${FLICKER}
void main() { vMake = make; vBeat = flicker(who, time); vRun = run; vFire = fire; vP = position; vN = normal; int d = int(cold.y + .5), e = int(cold.w + .5); vCold = glow[d] * cold.x + glow[e] * cold.z; vec4 v = viewMatrix * vec4(position, 1.); vFar = -v.z; gl_Position = projectionMatrix * v; }`;
const WALL_F = `uniform sampler2D skin, lean, mirror; uniform float time, dim, wet, held, below; uniform vec3 grey; uniform vec2 size; uniform vec3 me, fog, glow[18]; varying vec4 vMake, vFire; varying vec2 vRun; varying vec3 vP, vN, vCold; varying float vFar, vBeat; ${NOISE}
vec3 three(vec3 a, vec3 b, vec3 c, float t) { return t < .5 ? mix(a, b, t * 2.) : mix(b, c, t * 2. - 1.); }
float grain(vec2 q, float k) { return noise2(q * .06 + k) * .45 + noise2(q * .17 + k * 3.) * .3 + noise2(q * .5 + k * 5.) * .25; }
void main() {
  float kind = floor(vMake.x + .5), seed = vMake.y, open = vMake.w; if (wet < .5 && kind > 1.5 && kind < 2.5) discard; // the room upside down is drawn from under its floor
  vec3 n = normalize(vN), an = abs(n), eye = normalize(cameraPosition - vP), albedo, own = vec3(0.); float shine = 0., tight = 18.;
  vec2 on = an.y > .7 ? vP.xz : an.x > an.z ? vP.zy : vP.xy, q = floor(on * 64.); float g = grain(q, seed), gx = grain(q + vec2(1., 0.), seed), gy = grain(q + vec2(0., 1.), seed);
  vec3 e1 = an.y > .7 ? vec3(1., 0., 0.) : an.x > an.z ? vec3(0., 0., 1.) : vec3(1., 0., 0.), e2 = an.y > .7 ? vec3(0., 0., 1.) : vec3(0., 1., 0.);
  if (kind < .5) { // brick: the picture carries it, and which way each dot leans
    float side = below < .5 ? 0. : an.x > an.z ? sign(vN.x) : 2. * sign(vN.z); vec2 laid = vRun + vec2(an.y < .02 ? side * 1.7 : 0., 0.), grown = floor(vRun * 40.) + vec2(side * 212., 0.); /* below, no wall is the mirror of the one across from it */ vec4 b = texture2D(skin, laid / vec2(8., 4.)); albedo = b.rgb * 1.5; vec2 l = texture2D(lean, laid / vec2(8., 4.)).xy - .5; vec3 along = an.y > .3 || an.x < .5 ? vec3(1., 0., 0.) : vec3(0., 0., 1.); if (an.x > .5 || (an.y > .3 && an.x > an.z)) along = vec3(0., 0., 1.); vec3 up = normalize(cross(n, along)); if (up.y < 0. && an.y < .7) up = -up;
    float soft = exp(-vFar * .09); n = normalize(n + (along * l.x + up * l.y) * 1.9 * soft); shine = b.a < .8 ? .16 : .04; albedo *= mix(1., .32 + .68 * open, .9);
    float smoke = vMake.z; albedo *= mix(.24, 1., smoke); if (below > .5) { vec2 w = grown / 40.; float m = noise2(w * 1.3 + 3.) * .5 + noise2(w * 4.1) * .32 + hash2(grown) * .18 + (.42 - vP.y) * .1; if (m > .6) { albedo = mix(vec3(.008, .055, .022), vec3(.03, .19, .055), step(.68, m) * .7 + hash2(grown + 9.) * .3); n = normalize(vN); shine = .1; } }
  } else if (kind < 1.5) { float stone = floor(vRun.x / .17), joint = vRun.x > 0. ? step(fract(vRun.x / .17), .07) : 0.; albedo = three(vec3(.2, .185, .18), vec3(.36, .335, .32), vec3(.55, .52, .49), clamp(g * .9 + (hash2(vec2(stone, seed)) - .5) * .35, 0., 1.)) * vMake.z * (1. - joint * .62); shine = .12; albedo *= .3 + .7 * open; }
  else if (kind < 2.5) { albedo = vec3(.012, .011, .013) * (.6 + g); }
  else if (kind < 3.5) { float ver = smoothstep(.34, .6, g + (hash2(q + 3.) - .5) * .12); albedo = mix(vec3(.16, .085, .035), vec3(.09, .3, .4), ver) * vMake.z; n = normalize(n - (e1 * (gx - g) + e2 * (gy - g)) * .8); shine = mix(.9, .3, ver); tight = 26.; albedo *= .35 + .65 * open; }
  else if (kind < 4.5) { albedo = vec3(.62, .36, .085) * (.55 + g * .8) * vMake.z; shine = 1.3; tight = 34.; }
  else if (kind < 5.5) { albedo = vec3(.05, .052, .062) * (.7 + g * .7); shine = .55; tight = 22.; n = normalize(n - (e1 * (gx - g) + e2 * (gy - g)) * .35); albedo *= .4 + .6 * open; }
  else if (kind < 6.5) { albedo = vec3(.02, .013, .011) * open; }
  else if (kind < 7.5) { int d = int(seed + .5); albedo = vec3(0.); own = glow[d] * vMake.z; }
  else if (kind < 8.5) { albedo = vec3(0.); own = vec3(1., .66, .2) * vMake.z * held * (.8 + .2 * sin(time * 1.7)); }
  else if (kind < 9.5) { albedo = vec3(.014, .01, .009); shine = .3; }
  else if (kind < 10.5) { vec2 k = floor(vP.xz * 26.); float r_ = hash2(k), big = noise2(vP.xz * 2.3); albedo = vec3(.03, .028, .032) * (.6 + g * .8 + big * .5); if (r_ > .965) albedo = vec3(.2, .03, .02); else if (r_ > .93) albedo = vec3(.12, .11, .12); shine = .25 * smoothstep(.55, .75, big); }
  else if (kind < 11.5) { vec2 c_ = vP.xz - floor(vP.xz / 2.) * 2. - 1., k_ = floor(vP.xz * 30.) / 30.; float e_ = .95 - length(c_) * 1.05 + (noise2(k_ * 2.7 + 4.) - .5) * 1.1 + (noise2(k_ * 8.) - .5) * .35; if (e_ < .4) discard; g = clamp((e_ - .4) * 2.2 + (hash2(k_ * 30.) - .5) * .3, 0., 1.); if (e_ < .46) g = 0.; albedo = mix(vec3(.01, .07, .025), vec3(.07, .34, .09), floor(g * 4.) / 3.) * vMake.z; shine = .8; tight = 30.; }
  else if (kind < 12.5) { vec2 k = q; albedo = mix(vec3(.11, .014, .012), vec3(.24, .04, .028), g) * vMake.z * (mod(k.y, 14.) < 1. ? .35 : 1.); shine = .2; }
  else { albedo = vec3(.05, .08, .26) * (.6 + g * .8) * vMake.z; shine = .9; tight = 28.; }
  // the light: fire that flickers, the cold light of the cases, and a little that goes with whoever walks here
  vec3 toward = vFire.xyz; float sure = length(toward), beat = vBeat, strong = vFire.w; if (sure > .001) toward /= sure;
  float facing = mix(.55, max(dot(n, toward), 0.) * 1.12 + .06, clamp(sure, 0., 1.)); vec3 fire = mix(vec3(1.35, .54, .17), vec3(1.7, .93, .42), smoothstep(.15, 1.6, strong)) * strong * beat * dim; vec3 light = fire * facing; vec3 half_ = normalize(toward + eye); vec3 gleam = fire * pow(max(dot(n, half_), 0.), tight) * sure;
  vec3 pale = mix(albedo, vec3(dot(albedo, vec3(.4, .5, .1))) * 1.35, .5) * vCold * .85; if (below > .5 && kind > .5 && kind < 1.5) albedo *= vec3(.32, .36, .5) * .16; vec3 mine = me - vP; float near = length(mine); light += below > .5 ? vec3(1.2, 1.02, .84) * 1.08 * (.3 + .7 * max(dot(n, mine / near), 0.)) / (1. + near * near * .16) * (.94 + .06 * sin(time * 9.) * sin(time * 5.3)) : vec3(.52, .36, .27) * .3 * (.35 + .65 * max(dot(n, mine / near), 0.)) / (1. + near * near * .3); light += vec3(.085, .055, .056) * open;
  vec3 col = (albedo * light + pale) * 1.25 + gleam * shine * .5 + vCold * shine * .25 * pow(1. - abs(dot(n, eye)), 2.) + own;
  if (kind > 1.5 && kind < 2.5) { // black stone, polished: slabs with a hair of a joint, and everything above lying in it upside down
    vec2 s = vP.xz, tile = floor(s * vec2(1., 1.)), f = fract(s); float jog = (hash2(tile) - .5) * .02, joint = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)); float seam = smoothstep(.006, .018, joint); vec2 slope = (vec2(hash2(tile + 5.), hash2(tile + 9.)) - .5) * .014 + (vec2(noise2(s * 9.), noise2(s * 9. + 40.)) - .5) * .006;
    float cosine = max(eye.y, 0.), fres = .3 + .7 * pow(1. - cosine, 2.6); vec2 at = gl_FragCoord.xy / size + slope * vec2(1., 2.); float blur = clamp(1.2 + jog * 8. + noise2(s * 3.) * 1.3, 0., 4.); vec3 back = vec3(0.); for (int i = 0; i < 5; i++) { float k = float(i) - 2.; back += textureLod(mirror, at + vec2(0., k * .0065 * (1. + blur * .5)), blur).rgb * (i == 2 ? .3 : .175); }
    float worn = noise2(s * 1.4 + 7.) * .5 + noise2(s * 5.) * .3; col += back * fres * (.95 - worn * .5) * seam * wet; col += fire * .02 * (1. - seam) + vCold * (.045 + .05 * worn) * seam; float speck = step(.9975, hash2(floor(s * 56.))); col += speck * light * .035; }
  if (below > .5) { gl_FragColor = vec4(mix(col, grey, smoothstep(5.4, 9.8, vFar)), 1.); return; }
  if (kind < 7.) col *= mix(.3, 1., smoothstep(.5, 2.5, vFar)); // what is right beside you is darkest: the light is always ahead
  float haze = 1. - exp(-max(vFar - 1.5, 0.) * .085); col = mix(col, fog * (.4 + dim * .6), haze);
  gl_FragColor = vec4(col, 1.); }`;

// ---- fire -----------------------------------------------------------------------------------------------------------
const FLAME_V = `attribute vec4 at; attribute vec2 corner; varying vec2 vC; varying float vWho, vFar; uniform float time; uniform vec2 grow; void main() { vec4 v = viewMatrix * vec4(at.xyz, 1.); vec2 side = normalize(vec2(viewMatrix[0][0], viewMatrix[2][0])); vC = corner; vWho = at.w; vec3 w = at.xyz + vec3(side.x, 0., side.y) * corner.x * grow.x + vec3(0., 1., 0.) * corner.y * grow.y; v = viewMatrix * vec4(w, 1.); vFar = -v.z; gl_Position = projectionMatrix * v; }`;
/** Straw-yellow with a white heart, in dots, wandering between three attitudes: leaning left, leaning right, and upright, as the original's three pictures. */
const FLAME_F = `varying vec2 vC; varying float vWho, vFar; uniform float time, dim; ${NOISE} void main() {
  vec2 p = vec2((floor(vC.x * 13.) + .5) / 13., (floor(vC.y * 24.) + .5) / 24.); float t = time * .9 + vWho * 50., pose = sin(t * 1.3 + sin(t * .7) * 2.) * .75 + (noise2(vec2(t * 2.2, vWho * 9.)) - .5) * .8, y = p.y;
  float x = p.x - pose * y * y * .42 - sin(y * 9. - time * 9. + vWho * 30.) * .06 * y; float wide = .5 * pow(max(1. - y, 0.), .75) * smoothstep(-.12, .2, y) * (1. + (noise2(vec2(vWho * 7. + x * 3., y * 5. - time * 4.6)) - .5) * .9);
  float body = wide - abs(x); if (body < .02) discard; float heart = smoothstep(.06, .24, body - y * .11); vec3 c = mix(vec3(2.1, .92, .13), vec3(2.6, 1.75, .5), smoothstep(.02, .14, body)); c = mix(c, vec3(3.6, 3.2, 2.2), heart); if (y > .72) c *= .8; gl_FragColor = vec4(c * dim, 1.); }`;
const HALO_F = `varying vec2 vC; varying float vWho, vFar; uniform float time, dim; ${NOISE} ${FLICKER} void main() { float r = length(vC * vec2(1., 2.) - vec2(0., 1.)); float k = pow(max(1. - r, 0.), 2.6) * flicker(vWho, time) * dim * smoothstep(.3, 1.4, vFar); gl_FragColor = vec4(vec3(1., .47, .14) * k * .34, 1.); }`;

// ---- the glass of a case ------------------------------------------------------------------------------------------
const GLASS_V = 'varying vec2 vU; varying vec3 vW; varying float vFar; void main() { vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vec4 v = viewMatrix * w; vFar = -v.z; gl_Position = projectionMatrix * v; }';
/** A sheet of light, grained like frost: short dashes in rows, as the original's flecks, each dancing in its own time while slow clouds drift through them. Drawn together (`open`) they are the picture. */
const GLASS_F = `varying vec2 vU; varying vec3 vW; varying float vFar; uniform sampler2D picture; uniform vec3 tint; uniform float time, open, level, near, seed; ${NOISE}
void main() {
  vec2 dot_ = vec2(60., 64.), d = floor(vU * dot_), f = fract(vU * dot_); float weave = mod(d.y, 2.); vec2 e = vec2(floor((d.x + weave) * .5), d.y); float h = hash2(e + seed * 13.), k = hash2(e + 31. + seed);
  vec2 mid = vU - .5; float gather = near * .55, drift = noise2(vU * vec2(5., 3.) + vec2(time * .16, -time * .1) + seed * 5.) * .65 + noise2(vU * vec2(13., 8.) - vec2(time * .27, time * .12)) * .35; float swarm = length(mid * vec2(1.6, 1.)) - (.33 + .05 * sin(time * .9 + seed)); // as you come near they begin to crowd round something
  float twinkle = pow(.5 + .5 * sin(time * (3.2 + h * 5.5) + k * 50.), 2.2), keep = smoothstep(.3, .72, drift + (h - .5) * .5 + gather * (.22 - smoothstep(0., .25, abs(swarm)) * .3)); float breath = .82 + .18 * sin(time * 1.05 + seed * 2.); float fleck = twinkle * keep * breath * (.55 + .45 * smoothstep(0., .1, min(f.y, 1. - f.y)));
  vec3 back = tint * (.035 + .05 * drift) * breath, col = back + tint * fleck * 1.35 + mix(tint, vec3(1.), .5) * pow(fleck, 5.) * .9; col *= level;
  if (open > 0.) { vec2 p = (floor(vU * vec2(120., 64.)) + .5) / vec2(120., 64.); float when = length(mid * vec2(1.7, 1.)) * .45 + h * .35, r = smoothstep(when, when + .2, open); vec2 stray = (vec2(k, h) - .5) * (1. - r) * .5; vec3 pic = texture2D(picture, p + stray).rgb; vec3 soft = vec3(0.); for (int i = 0; i < 8; i++) { float a = float(i) * .7854; soft += texture2D(picture, clamp(vU + vec2(cos(a) * .022, sin(a) * .04), .005, .995)).rgb; } soft *= .125; vec2 g = fract(vU * vec2(120., 64.)); float fine = clamp(1.6 - fwidth(vU.y) * 64. * 3., 0., 1.), gap = 1. - fine * (.34 * smoothstep(.62, .9, abs(g.y - .5) * 2.) + .1 * smoothstep(.7, .95, abs(g.x - .5) * 2.)); float grey = dot(pic, vec3(.3, .6, .1)); pic = mix(vec3(grey), pic, .88) * vec3(1.03, 1., .95) * .98 * gap + soft * .22 + tint * fleck * .1 * near; pic = pic * (1. + .4 * (1. - r)) + tint * (1. - r) * .5; float edge = min(min(vU.x, 1. - vU.x) * 1.87, min(vU.y, 1. - vU.y)); pic *= .16 + .84 * smoothstep(0., .11, edge); pic *= breath * .12 + .9; col = mix(col, pic, r); }
  gl_FragColor = vec4(col, 1.); }`;

interface Case { d: number; side: Side; mesh: T.Mesh; u: Record<string, T.IUniform>; sign: T.Mesh; su: Record<string, T.IUniform>; shown: string; colour: V3; level: number; open: number }

export class Museum3D {
  readonly scene = new T.Scene(); readonly eye = new T.PerspectiveCamera(64, 1, 0.05, 60);
  protected a: Arts; protected wall: T.ShaderMaterial; protected flame: T.ShaderMaterial; protected halo: T.ShaderMaterial; protected built: Uint8Array | null = null; protected body = new T.Group(); protected cases: Case[] = []; protected plan: Plan = { rooms: [], sides: [] };
  protected glow = Array.from({ length: 18 }, () => new T.Vector3()); protected mirror = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter }); protected under = new T.PerspectiveCamera(); protected dust: T.Points; protected pick = new T.Raycaster();
  /** Where the hero is seen to be, and how he has turned; how far he is looking about without turning. */ at = { x: 7, z: 3, yaw: 0 }; look = { yaw: 0, pitch: 0 }; protected lean = 0; protected stride = 0; protected back = 0.52; /** How far he has gone into a picture that is a way out, 0 to 1. */ through = 0; /** How long it takes, in seconds: long the first time, short when one knows it. */ takes = 0.9; protected dim = 1;
  constructor(a: Arts, stone: Stone = BRICKS) {
    this.a = a; const { skin, lean } = brickwork(stone), u = { below: { value: stone.below ? 1 : 0 }, grey: { value: new T.Vector3(...GREY) }, skin: { value: skin }, lean: { value: lean }, mirror: { value: this.mirror.texture }, time: { value: 0 }, dim: { value: 1 }, wet: { value: 1 }, held: { value: 0.6 }, size: { value: new T.Vector2(1, 1) }, me: { value: new T.Vector3() }, fog: { value: new T.Vector3(0.016, 0.0065, 0.006) }, glow: { value: this.glow } };
    this.wall = new T.ShaderMaterial({ uniforms: u, vertexShader: WALL_V, fragmentShader: WALL_F, side: T.DoubleSide }); this.flame = new T.ShaderMaterial({ uniforms: { time: u.time, dim: u.dim, grow: { value: new T.Vector2(0.13, 0.3) } }, vertexShader: FLAME_V, fragmentShader: FLAME_F, side: T.DoubleSide });
    this.halo = new T.ShaderMaterial({ uniforms: { time: u.time, dim: u.dim, grow: { value: new T.Vector2(0.62, 1.24) } }, vertexShader: FLAME_V, fragmentShader: HALO_F, side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
    this.scene.background = new T.Color(0.01, 0.004, 0.004); this.scene.add(this.body); this.eye.rotation.order = 'YXZ'; this.under.matrixAutoUpdate = false; this.under.matrixWorldAutoUpdate = false; this.dust = this.motes(u.time); this.scene.add(this.dust);
  }
  /** Dust in the air, seen where there is light to see it by. */
  protected motes(time: T.IUniform<number>) {
    const n = 130, g = new T.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < p.length; i++) p[i] = hash(i, 3, 90); g.setAttribute('position', new T.BufferAttribute(p, 3)); const m = new T.Points(g, new T.ShaderMaterial({ uniforms: { time, mid: { value: new T.Vector3() }, tall: { value: 600 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: 'uniform float time, tall; uniform vec3 mid; varying float k; void main() { vec3 b = vec3(6., 1.8, 6.), w = position * b + vec3(sin(time * .17 + position.y * 40.) * .25, time * (.008 + position.x * .02), cos(time * .14 + position.x * 40.) * .25); w.xz = mod(w.xz - mid.xz + b.xz * .5, b.xz) + mid.xz - b.xz * .5; w.y = mod(w.y, 1.8); vec4 v = viewMatrix * vec4(w, 1.); float z = -v.z; k = smoothstep(.5, 1.1, z) * smoothstep(3., 1.3, z) * (.35 + .65 * sin(time * .7 + position.z * 50.)); gl_Position = projectionMatrix * v; gl_PointSize = max(1., tall * .0042 / z * (.6 + position.z)); }',
      fragmentShader: 'varying float k; void main() { gl_FragColor = vec4(vec3(.9, .55, .3) * max(k, 0.) * .28, 1.); }' })); m.frustumCulled = false; return m;
  }

  // ---- building ----
  /** Put up the whole museum from the map as it is now. It changes three times in a game. */
  protected build(map: Uint8Array) {
    if (this.built && this.built.every((t, i) => t === map[i])) return; this.built = map.slice(); this.body.traverse((o) => { const m = o as T.Mesh; if (m.isMesh) m.geometry.dispose(); }); this.body.clear(); const p = (this.plan = plan(map)), lights: Light[] = []; this.cases = [];
    for (const s of p.sides) { const [cx, cz] = middle(s.x, s.y), [dx, dz] = WAYS[s.way]; if (s.on === 'torch') lights.push({ x: cx + dx * 0.72, y: 1.2, z: cz + dz * 0.72, who: Math.floor(hash(s.x * 4 + s.way, s.y, 50) * 63), d: -1, r: 6.4, k: s.x === 3 && s.y === 1 ? 0.12 : s.x === 2 && s.y === 1 ? 0.2 : s.x === 1 && s.y === 2 ? 1.1 : 0.5 }); /* beside whoever begins, little; at the turning ahead of him, the most */ if (s.on === 'door') lights.push({ x: cx + dx * 0.95, y: 0.7, z: cz + dz * 0.95, who: 0, d: 16, r: 4.2, k: 0.42 }); if (s.on === 'case') lights.push({ x: cx + dx * 0.72, y: 0.9, z: cz + dz * 0.72, who: 0, d: s.display, r: 5.6, k: 0.5 }); }
    if (isOpen(map, 1, 1) && isOpen(map, 1, 2)) lights.push({ x: 3.3, y: 0.95, z: 4.9, who: 0, d: 17, r: 6.5, k: 5.2 }, { x: 3.5, y: 0.95, z: 20.4, who: 0, d: 15, r: 7, k: 3 }); // the light of the first display comes round the corner to meet him; it goes out with it
    const plots = new Map<number, { b: Build; run: number[] }>(), plot = (x: number, y: number) => { const k = (x >> 2) + (y >> 2) * 8; let q = plots.get(k); if (!q) plots.set(k, (q = { b: new Build(), run: [] })); return q; };
    for (const r of p.rooms) this.room(r, plot(r.x, r.y), map); for (const s of p.sides) this.side(s, plot(s.x, s.y), p);
    const flames: number[] = [], who: number[] = [], idx: number[] = [], corner: number[] = []; for (const l of lights) if (l.d < 0) { const k = who.length / 4; for (const [a, b] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { flames.push(l.x, l.y - 0.065, l.z); who.push(l.x, l.y - 0.065, l.z, l.who / 64); corner.push(a, b); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(flames, 3)); g.setAttribute('at', new T.Float32BufferAttribute(who, 4)); g.setAttribute('corner', new T.Float32BufferAttribute(corner, 2)); g.setIndex(idx); const f = new T.Mesh(g, this.flame), h = new T.Mesh(shifted(g, -0.56), this.halo); f.frustumCulled = h.frustumCulled = false; h.renderOrder = 3; this.body.add(f, h);
    const near = nearby(lights); for (const { b, run } of plots.values()) { while (run.length < b.size * 2) run.push(0); const geo = b.geometry(); geo.setAttribute('run', new T.Float32BufferAttribute(run, 2)); bake(b, geo, near, map); const m = new T.Mesh(geo, this.wall); this.body.add(m); }
    for (const s of p.sides) if (s.on === 'case') this.window(s);
  }
  protected floor(b: Build, r: Plan['rooms'][number], shut: (s: number, t: number) => number) { b.sheet(4, 4, (s, t) => ({ p: [r.x * 2 + s * 2, 0, r.y * 2 + t * 2], n: [0, 1, 0], open: shut(s * 2, t * 2) }), FLOOR); }
  /** Floor and vault of a square, and the ribs where it opens into the next. */
  protected room(r: Plan['rooms'][number], { b, run }: { b: Build; run: number[] }, map: Uint8Array) {
    const X = r.x * 2, Z = r.y * 2, pad = () => { while (run.length < b.size * 2) run.push(0); }, shut = (s: number, t: number) => { let k = 1; if (!r.open[3]) k *= lerp(0.45, 1, ease(0, 0.5, s)); if (!r.open[1]) k *= lerp(0.45, 1, ease(0, 0.5, 2 - s)); if (!r.open[0]) k *= lerp(0.45, 1, ease(0, 0.5, t)); if (!r.open[2]) k *= lerp(0.45, 1, ease(0, 0.5, 2 - t)); return k; };
    pad(); this.floor(b, r, shut); pad();
    /** A stretch of barrel vault that runs along x or along z, from a line `from` the middle to the wall or the next square; bricks lie along it by their true length. */
    const wave = (i: number) => -Math.cos(i * Math.PI), web = (alongX: boolean, lo: (t: number) => number, hi: (t: number) => number, across: number) => { pad(); b.sheet(12, across, (i, j) => { const t = wave(i), s = lerp(lo(t), hi(t), j), T_ = clamp(t, -0.985, 0.985), slope = (-RISE * T_) / Math.sqrt(1 - T_ * T_), l = Math.hypot(1, slope); run.push((alongX ? X : Z) + 1 + s, SPRING + bend(Math.abs(t))); return { p: alongX ? [X + 1 + s, arch(t), Z + 1 + t] : [X + 1 + t, arch(t), Z + 1 + s], n: alongX ? [0, -1 / l, slope / l] : [slope / l, -1 / l, 0], open: 0.55 + 0.45 * ease(1, 0.55, Math.abs(t)) }; }, BRICK); pad(); };
    if (r.vault !== 'cross') web(r.vault === 'x', () => -1, () => 1, 4); else { for (const ax of [true, false]) for (const q of [-1, 1]) web(ax, (t) => q * Math.abs(t), () => q, 5); // four webs that meet on the creases, and a slim rib on each crease
      for (const [p, q] of [[1, 1], [1, -1]]) { const w = 0.022, N = 20; for (let i = 0; i < N; i++) { const at = (k: number, o: number, down: number): V3 => { const t = wave(k / N); return [X + 1 + t * p + (o * q) / 1.414, arch(t) - down, Z + 1 + t * q - (o * p) / 1.414]; }, d = 0.02; b.quad([at(i, -w, d), at(i + 1, -w, d), at(i + 1, w, d), at(i, w, d)], [0, -1, 0], RIB, 40, 0.92); for (const o of [-w, w]) b.quad([at(i, o, d), at(i + 1, o, d), at(i + 1, o * 1.2, -0.02), at(i, o * 1.2, -0.02)], [(o > 0 ? q : -q) * 0.7, -0.2, (o > 0 ? -p : p) * 0.7], RIB, 40, 0.75); } pad(); } }
    for (const way of [1, 2]) if (r.open[way]) this.rib(b, run, r.x, r.y, way, map); pad();
  }
  /** One slim rib of pale marble for each square, close under the brick. It takes the orange of the torches and the colour of the glass. The brick runs down to the floor. */
  protected rib(b: Build, run: number[], x: number, y: number, way: number, map: Uint8Array) {
    const east = way === 1, cx = x * 2 + (east ? 2 : 1), cz = y * 2 + (east ? 1 : 2), at = (s: number, h: number, o: number): V3 => (east ? [cx + o, h, cz + s] : [cx + s, h, cz + o]), dir = (s: number, h: number, o: number): V3 => (east ? [o, h, s] : [s, h, o]), N = 24, wide = 0.05, deep = 0.034, seed = x * 5 + y * 3, pad = () => { while (run.length < b.size * 2) run.push(0); }; pad();
    const strip = (o: (j: number) => number, off: (j: number) => number, n: (m: number) => V3, tone: number) => { b.sheet(N, 1, (i, j) => { const m = Math.PI * (1 - i), k = 1 - off(j); run.push(0.02 + bend(Math.abs(Math.cos(m))) * 1 + (i > 0.5 ? 2.55 - 2 * bend(Math.abs(Math.cos(m))) : 0), j); return { p: at(Math.cos(m) * k, SPRING + Math.sin(m) * (RISE - off(j)), o(j)), n: n(m) }; }, RIB, seed, tone); pad(); };
    strip((j) => lerp(-wide, wide, j), () => deep, (m) => dir(-Math.cos(m) * 0.6, -Math.sin(m), 0), 1); for (const q of [-1, 1]) strip(() => q * wide, (j) => lerp(deep, -0.02, j), () => dir(0, 0, q), 0.8);
    for (const side of [-1, 1]) { const px = east ? x : x + side, py = east ? y + side : y, free = this.opens(px, py) || this.opens(px + (east ? 1 : 0), py + (east ? 0 : 1)), box = (s0: number, s1: number, h0: number, h1: number, o: number, tone: number) => { const lo = at(Math.min(s0, s1), h0, -o), hi = at(Math.max(s0, s1), h1, o); b.box(lo[0], lo[1], lo[2], hi[0] - lo[0], h1 - h0, hi[2] - lo[2], RIB, seed + 5, tone, { bottom: h0 > 0 }); pad(); };
      box(side * 0.955, side * 1.01, SPRING - 0.075, SPRING + 0.012, wide + 0.012, 1.02); if (free) box(side * 0.94, side * 1.06, 0, SPRING - 0.07, 0.06, 0.9); } // a small block where it springs; a slim post where no wall carries it
  }
  /** One piece of wall, with what is on it. */
  protected side(s: Side, { b, run }: { b: Build; run: number[] }, p: Plan) {
    const [cx, cz] = middle(s.x, s.y), [dx, dz] = WAYS[s.way], rx = -dz, rz = dx, n: V3 = [-dx, 0, -dz], r = p.rooms.find((q) => q.x === s.x && q.y === s.y)!, round = r.vault === 'cross' || (r.vault === 'z') === (dz !== 0), top = (q: number) => (round ? arch(q) : SPRING) + 0.022 /* a hair into the vault, or light shows between them */, at = (a: number, h: number, o: number): V3 => [cx + dx + rx * a + n[0] * o, h, cz + dz + rz * a + n[2] * o], left = r.open[(s.way + 3) & 3], right = r.open[(s.way + 1) & 3], pad = () => { while (run.length < b.size * 2) run.push(0); };
    const lit = (a: number, h: number) => { let k = 0.5 + 0.5 * ease(0, 0.34, h); if (!left) k *= lerp(0.5, 1, ease(-1, -0.5, a)); if (!right) k *= lerp(0.5, 1, ease(1, 0.5, a)); return k; }, along = (a: number) => (rx ? cx + rx * a : cz + rz * a), torch = s.on === 'torch';
    /** A stretch of brick from one place to another; its foot and head may be curves. */
    const brick = (a0: number, a1: number, lo: (a: number) => number, hi: (a: number) => number, across = Math.max(1, Math.round((a1 - a0) * 5)), up = 5) => { pad(); const t0 = Math.asin(clamp(a0, -1, 1)), t1 = Math.asin(clamp(a1, -1, 1)); if (round) across = Math.max(across, Math.ceil((12 * (t1 - t0)) / Math.PI)); b.sheet(across, up, (i, j) => { const a = round ? (i === 0 ? a0 : i === 1 ? a1 : Math.sin(lerp(t0, t1, i))) : lerp(a0, a1, i) /* its steps fall where the vault's do */, h = lerp(lo(a), hi(a), j); run.push(along(a), h); return { p: at(a, h, 0), n, open: lit(a, h) }; }, BRICK); if (torch) { const from = b.size - (across + 1) * (up + 1); for (let k = from; k < b.size; k++) { const h = b.p[k * 3 + 1], a = (b.p[k * 3] - cx) * rx + (b.p[k * 3 + 2] - cz) * rz; b.m[k * 4 + 2] = 1 - 0.8 * Math.exp(-(a * a) * 26) * ease(1.15, 1.5, h); } } };
    const flat = () => 0, S3: readonly [V3, V3, V3] = [[rx, 0, rz], [0, 1, 0], n];
    const slab = (a0: number, a1: number, h0: number, h1: number, back: number, out: number, stuff: number, seed: number, tone = 1, bevel = 0.012) => { const c = (a: number, h: number, o: number) => at(a, h, o), f: V3[] = [c(a0 + bevel, h0 + bevel, out), c(a1 - bevel, h0 + bevel, out), c(a1 - bevel, h1 - bevel, out), c(a0 + bevel, h1 - bevel, out)], e: V3[] = [c(a0, h0, back), c(a1, h0, back), c(a1, h1, back), c(a0, h1, back)], [S, U] = S3; b.quad(f, n, stuff, seed, tone); const t = (d: V3, k: number): V3 => { const v: V3 = [d[0] * k + n[0] * 0.5, d[1] * k, d[2] * k + n[2] * 0.5], l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; }; b.quad([e[0], e[1], f[1], f[0]], t(U, -1), stuff, seed, tone, [0.5, 0.5, 1, 1]); b.quad([e[2], e[3], f[3], f[2]], t(U, 1), stuff, seed, tone); b.quad([e[1], e[2], f[2], f[1]], t(S, 1), stuff, seed, tone); b.quad([e[3], e[0], f[0], f[3]], t(S, -1), stuff, seed, tone); };
    if (s.on === 'brick' || torch) { brick(-1, 1, flat, top, 10, 7); if (torch) { pad(); this.bracket(b, at, n); } pad(); return; }
    if (s.on === 'case') {
      const { w, lo, hi } = HOLE, d = s.display; brick(-1, -w, flat, top); brick(w, 1, flat, top); brick(-w, w, flat, () => lo, 6, 3); brick(-w, w, () => hi, top, 7, 3); pad();
      // the hole: dark bronze round it a hand deep, a worn sill, and the plate its title stands on
      for (const [q, m, o] of [[[at(-w, lo, 0), at(-w, lo, -0.2), at(-w, hi, -0.2), at(-w, hi, 0)], [rx, 0, rz], 0], [[at(w, lo, 0), at(w, lo, -0.2), at(w, hi, -0.2), at(w, hi, 0)], [-rx, 0, -rz], 0], [[at(-w, hi, 0), at(w, hi, 0), at(w, hi, -0.2), at(-w, hi, -0.2)], [0, -1, 0], 0], [[at(-w, lo, 0), at(w, lo, 0), at(w, lo, -0.2), at(-w, lo, -0.2)], [0, 1, 0], 0]] as [V3[], V3, number][]) b.quad(q, m, BRONZE, 5 + o, 0.55);
      const F = 0.062; slab(-w - F, -w + 0.012, lo - F, hi + F, 0, 0.052, BRONZE, 7, 1); slab(w - 0.012, w + F, lo - F, hi + F, 0, 0.052, BRONZE, 8, 1); slab(-w, w, hi - 0.012, hi + F, 0, 0.056, BRONZE, 9, 1.05); slab(-w - F - 0.05, w + F + 0.05, lo - 0.058, lo + 0.012, 0, 0.13, BRONZE, 10, 1.15, 0.014); for (const q of [-1, 1]) for (const h of [lo + 0.02, hi - 0.012]) slab(q * (w + F / 2 - 0.006) - 0.04, q * (w + F / 2 - 0.006) + 0.04, h - 0.026, h + 0.054, 0, 0.068, GOLD, 11, 0.8);
      slab(-w - 0.03, w + 0.03, 0.335, 0.462, 0, 0.022, SIGN, 12); // the coin slot, at the right hand: a small plate, a slit in it, and light in the slit
      if (d > 0 && d < 14) { slab(w + F + 0.03, w + F + 0.15, 0.7, 0.9, 0, 0.03, GOLD, 13, 0.62); b.quad([at(w + F + 0.077, 0.74, 0.0315), at(w + F + 0.103, 0.74, 0.0315), at(w + F + 0.103, 0.86, 0.0315), at(w + F + 0.077, 0.86, 0.0315)], n, GLOW, d, 1.5); }
      { // the eye of the Ancients on the head of the frame, as on the sleeve: bronze lids, and the case's own light in it
        const h = hi + 0.022, disc = (r0: number, r1: number, o: number, stuff: number, seed: number, tone: number, flat = 0.62) => { for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.28319, c = ((i + 1) / 16) * 6.28319, k = (t: number, q: number) => at(Math.cos(t) * q, h + Math.sin(t) * q * flat, o); b.quad([k(a, r1), k(c, r1), k(c, r0), k(a, r0)], n, stuff, seed, tone); } }; disc(0.085, 0.13, 0.064, BRONZE, 21, 1.2); disc(0.05, 0.1, 0.074, GOLD, 22, 0.95); disc(0, 0.055, 0.07, DARK, 0, 1); disc(0, 0.026, 0.078, GLOW, d, 1.2, 1); }
      pad(); return;
    }
    // a door without a knob: one slab of slate under a round arch, set back, a bronze band across it at the wrist, and a hair of daylight round its edge
    const { w, side: up, top: head } = GATE, curve = (a: number) => up + (head - up) * Math.sqrt(Math.max(0, 1 - (a / w) ** 2)), most = (a: number) => Math.max(top(a), curve(a) + 0.02); brick(-1, -w, flat, top); brick(w, 1, flat, top); if (round) brick(-w, w, curve, top, 10, 3); else brick(-w, w, (a) => Math.min(curve(a), SPRING), most, 10, 2); pad(); const D = -0.17, N = 28;
    for (let i = 0; i < N; i++) { const a = lerp(-w, w, i / N), c = lerp(-w, w, (i + 1) / N); b.quad([at(a, 0, D), at(c, 0, D), at(c, curve(c), D), at(a, curve(a), D)], n, SLATE, 15, 1, [0.5, 0.5, 1, 1]); const m = (a + c) / 2 / w, k: V3 = [-rx * m, -0.6, -rz * m]; b.quad([at(a, curve(a), 0), at(c, curve(c), 0), at(c, curve(c), D), at(a, curve(a), D)], k, RIB, 16 + i, 0.8, [1, 1, 0.5, 0.5]); const e = 0.011, i0 = (q: number) => q * (1 - e * 1.6); b.quad([at(a, curve(a), D + 0.004), at(c, curve(c), D + 0.004), at(i0(c), curve(c) - e, D + 0.004), at(i0(a), curve(a) - e, D + 0.004)], n, THREAD, 0, 1); }
    for (const q of [-1, 1]) { b.quad([at(q * w, 0, 0), at(q * w, up, 0), at(q * w, up, D), at(q * w, 0, D)], [-rx * q, 0, -rz * q], RIB, 17, 0.8); b.quad([at(q * w, 0, D + 0.004), at(q * (w - 0.01), 0, D + 0.004), at(q * (w - 0.01), up, D + 0.004), at(q * w, up, D + 0.004)], n, THREAD, 0, 1); }
    slab(-w, w, 0.72, 0.84, D, D + 0.035, GOLD, 18, 0.72); for (const q of [-1, 1]) slab(q * (w - 0.075) - 0.075, q * (w - 0.075) + 0.075, 0.69, 0.87, D, D + 0.055, GOLD, 19, 0.8, 0.02); slab(-0.1, 0.1, 0.68, 0.88, D, D + 0.05, GOLD, 20, 0.85, 0.02); b.turn(0, 0, 0, [], 1, GOLD); const ring = 14; for (let i = 0; i < ring; i++) { const a = (i / ring) * 6.28319, c = ((i + 1) / ring) * 6.28319, k = (t: number, r: number, o: number) => at(Math.cos(t) * r, 0.78 + Math.sin(t) * r, D + o); b.quad([k(a, 0.072, 0.052), k(c, 0.072, 0.052), k(c, 0.052, 0.052), k(a, 0.052, 0.052)], n, THREAD, 0, 0.6); b.quad([k(a, 0.052, 0.051), k(c, 0.052, 0.051), k(c, 0, 0.051), k(a, 0, 0.051)], n, DARK, 0, 1); }
    pad();
  }
  /** A torch's holder: a cup of bronze gone blue-green, one ring of gold, a drop below, an arm out of the wall. */
  protected bracket(b: Build, at: (a: number, h: number, o: number) => V3, n: V3) {
    const [x, , z] = at(0, 0, 0.28), plate = at(0, 0, 0.0); void plate; b.turn(x, 1.0, z, [[0, 0], [0.018, 0.012], [0.03, 0.045], [0.018, 0.07], [0.05, 0.095], [0.082, 0.135]], 9, BRONZE, 1, 1.35); b.turn(x, 1.135, z, [[0.09, 0], [0.09, 0.02], [0.07, 0.02]], 9, GOLD, 2, 1.1); b.turn(x, 1.12, z, [[0.07, 0.03], [0, 0.03]], 9, DARK, 2);
    const w = 0.018, arm = (o0: number, h0: number, o1: number, h1: number) => { for (const [u, v] of [[-w, 0], [w, 0]] as const) b.quad([at(u, h0 - w, o0), at(u, h1 - w, o1), at(u, h1 + w, o1), at(u, h0 + w, o0)], [n[2] * Math.sign(u), v, -n[0] * Math.sign(u)], BRONZE, 3, 1.2); b.quad([at(-w, h0 + w, o0), at(w, h0 + w, o0), at(w, h1 + w, o1), at(-w, h1 + w, o1)], [0, 1, 0], BRONZE, 3, 1.2); b.quad([at(-w, h0 - w, o0), at(w, h0 - w, o0), at(w, h1 - w, o1), at(-w, h1 - w, o1)], [0, -1, 0], BRONZE, 3, 0.8); }; arm(0, 0.93, 0.12, 0.92); arm(0.12, 0.92, 0.22, 0.98); arm(0.22, 0.98, 0.27, 1.06);
    const p = (a: number, h: number, o: number) => at(a, h, o), c = (a0: number, a1: number, h0: number, h1: number, o: number, stuff: number, tone: number) => { b.quad([p(a0, h0, o), p(a1, h0, o), p(a1, h1, o), p(a0, h1, o)], n, stuff, 4, tone); b.quad([p(a0, h1, 0), p(a1, h1, 0), p(a1, h1, o), p(a0, h1, o)], [0, 1, 0], stuff, 4, tone); for (const a of [a0, a1]) b.quad([p(a, h0, 0), p(a, h1, 0), p(a, h1, o), p(a, h0, o)], [n[2] * Math.sign(a), 0, -n[0] * Math.sign(a)], stuff, 4, tone); }; c(-0.055, 0.055, 0.8, 1.03, 0.028, BRONZE, 1.1); c(-0.035, 0.035, 0.84, 0.99, 0.036, BRONZE, 0.8);
  }
  /** What stands in the hole of a case, and the words under it. */
  protected window(s: Side) {
    const [cx, cz] = middle(s.x, s.y), [dx, dz] = WAYS[s.way], { w, lo, hi } = HOLE, d = s.display, colour = paint(GLASS[glassOf(d) & 7]), u: Record<string, T.IUniform> = { picture: { value: null }, tint: { value: new T.Vector3(...colour) }, time: this.wall.uniforms.time, open: { value: 0 }, level: { value: 1 }, near: { value: 0 }, seed: { value: d } };
    const pane = (wide: number, high: number, y: number, back: number, m: T.Material) => { const q = new T.Mesh(new T.PlaneGeometry(wide, high), m); q.position.set(cx + dx * (1 + back), y, cz + dz * (1 + back)); q.rotation.y = Math.atan2(-dx, -dz); this.body.add(q); return q; };
    const mesh = pane(w * 2, hi - lo, (hi + lo) / 2, 0.15, new T.ShaderMaterial({ uniforms: u, vertexShader: GLASS_V, fragmentShader: GLASS_F, side: T.DoubleSide })); const title = TITLES[d].text, screen = new Screen(title.length * 8, 8); screen.fill(0); letters(screen, 0, 0, title, 1); const px = new Uint8Array(screen.w * 8 * 4); for (let y = 0; y < 8; y++) for (let x = 0; x < screen.w; x++) px.fill(screen.dots[y * screen.w + x] === 1 ? 255 : 0, ((7 - y) * screen.w + x) * 4, ((7 - y) * screen.w + x) * 4 + 4); const t = new T.DataTexture(px, screen.w, 8, T.RGBAFormat); t.magFilter = T.NearestFilter; t.minFilter = T.LinearFilter; t.needsUpdate = true;
    const high = 0.062, su = { words: { value: t }, tint: u.tint, k: { value: 0 } }, sign = pane(Math.min(title.length * high, w * 2), high, 0.4, -0.026, new T.ShaderMaterial({ uniforms: su, vertexShader: GLASS_V, fragmentShader: 'varying vec2 vU; uniform sampler2D words; uniform vec3 tint; uniform float k; void main() { if (texture2D(words, vU).r < .5) discard; gl_FragColor = vec4(mix(tint, vec3(1.), .35) * k, 1.); }', side: T.DoubleSide }));
    this.cases.push({ d, side: s, mesh, u, sign, su, shown: '', colour, level: 1, open: 0 });
  }

  // ---- a picture ----
  /** `s` is the state as it stands; it may be a little ahead of what has been shown. `open` is how far an opening case has come. */
  update(v: Seen, s: State, o: { time: number; clock: number; dt: number; calm: boolean; reveal: number; gate: number; moving: boolean; aspect: number; tall: number }) {
    this.build(v.corridor); const u = this.wall.uniforms, [hx, hz] = middle(v.you.x, v.you.y); u.time.value = o.calm ? 3 : o.time; this.through = o.gate > 1 ? Math.min(1, this.through + o.dt / this.takes) : 0; this.dim = lerp(this.dim, v.dim ? 0.42 : 1, 1 - Math.exp(-o.dt * 5)); u.dim.value = this.dim; void hx; void hz;
    const { x, z, yaw } = this.at, fx = Math.sin(yaw), fz = -Math.cos(yaw), ahead = v.plaque !== null || v.open; this.lean = lerp(this.lean, ahead ? 1 : 0, 1 - Math.exp(-o.dt * 5)); if (o.moving) this.stride += o.dt * 9.5; const bob = o.calm || !o.moving ? 0 : Math.sin(this.stride) * 0.012, back = this.back - this.lean * 0.2 - Math.min(1, this.through / 0.8) ** 2.4 * 0.8;
    { const g = this.glow[17].copy(this.glow[15]), near = x < 8.2 && z < 4.2 ? 1 : 0; g.multiplyScalar(near * ease(0.1, 0.95, -fx)); } // it calls whoever comes from the east, and is gone when he has turned and sees where it came from
    // the picture is wider than the original's: on a tall screen one stands a little further back in effect, by a wider eye
    const wide = clamp(o.aspect, 0.6, 2.1); this.eye.fov = lerp(lerp(74, 58, clamp((wide - 0.7) / 0.9)), 52, this.lean * 0.5); this.eye.aspect = o.aspect; this.eye.position.set(x - fx * back, EYE + bob, z - fz * back); this.eye.rotation.set(this.look.pitch - 0.028 - this.lean * 0.035, -yaw - this.look.yaw, 0); this.eye.updateProjectionMatrix(); this.eye.updateMatrixWorld();
    (u.me.value as T.Vector3).set(x, EYE - 0.1, z); (this.dust.material as T.ShaderMaterial).uniforms.mid.value.set(x + fx * 1.2, 0, z + fz * 1.2); (this.dust.material as T.ShaderMaterial).uniforms.tall.value = o.tall; this.dust.visible = !o.calm; u.held.value = lerp(u.held.value, s.held === 13 ? 1.5 : 0.5, 0.1); { const k = u.held.value * (o.calm ? 1 : 0.8 + 0.2 * Math.sin(o.time * 1.7)); this.glow[16].set(1 * k, 0.72 * k, 0.32 * k); }
    for (const c of this.cases) {
      const [cx, cz] = middle(c.side.x, c.side.y), far = Math.hypot(cx - x, cz - z), own = v.open?.display === c.d ? v.open : null, used = s.story.exhibits[c.d], shut = used < 0 && c.d !== 14 && !own, up = v.ending !== null && v.plaque === c.d; c.level = lerp(c.level, shut ? 0.13 : 1, 1 - Math.exp(-o.dt * 4)); c.u.level.value = c.level; c.u.near.value = lerp(c.u.near.value, far < 1.2 ? 1 : 0, 1 - Math.exp(-o.dt * 3));
      const want = own || up ? 1 : 0; c.open = want ? Math.max(c.open, o.calm ? 1 : Math.min(1, c.open + o.dt * 1.25)) : Math.max(0, c.open - o.dt * 3); if (own && o.reveal < 1) c.open = Math.min(c.open, o.reveal); c.u.open.value = c.open; if (own || up) { const pic = pictureOf(this.a, c.d, !!own?.second, up ? v.ending! : null, o.calm ? 0 : o.clock); if (c.shown !== pic.key) { c.shown = pic.key; c.u.picture.value = pic.texture; } }
      c.su.k.value = clamp(1.7 - far * 0.55, 0, 1) * (shut ? 0.35 : 1.25) * (0.35 + 0.65 * this.dim); const pulse = o.calm ? 1 : 0.88 + 0.12 * Math.sin(o.time * 1.05 + c.d * 2) + (c.d === 15 ? 0.22 * Math.sin(o.time * 2.3) * Math.sin(o.time * 3.7 + 1) : 0), k = c.level * pulse * lerp(1, 0.75, c.open), white = c.open * 0.6; this.glow[c.d].set(lerp(c.colour[0], 1, white) * k, lerp(c.colour[1], 0.86, white) * k, lerp(c.colour[2], 0.66, white) * k);
    }
  }
  /** The floor shows the room upside down: draw it so, small, before the picture itself. */
  before(gl: T.WebGLRenderer, w: number, h: number) {
    const W = Math.max(64, w >> 1), H = Math.max(64, h >> 1); if (this.mirror.width !== W || this.mirror.height !== H) this.mirror.setSize(W, H); const u = this.under; u.projectionMatrix.copy(this.eye.projectionMatrix); u.projectionMatrixInverse.copy(this.eye.projectionMatrixInverse); const flip = new T.Matrix4().makeScale(1, -1, 1); u.matrixWorldInverse.copy(this.eye.matrixWorldInverse).multiply(flip); u.matrixWorld.copy(u.matrixWorldInverse).invert();
    this.wall.uniforms.wet.value = 0; const tex = this.wall.uniforms.mirror.value; this.wall.uniforms.mirror.value = null; this.dust.visible = false; gl.setRenderTarget(this.mirror); gl.clear(); gl.render(this.scene, u); this.dust.visible = true; this.wall.uniforms.mirror.value = tex; this.wall.uniforms.wet.value = 1; this.wall.uniforms.size.value.set(w, h);
  }
  /** What is under a spot of the picture, given as -1 to 1 each way. */
  aim(nx: number, ny: number): Aim | null {
    if (!this.built) return null; this.pick.setFromCamera(new T.Vector2(nx, ny), this.eye); const { origin: o, direction: d } = this.pick.ray; let x = Math.floor(this.at.x / 2), y = Math.floor(this.at.z / 2); const step = 0.02;
    for (let t = 0; t < 26; t += step) { const X = o.x + d.x * t, Y = o.y + d.y * t, Z = o.z + d.z * t, cx = Math.floor(X / 2), cy = Math.floor(Z / 2); if (!this.opens(cx, cy)) { if (t < 1.2 && !(cx === x && cy === y) && Math.hypot(X - this.at.x, Z - this.at.z) < 0.9) continue; const way = WAYS.findIndex(([a, b]) => cx === x + a && cy === y + b); if (way < 0) return { x, y, way: null, on: 'brick' }; const s = this.plan.sides.find((q) => q.x === x && q.y === y && q.way === way); return { x, y, way, on: s?.on ?? 'brick' }; } x = cx; y = cy; if (Y <= 0) return { x, y, way: null, on: 'floor' }; }
    return { x, y, way: null, on: 'floor' };
  }
  /** Whether a square is one to walk on. */ protected opens(x: number, y: number) { return isOpen(this.built!, x, y); }
  way(from: { x: number; y: number }, to: { x: number; y: number }) { const map = this.built!; return route(from, to, (x, y) => isOpen(map, x, y), ACROSS, DOWN); }
  free() { this.mirror.dispose(); }
}

// ---- light ----------------------------------------------------------------------------------------------------------
interface Light { x: number; y: number; z: number; who: number; /** The display it is, or -1 for fire. */ d: number; r: number; k: number }
/** Lights by the square they are near, so that a corner asks only those that can reach it. */
function nearby(all: Light[]) { const m = new Map<number, Light[]>(); for (const l of all) { const x = Math.floor(l.x / 2), y = Math.floor(l.z / 2); for (let j = y - 4; j <= y + 4; j++) for (let i = x - 4; i <= x + 4; i++) { const k = i + j * 64; let q = m.get(k); if (!q) m.set(k, (q = [])); q.push(l); } } return m; }
const shifted = (g: T.BufferGeometry, by: number) => { const h = g.clone(), a = h.getAttribute('at') as T.BufferAttribute; for (let i = 0; i < a.count; i++) a.setY(i, a.getY(i) + by); return h; };
/** Whether light gets from one spot to another past the walls: how much of it, by three tries a hand apart. */
function reaches(map: Uint8Array, ax: number, az: number, bx: number, bz: number): number {
  let got = 0; const l = Math.hypot(bx - ax, bz - az) || 1, px = (-(bz - az) / l) * 0.14, pz = ((bx - ax) / l) * 0.14; for (const k of [-1, 0, 1]) { const n = Math.ceil(l / 0.22); let ok = 1; for (let i = 1; i < n; i++) { const t = i / n, x = lerp(ax, bx + px * k, t), z = lerp(az, bz + pz * k, t); if (!isOpen(map, Math.floor(x / 2), Math.floor(z / 2))) { ok = 0; break; } } got += ok; } return got / 3;
}
/** Gives every corner of a piece of the building its share of light: how strongly fire falls on it and from where, whose torch it is, and the two cases that shine on it most. */
function bake(b: Build, geo: T.BufferGeometry, near: Map<number, Light[]>, map: Uint8Array) {
  const n = b.size, fire = new Float32Array(n * 4), cold = new Float32Array(n * 4), by = new Float32Array(n), done = new Map<string, number>();
  for (let i = 0; i < n; i++) {
    const kind = b.m[i * 4], x = b.p[i * 3], y = b.p[i * 3 + 1], z = b.p[i * 3 + 2], nx = b.n[i * 3], ny = b.n[i * 3 + 1], nz = b.n[i * 3 + 2]; if (kind === GLOW || kind === THREAD || kind === DARK) continue; const id = `${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)},${nx.toFixed(1)},${ny.toFixed(1)},${nz.toFixed(1)}`, had = done.get(id); if (had !== undefined) { fire.copyWithin(i * 4, had * 4, had * 4 + 4); cold.copyWithin(i * 4, had * 4, had * 4 + 4); by[i] = by[had]; continue; } done.set(id, i);
    const X = x + nx * 0.08, Y = y + ny * 0.08, Z = z + nz * 0.08; let sum = 0, dx = 0, dy = 0, dz = 0, best = 0, who = 0, c0 = 0, d0 = 0, c1 = 0, d1 = 0;
    for (const l of near.get(Math.floor(X / 2) + Math.floor(Z / 2) * 64) ?? []) {
      const lx = l.x - X, ly = l.y - Y, lz = l.z - Z, r2 = lx * lx + ly * ly + lz * lz, r = Math.sqrt(r2); if (r > l.r) continue; const face = (lx * nx + ly * ny + lz * nz) / (r || 1); if (face < -0.35) continue; const seen = reaches(map, X, Z, l.x, l.z); if (!seen) continue; const fall = (1 - (r / l.r) ** 2) ** 2, e = (l.k / (r2 + 0.16)) * fall * seen;
      if (l.d < 0) { sum += e; dx += (lx / r) * e; dy += (ly / r) * e; dz += (lz / r) * e; if (e > best) { best = e; who = l.who; } } else { const k = e * (Math.max(face, 0) * 0.85 + 0.12); if (k > c0) { c1 = c0; d1 = d0; c0 = k; d0 = l.d; } else if (k > c1) { c1 = k; d1 = l.d; } }
    }
    if (sum > 0) { fire[i * 4] = dx / sum; fire[i * 4 + 1] = dy / sum; fire[i * 4 + 2] = dz / sum; } fire[i * 4 + 3] = Math.min(sum, 5); by[i] = who / 64; cold[i * 4] = Math.min(c0, 2.4); cold[i * 4 + 1] = d0; cold[i * 4 + 2] = Math.min(c1, 2.4); cold[i * 4 + 3] = d1;
  }
  geo.setAttribute('fire', new T.BufferAttribute(fire, 4)); geo.setAttribute('cold', new T.BufferAttribute(cold, 4)); geo.setAttribute('who', new T.BufferAttribute(by, 1));
}
