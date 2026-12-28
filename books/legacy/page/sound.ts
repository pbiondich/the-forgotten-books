// The page's sound: which of the original's recordings answers each call for one, and the way to the engine that plays them (page/sound/).
// data/sounds.json names every sound by the call the original made for it, `SYSQ1,19` or `SYSQ2,3,9`; the game's events carry the same numbers.
import table from '../data/sounds.json' with { type: 'json' };
import type { Noise, Where } from './noise.ts';
import { prefs } from './prefs.ts';
import music from '../data/sounds/legacy_music.sid';
import first from '../data/sounds/legacy_sfx_1.sid';
import third from '../data/sounds/legacy_sfx_3.sid';
import { Engine, type Order, type Part } from './sound/engine.ts';
import type { Pokes } from './sound/made.ts';
import { Player } from './music/player.ts';
import { Recording } from './music/recording.ts';
import type { Table } from './music/takes.ts';
import takes from './music/takes.json' with { type: 'json' };
import { Band, pieceAt } from './score.ts';

interface Take { file: string; subtune: number; ticks: number; ends: boolean }
const LEAD = 30, TICK = 1000 / 60, FILES = ['legacy_music.sid', 'legacy_sfx_1.sid', 'legacy_sfx_2.sid', 'legacy_sfx_3.sid'];
/** The recordings themselves, inside game.js: not every host serves a file of this kind. The second is never asked for. */
const SIDS: Record<string, Uint8Array> = { 'legacy_music.sid': music, 'legacy_sfx_1.sid': first, 'legacy_sfx_3.sid': third };
const calls = new Map(table.sounds.filter((s) => s.sid).map((s) => [s.call, { take: s.sid![0] as Take, holds: !!(s.sid![0] as { holds?: boolean }).holds }] as const));
/** What is about you rather than what you do: a swell, a torch, the hum of a case. */
const NEAR = new Set([3, 5, 9]), SILENCE = 1, HUSH = 2;
/** A sound for a call, or for the nearest level that was recorded. */
function find(id: number, level?: number) { if (level === undefined) return calls.get(`SYSQ1,${id}`); let best = calls.get(`SYSQ2,${level},${id}`), off = 1; while (!best && off < 130) { best = calls.get(`SYSQ2,${level - off},${id}`) ?? calls.get(`SYSQ2,${level + off},${id}`); off++; } return best ?? calls.get(`SYSQ1,${id}`); }

