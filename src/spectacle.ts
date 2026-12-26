// How a fight looks. The rules settle a round at once (src/game.ts); this file plays it out: who swings, who flinches,
// where the camera goes and what each spell does to the light. It never changes the outcome.
//
// Times are in stage milliseconds. The stage clock runs faster when the player presses on, and all but stops for an instant
// when something lands. Places on the stage are in tiles from its middle: x to the right, z towards the camera, y up.
import type { Boss, Event, Fight } from './game.ts';
import type { Effects, RGB, Shape } from './fx3d.ts';
import type { Cam, Figure3D, Mood } from './world3d.ts';

type Sheet = Figure3D['img'];
export type Pace = 'full' | 'quick' | 'plain';
export type Outcome = 'on' | 'won' | 'fled' | 'dead' | 'parted';
/** Moments worth a sound. `power` is 0 to 1. */
export type Cue = 'meet' | 'boss' | 'swing' | 'shoot' | 'hit' | 'bighit' | 'miss' | 'foe' | 'hurt' | 'dodge' | 'fall' | 'bossfall' | 'win' | 'coins' | 'flee' | 'dead' | 'missile' | 'missilehit' | 'fireball' | 'explosion' | 'whine' | 'timesap' | 'thaw' | 'fizzle' | 'backfire' | 'mend' | 'roar' | 'zap' | 'throw' | 'splash';
export interface Layout {
  sx: number; sy: number; wide: number; hero: number; foe: number; // the stage's square, its width, and the size of the figures
  set: Mood['set']; place: (i: number) => [number, number]; floor: (x: number, z: number) => number; aim: (x: number, y: number, z: number) => [number, number];
  heroSheet: Sheet; fists?: Sheet; hold: (t: number, front: boolean) => readonly [number, number]; // the hero, his fingers alone, and where his hand is on each picture of him: the near one, or the one he puts forward to strike
  sheet: (name: 'isle' | 'town' | 'castle') => Sheet; tall: number; // tall: height of the picture over its width
  guise?: { img: Sheet; t: [number, number]; over: number; burns?: number } | null; // foes from the cast sheet: two poses, and how much bigger the square is than the figure in it
}
interface Actor {
  x: number; z: number; up: number; sx: number; sy: number; spin: number; lean: number; flip: boolean; t: number; tint: RGB; wash: number; shine: number; melt: number; hide: boolean; rim: RGB | null; // reset every picture
  hx: number; hz: number; size: number; seed: number; hp: number; max: number; dead: boolean; gone: boolean; hot: number; bar: number;
}
interface Track { a: number; b: number; fn: (q: number, t: number) => void }
interface Word { text: string; born: number; x: number; y: number; z: number; color: string; big: number; side: number; sub?: string }

// ---- the character of each creature ------------------------------------------------------------------
type Gait = 'stomp' | 'march' | 'slither' | 'hop' | 'scuttle' | 'ooze' | 'float' | 'swarm' | 'sway' | 'surge' | 'flop' | 'whirl' | 'prowl';
type Blow = 'leap' | 'slam' | 'charge' | 'strike' | 'cast' | 'throw' | 'zap' | 'splash' | 'spit' | 'roll' | 'swarm' | 'drill' | 'lash' | 'engulf';
type End = 'fall' | 'splat' | 'scatter' | 'shatter' | 'burn' | 'collapse';
interface Nature { gait: Gait; blow: Blow; end: End; gore: RGB; heavy?: number }
const RED: RGB = [0.9, 0.1, 0.06], GREEN: RGB = [0.3, 0.85, 0.12], GOLD: RGB = [1, 0.72, 0.2], BROWN: RGB = [0.42, 0.22, 0.1], PALE: RGB = [0.85, 0.88, 1], BLUE: RGB = [0.25, 0.55, 1], STONE: RGB = [0.5, 0.48, 0.5], DARK: RGB = [0.42, 0.16, 0.8];
const n = (gait: Gait, blow: Blow, end: End, gore: RGB, heavy = 0): Nature => ({ gait, blow, end, gore, heavy });
const NATURE: Nature[] = [
  n('float', 'cast', 'burn', DARK), n('stomp', 'leap', 'fall', RED), n('hop', 'strike', 'fall', RED), n('stomp', 'slam', 'fall', GREEN, 1), n('march', 'strike', 'fall', RED), n('surge', 'splash', 'splat', PALE), n('flop', 'leap', 'splat', GOLD), n('slither', 'drill', 'fall', BLUE),
  n('scuttle', 'strike', 'shatter', RED), n('stomp', 'slam', 'fall', RED, 1), n('hop', 'leap', 'fall', GREEN), n('prowl', 'charge', 'fall', RED, 1), n('hop', 'leap', 'fall', RED), n('scuttle', 'charge', 'fall', RED), n('slither', 'strike', 'fall', GREEN), n('hop', 'charge', 'fall', RED),
  n('stomp', 'engulf', 'splat', BROWN, 1), n('sway', 'lash', 'shatter', GOLD), n('sway', 'lash', 'collapse', GREEN), n('swarm', 'swarm', 'scatter', GOLD), n('hop', 'leap', 'fall', RED), n('ooze', 'engulf', 'splat', BROWN), n('ooze', 'leap', 'splat', GREEN), n('ooze', 'engulf', 'burn', GOLD),
  n('scuttle', 'leap', 'splat', BROWN), n('slither', 'strike', 'splat', GOLD), n('hop', 'throw', 'collapse', PALE), n('whirl', 'roll', 'shatter', PALE), n('float', 'zap', 'burn', STONE), n('whirl', 'roll', 'splat', RED), n('scuttle', 'spit', 'splat', GREEN), n('slither', 'strike', 'fall', RED),
  n('float', 'charge', 'fall', BLUE), n('prowl', 'strike', 'burn', GREEN), n('scuttle', 'strike', 'shatter', RED), n('prowl', 'charge', 'fall', RED, 1), n('slither', 'spit', 'fall', GREEN), n('stomp', 'slam', 'fall', RED), n('ooze', 'engulf', 'splat', BROWN), n('slither', 'strike', 'fall', GREEN),
  n('surge', 'splash', 'splat', BLUE), n('stomp', 'slam', 'fall', GREEN, 1), n('float', 'cast', 'burn', DARK),
];
const GLOW: Record<NonNullable<Boss['glow']>, RGB> = { ember: [1.6, 0.5, 0.1], shadow: [0.75, 0.2, 1.6], frost: [0.35, 0.8, 1.8], venom: [0.4, 1.5, 0.2], gold: [1.7, 1.1, 0.3] };
// weapons, in the order of WEAPONS in rules.ts: how each is used and how long it is beside the hero
type Swing = 'slash' | 'smash' | 'thrust' | 'shot';
export const ARMS: readonly (readonly [Swing, number])[] = [['thrust', 0.42], ['smash', 0.6], ['slash', 0.55], ['smash', 0.95], ['smash', 0.6], ['thrust', 0.72], ['slash', 0.75], ['slash', 1.05], ['slash', 0.72], ['thrust', 1.1], ['thrust', 1.25], ['shot', 0.75], ['slash', 0.76], ['shot', 0.6]];

// how each is held: where along it the hand is (across from its middle, up from its foot), and how it leans at rest, forward being less than 0
const GRIP = (k: number): readonly [number, number] => (k === 11 ? [0.16, 0.5] : k === 13 ? [0, 0.3] : [3, 7, 9, 10].includes(k) ? [0, 0.32] : [0, 0.12]), REST = (k: number) => (k === 11 ? 0 : [3, 7, 9, 10].includes(k) ? -0.7 : -0.95);

const TAU = Math.PI * 2, clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (q: number) => q * q * (3 - 2 * q), out = (q: number) => 1 - (1 - q) ** 3, arc = (q: number) => Math.sin(clamp(q) * Math.PI), wide = (k: number) => (Math.random() - 0.5) * 2 * k, any = <X>(a: readonly X[]) => a[(Math.random() * a.length) | 0];
/** Up between a and b, held, and down between c and d. */
const hold = (q: number, a: number, b: number, c: number, d: number) => (q < a || q > d ? 0 : q < b ? ease((q - a) / (b - a)) : q < c ? 1 : 1 - ease((q - c) / (d - c)));
const mixed = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];

export class Spectacle {
  /** Set by the page: called at each moment worth a sound. */
  cue: (c: Cue, power: number) => void = () => {};
  /** Set by the page: something landed, so the figures in the panel may change. */
  landed: () => void = () => {};
  pace: Pace = 'full'; brisk = false; /** Fighting on alone: one blow at a time, from a camera that keeps still. */ private steady = 0; hp = 0; private most = 1; private heroBar = 0; fight: Fight | null = null; outcome: Outcome = 'on'; target = 0;
  private t = 0; private last = 0; private stop = 0; private slow = 1; private slowTo = 0; private tail = 0; private free = 0; private tracks: Track[] = []; private beats: { at: number; fn: () => void }[] = []; private words: Word[] = [];
  private hero!: Actor; private foes: Actor[] = []; private lay!: Layout; private cam: Cam = { x: 0, y: 0, z: 0, near: 1, pitch: 0, yaw: 0, roll: 0 }; private shake = 0; private flash: [number, number, number] = [0, 0, 0]; private gloom = 0; private red = 0; private owed = 0; private mood: Mood = {}; private warp: { x: number; y: number; z: number; born: number; life: number; k: number } | null = null; private banner: { text: string; sub: string; born: number; life: number; gold?: boolean } | null = null;
  private weapon = 0; private arm = { angle: 0.5, reach: 0, hide: false, front: false }; private frozen = false; private chill = 0; private puff = 0; private cheer = false; private enraged = false; private bossWas = 1; private over = 0; private tell = 0; private skipTo = 0;
  constructor(private fx: Effects, private calm: boolean) {}

  // ---- what the page asks ------------------------------------------------------------------------------
  /** Still playing something out. */
  get busy() { return !!this.fight && this.t < this.tail; }
  get done() { return this.outcome !== 'on' && this.t >= this.over; }
  /** The blow that ended it has landed in the picture. */
  get told() { return this.outcome !== 'on' && this.t >= this.tell; }
  /** The hero is free to swing again without waiting, though the last blow may still be fading. */
  get ready() { return this.t >= this.free; }
  /** Hit points as they stand in the picture, which can be a moment behind the rules. */
  heroHp(real: number) { return Math.max(0, real + (this.fight ? this.owed : 0)); }
  foeHp(i: number, real: number) { return this.fight && this.foes[i] ? Math.max(real, this.foes[i].hp) : real; }
  /** Jump to the end of what is playing. */
  hurry() { this.skipTo = Math.max(this.tail, this.over); }
  end() { this.fight = null; this.fx.clear(); this.tracks = []; this.beats = []; this.words = []; this.owed = 0; this.outcome = 'on'; }

  begin(f: Fight, weapon: number, lay: Layout) {
    this.end(); this.fight = f; this.weapon = weapon; this.lay = lay; this.t = 0; this.last = 0; this.tail = this.free = 0; this.stop = 0; this.slow = 1; this.shake = this.gloom = this.red = 0; this.flash = [0, 0, 0]; this.banner = null; this.warp = null; this.steady = 0; this.most = 0; this.frozen = f.frozen > 0; this.chill = this.frozen ? 1 : 0; this.cheer = this.enraged = false; this.skipTo = 0; this.bossWas = 1; this.over = 0; this.foes = []; this.hero = this.actor(0, 0, 1, 0, 1, 1); this.arm = { angle: REST(weapon), reach: 0, hide: false, front: false };
    this.foes = f.foes.map((q, i) => { const a = this.actor(0, 0, 1, i + 1, q.hp, q.max); a.dead = a.gone = q.hp <= 0; return a; }); this.place(lay);
    if (this.calm || this.pace === 'plain') return;
    const boss = f.boss; this.at(0, () => this.cue(boss ? 'boss' : 'meet', boss ? 1 : 0.4));
    if (boss) { this.entrance(boss); return; }
    // walk on: the camera settles while they come at you
    const long = this.pace === 'quick' ? 260 : 460; this.track(0, long + 120, (q) => { const k = 1 - out(q); this.cam.near += k * 0.35; this.cam.pitch += k * 0.22; this.cam.yaw += k * 0.16; });
    this.track(0, long, (q) => { const k = 1 - out(q); this.hero.x -= k * 1.1; this.hero.t = q < 0.85 ? this.stride(q * 3) : 3; });
    this.foes.forEach((a, i) => { const g = NATURE[f.monster]?.gait ?? 'prowl', from = i * 60; if (a.gone) return; this.track(from, long, (q) => { const k = 1 - out(q); if (g === 'float' || g === 'swarm') { a.up += k * 1.6; a.x += k * 0.6; } else if (g === 'slither' || g === 'ooze' || g === 'surge') { a.x += k * 1.4; a.sy *= 1 - k * 0.5; } else { a.x += k * 1.2; a.up += arc((q * 2) % 1) * 0.16 * (1 - q); } a.t = q < 0.75 ? 1 : 0; }); this.at(from + long, () => { this.dust(a, 5); if (NATURE[f.monster]?.heavy) this.jolt(0.35); }); });
    if (f.stranger) return; this.free = 0; this.tail = long + 60;
  }

