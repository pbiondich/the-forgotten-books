// The room behind the title's box: a desk at a quarter to three in the morning, with a Commodore 64, a monitor, a 1541 and a good deal of clutter. INVENTED.
// It is built and lit in Blender (tools/desk): web/art/desk.js holds its shapes and desk-lamp, -screen and -night.webp the light that lands on them from the lamp,
// the monitor and the moon, each with every bounce, so that they can be turned up, down and to other colours here. Lengths are inches; the desk top is y = 0.
import * as T from 'three';

export interface Desk {
  group: T.Group; glass: T.Mesh; /** The middle of the drive's slot. */ slot: T.Vector3;
  /** The lamp, from off to on. */ light(v: number): void; /** Out of the dark: 0 to 1. */ wake(v: number): void; /** The drive's red light. */ lamp(v: number): void; /** The colour and strength of what the screen throws into the room. */ glow(c: T.Color): void; /** The drive's lever: 0 open, 1 down. */ lever(v: number): void;
  /** Hold a key down, by its name on the machine, this far. */ keys(k: string | null, q: number): void; /** What moves by itself. */ spin(t: number, eye: T.Camera): void; dispose(): void;
}
interface Pack { verts: number; parts: number[]; keys: Record<string, number>; slot: number[]; lever: number[]; glass: [number, number]; lamp: [number[], number[]]; most: Record<'lamp' | 'screen' | 'night', number>; bin: string }
declare global { interface Window { landorDesk?: Pack } }
/** Where each key is on the machine, row and place, for what has to be typed. */
export const KEYS: Record<string, string> = { ' ': 'space', RETURN: '2,14', SHIFT: '3,1', L: '2,10', O: '1,9', A: '2,2', D: '2,4', '"': '0,2', N: '3,7', R: '1,4', ',': '3,9', '8': '0,8', '1': '0,1' };
const load = (src: string) => new Promise<void>((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = () => ok(); s.onerror = () => no(new Error(src)); document.head.append(s); });
/** Fetch the room, and build it. The renderer is asked for so that its pictures can be handed to it before they are needed. */
export async function furnish(gl: T.WebGLRenderer, spare: () => boolean): Promise<Desk> {
  const small = Math.min(innerWidth, innerHeight) < 600, tl = new T.TextureLoader(), trash: { dispose(): void }[] = [];
  const pic = async (n: string, colour = false, tile = false) => { const t = await tl.loadAsync(`art/desk-${n}.webp`); const i = t.image as HTMLImageElement; if (small && i.naturalWidth > 1024) { const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, 1024, 1024); t.image = c as unknown as HTMLImageElement; } if (colour) t.colorSpace = T.SRGBColorSpace; if (tile) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; trash.push(t); return t; };
  const [, print, wood, wall, lampMap, screenMap, nightMap] = await Promise.all([window.landorDesk ? null : load('art/desk.js'), pic('print', true), pic('wood-desk', true, true), pic('wood-wall', true, true), pic('lamp'), pic('screen'), pic('night')]);
  if (!spare()) { trash.forEach((d) => d.dispose()); throw new Error('no longer wanted'); }
  for (const t of [print, wood, wall, lampMap, screenMap, nightMap]) { gl.initTexture(t); await new Promise((y) => setTimeout(y, 16)); } // one at a time, so that the box goes on turning
  const pack = window.landorDesk!, raw = atob(pack.bin), bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  // ---- the shapes: 28 bytes to a corner
  const SIZE = 28, body = bytes.buffer, i16 = new T.InterleavedBuffer(new Int16Array(body, 0, (pack.verts * SIZE) / 2), SIZE / 2), i8 = new T.InterleavedBuffer(new Int8Array(body, 0, pack.verts * SIZE), SIZE), u8 = new T.InterleavedBuffer(new Uint8Array(body, 0, pack.verts * SIZE), SIZE), u16 = new T.InterleavedBuffer(new Uint16Array(body, 0, (pack.verts * SIZE) / 2), SIZE / 2);
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.InterleavedBufferAttribute(i16, 3, 0)); geo.setAttribute('key', new T.InterleavedBufferAttribute(i16, 1, 3)); geo.setAttribute('normal', new T.InterleavedBufferAttribute(i8, 4, 8, true)); geo.setAttribute('stuff', new T.InterleavedBufferAttribute(u8, 4, 12, true)); geo.setAttribute('uv', new T.InterleavedBufferAttribute(u16, 2, 8, true)); geo.setAttribute('spot', new T.InterleavedBufferAttribute(u16, 2, 10, true)); geo.setAttribute('how', new T.InterleavedBufferAttribute(u8, 4, 24, true));
  geo.setIndex(new T.BufferAttribute(new Uint16Array(body, pack.verts * SIZE, pack.parts.reduce((a, b) => a + b, 0)), 1)); let at = 0; pack.parts.forEach((n, i) => { geo.addGroup(at, n, i); at += n; }); geo.boundingSphere = new T.Sphere(new T.Vector3(), 1e6); trash.push(geo);
  const [SY, SZ] = pack.glass, [mouth, dir] = pack.lamp.map((v) => new T.Vector3(...(v as [number, number, number]))), bulbAt = mouth.clone().addScaledVector(dir, -1.5);
  const own = { lampMap: { value: lampMap }, screenMap: { value: screenMap }, nightMap: { value: nightMap }, most: { value: new T.Vector3(pack.most.lamp, pack.most.screen, pack.most.night) }, lampOn: { value: 0 }, screenRGB: { value: new T.Color(0.1, 0.08, 0.5) }, nightRGB: { value: new T.Color(0.3, 0.42, 1).multiplyScalar(0.46) }, wake: { value: 1 }, press: { value: new T.Vector2(-1, 0) }, press2: { value: new T.Vector2(-1, 0) }, lever: { value: 0 }, pivot: { value: new T.Vector3(...(pack.lever as [number, number, number])) }, bulb: { value: bulbAt } };
  const stuff = [print, wood, wall].map((map, kind) => { const m = new T.ShaderMaterial({ lights: true, defines: { KIND: kind }, uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.lights), ...own, map: { value: map } }, vertexShader: VERT, fragmentShader: FRAG.replace(/SY_/g, SY.toFixed(3)).replace(/SZ_/g, (SZ + 0.05).toFixed(3)) }); trash.push(m); return m; });
  const g = new T.Group(), room = new T.Mesh(geo, stuff); room.receiveShadow = true; room.frustumCulled = false; g.add(room);
  // ---- the monitor's glass
  const face = new T.PlaneGeometry(10.9, 8.18, 32, 24), v = face.attributes.position; for (let i = 0; i < v.count; i++) { const x = v.getX(i) / 5.45, y = v.getY(i) / 4.09; v.setZ(i, 0.28 * (1 - (x * x + y * y) / 2)); } const glass = new T.Mesh(face, new T.MeshBasicMaterial({ color: 0x050409 })); glass.position.set(0, SY, SZ - 0.17); trash.push(face); g.add(glass);
  // ---- the lamp's light on what moves: the box and the disk. What stands still has its own already.
  const beam = new T.SpotLight(0xffc98a, 0, 0, 1.05, 0.5, 1.4); beam.position.copy(bulbAt); beam.target.position.copy(mouth).addScaledVector(dir, 10); beam.castShadow = true; beam.shadow.mapSize.set(1024, 1024); beam.shadow.camera.near = 4; beam.shadow.camera.far = 70; beam.shadow.bias = -0.002; beam.shadow.radius = 4; g.add(beam, beam.target);
  const tube = new T.PointLight(0xffffff, 0, 40, 1.3); tube.position.set(0, SY, 3); const moon = new T.DirectionalLight(0x7f97ff, 0); moon.position.set(20, 26, -24); g.add(tube, moon);
  // ---- small lights, and the haze round them
  const soft = document.createElement('canvas'); soft.width = soft.height = 128; const sg = soft.getContext('2d')!, q = sg.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 12; i++) q.addColorStop(i / 12, `rgba(255,255,255,${((1 - i / 12) ** 3).toFixed(4)})`); sg.fillStyle = q; sg.fillRect(0, 0, 128, 128); const halo = new T.CanvasTexture(soft); trash.push(halo);
  const haze = (c: number, x: number, y: number, z: number, w: number, h = w) => { const m = new T.SpriteMaterial({ map: halo, color: c, blending: T.AdditiveBlending, depthWrite: false, transparent: true }); trash.push(m); const s = new T.Sprite(m); s.position.set(x, y, z); s.scale.set(w, h, 1); g.add(s); return m; }, dot = (c: number, x: number, y: number, z: number, w: number, h: number, flat = false) => { const e = w === h ? new T.CircleGeometry(w / 2, 20) : new T.PlaneGeometry(w, h), m = new T.MeshBasicMaterial({ color: c }); trash.push(e, m); const d = new T.Mesh(e, m); d.position.set(x, y, z); if (flat) d.rotation.x = -Math.PI / 2; g.add(d); return m; };
  const [lx, ly] = pack.slot, redDot = dot(0x2a0503, lx - 2.8, ly - 0.74, 3.965, 0.5, 0.15), redHaze = haze(0xff2a10, lx - 2.8, ly - 0.74, 4.15, 1.7); dot(0x46ff6a, lx - 3.76, 1.9, 4.075, 0.15, 0.15); haze(0x1f9a3c, lx - 3.76, 1.9, 4.15, 0.9); dot(0xff3a22, 6.35, 2.7, 2.28, 0.24, 0.13, true); haze(0xa01808, 6.35, 2.78, 2.3, 0.9); dot(0xff5a30, 4.55, 1.75, SZ + 0.45, 0.16, 0.16); haze(0x7a1605, 20.7, 4.05, -9.9, 7, 3.4);
  const bulbHaze = haze(0xffb060, mouth.x, mouth.y, mouth.z, 17), wide = haze(0x000000, 0, SY, SZ + 1.2, 24, 19); wide.depthTest = false; bulbHaze.opacity = 0; const ball = new T.SphereGeometry(1.05, 20, 14), hot = new T.MeshBasicMaterial({ color: 0x000000 }); trash.push(ball, hot); const bulb = new T.Mesh(ball, hot); bulb.position.copy(bulbAt); g.add(bulb);
  // ---- dust, turning over in the lamp's cone
  const N = small ? 90 : 150, home = new Float32Array(N * 4), dustAt = new Float32Array(N * 3); let r = 9; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, ax = new T.Vector3(0, 1, 0).cross(dir).normalize(), ay = dir.clone().cross(ax); for (let i = 0; i < N; i++) { const far = 2 + rnd() * 17, a = rnd() * 6.283, b = Math.sqrt(rnd()) * far * 0.85, p = mouth.clone().addScaledVector(dir, far).addScaledVector(ax, Math.cos(a) * b).addScaledVector(ay, Math.sin(a) * b); home.set([p.x, p.y, p.z, rnd() * 6.283], i * 4); }
  const dustGeo = new T.BufferGeometry(); dustGeo.setAttribute('position', new T.BufferAttribute(dustAt, 3)); const dust = new T.PointsMaterial({ map: halo, color: 0xffcf95, size: 0.17, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }); trash.push(dustGeo, dust); const motes = new T.Points(dustGeo, dust); motes.frustumCulled = false; g.add(motes);
  let on = 0, tint = new T.Color();
  return {
    group: g, glass, slot: new T.Vector3(...(pack.slot as [number, number, number])),
    light: (k) => { on = k; own.lampOn.value = k; beam.intensity = 620 * k; moon.intensity = 0.9; bulbHaze.opacity = 0.5 * k; hot.color.setRGB(k, 0.86 * k, 0.62 * k); dust.opacity = 0.34 * k; },
    wake: (k) => { own.wake.value = k; g.visible = k > 0; },
    lamp: (k) => { redDot.color.setRGB(0.14 + 0.86 * k, 0.02 + 0.2 * k, 0.01 + 0.1 * k); redHaze.opacity = 0.85 * k; },
    glow: (c) => { own.screenRGB.value.copy(c); tint.copy(c); tube.color.copy(c); tube.intensity = 26; wide.color.copy(c).multiplyScalar(0.022); },
    lever: (k) => { own.lever.value = (1 - k) * Math.PI * 0.5; },
    keys: (k, n) => { const id = k ? (pack.keys[KEYS[k]] ?? -1) : -1; own.press.value.set(id, n); own.press2.value.set(k === '"' ? (pack.keys[KEYS.SHIFT] ?? -1) : -1, 1); },
    spin: (t) => { if (on < 0.01) return; for (let i = 0; i < N; i++) { const a = home[i * 4 + 3]; dustAt[i * 3] = home[i * 4] + Math.sin(t * 0.21 + a) * 0.9; dustAt[i * 3 + 1] = home[i * 4 + 1] + Math.sin(t * 0.17 + a * 2.3) * 0.7 - ((t * 0.12 + a) % 1.2); dustAt[i * 3 + 2] = home[i * 4 + 2] + Math.cos(t * 0.19 + a * 1.7) * 0.9; } dustGeo.attributes.position.needsUpdate = true; },
    dispose: () => { trash.forEach((d) => d.dispose()); beam.dispose(); },
  };
}
const VERT = `attribute vec4 stuff, how; attribute vec2 spot; attribute float key; uniform vec2 press, press2; uniform float lever; uniform vec3 pivot; varying vec4 vStuff; varying vec2 vAt, vSpot; varying vec3 vP, vN; varying float vOwn, vFlag;
#include <common>
#include <shadowmap_pars_vertex>
void main() {
  vec3 p = position * (100. / 32767.), n = normal; float id = floor(key + .5);
  if (id == 200.) { float c = cos(lever), s = sin(lever); mat2 m = mat2(c, s, -s, c); p.xy = pivot.xy + m * (p.xy - pivot.xy); n.xy = m * n.xy; }
  else if (id > 0. && (id == press.x || id == press2.x)) p -= vec3(0., .982, .189) * .2 * (id == press.x ? press.y : press2.y);
  vStuff = stuff; vAt = uv; vSpot = spot; vN = n; vOwn = how.x; vFlag = how.y * 255.; vec4 worldPosition = modelMatrix * vec4(p, 1.); vP = worldPosition.xyz;
  #if NUM_SPOT_LIGHT_COORDS > 0
  vSpotLightCoord[0] = spotLightMatrix[0] * vec4(vP + n * .04, 1.);
  #endif
  gl_Position = projectionMatrix * viewMatrix * worldPosition; }`;
