// All the game's music and sound, behind a few named calls.
//
//   sound.music('landor')            play a theme; asking for the one already playing does nothing
//   sound.sting('victory')           a short flourish over the top; the theme dips and comes back
//   sound.fx('hit.blade', { pan })   one sound now, or `delay` ms from now
//   sound.step('grass')              a footfall
//   sound.foe(monster)               a creature's cry, by its number in the game's list
//   sound.air({ sea: 0.6, rain: 1 }) how loud each part of the surroundings should be; the rest falls silent
//   sound.mood({ night: 1, heat: 0 })  thins a theme out at night, or adds choir and drums in a hard fight
//
// A browser keeps a page silent until the first tap or key, so everything waits for that by itself.
// `src/sound/scene.ts` decides what suits the moment; most threads need only `fx`.
import { Bank, loopOf, type Key } from './sound/bank.ts';
import { Player, needs, type Mood } from './sound/orchestra.ts';
import { score, type Cue } from './sound/score.ts';
/** The echo must have the rate of the device it plays on, or the browser refuses it. More samples a second also add up to a louder echo, so it is turned down to match. */
async function atRate(b: AudioBuffer, rate: number) {
  if (b.sampleRate === rate) return b; const o = new OfflineAudioContext(b.numberOfChannels, Math.ceil(b.duration * rate), rate), s = o.createBufferSource(), g = o.createGain(); g.gain.value = b.sampleRate / rate; s.buffer = b; s.connect(g).connect(o.destination); s.start(); return o.startRendering();
}
export type { Cue } from './sound/score.ts';

export type Ground = 'grass' | 'snow' | 'forest' | 'sand' | 'stone' | 'wood' | 'mud' | 'rock' | 'carpet' | 'water' | 'hoof' | 'wing';
export type Cry = 'growl' | 'roar' | 'hiss' | 'buzz' | 'shriek' | 'moan' | 'squelch' | 'click' | 'shout' | 'splash';
export type Bed = 'sea' | 'rain' | 'wind' | 'leaves' | 'night' | 'fire' | 'cave' | 'crowd' | 'marsh' | 'magic';
/** Things heard only now and then. The number is how lively they are, 0 to 1. */
export type Stray = 'birds' | 'gulls' | 'owls' | 'wolves' | 'crows' | 'drips' | 'thunder' | 'bells' | 'anvil' | 'creaks';
export type Air = Partial<Record<Bed | Stray, number>>;
/** Every one-off sound, with how loud it sits. */
const FX = {
  tap: 0.2, open: 0.24, close: 0.24, page: 0.22, coin: 0.26, coins: 0.34, deny: 0.16, equip: 0.4, eat: 0.4, card: 0.36, 'card.flip': 0.36, 'card.shuffle': 0.34, chip: 0.4, 'chips.lost': 0.24, payout: 0.26, 'payout.big': 0.34, ball: 0.36, 'ball.rest': 0.3, roll: 0.36, drink: 0.34,
  bump: 0.4, arrive: 0.3, slab: 0.5, rumble: 0.7, spark: 0.8, door: 0.55, gate: 0.6, locked: 0.4, chest: 0.5, trap: 0.6, stairs: 0.5, prize: 0.4, heal: 0.4,
  swing: 0.42, 'swing.heavy': 0.42, 'swing.thrust': 0.42, bow: 0.6, 'hit.blade': 0.85, 'hit.blunt': 0.68, 'hit.arrow': 0.74, 'hit.armor': 0.74, crit: 0.8, miss: 0.22, block: 0.44, hurt: 0.7, fall: 0.6, dust: 0.34, meet: 0.7, alarm: 0.5,
  'missile.cast': 0.32, 'missile.hit': 0.55, 'fire.cast': 0.5, 'fire.hit': 0.8, sonic: 0.48, 'time.stop': 0.55, 'time.go': 0.4, fizzle: 0.36, ward: 0.44, curse: 0.56, vanish: 0.32, thunder: 0.6, 'thunder.far': 0.55, creak: 0.3, 'cry.growl': 0.4, 'cry.roar': 0.45, 'cry.hiss': 0.34, 'cry.buzz': 0.3, 'cry.shriek': 0.34, 'cry.moan': 0.4, 'cry.squelch': 0.4, 'cry.click': 0.6, 'cry.shout': 0.4, 'cry.splash': 0.5,
} as const;
export type Fx = keyof typeof FX;
/** Every footfall is made equally loud, so these say how firm each ground is. */
const STEP: Record<Ground, number> = { grass: 0.16, snow: 0.2, forest: 0.17, sand: 0.14, stone: 0.24, wood: 0.31, mud: 0.21, rock: 0.18, carpet: 0.22, water: 0.16, hoof: 0.26, wing: 0.2 };
const BEDS: Record<Bed, number> = { sea: 0.6, rain: 0.5, wind: 0.6, leaves: 0.36, night: 0.42, fire: 0.5, cave: 0.7, crowd: 0.42, marsh: 0.5, magic: 0.36 };
/** [sounds, seconds between them when at their liveliest, loudness, echo] */
const STRAYS: Record<Stray, [string[], number, number, number]> = {
  birds: [['bird.a', 'bird.b', 'bird.c', 'bird.d'], 3, 0.085, 0.25], gulls: [['gull'], 11, 0.09, 0.25], owls: [['owl'], 17, 0.1, 0.5], wolves: [['wolf'], 45, 0.09, 0.8], crows: [['crow'], 14, 0.16, 0.3], drips: [['drip'], 2.4, 0.2, 1.1],
  thunder: [['thunder', 'thunder.far', 'thunder.far'], 20, 0.62, 0.3], bells: [['toll'], 24, 0.16, 0.8], anvil: [['anvil'], 9, 0.13, 0.5], creaks: [['creak'], 19, 0.14, 0.7],
};
const MANY: Record<string, number> = {}; const versions = (n: string) => (MANY[n] ??= /^step/.test(n) ? 8 : /^(hit|swing|bird|cry|miss|hurt|coin|drip|crow|gull|chatter|block|thunder|creak|card|chip|ball|tap)/.test(n) ? 3 : 1);
/** What each of the game's 43 creatures sounds like, by its number. */
const CRIES: Cry[] = ['moan', 'shriek', 'shout', 'growl', 'shout', 'splash', 'splash', 'splash', 'click', 'shriek', 'hiss', 'growl', 'roar', 'growl', 'hiss', 'growl', 'growl', 'squelch', 'squelch', 'buzz', 'shriek', 'squelch', 'click', 'moan', 'click', 'squelch', 'roar', 'click', 'moan', 'click', 'click', 'hiss', 'splash', 'moan', 'click', 'growl', 'squelch', 'shout', 'squelch', 'hiss', 'splash', 'roar', 'shriek'];

