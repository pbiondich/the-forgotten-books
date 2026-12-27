// The light below ground, and what is made of what there. The hero has the only light. It is whole to one square, half at two, a quarter at three, and it goes round no corner: a side
// passage is the blackest thing in the picture until he stands at its mouth, as in 1987 (docs/distinctives.md, 9). Beyond three squares grey comes in loose dots and closes at five.
import * as T from 'three';
import { NOISE, type V3 } from './kit.ts';
import { brickwork, SPRING, type Stone } from './museum3d.ts';

export const BLUE: Stone = { tones: [0x10163c, 0x18225c, 0x22328a, 0x2b3f9e, 0x3450b4, 0x3d5abc], ash: 0x0b0b12, rows: 28, long: 51.2 }, BROWN: Stone = { tones: [0x26160b, 0x3c2413, 0x57351b, 0x6a4322, 0x7a4e28, 0x845630], ash: 0x0f0b08, rows: 28, long: 51.2 };
/** The grey in which sight ends. */ export const MURK: V3 = [0.0215, 0.0215, 0.0255];
/** What the parts are made of, beside the museum's brick, rib, gold, dark and glow. */
export const GROUND = 10, SLIME = 11, WOOD = 12, IRON = 13, ROOT = 14, ROPE = 15, STAIN = 16, NECK = 17, WIRE = 18;
/** How much of the hero's light comes to a spot; the walls, the creatures and whatever lies about all go by it. `me` is where he stands. */
const LIGHT = `uniform vec3 me; /* half and a quarter to the eye, which is much less than that in light */ float fall(float d) { return exp(-max(d - 1.7, 0.) * .66); }
/** 1 in the passages that run through his square, and nothing half a square into any other. */ float inLine(vec2 p) { vec2 d = abs(p - me.xz); return 1. - clamp(min(d.x, d.y) - 1.02, 0., 1.); }
float murk(float r) { return smoothstep(5.7, 10.3, r); }`;
const DEEP_V = `attribute vec4 make; attribute vec2 run; attribute vec2 cold; uniform vec3 glow[2]; varying vec4 vMake; varying vec2 vRun; varying vec3 vP, vN, vCold; void main() { vMake = make; vRun = run; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix) * normal; vCold = cold.x * (cold.y > .5 ? glow[1] : glow[0]); gl_Position = projectionMatrix * viewMatrix * w; }`;
const DEEP_F = `uniform sampler2D skin, lean; uniform float time, left, foot, growth, damp; uniform vec3 grey, hue, glow[2], warm; uniform vec4 flare; varying vec4 vMake; varying vec2 vRun; varying vec3 vP, vN, vCold; ${NOISE} ${LIGHT}
float grain(vec2 q, float k) { return noise2(q * .06 + k) * .45 + noise2(q * .17 + k * 3.) * .3 + noise2(q * .5 + k * 5.) * .25; }
/** How far from the middle of its square, by the longer way, with a torn edge. */ float torn(vec2 p, float by) { vec2 c = abs(p - floor(p / 2.) * 2. - 1.), k = floor(p * 26.) / 26.; return max(c.x, c.y) + (noise2(k * 3.7 + 2.) - .5) * by + (hash2(k * 26.) - .5) * by * .3; }
void main() {
  float kind = floor(vMake.x + .5), seed = vMake.y, open = vMake.w; vec3 n = normalize(vN), an = abs(n), eye = normalize(cameraPosition - vP), albedo, own = vec3(0.); float shine = 0., tight = 18., thing = 0., far_ = .16 + .75 * smoothstep(3.5, 7., length(vP - me)); // what is thin and lies flat is drawn a little stronger far off, or a coarse picture would lose it
 
  vec2 on = an.y > .7 ? vP.xz : an.x > an.z ? vP.zy : vP.xy, q = floor(on * 64.); float g = grain(q, seed);
  if (left < 1. && hash2(floor(on * 22.) + 3.) > left) discard;
  if (kind < .5) { // brick. No wall is the mirror of the one across from it
    float side = an.x > an.z ? sign(vN.x) : 2. * sign(vN.z); vec2 laid = vRun + vec2(an.y < .02 ? side * 1.7 : 0., -foot), w = (floor(vRun * 40.) + vec2(side * 212., 0.)) / 40.; vec4 b = texture2D(skin, laid / vec2(8., 4.)); albedo = b.rgb * 1.4 * hue; vec2 l = texture2D(lean, laid / vec2(8., 4.)).xy - .5;
    if (seed > .5 && vP.y > 1.5 && an.y > .1) { float e = torn(vP.xz, .2); if (e < .56) discard; if (e < .64) albedo *= .25; } // the hole above: bricks have come out of the vault
    vec3 along = an.x > .5 || (an.y > .3 && an.x > an.z) ? vec3(0., 0., 1.) : vec3(1., 0., 0.), up = normalize(cross(n, along)); if (up.y < 0. && an.y < .7) up = -up; n = normalize(n + (along * l.x + up * l.y) * 1.7); shine = .05 + damp * smoothstep(.45, .7, noise2(w * vec2(1.6, .5) + 9.)) * .9; tight = 22.;
    { float cov = noise2(w * 1.15 + 3.) * .58 + noise2(w * 3.9) * .42, row = floor(w.y * 34.), dash = hash2(vec2(floor(w.x * 15. + hash2(vec2(row, 4.)) * 7.), row)); float m = cov + (dash - .5) * .72 + (.5 - vP.y) * .06; if (m > growth) { albedo = mix(vec3(.004, .035, .014), vec3(.018, .15, .04), step(growth + .13, m) * .7 + hash2(floor(w * 40.) + 9.) * .3); n = normalize(vN); shine = .05; } } // growth in short level strokes, as the original strews it
    albedo *= mix(.34, 1., open); if (an.y > .1) albedo *= mix(1., .42, smoothstep(1.34, 1.8, vP.y));
  } else if (kind < 1.5) { float stone = floor(vRun.x / .17), joint = vRun.x > 0. ? step(fract(vRun.x / .17), .07) : 0.; albedo = mix(vec3(.012, .013, .02), vec3(.034, .037, .052), clamp(g * .9 + (hash2(vec2(stone, seed)) - .5) * .35, 0., 1.)) * vMake.z * (1. - joint * .6) * (.3 + .7 * open); shine = .1; }
  else if (kind > 3.5 && kind < 4.5) { albedo = vec3(.62, .36, .085) * (.55 + g * .8) * vMake.z; shine = 1.3; tight = 34.; thing = 1.; }
  else if (kind < 6.5) { albedo = vec3(0.); }
  else if (kind < 7.5) { albedo = vec3(0.); own = glow[0] * vMake.z; thing = 1.; }
  else if (kind < 10.5) { vec2 k = floor(vP.xz * 24.); float r_ = hash2(k); albedo = vec3(.0055, .005, .0065) * (.5 + g); shine = .05 + damp * .5 * smoothstep(.5, .7, noise2(vP.xz * 1.9)); if (r_ > .985) albedo = vec3(.2, .012, .012); else if (r_ > .976) albedo = vec3(.07, .068, .075); if (seed > .5) { float e = torn(vP.xz, .15); if (e < .6) discard; if (e < .685) { albedo = hash2(k + 5.) > .22 ? vec3(.2, .012, .01) : vec3(.03); own = albedo * far_; thing = 2.4; } } }
  else if (kind < 11.5) { vec2 c_ = vP.xz - floor(vP.xz / 2.) * 2. - 1., k_ = floor(vP.xz * 26.) / 26.; float e_ = .95 - length(c_) * 1.05 + (noise2(k_ * 2.7 + 4. + time * .05) - .5) * 1.1 + (noise2(k_ * 7. - time * .13) - .5) * .4; if (e_ < .4) discard; float in_ = clamp((e_ - .4) * 2., 0., 1.); albedo = e_ < .47 ? vec3(.62, .8, .1) : mix(vec3(.1, .16, .008), vec3(.26, .36, .02), step(.62, noise2(k_ * 9. + time * .25) * .7 + in_ * .4)); shine = 2.2; tight = 26.; n = normalize(vec3((noise2(k_ * 9. + time * .3) - .5) * .8, 1., (noise2(k_ * 9. + 20. - time * .3) - .5) * .8)); thing = 1.; }
  else if (kind < 12.5) { float plank = mod(q.y, 14.) < 1. ? .3 : 1.; albedo = (mod(q.x + floor(q.y / 2.), 4.) < 2. ? vec3(.2, .02, .016) : vec3(.27, .036, .026)) * (.6 + g * .8) * vMake.z * plank; shine = .2; thing = 1.; }
  else if (kind < 13.5) { albedo = vec3(.035, .06, .3) * (.6 + g * .8) * vMake.z; shine = 1.; tight = 28.; thing = 1.; }
  else if (kind < 14.5) { albedo = mix(vec3(.03, .018, .01), vec3(.13, .085, .045), g) * vMake.z; }
  else if (kind < 15.5) { albedo = mix(vec3(.2, .12, .04), vec3(.52, .36, .15), step(.5, fract(vP.y * 11. + vP.x * 6. + vP.z * 6.))) * vMake.z; thing = 1.; }
  else if (kind < 16.5) { vec2 k = floor(vRun * 26.) / 26.; float e = 1. - length((k - .5) * vec2(2., 2.)) + (noise2(k * 6. + seed) - .5) * .9; if (e < .3) discard; albedo = seed > 5. ? vec3(.09, .02, .012) : vec3(.006, .007, .009); shine = .5; }
  else if (kind < 17.5) { albedo = vec3(.62, .05, .5) * vMake.z; own = vec3(.2, .012, .17) * vMake.z; thing = 1.; }
  else { albedo = vec3(.5, .03, .02); own = albedo * far_ * .5; thing = 2.4; }
  vec3 to = me - vP; float d = length(to), k = inLine(vP.xz + normalize(vN).xz * .05), lit = fall(d); if (thing > .5) lit = max(lit, .3);
  if (vP.y < -.02) lit *= smoothstep(-.42, -.02, vP.y - min(me.y - 1., 0.)); if (vP.y > 1.9) lit *= smoothstep(.5, 0., vP.y - 1.86 - max(me.y - 1.1, 0.)); // a shaft is black but for its first course
  vec3 ray = vec3(1.2, 1.03, .86) * .86 * lit * (.95 + .05 * sin(time * 9.) * sin(time * 5.3)), half_ = normalize(to / d + eye), col = albedo * ray * (.32 + .68 * max(dot(n, to / d), 0.)) + ray * pow(max(dot(n, half_), 0.), tight) * shine * .16;
  float dots = k < 1. ? step(.93 - k * .1, hash2(floor(on * 18.))) * k * step(.02, k) : 0.; col = col * k * k * k + vec3(.05, .05, .056) * dots * lit * step(k, .98); // a few lighter dots at the mouth of a passage
  col += (albedo + .02) * vCold; if (flare.w > 0.) { vec3 f = flare.xyz - vP; float r = dot(f, f); col += (albedo + .004) * warm * flare.w * (.4 + .6 * max(dot(n, normalize(f)), 0.)) / (.25 + r); } col = col * 1.25 + own;
  float r = length(vP.xz - cameraPosition.xz), m = murk(r + (kind > 6.5 && kind < 7.5 ? -1.6 : thing * -.7)), fine = max(fwidth(on.x), fwidth(on.y)) * 13.; m = m < .002 ? 0. : mix(step(hash2(floor(on * 13.) + 7.), m), m, smoothstep(.4, 1., fine)); gl_FragColor = vec4(mix(col, grey * k * k, m), 1.); }`; // murk only where he looks along a passage: across a corner it is black
