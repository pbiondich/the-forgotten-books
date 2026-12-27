// The modern look: the original pixels, relit. The scene is drawn small, at the original
// resolution, with a second picture saying what each pixel is made of (water, leaves, indoors,
// mist). A shader then adds light, weather and movement, and the result is scaled up crisply.

export interface Light { x: number; y: number; r: number; c: readonly [number, number, number]; k: number } // world pixels
export type Hour = 'auto' | 'dawn' | 'day' | 'dusk' | 'night';
export type Weather = 'auto' | 'clear' | 'rain' | 'storm' | 'mist' | 'snow';
export interface Sky { look: 'deep' | 'drawn' | 'new' | 'old'; clock: number; hour: Hour; weather: Weather; detail?: 48 | 96; fights?: 'full' | 'quick' | 'plain'; meet?: 'first' | 'all' | 'none' }
export const newSky = (): Sky => ({ look: 'deep', clock: 0.36, hour: 'auto', weather: 'auto' });
const FIXED: Record<Exclude<Hour, 'auto'>, number> = { dawn: 0.255, day: 0.45, dusk: 0.755, night: 0.98 };
/** Steps in one full day of light. This is only for show and never touches the rules. */
export const DAY_STEPS = 320;

const KEYS: [t: number, r: number, g: number, b: number][] = [
  [0, 0.27, 0.33, 0.62], [0.2, 0.3, 0.34, 0.62], [0.255, 0.95, 0.72, 0.68], [0.33, 1.04, 0.98, 0.9], [0.5, 1.06, 1.05, 1.0],
  [0.68, 1.05, 0.97, 0.86], [0.755, 0.98, 0.56, 0.44], [0.82, 0.42, 0.38, 0.64], [1, 0.27, 0.33, 0.62],
];
export interface Air { t: number; amb: [number, number, number]; night: number; rain: number; sun: number; /** Mist lying low, snow falling and lying, and the light of a lightning flash: 0 to 1. */ fog: number; snow: number; flash: number }
export class Climate {
  sky: Sky; /** How far the light runs ahead of the clock, as part of a day: for a voyage. */ turn = 0; private t: number; private wet = 0; private last = 0; private mist = 0; private white = 0; private bolt = 0; private struck = 0; /** Called when lightning strikes, with the wait in seconds before its thunder. */ onflash: ((wait: number) => void) | null = null;
  constructor(sky: Sky) { this.sky = sky; this.t = this.aim(); }
  private aim() { return this.sky.hour === 'auto' ? this.sky.clock % 1 : FIXED[this.sky.hour]; }
  get raining() { const s = this.sky; return s.weather === 'rain' || s.weather === 'storm' || (s.weather === 'auto' && Math.sin(s.clock * 5.1 + 2.2) + Math.sin(s.clock * 2.3) > 1.15); }
  /** The heart of a long shower turns to thunder. */
  get storming() { const s = this.sky; return s.weather === 'storm' || (s.weather === 'auto' && Math.sin(s.clock * 5.1 + 2.2) + Math.sin(s.clock * 2.3) > 1.62); }
  /** Mist rises before dawn on about half of all days, and lingers after rain. */
  private get misty() { const s = this.sky; if (s.weather !== 'auto') return s.weather === 'mist' ? 1 : s.weather === 'clear' ? 0 : s.weather === 'snow' ? 0.15 : 0.22; const near = Math.max(0, 1 - Math.abs(this.t - 0.25) / 0.09); return Math.max(near * (Math.sin(Math.floor(s.clock - 0.1) * 2.4 + 1.2) > -0.1 ? 0.85 : 0.2), this.raining ? 0.22 : 0); }
  step() { this.sky.clock += 1 / DAY_STEPS; }
  get name() { const t = this.aim(); return (t < 0.21 || t > 0.8 ? 'night' : t < 0.3 ? 'dawn' : t < 0.7 ? 'day' : 'dusk') + (this.storming ? ', storm' : this.raining ? ', rain' : this.sky.look === 'deep' && (this.sky.weather === 'mist' || this.sky.weather === 'snow') ? `, ${this.sky.weather}` : ''); }
  now(jump: boolean): Air {
    const at = performance.now(), dt = Math.min(0.25, (at - this.last) / 1000), ease = (rate: number) => (jump ? 1 : 1 - Math.exp(-rate * dt)); this.last = at;
    let d = this.aim() - this.t; if (d > 0.5) d -= 1; if (d < -0.5) d += 1; // ease the short way round the clock
    this.t = (this.t + d * ease(3) + 1) % 1; this.wet += ((this.raining ? 1 : 0) - this.wet) * ease(1.6);
    this.mist += (this.misty - this.mist) * ease(0.7); this.white += ((this.sky.weather === 'snow' ? 1 : 0) - this.white) * ease(0.5);
    if (this.storming && !jump) { if (!this.bolt) this.bolt = at + 2500; if (at > this.bolt) { this.struck = at; this.bolt = at + 7000 + Math.random() * 14000; this.onflash?.(0.4 + Math.random() * 2.2); } } else this.bolt = 0;
    const since = (at - this.struck) / 1000, flash = this.struck && since < 0.9 ? Math.exp(-since * 5) : 0; // one soft flash that fades, never a flicker
    const t = (this.t + this.turn) % 1, i = KEYS.findIndex((k) => k[0] > t), a = KEYS[i - 1], b = KEYS[i], q = (t - a[0]) / (b[0] - a[0]);
    const amb = [1, 2, 3].map((n) => (a[n] + (b[n] - a[n]) * q) * (1 - 0.26 * this.wet)) as Air['amb'];
    const night = Math.min(1, Math.max(0, (0.92 - (amb[0] + amb[1]) / 2) / 0.55));
    return { t, amb, night, rain: this.wet, sun: Math.max(-1, Math.min(1, (t - 0.5) * 3.6)), fog: this.mist, snow: this.white, flash };
  }
}

