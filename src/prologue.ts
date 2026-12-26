// The start of the game, played out. It begins as paintings in the manner of the title screen: Mantor beaten, the Book that cannot be
// destroyed, the six sorcerers. In the void the paint breaks into larger and larger pixels while the Baron loses armour, title and years,
// until the small hero of the game is left; then the sun comes up, the last pixels fall away, and behind them the game itself is running.
// The story is the original's own four screens (docs/original-rules.md, "The opening") in Paul's words. INVENTED: the pictures.
// The paintings are web/art/prologue-<1, 2 or 4>-<wide|tall>.webp; number 3 is the fall through the void, which moves (src/fall.ts). One that is missing is simply dark.
import * as T from 'three';
import { Finale, clamp, span, type FinaleCast } from './finale.ts';
import { NOISE } from './mason.ts';
import { Fall, FALL_ART } from './fall.ts';

export interface PrologueCast extends FinaleCast {
  /** Start the game's own picture under this one. */ wake(): void;
  /** The first painting stands already, on the screen of src/box.ts: begin with it instead of out of the dark, and say when it is here. */ shown?: () => void; /** How the disk was left: 'skip' brings the first words at once, 'all' goes straight to Landor. */ how?: 'seen' | 'skip' | 'all';
  /** Whether that picture is ready to be seen. */ ready(): boolean;
  /** Where the hero stands in it: the middle and the soles of the figure, and the height of its picture, in parts of the window. */ spot(): { x: number; y: number; h: number } | null;
}
const shape = () => (innerWidth / innerHeight < 0.9 ? 'tall' : 'wide');
const file = (n: number) => `art/prologue-${n}-${shape()}.webp`;
const HUNG = [1, 2, 4], FALL = 3;
/** Fetch the paintings while the hero is being named. */
export function fetchPaintings() { for (const f of [...HUNG.map(file), ...FALL_ART]) new Image().src = f; }

