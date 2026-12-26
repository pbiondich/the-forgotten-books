// The last pass over every 3D picture: soft shade where things meet, a narrow band of sharpness as if the land were a
// model on a table, weather, haze, the bloom of bright things, and the colours of the print.
import { NOISE } from './mason.ts';
import { SKY_BODY, SKY_HEAD } from './weather3d.ts';

import { HEAVEN } from './heaven.ts';

/** From light to paper, for a `col` in the shader: the curve, the split of cool shade and warm light, and a little noise against bands. */
export const PRINT = `col = max(col, 0.); col = col * (2.1 * col + .16) / (col * (1.72 * col + .62) + .16); // a print: deep shade kept, bright light rolled off
  { float t = dot(col, vec3(.3, .6, .1)); col = mix(col * vec3(.93, .98, 1.1), col * vec3(1.045, 1.005, .94), smoothstep(.02, .5, t)); } // cool in the shade, warm in the light
  col = clamp(col, 0., 1.); col = mix(12.92 * col, 1.055 * pow(max(col, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, col)); gl_FragColor = vec4(col + (hash2(gl_FragCoord.xy + 3.) - .5) / 255., 1.);`;
export const LENS_V = `varying vec2 uv0; void main() { uv0 = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
export const LENS_F = `varying vec2 uv0; uniform sampler2D pic, deep; uniform vec2 size; uniform float near, far, focus, time, rain, night, blur; uniform vec3 haze, burst; uniform vec4 warp, wash; ${NOISE}
${SKY_HEAD}
${HEAVEN}
float zAt(vec2 p) { float d = texture2D(deep, p).r; return near * far / (far - d * (far - near)); }
float coc(float z) { float q = (z - focus) / focus; return q > 0. ? smoothstep(.12, .95, q) : smoothstep(.2, .5, -q) * .8; }
/** Shade in corners and round the feet of things: a spot whose neighbours on both sides stand nearer than a flat sheet would is in a hollow. */
float hollow(vec2 p, float z) {
  float own = 1. / z, sum = 0., turn = hash2(gl_FragCoord.xy) * 1.5708, wide = 1.1 * size.y / z; // the reach is about a third of a square, whatever the zoom
  for (int i = 0; i < 6; i++) { float a = turn + float(i) * .5236, r = wide * (.22 + .13 * float(i % 3) * 2.); vec2 o = vec2(cos(a), sin(a)) * r / size; float u = 1. / zAt(p + o), v = 1. / zAt(p - o), c = ((u + v) * .5 - own) * z; sum += smoothstep(.0008, .012, c) * smoothstep(.09, .03, max(u, v) * z - 1.); }
  return 1. - sum / 6. * .62; }
vec3 bright(vec2 p, float lod, float wide) { vec3 b = vec3(0); for (int i = 0; i < 4; i++) b += textureLod(pic, p + (vec2(i & 1, i >> 1) - .5) * wide / size, lod).rgb; b *= .25; float l = max(b.r, max(b.g, b.b)); return b * smoothstep(.42, 1.1, l); }
void main() {
  vec2 uv0 = uv0; if (warp.w != 0.) { vec2 d = (uv0 - warp.xy) * vec2(size.x / size.y, 1.); float r = length(d), w = exp(-pow((r - warp.z) * 9., 2.)) * warp.w; uv0 = clamp(uv0 - d / max(r, .001) * w * vec2(size.y / size.x, 1.), .001, .999); }
  float z = zAt(uv0), c = coc(z); vec3 sum = texture2D(pic, uv0).rgb; float n = 1.;
  for (int i = 1; i < 18; i++) { float a = float(i) * 2.39996, r = sqrt(float(i) / 17.); vec2 q = uv0 + vec2(cos(a), sin(a)) * r * blur / size; float zq = zAt(q), k = zq < z - .6 ? coc(zq) : c; k = smoothstep(r - .25, r + .05, k * 1.05); sum += min(texture2D(pic, q).rgb, vec3(3.)) * k; n += k; }
  vec3 col = sum / n; if (z < far * .9) col *= mix(hollow(uv0, z), 1., c * .7);
  ${SKY_BODY}
  col = mix(col, haze, vault > .5 ? clamp((z - focus * 1.6) / (focus * 5.5), 0., .66) : clamp((z - focus * 1.25) / (focus * 1.9), 0., .75));
  if (vault > .5 && z > far * .97) col = heaven(uv0);
  if (vault > .5) { // grass and leaves close to the glass, dark and out of focus, stand in the two near corners
    vec2 p = vec2((uv0.x - .5) * size.x / size.y, uv0.y); float side = abs(p.x) / (.5 * size.x / size.y), tall = smoothstep(.45, 1.02, side) * .36, shut = 0.; if (tall > .01) { p.x += sin(time * .8 + p.x * 3.) * .012 * p.y;
    for (int i = 0; i < 2; i++) { float I = float(i), lean_ = sign(p.x) * -.35 * (I - .4), u = (p.x + p.y * lean_) * (15. + I * 9.) + I * 7.3 + omen, id = floor(u), f = abs(fract(u) - .5) * 2., high = tall * (.35 + .75 * hash2(vec2(id, I + 3.))); shut = max(shut, smoothstep(high, high - .1, p.y + f * f * .07) * smoothstep(1.05, .35, f + p.y / max(high, .01) * .5)); }
    shut = max(shut, smoothstep(tall * .75, -tall * .15, p.y) * .85); col = mix(col, vec3(.012, .03, .012) + haze * vec3(.035, .06, .04), shut * .9); } }
  if (rain > .02) for (int i = 0; i < 2; i++) { float s = 1. + float(i) * .6; vec2 p = uv0 * size / size.y * 26. * s; p.x += p.y * .16; vec2 cell = vec2(floor(p.x * 2.2), 0.); float h = hash2(cell + float(i) * 17.), y = p.y * .16 + time * (2.1 + h) + h * 40.; if (hash2(vec2(cell.x, floor(y))) > .72 && fract(y) < .32 && fract(p.x * 2.2) < .16) col += (haze * .5 + .05) * rain * .5 * air; }
  col += (bright(uv0, 2., 5.) * .3 + bright(uv0, 4., 20.) * .42 + bright(uv0, 6., 72.) * .4) * (.34 + night * .75) * (vault > .5 && z > far * .97 ? .3 + night * .6 : 1.); // light spills over from what is bright
  vec2 v = uv0 - .5; col *= 1. - dot(v, v) * .62; float l = dot(col, vec3(.3, .6, .1)); col = mix(vec3(l), col, 1.02); col = mix(col, wash.rgb * (l * 1.5 + .04), wash.a) + burst;
  ${PRINT} }`;