const VERT = `#version 300 es
in vec2 at; void main() { gl_Position = vec4(at, 0., 1.); }`;
const MAX = 28;
const FRAG = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D A, M; uniform vec2 R, O; uniform float F, Z, T, night, rain, sun; uniform vec3 amb; uniform int N, town; uniform vec4 L[${MAX}]; uniform vec3 C[${MAX}];
out vec4 o;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 3.) * .15; }
ivec2 fit(vec2 p) { return ivec2(clamp(p, vec2(0), R - 1.)); }
vec3 art(vec2 p) { return texelFetch(A, fit(p), 0).rgb; }
vec3 kind(vec2 p) { return texelFetch(M, fit(p), 0).rgb; }
bool wet(vec2 p) { return kind(p).r > .5; }
void main() {
  vec2 p = vec2(gl_FragCoord.x, R.y * F - gl_FragCoord.y) / F, ip = floor(p), w = (O + ip) / Z, wf = (O + p) / Z; bool drawn = Z > 1.5;
  vec3 m = kind(ip), col; float indoors = m.b > .9 ? 1. : 0., mist = m.b > (drawn ? .45 : .3) && m.b < .75 ? 1. : 0., shine = 0.; bool leaf = drawn ? m.b > .33 && m.b < .42 : m.g > .5; vec3 n = vec3(0, 0, 1);
  if (m.r > .5) {
    // how far is land, and what stands on the bank above
    float shore = 12., up = 0.;
    if (drawn) shore = (m.r - .5) * 32.; else for (int i = 1; i < 12; i += 2) { float f = float(i); if (!wet(ip + vec2(f, 0)) || !wet(ip - vec2(f, 0)) || !wet(ip + vec2(0, f)) || !wet(ip - vec2(0, f))) { shore = f; break; } }
    for (int i = 1; i < 15; i++) if (!wet(ip - vec2(0, float(i) * Z))) { up = float(i); break; }
    float swell = noise(w * vec2(.055, .13) + vec2(T * .22, T * .1)), chop = noise(w * vec2(.13, .42) + vec2(-T * .5, T * .24));
    vec3 deep = vec3(.075, .235, .47), mid = vec3(.11, .36, .60), shoal = vec3(.24, .62, .67);
    col = mix(mid, deep, smoothstep(.3, .75, swell)); col = mix(shoal, col, smoothstep(0., 10., shore + swell * 3.));
    if (up > 0.) { float bend = floor(sin(T * 1.9 + w.y * 1.1) * (.6 + up * .09) + .5); vec2 at = ip + vec2(bend, -2. * up + 1.) * Z; vec3 r = art(at); if (kind(at).r < .5) col = mix(col, r * vec3(.62, .8, .95), .5 * (1. - up / 16.)); }
    if (chop > .7) col += .055; if (chop > .8) { col += .07; }
    float lap = shore + sin(T * 1.3 + noise(w * .12) * 9.) * 1.1; if (lap < 1.6) col = mix(col, vec3(.86, .95, .95), .72); else if (lap < 3.2 && chop > .52) col = mix(col, vec3(.8, .92, .94), .35);
    float g = hash(floor(drawn ? w * vec2(.75, 3.) : w / vec2(3, 1)) + floor(T * 2.4)); if (g > (drawn ? .9985 : .9965) && shore > 4.) shine = (1. - rain) * .85;
    if (rain > .2) { vec2 c = floor(w / 7.); float h = hash(c + floor(T * 5. + hash(c) * 9.)); vec2 d = abs(mod(w, 7.) - 3.); if (h > .72 && max(d.x, d.y * 1.6) > 1.4 && max(d.x, d.y * 1.6) < 2.7) col += .06 * rain; }
  } else {
    vec2 q = ip;
    if (leaf) { float gust = .55 + .9 * noise(w * .012 + T * .35) + rain * .7, h = 1. - fract(w.y / 16.); q.x += floor(sin(T * 1.7 + w.x * .05 + floor(w.y / 16.) * 1.7) * gust * (.35 + h) * (drawn ? 1.3 : 1.) + .5); vec3 k = kind(q); if (drawn ? k.b < .33 || k.b > .42 : k.g < .5) q = ip; }
    col = art(q);
    if (drawn) { n = normalize(vec3(kind(q - vec2(1, 0)).g - kind(q + vec2(1, 0)).g, kind(q - vec2(0, 1)).g - kind(q + vec2(0, 1)).g, .16)); }
    // take the electric edge off the 16-colour greens, keep everything else
    float green = drawn ? 0. : clamp((col.g - max(col.r, col.b)) * 2., 0., 1.); col = mix(col, vec3(col.r + .05 + col.g * .1, col.g * .93 + .02, col.b + .045), green);
    if (!drawn && m.b > .2 && m.b < .3) col = mix(vec3(dot(col, vec3(.5, .4, .1))) * vec3(1.3, .82, .66) + .06, col, .28);
    if (indoors < .5) col *= .94 + .13 * fbm(w * .028); // broad patches break up the tiling
    if (rain > .1 && indoors < .5) col *= 1. - .1 * rain;
  }
  float outside = 1. - indoors, day = 1. - night;
  float cloud = smoothstep(.5, .72, fbm(wf * .0055 + vec2(T * .021, T * .008))) * outside;
  vec3 light = mix(amb, mix(amb, vec3(.98, .88, .76), .62), indoors); if (drawn) { vec3 s = normalize(vec3(-sun * 1.1, .55, .95)); light *= mix(.74 + .5 * max(0., dot(n, s)) / s.z * .62, 1., max(indoors * .5, night * .45)); }
  light *= 1. - cloud * .3 * (day * .8 + .2);
  vec3 glow = vec3(0);
  for (int i = 0; i < N; i++) { vec2 d = wf - L[i].xy; d.y *= 1.15; float a = max(0., 1. - length(d) / L[i].z); if (drawn) a *= sqrt(.55 + .6 * max(0., dot(n, normalize(vec3(-d, 14.))))); glow += C[i] * a * a * L[i].w; }
  light += glow * (night * .95 + .12 + .25 * rain);
  col *= min(light, vec3(1.55)); col += glow * night * .045;
  col += vec3(1., .95, .8) * shine * amb;
  if (mist > .5 || (town == 0 && night > .3)) { float f = smoothstep(.42, .8, fbm(wf * vec2(.014, .03) + vec2(T * .05, 0))); col = mix(col, vec3(.68, .74, .78) * (amb + glow * .3), f * (mist > .5 ? .46 : .1 * night)); }
  if (drawn && m.b > .75 && m.b < .85) col = mix(col, vec3(1., .74, .34) * (.9 + .1 * sin(T * 3. + w.x)), clamp(night * 1.3 + rain * .25, 0., 1.));
  if (leaf && night > .4) { vec2 c = floor(w / 26.), at = c * 26. + 13. + vec2(sin(T * .7 + hash(c) * 40.), cos(T * .55 + hash(c + 3.) * 40.)) * 10.; if (hash(c + 9.) > .55 && all(lessThan(abs(w - floor(at)), vec2(.51)))) col += vec3(.75, .95, .3) * (.5 + .5 * sin(T * 2.6 + hash(c) * 30.)) * night; }
  if (rain > .05 && outside > .5) { vec2 r = vec2(w.x + w.y * .28, w.y); float lane = floor(r.x), sp = 170. + 90. * hash(vec2(lane, 1.)), y = r.y - T * sp, cell = floor(y / 54.); if (hash(vec2(lane, cell)) > .86 && fract(y / 54.) < .2) col = mix(col, vec3(.75, .85, .95) * (amb * .8 + .2), .55 * rain); }
  col = mix(col, vec3(dot(col, vec3(.3, .55, .15))) * vec3(.82, .92, 1.15), .2 * night * (1. - min(1., dot(glow, vec3(.5)))) + .1 * rain);
  o = vec4(pow(clamp(col, 0., 1.), vec3(.97)), 1.);
}`;

export class Lamp {
  readonly out = document.createElement('canvas');
  readonly scene = document.createElement('canvas'); readonly stuff = document.createElement('canvas');
  readonly pen: CanvasRenderingContext2D; readonly mark: CanvasRenderingContext2D;
  private gl: WebGL2RenderingContext; private u: Record<string, WebGLUniformLocation | null> = {}; private tex: WebGLTexture[] = []; lost = false;
  static make(): Lamp | null { try { return new Lamp(); } catch { return null; } }
  private constructor() {
    const gl = this.out.getContext('webgl2', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true }); if (!gl) throw new Error('no WebGL2'); this.gl = gl;
    this.pen = this.scene.getContext('2d')!; this.mark = this.stuff.getContext('2d')!; this.wire();
    // a phone takes the graphics away from a page left in the background, and gives them back when it is looked at again
    this.out.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; }); this.out.addEventListener('webglcontextrestored', () => { try { this.wire(); this.lost = false; } catch { /* the plain look stays */ } });
  }
  private wire() {
    if (this.gl.isContextLost()) throw new Error('graphics taken away'); // then the plain look is used
    const gl = this.gl, p = gl.createProgram()!;
    for (const [kind, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) { const s = gl.createShader(kind)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader'); gl.attachShader(p, s); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link'); gl.useProgram(p);
    for (const n of ['A', 'M', 'R', 'O', 'F', 'Z', 'T', 'night', 'rain', 'sun', 'amb', 'N', 'town', 'L', 'C']) this.u[n] = gl.getUniformLocation(p, n);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(p, 'at'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    this.tex = [0, 1].map((i) => { const t = gl.createTexture()!; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; });
    gl.uniform1i(this.u.A, 0); gl.uniform1i(this.u.M, 1);
  }
  /** Start a picture w by h original pixels. */
  begin(w: number, h: number) {
    for (const c of [this.scene, this.stuff]) if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    this.pen.setTransform(1, 0, 0, 1, 0, 0); this.mark.setTransform(1, 0, 0, 1, 0, 0); this.pen.imageSmoothingEnabled = this.mark.imageSmoothingEnabled = false;
    this.mark.fillStyle = '#000'; this.mark.fillRect(0, 0, w, h);
  }
  /** Light it. `fine` is how many lit dots each original pixel gets along a side. */
  finish(ox: number, oy: number, z: number, fine: number, time: number, air: Air, lights: Light[], town: boolean) {
    const gl = this.gl, w = this.scene.width, h = this.scene.height, u = this.u;
    if (this.out.width !== w * fine || this.out.height !== h * fine) { this.out.width = w * fine; this.out.height = h * fine; }
    gl.viewport(0, 0, this.out.width, this.out.height);
    [this.scene, this.stuff].forEach((c, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, this.tex[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); });
    gl.uniform2f(u.R, w, h); gl.uniform2f(u.O, ox, oy); gl.uniform1f(u.F, fine); gl.uniform1f(u.Z, z); gl.uniform1f(u.T, time % 3600); gl.uniform1f(u.night, air.night); gl.uniform1f(u.rain, air.rain); gl.uniform1f(u.sun, air.sun); gl.uniform3fv(u.amb, air.amb); gl.uniform1i(u.town, town ? 1 : 0);
    const cx = (ox + w / 2) / z, cy = (oy + h / 2) / z, near = lights.sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - a.k * 200 - Math.hypot(b.x - cx, b.y - cy) + b.k * 200).slice(0, MAX);
    gl.uniform1i(u.N, near.length); if (near.length) { gl.uniform4fv(u.L, near.flatMap((l) => [l.x, l.y, l.r, l.k])); gl.uniform3fv(u.C, near.flatMap((l) => [...l.c])); }
    gl.drawArrays(gl.TRIANGLES, 0, 3); return this.out;
  }
}

/** Work out, from the original colours, which pixels of each tile are water, leaves, indoors or mist. */
export function readStuff(img: HTMLImageElement, town: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, 256, 256), a = d.data;
  const within = (t: number, ...r: number[][]) => r.some(([x, y]) => t >= x && t <= y);
  for (let i = 0; i < a.length; i += 4) {
    const px = (i / 4) % 256, py = (i / 1024) | 0, t = (py >> 4) * 16 + (px >> 4), [r, gr, b] = [a[i], a[i + 1], a[i + 2]]; let R = 0, G = 0, B = 0;
    if (town) {
      if (within(t, [16, 48]) && b > 130 && r < 60) R = 255;
      if (within(t, [28, 28], [49, 50], [65, 66], [79, 79], [120, 120], [122, 122]) && gr > r && gr > b) G = 255;
      if (within(t, [51, 56], [67, 68], [84, 90], [92, 97], [126, 159], [170, 173], [175, 181])) B = 255;
      if (within(t, [182, 186])) B = 64;
    } else {
      if (within(t, [87, 90]) || (within(t, [91, 92], [159, 185]) && b > 170 && r < 90)) R = 255;
      if (within(t, [136, 151]) && gr > r && gr > b) G = 255;
      if (within(t, [115, 131])) B = 128;
    }
    a[i] = R; a[i + 1] = G; a[i + 2] = B; a[i + 3] = 255;
  }
  g.putImageData(d, 0, 0); return c;
}
/** The same sheet with every painted pixel black: used for shadows and to hide what a sprite covers. */
export function silhouette(img: HTMLImageElement | HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = 'naturalWidth' in img ? img.naturalWidth : img.width; c.height = 'naturalHeight' in img ? img.naturalHeight : img.height; const g = c.getContext('2d')!; g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); return c;
}

// ---- sparks, embers, dust and smoke ---------------------------------------------------------
export interface Mote { x: number; y: number; vx: number; vy: number; g: number; born: number; life: number; size: number; color: string; add: boolean; drag: number }
export class Motes {
  all: Mote[] = []; private last = 0;
  add(n: number, make: (i: number) => Partial<Mote> & { x: number; y: number }, now = performance.now()) { for (let i = 0; i < n && this.all.length < 700; i++) this.all.push({ vx: 0, vy: 0, g: 0, born: now, life: 500, size: 1, color: '#fff', add: false, drag: 0, ...make(i) }); }
  /** Positions are in original pixels; `place` turns them into screen pixels. */
  draw(pen: CanvasRenderingContext2D, now: number, unit: number, ox: number, oy: number) {
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; if (!this.all.length) return;
    this.all = this.all.filter((m) => now - m.born < m.life);
    for (const m of this.all) {
      if (now < m.born) continue; m.vy += m.g * dt; const k = Math.max(0, 1 - m.drag * dt); m.vx *= k; m.vy *= k; m.x += m.vx * dt; m.y += m.vy * dt; const q = (now - m.born) / m.life;
      pen.globalCompositeOperation = m.add ? 'lighter' : 'source-over'; pen.globalAlpha = Math.min(1, 2 * (1 - q)); pen.fillStyle = m.color; const s = Math.max(1, Math.round(m.size * unit)); pen.fillRect(Math.round(Math.round(m.x) * unit + ox), Math.round(Math.round(m.y) * unit + oy), s, s);
    }
    pen.globalAlpha = 1; pen.globalCompositeOperation = 'source-over';
  }
}
