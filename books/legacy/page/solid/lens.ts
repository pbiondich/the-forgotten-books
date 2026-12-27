// The last pass over every picture of the solid world: soft shade where things meet, the spill of bright light, a breath of haze, and the colours of the print.
// After Landor's src/lens3d.ts, without its weather and its blur: this book is sharp from edge to edge, with bold areas of one colour (docs/distinctives.md).
import * as T from 'three';
import { NOISE, PRINT } from './kit.ts';

const LENS_V = 'varying vec2 uv0; void main() { uv0 = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const LENS_F = `varying vec2 uv0; uniform sampler2D pic, deep; uniform vec2 size; uniform float near, far, shade, reach, spill, floor_, edge, blank, veil, sky, clock; uniform vec3 haze, wash; uniform vec2 thick, lost; ${NOISE}
float zAt(vec2 p) { float d = texture2D(deep, p).r; return near * far / (far - d * (far - near)); }
/** A spot whose neighbours on both sides stand nearer than a flat sheet would is in a hollow. */
float hollow(vec2 p, float z) { float own = 1. / z, sum = 0., turn = hash2(gl_FragCoord.xy) * 1.5708, wide = reach * size.y / z; for (int i = 0; i < 6; i++) { float a = turn + float(i) * .5236, r = min(wide, size.y * .2) * (.22 + .26 * float(i % 3)); vec2 o = vec2(cos(a), sin(a)) * r / size; float u = 1. / zAt(p + o), v = 1. / zAt(p - o), c = ((u + v) * .5 - own) * z; sum += smoothstep(.001, .016, c) * smoothstep(.12, .04, max(u, v) * z - 1.); } return 1. - sum / 6. * shade; }
vec3 bright(vec2 p, float lod, float wide) { vec3 b = vec3(0); for (int i = 0; i < 4; i++) b += textureLod(pic, p + (vec2(i & 1, i >> 1) - .5) * wide / size, lod).rgb; b *= .25; float l = max(b.r, max(b.g, b.b)); return b * smoothstep(floor_, floor_ * 2.6, l); }
void main() {
  vec3 col = texture2D(pic, uv0).rgb; float z = zAt(uv0); if (shade > 0. && z < far * .95 && z < lost.y) col *= mix(hollow(uv0, z), 1., smoothstep(lost.x, lost.y, z)); /* what the murk has hidden throws no shade */ if (sky > 0. && z > far * .96) { float up = clamp((uv0.y - sky) / max(1. - sky, .05), 0., 1.); col = mix(haze * 1.08, vec3(.05, .2, .66), pow(up, .5)); vec2 q = vec2(uv0.x * size.x / size.y * 2.2 + clock * .012, up * 5.); q = floor(q * 90.) / 90.; float cl = noise2(q * vec2(.9, 2.2)) * .55 + noise2(q * vec2(2.4, 5.) + 4.) * .3 + noise2(q * vec2(6., 11.)) * .15; col = mix(col, vec3(.86, .88, .86), smoothstep(.56, .7, cl) * .7 * smoothstep(0., .25, up + .1)); } else if (thick.y > 0.) col = mix(col, haze, clamp((z - thick.x) / thick.y, 0., .82));
  col += (bright(uv0, 2., 5.) * .3 + bright(uv0, 4., 20.) * .42 + bright(uv0, 6., 72.) * .4) * spill; vec2 v = uv0 - .5; col *= 1. - dot(v, v) * edge; col = mix(col, wash, veil);
  if (blank > 0.) { vec2 c = v * vec2(size.x / size.y, 1.); float out_ = length(c) / length(vec2(size.x / size.y, 1.) * .5); col *= blank >= 1. ? 0. : 1. - smoothstep(0., .4, blank * 1.45 - (1. - out_) * 1.05); } // darkness closes in from the edges
  ${PRINT} }`;
/** How a place wants its print. */
export interface Grade { shade: number; reach: number; spill: number; floor: number; edge: number; haze: readonly [number, number, number]; thick: readonly [number, number]; /** From where to where shade goes out, for a place where sight ends. */ lost?: readonly [number, number] }
export class Lens {
  readonly target = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4, depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType), generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter });
  private u: Record<string, T.IUniform> = { pic: { value: this.target.texture }, deep: { value: this.target.depthTexture }, size: { value: new T.Vector2() }, near: { value: 1 }, far: { value: 90 }, shade: { value: 0 }, reach: { value: 1 }, spill: { value: 0.4 }, floor_: { value: 0.45 }, edge: { value: 0.6 }, blank: { value: 0 }, veil: { value: 0 }, haze: { value: new T.Vector3() }, wash: { value: new T.Vector3() }, thick: { value: new T.Vector2() }, lost: { value: new T.Vector2(1e4, 2e4) }, sky: { value: 0 }, clock: { value: 0 } };
  private sheet = new T.Scene(); private flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  constructor() { const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: this.u, vertexShader: LENS_V, fragmentShader: LENS_F, depthTest: false, depthWrite: false })); m.frustumCulled = false; this.sheet.add(m); }
  samples(n: number) { if (this.target.samples !== n) { this.target.samples = n; this.target.dispose(); } }
  size(w: number, h: number) { if (this.target.width !== w || this.target.height !== h) { this.target.setSize(w, h); (this.u.size.value as T.Vector2).set(w, h); } }
  print(gl: T.WebGLRenderer, eye: T.PerspectiveCamera, g: Grade, blank: number, veil: number, wash: readonly [number, number, number], sky = 0, clock = 0) { const u = this.u; u.sky.value = sky; u.clock.value = clock; u.near.value = eye.near; u.far.value = eye.far; u.shade.value = g.shade; u.reach.value = g.reach; u.spill.value = g.spill; u.floor_.value = g.floor; u.edge.value = g.edge; u.blank.value = blank; u.veil.value = veil; u.haze.value.set(...g.haze); u.wash.value.set(...wash); u.thick.value.set(...g.thick); u.lost.value.set(...(g.lost ?? [1e4, 2e4])); gl.setRenderTarget(null); gl.render(this.sheet, this.flat); }
}
