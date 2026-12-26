// The sea, and every pond and moat in the towns. It keeps to a grid of dots like the rest of the painting, but the dots
// are lit as real water would be: swell and ripples that lean, sand showing through the shallows with light playing on it,
// a sky lying on the far water, a glittering path towards the sun or moon, and surf that rolls in and draws back.
import { NOISE } from './mason.ts';

export const SEA_V = `varying vec3 at; void main() { vec4 w = modelMatrix * vec4(position, 1.); at = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
// The towns put colours of their own in place of the four written out in full here, and move the map of the shore: see town3d.ts.
export const SEA_F = `varying vec3 at; uniform sampler2D shoreMap; uniform vec2 land; uniform float time, night, rain, tide; uniform vec3 amb, glow, sunward; ${NOISE}
float choppy(vec2 p) { float a = 1. - abs(noise2(p) * 2. - 1.), b = 1. - abs(noise2(p * vec2(2.1, 1.9) + 5.) * 2. - 1.); return a * a * .82 + b * b * .18; } // waves with a sharp crest and a round trough
/** The height of the sea at a spot: a long swell, wind waves across it in two directions, and chop. */
float sea(vec2 p, float t) { float a = noise2(p * .5 + t * .1) * 1.4; vec2 q = mat2(.97, .24, -.24, .97) * p, r = mat2(.93, -.37, .37, .93) * p; float s = noise2(p * .21 + 3.) ; return choppy(q * vec2(.38, 1.35) + vec2(a - t * .08, t * .32)) * .5 + choppy(r * vec2(.8, 2.9) + vec2(t * .2, a * 1.6 + t * .42)) * (.16 + .2 * s) + choppy(q * vec2(2.2, 6.1) + vec2(-t * .5, t * .7 + a * 3.)) * (.2 - .1 * s) + noise2(p * 1.1 + a) * .1; }
void main() {
  vec2 p = (floor(at.xz * 48.) + .5) / 48.; vec2 chart = texture2D(shoreMap, p / land).rg; float d = -(chart.r - .5) * 6., wide = smoothstep(.2, .8, chart.g); // how far from land, and whether this is the sea or a pond
  if (d < -.45) { gl_FragColor = vec4(vec3(.1, .2, .05) * amb, 1.); return; } // land still being built
  if (d < .03) discard;
  float open = smoothstep(.1, 1.6, d) * mix(.45, 1., wide), wild = 1. + rain * .6, far = length(cameraPosition - at);
  float h = sea(p, time), e = .05; vec2 lean = vec2(sea(p + vec2(e, 0.), time) - h, sea(p + vec2(0., e), time) - h) / e;
  vec3 n = normalize(vec3(-lean * .115 * wild * mix(.35, 1., open), 1.).xzy), eye = normalize(cameraPosition - at);
  float big = noise2(p * vec2(.16, .24) + vec2(time * .012, 7.)) * .6 + noise2(p * vec2(.5, .8) - time * .02) * .4;
  vec3 deep = vec3(.012, .06, .16), mid = vec3(.02, .13, .29), shoal = vec3(.1, .42, .47); if (tide > 0.) { deep = vec3(.03, .018, .1); mid = vec3(.055, .055, .2); shoal = vec3(.13, .4, .42); }
  vec3 c = mix(mid, deep, smoothstep(.7, 2.8, d + (big - .5) * 1.6)); c = mix(shoal, c, smoothstep(.05, 1.05, d + (big - .5) * .5));
  c *= mix(1., .62 + .72 * smoothstep(.15, .8, h), open); c = mix(c, shoal * .8, smoothstep(.62, .95, h) * .24 * open); // light comes through the thin top of a wave
  float face = clamp(dot(n, normalize(vec3(-.35, .75, .55))), 0., 1.); c *= .45 + .95 * smoothstep(.55, 1., face);
  float low_ = clamp((amb.r - amb.b) * 2.2, 0., 1.) * (1. - night); vec3 amb = mix(amb, vec3(.62, .46, .66), low_ * .75); vec3 lit = c * amb * 1.25;
  float fres = .03 + .97 * pow(1. - clamp(dot(n, eye), 0., 1.), 5.); vec3 skyward = mix(amb * vec3(.24, .46, .78), amb * vec3(.7, .84, .95), .12 + .3 * big) + glow * .05; lit = mix(lit, skyward, clamp(fres * .9, 0., .6) * open);
  if (d < 1.1) { vec2 a = p * 2.3 + n.xz * 1.5, b = vec2(time * .16, -time * .12); float net = 1. - abs(noise2(a + b) - noise2(a * 1.27 - b + 9.)) * 5.; lit += shoal * glow * pow(max(net, 0.), 5.) * smoothstep(1.1, .25, d) * .3 * (1. - rain) * (1. - night); } // light playing on the sand
  // the sun's road, and at night the moon's
  vec3 s = normalize(vec3(sunward.x * .9, .74, -.62)), half_ = normalize(s + eye); vec3 g = normalize(vec3(n.x * 1.25, n.y, n.z * 1.25)); float road = pow(max(0., dot(vec3(0., 1., 0.), half_)), 26.), glint = pow(max(0., dot(g, half_)), 60.);
  float spark = hash2(floor(p * vec2(24., 48.)) + 7.), blink = pow(.5 + .5 * sin(time * (1.2 + spark * 2.2) + spark * 90.), 6.); // each dot of the sea catches the light in its own time
  lit += (glow * (1. - night) * vec3(1.05, .98, .84) + vec3(.55, .72, 1.05) * night) * (glint * (.03 + road * .12) + step(.62, h) * step(.86, spark) * blink * (.25 + road * 2.6)) * (1. - rain * .92) * smoothstep(.2, .9, d) * mix(.35, 1., wide);
  // surf: a thin bright line where the water ends, broken here and there, and rollers that come in from the open sea
  float warp_ = noise2(p * 1.6) * .34 + noise2(p * 5.2 + 3.) * .1, breath = sin(time * .82 + noise2(p * .9) * 7.) * .035, edge = d - .075 - breath * wide - noise2(p * 6.) * .05, lace = noise2(p * 7. + vec2(time * .12, 0.)) * .6 + noise2(p * 17. - time * .1) * .4;
  float line = smoothstep(.05, .015, abs(edge)) * smoothstep(.3, .52, noise2(p * 2.1 + time * .05) + wide * .16), wet = smoothstep(.04, -.02, edge);
  float roll = fract((d + warp_) * 1.15 + time * .11), out_ = (d + warp_ * .6), crest = smoothstep(.0, .03, roll) * smoothstep(.17, .04, roll) * smoothstep(1.05, .45, out_) * smoothstep(.1, .25, d) * smoothstep(.42, .6, noise2(p * 1.3 + floor((d + warp_) * 1.15 + time * .11) * 7.) + wide * .06), veil = smoothstep(.55, .0, roll) * smoothstep(.9, .3, out_) * step(.58, lace);
  float foam = line * mix(.55, .95, wide) + wide * (crest * step(.36, lace + crest * .2) * .85 + veil * .28);
  foam += wide * smoothstep(.8, .9, h + (lace - .5) * .3) * smoothstep(1.4, 2.4, d) * (.05 + rain * .6); // white caps, mostly in bad weather
  foam = clamp(foam, 0., 1.); lit = mix(lit, vec3(.75, .88, .88) * (amb * .95 + glow * .12) * (.82 + .22 * lace), foam * .9);
  if (rain > .05) { vec2 c2 = p * 3.4, id = floor(c2), f = fract(c2) - .5; float h = hash2(id), t = fract(time * (.9 + h * .6) + h * 9.), r = length(f + (vec2(h, hash2(id + 8.)) - .5) * .5); lit += amb * smoothstep(.06, .0, abs(r - t * .4)) * (1. - t) * .3 * rain; }
  gl_FragColor = vec4(lit, clamp((.2 + d * 1.5) * (1. - wet * .5) + foam * .8 + fres * open * .4, 0., 1.)); }`;

/** Which spots of a chart belong to the open sea and which to a pond or a moat, 255 or 0. `dist` is above 127 on land; the edge of the chart is sea. */
export function openSea(dist: Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(w * h), todo: number[] = [], reach = (i: number, far: Uint8Array | null) => { if (out[i] || (!far && dist[i] > 127)) return; out[i] = 255; todo.push(i); };
  for (let x = 0; x < w; x++) { reach(x, null); reach((h - 1) * w + x, null); } for (let y = 0; y < h; y++) { reach(y * w, null); reach(y * w + w - 1, null); }
  const spread = (list: number[], far: Uint8Array | null) => { for (const i of list) { const x = i % w; if (x) reach(i - 1, far); if (x < w - 1) reach(i + 1, far); if (i >= w) reach(i - w, far); if (i < w * (h - 1)) reach(i + w, far); } };
  while (todo.length) spread(todo.splice(0), null);
  for (let n = 0; n < 2; n++) { const rim: number[] = []; for (let i = 0; i < w * h; i++) if (out[i]) rim.push(i); spread(rim, dist); todo.length = 0; } // a little way up the beach, so that the two do not mix along the shore
  return out;
}