/** The middle of what each painting is about, and how close the camera comes to it. The prompts for the paintings ask for these places. */
const LOOK: Record<number, { from: [number, number, number]; to: [number, number, number] }> = {
  1: { from: [0.6, 0.36, 1.24], to: [0.5, 0.5, 1.02] }, 2: { from: [0.5, 0.5, 1.0], to: [0.5, 0.5, 1.06] }, 4: { from: [0.5, 0.5, 1.0], to: [0.5, 0.5, 1.06] },
};
/** The two paintings of the Book on its table, before and after: framed alike, a little smaller than the window, so that the words below cover neither the Book nor a face. How large, and how far up: in a window of common height, and on a phone on its side. */
const TABLE = [2, 4], FRAME = { usual: { size: 0.82, up: 0.16 }, low: { size: 0.66, up: 0.33 } };
const VERT = 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const FRAG = `varying vec2 at; uniform vec2 res; uniform sampler2D picA, picB, boy; uniform vec4 dimA, dimB; uniform vec3 seeA, seeB, sunAt; uniform vec4 stand;
uniform vec4 strip[16]; uniform vec2 bind;
uniform float time, turn, cell, dusk, embers, green, young, whole, sun, open, cloth; ${NOISE}
vec3 paint(sampler2D p, vec4 dim, vec3 see, vec2 u, float px) {
  if (dim.z < .5) return vec3(0.); float want = res.x / res.y, have = dim.x / dim.y;
  if (have < 1. && want < have) { vec2 k = vec2(1., have / want) / see.z, q = vec2(clamp(see.x, k.x * .5, 1. - k.x * .5) + (u.x - .5) * k.x, 1. - (1. - u.y) * k.y); return mix(vec3(.02, .018, .045), textureLod(p, clamp(q, 0., 1.), max(0., log2(px * k.x * dim.x / res.x))).rgb, smoothstep(0., .16, q.y)); } // on a narrow phone all its width is shown, from the top, and it sinks into the dark where the words are
  vec2 k = have > want ? vec2(want / have, 1.) : vec2(1., have / want); k /= see.z;
  vec2 mid = vec2(k.x > 1. ? .5 : clamp(see.x, k.x * .5, 1. - k.x * .5), k.y > 1. ? .5 : clamp(see.y, k.y * .5, 1. - k.y * .5)), q = mid + (u - .5) * k; q.y -= dim.w; vec3 c = textureLod(p, clamp(q, 0., 1.), max(0., log2(px * k.y * dim.y / res.y))).rgb; return dim.w > 0. ? mix(vec3(.02, .018, .045), c, smoothstep(0., .14, q.y) * (k.x > 1. ? smoothstep(0., .16, min(q.x, 1. - q.x)) : 1.)) : c; }
void main() {
  vec2 f = at * res, c = vec2(max(cell, 1.)), g = floor((f - res * .5) / c), u = cell > 1.01 ? ((g + .5) * c + res * .5) / res : at; float px = cell > 1.01 ? cell * .7 : 1., n = hash2(g + 3.);
  vec3 a = paint(picA, dimA, seeA, u, px), b = paint(picB, dimB, seeB, u, px); vec2 v = (u - .5) * vec2(res.x / res.y, 1.);
  float edge = noise2(v * 5. + 9.) * .6 + noise2(v * 17.) * .25, m = smoothstep(0., .3, turn * 1.3 - edge * .999); vec3 col = mix(a, b, m);
  col *= 1. - dusk * smoothstep(1.15 - dusk * 1.15, 1.3 - dusk * .75, length(v) + noise2(v * 4. + time * .1) * .3);
  // embers on the air, green motes over the sorcerers
  for (int i = 0; i < 2; i++) { float s = i == 0 ? 26. : 41.; vec2 w = vec2(v.x * s + sin(time * .4 + v.y * 5.) * .7, v.y * s - time * (i == 0 ? 1.1 : 1.7)), id = floor(w); float h = hash2(id + float(i) * 17.); vec2 o = fract(w) - .5 - (vec2(hash2(id + 5.), hash2(id + 8.)) - .5) * .6; float d = step(.955, h) * smoothstep(.13, .03, length(o)) * (.6 + .4 * sin(time * 5. + h * 90.)); col += d * (embers * vec3(1., .45, .12) + green * vec3(.25, .9, .3)); }
  // the hero of the game takes the Baron's place, a square at a time
  vec2 s = (u * res - vec2(stand.x, stand.y)) / stand.z + vec2(.5, .03); vec4 lad = s.x > 0. && s.x < 1. && s.y > 0. && s.y < 1. ? textureLod(boy, s, max(0., log2(px / stand.z * 96.))) : vec4(0.); float on = step(n, young); vec3 self = lad.rgb / max(lad.a, .01); if (s.y > bind.y && s.x > bind.x + (s.y - bind.y) * .35) self = mix(self, mix(vec3(.6, .34, .09), vec3(.93, .67, .25), smoothstep(.25, .7, noise2(vec2(atan(s.x - .5, s.y - bind.y + .12) * 11., 3.)) + self.r * .3)) * smoothstep(0., .55, self.r), smoothstep(.55, .36, self.g / max(self.r, .01)) * smoothstep(.2, .35, self.r)); bool is = lad.a > .5 && on > .5;
  col = mix(col, vec3(.012, .012, .022), on); if (is) col = self * .92;
  // the last strip of the Baron's cape, which becomes the bandana
  if (cloth > .5) { vec2 w = u * res; float best = 9., where = 0.; for (int i = 0; i < 15; i++) { vec2 p = strip[i].xy, d = strip[i + 1].xy - p; float k = clamp(dot(w - p, d) / max(dot(d, d), .01), 0., 1.), z = distance(w, p + d * k) / mix(strip[i].z, strip[i + 1].z, k); if (z < best) { best = z; where = float(i) + k; } } if (best < 1.) col = mix(vec3(.5, .05, .06), vec3(.86, .13, .1), strip[0].w) * (.78 + .3 * sin(where * 1.1 - time * 6.) + .2 * (1. - best)); }
  // the sun, and then the light itself breaks up and lets the game through
  vec2 e = (at - sunAt.xy) * vec2(res.x / res.y, 1.); float far = length(e), ray = .5 + .5 * noise2(vec2(atan(e.y, e.x) * 5., time * .35)), lit = smoothstep(0., .5, sun * 2.6 - far - (1. - ray) * .5 * (1. - sun)); vec3 gold = mix(vec3(1., .96, .82), vec3(1., .78, .42), clamp(far * .9, 0., 1.));
  vec3 day = mix(col, gold, is ? lit * .22 : lit); float alpha = 1.;
  if (open > 0.) { vec2 big = floor(f / sunAt.z), mid = ((big + .5) * sunAt.z / res - sunAt.xy) * vec2(res.x / res.y, 1.); float t = hash2(big + 1.) * .45 + clamp(length(mid) * .55, 0., .55), gone = smoothstep(t, t + .12, open * 1.13); alpha = is ? 1. - whole : 1. - gone; }
  gl_FragColor = vec4(day * alpha, alpha); }`;