  /** Play a round the rules have just settled. */
  round(events: readonly Event[], result: Outcome) {
    const f = this.fight; if (!f) return; const gold = events.find((e) => e.e === 'win'), start = Math.max(this.t, Math.min(this.free, this.tail)); let at = start, live = false; if (this.skipTo > start) this.skipTo = start; const plain = this.calm || this.pace === 'plain';
    for (const e of events) if (e.e === 'hurt') this.owed += e.amount;
    const list = events.filter((e) => ['hitFoe', 'missFoe', 'spellFoe', 'aura', 'hurt', 'foeMiss', 'fizzle', 'backfire', 'mend'].includes(e.e)); const rage = !!f.boss && !this.enraged && f.foes[0].hp > 0 && f.foes[0].hp < this.foes[0].max / 2; let spell = -1, killed = 0, last = at;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.e === 'spellFoe') { spell = e.spell; const next = list[i + 1], hit = next?.e === 'hitFoe' ? next.amount : 0; if (hit) i++; at = this.bolt(at, e.i, spell, hit); last = at; live = true; if (hit) killed += this.fells(e.i) ? 1 : 0; }
      else if (e.e === 'aura') {
        if (e.spell === 2) { const all: [number, number][] = []; while (list[i + 1]?.e === 'hitFoe') { const q = list[++i] as { i: number; amount: number }; all.push([q.i, q.amount]); } at = this.whine(at, all); killed += all.length; } else at = this.timesap(at, false); last = at; live = true;
      } else if (e.e === 'backfire') { at = this.timesap(at, true); live = true; }
      else if (e.e === 'fizzle') { const T = at - 60; this.at(T, () => { this.cue('fizzle', 0.4); const p = this.hand(); this.fx.sparks(16, () => ({ x: p.x + wide(0.1), y: p.y, z: p.z, vx: wide(0.5), vy: 0.4 + Math.random() * 0.5, drag: 1.5, life: 0.7, c0: [0.3, 0.3, 0.34], c1: [0.16, 0.16, 0.18], s0: 0.07, s1: 0.22, solid: 0.8, round: 1 })); }); }
      else if (e.e === 'mend') { at = this.mend(at, e.amount); live = true; }
      else if (e.e === 'hitFoe') { at = this.strike(at, e.i, e.amount, e.blows); last = at; live = true; if (this.fells(e.i)) killed++; }
      else if (e.e === 'missFoe') { at = this.strike(at, e.i, 0); last = at; live = true; }
      else if (e.e === 'hurt' || e.e === 'foeMiss') { // the foes answer, one after another
        const k = e.by, amount = e.e === 'hurt' ? e.amount : 0; if (k === undefined) { this.at(at, () => { this.owed -= amount; this.landed(); if (amount) this.word(`-${amount}`, this.hero, '#ff8a6b', 0.4); }); continue; }
        const answer = list.filter((q) => (q.e === 'hurt' || q.e === 'foeMiss') && q.by !== undefined).length; const alone = this.brisk && !plain; at += live ? (plain ? 90 : rage ? 860 : alone ? (killed ? 640 : 430) : 230) : 0; live = false; last = this.answer(at, k, amount, e.e === 'hurt' ? e.blows : undefined); at += answer > 2 ? 300 : 340;
      }
    }
    this.free = Math.max(start, last) + (plain ? 20 : this.brisk ? 360 : 60); this.tail = Math.max(this.tail, last + 260); if (result === 'on') return;
    this.outcome = result; const T = (this.tell = Math.max(last, start));
    if (result === 'won') this.victory(T, gold?.e === 'win' ? gold.gold : 0); else if (result === 'fled') this.flight(T); else if (result === 'dead') this.death(T); else { this.over = this.tail = T + 40; } void killed;
  }

  // ---- clockwork ---------------------------------------------------------------------------------------
  private at(t: number, fn: () => void) { this.beats.push({ at: Math.max(t, this.t), fn }); }
  private track(from: number, long: number, fn: Track['fn']) { this.tracks.push({ a: from, b: from + long, fn }); }
  private actor(hx: number, hz: number, size: number, seed: number, hp: number, max: number): Actor { return { x: 0, z: 0, up: 0, sx: 1, sy: 1, spin: 0, lean: 0, flip: false, t: 0, tint: [1, 1, 1], wash: 0, shine: 0, melt: 0, hide: false, rim: null, hx, hz, size, seed, hp, max, dead: false, gone: false, hot: 0, bar: hp }; }
  private fells(i: number) { const q = this.fight!.foes[i]; return q.hp <= 0; }
  /** Hold everything still for an instant, the oldest trick there is for making a blow feel heavy. */
  private hitch(ms: number) { if (!this.calm && this.pace !== 'plain') this.stop = Math.max(this.stop, ms * (this.pace === 'quick' || this.brisk ? 0.5 : 1)); }
  private jolt(k: number) { if (this.brisk && this.outcome === 'on') k *= 0.3; if (!this.calm) this.shake = Math.max(this.shake, k); }
  private light(c: RGB, k: number) { if (this.calm) k *= 0.25; this.flash = [this.flash[0] + c[0] * k, this.flash[1] + c[1] * k, this.flash[2] + c[2] * k]; }
  private stride(q: number) { return [0, 1, 2, 1][Math.floor(q * 4) % 4]; }
  private word(text: string, a: Actor, color: string, big: number, blows = 1) { const p = this.spot(a, 0, 0.95), one = this.brisk; if (one) this.words = []; this.words.push({ text, sub: blows > 1 ? `${blows} hits` : undefined, born: this.t, x: p.x + (one ? 0 : wide(0.12)), y: p.y, z: p.z, color, big: one ? Math.max(0.5, big * 0.8) : big, side: one ? 0 : wide(1) }); }
  /** A point on an actor: u across from its middle and v up from its foot, as parts of its size. */
  private spot(a: Actor, u: number, v: number) { const l = this.lay, x = l.sx + 0.5 + a.hx + a.x + u * a.size, z = l.sy + 0.78 + a.hz + a.z, V = v * a.size; return { x, y: l.floor(x, z) + a.up + V * 0.93, z: z - V * 0.4 + 0.02 }; }
  private hand() { return this.spot(this.hero, 0.3, 0.45); }
  private ground(a: Actor, up = 0.03) { const p = this.spot(a, 0, 0); return { x: p.x, y: p.y - a.up + up, z: p.z }; }

  // ---- sparks and dust ---------------------------------------------------------------------------------
  private soil(): RGB { const s = this.fight?.set, t = this.fight?.terrain ?? 1; return s === 'tomb' ? [0.3, 0.36, 0.4] : s === 'throne' ? [0.3, 0.18, 0.22] : s === 'dungeon' ? [0.36, 0.28, 0.22] : t === 0 ? [0.62, 0.8, 0.9] : t === 3 ? [0.22, 0.26, 0.12] : t === 4 ? [0.46, 0.43, 0.42] : [0.44, 0.36, 0.2]; }
  private dust(a: Actor, k: number, push = 0) { if (this.calm) return; const p = this.ground(a), c = this.soil(); this.fx.sparks(k, () => ({ x: p.x + wide(a.size * 0.3), y: p.y + 0.04, z: p.z + wide(0.08), vx: wide(0.9) + push, vy: 0.25 + Math.random() * 0.6, vz: wide(0.3), drag: 2.4, g: 0.7, life: 0.45 + Math.random() * 0.35, c0: mixed(c, 0.32), c1: mixed(c, 0.24), s0: 0.08 + Math.random() * 0.06, s1: 0.26, solid: 0.42, round: 1 })); }
  private burst(p: { x: number; y: number; z: number }, k: number, c: RGB, speed: number, more: Partial<{ g: number; life: number; size: number; solid: number; up: number; dir: number }> = {}) {
    if (this.calm) return; const { g = 5, life = 0.45, size = 0.07, solid = 0, up = 0.6, dir = 0 } = more, floor = this.lay.floor(p.x, p.z) + 0.03;
    this.fx.sparks(k, () => { const a = Math.random() * TAU, v = speed * (0.3 + Math.random() * 0.8); return { x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * v + dir, vy: Math.sin(a) * v * 0.8 + up, vz: wide(v * 0.4), g, life: life * (0.6 + Math.random() * 0.8), c0: solid ? c : mixed(c, 2.2), c1: solid ? mixed(c, 0.7) : mixed(c, 0.5), s0: size * (0.6 + Math.random() * 0.9), s1: solid ? size * 0.5 : 0, solid, bounce: 0.35, floor, drag: 0.6 }; });
  }

  // ---- the hero strikes --------------------------------------------------------------------------------
  private strike(t0: number, i: number, amount: number, blows = 1): number {
    const foe = this.foes[i], h = this.hero, [way] = ARMS[this.weapon], plain = this.calm || this.pace === 'plain', dead = this.fells(i), big = (amount >= foe.max * 0.28 && !this.brisk) || dead, hot = this.fight!.foes.every((q) => q.hp <= 0) && dead; if (!foe) return t0;
    if (plain) { this.at(t0 + 60, () => this.land(i, amount, dead, big, 0, false, blows)); return t0 + 60; }
    if (way === 'shot') {
      const hit = t0 + 300; this.track(t0, 420, (q) => { this.arm.front = q < 0.8; h.t = q < 0.8 ? 0 : 3; h.lean -= hold(q, 0, 0.35, 0.5, 0.8) * 0.08; h.x -= hold(q, 0.5, 0.55, 0.6, 1) * 0.08; this.arm.angle = this.weapon === 11 ? 0 : REST(this.weapon) + (-Math.PI / 2 - REST(this.weapon)) * hold(q, 0, 0.25, 0.75, 1); });
      this.at(t0 + 180, () => { this.cue('shoot', 0.5); const from = this.spot(h, 0.25, 0.36), to = this.spot(foe, 0, 0.5); to.y += amount ? 0 : 0.35; const dx = to.x - from.x, dy = to.y - from.y, spin = Math.atan2(dy, dx); this.fx.shape({ kind: 'streak', ...from, size: 0.34, wide: 1.6, life: 135, color: [2.4, 2, 1.3], spin, move: (q, s) => { const k = amount ? q : q * 1.5; s.x = from.x + dx * k; s.y = from.y + dy * k + arc(q) * 0.05; s.z = from.z + (to.z - from.z) * k; } }); }); this.at(hit, () => this.land(i, amount, dead, big, 1, false, blows)); if (hot) this.close(hit, foe); return hit;
    }
    const hit = t0 + 205, reach = ARMS[this.weapon][1] * h.size * 0.55, gap = (foe.size + h.size) * 0.3 + reach * 0.6, dx = foe.hx - h.hx - gap, dz = foe.hz - h.hz + 0.1;
    this.track(t0, 470, (q, t) => { // back on the heels, across in a bound, and home again
      const s = t - t0, k = s < 90 ? 0 : s < 200 ? out((s - 90) / 110) : s < 275 ? 1 : 1 - ease(clamp((s - 275) / 190)), wind = hold(s, 0, 80, 95, 130), blow = clamp((s - 150) / 80), back = clamp((s - 270) / 180);
      h.x += dx * k - wind * 0.14; h.z += dz * k; h.up += (s < 200 ? arc((s - 90) / 110) * 0.22 : arc((s - 275) / 190) * 0.16) * (s > 90 && (s < 200 || s > 275) ? 1 : 0); h.sx *= 1 + wind * 0.08; h.sy *= 1 - wind * 0.1; h.lean += (s < 90 ? -wind * 0.14 : k * 0.16) * (s > 275 ? 0.4 : 1); this.arm.front = s >= 90 && back < 1; h.t = s < 90 ? 1 : back < 1 ? 0 : 3; h.flip = false;
      const A = this.arm, R = REST(this.weapon), up = way === 'smash' ? 0.45 : 0.7, low = -2.05;
      if (way === 'thrust') { A.angle = R + (-1.5 - R) * hold(s, 40, 120, 300, 440); A.reach = -wind * 0.16 + (s > 150 && s < 280 ? arc((s - 150) / 130) * 0.3 : 0); } else A.angle = s < 150 ? R + (up - R) * ease(clamp(s / 90)) : up + (low - up) * out(blow) + (R - low) * ease(back);
    });
    this.at(t0 + 90, () => this.dust(h, 5, -0.6)); this.at(t0 + 150, () => { this.cue('swing', big ? 0.8 : 0.5); const p = this.spot(h, 0.42, 0.52), c: RGB = big && amount ? [2.6, 1.9, 0.9] : [1.5, 1.6, 1.8], s = h.size * (0.55 + ARMS[this.weapon][1] * 0.45); if (way === 'thrust') this.fx.shape({ kind: 'streak', x: p.x + 0.3, y: p.y, z: p.z, size: 0.2, wide: 4.2 * s, life: 190, color: c }); else this.fx.shape({ kind: 'slash', ...p, size: s, life: 260, color: c, spin: way === 'smash' ? -0.35 : 0.15, move: (_q, o) => { const w = this.spot(h, 0.42, 0.52); o.x = w.x; o.y = w.y; o.z = w.z; } }); });
    this.at(hit, () => this.land(i, amount, dead, big, 1, false, blows)); if (hot || big) this.close(hit, foe, hot ? 1 : 0.5); return hit;
  }
  /** Push the camera in on something as a blow lands. */
  private close(t: number, a: Actor, k = 1) { if (this.calm || this.pace === 'plain') return; const mid = () => a.hx * 0.55 + a.x * 0.3; this.track(t - 90, k > 0.7 ? 760 : 380, (q) => { const e = hold(q, 0, 0.16, k > 0.7 ? 0.55 : 0.4, 1) * k; this.cam.near -= e * 0.3; this.cam.x += (mid() + (this.fight!.foes.length > 1 ? 0 : -0.1)) * e; this.cam.yaw -= e * 0.13; this.cam.pitch -= e * 0.09; this.cam.y += e * 0.12; }); }
  /** The blow arrives. */
  private land(i: number, amount: number, dead: boolean, big: boolean, force: number, spell = false, blows = 1) {
    const a = this.foes[i], T = this.t, nature = NATURE[this.fight!.monster] ?? NATURE[1], p = this.spot(a, -0.12, 0.5);
    if (!amount) { this.cue('miss', 0.3); this.word('miss', a, '#f7e9da', 0.15); if (force) { this.track(T, 300, (q) => { a.x += arc(q) * 0.3; a.lean += arc(q) * 0.16; a.up += arc(q) * 0.08; }); this.dust(a, 3, 0.4); } return; }
    const lit = !!this.lay.set, share = clamp(amount / a.max * 1.6 + 0.15), boss = !!this.fight!.boss, heavy = nature.heavy || boss ? 0.55 : 1; a.hp = Math.max(dead ? 0 : 1, a.hp - amount); a.hot = T; this.cue(big ? 'bighit' : 'hit', share); this.landed();
    this.word(String(amount), a, big ? '#ffb52e' : '#ffe08a', big ? 1 : share * 0.6, blows); this.hitch(big ? 85 : 38); this.jolt((big ? 0.8 : 0.32) * (0.5 + force * 0.5));
    if (!spell) { this.fx.shape({ kind: 'star', ...p, size: a.size * (big ? 0.62 : 0.4), life: big ? 240 : 170, color: big ? [1.5, 0.95, 0.3] : [1.1, 0.85, 0.5] }); this.fx.flare({ ...p, z: p.z + 0.6, color: [1, 0.75, 0.4], power: big ? 3 : 1.5, life: 240 }); this.burst(p, big ? 26 : 12, [1, 0.7, 0.3], big ? 3.4 : 2.3, { dir: 1.2 }); }
    this.burst(p, big ? 18 : 7, nature.gore, big ? 2.4 : 1.7, { solid: 1, size: 0.075, life: 0.6, g: 7, dir: 0.8, up: 1.1 });
    this.track(T, 340, (q) => { const k = (q < 0.18 ? q / 0.18 : 1 - out((q - 0.18) / 0.82)) * heavy * (0.5 + share * 0.6); a.x += k * 0.42; a.spin -= k * 0.2; a.sx *= 1 - k * 0.12; a.sy *= 1 + k * 0.06; a.lean += k * 0.12; if (q < 0.3) a.t = 1; });
    if (this.calm) { this.track(T, 180, (q) => { a.tint = [1, 0.9, 0.75]; a.wash = Math.max(a.wash, (1 - q) * 0.5); }); } else this.track(T, 110, () => { a.tint = lit ? [0.42, 0.37, 0.3] : [0.7, 0.62, 0.5]; a.wash = 0.75; });
    if (dead) this.fall(i, spell); else if (boss && !this.enraged && a.hp < a.max / 2) { this.enraged = true; this.at(T + 260, () => this.roar(a)); this.free = Math.max(this.free, T + 700); }
  }

  // ---- how they end ------------------------------------------------------------------------------------
  private fall(i: number, spell = false) {
    const a = this.foes[i], T = this.t, f = this.fight!, nature = NATURE[f.monster] ?? NATURE[1]; a.dead = true; if (f.boss) { this.ruin(a); return; }
    const last = f.foes.every((q) => q.hp <= 0), end = spell && nature.end === 'fall' ? 'burn' : nature.end, go = end === 'fall' || end === 'burn' ? 640 : end === 'scatter' ? 420 : 380; this.cue('fall', last ? 0.9 : 0.6); if (last && !this.calm && this.pace === 'full' && !this.brisk) { this.slow = 0.36; this.slowTo = T + 130; }
    if (this.calm || this.pace === 'plain') { this.track(T, 420, (q) => { a.melt = q; }); this.at(T + 420, () => { a.gone = true; }); return; }
    if (end === 'fall' || end === 'burn') this.track(T, go, (q) => { const k = clamp(q / 0.45), e = k * k; a.x += out(k) * 0.42; a.up += arc(k) * 0.3; if (end === 'fall') { a.spin -= e * 1.35; } else { a.up += q * 0.18; a.sy *= 1 + q * 0.12; } a.t = 1; a.melt = clamp((q - (end === 'burn' ? 0.1 : 0.42)) / 0.55) * 1.02; });
    else if (end === 'splat') this.track(T, go, (q) => { const k = out(clamp(q / 0.6)); a.sx *= 1 + k * 0.7; a.sy *= Math.max(0.05, 1 - k * 0.95); a.melt = clamp((q - 0.45) / 0.5); a.tint = nature.gore; a.wash = k * 0.45; });
    else if (end === 'collapse') this.track(T, go, (q) => { a.sy *= Math.max(0.04, 1 - q * q); a.x += wide(0.02); a.melt = q * 0.8; });
    else this.track(T, go, (q) => { a.sx *= 1 + q * 0.5; a.sy *= 1 + q * 0.4; a.melt = clamp(q * 1.6); });
    const p = this.spot(a, 0, 0.45); if (end === 'splat') { this.burst(p, 46, nature.gore, 3.2, { solid: 1, size: 0.11, life: 0.85, g: 8, up: 1.8 }); this.fx.shape({ kind: 'ring', ...this.ground(a), size: a.size, life: 420, color: nature.gore, lie: 'ground' }); if (nature.gore === PALE || nature.gore === BLUE) this.cue('splash', 0.6); }
    if (end === 'shatter') { this.burst(p, 40, nature.gore, 4, { solid: 0.9, size: 0.12, life: 0.9, g: 7, up: 1.6 }); this.fx.shape({ kind: 'star', ...p, size: a.size * 0.8, life: 220, color: mixed(nature.gore, 1.6) }); }
    if (end === 'collapse') this.burst(p, 40, nature.gore, 1.4, { solid: 1, size: 0.1, life: 1, g: 6, up: 0.6 });
    if (end === 'scatter') this.fx.sparks(60, () => { const w = Math.random() * TAU; return { x: p.x + Math.cos(w) * a.size * 0.3, y: p.y + Math.sin(w) * a.size * 0.3, z: p.z, vx: Math.cos(w) * 3 + 1, vy: Math.sin(w) * 2.4 + 0.8, vz: wide(1), g: -0.6, drag: 1, life: 0.6 + Math.random() * 0.5, c0: any([[0.75, 0.62, 0.12], [0.3, 0.24, 0.08], [0.9, 0.9, 0.8]] as RGB[]), s0: 0.07, s1: 0.05, solid: 1 }; });
    if (end === 'fall') this.at(T + go * 0.45, () => { this.dust(a, 14); this.jolt(nature.heavy ? 0.7 : 0.25); }); if (end === 'fall' || end === 'burn') for (let k = 0; k < 5; k++) this.at(T + go * (0.45 + k * 0.1), () => { const s = this.spot(a, 0, 0.35); this.fx.sparks(7, () => ({ x: s.x + wide(a.size * 0.35), y: s.y + wide(a.size * 0.2), z: s.z, vx: wide(0.3), vy: 0.5 + Math.random() * 0.9, g: -0.4, life: 0.7, c0: [2.6, 1, 0.25], c1: [0.7, 0.08, 0.02], s0: 0.06, s1: 0 })); });
    this.at(T + go, () => { a.gone = true; }); this.tail = Math.max(this.tail, T + go);
  }

  // ---- they strike back --------------------------------------------------------------------------------
  private answer(t0: number, i: number, amount: number, blows = 1): number {
    const a = this.foes[i], h = this.hero, f = this.fight!, nature = NATURE[f.monster] ?? NATURE[1], hurt = () => this.wound(amount, a, nature, blows); if (this.calm || this.pace === 'plain') { this.at(t0 + 40, hurt); return t0 + 40; }
    const dx = h.hx - a.hx + (a.size + h.size) * 0.33, dz = h.hz - a.hz + 0.06, mad = !!f.boss, B = mad && ((this.bossWas = -this.bossWas) > 0 || this.enraged) ? 'slam' : nature.blow, aura = f.boss?.glow ? GLOW[f.boss.glow] : null;
    /** Rush across and back: `hit` is when it lands. */
    const rush = (long: number, high: number, back: number, more: (q: number, k: number) => void = () => {}) => { this.track(t0, long, (q) => { const w = hold(q, 0, 0.18, 0.24, 0.34), k = q < 0.26 ? 0 : q < 0.48 ? ((q - 0.26) / 0.22) ** 1.6 : q < 0.58 ? 1 : 1 - ease((q - 0.58) / 0.42); a.x += dx * k + w * back; a.z += dz * k; a.up += (q < 0.48 ? arc((q - 0.26) / 0.22) : arc((q - 0.58) / 0.42) * 0.5) * high * (q > 0.26 && (q < 0.48 || q > 0.58) ? 1 : 0); a.sx *= 1 + w * 0.1; a.sy *= 1 - w * 0.14; a.t = q > 0.14 && q < 0.66 ? 1 : 0; more(q, k); }); return t0 + long * 0.48; };
    const hand = () => this.spot(a, -0.32, 0.62); this.at(t0, () => this.cue('foe', nature.heavy || mad ? 1 : 0.4)); let hit = t0 + 200;
    if (B === 'slam') { hit = rush(mad ? 620 : 480, mad ? 0.7 : 0.6, 0.16, (q) => { if (q > 0.44 && q < 0.64) { a.sy *= 0.86; a.sx *= 1.12; } }); this.at(hit, () => { const p = this.ground(a); this.jolt(mad ? 1.3 : 0.6); this.dust(a, mad ? 26 : 12); this.fx.shape({ kind: 'ring', ...p, size: a.size * (mad ? 1.9 : 1), life: 460, color: aura ?? [0.9, 0.75, 0.5], lie: 'ground' }); if (mad) { this.fx.shape({ kind: 'scorch', ...p, size: a.size * 0.9, life: 2600, color: [0, 0, 0], lie: 'ground', solid: 0.8 }); if (aura) { this.fx.flare({ ...p, y: p.y + 0.7, color: aura, power: 8, life: 420 }); this.burst({ ...p, y: p.y + 0.15 }, 40, aura, 4, { up: 2.4, life: 0.7 }); } } }); }
    else if (B === 'charge') { hit = rush(430, 0.06, 0.24, (q, k) => { a.lean -= k * 0.12; if (q < 0.2) a.x += Math.sin(q * 90) * 0.03; }); for (let k = 0; k < 4; k++) this.at(t0 + 110 + k * 28, () => this.dust(a, 4, 0.8)); }
    else if (B === 'strike') { hit = rush(330, 0.05, 0.1, (q, k) => { a.sx *= 1 + arc((q - 0.26) / 0.4) * 0.16 * (q > 0.26 && q < 0.66 ? 1 : 0); a.lean -= k * 0.14; }); this.at(hit - 30, () => { const p = this.spot(h, 0.1, 0.5); this.fx.shape({ kind: 'gash', ...p, z: p.z + 0.03, size: 0.55, life: 230, color: aura ?? [2, 1.5, 1.3], spin: -0.7 + wide(0.2) }); if (f.monster !== 4) this.fx.shape({ kind: 'gash', x: p.x + 0.12, y: p.y - 0.05, z: p.z + 0.03, size: 0.5, life: 230, color: aura ?? [2, 1.5, 1.3], spin: -0.75 }); }); }
    else if (B === 'drill') { hit = rush(420, 0.12, 0.2, (_q, k) => { a.spin += Math.sin(this.t / 14) * 0.1 * k; a.sx *= 1 + k * 0.14; }); this.at(hit, () => this.burst(this.spot(h, 0.1, 0.45), 22, [1, 0.55, 0.2], 3.4)); }
    else if (B === 'roll') { hit = rush(470, 0.18, 0.2, (q) => { a.spin += ease(clamp((q - 0.16) / 0.36)) * TAU * 1.5 - ease(clamp((q - 0.58) / 0.42)) * TAU * 1.5; }); if (f.monster === 27) this.at(hit, () => { this.burst(this.spot(h, 0, 0.5), 24, [0.6, 0.85, 1], 3, { size: 0.09 }); this.fx.flare({ ...this.spot(h, 0.3, 0.6), color: [0.5, 0.8, 1], power: 6, life: 260 }); }); }
    else if (B === 'engulf') hit = rush(500, 0.5, 0.05, (q) => { const k = hold(q, 0.38, 0.5, 0.58, 0.72); a.sx *= 1 + k * 0.35; a.sy *= 1 - k * 0.25; });
    else if (B === 'swarm') { hit = rush(480, 0.1, 0.05, (q, k) => { a.sx *= 1 + k * 0.4; a.sy *= 1 + k * 0.2; a.x += Math.sin(q * 40) * 0.05 * k; }); this.at(hit - 60, () => { const p = this.spot(h, 0, 0.5); this.fx.sparks(26, () => ({ x: p.x + wide(0.5), y: p.y + wide(0.45), z: p.z + 0.05, vx: wide(2.4), vy: wide(2.4), life: 0.35, c0: any([[0.8, 0.66, 0.1], [0.22, 0.17, 0.05]] as RGB[]), s0: 0.06, s1: 0.05, solid: 1 })); }); }
    else if (B === 'leap') hit = rush(400, 0.55, 0.12, (q) => { a.spin += hold(q, 0.24, 0.36, 0.44, 0.52) * 0.18; });
    else { // from where they stand
      const long = 460; hit = t0 + 330; this.track(t0, long, (q) => { const w = hold(q, 0, 0.25, 0.4, 0.55), g = hold(q, 0.45, 0.55, 0.65, 1); a.lean += w * 0.12 - g * 0.16; a.x += w * 0.08 - g * 0.12; a.up += w * 0.05; a.t = q > 0.2 && q < 0.9 ? 1 : 0; });
      const from = { v: { x: 0, y: 0, z: 0 } }, fly = (s: Omit<Shape, 'x' | 'y' | 'z' | 'life'>, high: number, trail: (p: { x: number; y: number; z: number }) => void) => this.at(t0 + 190, () => { from.v = hand(); const A = from.v, Z = this.spot(h, 0.05, amount ? 0.5 : 0.95), long = 140; this.fx.shape({ ...s, ...A, life: long, move: (q, o) => { o.x = A.x + (Z.x - A.x) * q; o.y = A.y + (Z.y - A.y) * q + arc(q) * high; o.z = A.z + (Z.z - A.z) * q; trail(o); } }); });
      if (B === 'cast') { const c: RGB = aura ?? [0.9, 0.3, 1.8]; this.at(t0 + 20, () => { this.cue('zap', 0.5); this.fx.shape({ kind: 'circle', ...this.ground(a), size: a.size * 0.7, life: 520, color: c, lie: 'ground' }); const p = hand(); this.fx.flare({ ...p, z: p.z + 0.5, color: c, power: 5, life: 420, steady: true }); }); fly({ kind: 'glow', size: 0.42, color: mixed(c, 1.8) }, 0.15, (p) => { this.fx.sparks(2, () => ({ ...p, vx: wide(0.4), vy: wide(0.4), life: 0.4, c0: mixed(c, 1.6), s0: 0.08, s1: 0 })); }); this.at(hit, () => { const p = this.spot(h, 0.1, 0.5); if (amount) { this.burst(p, 26, c, 2.6, { g: 0 }); this.fx.shape({ kind: 'star', ...p, size: 0.6, life: 230, color: c }); this.fx.flare({ ...p, z: p.z + 0.5, color: c, power: 9, life: 260 }); } }); }
      else if (B === 'throw') { this.at(t0 + 190, () => this.cue('throw', 0.5)); fly({ kind: 'scorch', size: 0.3, color: [0.4, 0.28, 0.17], solid: 1, spin: 0, turn: 9 }, 0.7, (p) => { this.fx.sparks(1, () => ({ ...p, vx: 0, vy: 0, life: 0.05, c0: [0.36, 0.25, 0.15], s0: 0.24, s1: 0.24, solid: 1 })); }); this.at(hit, () => this.burst(this.spot(h, 0.1, amount ? 0.5 : 0.1), 22, [0.4, 0.28, 0.17], 2.6, { solid: 1, size: 0.1, g: 8 })); }
      else if (B === 'spit') { const c: RGB = aura ?? [0.4, 1.2, 0.15]; fly({ kind: 'glow', size: 0.3, color: mixed(c, 1.5) }, 0.35, (p) => { this.fx.sparks(2, () => ({ ...p, vx: wide(0.2), vy: 0, g: 3, life: 0.4, c0: c, s0: 0.07, s1: 0.03, solid: 0.6 })); }); this.at(hit, () => { if (amount) this.burst(this.spot(h, 0.1, 0.5), 24, c, 1.9, { solid: 0.5, g: 5 }); }); }
      else if (B === 'splash') { this.at(t0 + 150, () => { const A = this.spot(a, -0.3, 0.4), Z = this.spot(h, 0, 0.4); this.cue('splash', 0.7); this.fx.sparks(80, () => { const q = Math.random(); return { x: A.x + wide(0.15), y: A.y + wide(0.3), z: A.z, vx: (Z.x - A.x) * (4 + q * 2.4), vy: 1.2 + wide(1.4), vz: (Z.z - A.z) * 4, g: 7, life: 0.36 + q * 0.2, c0: any([[0.75, 0.9, 1], [0.2, 0.5, 0.95], [1, 1, 1]] as RGB[]), s0: 0.1, s1: 0.06, solid: 0.9 }; }); }); hit = t0 + 320; }
      else if (B === 'zap') { this.at(hit - 25, () => { const A = this.spot(a, -0.2, 0.4), Z = this.spot(h, 0, amount ? 0.55 : 0); this.cue('zap', 0.9); const mid = { x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2, z: (A.z + Z.z) / 2 + 0.05 }, len = Math.hypot(A.x - Z.x, A.y - Z.y) / 2; this.fx.shape({ kind: 'bolt', ...mid, size: len, life: 260, color: [1.2, 1.6, 3], spin: Math.atan2(Z.y - A.y, Z.x - A.x) }); this.fx.flare({ ...mid, z: mid.z + 0.4, color: [0.6, 0.75, 1], power: 7, life: 280 }); this.light([0.5, 0.6, 1], 0.1); }); }
      else { const c: RGB = nature.gore; this.at(t0 + 150, () => { const A = this.spot(a, -0.25, 0.6), Z = this.spot(h, 0.05, 0.5), mid = { x: (A.x + Z.x) / 2, y: (A.y + Z.y) / 2, z: (A.z + Z.z) / 2 + 0.05 }; this.fx.shape({ kind: 'gash', ...mid, size: Math.hypot(A.x - Z.x, A.y - Z.y) / 2, wide: 1, life: 300, color: mixed(c, 1.6), spin: Math.atan2(Z.y - A.y, Z.x - A.x) + Math.PI }); }); hit = t0 + 250; }
    }
    this.at(hit, hurt); this.tail = Math.max(this.tail, hit + 280); return hit;
  }
  private wound(amount: number, from: Actor, nature: Nature, blows = 1) {
    const h = this.hero, T = this.t, real = this.owed; if (!amount) { this.cue('dodge', 0.4); this.word('miss', h, '#f7e9da', 0.1); if (!this.calm) { this.track(T - 40, 280, (q) => { h.x -= arc(q) * 0.34; h.up += arc(q) * 0.2; h.lean -= arc(q) * 0.12; h.t = 1; }); this.dust(h, 4, -0.5); } return; }
    this.owed = Math.max(0, real - amount); const k = clamp(amount / 30 + 0.15, 0, this.brisk ? 0.4 : 1); this.cue('hurt', k); this.landed(); this.word(`-${amount}`, h, '#ff7d5e', k * 0.7, blows); this.red = Math.max(this.red, 0.35 + k * 0.65); this.hitch(30 + k * 50); this.jolt(0.25 + k * 0.7);
    const p = this.spot(h, 0.12, 0.5); this.burst(p, 8 + k * 14, RED, 2, { solid: 1, size: 0.06, g: 7, dir: -0.9 }); this.fx.shape({ kind: 'star', ...p, size: 0.32 + k * 0.4, life: 170, color: [1.3, 0.45, 0.2] }); void from; void nature;
    if (this.calm) this.track(T, 200, (q) => { h.tint = [1, 0.3, 0.2]; h.wash = Math.max(h.wash, (1 - q) * 0.5); }); else { this.track(T, 110, () => { h.tint = [0.75, 0.16, 0.1]; h.wash = 0.7; }); this.track(T, 320, (q) => { const e = (q < 0.15 ? q / 0.15 : 1 - out((q - 0.15) / 0.85)) * (0.5 + k * 0.6); h.x -= e * 0.34; h.spin += e * 0.2; h.lean -= e * 0.1; }); }
  }

  // ---- magic -------------------------------------------------------------------------------------------
  private gesture(t0: number, long: number, c: RGB, power = 5) {
    const h = this.hero; if (!this.calm) this.track(t0, long, (q) => { const k = hold(q, 0, 0.2, 0.75, 1); h.t = q < 0.7 ? 2 : 3; h.up += k * 0.1; h.lean -= hold(q, 0, 0.3, 0.45, 0.6) * 0.1; this.arm.hide = true; h.tint = c; h.shine = Math.max(h.shine, 0); h.rim = mixed(c, k * 0.9); });
    this.at(t0, () => { const g = this.ground(h), p = this.hand(); this.fx.shape({ kind: 'circle', ...g, size: h.size * 0.85, life: long + 160, color: c, lie: 'ground' }); this.fx.flare({ ...p, z: p.z + 0.4, color: c, power, life: long + 100, steady: true }); if (!this.calm) this.fx.sparks(22, () => { const a = Math.random() * TAU, r = 0.5 + Math.random() * 0.5; return { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, z: p.z, life: 0.3, c0: mixed(c, 1.4), c1: mixed(c, 2), s0: 0.05, s1: 0.07, to: p, pull: 0.5 }; }); });
  }
  private bolt(t0: number, i: number, spell: number, amount: number): number {
    const a = this.foes[i], dead = this.fells(i) && amount > 0, fast = this.pace !== 'full' || this.brisk; if (this.calm || this.pace === 'plain') { const c: RGB = spell ? [1.4, 0.5, 0.12] : [0.4, 0.7, 1.7]; this.at(t0 + 60, () => { this.cue(spell ? 'explosion' : 'missilehit', 0.7); const p = this.spot(a, 0, 0.5); this.fx.shape({ kind: 'glow', ...p, size: a.size, life: 420, color: c }); if (amount) this.land(i, amount, dead, true, 0, true); else this.word('fizzle', a, '#c9c3d4', 0.2); }); return t0 + 60; }
    if (spell === 0) { // a flight of five blue darts, each on its own path
      const c: RGB = [0.35, 0.7, 1.7], N = 5, first = t0 + 200; this.gesture(t0, 380, c, 3); this.at(t0 + 60, () => this.cue('missile', 0.7));
      for (let k = 0; k < N; k++) this.at(first + k * 42, () => { const A = this.hand(), Z = this.spot(a, wide(0.18), 0.35 + Math.random() * 0.35), up = [0.9, -0.12, 0.55, 1.25, 0.2][k], side = [0.5, 0.35, -0.7, 0.1, -0.4][k], long = 210; const at = (q: number) => ({ x: A.x + (Z.x - A.x) * q, y: A.y + (Z.y - A.y) * q + arc(q) * up, z: A.z + (Z.z - A.z) * q + arc(q) * side }); let was = 0;
        this.fx.shape({ kind: 'glow', ...A, size: 0.3, life: long, grow: 1.2, color: [1.1, 1.7, 3], move: (q, s) => { Object.assign(s, at(q)); this.fx.sparks(3, (j) => { const r = was + ((q - was) * j) / 3; return { ...at(r), vx: wide(0.15), vy: wide(0.15), life: 0.32, c0: [0.7, 1.3, 2.8], c1: [0.1, 0.2, 1], s0: 0.1, s1: 0 }; }); was = q; } }); if (k % 2 === 0) this.fx.flare({ ...A, color: [0.4, 0.7, 1], power: 4, life: long + 40, steady: true, move: (q, s) => { Object.assign(s, at(q)); s.z += 0.4; } });
        this.at(this.t + long, () => { this.cue('missilehit', 0.3 + k * 0.1); if (!amount) return; this.burst(Z, 10, [0.45, 0.8, 1.6], 2.2, { g: 0 }); this.fx.shape({ kind: 'star', ...Z, size: 0.35, life: 170, color: [0.8, 1.4, 2.6] }); if (k < N - 1) { this.jolt(0.18); this.track(this.t, 90, (q) => { a.x += arc(q) * 0.08; a.tint = [0.3, 0.55, 0.9]; a.wash = 0.6; }); } }); });
      const hit = first + (N - 1) * 42 + 212; this.at(hit, () => { if (amount) { this.light([0.3, 0.55, 1], 0.12); const p = this.spot(a, 0, 0.5); this.fx.shape({ kind: 'ring', ...p, size: a.size * 0.9, life: 300, color: c }); this.fx.flare({ ...p, z: p.z + 0.5, color: [0.4, 0.7, 1], power: 5, life: 300 }); this.land(i, amount, dead, true, 1, true); } else this.word('fizzle', a, '#c9c3d4', 0.2); }); if (amount) this.close(hit, a, dead ? 1 : 0.5); return hit;
    }
    const c: RGB = [1.7, 0.6, 0.12], loose = t0 + (fast ? 240 : 340), long = 230, hit = loose + long; this.gesture(t0, loose - t0 + 80, c, 4); this.at(t0, () => this.cue('fireball', 0.8));
    this.at(t0 + 40, () => { const p = this.hand(), grow = loose - t0 - 40; this.fx.shape({ kind: 'glow', ...p, y: p.y + 0.3, size: 0.2, grow: 3.4, life: grow * 1.5, color: [3, 1.3, 0.3] }); for (let k = 0; k < 8; k++) this.fx.later(k * grow / 9, () => this.fx.sparks(6, () => { const w = Math.random() * TAU; return { x: p.x + Math.cos(w) * 0.5, y: p.y + 0.3 + Math.sin(w) * 0.5, z: p.z, vx: -Math.sin(w) * 2, vy: Math.cos(w) * 2, life: 0.24, c0: [2.6, 0.9, 0.15], s0: 0.09, s1: 0.03, to: { x: p.x, y: p.y + 0.3, z: p.z }, pull: 0.6 }; })); });
    this.at(loose, () => { const A = this.hand(); A.y += 0.3; const Z = this.spot(a, 0, 0.42), at = (q: number) => ({ x: A.x + (Z.x - A.x) * q, y: A.y + (Z.y - A.y) * q + arc(q) * 0.55, z: A.z + (Z.z - A.z) * q + arc(q) * 0.25 }); let was = 0; this.fx.shape({ kind: 'glow', ...A, size: 0.62, life: long * 1.12, color: [3.4, 1.7, 0.5], move: (q, s) => { q = Math.min(1, q * 1.12); Object.assign(s, at(q)); this.fx.sparks(8, (j) => { const r = was + ((q - was) * j) / 8, p = at(r); return { x: p.x + wide(0.13), y: p.y + wide(0.13), z: p.z, vx: wide(0.4) - 0.5, vy: 0.3 + wide(0.4), g: -1, life: 0.45, c0: any([[3.2, 1.8, 0.5], [2.6, 0.8, 0.12]] as RGB[]), c1: [0.5, 0.05, 0.02], s0: 0.2, s1: 0.04, round: 1 }; }); was = q; } }); this.fx.flare({ ...A, color: [1, 0.5, 0.16], power: 7, life: long, steady: true, reach: 8, move: (q, s) => { Object.assign(s, at(q)); s.z += 0.5; } }); });
    this.at(hit, () => { if (!amount) { this.cue('fizzle', 0.5); this.word('fizzle', a, '#c9c3d4', 0.2); this.burst(this.spot(a, 0, 0.42), 24, [0.24, 0.22, 0.24], 1.2, { solid: 0.8, size: 0.18, g: -0.6, life: 0.9 }); return; } this.blast(a, a.size); this.land(i, amount, dead, true, 1.4, true); this.foes.forEach((b) => { if (b !== a && !b.dead) this.track(this.t, 300, (q) => { b.x += Math.sign(b.hx - a.hx || 1) * arc(q) * 0.14; b.lean += arc(q) * 0.1; }); }); }); if (amount) this.close(hit, a, dead ? 1 : 0.7); return hit;
  }
  /** An explosion of fire. */
  private blast(a: Actor, size: number, c: RGB = [1.7, 0.6, 0.12]) {
    const p = this.spot(a, 0, 0.42), g = this.ground(a), S = size / 1.1; this.cue('explosion', 1); this.jolt(1.25); this.light(c, 0.16); this.ripple(p, 0.03, 420); const hot: RGB[] = [mixed(c, 1.1), [c[0] * 0.9, c[1] * 1.5, c[2] * 1.7], mixed(c, 0.7)];
    this.fx.shape({ kind: 'glow', ...p, size: 1.8 * S, life: 380, grow: 1.35, color: [c[0], c[1] * 0.75, c[2] * 0.7] }); this.fx.shape({ kind: 'star', ...p, size: 1.25 * S, life: 230, color: [c[0] * 0.8, c[1] * 0.9, c[2]] }); this.fx.shape({ kind: 'ring', ...g, size: 2 * S, life: 480, color: c, lie: 'ground' }); this.fx.shape({ kind: 'scorch', ...g, size: 0.9 * S, life: 2600, color: [0, 0, 0], solid: 0.85, lie: 'ground' }); this.fx.flare({ ...p, y: p.y + 0.3, z: p.z + 1, color: [c[0] / 1.7, c[1] / 1.7, c[2] / 1.7], power: 13, reach: 9, life: 700 });
    if (this.calm) return; this.fx.sparks(70, () => { const w = Math.random() * TAU, v = (0.5 + Math.random() * 2.4) * S; return { x: p.x + wide(0.15), y: p.y + wide(0.15), z: p.z + wide(0.1), vx: Math.cos(w) * v, vy: Math.sin(w) * v * 0.8 + 0.8, vz: wide(0.8), drag: 2.2, g: -1.1, life: 0.35 + Math.random() * 0.45, c0: any(hot), c1: [c[0] * 0.25, c[1] * 0.08, c[2] * 0.1], s0: 0.36 * S, s1: 0.1, round: 1, solid: 0.35 }; }); this.burst(p, 34, c, 4.6, { life: 0.9, size: 0.07, up: 1.6, g: 6 });
    this.fx.sparks(16, () => ({ x: p.x + wide(0.4), y: p.y + wide(0.3), z: p.z, vx: wide(0.5), vy: 0.5 + Math.random() * 0.6, drag: 0.8, age: -0.16 - Math.random() * 0.2, life: 1.1, c0: [0.13, 0.1, 0.1], c1: [0.1, 0.09, 0.1], s0: 0.25, s1: 0.7, solid: 0.7, round: 1 }));
  }
  private ripple(p: { x: number; y: number; z: number }, k: number, life: number) { if (!this.calm) this.warp = { ...p, k, life, born: this.t }; }
  /** Sonic Whine: rings of sound roll over the field, and what they pass comes apart. */
  private whine(t0: number, all: [number, number][]): number {
    const h = this.hero, c: RGB = [1.1, 0.5, 1.9], plain = this.calm || this.pace === 'plain'; if (plain) { this.at(t0 + 60, () => { this.cue('whine', 1); this.fx.shape({ kind: 'glow', ...this.spot(h, 0.3, 0.5), size: 3, life: 600, color: mixed(c, 0.5) }); all.forEach(([i, n]) => this.land(i, n, true, false, 0, true)); }); return t0 + 60; }
    const go = t0 + 260; this.gesture(t0, 700, c, 3); this.at(t0 + 120, () => this.cue('whine', 1));
    this.track(go - 60, 760, (q) => { const k = hold(q, 0, 0.12, 0.6, 1); this.cam.near += k * 0.08; this.cam.roll += Math.sin(this.t / 21) * 0.006 * k; this.gloom = Math.max(this.gloom, k * 0.35); });
    for (let k = 0; k < 4; k++) this.at(go + k * 110, () => { const p = this.spot(h, 0.4, 0.55), g = this.ground(h); this.ripple(p, 0.026, 520); this.fx.shape({ kind: 'ring', ...p, size: 4.6, wide: 1, life: 640, color: mixed(c, 0.3) }); this.fx.shape({ kind: 'ring', ...g, size: 4.8, life: 640, color: mixed(c, 0.22), lie: 'ground' }); this.fx.flare({ ...p, z: p.z + 0.4, color: [0.6, 0.3, 1], power: 4, reach: 7, life: 460, move: (q, s) => { s.x += q * 4; } }); this.jolt(0.3); });
    let end = go + 200; all.forEach(([i, amount]) => { const a = this.foes[i], d = a.hx - h.hx, when = go + 190 + d * 75; end = Math.max(end, when); this.track(go + 40, when - go - 40, (q) => { a.x += Math.sin(this.t / 7 + i) * 0.05 * q; a.sx *= 1 + Math.sin(this.t / 9) * 0.08 * q; a.sy *= 1 + Math.cos(this.t / 8) * 0.08 * q; a.t = 1; a.rim = mixed(c, q * 0.7); a.tint = [0.5, 0.25, 0.7]; a.wash = q * 0.4; }); this.at(when, () => { const p = this.spot(a, 0, 0.45); this.fx.sparks(46, () => { const u = wide(0.42), v = Math.random() * 0.85, s = this.spot(a, u, v); return { ...s, vx: 1.6 + Math.random() * 2.6, vy: wide(1.1) + 0.5, vz: wide(0.6), drag: 0.8, g: -0.4, life: 0.5 + Math.random() * 0.5, c0: any([mixed(c, 0.9), [1, 0.8, 1.4]] as RGB[]), c1: [0.3, 0.05, 0.6], s0: 0.1, s1: 0 }; }); this.fx.shape({ kind: 'star', ...p, size: a.size * 0.7, life: 260, color: mixed(c, 0.6) }); this.land(i, amount, true, false, 1, true); }); }); return end;
  }
  /** Time Sap: a great clock spins on the ground and stops, and so do they. */
  private timesap(t0: number, back: boolean): number {
    const c: RGB = back ? [1.7, 0.35, 0.25] : [0.4, 0.75, 1.7], mid = () => (back ? this.ground(this.hero) : { ...this.ground(this.foes.find((a) => !a.dead) ?? this.foes[0]) }), set = () => { if (!back) this.frozen = true; this.landed(); };
    if (this.calm || this.pace === 'plain') { this.at(t0 + 60, () => { this.cue(back ? 'backfire' : 'timesap', 0.8); this.fx.shape({ kind: 'clock', ...mid(), size: 1.4, life: 700, color: c, lie: 'ground' }); set(); }); return t0 + 100; }
    this.gesture(t0, 520, c, 6); this.at(t0 + 60, () => this.cue(back ? 'backfire' : 'timesap', 1)); const go = t0 + 170, stop = go + 460;
    this.at(go, () => { const live = this.foes.filter((a) => !a.dead), m = mid(), x = back ? m.x : live.reduce((s, a) => s + a.hx, 0) / Math.max(1, live.length) + this.lay.sx + 0.5, size = back ? 1.1 : 1.1 + live.length * 0.35; this.fx.shape({ kind: 'clock', x, y: m.y, z: m.z, size, life: 1250, color: mixed(c, 1.2), lie: 'ground' }); this.fx.flare({ x, y: m.y + 1, z: m.z + 0.8, color: [c[0] / 1.7, c[1] / 1.7, c[2] / 1.7], power: 6, reach: 7, life: 1000, steady: true });
      for (let k = 0; k < 14; k++) this.fx.later(k * 34, () => this.fx.sparks(5, (j) => { const w = k * 0.62 + (j / 5) * TAU, r = size * (1 - k * 0.045); return { x: x + Math.cos(w) * r, y: m.y + 0.1, z: m.z + Math.sin(w) * r * 0.9, vx: 0, vy: 1 + k * 0.06, drag: 1.6, life: 1, c0: mixed(c, 1.6), s0: 0.07, s1: 0.02 }; })); });
    this.track(go, 700, (q) => { const k = hold(q, 0, 0.4, 0.62, 1); this.cam.near -= k * 0.1; this.cam.roll += k * 0.035; }); this.at(stop, () => { set(); this.hitch(120); this.jolt(0.5); const m = mid(); this.ripple({ ...m, y: m.y + 0.5 }, -0.035, 560); this.light(c, 0.12); if (back) this.track(this.t, 1500, (q) => { this.hero.tint = [1, 0.4, 0.35]; this.hero.wash = 0.5 * (1 - q); }); }); return stop;
  }
  /** The Wand of Power. */
  private mend(t0: number, amount: number): number {
    const h = this.hero, c: RGB = [1.3, 1.15, 0.45]; this.at(t0, () => { this.cue('mend', 1); this.owed -= 0; this.radiance(this.ground(h), h.size, c); this.word(`+${amount}`, h, '#b9e27a', 0.8); this.landed(); }); if (this.calm || this.pace === 'plain') return t0 + 120;
    this.track(t0, 620, (q) => { const k = hold(q, 0, 0.2, 0.6, 1); h.up += k * 0.22; h.rim = mixed(c, k * 1.4); h.shine = Math.max(h.shine, k * 0.35); h.t = 9; this.arm.hide = true; this.cam.near -= k * 0.1; this.cam.x -= k * 0.6; }); return t0 + 420;
  }
  /** A pillar of kindly light, for healing and gifts; also of use outside fights. */
  radiance(g: { x: number; y: number; z: number }, size: number, c: RGB) {
    this.fx.shape({ kind: 'column', x: g.x, y: g.y + size * 1.25, z: g.z - 0.3, size: size * 1.35, wide: 0.5, life: 900, color: c }); this.fx.shape({ kind: 'circle', ...g, size, life: 950, color: c, lie: 'ground' }); this.fx.flare({ x: g.x, y: g.y + 1, z: g.z + 0.5, color: [1, 0.9, 0.45], power: 11, life: 1000, steady: true }); if (this.calm) return;
    for (let k = 0; k < 9; k++) this.fx.later(k * 70, () => this.fx.sparks(5, () => ({ x: g.x + wide(size * 0.45), y: g.y + Math.random() * 0.3, z: g.z + wide(0.2), vy: 0.9 + Math.random() * 1.2, vx: wide(0.12), life: 0.9, c0: mixed(c, 1.8), c1: [0.4, 0.8, 0.2], s0: 0.07, s1: 0 })));
  }

  // ---- endings -----------------------------------------------------------------------------------------
  private victory(T: number, gold: number) {
    const boss = this.fight!.boss, plain = this.calm || this.pace === 'plain', quick = this.pace === 'quick', wait = boss ? (plain ? 700 : 2900) : plain ? 250 : quick ? 200 : 380, h = this.hero, long = boss ? 1700 : plain ? 700 : quick ? 620 : 1150; this.over = this.tail = T + wait + long;
    this.at(T + wait, () => { this.cheer = true; this.words = []; this.cue('win', boss ? 1 : 0.5); this.banner = { text: boss ? `${boss.name} has fallen` : 'Victory!', sub: gold ? `${gold} gold` : '', born: this.t, life: long, gold: true }; });
    if (plain) return; const from = this.foes.map((a) => a); this.at(T + wait - 140, () => { if (!gold) return; this.cue('coins', 0.6); const N = Math.min(40, 8 + gold / 4), home = this.spot(h, 0, 0.5); this.fx.sparks(N, () => { const a = any(from), p = this.spot(a, 0.2, 0.2), l = 0.85 + Math.random() * 0.35; return { x: p.x + wide(0.25), y: p.y, z: p.z + wide(0.2), vx: wide(1.3), vy: 2 + Math.random() * 1.6, vz: wide(0.6), g: 7, bounce: 0.5, floor: this.lay.floor(p.x, p.z) + 0.04, life: l, c0: [1.6, 1.1, 0.25], c1: [2, 1.5, 0.5], s0: 0.09, s1: 0.07, solid: 0.6, to: home, pull: 0.5 }; }); });
    this.track(T + wait, long, (q, t) => { const s = t - T - wait; h.t = 9; h.up += Math.abs(Math.sin(s / 95)) * 0.2 * (s < 600 ? 1 : 0); h.sy *= 1 + Math.sin(s / 47) * 0.02; const k = ease(clamp(q * 2.5)); this.cam.near -= k * 0.14; this.cam.x -= k * 0.5; });
  }
  private flight(T: number) {
    const h = this.hero; if (this.calm || this.pace === 'plain') { this.over = this.tail = T + 60; return; } this.over = this.tail = T + 480; this.at(T, () => this.cue('flee', 0.5)); this.track(T, 480, (q, t) => { h.flip = true; h.t = this.stride((t - T) / 240); h.x -= q * q * 3.6 + q * 0.4; h.up += Math.abs(Math.sin((t - T) / 60)) * 0.06; this.arm.hide = true; this.foes.forEach((a) => { a.x -= arc(q) * 0.3; a.t = 1; }); }); for (let k = 0; k < 6; k++) this.at(T + k * 65, () => this.dust(h, 4, 0.5));
  }
  private death(T: number) {
    const h = this.hero, plain = this.calm || this.pace === 'plain'; this.over = this.tail = T + (plain ? 700 : 1900); this.at(T, () => { this.cue('dead', 1); if (!plain) { this.slow = 0.4; this.slowTo = this.t + 260; } }); if (!plain) this.at(T + 460, () => { this.dust(h, 14); this.jolt(0.5); });
    this.track(T, 1e9, (_q, t) => { const s = t - T, k = clamp(s / 460), z = ease(clamp(s / 1600)); this.arm.hide = s > 200; if (plain || s > 430) { h.t = 31; h.up += plain ? 0 : arc((s - 430) / 160) * 0.05; } else { h.t = 1; h.x -= out(k) * 0.35; h.spin += k * k * 1.1; h.up += arc(k) * 0.24; } this.gloom = Math.max(this.gloom, z * 0.9); if (!plain) { this.cam.near -= z * 0.34; this.cam.x += (h.hx * 0.8 - 0.3) * z; this.cam.roll -= z * 0.04; } });
  }

  // ---- bosses ------------------------------------------------------------------------------------------
  private entrance(b: Boss) {
    const quick = this.pace === 'quick', long = quick ? 1100 : 2700, a = this.foes[0], c = b.glow ? GLOW[b.glow] : ([1.2, 0.9, 0.6] as RGB), land = long * 0.34, all = this.foes; this.free = this.tail = long;
    // out of the dark, close and low; it drops in, roars, and the camera falls back
    this.track(0, long, (q) => { const k = q < 0.62 ? 1 : 1 - ease((q - 0.62) / 0.38), d = q < 0.62 ? q / 0.62 : 1; this.cam.near -= k * (0.3 + d * 0.06); this.cam.x += (a.hx * 0.95) * k; this.cam.y += k * (0.62 + d * 0.12); this.cam.pitch -= k * 0.24; this.cam.yaw += k * (0.24 - d * 0.42); this.gloom = Math.max(this.gloom, 1 - clamp(q * 3.4)); this.hero.t = 3; });
    all.forEach((f, i) => { this.track(0, land + i * 90, (q) => { const k = 1 - q; f.up += k * k * 3.4; f.shine = Math.max(f.shine, 0); f.tint = [0, 0, 0]; f.wash = Math.max(0, k * 1.6 - 0.3); f.rim = mixed(c, 1.2); }); this.at(land + i * 90, () => { const g = this.ground(f); this.cue('fall', 1); this.jolt(1.5); this.dust(f, 30); this.fx.shape({ kind: 'ring', ...g, size: f.size * 2, life: 620, color: c, lie: 'ground' }); this.fx.shape({ kind: 'scorch', ...g, size: f.size, life: 4200, color: [0, 0, 0], solid: 0.8, lie: 'ground' }); this.fx.flare({ ...g, y: g.y + 0.8, z: g.z + 0.6, color: mixed(c, 0.6), power: 9, reach: 8, life: 900 }); this.burst({ ...g, y: g.y + 0.1 }, 46, c, 4, { up: 2.6, life: 0.9 }); this.track(this.t, 260, (q) => { f.sy *= 1 - arc(q) * 0.2; f.sx *= 1 + arc(q) * 0.16; }); }); });
    this.at(land + 330, () => { this.roar(a, long * 0.32); this.banner = { text: b.name, sub: b.title ?? '', born: this.t, life: long * 0.62 }; });
  }
  /** Head back and bellow. The second time, it has been hurt and means it. */
  private roar(a: Actor, long = 620) {
    const c = this.aura() ?? ([1.6, 0.5, 0.2] as RGB); this.cue('roar', 1); this.track(this.t, long, (q) => { const k = hold(q, 0, 0.15, 0.7, 1); a.t = 1; a.sx *= 1 + k * 0.08 + Math.sin(this.t / 24) * 0.012 * k; a.sy *= 1 + k * 0.1; a.x += Math.sin(this.t / 17) * 0.02 * k; this.shake = Math.max(this.shake, this.calm ? 0 : k * 0.5); a.rim = mixed(c, 1 + k); }); for (let k = 0; k < 2; k++) this.at(this.t + k * long * 0.3, () => { const p = this.spot(a, -0.05, 0.7); this.ripple(p, 0.022, 460); this.fx.shape({ kind: 'ripple', ...p, size: a.size * 1.6, life: 380, color: mixed(c, 0.3) }); }); this.tail = Math.max(this.tail, this.t + long);
  }
  private aura(): RGB | null { const b = this.fight?.boss; return b ? mixed(GLOW[b.glow ?? 'ember'], this.enraged ? 0.95 : 0.62) : null; }
  /** A boss takes its time to die: it cracks with light, bursts, and is gone. */
  private ruin(a: Actor) {
    const T = this.t, c = this.aura()!, last = this.fight!.foes.every((q) => q.hp <= 0); this.cue('bossfall', 1); if (this.calm || this.pace === 'plain') { this.track(T, 700, (q) => { a.melt = q; a.rim = c; }); this.at(T + 700, () => { a.gone = true; }); return; }
    if (!last) { this.track(T, 800, (q) => { a.t = 1; a.rim = c; a.melt = clamp(q * 1.1 - 0.1); a.up += q * 0.2; }); this.at(T + 60, () => this.blast(a, a.size * 0.8, c)); this.at(T + 800, () => { a.gone = true; }); return; }
    const end = 2300; this.slow = 0.3; this.slowTo = T + 160; this.track(T, end, (q) => { const k = hold(q, 0, 0.08, 0.86, 1), s = clamp(q / 0.86); this.cam.near -= k * (0.2 + s * 0.16); this.cam.x += a.hx * 0.9 * k; this.cam.y += k * 0.4; this.cam.pitch -= k * 0.12; this.cam.yaw += k * (s - 0.5) * 0.4; this.gloom = Math.max(this.gloom, k * 0.55); a.t = 1; a.x += Math.sin(this.t / 13) * 0.045 * s; a.up += s * 0.3; a.lean += Math.sin(this.t / 160) * 0.05; a.tint = [1, 0.95, 0.9]; a.wash = Math.max(a.wash, s ** 5 * 0.9); a.shine = Math.max(a.shine, s ** 6 * 0.6); a.rim = mixed(c, 1 + s * 2); a.melt = q > 0.86 ? clamp((q - 0.86) / 0.13) : s * 0.16; });
    this.at(T + 100, () => { const p = this.spot(a, 0, 0.55); this.fx.shape({ kind: 'rays', ...p, z: p.z - 0.05, size: a.size * 2.4, life: end - 200, color: mixed(c, 0.75), turn: 0.9 }); this.fx.flare({ ...p, z: p.z + 0.7, color: mixed(c, 0.6), power: 8, reach: 9, life: end - 100, steady: true }); });
    for (let k = 0; k < 8; k++) this.at(T + 200 + k * 205, () => { const p = this.spot(a, wide(0.3), 0.2 + Math.random() * 0.6); this.cue('explosion', 0.35 + k * 0.04); this.jolt(0.35 + k * 0.08); this.fx.shape({ kind: 'star', ...p, size: 0.5 + Math.random() * 0.4, life: 230, color: mixed(c, 1.7) }); this.burst(p, 18, c, 3.2, { life: 0.7 }); });
    this.at(T + end * 0.86, () => { this.blast(a, a.size * 1.5, c); this.light([1, 0.95, 0.9], 0.75); this.jolt(2); this.ripple(this.spot(a, 0, 0.5), 0.06, 800); this.fx.sparks(90, () => { const s = this.spot(a, wide(0.45), Math.random()); return { ...s, vx: wide(1.1), vy: 0.6 + Math.random() * 1.6, vz: wide(0.7), g: -0.5, drag: 0.7, life: 1.2 + Math.random() * 1.3, c0: mixed(c, 1.9), c1: mixed(c, 0.3), s0: 0.09, s1: 0 }; }); }); this.at(T + end, () => { a.gone = true; });
  }

  // ---- each picture ------------------------------------------------------------------------------------
  private idle(a: Actor, i: number) {
    const s = this.t / 1000 + a.seed * 1.7, g = NATURE[this.fight!.monster]?.gait ?? 'prowl', cy = (r: number, o = 0) => Math.sin(s * r + o), step = (every: number) => ((s + a.seed * 0.37) % every) / every; const boss = !!this.fight!.boss, k = boss ? 0.7 : 1;
    if (g === 'stomp') { const q = step(2.6); a.sy *= 1 + cy(2.4) * 0.018; a.lean += cy(1.2) * 0.02; if (q < 0.12) { a.up += arc(q / 0.12) * 0.07 * k; a.spin += arc(q / 0.12) * 0.04; } }
    else if (g === 'march') { a.up += Math.abs(cy(3.4)) * 0.025; a.lean += cy(3.4) * 0.012; }
    else if (g === 'slither') { a.lean += cy(2.1) * 0.07; a.x += cy(1.5, 1) * 0.06; a.sy *= 1 + cy(2.1, 0.8) * 0.035; }
    else if (g === 'hop') { const q = step(1.5); if (q < 0.4) a.up += arc((q / 0.4) % 0.5 * 2) * 0.09; a.sy *= 1 + cy(4.2) * 0.02; }
    else if (g === 'scuttle') { const q = s * 0.6 % 2, m = q < 1 ? ease(clamp(q * 2.4)) : 1 - ease(clamp((q - 1) * 2.4)); a.x += (m - 0.5) * 0.2; a.up += Math.abs(Math.sin(s * 22)) * 0.012 * (m > 0.02 && m < 0.98 ? 1 : 0); }
    else if (g === 'ooze') { const w = cy(2.7); a.sx *= 1 + w * 0.06; a.sy *= 1 - w * 0.07; }
    else if (g === 'float') { a.up += 0.17 + cy(1.9) * 0.06; a.x += cy(0.9) * 0.06; a.lean += cy(1.3) * 0.03; }
    else if (g === 'swarm') { a.up += 0.2 + cy(2.3) * 0.07 + cy(7.1) * 0.025; a.x += cy(1.7) * 0.1 + cy(9.3) * 0.02; a.sx *= 1 + cy(5) * 0.06; a.sy *= 1 + cy(6.1) * 0.06; a.spin += cy(1.1) * 0.12; a.t = Math.floor(s * 9) % 2; }
    else if (g === 'sway') { a.lean += cy(1.3) * 0.075 + cy(3.1) * 0.015; a.sy *= 1 + cy(1.3, 1) * 0.02; }
    else if (g === 'surge') { a.x += cy(1.6) * 0.1; a.sy *= 1 + cy(3.2) * 0.07; a.sx *= 1 - cy(3.2) * 0.04; a.t = Math.floor(s * 2.4) % 2; }
    else if (g === 'flop') { const q = step(0.9); a.up += arc(q) * 0.1; a.spin += cy(7) * 0.09; a.sy *= 1 - arc(q) * 0.02; }
    else if (g === 'whirl') a.spin += Math.sin(s * 0.8) * 0.5; else { a.x += cy(1.1) * 0.05; a.sy *= 1 + cy(2.2) * 0.02; a.lean += cy(1.1, 1) * 0.02; }
    if (g !== 'swarm' && g !== 'surge' && step(3.1) < 0.12 && !this.busy) a.t = 1; void i;
  }
  private ambient(a: Actor) { // the small things that hang about them
    const f = this.fight!, m = f.monster, c = this.aura(), p = this.spot(a, wide(0.4), Math.random() * 0.8);
    if (c) this.fx.sparks(2, () => ({ ...p, vy: 0.5 + Math.random() * 0.7, vx: wide(0.2), g: -0.4, life: 0.9, c0: mixed(c, 1.5), c1: mixed(c, 0.2), s0: 0.07, s1: 0 })); else if (m === 19) this.fx.sparks(2, () => ({ ...this.spot(a, wide(0.6), Math.random()), vx: wide(1.4), vy: wide(1), life: 0.4, c0: [0.4, 0.34, 0.06], s0: 0.045, s1: 0.045, solid: 1 })); else if (m === 5 || m === 40) this.fx.sparks(2, () => ({ ...this.spot(a, wide(0.4), 0.8), vx: -0.5 + wide(0.5), vy: 0.7, g: 4, life: 0.5, c0: [0.85, 0.95, 1], s0: 0.05, s1: 0.03, solid: 0.8 })); else if (m === 27) this.fx.sparks(1, () => ({ ...p, vy: -0.2, life: 0.8, c0: [0.8, 1.2, 1.8], s0: 0.045, s1: 0 })); else if (m === 0 || m === 42) this.fx.sparks(1, () => ({ ...this.spot(a, wide(0.3), 0.05), vy: 0.25, life: 0.9, c0: [0.18, 0.1, 0.34], s0: 0.18, s1: 0.05, solid: 0.5, round: 1 })); else if (m === 23) this.fx.sparks(1, () => ({ ...p, vy: 0.5, life: 0.7, c0: [1.8, 1.1, 0.2], s0: 0.06, s1: 0 })); else if (m === 25 || m === 17) this.fx.sparks(1, () => ({ ...this.spot(a, wide(0.3), 0.5), vy: 0.35, vx: wide(0.15), life: 1.3, c0: [0.3, 0.36, 0.08], s0: 0.12, s1: 0.32, solid: 0.35, round: 1 })); else if (m === 28 && Math.random() < 0.3) { const q = this.spot(a, 0, 0.25); this.fx.shape({ kind: 'bolt', ...q, size: a.size * 0.35, life: 160, color: [0.8, 1.1, 2.2], spin: wide(1) - 1.5 }); }
  }

  /** Work out one picture: the figures and the mood to draw them in. */
  frame(now: number, lay: Layout, weapons: Sheet, weapon: number): { figures: Figure3D[]; mood: Mood } {
    this.lay = lay; if (!this.busy) this.weapon = weapon; const f = this.fight!, h = this.hero, dt = this.last ? Math.min(60, now - this.last) : 16; this.last = now;
    const behind = this.tail - this.t, hasty = this.brisk && this.pace !== 'quick' ? 1.15 : this.pace === 'quick' ? 1.5 : 1; let rate = hasty * (behind > 900 && !f.boss && !this.brisk ? 1.35 : 1); if (this.t < this.slowTo) rate *= this.slow; const skip = this.t < this.skipTo; if (skip) rate = 9; let go = dt; if (this.stop > 0 && !skip) { const s = Math.min(this.stop, dt); this.stop -= s; go = dt - s; } else if (skip) this.stop = 0; const move = skip ? Math.min(go * rate, this.skipTo - this.t + dt) : go * rate; this.t += move;
    this.place(lay);
    // beats in order, each seen from the pose of the picture before
    for (let k = 0; k < 200; k++) { let best = -1; this.beats.forEach((b, i) => { if (b.at <= this.t && (best < 0 || b.at < this.beats[best].at)) best = i; }); if (best < 0) break; const [b] = this.beats.splice(best, 1); b.fn(); }
    // poses
    this.cam = { x: 0, y: 0, z: 0, near: 1, pitch: 0, yaw: 0, roll: 0 }; this.gloom = Math.max(0, this.gloom - dt / 500); this.arm = { angle: REST(this.weapon) + Math.sin(this.t / 420) * 0.03, reach: 0, hide: false, front: false };
    for (const a of [h, ...this.foes]) { a.x = a.z = a.up = a.spin = a.lean = a.wash = a.shine = a.melt = 0; a.sx = a.sy = 1; a.flip = a.hide = false; a.rim = null; a.t = a === h ? 3 : 0; } if (!this.calm) { h.sy = 1 + Math.sin(this.t / 420) * 0.012; }
    const froze = f.frozen > 0 && this.frozen; if (this.frozen && !f.frozen && !this.busy) { this.frozen = false; this.cue('thaw', 0.6); this.foes.forEach((a) => { if (!a.gone) this.burst(this.spot(a, 0, 0.5), 22, [0.6, 0.85, 1], 2.2, { size: 0.09, g: 6 }); }); } this.chill += ((froze ? 1 : 0) - this.chill) * Math.min(1, dt / 160);
    const c = this.aura(); this.foes.forEach((a, i) => { if (a.gone) return; if (this.frozen && !a.dead) { a.tint = [0.28, 0.5, 0.78]; a.wash = 0.62; a.rim = [0.2, 0.45, 0.8]; } else if (!this.calm && !a.dead) { this.idle(a, i); if (this.brisk) a.t = 0; } if (c && !this.frozen) a.rim = mixed(c, 0.8 + (this.calm ? 0 : Math.sin(this.t / 330) * 0.25)); if (c && this.enraged && !this.frozen) { a.tint = [0.55, 0.08, 0.04]; a.wash = 0.1 + (this.calm ? 0 : Math.sin(this.t / 120) * 0.05); } a.bar += (a.hp - a.bar) * Math.min(1, dt / 220); });
    this.tracks = this.tracks.filter((k) => this.t < k.b); for (const k of this.tracks) if (this.t >= k.a) k.fn((this.t - k.a) / (k.b - k.a), this.t);
    if (!this.calm && this.pace !== 'plain' && now - this.puff > 90 && !this.frozen) { this.puff = now; for (const a of this.foes) if (!a.gone && !a.dead) this.ambient(a); }
    // the camera: always drifting a little, thrown about by blows
    this.steady += ((this.brisk && this.outcome === 'on' && !(f.boss && this.t < 2700) ? 1 : 0) - this.steady) * Math.min(1, dt / 220); { const c = this.cam, k = 1 - this.steady; c.x *= k; c.y *= k; c.z *= k; c.near = 1 + (c.near - 1) * k; c.pitch *= k; c.yaw *= k; c.roll *= k; }
    { const hp = this.heroHp(this.hp); if (hp > this.most) this.most = hp; this.heroBar = this.heroBar < hp || !this.most ? hp : this.heroBar + (hp - this.heroBar) * Math.min(1, dt / 260); }
    const m = this.cam; if (f.boss) { m.near += 0.07; m.y += 0.2; } if (lay.set) { m.pitch -= 0.13; m.y += 0.12; } if (!this.calm && this.pace !== 'plain') { const s = now / 1000, E = this.shake * this.shake * 0.5 + this.shake * 0.35; m.yaw += Math.sin(s * 0.31) * 0.022; m.near += Math.sin(s * 0.23) * 0.012 - 0.01; m.x += Math.sin(now / 13.7) * 0.075 * E; m.y += Math.sin(now / 10.9 + 2) * 0.065 * E; m.roll += Math.sin(now / 16.3 + 4) * 0.012 * E; } this.shake = Math.max(0, this.shake - dt / 300); const E = Math.exp(-dt / 70); this.flash = [this.flash[0] * E, this.flash[1] * E, this.flash[2] * E]; this.red = Math.max(0, this.red - dt / 420);
    // hand it over
    const figures: Figure3D[] = [], put = (a: Actor, img: Sheet, t: number) => figures.push({ img, t, x: lay.sx + a.hx + a.x, y: lay.sy + a.hz + a.z, high: Math.max(0, a.up), size: a.size * (a !== h && lay.guise ? lay.guise.over : 1), front: true, flip: a.flip, sx: a.sx, sy: a.sy, spin: a.spin, lean: a.lean, tint: a.tint as [number, number, number], wash: a.wash, shine: a.shine || undefined, burns: a !== h ? lay.guise?.burns : undefined, melt: a.melt, rim: a.rim ? [...a.rim] : undefined });
    const own = f.boss?.figure, fig = typeof own === 'string' ? undefined : own, g = lay.guise, sheet = lay.sheet(fig?.[0] ?? 'isle'); this.foes.forEach((a) => { if (!a.gone) put(a, g ? g.img : sheet, g ? (a.t ? g.t[1] : g.t[0]) : fig ? (a.t ? fig[2] : fig[1]) : f.monster * 2 + 1 + a.t); }); put(h, lay.heroSheet, h.t); figures.sort((a, b) => a.y - b.y);
    if (!this.arm.hide && h.t !== 9 && h.t !== 31) { // the weapon turns about his hand, wherever his body has carried it, and his fingers go over it
      h.x += this.arm.reach * h.size; const at = figures.findIndex((q) => q.img === lay.heroSheet), body = figures[at], [, long] = ARMS[this.weapon], s = h.size * long, [i, j] = lay.hold(h.t, this.arm.front), grip = GRIP(this.weapon); body.x += this.arm.reach * h.size;
      const a = i * h.sx + h.lean * j, b = j * h.sy - 0.45, c = Math.cos(h.spin), n = Math.sin(h.spin), U = a * c - b * n, V = a * n + b * c + 0.45;
      figures.splice(at + 1, 0, { img: weapons, t: this.weapon, x: body.x + U * h.size - grip[0] * s, y: body.y + 0.012, high: body.high, up: V * h.size - grip[1] * s, size: s, front: true, spin: this.arm.angle + h.spin, pivot: [grip[0], grip[1]], tint: body.tint, wash: h.wash, shine: h.shine }, ...(lay.fists ? [{ ...body, img: lay.fists, y: body.y + 0.024, rim: undefined }] : []));
    }
    let warp: Mood['warp']; if (this.warp) { const w = this.warp, q = (this.t - w.born) / w.life; if (q >= 1) this.warp = null; else { const [x, y] = lay.aim(w.x, w.y, w.z); warp = [x, 1 - y, q * 0.95, w.k * (1 - q)]; } }
    const wash: Mood['wash'] = this.chill > 0.02 ? [0.62, 0.85, 1.35, this.chill * 0.5] : this.gloom > 0.01 ? [0.3, 0.24, 0.33, this.gloom * 0.85] : undefined, dim = this.gloom * 0.03; this.mood = { cam: m, pace: move / Math.max(1, dt), set: lay.set ?? null, aura: c ? (mixed(c, 0.6) as [number, number, number]) : undefined, warp, wash, burst: [this.flash[0] - dim, this.flash[1] - dim, this.flash[2] - dim] }; return { figures, mood: this.mood };
  }
  private place(lay: Layout) { const b = this.fight!.boss, h = this.hero; h.hx = -0.34 * lay.wide; h.hz = 0; h.size = lay.hero; this.foes.forEach((a, i) => { [a.hx, a.hz] = lay.place(i); a.size = b ? Math.min(lay.foe * (b.size ?? 1.7), lay.hero * 1.95) : lay.foe; }); }

  /** The foe under a point of the picture, from 0 to 1 across and down. */
  touch(u: number, v: number): number { let best = -1, near = 1; this.foes.forEach((a, i) => { if (a.dead) return; const p = this.spot(a, 0, 0.5), [x, y] = this.lay.aim(p.x, p.y, p.z), q = this.spot(a, 0.5, 0.5), [e] = this.lay.aim(q.x, q.y, q.z), d = Math.max(Math.abs(u - x), Math.abs(v - y) * this.lay.tall) / Math.max(0.01, e - x); if (d < near) { near = d; best = i; } }); return best; }

  /** A boss's name stands across the picture. */
  get titled() { return !!this.banner && !this.banner.gold; }
  /** Bars, numbers and words, on top of the picture. `foot` is how much of its foot something else covers. `px` is the size of a square of the map on the page. */
  overlay(pen: CanvasRenderingContext2D, vw: number, vh: number, px: number, dpr: number, foot = 0) {
    const f = this.fight!, lay = this.lay, see = (p: { x: number; y: number; z: number }) => { const [u, v] = lay.aim(p.x, p.y, p.z); return [u * vw, v * vh] as const; }, count = f.foes.filter((q) => q.hp > 0).length; pen.save(); pen.textAlign = 'center'; pen.lineJoin = 'round';
    if (this.red > 0) { const g = pen.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.32, vw / 2, vh / 2, Math.hypot(vw, vh) * 0.52); g.addColorStop(0, '#a0100000'); g.addColorStop(1, `rgba(170,14,6,${0.55 * this.red})`); pen.fillStyle = g; pen.fillRect(0, 0, vw, vh); }
    const intro = f.boss && this.t < this.free && this.outcome === 'on' && !this.enraged && this.bossWas > 0 && this.t < 2700;
    if (!f.stranger && !this.cheer && this.outcome !== 'dead') this.foes.forEach((a, i) => { if (a.gone || (a.dead && a.bar < 0.5)) return; if (f.boss && this.foes.length === 1) return; const [x, y] = see(this.spot(a, 0, 1.04)), w = Math.max(px * 0.9, Math.min(px * 1.7, vw * 0.2)), t = Math.max(3 * dpr, px * 0.1); pen.fillStyle = '#0d0506cc'; pen.fillRect(x - w / 2 - dpr, y - dpr, w + 2 * dpr, t + 2 * dpr); pen.fillStyle = '#ffe9c4'; pen.fillRect(x - w / 2, y, (w * a.bar) / a.max, t); pen.fillStyle = this.frozen ? '#7fc0ff' : '#ff6a4c'; pen.fillRect(x - w / 2, y, (w * a.hp) / a.max, t); if (count > 1 && i === this.target && !a.dead && !this.busy) { const Y = y - t * 1.4 - (this.calm ? 0 : Math.abs(Math.sin(this.t / 260)) * t * 0.7), s = px * 0.15; pen.fillStyle = '#edb84f'; pen.strokeStyle = '#1b0709'; pen.lineWidth = dpr * 2; pen.beginPath(); pen.moveTo(x - s, Y - s * 1.2); pen.lineTo(x + s, Y - s * 1.2); pen.lineTo(x, Y); pen.closePath(); pen.stroke(); pen.fill(); } });
    if (f.boss && this.foes.length === 1 && !this.cheer && !intro && this.outcome !== 'dead' && !this.foes[0].dead) { const a = this.foes[0], w = Math.min(vw * 0.72, 560 * dpr), x = vw / 2, y = 44 * dpr, t = 10 * dpr; pen.font = `400 ${Math.round(26 * dpr)}px "Pirata One", serif`; pen.lineWidth = 5 * dpr; pen.strokeStyle = '#120507'; pen.strokeText(f.boss.name, x, y - 9 * dpr); pen.fillStyle = '#f7e9da'; pen.fillText(f.boss.name, x, y - 9 * dpr); pen.fillStyle = '#0d0506dd'; pen.fillRect(x - w / 2 - 2 * dpr, y - 2 * dpr, w + 4 * dpr, t + 4 * dpr); pen.fillStyle = '#ffe9c4'; pen.fillRect(x - w / 2, y, (w * a.bar) / a.max, t); pen.fillStyle = this.frozen ? '#7fc0ff' : this.enraged ? '#ff3f22' : '#d8432e'; pen.fillRect(x - w / 2, y, (w * a.hp) / a.max, t); pen.fillStyle = '#edb84f'; pen.fillRect(x - 1 * dpr, y - 2 * dpr, 2 * dpr, t + 4 * dpr); }
    if (!f.stranger && !this.cheer && this.outcome === 'on' && !intro && this.most > 0) { const [x, y] = see(this.spot(this.hero, 0, 0)); let [hx] = see({ ...this.spot(this.hero, 0, 0), x: this.lay.sx + 0.5 + this.hero.hx }); const hp = this.heroHp(this.hp), w = Math.max(px * 1.1, Math.min(px * 1.9, vw * 0.2)), t = Math.max(4 * dpr, px * 0.12), Y = Math.min(vh - 26 * dpr, y + px * 0.16), z = Math.max(13 * dpr, px * 0.26); void x; hx = Math.max(hx, w / 2 + 8 * dpr); pen.fillStyle = '#0d0506cc'; pen.fillRect(hx - w / 2 - dpr, Y - dpr, w + 2 * dpr, t + 2 * dpr); pen.fillStyle = '#ffe9c4'; pen.fillRect(hx - w / 2, Y, (w * this.heroBar) / this.most, t); pen.fillStyle = hp < 70 ? '#ff6a4c' : '#7fc46a'; pen.fillRect(hx - w / 2, Y, (w * hp) / this.most, t); pen.font = `700 ${Math.round(z)}px "Alegreya Sans", sans-serif`; pen.lineWidth = z * 0.22; pen.strokeStyle = '#1b0709'; pen.strokeText(String(hp), hx, Y + t + z); pen.fillStyle = '#f7e9da'; pen.fillText(String(hp), hx, Y + t + z); }
    // numbers leap up, hang, and fade
    this.words = this.words.filter((w) => this.t - w.born < 900); for (const w of this.words) { const q = (this.t - w.born) / 900, [x, y] = see(w), pop = this.calm ? 1 : q < 0.1 ? 0.95 + (q / 0.1) * 0.4 : q < 0.2 ? 1.35 - ((q - 0.1) / 0.1) * 0.35 : 1, s = px * (0.36 + w.big * 0.42) * pop, up = this.calm ? 0 : px * (Math.sin(Math.min(1, q * 1.5) * 1.57) * 0.72), X = clamp(x + (this.calm ? 0 : w.side * px * 0.3 * q), s, vw - s), Y = Math.max(s * 1.1, y - up); pen.globalAlpha = Math.min(1, 3 * (1 - q)); pen.font = `700 ${Math.round(s)}px "Alegreya Sans", sans-serif`; pen.lineWidth = Math.max(3 * dpr, s * 0.2); pen.strokeStyle = '#1b0709'; pen.strokeText(w.text, X, Y); pen.fillStyle = w.color; pen.fillText(w.text, X, Y); if (w.sub) { const z = Math.max(12 * dpr, s * 0.42); pen.font = `700 ${Math.round(z)}px "Alegreya Sans", sans-serif`; pen.lineWidth = Math.max(3 * dpr, z * 0.2); pen.strokeText(w.sub, X, Y + z); pen.fillText(w.sub, X, Y + z); } } pen.globalAlpha = 1;
    const b = this.banner; if (b) { const q = (this.t - b.born) / b.life; if (q >= 1) this.banner = null; else { const boss = !!f.boss, k = this.calm ? 1 : Math.min(1, q * 7), o = Math.min(1, (1 - q) * 6), size = Math.min(vw * (boss ? 0.13 : 0.12), (boss ? 84 : 64) * dpr), y = boss && !b.gold ? Math.min(vh * 0.8, vh - foot - size * 0.78) /* clear of the last words said, which lie along the foot of the picture on a phone */ : vh * 0.24, s = size * (1 + (1 - ease(k)) * 0.5); pen.globalAlpha = k * o; if (boss) { const g = pen.createLinearGradient(0, y - size * 1.4, 0, y + size * 1.2); g.addColorStop(0, '#0a040500'); g.addColorStop(0.5, '#0a0405c0'); g.addColorStop(1, '#0a040500'); pen.fillStyle = g; pen.fillRect(0, y - size * 1.4, vw, size * 2.6); } pen.font = `400 ${Math.round(s)}px "Pirata One", serif`; const fit = Math.min(1, (vw * 0.9) / pen.measureText(b.text).width); if (fit < 1) pen.font = `400 ${Math.round(s * fit)}px "Pirata One", serif`; pen.strokeStyle = '#1b0709'; pen.lineWidth = s * 0.14; pen.strokeText(b.text, vw / 2, y, vw * 0.94); pen.fillStyle = b.gold ? '#ffd257' : '#fbeedd'; pen.fillText(b.text, vw / 2, y, vw * 0.94); if (b.sub) { pen.font = `500 ${Math.round(size * 0.4)}px "Alegreya Sans", sans-serif`; pen.lineWidth = size * 0.08; pen.strokeText(b.sub, vw / 2, y + size * 0.56, vw * 0.9); pen.fillStyle = '#edc98f'; pen.fillText(b.sub, vw / 2, y + size * 0.56, vw * 0.9); } pen.globalAlpha = 1; } }
    if (f.boss && !this.calm) { const T = this.t, k = this.outcome === 'on' ? 1 - clamp((T - 2300) / 400) : this.outcome === 'won' && !this.cheer && this.foes.every((a) => a.dead) ? 1 : 0; if (k > 0) { pen.fillStyle = '#000'; const H = Math.round(vh * 0.075 * ease(k)); pen.fillRect(0, 0, vw, H); pen.fillRect(0, vh - H, vw, H); } }
    pen.restore();
  }
}
const SMALL = 64;
/** The hero has no pictures of his weapons, so they are drawn here: one row, a square each, upright with the grip at the foot. */
export function weaponSheet(): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = SMALL * ARMS.length; c.height = SMALL; const g = c.getContext('2d')!, STEEL = ['#5d6673', '#98a4b3', '#dfe8f0'], WOOD = ['#4a2d17', '#75492a', '#a06d3f'], GILT = ['#7a5416', '#c08a2a', '#f0c65a'];
  ARMS.forEach((_, k) => {
    const X = k * SMALL, box = (x: number, y: number, w: number, h: number, ink: string[]) => { g.fillStyle = ink[1]; g.fillRect(X + x, y, w, h); g.fillStyle = ink[2]; g.fillRect(X + x, y, Math.max(1, Math.floor(w / 3)), h); g.fillStyle = ink[0]; g.fillRect(X + x + w - Math.max(1, Math.floor(w / 4)), y, Math.max(1, Math.floor(w / 4)), h); }, tip = (y: number, h: number, w: number, ink: string[]) => { for (let i = 0; i < h; i++) { const v = Math.max(1, Math.round((w * (i + 1)) / h)); box(32 - Math.floor(v / 2), y + i, v, 1, ink); } }, curve = (f: (i: number) => [number, number, number], a: number, b: number, ink: string[]) => { for (let i = a; i < b; i++) { const [x, w] = f(i); box(Math.round(x), i, w, 1, ink); } };
    const hilt = (y: number, w: number) => { box(30, y, 5, 62 - y, WOOD); box(32 - w / 2, y - 3, w, 4, GILT); box(29, 59, 7, 4, GILT); }, pole = (y: number, w = 4) => box(32 - w / 2, y, w, 62 - y, WOOD);
    if (k === 0) { hilt(44, 18); box(28, 14, 8, 28, STEEL); tip(4, 10, 8, STEEL); } else if (k === 1) { pole(12, 5); box(18, 6, 28, 15, STEEL); box(16, 8, 4, 11, STEEL); box(44, 8, 4, 11, STEEL); } else if (k === 2) { pole(8, 5); for (let i = 0; i < 20; i++) { const w = 9 + Math.round(Math.sin((i / 19) * 3.14) * 5) + (i > 9 ? 3 : 0); box(34, 8 + i, w, 1, STEEL); } box(26, 12, 7, 8, STEEL); }
    else if (k === 3) { box(29, 2, 6, 60, WOOD); box(28, 2, 8, 5, GILT); box(28, 56, 8, 5, GILT); } else if (k === 4) { box(30, 34, 5, 28, WOOD); box(28, 20, 9, 16, WOOD); box(26, 4, 13, 18, WOOD); for (const [x, y] of [[24, 8], [38, 12], [25, 17]]) box(x, y, 3, 3, STEEL); } else if (k === 5) { hilt(48, 16); box(24, 44, 3, 10, GILT); box(31, 8, 3, 38, STEEL); tip(2, 7, 3, STEEL); }
    else if (k === 6) { pole(5, 5); for (let i = 0; i < 30; i++) { const w = 8 + Math.round(((Math.abs(i - 15) / 15) ** 1.4) * 7); box(35, 5 + i, w, 1, STEEL); } box(24, 13, 8, 13, STEEL); } else if (k === 7) { pole(24, 4); curve((i) => [30 + Math.sin((i / 26) * 1.6) * 3 - (i < 6 ? (6 - i) : 0), 9 - (i < 5 ? 5 - i : 0), 0], 1, 26, STEEL); box(28, 25, 9, 4, GILT); } else if (k === 8) { hilt(47, 14); curve((i) => [30 + ((44 - i) / 42) ** 2 * 11, i < 8 ? Math.max(1, i - 2) : 6, 0], 3, 45, STEEL); }
    else if (k === 9) { pole(14, 4); tip(1, 8, 10, STEEL); for (let i = 0; i < 6; i++) box(32 - 5 + i * 0.7, 9 + i, 10 - i * 1.3, 1, STEEL); box(28, 28, 8, 7, STEEL); } else if (k === 10) { pole(12, 3); tip(1, 8, 6, STEEL); box(29, 9, 6, 5, STEEL); box(24, 14, 16, 2, STEEL); } else if (k === 11) { for (let i = 0; i < 60; i++) { const w = Math.sin((i / 59) * 3.14); box(Math.round(26 + w * 16), 2 + i, 4, 1, WOOD); } g.fillStyle = '#e8dfca'; g.fillRect(X + 27, 3, 1, 58); box(40, 27, 5, 9, GILT); }
    else if (k === 12) { hilt(46, 24); box(27, 11, 10, 34, STEEL); tip(2, 9, 10, STEEL); g.fillStyle = STEEL[0]; g.fillRect(X + 32, 14, 1, 30); } else { box(30, 10, 6, 50, WOOD); for (let i = 0; i < 44; i++) { const w = Math.sin((i / 43) * 3.14); box(10 + i, Math.round(20 - w * 10), 1, 4, STEEL); } g.fillStyle = '#e8dfca'; for (let i = 0; i < 44; i++) g.fillRect(X + 10 + i, 21 + Math.round((1 - Math.abs(i - 22) / 22) * 5), 1, 1); box(31, 4, 3, 24, STEEL); }
  });
  // a dark edge, as the figures have
  const d = g.getImageData(0, 0, c.width, SMALL), a = d.data, was = new Uint8Array(c.width * SMALL); for (let i = 0; i < was.length; i++) was[i] = a[i * 4 + 3] ? 1 : 0; for (let y = 0; y < SMALL; y++) for (let x = 0; x < c.width; x++) { const i = y * c.width + x; if (was[i]) { a[i * 4 + 3] = 255; continue; } if ((x && was[i - 1]) || (x < c.width - 1 && was[i + 1]) || (y && was[i - c.width]) || (y < SMALL - 1 && was[i + c.width])) { a[i * 4] = 22; a[i * 4 + 1] = 12; a[i * 4 + 2] = 14; a[i * 4 + 3] = 255; } } g.putImageData(d, 0, 0); return c;
}

