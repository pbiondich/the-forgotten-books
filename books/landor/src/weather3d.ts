// Weather in the 3D world: cloud shadows, mist, wet and white ground, low sunbeams, lightning, and
// things that drift down through the air. All of it is for show and none of it touches the rules.
import * as T from 'three';
import { OPEN, SHELTER } from './shelter.ts';

export type Drift = 'snow' | 'petals' | 'leaves' | 'ash' | 'motes';
/** For the last pass over the picture. It works out from the depth where in the world each dot lies, and asks whether a roof is over it. */
export const SKY_U = () => ({ roofs: { value: OPEN.map as T.Texture }, plot: { value: OPEN.plot }, back: { value: new T.Matrix4() }, open: { value: 0 }, fog: { value: 0 }, snow: { value: 0 }, gold: { value: 0 }, wind: { value: 0 }, clear: { value: new T.Vector3(0, 0, 3) } });
export const SKY_HEAD = `${SHELTER}
uniform mat4 back; uniform float open, fog, snow, gold, wind; uniform vec3 clear;
vec3 placeAt(vec2 p) { vec4 w = back * vec4(p * 2. - 1., texture2D(deep, p).r * 2. - 1., 1.); return w.xyz / w.w; }
/** Which way a surface faces: up is y. The nearer neighbour on each side is used, so edges stay clean. */
vec3 faceAt(vec2 p, vec3 at) { vec2 e = 1. / size; vec3 a = placeAt(p + vec2(e.x, 0.)) - at, b = at - placeAt(p - vec2(e.x, 0.)), c = placeAt(p + vec2(0., e.y)) - at, d = at - placeAt(p - vec2(0., e.y)); return normalize(cross(dot(a, a) < dot(b, b) ? a : b, dot(c, c) < dot(d, d) ? c : d)); }`;
export const SKY_BODY = `float sky = open, air = open; // how much weather reaches this dot, and how much is seen falling in front of it
  if (open > .01) {
    vec3 at = placeAt(uv0), roof = roofAt(at); float day = 1. - night; sky *= 1. - smoothstep(.15, .5, roof.x); air *= 1. - smoothstep(.7, .8, roof.x); // dry right up to the doorstep, with the rain still falling past the outside of a wall
    if (day > .05 && rain < .9) { vec2 q = at.xz * .085 + vec2(time * .035, time * .012); float shade = smoothstep(.5, .7, noise2(q) * .65 + noise2(q * 2.3 + 9.) * .35); col *= 1. - vec3(.36, .33, .25) * shade * day * (1. - rain * .8) * sky; }
    if (sky > .01 && (rain > .05 || snow > .02)) {
      vec3 face = faceAt(uv0, at); float flat_ = smoothstep(.93, .985, face.y);
      if (rain > .05 && at.y > -.06 && at.y < .9) { // puddles, with rings where drops fall
        vec2 dot2 = floor(at.xz * 32.) / 32.; float dip = noise2(dot2 * 1.3 + 40.) * .62 + noise2(dot2 * 3.7) * .26 + noise2(dot2 * 9.) * .12, out_ = flat_ * rain * sky; if (plot.x > 1.5) out_ *= (1. - roof.z) * step(at.y, .12);
        float pool = smoothstep(.69, .71, dip) * out_, damp = smoothstep(.55, .7, dip) * out_; col *= 1. - vec3(.34, .3, .24) * rain * flat_ * sky * .55 - vec3(.3, .28, .24) * damp; vec2 c = at.xz * 3.; float ring = 0.;
        for (int i = 0; i < 2; i++) { vec2 q = c + float(i) * 7.3, id = floor(q), f = fract(q) - .5; float h = hash2(id + 3.), t = fract(time * (1.1 + h * .5) + h * 9.), r = length(f + (vec2(h, hash2(id + 8.)) - .5) * .4); ring += smoothstep(.05, .0, abs(r - t * .42)) * (1. - t); }
        float sheen = .5 + .5 * noise2(vec2(at.x * .7 + time * .12, at.z * 2.6 - at.x * .3)); sheen = mix(sheen, .35, smoothstep(.75, .7, dip) * .8); // the sky lies in the middle of a pool, its bank darkens the edge
        col = mix(col, col * .34 + haze * vec3(.82, .95, 1.1) * (.05 + .42 * sheen * sheen * sheen + .5 * smoothstep(.8, .9, sheen)), pool * .92); col += haze * ring * (pool * .55 + .1 * flat_) * rain * sky; }
      if (snow > .02 && at.y > -.05) { float lie = smoothstep(.62, .86, face.y + (noise2(at.xz * 5.) - .5) * .3) * smoothstep(1. - snow, 1.25 - snow, noise2(at.xz * .9 + 5.) * .55 + .45); if (plot.x < 1.5) lie *= 0.; /* land, rock and trees carry their own snow */ vec3 white = (haze * 1.02 + .03) * vec3(1.02, 1.05, 1.12); float lum = dot(col, vec3(.35, .5, .15)); col = mix(col, white * mix(vec3(.3, .42, .66), vec3(1.02), smoothstep(.02, .34, lum)) * (.86 + .2 * noise2(at.xz * 2.7)), lie * .88 * sky); }
    }
    if (fog > .01) { // mist lies low and rolls, but parts around the hero, who must always be easy to find
      float low = exp(-max(at.y, 0.) * 1.5), roll = noise2(at.xz * .32 + vec2(time * .05, time * .02)) * .6 + noise2(at.xz * .9 - vec2(time * .07, 0.)) * .4; col = mix(col, haze * 1.12 + .012, clamp(fog * sky * (low * smoothstep(.32, .88, roll) * .64 + .05), 0., .7) * mix(.25, 1., smoothstep(clear.z * .25, clear.z, length(at.xz - clear.xy)))); }
    if (gold > .02) { vec2 q = uv0 * vec2(size.x / size.y, 1.); float ray = noise2(vec2((q.x + q.y * .55) * 7., time * .06)) * .6 + noise2(vec2((q.x + q.y * .55) * 17., time * .09 + 5.)) * .4; col += vec3(1., .62, .3) * smoothstep(.48, .85, ray) * gold * sky * (.03 + .07 * uv0.y); }
  }
  if (snow > .02) for (int i = 0; i < 3; i++) { float s = 9. + float(i) * 6.; vec2 p = uv0 * size / size.y * s; p += vec2(sin(time * .7 + p.y * .6 + float(i)) * .4 - time * (.35 + wind) , time * (1.5 + float(i) * .3)); vec2 id = floor(p), f = fract(p) - .5; float h = hash2(id + float(i) * 31.); if (h > .72 && length(f - (vec2(hash2(id + 5.), h * 3. - 2.4) - .5) * .5) < .05 + .05 * hash2(id + 2.)) col = mix(col, haze * 1.5 + .12, .85 * air * min(1., snow * 1.4)); }`;