interface Beat { pic: number; lines?: string[]; who?: string; big?: boolean; label?: string; long?: number; on?: () => void; cell?: (t: number) => number }

export class Prologue extends Finale {
  private declare fall?: Fall;
  constructor(c: PrologueCast) { super(c, true); }
  protected override close(k: 'walk' | 'title') { this.fall?.dispose(); super.close(k); }
  protected override paint() { this.gl.render(this.pass.scene, this.eye); }
  protected override casting() {
    const c = this.c as PrologueCast, calm = c.calm, load = new T.TextureLoader(), blank = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true; this.box.classList.add('dawn', 'glass'); this.gl.setClearColor(0, 0);
    // ---- the paintings, each in the shape of the window
    let cut = shape(); const hung = new Map<string, { t: T.Texture; ok: boolean; bad: boolean }>(), hang = (n: number) => { const f = file(n); let p = hung.get(f); if (!p) { const q = { t: null as unknown as T.Texture, ok: false, bad: false }; q.t = load.load(f, () => { q.ok = true; }, undefined, () => { q.bad = true; }); q.t.minFilter = T.LinearMipmapLinearFilter; hung.set(f, q); p = q; } return p; }; for (const n of HUNG) hang(n);
    const lad = new T.CanvasTexture(c.pics.hero!); lad.magFilter = T.NearestFilter; lad.minFilter = T.NearestMipmapNearestFilter; lad.premultiplyAlpha = true;
    // the bandana: the red at the top of the hero's picture, from 0 to 1, up from the bottom
    const knot = (() => { let l = 96, r = 0, t = 96, b = 0; try { const d = c.pics.hero!.getContext('2d')!.getImageData(0, 0, 96, 34).data; for (let i = 0; i < 96 * 34; i++) { const [p, q, s, a] = d.subarray(i * 4, i * 4 + 4); if (a > 128 && p > 110 && q < p * 0.4 && s < p * 0.4) { const x = i % 96, y = (i / 96) | 0; l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); } } } catch { /* no picture to read */ } return r > l ? { l: l / 96, r: (r + 1) / 96, y: 1 - (t + b + 1) / 192, low: 1 - (b + 1.5) / 96 } : { l: 0.38, r: 0.62, y: 0.88, low: 0.8 }; })();
    const fall = new Fall(); this.fall = fall;
    this.set((s) => {
      const u = { res: { value: new T.Vector2() }, picA: { value: blank as T.Texture }, picB: { value: blank as T.Texture }, boy: { value: lad }, dimA: { value: new T.Vector4() }, dimB: { value: new T.Vector4() }, seeA: { value: new T.Vector3(0.5, 0.5, 1) }, seeB: { value: new T.Vector3(0.5, 0.5, 1) }, sunAt: { value: new T.Vector3(0.5, 0.5, 20) }, stand: { value: new T.Vector4(0, 0, 100, 0) }, time: { value: 0 }, turn: { value: 0 }, cell: { value: 1 }, dusk: { value: 0 }, embers: { value: 0 }, green: { value: 0 }, young: { value: 0 }, whole: { value: 0 }, sun: { value: 0 }, open: { value: 0 }, cloth: { value: 0 }, bind: { value: new T.Vector2(9, 0) }, strip: { value: Array.from({ length: 16 }, () => new T.Vector4()) } };
      const sheet = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, blending: T.NoBlending, depthTest: false, toneMapped: false })); sheet.frustumCulled = false; s.add(sheet);

      // ---- the story, a page at a time
      const at = { victory: 0, book: 1, void_: 2, six: 3, rewind: 4, sent: 5, shed: 6, young: 7, sun: 8, land: 9 }, dot = Math.max(3, Math.round(innerHeight / 190)), far = (n: number) => 1 + (cut === 'tall' ? 0.8 : 1) * (n <= 3 ? 1.55 : n <= 5 ? 1.9 : 2.4);
      // the size of a square when the falling figure is so many squares high (the game's own hero is 96): few enough to be pixels, enough for a face. It goes by where the figure is sinking to, so that the squares do not keep changing
      const grain = (rows: number) => { const s = fall.stance, r = this.gl.getPixelRatio(); return Math.max(2, Math.round(((s.h * s.deep) / far(at.shed) * innerHeight * r) / rows)) / r; };
      const beats: Beat[] = [
        { pic: 1, on: () => c.cue('legend'), lines: [`${c.name}, on your home world of Questron, you teamed up with the great wizard Mesron to defeat the evil sorcerer Mantor and seize his Book of Evil Magic.`] },
        { pic: 2, on: () => c.cue('undying'), lines: ['Yet the book’s dark power cannot be destroyed, and while it exists, Questron will never be safe.'] },
        { pic: 3, on: () => c.cue('void'), lines: ['As Mesron’s spell carries you across an endless black void, his voice reaches you:'] },
        { pic: 4, on: () => c.cue('six'), who: 'Mesron', lines: ['“The Evil Book was forged long ago on a distant planet by six twisted sorcerers.”'] },
        { pic: 3, on: () => c.cue('rewind'), long: calm ? 0 : 3 },
        { pic: 3, who: 'Mesron', lines: ['“I am sending you to that world, Landor, and back to the age before the book was ever written.', 'You must stop the Evil Book from ever being created!”'], cell: () => grain(120) },
        { pic: 3, on: () => { c.cue('shed'); c.wake(); }, who: 'Mesron', lines: ['“Though you are a Baron on Questron, you will arrive on Landor with no title and no allies.', 'Remember the people of Questron, and good luck.”'], cell: (t) => grain(calm ? 84 : [108, 96, 84][Math.floor(clamp(t / 6) * 2.99)]) },
        { pic: 3, on: () => c.cue('younger'), long: calm ? 1.6 : 5 },
        { pic: 3, on: () => c.cue('dawn'), lines: ['Blinded by sudden sunlight, you squint at an unfamiliar shore.', 'You feel strangely weaker, almost younger…'] },
        { pic: 3, big: true, label: 'Set out', lines: ['Landor'] },
      ];
      let hurry = -1, now = -1, since = 0, was = 0, seen = false, left = 0 /* by the real clock, so that a slow machine answers the last press as soon as it can */, awake = false; let ran = 0; const clock = () => ran, born = 0; // a clock that waits for a slow machine, so that nothing is missed on one
      const past = document.createElement('button'); past.type = 'button'; past.className = 'btn past'; past.textContent = 'Skip to the game'; past.dataset.choice = '1'; /* Enter presses it, not the page */ past.onclick = (e) => { e.stopPropagation(); if (!awake) { awake = true; c.wake(); } this.say([], null); go(at.land); }; this.box.append(past);
      const go = (n: number) => {
        was = now < 0 ? 0 : beats[now].pic; const from = now; now = n; const day = since; since = clock(); if (n !== at.land || from !== at.sun) seen = false; else since = day; /* the same picture goes on */ const b = beats[n]; if (n === at.shed) awake = true; if (n >= at.land) { past.remove(); if (from < at.sun) c.cue('dawn'); } if (b.on) b.on();
        if (!b.lines) { this.words.classList.remove('on'); this.skip = () => go(n + 1); } else this.skip = () => { hurry = n; }; // a press before the words are up brings them at once
      };
      const speak = (b: Beat, n: number) => { this.say(b.lines!, n === at.land ? () => { left = performance.now(); c.cue('ashore'); this.say([], null); } : () => { this.words.classList.remove('on'); go(n + 1); }, { who: b.who, big: b.big, label: b.label ?? 'Next' }); };
      const put = (to: 'A' | 'B', n: number, see: [number, number, number]) => { if (n === FALL) { u[`pic${to}`].value = fall.target.texture; u[`dim${to}`].value.set(u.res.value.x, u.res.value.y, 1, 0); u[`see${to}`].value.set(0.5, 0.5, 1); return; } const p = n ? hang(n) : null, frame = cut === 'wide' && TABLE.includes(n) ? (innerHeight < 480 ? FRAME.low : FRAME.usual) : null, img = p?.ok ? (p.t.image as HTMLImageElement) : null; u[`pic${to}`].value = img ? p!.t : blank; u[`dim${to}`].value.set(img?.width ?? 1, img?.height ?? 1, img ? 1 : 0, frame?.up ?? 0); u[`see${to}`].value.set(see[0], 1 - see[1], see[2] * (frame && img ? frame.size * Math.min(1, img.width / img.height / (innerWidth / innerHeight)) : 1)); };
      const seeing = (n: number, q: number): [number, number, number] => { const l = LOOK[n]; const near = cut === 'tall' ? 0.35 : 1; return l ? (l.from.map((v, i) => { const w = v + (l.to[i] - v) * q; return i === 2 ? 1 + (w - 1) * near : i === 0 && cut === 'tall' ? 0.5 : w; }) as [number, number, number]) : [0.5, 0.5, 1]; };
      const drift: Record<number, number> = {}; let ahead = 0, crown = -0.6; const rope: [number, number][] = [];

      let last = performance.now();
      return () => {
        const real = performance.now(), dt = Math.min(0.25, (real - last) / 1000); last = real; ran += dt;
        if (cut !== shape()) { cut = shape(); for (const n of HUNG) hang(n); }
        if (now < 0) { const p = hang(1); if (p.ok || p.bad || clock() - born > 5) { if (c.how === 'all') past.click(); else { if (c.how === 'skip') hurry = 0; /* the words at once, not a bare picture */ go(0); } if (c.shown) setTimeout(c.shown, 60); } }
        const t = clock() - since, b = beats[Math.max(0, now)], W = innerWidth, H = innerHeight, r = this.gl.getPixelRatio(); u.res.value.set(W * r, H * r); u.time.value = calm ? 4 : clock() - born;
        if (b.long !== undefined && t >= b.long) { go(now + 1); return; }
        // the slow move over each painting goes on from where it was
        const ease = (n: number) => (calm ? 0.5 : 1 - Math.exp(-(drift[n] ?? 0) / (n === 1 ? 9 : 14))); if (now >= 0) drift[b.pic] = (drift[b.pic] ?? 0) + dt;
        let a = was, z = b.pic, turn = calm ? clamp(t / 0.5) : span(t, 0, 1), cell = b.cell?.(t) ?? 1; if (now < 0) z = turn = 0; if (a === z) turn = 1; if (now > 0 && now < at.rewind) turn = calm ? turn : now === at.book ? span(t, 0.2, 2.8) : span(t, 0.1, 1.5);
        if (now === at.rewind) { // the legend runs backwards, further away and coarser at each picture
          const run = [4, 2, 1, 3], k = clamp(t / b.long! || 0) * 3, i = Math.min(2, Math.floor(k)); a = run[i]; z = run[i + 1]; turn = span(k - i, 0.3, 1); cell = Math.max(1, Math.round(1 + k * k * 1.4 * r)); drift[a] = Math.max(0, (drift[a] ?? 0) - dt * 14); cell = Math.min(cell, dot * 2.4 * r); cell = k > 2.5 ? Math.max(grain(120) * r, cell * (1 - (k - 2.5))) : cell; }
        else cell *= cell === 1 ? 1 : r;
        if (a === FALL || z === FALL) { if (now === at.shed || now > at.shed) crown += dt; if (now < at.sun) fall.draw(this.gl, dt, Math.round(W * r), Math.round(H * r), { deep: far(now), tear: now < at.shed ? 0 : now === at.shed ? 0.12 : 1.4, lost: now === at.void_ ? 0.45 : now < at.shed ? 0.65 : now === at.shed ? 1 : 0, crown, steady: now >= at.rewind, still: now >= at.young, low: cut === 'wide' && H < 480, calm }); }
        put('A', a, seeing(a, ease(a))); put('B', z, seeing(z, ease(z))); u.turn.value = turn;
        u.embers.value += ((z === 1 ? 1 : z === 2 ? 0.45 : 0) * (calm ? 0 : 1) * (now === at.rewind ? 0 : 1) - u.embers.value) * Math.min(1, dt * 2); u.green.value += ((z === 4 && !calm ? 1 : 0) - u.green.value) * Math.min(1, dt * 2);
        u.dusk.value = now === at.book ? (calm ? 0.2 : 0.25 * span(t, 3, 12)) : now === at.void_ && was === 2 ? 0.25 * (1 - span(t, 0, 1.5)) : 0;

        // ---- the Baron becomes the hero: the squares grow, change hands, and shrink again to the hero's own
        const own = fall.stance, tall = own.h * H, mine = { x: W / 2, y: H * (1 - own.y) - tall * 0.5, h: tall * 1.12 }, fine = (mine.h / 96) * r;
        if (now === at.young) { if (calm) { cell = fine; u.young.value = clamp(t / 0.8); } else { const most = tall * 0.085 * r, up = span(t, 0, 1.3), down = span(t, 2.1, 3.3); cell = Math.max(1, up < 1 ? grain(84) * r + (most - grain(84) * r) * Math.floor(up * 5) / 5 : most + (fine - most) * Math.ceil(down * 5) / 5); u.young.value = span(t, 1.2, 2.1) * 1.001; } } else if (now > at.young) { cell = fine; u.young.value = 1.001; }
        u.cell.value = cell;

        // ---- of the Baron's cape one strip is left. It streams from the shoulder, comes loose, sweeps round and ties itself about the young hero's head
        const left_ = now === at.shed ? clamp((fall.rip - 0.7) / 0.3) : now === at.young && !calm ? 1 - span(t, 3.4, 4.1) : 0; u.cloth.value = left_ > 0.02 ? 1 : 0; u.bind.value.set(now === at.young && !calm ? knot.l - 0.06 + (knot.r - knot.l + 0.08) * span(t, 3.4, 4.1) : 9, knot.low);
        if (u.cloth.value) {
          const S = fall.place(0.1, 0.27), sx = S.x * W, sy = S.y * H, side = mine.x + (knot.l - 0.5) * mine.h, over = mine.x + (knot.r - 0.5) * mine.h, high = mine.y + (knot.y - 0.03) * mine.h, go_ = now === at.young ? span(t, 1.2, 3.4) : 0, w = now === at.young ? span(t, 3.4, 4.1) : 0;
          const bend = (a: number, b_: number, d: number, e: number) => { const q = 1 - go_; return a * q * q * q + 3 * b_ * q * q * go_ + 3 * d * q * go_ * go_ + e * go_ * go_ * go_; };
          let x = bend(sx, sx + tall * 0.75, side - tall * 0.95, side) + (over - side) * w, y = bend(sy, sy + tall * 0.45, high + tall * 0.42, high); if (w) y += Math.sin(w * 3.14) * tall * 0.02;
          const link = (tall * 0.5 * left_) / 15, fresh = !rope.length; for (let i = 0; i < 16; i++) { if (fresh) rope.push([x, y]); if (i) { const [px, py] = rope[i - 1], r_ = rope[i]; if (calm || fresh) { r_[0] = px + link * 0.6; r_[1] = py + link * 0.8; } else { r_[0] += tall * (0.35 + 0.5 * Math.sin(ran * 1.7)) * dt; r_[1] += tall * 1.5 * dt; } const dx = r_[0] - px, dy = r_[1] - py, d = Math.hypot(dx, dy) || 1; r_[0] = px + (dx / d) * link; r_[1] = py + (dy / d) * link; } else { rope[0][0] = x; rope[0][1] = y; }
            const back = rope[Math.max(0, i - 1)], dx = rope[i][0] - back[0], dy = rope[i][1] - back[1], d = Math.hypot(dx, dy) || 1, wave = calm ? 0 : Math.sin(i * 0.75 - ran * 9) * tall * 0.022 * (i / 15) * left_; u.strip.value[i].set((rope[i][0] - (dy / d) * wave) * r, (rope[i][1] + (dx / d) * wave) * r, Math.max(cell * 0.75, tall * 0.021 * r * (1 - 0.45 * (i / 15))), go_); }
        } else rope.length = 0;

        // ---- sunrise, and the game behind it
        const day = now === at.sun || now === at.land; if (day && !seen && t > 0.8 && (c.ready() || t > 6)) { seen = true; ahead = clock(); }
        const o = seen ? clock() - ahead : 0, open = !seen ? 0 : calm ? clamp(o / 0.6) : span(o, 0.5, 3.4), move = seen ? (calm ? 1 : span(o, 0, 1.3)) : 0; u.sun.value = day ? (calm ? clamp(t / 0.4) : span(t, 0, 1.1)) : 0; u.open.value = calm && open > 0 ? 0.001 : open; u.whole.value = calm ? open : span(o, 1.4, 1.9);
        const to = day ? c.spot() : null, put_ = (p: number, q: number) => p + (q - p) * (to ? move : 0), hero = { x: put_(mine.x, (to?.x ?? 0) * W), y: put_(mine.y, (1 - (to?.y ?? 0)) * H), h: put_(mine.h, (to?.h ?? 0) * H) }; if (day) u.cell.value = Math.max(1, (hero.h / 96) * r); u.stand.value.set(hero.x * r, hero.y * r, hero.h * r, 0); u.sunAt.value.set(hero.x / W, (hero.y + hero.h * 0.4) / H, Math.max(8, Math.round(H / 26)) * r); this.gl.domElement.style.opacity = calm && seen ? String(1 - open) : '1';

        // ---- the words
        const wait = now === at.victory ? 1.3 : now === at.book ? 2.4 : now === at.sun ? (calm ? 0.6 : 1.9) : now === at.land ? (seen ? Math.max(0.2, ahead - since + (calm || hurry === now ? 0.5 : 2)) : 99) : now === at.sent ? 0.3 : 1.2, soon = hurry === now && now !== at.land ? 0.3 : 99; if (now >= 0 && b.lines && t > Math.min(soon, calm && now < at.sun ? 0.3 : wait)) this.once(1, 0, 'page' + now, () => speak(b, now));
        this.flash(now < 1 && !c.shown ? 1 - span(t, now < 0 ? 9e9 : 0, 1.1) : 0, '#02030a'); if (left && performance.now() - left > (calm ? 50 : 350)) this.close('walk');
      };
    });
  }
}