export class Sound implements Noise {
  playing = false; private ctx: AudioContext | null = null; /** What makes the sound, kept so that nothing throws it away. */ private node: AudioNode | null = null; private tell: ((m: unknown, move?: Transferable[]) => void) | null = null; /** The theme that is asked for, and the one the chip is playing. */ private theme: 'title' | 'ending' | null = null; private chip: 'title' | 'ending' | null = null; private place: Where | null = null; private band: Band | null = null; /** The band could not play this theme: the chip has it to the end. */ private without = false; private loud: GainNode | null = null; private recording: Recording | null = null; private near = ''; private ready: Promise<void> | null = null; private kept = new Map<string, Uint8Array>();
  constructor() { const wake = () => { if (!prefs.sound) return; void this.open(); if (prefs.look === 'solid') this.recording?.touched(); }; for (const e of ['pointerdown', 'keydown', 'touchend'] as const) addEventListener(e, wake, { capture: true, passive: true }); for (const f of FILES) if (SIDS[f]) this.kept.set(f, SIDS[f]); document.addEventListener('visibilitychange', () => { if (document.hidden) void this.ctx?.suspend(); else if (prefs.sound) void this.ctx?.resume(); this.band?.show(!document.hidden); }); }
  /** A browser lets a page sound only once it has been touched. */
  private open() { if (this.ctx) { this.band?.show(!document.hidden); if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume(); return this.ready; } return (this.ready = this.make().catch(() => { /* no sound in this browser */ })); }
  private async make() {
    const C = window.AudioContext ?? (window as any).webkitAudioContext; if (!C) return; const ctx = (this.ctx = new C({ latencyHint: 'interactive' })); void ctx.resume(); this.hire(C);
    if (ctx.audioWorklet) try { await ctx.audioWorklet.addModule('voice.js'); const n = new AudioWorkletNode(ctx, 'voice', { numberOfInputs: 0, outputChannelCount: [1] }); n.connect(ctx.destination); this.node = n; this.tell = (m) => n.port.postMessage(m); } catch { /* the other way */ }
    if (!this.tell) { const e = new Engine(ctx.sampleRate), n = ctx.createScriptProcessor(2048, 0, 1); n.onaudioprocess = (x) => e.mix(x.outputBuffer.getChannelData(0)); n.connect(ctx.destination); this.node = n; this.tell = (m) => e.hear(m); } // a page that did not come over a safe connection (a home server) has no worklets
    for (const [f, b] of this.kept) this.tell({ file: f, bytes: b }); this.volume();
  }
  /** The band has a clock of its own, so that a piece can stand still while the effects go on. A browser that cannot have it keeps to the chip. */
  private hire(C: typeof AudioContext) {
    try {
      const ctx = new C({ latencyHint: 'playback' }), gate = ctx.createGain(), loud = (this.loud = ctx.createGain()); gate.gain.value = 0; loud.gain.value = 0; gate.connect(loud).connect(ctx.destination); let on: boolean | null = null; void ctx.resume();
      const band = new Player(ctx, gate, 'music/', takes as unknown as Table), theme = (this.recording = new Recording(ctx, gate, 'music/')); let last: Player | Recording = band;
      this.band = new Band({ player: { play: (p, fade) => { if (p !== 'theme') { last = band; return band.play(p, fade); } last = theme; return theme.play(); }, stop: (fade) => { band.stop(fade); theme.stop(); }, get ready() { return last.ready; }, get sounding() { return last.sounding; } }, run: (go) => { theme.run(go); if (go === on && ctx.state === (go ? 'running' : 'suspended')) return; on = go; void (go ? ctx.resume() : ctx.suspend()).catch(() => {}); },
        gate: (to, over) => { const t = ctx.currentTime, g = gate.gain, v = g.value; g.cancelScheduledValues(t); if (!over) g.setValueAtTime(to, t); else { g.setValueAtTime(v, t); g.linearRampToValueAtTime(to, t + over); } } }, (p) => { if (p === 'theme') this.without = true; this.settle(); }); this.band.show(!document.hidden);
    } catch { this.band = this.recording = null; }
  }
  /** Who plays, and what: in the new look the band, in the look of 1987 and wherever the band cannot be had the chip. */
  private settle() {
    const heard = prefs.sound && prefs.music > 0, band = this.band, solid = prefs.look === 'solid' && !!band && !(this.theme && this.without), piece = this.theme ? 'theme' as const : pieceAt(this.place); if (band) band.want(solid && heard ? piece : null, !this.theme && !!this.place, !!this.place && !this.theme);
    const chip = this.theme && !solid ? this.theme : null; if (!this.tell || chip === this.chip) return; this.chip = chip; if (!chip) this.tell({ stop: 'theme' }); else this.start('theme', table.music[chip === 'title' ? 0 : 1].sid[0], false, 0);
  }
  /** What the music costs just now, for the readout. */
  cost() { return this.band?.cost() ?? null; }
  volume() { const on = prefs.sound ? 1 : 0; this.tell?.({ gain: { near: 0.45 * prefs.effects * on, deed: 0.95 * prefs.effects * on, theme: prefs.music * on } }); this.loud?.gain.setTargetAtTime(prefs.music * on, this.loud.context.currentTime, 0.05); this.settle(); }
  private start(part: Part, t: Take, goes: boolean, cut: number) { const o: Order = { part, file: t.file, song: t.subtune, ticks: goes ? 0 : t.ticks, cut }; this.tell?.({ start: o }); }
  play(id: number, level?: number) {
    if (id === SILENCE || id === HUSH) { this.hush(); return 0; } const s = find(id, level); if (!s) return 0; const goes = s.holds || !s.take.ends, part: Part = NEAR.has(id) ? 'near' : 'deed'; if (part === 'near') { const k = `${id},${level}`; if (k === this.near) return 0; this.near = k; } // what goes on already is not begun afresh at every step
    this.start(part, s.take, goes, LEAD); return part === 'near' || goes ? 0 : s.take.ticks * TICK;
  }
  tone(t: readonly number[]) { const s = calls.get(`SYSQ3,${t.join(',')}`); if (!s) return 0; this.start('deed', s.take, s.holds, LEAD); return s.take.ticks * TICK; }
  poke(pokes: Pokes) { this.tell?.({ pokes }); }
  hush() { this.near = ''; this.tell?.({ stop: 'near' }); this.tell?.({ stop: 'deed' }); }
  where(w: Where | null) { const p = this.place; if (p?.place === w?.place && p?.fight === w?.fight && p?.alarm === w?.alarm) return; this.place = w; this.settle(); }
  music(which: 'title' | 'ending' | null) { this.playing = !!which; if (which === this.theme) return; this.theme = which; this.without = !!which && !!this.band && !this.band.can('theme'); this.settle(); }
}