const LOOK: Record<Drift, { tint: [number, number, number][]; fall: number; sway: number; size: number; n: number }> = {
  snow: { tint: [[0.9, 0.94, 1]], fall: 0.55, sway: 0.35, size: 0.05, n: 1 },
  petals: { tint: [[1, 0.62, 0.75], [1, 0.8, 0.88], [0.95, 0.5, 0.68]], fall: 0.28, sway: 0.7, size: 0.07, n: 0.5 },
  leaves: { tint: [[0.85, 0.32, 0.06], [0.9, 0.55, 0.08], [0.6, 0.16, 0.05]], fall: 0.34, sway: 0.8, size: 0.09, n: 0.4 },
  ash: { tint: [[0.28, 0.26, 0.26], [0.16, 0.15, 0.15], [1.9, 0.55, 0.12]], fall: 0.16, sway: 0.5, size: 0.05, n: 0.7 },
  motes: { tint: [[0.35, 1.5, 1.25], [1.15, 0.6, 1.7], [0.4, 0.95, 1.7]], fall: -0.1, sway: 1.1, size: 0.05, n: 0.3 }, // the Realm of Sorcerers: specks of light that rise
};
const MANY = 240, WIDE = 18, HIGH = 5;
/** Petals, leaves, ash or snow in the air around the hero. One mesh, moved entirely on the graphics chip. */
export class Flurry {
  readonly mesh: T.Mesh; private u = { hero: { value: new T.Vector3() }, time: { value: 0 }, fall: { value: 0 }, sway: { value: 0 }, dot_: { value: 0 }, part: { value: 0 }, amb: { value: new T.Vector3() }, roofs: { value: OPEN.map as T.Texture }, plot: { value: OPEN.plot }, tints: { value: [new T.Vector3(), new T.Vector3(), new T.Vector3()] } };
  constructor() {
    const p: number[] = [], u: number[] = [], s: number[] = [], ix: number[] = [], h = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
    for (let i = 0; i < MANY; i++) { for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { p.push(h(i) * WIDE, h(i + 500) * HIGH, h(i + 900) * WIDE); u.push(a, b); s.push(i / MANY, h(i + 1300)); } const k = i * 4; ix.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('seed', new T.Float32BufferAttribute(s, 2)); g.setIndex(ix);
    this.mesh = new T.Mesh(g, new T.ShaderMaterial({ uniforms: this.u, side: T.DoubleSide, vertexShader: `${SHELTER}
      attribute vec2 seed; uniform vec3 hero, tints[3]; uniform float time, fall, sway, dot_, part; varying vec3 c; varying vec2 q;
      void main() { q = uv; float w = 6.283 * seed.y; int k = int(floor(fract(seed.y * 7.) * 3.)); c = k == 0 ? tints[0] : k == 1 ? tints[1] : tints[2]; float t = time * (.75 + seed.y * .5);
      vec3 at = position + vec3(t * .35 + sin(t * 1.3 + w) * sway, -t * fall, t * .12 + cos(t * 1.1 + w) * sway * .6); at.xz = hero.xz + mod(at.xz - hero.xz, ${WIDE}.) - ${WIDE / 2}.; at.y = mod(at.y, ${HIGH}.);
      vec4 v = viewMatrix * vec4(at, 1.); float a = t * 2. + w; vec2 o = (uv - .5) * dot_ * vec2(1., .45 + .55 * abs(sin(a))); v.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * o; vec3 seen = cameraPosition + (at - cameraPosition) * cameraPosition.y / max(.1, cameraPosition.y - at.y); vec4 r = texture2D(roofs, (seen.xz + 1.) / plot); // none indoors, and none in front of a room you can see into
      gl_Position = seed.x < part && roofAt(at).x < .5 && (r.x < .75 || r.y < .7) ? projectionMatrix * v : vec4(2., 2., 2., 1.); }`,
      fragmentShader: `varying vec3 c; varying vec2 q; uniform vec3 amb; void main() { if (length(q - .5) > .5) discard; gl_FragColor = vec4(max(c.r, max(c.g, c.b)) > 1.2 ? c : c * amb, 1.); }` }));
    this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  update(kind: Drift | null | undefined, x: number, z: number, time: number, amb: T.Vector3, roofs = OPEN) {
    this.mesh.visible = !!kind; if (!kind) return; const k = LOOK[kind], u = this.u; u.roofs.value = roofs.map; u.plot.value = roofs.plot; u.hero.value.set(x, 0, z); u.time.value = time; u.fall.value = k.fall; u.sway.value = k.sway; u.dot_.value = k.size; u.part.value = k.n; u.amb.value.copy(amb); for (let i = 0; i < 3; i++) u.tints.value[i].set(...k.tint[i % k.tint.length]);
  }
}