interface Settings { on: boolean; music: number; fx: number }
const STORE = 'questron2-sound';
const loud = (v: number) => v * v; // so that the slider feels even

class Sound {
  settings: Settings = { on: true, music: 0.8, fx: 0.9 }; readonly bank = new Bank();
  private ctx: AudioContext | null = null; private out!: GainNode; private musicBus!: GainNode; private duck!: GainNode; private fxBus!: GainNode; private hall!: GainNode; private musicHall!: GainNode; private fxHall!: GainNode;
  private now: { cue: Cue; p: Player | null; at: number } | null = null; private old: Player[] = []; private stings: Player[] = []; private kept = new Map<Cue, number>(); private wish: Cue | null = null; private feel: Mood = { night: 0, heat: 0 };
  private beds = new Map<Bed, { src: AudioBufferSourceNode; g: GainNode; to: number }>(); private around: Air = {}; private due = new Map<Stray, number>(); private last = new Map<string, number>(); private voices = 0; private heard = 0; private timer = 0; private listeners = new Set<() => void>();

  constructor() {
    try { Object.assign(this.settings, localStorage.getItem('questron2-landor-mute') === '1' ? { on: false } : {}, JSON.parse(localStorage.getItem(STORE) ?? '{}')); } catch { /* storage may be blocked */ }
    const wake = () => this.wake(); for (const e of ['pointerdown', 'pointerup', 'keydown', 'touchend', 'click']) addEventListener(e, wake, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { const c = this.ctx; if (!c) return; if (document.hidden) { this.out.gain.setTargetAtTime(0, c.currentTime, 0.05); setTimeout(() => { if (document.hidden) void c.suspend(); }, 350); } else { void c.resume(); this.level(); } });
    this.prepare('title');
  }
  /** Has the browser let the page make sound yet? */
  get awake() { return this.ctx?.state === 'running'; }
  /** When a tap last started the engine. */ wokeAt = -1e9;
  onChange(f: () => void) { this.listeners.add(f); }
  /** Start the engine. Called by itself on the first tap or key. */
  wake() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.wokeAt = performance.now(); if (this.ctx.state !== 'running' && !document.hidden) void this.ctx.resume(); return; }
    if (!this.settings.on) return; this.wokeAt = performance.now();
    try {
      const c = (this.ctx = new AudioContext({ latencyHint: 'interactive' })), gain = (to: AudioNode, v = 1) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
      const guard = c.createDynamicsCompressor(); guard.threshold.value = -8; guard.knee.value = 8; guard.ratio.value = 14; guard.attack.value = 0.004; guard.release.value = 0.18; const trim = gain(c.destination, 0.74); guard.connect(trim); // catches the few moments when everything lands at once
      this.out = gain(guard, 0); const echo = c.createConvolver(); echo.normalize = false; echo.connect(this.out); void this.bank.get('h').then((b) => atRate(b, c.sampleRate)).then((b) => { echo.buffer = b; }).catch(() => { /* no echo; the rest still plays */ });
      this.hall = gain(echo); this.musicBus = gain(this.out); this.duck = gain(this.musicBus); this.musicHall = gain(this.hall); this.fxBus = gain(this.out); this.fxHall = gain(this.hall);
      this.level(); c.onstatechange = () => { for (const f of this.listeners) f(); }; void c.resume(); this.timer = window.setInterval(() => this.tick(), 90);
      const common: Key[] = []; for (const n of ['swing', 'hit.blade', 'hit.blunt', 'hurt', 'miss', 'meet', 'tap', 'coin', 'step.grass', 'step.forest', 'step.sand', 'step.rock', 'step.stone', 'fall', 'dust', 'door', 'chest', 'prize', 'missile.cast', 'missile.hit', 'fire.cast', 'fire.hit']) for (let i = 0; i < this.many(n); i++) common.push(`x:${n}:${i}`); this.bank.want(common, true);
      if (this.wish) this.begin(this.wish); this.air(this.around); this.prepare('victory', 'battle');
    } catch { this.ctx = null; /* no sound on this machine */ }
  }
  /** Get themes ready before they are needed. */
  prepare(...cues: Cue[]) { if (this.settings.on) for (const c of cues) this.bank.want(needs(score(c))); }
  set(change: Partial<Settings>) { Object.assign(this.settings, change); try { localStorage.setItem(STORE, JSON.stringify(this.settings)); } catch { /* convenience only */ } if (this.settings.on) this.wake(); this.level(); for (const f of this.listeners) f(); }
  private level() { const c = this.ctx, s = this.settings; if (!c) return; const t = c.currentTime; this.out.gain.setTargetAtTime(s.on ? 1 : 0, t, 0.06); for (const [g, v] of [[this.musicBus, loud(s.music) * 0.95], [this.musicHall, loud(s.music) * 0.95], [this.fxBus, loud(s.fx) * 1.05], [this.fxHall, loud(s.fx) * 1.05]] as const) g.gain.setTargetAtTime(v, t, 0.06); }

  // ---- music ------------------------------------------------------------------------------------
  get playing() { return this.now?.cue ?? this.wish; }
  /** Change the theme. `quick` cuts in on the next beat, as for a fight; otherwise the two cross slowly. Null lets the music die away. */
  music(cue: Cue | null, quick = QUICK.has(cue!)) {
    if (cue === this.wish) return; this.wish = cue; if (cue) this.prepare(cue); const c = this.ctx; if (!c) return;
    const n = this.now, t = c.currentTime + 0.05; if (n?.p) { this.kept.set(n.cue, n.p.mark(t)); n.p.fade(t, quick ? 0.35 : 2.2); this.old.push(n.p); } this.now = null; if (cue) this.begin(cue, quick);
  }
  private begin(cue: Cue, quick = true) {
    const c = this.ctx!, t = score(cue); this.now = { cue, p: null, at: 0 }; const mine = this.now, first = [...needs({ ...t, notes: t.notes.filter((n) => n.t < 24) })];
    const go = () => { if (this.now !== mine || mine.p) return; const from = quick && QUICK.has(cue) ? 0 : this.kept.get(cue) ?? 0; mine.p = new Player(c, this.bank, t, this.duck, this.musicHall, c.currentTime + (quick ? 0.12 : 0.7), this.feel, from, quick ? 0 : 1.6); this.tick(); };
    if (this.bank.left === 0 || first.every((k) => this.bank.has(k))) go(); else { this.bank.want(needs(t), true); this.bank.want(first, true); void Promise.all(first.map((k) => this.bank.get(k))).then(go); setTimeout(go, quick ? 700 : 2600); } // a late player joins in; the band does not wait
  }
  mood(m: Partial<Mood>) { const f = { ...this.feel, ...m }; if (Math.abs(f.night - this.feel.night) + Math.abs(f.heat - this.feel.heat) < 0.04) return; this.feel = f; if (this.ctx) this.now?.p?.setMood(f, this.ctx.currentTime, 3); }
  /** A flourish. The theme steps back for it, then returns. */
  sting(name: 'victory' | 'promotion') {
    const c = this.ctx; if (!c || !this.settings.on) return; const t = score(name), keys = [...needs(t)]; this.bank.want(keys, true);
    const asked = c.currentTime; void Promise.all(keys.map((k) => this.bank.get(k))).then(() => { const at = c.currentTime + 0.04; if (at - asked > 1.2) return; const p = new Player(c, this.bank, t, this.musicBus, this.musicHall, at, this.feel); p.schedule(at + 60); this.stings.push(p); const long = (t.len * 60) / t.bpm; this.duck.gain.cancelScheduledValues(at); this.duck.gain.setTargetAtTime(name === 'victory' ? 0.22 : 0.05, at, 0.08); this.duck.gain.setTargetAtTime(1, at + long * 0.8, 0.7); setTimeout(() => { p.shut(); this.stings.splice(this.stings.indexOf(p), 1); }, (long + 5) * 1000); });
  }

  // ---- single sounds ------------------------------------------------------------------------------
  fx(name: Fx, o: { pan?: number; gain?: number; delay?: number; pitch?: number; echo?: number } = {}) { this.shot(name, FX[name] * (o.gain ?? 1), o.pan ?? 0, (o.delay ?? 0) / 1000, o.pitch ?? 1, o.echo ?? 0.16); }
  /** Let something make its own noise, at the loudness of the other sounds. */
  raw(play: (c: AudioContext, to: AudioNode) => void) { const c = this.ctx; if (c?.state === 'running' && this.settings.on && this.settings.fx) play(c, this.fxBus); }
  step(on: Ground, gain = 1) {
    const c = this.ctx; if (!c) return; if (on === 'water' || on === 'wing') { const t = this.last.get('ride') ?? 0; if (c.currentTime - t < 0.62) return; this.last.set('ride', c.currentTime); }
    this.foot = -this.foot; this.shot(`step.${on}`, STEP[on] * gain * (0.72 + Math.random() * 0.4), this.foot * 0.07, Math.random() * 0.012, (1 + this.foot * 0.025) * (0.94 + Math.random() * 0.12), this.room);
  }
  private foot = 1;
  /** A creature speaks: on meeting, or `dying` for the deeper last cry. */
  foe(monster: number, o: { pan?: number; delay?: number; dying?: boolean; gain?: number } = {}) { this.shot(`cry.${CRIES[monster] ?? 'growl'}`, 0.4 * (o.gain ?? 1), o.pan ?? 0.2, (o.delay ?? 0) / 1000, (o.dying ? 0.76 : 1) * (0.9 + ((monster * 37) % 23) / 100), 0.2); }
  /** How much the place rings: 0.1 out of doors, 0.6 in a hall, 1 in a cave. */
  room = 0.1;
  /** One of a sound's versions, never the same twice running. */
  private another(name: string, n: number) { if (n < 2) return 0; const was = this.turn.get(name) ?? -1; let v = (Math.random() * (n - 1)) | 0; if (v >= was && was >= 0) v++; this.turn.set(name, v); return v; }
  private turn = new Map<string, number>();
  private many(name: string) { return this.bank.recorded(name) || versions(name); }
  private shot(name: string, gain: number, pan: number, wait: number, pitch: number, echo: number) {
    const c = this.ctx; if (!c || c.state !== 'running' || !this.settings.on || !this.settings.fx) return; const was = this.last.get(name) ?? -9, at = c.currentTime + wait; if (at - was >= 0 && at - was < 0.028) return; if (this.voices > 28 && gain < 0.35) return; this.last.set(name, at);
    const n = this.many(name), pick = this.another(name, n), key: Key = `x:${name}:${pick}`, b = this.bank.has(key);
    const play = (b: AudioBuffer) => { const late = c.currentTime - at; if (late > 0.16) return; const src = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), e = c.createGain(); src.buffer = b; src.playbackRate.value = pitch * (n > 1 ? 0.95 + Math.random() * 0.1 : 1); g.gain.value = gain; p.pan.value = Math.max(-1, Math.min(1, pan)); e.gain.value = Math.max(echo, this.room * 0.7); src.connect(g); g.connect(p).connect(this.fxBus); g.connect(e).connect(this.fxHall); this.voices++; this.heard++; src.onended = () => { this.voices--; p.disconnect(); e.disconnect(); }; src.start(Math.max(at, c.currentTime)); };
    if (b) play(b); else { if (n > 1) for (let i = 0; i < n; i++) { const other = this.bank.has(`x:${name}:${i}`); if (other) { play(other); this.bank.want([key]); return; } } void this.bank.get(key).then(play); }
  }

  // ---- what surrounds you ------------------------------------------------------------------------
  air(now: Air) {
    this.around = now; const c = this.ctx; if (!c) return; const t = c.currentTime;
    for (const name of Object.keys(BEDS) as Bed[]) {
      const v = (now[name] ?? 0) * BEDS[name], live = this.beds.get(name); if (live) { if (Math.abs(live.to - v) > 0.004) { live.to = v; live.g.gain.setTargetAtTime(v, t, 0.9); } continue; } if (v < 0.01) continue;
      const g = c.createGain(); g.gain.value = 0; const bed = { src: c.createBufferSource(), g, to: v }; this.beds.set(name, bed);
      void this.bank.get(`b:${name}`).then((b) => { const lp = loopOf(b)!; bed.src.buffer = b; bed.src.loop = true; bed.src.loopStart = lp[0]; bed.src.loopEnd = lp[1]; bed.src.connect(g).connect(this.fxBus); bed.src.start(c.currentTime, Math.random() * lp[1]); g.gain.setTargetAtTime(bed.to, c.currentTime, 0.9); });
    }
    for (const s of Object.keys(STRAYS) as Stray[]) if (!now[s]) this.due.delete(s); else if (!this.due.has(s)) this.due.set(s, t + 0.6 + Math.random() * STRAYS[s][1] * 0.7);
  }
  private tick() {
    const c = this.ctx!; if (c.state !== 'running') return; const t = c.currentTime;
    this.now?.p?.schedule(t + 1.3); this.old = this.old.filter((p) => { if (t < p.ended + 2) return true; p.shut(); return false; });
    for (const [s, at] of this.due) if (t >= at) { const life = this.around[s] ?? 0, [all, gap, v, echo] = STRAYS[s]; this.due.set(s, t + (gap / Math.max(0.15, life)) * (0.4 + Math.random() * 1.2)); this.shot(all[(Math.random() * all.length) | 0], v * (0.4 + Math.random() * 0.6) * (0.5 + life * 0.5), (Math.random() - 0.5) * 1.5, 0, 1, echo); }
    for (const [name, b] of this.beds) if (b.to === 0 && b.src.buffer && b.g.gain.value < 0.0008) { b.src.stop(); b.g.disconnect(); this.beds.delete(name); }
  }
  /** For testing. */
  get state() { return { ctx: this.ctx?.state, now: this.now?.cue, beat: this.ctx && this.now?.p?.beat(this.ctx.currentTime), missed: this.now?.p?.missed, beds: [...this.beds.keys()], left: this.bank.left, hands: this.bank.hands, voices: this.voices, heard: this.heard, feel: this.feel, air: this.around }; }
}
const QUICK = new Set<Cue>(['battle', 'battle2', 'boss', 'chase', 'defeat']);
export const sound = new Sound();
