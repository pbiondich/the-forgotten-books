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

interface Take { file: string; subtune: number; ticks: number; ends: boolean }
const LEAD = 30, TICK = 1000 / 60, FILES = ['legacy_music.sid', 'legacy_sfx_1.sid', 'legacy_sfx_2.sid', 'legacy_sfx_3.sid'];
/** The recordings themselves, inside game.js: not every host serves a file of this kind. The second is never asked for. */
const SIDS: Record<string, Uint8Array> = { 'legacy_music.sid': music, 'legacy_sfx_1.sid': first, 'legacy_sfx_3.sid': third };
const calls = new Map(table.sounds.filter((s) => s.sid).map((s) => [s.call, { take: s.sid![0] as Take, holds: !!(s.sid![0] as { holds?: boolean }).holds }] as const));
/** What is about you rather than what you do: a swell, a torch, the hum of a case. */
const NEAR = new Set([3, 5, 9]), SILENCE = 1, HUSH = 2;
/** Which piece suits which place. EMPTY until they are written: new pieces in the manner of the original's theme, for the open lands, towns, the museum and dungeons, castle, fortress and
 *  fights. A piece is a SID file of its own in data/sounds/ and a song in it; it goes round when it ends. The theme itself belongs to the title and the ending. */
const PIECES: Partial<Record<Where['place'] | 'fight' | 'alarm', { file: string; subtune: number; ticks: number }>> = {};
const pieceFor = (w: Where) => (w.fight && PIECES.fight) || (w.alarm && PIECES.alarm) || PIECES[w.place] || null;
/** A sound for a call, or for the nearest level that was recorded. */
function find(id: number, level?: number) { if (level === undefined) return calls.get(`SYSQ1,${id}`); let best = calls.get(`SYSQ2,${level},${id}`), off = 1; while (!best && off < 130) { best = calls.get(`SYSQ2,${level - off},${id}`) ?? calls.get(`SYSQ2,${level + off},${id}`); off++; } return best ?? calls.get(`SYSQ1,${id}`); }

export class Sound implements Noise {
  playing = false; private ctx: AudioContext | null = null; /** What makes the sound, kept so that nothing throws it away. */ private node: AudioNode | null = null; private tell: ((m: unknown, move?: Transferable[]) => void) | null = null; private wanted: 'title' | 'ending' | null = null; private near = ''; private ready: Promise<void> | null = null; private kept = new Map<string, Uint8Array>();
  constructor() { const wake = () => { if (prefs.sound) void this.open(); }; for (const e of ['pointerdown', 'keydown', 'touchend'] as const) addEventListener(e, wake, { capture: true, passive: true }); for (const f of FILES) if (SIDS[f]) this.kept.set(f, SIDS[f]); document.addEventListener('visibilitychange', () => { if (document.hidden) void this.ctx?.suspend(); else if (prefs.sound) void this.ctx?.resume(); }); }
  /** A browser lets a page sound only once it has been touched. */
  private open() { if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume(); return this.ready; } return (this.ready = this.make().catch(() => { /* no sound in this browser */ })); }
  private async make() {
    const C = window.AudioContext ?? (window as any).webkitAudioContext; if (!C) return; const ctx = (this.ctx = new C({ latencyHint: 'interactive' })); void ctx.resume();
    if (ctx.audioWorklet) try { await ctx.audioWorklet.addModule('voice.js'); const n = new AudioWorkletNode(ctx, 'voice', { numberOfInputs: 0, outputChannelCount: [1] }); n.connect(ctx.destination); this.node = n; this.tell = (m) => n.port.postMessage(m); } catch { /* the other way */ }
    if (!this.tell) { const e = new Engine(ctx.sampleRate), n = ctx.createScriptProcessor(2048, 0, 1); n.onaudioprocess = (x) => e.mix(x.outputBuffer.getChannelData(0)); n.connect(ctx.destination); this.node = n; this.tell = (m) => e.hear(m); } // a page that did not come over a safe connection (a home server) has no worklets
    for (const [f, b] of this.kept) this.tell({ file: f, bytes: b }); this.volume(); if (this.wanted) this.music(this.wanted);
  }
  volume() { const on = prefs.sound ? 1 : 0; this.tell?.({ gain: { near: 0.45 * prefs.effects * on, deed: 0.95 * prefs.effects * on, theme: prefs.music * on } }); }
  private start(part: Part, t: Take, goes: boolean, cut: number) { const o: Order = { part, file: t.file, song: t.subtune, ticks: goes ? 0 : t.ticks, cut }; this.tell?.({ start: o }); }
  play(id: number, level?: number) {
    if (id === SILENCE || id === HUSH) { this.hush(); return 0; } const s = find(id, level); if (!s) return 0; const goes = s.holds || !s.take.ends, part: Part = NEAR.has(id) ? 'near' : 'deed'; if (part === 'near') { const k = `${id},${level}`; if (k === this.near) return 0; this.near = k; } // what goes on already is not begun afresh at every step
    this.start(part, s.take, goes, LEAD); return part === 'near' || goes ? 0 : s.take.ticks * TICK;
  }
  tone(t: readonly number[]) { const s = calls.get(`SYSQ3,${t.join(',')}`); if (!s) return 0; this.start('deed', s.take, s.holds, LEAD); return s.take.ticks * TICK; }
  poke(pokes: Pokes) { this.tell?.({ pokes }); }
  hush() { this.near = ''; this.tell?.({ stop: 'near' }); this.tell?.({ stop: 'deed' }); }
  private piece: unknown = null;
  where(w: Where | null) { const p = w && pieceFor(w); if (p === this.piece) return; this.piece = p; if (!p) { if (!this.playing) this.tell?.({ stop: 'theme' }); return; } this.start('theme', { ...p, ends: false }, true, 0); }
  music(which: 'title' | 'ending' | null) { this.wanted = which; this.playing = !!which; if (!which) { this.tell?.({ stop: 'theme' }); return; } const m = table.music[which === 'title' ? 0 : 1].sid[0]; if (this.tell && this.kept.has(m.file)) { this.start('theme', m, false, 0); this.wanted = null; } }
}
