// The sky behind a fight in the open: it deepens overhead, clouds sail over it, the sun or the moon stands in it, and
// ranges of far mountains lie along the edge of the world. Painted in dots about as big as those of the figures.
import * as T from 'three';
import type { Air } from './light.ts';

export const HEAVEN_U = () => ({ vault: { value: 0 }, omen: { value: 0 }, lens: { value: new T.Vector3() }, zenith: { value: new T.Vector3() }, brim: { value: new T.Vector3() }, orbLit: { value: new T.Vector3() }, orbAt: { value: new T.Vector2() }, land_: { value: 0 } });
/** Needs `back`, `night`, `rain` and `time`. */
export const HEAVEN = `uniform float vault, land_, omen; uniform vec3 lens, zenith, brim, orbLit; uniform vec2 orbAt;
float range_(float a, float seed) { float r = 0., k = 1., f = 3.; for (int i = 0; i < 5; i++) { r += (1. - abs(noise2(vec2(a * f + seed, seed * 3.)) * 2. - 1.)) * k; k *= .5; f *= 2.1; } return r / 1.94; }
float cloud_(vec2 p) { return noise2(p) * .5 + noise2(p * 2.1 + 3.) * .27 + noise2(p * 4.3 + 7.) * .15 + noise2(p * 8.7) * .08; }
/** Round heads crowded together, as a cloud is made of. */
float bulge(vec2 p) { vec2 id = floor(p), f = fract(p); float d = 9.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j), h = vec2(hash2(id + g), hash2(id + g + 31.)); vec2 o = g + h - f; d = min(d, dot(o, o)); } return 1. - min(sqrt(d), 1.); }
vec3 heaven(vec2 p) {
  vec4 w = back * vec4(p * 2. - 1., 1., 1.); vec3 d = normalize(w.xyz / w.w - lens); vec2 q = vec2(atan(d.x, -d.z), asin(clamp(d.y, -1., 1.))); q = (floor(q * 420.) + .5) / 420.; float day = 1. - night;
  vec3 c = mix(brim, zenith, pow(smoothstep(-.01, .34, q.y), .6)); vec2 o = q - orbAt; float r = length(o); c += orbLit * (exp(-r * 9.) * .26 + exp(-r * 3.2) * .1) * (1. - rain); c = mix(c, orbLit * 1.7 + .1, smoothstep(.043, .038, r) * (1. - rain)); if (night > .4) c = mix(c, c * .7, smoothstep(.62, .75, noise2(o * 60. + 20.)) * step(r, .038));
  if (night > .3) { vec2 g = floor(q * 420.); float h = hash2(g), big_ = hash2(floor(g / 2.) + 50.); c += vec3(.8, .88, 1.) * (step(.9962, h) * (.12 + .8 * pow(fract(h * 7777.), 3.)) + step(.9991, big_) * .9) * (.75 + .25 * sin(time * 1.6 + h * 900.)) * night * smoothstep(.02, .2, q.y) * (1. - rain); }
  { float up = max(q.y, .012); vec2 s = vec2(q.x * 3.1 / (.35 + up * 1.8), 1.15 / (.16 + up)) + vec2(time * .02, 4.); float n = cloud_(s), m = cloud_(s + vec2(-.12, .2)), k = smoothstep(.3, .5, n) * smoothstep(-.01, .05, q.y) * smoothstep(.15, .6, rain); vec3 lit = mix(brim * .75 + vec3(.5, .45, .4) * (1. - night) + orbLit * .16, vec3(dot(brim, vec3(.33))) * .72, rain * .7), low = mix(brim, zenith, .55) * .86; c = mix(c, mix(low, lit, smoothstep(-.02, .12, n - m + .035)), k * .9); }
  for (int i = 0; i < 4; i++) { // heaps of white cloud on flat bases, small and low far off, great ones nearer
    float I = float(i), s = .05 + I * .042, base = .075 + I * .058 + hash2(vec2(I, omen)) * .02, h = q.y - base; if (h < -.02 || h > s * 1.7) continue; vec2 u = vec2((q.x + time * .0009 * (1. + I)) / s + omen * (I + 1.) * 1.7 + I * 31., h / s);
    float heap = smoothstep(.47, .8, noise2(vec2(u.x * .42, I + omen))) * (1.05 + .5 * noise2(vec2(u.x * 1.1, 4.))), puff = bulge(u * vec2(1.7, 1.9)) * .74 + bulge(u * 4.1 + 7.) * .2 + noise2(u * 9.) * .06; vec2 u2 = u + vec2(-.1, .13); float puff2 = bulge(u2 * vec2(1.7, 1.9)) * .74 + bulge(u2 * 4.1 + 7.) * .2 + noise2(u2 * 9.) * .06;
    float in_ = heap * (.62 + .72 * puff) - u.y, k = smoothstep(.0, .09, in_) * smoothstep(-.05, .07, u.y + (puff - .5) * .12) * step(.05, heap); if (k <= 0.) continue;
    float sunlit = clamp(.5 + (puff - puff2) * 1.15 + u.y * .42 - smoothstep(.35, .0, u.y) * .35, 0., 1.); vec3 top_ = mix(brim, vec3(1.), .55 * (1. - night)) * (1. - night * .35) + orbLit * .22, under = mix(brim, zenith, .42) * (.95 - .1 * night);
    c = mix(c, mix(under, top_, sunlit), k * (.6 + .1 * I) * (1. - smoothstep(.2, .6, rain))); }
  for (int i = 0; i < 3; i++) { float I = float(i), hi = i == 0 ? range_(q.x * .95, 11.) * .15 - .012 : i == 1 ? range_(q.x * 1.5, 27.) * .085 - .012 : range_(q.x * 2.3, 43.) * .034 - .004 + (.5 + .5 * noise2(vec2(q.x * 60., 2.))) * (.5 - abs(fract(q.x * 70. + noise2(vec2(q.x * 33., 1.)) * 2.) - .5)) * .02; if (q.y > hi) continue;
    float tall = hi - q.y, k = i == 0 ? 26. : i == 1 ? 38. : 60., u = q.x + (noise2(q * k * 1.7 + I * 5.) - .5) * .02, f = 0.; // spurs run down from the crest both ways: what faces the light is where one lies over the other
    for (int j = 0; j < 2; j++) { float J = j == 0 ? 1. : 2.7; f += (noise2(vec2((u + tall * 1.05) * k * J, 3. + I * 7. + tall * k * .3)) - noise2(vec2((u - tall * 1.05) * k * J, 9. + I * 7. + tall * k * .3))) / J; } f = smoothstep(-.1, .14, f); float grit = noise2(q * vec2(190., 150.)) - .5;
    vec3 stone = mix(vec3(.13, .13, .2), vec3(.4, .37, .42), f); if (i == 0) stone = mix(stone, mix(vec3(.45, .54, .74), vec3(.96, .95, .93), f), smoothstep(.052, .03, tall + grit * .03 + (1. - f) * .008) * smoothstep(.045, .075, hi)); if (i == 1) stone = mix(stone, mix(vec3(.05, .1, .08), vec3(.13, .22, .1), f), .75); if (i == 2) stone = mix(vec3(.03, .09, .05), vec3(.1, .2, .06), f); if (land_ > .5) stone = mix(stone, stone.brg * vec3(.95, .7, 1.2), .6);
    vec3 light_ = mix(brim, vec3(dot(brim, vec3(.33))), .4) * 1.55 + orbLit * .12; float veil = i == 0 ? .42 : i == 1 ? .3 : .16; c = mix(stone * light_, brim, clamp(veil + rain * .25 + smoothstep(.05, .0, q.y) * .5, 0., .95)); }
  return c; }`;
