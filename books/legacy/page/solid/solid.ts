// The solid world: the look a player meets (docs/page.md, "The solid world"). It owns a picture of its own, drawn by the graphics chip, in which the
// original's maps stand as built things and Paul's flat figures walk. This file keeps the parts together: which place is shown, how the hero glides through it, what a press on the
// picture means. What it cannot show yet it says (`shows`), and the page then draws the original's picture instead.
import * as T from 'three';
import type { Arts } from '../art.ts';
import type { Motion } from '../look.ts';
import type { Seen } from '../seen.ts';
import type { Dir, State } from '../../src/state.ts';
import type { Command } from '../../src/turn.ts';
import { clamp, dotted, ease, hash, lerp, towards } from './kit.ts';
import { Lens, type Grade } from './lens.ts';
import { mapOf, STEP, tryStep as landStep, WAYS as ROADS } from '../../src/land.ts';
import { TREAD, tryStep as townStep } from '../../src/guards.ts';
import { groundOf } from '../../src/town/ground.ts';
import { ITEM } from '../../src/state.ts';
import { heroIn, posed, type Standing } from './figures.ts';
import { Land3D } from './land3d.ts';
import { drawn, standing } from './beasts.ts';
import { HALF, weapon } from './weapons.ts';
import { Mark3D } from './mark3d.ts';
import { Fight3D, Motes, AFLOAT } from './fight3d.ts';
import { Brawl } from './brawl.ts';
import type { Passage, Staged } from '../show.ts';
import { DAY, Outdoors, PACE } from './outdoors.ts';
import { Museum3D } from './museum3d.ts';
import { Dungeon3D } from './dungeon3d.ts';
import { Town3D } from './town3d.ts';
import { ROCK, tileOf, WAYS } from './museum-plan.ts';
import { way } from './way.ts';
import { Gait, Stride, type Rules } from './stride.ts';

/** What the page lends to it. */
export interface Host { seen(): Seen; state(): State; motion: Motion; free(): boolean; /** One step by the rules, told at once if it is only walking. */ stride(way: Dir): boolean; command(c: Command): void; /** Whether the first fight with such a creature has been staged; `now` says that it is being staged. */ staged(kind: number, now?: boolean): boolean; pace(): number }
/** From the finest to the coarsest. A machine that cannot keep up goes down these by itself (`ease`). */
const LEVELS = [{ scale: 1, samples: 4, shadow: 2048 }, { scale: 0.8, samples: 4, shadow: 2048 }, { scale: 0.62, samples: 2, shadow: 1024 }, { scale: 0.46, samples: 0, shadow: 1024 }] as const;
const DEEP: Grade = { shade: 0.5, reach: 0.14, spill: 0.3, floor: 0.5, edge: 0.95, haze: [0, 0, 0], thick: [0, 0], lost: [3.2, 6.4] };
const MUSEUM: Grade = { shade: 0.45, reach: 0.12, spill: 0.55, floor: 0.42, edge: 0.95, haze: [0, 0, 0], thick: [0, 0] };