/** A creature: the original's drawing, in the same light as the walls. */
export const BEAST_F = `varying vec2 vU; varying vec3 vP; uniform sampler2D map; uniform vec2 dots; uniform float white, left; uniform vec3 grey; ${NOISE} ${LIGHT}
void main() { vec4 c = texture2D(map, vU); vec2 p = floor(vU * dots); float h = hash2(p + 3.); if (c.a < .5 || h * .8 + vU.y * .2 > left) discard; float d = length(me - vP), k = inLine(vP.xz); vec3 a = c.rgb * vec3(1.12, 1.03, .92) * 1.5 * fall(d); if (texture2D(map, vU + vec2(0., 1.2 / dots.y)).a < .5 && h > .45) a += vec3(.09, .11, .15) * fall(d); a *= k * k; a = mix(a, vec3(1.7, 1.6, 1.4), white); float m = step(hash2(p + 11.), murk(length(vP.xz - cameraPosition.xz)) * (1. - white)); gl_FragColor = vec4(mix(a, grey, m), 1.); }`;
export const BEAST_V = 'varying vec2 vU; varying vec3 vP; void main() { vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
/** The weak light that comes down through a hole above, and the breath of a vent: dots that hang in the air. */
export const HAZE_F = `varying vec2 vU; varying vec3 vP; uniform float time, kind; ${NOISE} ${LIGHT} void main() { vec2 k = floor(vU * vec2(20., 34.)); float far = length(vP.xz - cameraPosition.xz), a; vec3 c; if (kind < .5) { float x = abs(vU.x - .5) * 2., wide = mix(1., .62, vU.y); a = smoothstep(wide, wide * .35, x) * smoothstep(0., .35, vU.y) * (.55 + .45 * noise2(vec2(k.x * .3, k.y * .16 - time * .5))) * (.5 + step(.45, hash2(k + floor(time * 1.5))) * .5) * .12; c = vec3(.62, .74, .95); } else { float x = (vU.x - .5) * 2. + sin(vU.y * 5. - time * 1.3) * .25 * vU.y; a = step(.5, noise2(vec2(k.x * .5 + 3., k.y * .4 - time * 2.2)) * (1.25 - abs(x) * 1.4) * (1. - vU.y * .6)) * .4 * (1. - vU.y); c = vec3(.55, .16, .8); } gl_FragColor = vec4(c * a * (1. - smoothstep(8.4, 10.6, far)) * inLine(vP.xz), 1.); }`;

export type DeepLight = Record<string, T.IUniform>;
export function deepMaterial(stone: Stone): { mat: T.ShaderMaterial; u: DeepLight } {
  const { skin, lean } = brickwork(stone), course = 4 / stone.rows, u: DeepLight = { skin: { value: skin }, lean: { value: lean }, time: { value: 0 }, left: { value: 1 }, foot: { value: SPRING % course }, growth: { value: 0.72 }, damp: { value: 0 }, grey: { value: new T.Vector3(...MURK) }, hue: { value: new T.Vector3(1, 1, 1) }, glow: { value: [new T.Vector3(0.55, 1.15, 1.1), new T.Vector3(0.5, 0.62, 0.85)] }, me: { value: new T.Vector3() }, flare: { value: new T.Vector4() }, warm: { value: new T.Vector3(1.5, 0.95, 0.4) } };
  return { mat: new T.ShaderMaterial({ uniforms: u, vertexShader: DEEP_V, fragmentShader: DEEP_F, side: T.DoubleSide }), u };
}