/** Several rounds told as one exchange: what the hero did to each foe, then what the foes did, by the one who did most of it. If that one fell in these rounds, its blows come first, for the dead do not strike. */
export function condense(events: readonly Event[], fell: (i: number) => boolean): Event[] {
  const rest: Event[] = [], hits = new Map<number, [number, number]>(), harm = new Map<number, number>(); let hurt = 0, blows = 0, missed = -1, dodged = -1;
  for (const e of events) {
    if (e.e === 'hitFoe') { const h = hits.get(e.i) ?? [0, 0]; hits.set(e.i, [h[0] + e.amount, h[1] + 1]); } else if (e.e === 'missFoe') missed = e.i;
    else if (e.e === 'hurt') { hurt += e.amount; blows++; if (e.by !== undefined) harm.set(e.by, (harm.get(e.by) ?? 0) + e.amount); } else if (e.e === 'foeMiss') dodged = e.by ?? dodged; else rest.push(e);
  }
  const mine: Event[] = [...hits].map(([i, [amount, blows]]) => ({ e: 'hitFoe' as const, i, amount, blows })); if (!mine.length && missed >= 0) mine.push({ e: 'missFoe', i: missed });
  const by = hurt ? [...harm].sort((a, b) => b[1] - a[1])[0]?.[0] : dodged >= 0 ? dodged : undefined, theirs: Event[] = hurt ? [{ e: 'hurt', amount: hurt, by, blows }] : by !== undefined ? [{ e: 'foeMiss', by }] : [];
  return by !== undefined && fell(by) ? [...theirs, ...mine, ...rest] : [...mine, ...theirs, ...rest];
}