export class Solid {
  readonly canvas: HTMLCanvasElement; lost = false; /** Milliseconds between pictures, lately. */ beat = 16;
  private gl: T.WebGLRenderer; private lens = new Lens(); private a: Arts; private host: Host; private museum: Museum3D | null = null; private air: Outdoors | null = null; private land: Land3D | null = null; private street: Outdoors | null = null; private fray: Fight3D | null = null; private name: HTMLElement | null = null; private town: Town3D | null = null; readonly gait = new Gait(); readonly stride = new Stride(); private last = 0; private place = ''; private css = [1, 1]; private pic: string | null = null; private picAt = 0; private wantsPic = false; private level = 0; private slow = 0; private quick = 0; private worst = 0; private ratio = 1; /** Keep the fineness of the picture as it is, however long it takes: for whoever takes pictures of it. */ fixed = false; private time = 0;
  static make(a: Arts, host: Host): Solid | null { try { return new Solid(a, host); } catch (e) { console.warn('No solid world here:', e); return null; } }
  private constructor(a: Arts, host: Host) {
    this.a = a; this.host = host; this.gl = new T.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' }); this.gl.toneMapping = T.NoToneMapping; this.gl.setPixelRatio(1); this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = T.PCFShadowMap; this.gl.autoClear = true; this.gl.info.autoReset = false; this.canvas = this.gl.domElement; this.canvas.id = 'solid'; this.canvas.style.display = ''; // the page says when it is to be seen
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; }); this.canvas.addEventListener('webglcontextrestored', () => { this.lost = false; });
  }
  /** Whether this place has been built. */
  shows(v: Seen) { return !this.lost && !v.table && (v.place === 'museum' || v.place === 'dungeon' || v.place === 'overworld' || (v.place === 'town' && !!v.ground && Town3D.has(v.which))); }

  // ---- the page's hands ----
  private get walker() { return this.host.seen().above ? this.stride : this.gait; }
  press(way: Dir) { this.walker.press(way); }
  release(way?: Dir) { this.gait.release(way); this.stride.release(way); }
  /** Whether he is on his way, or about to be. */
  get walking() { const w = this.walker; return w.wants || w.moving || ('turning' in w && w.turning); }
  /** The walk is over for now, wherever it was going. */
  halt() { this.finger++; this.release(); this.gait.stop(); this.stride.road = []; }
  /** A finger or a mouse goes down on the picture. */
  pointer(e: PointerEvent) {
    const box = this.canvas.getBoundingClientRect(), touch = e.pointerType !== 'mouse', x0 = e.clientX, y0 = e.clientY, at = (o: PointerEvent): [number, number] => [((o.clientX - box.left) / box.width) * 2 - 1, 1 - ((o.clientY - box.top) / box.height) * 2]; const mine = ++this.finger; let far = 0, ring: HTMLElement | null = null, was = [x0, y0];
    const move = (o: PointerEvent) => {
      if (o.pointerId !== e.pointerId) return; const dx = o.clientX - x0, dy = o.clientY - y0; far = Math.max(far, Math.hypot(dx, dy)); if (far < 8) return;
      if (!this.host.seen().above && !touch) { const m = this.halls; if (m) { m.look.yaw = clamp(m.look.yaw + (o.clientX - was[0]) * 0.0032, -1.45, 1.45); m.look.pitch = clamp(m.look.pitch + (o.clientY - was[1]) * 0.0026, -0.5, 0.5); this.looking = true; } was = [o.clientX, o.clientY]; return; }
      if (touch) { if (!ring) { ring = document.createElement('div'); ring.id = 'lean'; ring.append(document.createElement('i')); ring.style.left = `${x0 - box.left}px`; ring.style.top = `${y0 - box.top}px`; this.canvas.parentElement!.append(ring); } const l = Math.hypot(dx, dy), k = Math.min(1, 44 / (l || 1)); (ring.firstChild as HTMLElement).style.transform = `translate(${dx * k}px, ${dy * k}px)`; if (mine === this.finger) this.walker.lean(l < 14 ? [] : leaning(dx, dy, this.host.seen().above)); }
    };
    const up = (o: PointerEvent) => { if (o.pointerId !== e.pointerId) return; removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); ring?.remove(); this.looking = false; if (touch) this.walker.lean([]); if (far < 8 && o.type === 'pointerup') this.tap(...at(o)); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  /** Which touch may still steer: after something has happened the finger has to be lifted and laid down again. */ private finger = 0; private looking = false;
  /** A press on something: go there, and before a display read what it says. */
  tap(nx: number, ny: number) {
    const v = this.host.seen(), m = this.halls; if (v.place === 'dungeon' && m instanceof Dungeon3D && m.struck(nx, ny)) { this.halt(); this.host.command('fight'); return; } if (v.above) { const o = v.place === 'town' ? this.street : this.air, who = o?.cast.hit(nx, ny, o.eye), p = o?.ground(nx, ny); if (who?.press === 'beast') { this.halt(); this.host.command('fight'); } else if (who?.press) this.goTo(who.press.x + 0.5, who.press.y + 0.5); else if (p) this.goTo(p.x, p.z); return; } if (!m) return; const a = m.aim(nx, ny); if (!a) return; const me = v.you, road = m.way(me, a); if (!road) return;
    const ways = road.slice(1).map((c, i) => WAYS.findIndex(([x, y]) => road[i].x + x === c.x && road[i].y + y === c.y) as Dir), end = (a.on === 'case' || a.on === 'door' ? a.way : null) as Dir | null, then = a.on === 'case' ? () => this.host.command('xamine') : a.on === 'door' && this.host.state().held === 13 ? () => this.host.command('use') : null; m.look.yaw = m.look.pitch = 0;
    this.mark.show(m.scene, a.x * 2 + 1, 0.012, a.y * 2 + 1, 0.55, true); if (!ways.length && end === null) return; this.gait.go(ways, end ?? (ways.length ? ways.at(-1)! : null), then); if (!ways.length && end === me.face && then) { this.gait.stop(); then(); }
  }

  /** Walk to a spot of ground, or as near as can be. */
  goTo(x: number, z: number) { const t = way(this.host.seen(), this.host.state(), x, z); const v = this.host.seen(), o = v.place === 'town' ? this.street : this.air, y = (a: number, b: number) => (v.place === 'town' ? 0.03 : v.aboard ? -0.3 : this.land!.lie!.floor(a, b) + 0.05); if (t && (t.road.length || t.then)) { if (o) this.mark.show(o.scene, t.at.x, y(t.at.x, t.at.z), t.at.z, 0.5, true); this.stride.go(t.road, t.then ? () => this.host.command('speak') : null); } else if (o) this.mark.show(o.scene, x, y(x, z), z, 0.5, false); return !!t; }
  private mark = new Mark3D();

  // ---- a picture ----
  size(w: number, h: number, ratio: number) { this.css = [w, h]; this.ratio = ratio; const most = Math.min(ratio, 2), least = this.host.seen()?.above ? Math.max(482 / h, 450 / w) : 0, r = Math.max(most * LEVELS[this.level].scale, Math.min(most, least)), /* with fewer dots than that, whole dots for the figures would bring everything nearer */ W = Math.max(2, Math.round(w * r)), H = Math.max(2, Math.round(h * r)); if (this.canvas.width !== W || this.canvas.height !== H) { this.gl.setSize(W, H, false); this.lens.size(W, H); } this.canvas.style.width = `${w}px`; this.canvas.style.height = `${h}px`; }
  /** Draw what is seen. `blank` is how far darkness has come over it. */
  draw(now: number, blank: number) {
    const v = this.host.seen(), m = this.host.motion, dt = Math.min(0.12, (now - this.last) / 1000 || 0.016); this.beat = this.beat * 0.95 + Math.min(200, now - this.last) * 0.05; this.last = now; this.time += dt; this.ease(dt); this.gl.info.reset(); const [w, h] = this.css, key = v.place + v.which; if (key !== this.place) { this.place = key; if (this.level) this.size(w, h, this.ratio); this.gait.put(v.you.x, v.you.y, v.you.face); this.stride.put(v.you.x, v.you.y); this.halt(); }
    this.mark.run(dt, this.walking); if (v.place !== 'overworld' && this.fray?.live) { this.fray.end(); this.title(0, '', false); }
    if (v.place === 'museum') this.inMuseum(v, m, dt, blank, w / h, (this.museum ??= new Museum3D(this.a)), MUSEUM, 3.6); else if (v.place === 'dungeon') this.inMuseum(v, m, dt, blank, w / h, this.deep(v), DEEP, 3.4); else if (v.place === 'overworld') this.onLand(v, m, dt, blank); else if (v.place === 'town') this.inTown(v, m, dt, blank); if (this.wantsPic) this.snapNow(); if (this.wantsHold) this.hold(); else if (this.held && v.place !== 'museum') { const q = this.held; q.age += dt / 0.4; q.canvas.style.opacity = String(1 - ease(0.1, 1, q.age)); q.canvas.style.transform = `scale(${1 + q.age * q.age * 0.5})`; if (q.age >= 1) { q.canvas.remove(); this.held = null; } }
  }
  /** A machine that cannot keep up gets a coarser picture, by steps, and a finer one again when it can. */
  private ease(dt: number) {
    if (this.fixed || document.hidden) return; this.worst = Math.max(0, this.worst - dt); if (this.beat > 26) { this.slow += dt; this.quick = 0; } else if (this.beat < 15) { this.quick += dt; this.slow = 0; } else this.slow = this.quick = 0; if (this.slow > 1.2 && this.level < LEVELS.length - 1) { this.worst = 60; this.setLevel(this.level + 1); } else if (this.quick > 14 && this.level > 0 && this.worst === 0) this.setLevel(this.level - 1);
  }
  /** One step coarser or finer: fewer dots, softer steps at the edges, a smaller picture for the shadows. */
  setLevel(n: number) { this.level = clamp(n, 0, LEVELS.length - 1); this.slow = this.quick = 0; const l = LEVELS[this.level]; this.lens.samples(l.samples); for (const o of [this.air, this.street]) o?.shadows(l.shadow); this.size(this.css[0], this.css[1], this.ratio); }
  /** Whether somebody is looking about with a finger or the mouse just now. */ get looksAbout() { return this.looking; }
  private rules: Rules & { facing(): Dir } = { free: () => this.host.free(), at: () => this.host.seen().you, facing: () => this.host.seen().you.face, step: (d) => this.host.stride(d), open: (d) => { const v = this.host.seen(), y = v.you, s = this.host.state(); if (v.place === 'overworld') { const [a, b] = ROADS[d]; return landStep(s.road, y.x + a, y.y + b, s.held === ITEM.climbingGear ? 'climb' : 'walk').step !== STEP.blocked; } if (v.place === 'town') { const t = s.town; if (!t) return true; const q = townStep(groundOf(t), t.guards, t.acting, y.x, y.y, d).tread; return q !== TREAD.wall && q !== TREAD.guard; } const f = v.above ? d : (((y.face + (d === 2 ? 2 : 0)) & 3) as Dir); const x = y.x + WAYS[f][0], z = y.y + WAYS[f][1]; if (v.place === 'dungeon') return v.corridor[(v.floor - 1) * 256 + (z & 15) * 16 + (x & 15)] !== ROCK && !v.beasts.some((b) => b && b.x === (x & 15) && b.y === (z & 15)); return tileOf(v.corridor, x, z) < 128; } };
  /** The dungeon one is in. The two of blue stone share one, and the brown has its own. */ private deeps: [Dungeon3D | null, Dungeon3D | null] = [null, null]; private deep(v: Seen) { const b = v.which === 2 ? 1 : 0; return (this.deeps[b] ??= new Dungeon3D(this.a, b === 1)); }
  /** The museum or a dungeon, whichever one is in, for whoever looks or presses. */ private get halls(): Museum3D | null { const v = this.host.seen(); return v.place === 'dungeon' ? this.deep(v) : this.museum; }
  private inMuseum(v: Seen, m: Motion, dt: number, blank: number, aspect: number, q: Museum3D, grade: Grade, pace: number) {
    const g = this.gait; if (m.calm) { g.run(dt, 1e4, 1e4, this.rules); g.turn = v.you.face; } else g.run(dt, pace * this.host.pace(), 6.4 * this.host.pace(), this.rules);
    const soft = m.calm ? 1 : 1 - Math.exp(-dt * 16), X = g.x * 2 + 1, Z = g.y * 2 + 1; if (Math.hypot(X - q.at.x, Z - q.at.z) > 5) { q.at.x = X; q.at.z = Z; q.at.yaw = (g.turn * Math.PI) / 2; } q.at.x += (X - q.at.x) * soft; q.at.z += (Z - q.at.z) * soft; q.at.yaw = (g.turn * Math.PI) / 2; if (!this.looking || g.moving || g.turning) { const k = 1 - Math.exp(-dt * (g.moving || g.turning ? 9 : 0.0)); q.look.yaw -= q.look.yaw * k; q.look.pitch -= q.look.pitch * k; }
    if (this.fallen) this.fallen.t += dt; if (q instanceof Dungeon3D) q.swoon = ease(0, 0.6, this.fallen?.t ?? 0); q.update(v, this.host.state(), { time: this.time, clock: m.clock, dt, calm: m.calm, reveal: m.reveal, gate: m.gate, moving: g.moving, aspect, tall: this.canvas.height }); q.before(this.gl, this.canvas.width, this.canvas.height); this.gl.setRenderTarget(this.lens.target); this.gl.clear(); this.gl.render(q.scene, q.eye); this.lens.print(this.gl, q.eye, grade, q instanceof Dungeon3D ? Math.max(blank, q.dark) : blank, 0, [0, 0, 0]);
  }
  private made(o: Outdoors) { o.shadows(LEVELS[this.level].shadow); return o; }
  private onLand(v: Seen, m: Motion, dt: number, blank: number) {
    const air = (this.air ??= this.made(new Outdoors())), new_ = !this.land, land = (this.land ??= new Land3D(this.a.overworld, air)), g = this.stride, w = this.canvas.width, h = this.canvas.height, far = Math.hypot(v.you.x - g.x, v.you.y - g.y) > 2.7; if (new_) air.scene.add(land.group); g.run(dt, m.calm ? 1e4 : PACE.land * this.host.pace() * (v.aboard ? 0.8 : 1), this.rules); if (!m.calm) air.time.value += dt; void mapOf;
    const x = g.x + 1, z = g.y + 1, y = v.aboard ? land.deck : land.lie ? land.lie.floor(x, z) : 0; air.follow(x, 0, z, w, h, dt, { calm: m.calm, jump: far || new_ }); land.update(v, { dt, calm: m.calm, jump: far || new_, water: v.water, sinking: this.host.state().road.stormSteps, at: g, heading: g.face });
    if (this.fallen) this.fallen.t += dt; const down = (this.fallen?.t ?? 0) > 0.35, wild = v.water === 'outer' ? 1 : v.water === 'storm' ? 0.72 : 0; this.gloom = m.calm || far ? wild : towards(this.gloom, wild, dt * 0.8); air.weather(1 - 0.46 * this.gloom, [1 - 0.16 * this.gloom, 1 - 0.05 * this.gloom, 1]); this.weather(air, m.calm ? 0 : this.gloom); this.graced(air, x, y, z, dt);
    const s = this.host.state(), who = heroIn(s), all: Standing[] = [], f = v.fight, fray = (this.fray ??= (() => { const q = new Fight3D(); air.scene.add(q.group); return q; })());
    if (f && !fray.live) this.opens(v, fray); if (!f && fray.live) { fray.end(); this.title(0, '', false); } if (f && this.name && +this.name.dataset.count! !== f.count) this.title(f.count, f.name, f.first);
    if (f) {
      const [sx, sz] = this.pitch(x, z, v.aboard, fray), foot = land.lie!.floor(sx, sz), y0 = v.aboard ? land.deck : foot, cam = fray.view(m.calm, v.aboard && !drawn(f.kind)), near = cam.near, set = ease(0, 1, clamp(fray.intro * 1.5)), beast = standing(this.a.creatures, f.kind, 0, 0, 0, near), unit = 1 / (air.ppu * near), high = (beast.high * air.k * unit) / Math.cos(cam.tilt), q = fray.run(dt, { x: sx, y: y0, z: sz, high, dot: air.k * 2, calm: m.calm, wide: w / (air.ppu * 2), afloat: v.aboard }); land.clear(sx, sz, y0, 6.5, set); this.stage = [sx, sz, y0]; air.follow(sx, y0, sz, w, h, dt, { calm: m.calm, close: cam.near, tilt: cam.tilt, shift: cam.shift });
      const last = m.fall < 1 ? m.fall : 1, side = fray.side, card = spot(v.card?.from ?? 3), hero = fray.heroAt, foe = fray.foeAt, fz = v.aboard ? z : land.lie!.before(x, z); // from where they met to where they fight
      hero.set(lerp(x, hero.x, set), lerp(y, hero.y, set), lerp(fz, hero.z, set)); foe.set(lerp(x + card[0], foe.x, set), lerp(y, foe.y, set), lerp(z + card[1], foe.z, set)); this.home.set(hero.x - x, hero.y - y, hero.z - fz); this.homing = 1; all.push({ ...posed(who, side > 0 ? 1 : 3, null), x: fray.heroAt.x, y: fray.heroAt.y, z: fray.heroAt.z, times: near, wash: q.hero.wash, tint: q.hero.tint }); all.push({ ...beast, x: fray.foeAt.x, y: fray.foeAt.y, z: fray.foeAt.z, flip: side < 0, wash: q.foe.wash, tint: q.foe.tint, left: last, ...(v.aboard && !drawn(f.kind) ? AWASH : {}) }); if (v.aboard && !drawn(f.kind)) all.push(this.foam(foe.x, foe.y, foe.z, near)); const hand = fray.hand, arm = hand && weapon(hand.with, hand.turn); if (hand && arm) all.push({ name: 'pixie', card: arm, x: hero.x, y: hero.y, z: hero.z + 0.3, times: near, flip: side < 0, off: [hand.x * side, hand.y - HALF], noShade: true });
    } else {
      fray.motes.run(dt, air.k * 2); this.homing = m.calm || far ? 0 : this.homing * Math.exp(-dt * 9); if (this.homing < 0.01) this.homing = 0; const back = this.homing; land.clear(...this.stage.slice(0, 2) as [number, number], this.stage[2], back ? 6.5 : 0, back); const fz = v.aboard ? z : land.lie!.before(x, z); all.push({ ...posed(who, g.face, g.moving && !v.aboard && !m.calm ? g.gone : null), ...(down ? { name: posed(who, 1, null).name, lies: true } : {}), x: x + this.home.x * back, y: (v.aboard ? y : land.lie!.floor(x, fz)) + this.home.y * back, z: fz + this.home.z * back, times: air.near  });
      if (v.card) { const [a, b] = spot(v.card.from ?? 3), X = x + a, Z = z + b, q = standing(this.a.creatures, v.card.kind, X, land.lie!.floor(X, Z), Z); if (v.aboard) q.y = land.deck - 0.3; all.push({ ...q, x: X + m.card[0] * 0.05, flip: (v.card.from ?? 3) === 3, left: m.fall, press: 'beast', ...(v.aboard && !drawn(v.card.kind) ? AWASH : {}) }); if (v.aboard && !drawn(v.card.kind)) all.push(this.foam(X, land.deck - 0.25, Z, 1)); }
    }
    air.cast.show(all, air.k, air.unit, air.tilt, w, h); const deep = clamp((0.8 - air.tilt) / 0.4), low = deep > 0, grade = low ? { ...DAY, haze: [0.42, 0.66, 0.92] as const, thick: [air.away + 7, 62 / deep] as const, reach: lerp(0.9, 0.5, deep) } : DAY;
    this.gl.setRenderTarget(this.lens.target); this.gl.clear(); this.gl.render(air.scene, air.eye); this.lens.print(this.gl, air.eye, grade, blank, 0, [0, 0, 0], low ? 0.5 + (Math.tan(air.tilt) / Math.tan((26 * Math.PI) / 360)) * 0.5 : 0, this.time);
  }
  /** Rain in lines one dot wide, slanting, with the wind behind it. */ private rain: T.LineSegments | null = null;
  private weather(air: Outdoors, k: number) {
    if (!this.rain) { if (k <= 0) return; const n = 420, p = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const a = [hash(i, 1, 95), hash(i, 2, 95), hash(i, 3, 95)]; for (const q of [0, 1]) { p.set(a, i * 6 + q * 3); e[i * 2 + q] = q; } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('end', new T.BufferAttribute(e, 1)); this.rain = new T.LineSegments(g, new T.ShaderMaterial({ uniforms: { time: air.time, mid: { value: new T.Vector3() }, k: { value: 0 } }, transparent: true, depthWrite: false, depthTest: false, vertexShader: 'attribute float end; uniform float time, k; uniform vec3 mid; varying float vK; void main() { float fast = 15. + position.x * 7.; vec3 box = vec3(44., 11., 34.), w = position * box; w.y = 11. - mod(position.y * 11. + time * fast, 11.) + end * (.55 + k * .5); w.xz = mod(w.xz - mid.xz, box.xz) + mid.xz - box.xz * .5; w.x -= (11. - w.y) * .4; vK = step(position.z * .98 + .01, k) * (.3 + .4 * position.y); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }', fragmentShader: 'varying float vK; void main() { if (vK < .02) discard; gl_FragColor = vec4(.5, .62, .85, vK); }' })); this.rain.frustumCulled = false; this.rain.renderOrder = 9; air.scene.add(this.rain); }
    this.rain.visible = k > 0.02; const u = (this.rain.material as T.ShaderMaterial).uniforms; u.k.value = k; u.mid.value.copy(air.focus);
  }
  /** On the ground about whoever has just been sent back: the cold light of the Ancients, going out. */ private halo: T.Mesh | null = null;
  private graced(air: Outdoors, x: number, y: number, z: number, dt: number) {
    if (this.grace <= 0) { if (this.halo) this.halo.visible = false; return; } this.grace = Math.max(0, this.grace - dt * 0.32); this.halo ??= (() => { const m = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: { k: { value: 0 }, time: air.time }, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vU; uniform float k, time; float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } void main() { vec2 p = floor(vU * 90.) / 90. - .5; float r = length(p) * 2., on = step(r + h(floor(vU * 90.)) * .5, k * 1.4); gl_FragColor = vec4(vec3(.08, .3, .28) * on * (1. - r) * (.5 + k), 1.); }' })); m.renderOrder = 2; air.scene.add(m); return m; })(); this.halo.visible = true; this.halo.position.set(x, y + 0.05, z); this.halo.scale.set(8, 1, 8); (this.halo.material as T.ShaderMaterial).uniforms.k.value = this.grace;
  }
  /** Where a card comes out of the water: a ring of foam in dots. */
  private foam(x: number, y: number, z: number, times: number): Standing { return { name: 'pixie', card: foam(), x, y, z: z + 0.12, times: 3 * times, noShade: true, off: [0, -2] }; }
  /** Where the two of them can stand on firm ground: here, or a few squares off. Looked for once for each fight. */
  private pitch(x: number, z: number, aboard: boolean, f: Fight3D): [number, number] {
    if (aboard) return [x + (AFLOAT / 2) * f.side, z - 0.35]; /* so that he stands on his own raft */ const key = `${x},${z},${f.side},${f.full}`; if (this.pitched?.key === key) return this.pitched.at; const lie = this.land!.lie!, wet = (a: number, b: number) => lie.at(lie.water, a, b), half = f.full ? 2.5 : 2.2; let best = 99, at: [number, number] = [x, z];
    if (!aboard) for (let j = -4; j <= 4; j++) for (let i = -5; i <= 5; i++) { const X = x + i * 0.8, Z = z + j * 0.8; let c = Math.hypot(i, j) * 0.09; for (const u of [-half - 0.6, -half, -half + 0.6, 0, half - 0.6, half, half + 0.6]) for (const w of [-0.7, 0.5]) { c += wet(X + u, Z + w) * (Math.abs(u) > 1 ? 0.7 : 0.25); if (lie.at(lie.core, X + u, Z + w) > 0.3) c += 0.5; } if (c < best) { best = c; at = [X, Z]; } }
    this.pitched = { key, at }; return at;
  }
  /** Where the last fight was, how far from there the hero still is, and how much of that is left. */ private stage: [number, number, number] = [0, 0, 0]; private home = new T.Vector3(); private homing = 0;
  private pitched: { key: string; at: [number, number] } | null = null;
  /** Who stands against you, and how many, over the picture of a fight: the original has the same line in its fight's window. */
  private title(count: number, name: string, first: boolean) { if (!count) { this.name?.remove(); this.name = null; return; } if (!this.name) { this.name = document.createElement('div'); this.name.id = 'foe'; this.canvas.parentElement!.append(this.name); this.name.dataset.first = String(first); } this.name.dataset.count = String(count); this.name.textContent = count > 1 ? `${count} ${name}s` : name; }
  /** A fight begins. In full for a creature that is drawn, the first time, and not beside a town, the museum or a cave, which would stand there like toys; otherwise short. */
  private opens(v: Seen, f: Fight3D) {
    const c = v.fight!, from = v.card?.from ?? null, full = drawn(c.kind) && !this.host.staged(c.kind); f.begin(full, from); if (full) { const [x, z] = this.pitch(v.you.x + 1, v.you.y + 1, v.aboard, f); if (this.land?.lie?.marks.some((m) => Math.hypot(m.x + 1 - x, (m.y + 1 - z) * 0.8) < 6)) f.begin(false, from); else this.host.staged(c.kind, true); } this.title(c.count, c.name, f.full);
  }
  /** A blow is to be seen. Null when nothing is staged, and the page then does it in its own way. */
  staged(s: Staged): Promise<void> | null { if (this.host.seen().place === 'dungeon') { if (this.host.motion.calm || s.what === 'open') return null; const ms = this.deep(this.host.seen()).play(s, this.host.pace()); return new Promise((ok) => setTimeout(ok, ms)); } if (this.host.seen().place === 'town') { const v = this.host.seen(); if (this.host.motion.calm || s.what === 'open') return null; const ms = this.brawl.play(s, { ...v.you, face: this.stride.face }, v.guards, this.host.pace()); return new Promise((ok) => setTimeout(ok, ms)); } const f = this.fray; if (!f || this.host.motion.calm || (!f.live && s.what !== 'open')) return null; if (!f.live) { const v = this.host.seen(); if (!v.fight) return null; this.opens(v, f); } return new Promise((ok) => setTimeout(ok, f.play(s, Math.min(1.6, this.host.pace())))); }
  private inTown(v: Seen, m: Motion, dt: number, blank: number) {
    if (this.fallen) this.fallen.t += dt; this.rung = !v.alarm ? null : this.rung === null ? 0 : this.rung + dt; const down = (this.fallen?.t ?? 0) > 0.4;
    const air = (this.street ??= this.made(new Outdoors(0x1c5a2c))); this.dusk = m.calm ? (v.alarm ? 1 : 0) : towards(this.dusk, v.alarm ? 1 : 0, dt * 2.2); air.weather(1 - 0.12 * this.dusk, [1, 1 - 0.2 * this.dusk, 1 - 0.02 * this.dusk]); let fresh = false; if (this.town?.id !== v.which) { if (this.town) air.scene.remove(this.town.group); this.town = new Town3D(v.which, air); air.scene.add(this.town.group); fresh = true; } const g = this.stride, w = this.canvas.width, h = this.canvas.height, jump = fresh || Math.hypot(v.you.x - g.x, v.you.y - g.y) > 2.7, pace = PACE.town * this.host.pace(); g.run(dt, m.calm ? 1e4 : pace, this.rules); if (!m.calm) air.time.value += dt;
    const x = g.x + 1, z = g.y + 1.35; if (jump) this.came = [x, z]; { const [cx, cz] = this.came, far = 1 - ease(0, 6, Math.hypot(x - cx, z - cz)), ox = 40 - cx, oz = 20 - cz, l = Math.hypot(ox, oz) || 1; air.follow(x, 0, z, w, h, dt, { calm: m.calm, jump, shift: [(ox / l) * 3.4 * far, 0, (oz / l) * 1.6 * far] }); } const b = this.brawl, landed = b.run(dt, this.host.pace()), all = this.town.update(v, { dt, calm: m.calm, pace, jump, brawl: b, at: [x, g.y + 1], alarm: this.rung, closing: ease(0, 0.45, this.fallen?.t ?? 0) }), [bx, bz] = b.off(-1), extra = all.push(...this.guardians(v, dt, m.calm)), sparks = (void extra, this.sparks ??= (() => { const q = new Motes(); air.scene.add(q.mesh); return q; })()); if (landed && b.act?.hit) { const a = b.act, at = new T.Vector3(x + a.dx * (a.mine ? 1 : 0) + Math.sign(a.dx) * 0.5 * (a.mine ? 1 : 0), 1.1, z + a.dy * (a.mine ? 1 : 0)); sparks.burst(at, 18, a.mine ? [1.4, 1.05, 0.5] : [1.3, 0.24, 0.1], { speed: 3, size: 2 }); } sparks.run(dt, air.k); { const h = b.hand, c = h && weapon(h.with, h.turn); if (h && c) all.push({ name: 'pixie', card: c, x: x + bx, y: 0, z: z + bz + 0.3, flip: h.left, off: [(h.turn > 4 ? 1 : h.turn > 1 ? 9 : 12) * (h.left ? -1 : 1), (h.turn > 4 ? 34 : h.turn > 1 ? 29 : 21) - HALF], noShade: true }); } all.push({ ...posed(heroIn(this.host.state()), b.act?.mine ? (Math.abs(b.act.dx) > Math.abs(b.act.dy) ? (b.act.dx > 0 ? 1 : 3) : b.act.dy > 0 ? 2 : 0) : g.face, g.moving && !m.calm ? g.gone : null), x: x + bx, y: 0, z: z + bz, ...(down ? { name: posed(heroIn(this.host.state()), 1, null).name, lies: true } : {}), wash: b.red * 0.55, tint: [1.3, 0.12, 0.06], hidden: down ? 0 : this.veil(this.town.hides(x, z), dt) }); air.cast.show(all, air.k, air.unit, 0.96, w, h);
    this.gl.setRenderTarget(this.lens.target); this.gl.clear(); this.gl.render(air.scene, air.eye); this.lens.print(this.gl, air.eye, DAY, blank, 0, [0, 0, 0]);
  }
  /** Somebody of the story comes into the picture, and stays until the hero walks on: the Guardians, behind the healer of Eagle Hollow. */ private guests: { id: string; t: number; x: number; y: number; at: [number, number][] | null; off: number } | null = null;
  scene(id: string) { const y = this.host.seen().you; if (id === 'guardians') this.guests = { id, t: 0, x: y.x, y: y.y, at: null, off: 0 }; }
  private guardians(v: Seen, dt: number, calm: boolean): Standing[] { const g = this.guests; if (!g || v.place !== 'town') return []; if (v.you.x !== g.x || v.you.y !== g.y) g.off += dt * 2.6; if (g.off >= 1 || (calm && g.off)) { this.guests = null; return []; } g.t += dt; const X = g.x + 1, Z = g.y + 1.35, room = (g.at ??= Town3D.about(v, g.x, g.y)); return room.map(([x, z], i) => { const k = calm ? 1 : clamp((g.t - i * 0.35) * 1.6) * (1 - g.off), dx = X - x, dz = Z - z, face = (Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz > 0 ? 2 : 0) as Dir; return { ...posed('guardian-of-the-scroll', face, null), x, y: 0, z, left: k, wash: (1 - k) * 0.7, tint: [0.7, 1.7, 1.6] as const }; }); }
  /** Seconds since the alarm went up here, or none. */ private rung: number | null = null; private dusk = 0; private gloom = 0;
  private beenTo = new Set<number>(); private held: { canvas: HTMLCanvasElement; age: number } | null = null; private wantsHold = false;
  /** Into the picture of a display. When it fills the view it is kept over the page, and what it leads to comes out from behind it. */
  into(d: number): Promise<void> | null { const q = this.museum; if (!q || this.host.motion.calm) return null; q.takes = this.beenTo.has(d) ? 0.42 : 1; this.beenTo.add(d); return new Promise((ok) => setTimeout(() => { this.wantsHold = true; const wait = () => (this.wantsHold ? setTimeout(wait, 8) : ok()); wait(); }, q.takes * 1000)); }
  private hold() { this.wantsHold = false; this.held?.canvas.remove(); const c = document.createElement('canvas'); c.id = 'through'; c.width = this.canvas.width; c.height = this.canvas.height; c.style.width = this.canvas.style.width; c.style.height = this.canvas.style.height; c.getContext('2d')!.drawImage(this.canvas, 0, 0); this.canvas.after(c); this.held = { canvas: c, age: 0 }; }
  /** Where he came into the town: until he has walked on from there the camera looks a little further in. */ private came: [number, number] = [0, 0];
  private brawl = new Brawl(); private sparks: Motes | null = null;
  private veiled = 0; /** His outline comes and goes in a moment, so that it never flickers at an edge. */
  private veil(is: boolean, dt: number) { return (this.veiled = towards(this.veiled, is ? 1 : 0, dt * 7)); }
  /** Through the shaft between two levels, or into a dungeon and out of it. */
  travels(how: Passage, swap: () => void): Promise<void> | null { const v = this.host.seen(); if (v.place !== 'dungeon' || this.host.motion.calm) return null; this.halt(); return this.deep(v).travels(how, v, swap); }
  /** A chest or a box goes open before him. */
  opened(e: { what: number; holds: string; kind: number }): number { const v = this.host.seen(); return v.place === 'dungeon' && !this.host.motion.calm ? this.deep(v).opens_(e, v) : 0; }
  /** He goes down: guards close in on him, or he falls where he stands. */ private fallen: { t: number; how: 'died' | 'unconscious' } | null = null; /** The light of the Ancients on the ground about whoever has woken, going out. */ private grace = 0;
  falls(how: 'died' | 'unconscious'): Promise<void> | null { this.halt(); if (this.host.motion.calm) return Promise.resolve(); this.fallen = { t: 0, how }; return new Promise((ok) => setTimeout(ok, this.host.seen().place === 'dungeon' ? 620 : 760)); }
  wakes(where: 'here' | 'museum' | 'jail') { const died = this.fallen?.how === 'died'; this.fallen = null; if (where !== 'jail' && died && !this.host.motion.calm) this.grace = 1; }
  /** A small copy of the picture, for the list of saved games. */
  snap(): string { if (!this.pic || performance.now() - this.picAt > 1500) { this.wantsPic = true; if (!this.pic) this.draw(performance.now(), 0); } return this.pic ?? ''; }
  private snapNow() { this.wantsPic = false; const c = document.createElement('canvas'); c.width = 184; c.height = 136; const g = c.getContext('2d')!, s = this.canvas, k = Math.max(c.width / s.width, c.height / s.height), w = c.width / k, h = c.height / k; try { g.drawImage(s, (s.width - w) / 2, (s.height - h) / 2, w, h, 0, 0, c.width, c.height); this.pic = c.toDataURL('image/webp', 0.8); } catch { /* no picture then */ } this.picAt = performance.now(); }
  /** What this machine makes of it, for whoever measures. */
  told() { const i = this.gl.info; return { beat: this.beat, step: LEVELS.length - this.level, of: LEVELS.length, calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures, size: [this.canvas.width, this.canvas.height] }; }
}
/** A creature of the sea that nobody has drawn is its card of 1987, a third of it under water. */
const AWASH = { sunk: 0.34, off: [0, -8] as const, noShade: true };
let ring: { map: T.Texture; w: number; h: number } | null = null;
function foam() { if (ring) return ring; const w = 32, h = 7, px = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = (x - 15.5) / 15, b = (y - 3) / 3.2, r = Math.hypot(a, b), k = hash(x, y, 96); if (r < 1 && r > 0.62 && b > -0.5 && k > 0.35) px.set(k > 0.6 ? [235, 250, 255, 255] : [120, 170, 235, 255], (y * w + x) * 4); } return (ring = { map: dotted(new T.DataTexture(px, w, h, T.RGBAFormat)), w, h }); }
/** Where somebody met stands, from the hero. */
const spot = (from: Dir): [number, number] => ([[0, -3], [3.1, -0.2], [0, 2.6], [-3.1, -0.2]] as [number, number][])[from];
/** The ways a stick leans: one, or two for a slant. Below ground always one. */
export function leaning(dx: number, dy: number, slants: boolean): Dir[] { const a = Math.abs(dx), b = Math.abs(dy), across: Dir = dx > 0 ? 1 : 3, along: Dir = dy > 0 ? 2 : 0; if (!slants || Math.min(a, b) < Math.max(a, b) * 0.42) return [a > b ? across : along]; return a > b ? [across, along] : [along, across]; }
