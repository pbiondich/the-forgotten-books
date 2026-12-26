// The sea, and every pond and moat in the towns. It keeps to a grid of dots like the rest of the painting, but the dots
// are lit as real water would be: swell and ripples that lean, sand showing through the shallows with light playing on it,
// a sky lying on the far water, a glittering path towards the sun or moon, and surf that rolls in and draws back.
import { NOISE } from './mason.ts';

export const SEA_V = `varying vec3 at; void main() { vec4 w = modelMatrix * vec4(position, 1.); at = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
// The towns put colours of their own in place of the four written out in full here, and move the map of the shore: see town3d.ts.
export const SEA_F = `varying vec3 at; uniform sampler2D shoreMap; uniform vec2 land; uniform float time, night, rain, tide; uniform vec3 amb, glow, sunward; ${NOISE}
vec3 wave(vec2 p, vec2 dir, float len, float speed, float high) { float k = 6.2832 / len, f = dot(p, dir) * k + time * speed; return vec3(dir * k * high * cos(f), high * sin(f)); } // the lean of one wave, and its height
void main() {
  vec2 p = (floor(at.xz * 30.) + .5) / 30.; float d = -(texture2D(shoreMap, p / land).r - .5) * 6.;
  if (d < -.45) { gl_FragColor = vec4(vec3(.1, .2, .05) * amb, 1.); return; } // land still being built
  vec2 bent = p + vec2(noise2(p * .7 + time * .05), noise2(p * .7 + 31. - time * .04)) * 1.3; float open = smoothstep(.1, 1.6, d), wild = 1. + rain * .8;
  vec3 w = wave(bent, vec2(.8, .6), 3.1, .9, .03) + wave(bent, vec2(-.35, .94), 1.7, 1.25, .016) + wave(bent, vec2(.96, -.28), .93, 1.9, .0075) + wave(bent + 4., vec2(.5, .87), .57, 2.4, .0042) + wave(bent * 1.1, vec2(-.8, .6), .36, 3.1, .0022);
  vec2 e = vec2(.09, 0.), q = p * vec2(2.6, 4.4) + vec2(time * .22, -time * .3); float h0 = noise2(q); vec2 fine = vec2(noise2(q + e.xy * 4.) - h0, noise2(q + e.yx * 4.) - h0) * .42;
  vec3 n = normalize(vec3(-(w.xy + fine) * wild * mix(.5, 1., open), 1.).xzy), eye = normalize(cameraPosition - at);
  float swell = w.z * 9. + .5, big = noise2(p * vec2(.16, .24) + vec2(time * .012, 7.)) * .6 + noise2(p * vec2(.5, .8) - time * .02) * .4;
  vec3 deep = vec3(.012, .06, .16), mid = vec3(.02, .13, .29), shoal = vec3(.1, .42, .47); if (tide > 0.) { deep = vec3(.03, .018, .1); mid = vec3(.055, .055, .2); shoal = vec3(.13, .4, .42); }
  vec3 c = mix(mid, deep, smoothstep(.7, 2.6, d + (big - .5) * 1.6)); c = mix(shoal, c, smoothstep(.05, .95, d + (big - .5) * .5)); c *= .78 + .5 * clamp(swell, 0., 1.);
  float face = clamp(dot(n, normalize(vec3(-.35, .75, .55))), 0., 1.); c *= .35 + 1.15 * smoothstep(.62, 1., face); // the near side of each wave is clear and bright, the far side dark
  float low_ = clamp((amb.r - amb.b) * 2.2, 0., 1.) * (1. - night); vec3 amb = mix(amb, vec3(.62, .46, .66), low_ * .75); vec3 lit = c * amb * 1.25;
  float fres = .03 + .97 * pow(1. - clamp(dot(n, eye), 0., 1.), 5.); vec3 skyward = mix(amb * vec3(.4, .58, .8), amb * vec3(.95, .92, .88), .25 + .3 * big) + glow * .05; lit = mix(lit, skyward, clamp(fres * 1.15, 0., .75) * open);
  if (d < 1.1) { vec2 a = p * 2.3 + n.xz * 1.5, b = vec2(time * .16, -time * .12); float net = 1. - abs(noise2(a + b) - noise2(a * 1.27 - b + 9.)) * 5.; lit += shoal * glow * pow(max(net, 0.), 5.) * smoothstep(1.1, .25, d) * .34 * (1. - rain) * (1. - night); } // light playing on the sand
  // the sun's road, and at night the moon's
  vec3 s = normalize(vec3(sunward.x * .9, .74, -.62)), half_ = normalize(s + eye); vec3 g = normalize(vec3(n.x * 1.25, n.y, n.z * 1.25)); float spec = pow(max(0., dot(g, half_)), 420.), road = pow(max(0., dot(g, half_)), 40.);
  float spark = hash2(floor(p * 30.) + 7.), blink = pow(.5 + .5 * sin(time * (1.2 + spark * 2.2) + spark * 90.), 3.); // each dot of the sea catches the light in its own time
  lit += (glow * (1. - night) * vec3(1.05, .98, .84) + vec3(.55, .72, 1.05) * night) * (spec * (.12 + blink * 2.6 * step(.3, spark)) + road * .075) * (1. - rain * .92) * smoothstep(.12, .5, d);
  // surf: lines of foam roll in and thin out, and a lace of it is left behind on the sand
  float warp_ = noise2(p * 1.6) * .34 + noise2(p * 5.2 + 3.) * .1, roll = fract((d + warp_) * 1.05 + time * .13), far_ = smoothstep(.95, .2, d + warp_ * .6), lace = noise2(p * 7. + vec2(time * .12, 0.)) * .6 + noise2(p * 15. - time * .1) * .4;
  float crest = smoothstep(.0, .05, roll) * smoothstep(.26, .06, roll) * far_, edge = d + sin(time * .82 + noise2(p * .9) * 7.) * .05, foam = crest * smoothstep(.36, .62, lace + crest * .24) * .8 + smoothstep(.115, .045, edge + lace * .1) + smoothstep(.34, .1, edge) * smoothstep(.54, .66, lace) * .7;
  foam += smoothstep(.76, .9, swell * .62 + lace * .5) * smoothstep(1.2, 2.2, d) * (.12 + rain * .4); // white caps, mostly in bad weather
  foam = clamp(foam, 0., 1.); lit = mix(lit, vec3(.75, .88, .88) * (amb * .95 + glow * .12) * (.8 + .28 * lace), foam * .92);
  if (rain > .05) { vec2 c2 = p * 3.4, id = floor(c2), f = fract(c2) - .5; float h = hash2(id), t = fract(time * (.9 + h * .6) + h * 9.), r = length(f + (vec2(h, hash2(id + 8.)) - .5) * .5); lit += amb * smoothstep(.06, .0, abs(r - t * .4)) * (1. - t) * .3 * rain; }
  gl_FragColor = vec4(lit, clamp(.34 + d * 1.35 + foam * .7 + fres * open * .4, 0., 1.)); }`;