const mix = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i] - v) * k);
/** The colours of the sky at this hour: overhead and at the edge of the world. As light. */
export function tints(air: Air, land: number): { zenith: number[]; brim: number[]; orb: number[]; at: [number, number] } {
  const n = air.night, warm = Math.min(1, Math.max(0, (air.amb[0] - air.amb[2]) * 2.4)) * (1 - n), early = air.t < 0.5; let zenith = mix(mix([0.012, 0.085, 0.42], [0.16, 0.17, 0.42], warm), [0.006, 0.011, 0.045], n), brim = mix(mix([0.17, 0.4, 0.74], early ? [1, 0.62, 0.5] : [1.05, 0.42, 0.17], warm), [0.03, 0.055, 0.15], n);
  if (land) { zenith = mix(zenith, [0.13, 0.05, 0.3].map((v) => v * (1 - n * 0.8)), 0.6); brim = mix(brim, [0.62, 0.42, 0.72].map((v) => v * (1 - n * 0.85)), 0.55); } const g = (c: number[]) => (c[0] + c[1] + c[2]) / 3; zenith = mix(zenith, Array(3).fill(g(zenith) * 0.8 + 0.05 * (1 - n)), air.rain * 0.85); brim = mix(brim, Array(3).fill(g(brim) * 0.55), air.rain * 0.8);
  return { zenith, brim, orb: mix(mix([1, 0.95, 0.8], [1.3, 0.62, 0.25], warm), [0.62, 0.72, 0.95], n), at: n > 0.6 ? [0.3, 0.27] : [Math.tanh(air.sun * 2) * 0.42, 0.36 - warm * 0.27] };
}