const FRAG = `uniform sampler2D map, lampMap, screenMap, nightMap; uniform vec3 most, screenRGB, nightRGB, bulb; uniform float lampOn, wake; varying vec4 vStuff; varying vec2 vAt, vSpot; varying vec3 vP, vN; varying float vOwn, vFlag;
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
vec3 up(vec3 c) { return pow(c, vec3(2.2)); }
/** How much of a lit pane is seen in a gloss: the ray, the pane's plane, middle and half size. */
float pane(vec3 p, vec3 r, float z, vec2 mid, vec2 half_, float rough) { float t = (z - p.z) / r.z; if (t <= 0.) return 0.; vec2 d = abs(p.xy + r.xy * t - mid) - half_; float b = .25 + rough * rough * t * 2.4; return smoothstep(b, -b, max(d.x, d.y)); }
vec3 film(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main() {
  vec3 base = up(vStuff.rgb), N = normalize(vN), V = normalize(cameraPosition - vP); float rough = vStuff.a;
  #if KIND == 0
  if (vOwn > .5) base = texture2D(map, vAt).rgb;
  #else
  base = texture2D(map, vAt * 8.).rgb; base = mix(vec3(dot(base, vec3(.4, .5, .1))), base, .78) * vec3(.9, 1.04, 1.02); rough += .16 * (.5 - clamp(base.r * 3., 0., 1.));
  #endif
  float shade = 1.;
  #if defined(USE_SHADOWMAP) && NUM_SPOT_LIGHT_SHADOWS > 0
  SpotLightShadow s = spotLightShadows[0]; shade = 0.; for (int i = 0; i < 8; i++) { float a = float(i) * 2.39996, q = sqrt((float(i) + .5) / 8.) * 5. / 1024.; shade += .125 * getShadow(spotShadowMap[0], s.shadowMapSize, s.shadowIntensity, s.shadowBias, 1.5, vSpotLightCoord[0] + vec4(cos(a), sin(a), 0., 0.) * q * vSpotLightCoord[0].w); } shade = mix(.2, 1., shade);
  #endif
  vec3 scr = screenRGB * (1. - .68 * smoothstep(9., 12.5, vP.z)); // the desk before the keys would be the brightest thing of all on a tall window
  vec3 warm = up(texture2D(lampMap, vSpot).rgb) * most.x * vec3(1., 1.06, 1.3); float tube = pow(texture2D(screenMap, vSpot).g, 2.2) * most.y, cold = pow(texture2D(nightMap, vSpot).g, 2.2) * most.z;
  vec3 light = warm * lampOn * shade + scr * tube * .62 + nightRGB * cold + vec3(.05, .042, .05); vec3 c = base * light;
  // ---- what shines: the screen, the window and the lamp, seen in plastic and varnish
  float nv = clamp(dot(N, V), 0., 1.), f = .04 + .96 * pow(1. - nv, 5.) * (1. - rough) * (1. - rough) * 1.6; vec3 r = reflect(-V, N), open = vec3(.055, .034, .018) * lampOn + vec3(.012, .015, .035);
  vec3 seen = open * (.6 + .4 * r.y) + scr * 1.5 * pane(vP, r, SZ_, vec2(0., SY_), vec2(5.1, 3.8), rough) * smoothstep(0., .02, tube + .01) + nightRGB * .8 * pane(vP, r, -20., vec2(23.5, 19.5), vec2(8., 10.5), rough);
  c += seen * f; vec3 L = normalize(bulb - vP), H = normalize(L + V); float a = max(.02, rough * rough), nh = max(0., dot(N, H)), d = nh * nh * (a * a - 1.) + 1., lit = smoothstep(.12, .5, warm.r) * shade; c += vec3(1., .72, .42) * lampOn * lit * f * min(6., a * a / (d * d)) * .28 * max(0., dot(N, L));
  if (vFlag > .5 && vFlag < 1.5) c = base * 1.3 + seen * f;
  c *= 1.55 * wake; float top = max(c.r, max(c.g, c.b)), grey = dot(c, vec3(.3, .59, .11)); c = mix(c, vec3(grey), .1 + .3 * smoothstep(.6, 3., top)); /* bright light bleaches a colour, as film does */ c = film(c * .8); gl_FragColor = vec4(mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)) + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255., 1.); }`;
