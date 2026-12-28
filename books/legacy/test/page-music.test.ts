// The band in the page: the right piece for the place, one piece at a time, the chip where the band cannot be had. What it sounds like is measured elsewhere (docs/page.md); here a player that only takes notes stands in.
import './page/bare.ts';
import assert from 'node:assert/strict'; import { existsSync, readdirSync, readFileSync } from 'node:fs'; import { registerHooks } from 'node:module'; import { fileURLToPath } from 'node:url'; import test from 'node:test';
import { Band, FADE, KEEP, LATE, PATIENCE, pieceAt, SULK, type Clock, type Piece, type Plays } from '../page/score.ts'; import { needs } from '../page/music/band.ts'; import { PIECES } from '../page/music/pieces.ts'; import takes from '../page/music/takes.json' with { type: 'json' }; import type { Table } from '../page/music/takes.ts'; import type { Place } from '../src/state.ts';

/** A clock that is wound by hand, and a player whose tapes take a while. */
class Wound implements Clock {
  t = 0; private n = 0; private list = new Map<number, [number, () => void]>(); set = (f: () => void, ms: number) => { this.list.set(++this.n, [this.t + ms, f]); return this.n; }; clear = (k: unknown) => { this.list.delete(k as number); }; now = () => this.t;
  async go(ms: number) { const end = this.t + ms; for (;;) { await new Promise((ok) => setImmediate(ok)); const next = [...this.list].filter(([, [at]]) => at <= end).sort((a, b) => a[1][0] - b[1][0])[0]; if (!next) break; this.list.delete(next[0]); this.t = Math.max(this.t, next[1][0]); next[1][1](); } this.t = end; await new Promise((ok) => setImmediate(ok)); }
}
function room(o: { takes?: number; missing?: Piece[]; never?: boolean } = {}) {
  const clock = new Wound(), log: string[] = [], alive = new Set<string>(), lost: Piece[] = []; let most = 0, turn = 0, gate = 0, runs = false;
  const player: Plays = { ready: 700, get sounding() { return alive.size ? 9 : 0; }, stop() { turn++; if (alive.size) log.push(`stop ${[...alive]}`); alive.clear(); }, async play(name) { const mine = ++turn; if (o.never) await new Promise(() => {}); await new Promise<void>((ok) => clock.set(ok, o.takes ?? 700)); if (mine !== turn) return; if (o.missing?.includes(name as Piece)) throw new Error('no tape'); alive.add(name); most = Math.max(most, alive.size); log.push(name); } };
  const band = new Band({ player, gate: (to) => { gate = to; }, run: (on) => { runs = on; } }, (p) => lost.push(p), clock); return { clock, log, alive, lost, band, most: () => most, gate: () => gate, runs: () => runs, at: (p: Piece | null) => band.want(p, true, true) };
}
test('each place has its own piece, and no place another’s', () => {
  const at = (place: Place, x = {}) => pieceAt({ place, fight: false, alarm: false, ...x }); assert.equal(at('overworld'), 'land'); assert.equal(at('museum'), 'museum'); for (const p of ['town', 'dungeon', 'castle', 'fortress'] as const) assert.equal(at(p), null, p); assert.equal(at('overworld', { fight: true }), null); assert.equal(pieceAt(null), null);
  for (const p of ['theme', 'land', 'museum']) assert.ok(p in PIECES);
});
test('in and out of a door quickly: the piece goes on as if nothing had been', async () => { const r = room(); r.at('land'); await r.clock.go(3000); assert.deepEqual([...r.alive], ['land']); for (let i = 0; i < 6; i++) { r.at('museum'); await r.clock.go(PATIENCE / 2); r.at('land'); await r.clock.go(200); assert.equal(r.gate(), 1); } await r.clock.go(9000); assert.deepEqual(r.log, ['land']); });
test('twenty changes of place, at every pace, leave one piece alive and never two', async () => {
  for (const pace of [100, 900, PATIENCE + 100, PATIENCE + FADE + 200, 6000]) { const r = room(); for (let i = 0; i < 20; i++) { r.at((['land', 'museum', null] as const)[i % 3]); await r.clock.go(pace); assert.ok(r.alive.size <= 1); } r.at('museum'); await r.clock.go(9000); assert.deepEqual([...r.alive], ['museum'], `pace ${pace}`); assert.equal(r.most(), 1); assert.equal(r.gate(), 1); assert.ok(r.runs()); }
});
test('where no piece plays the last one stands still, goes on when he comes back, and is let go in the end', async () => { const r = room(); r.at('land'); await r.clock.go(3000); r.at(null); await r.clock.go(5000); assert.equal(r.gate(), 0); assert.ok(!r.runs()); assert.equal(r.band.cost(), null); r.at('land'); await r.clock.go(100); assert.equal(r.gate(), 1); assert.ok(r.runs()); assert.deepEqual(r.log, ['land']); r.at(null); await r.clock.go(KEEP + 5000); assert.equal(r.alive.size, 0); });
test('a tape that is missing, or never comes: the chip is told, and it is not asked for again at once', async () => {
  const r = room({ missing: ['theme'] }); r.band.want('theme', false, false); await r.clock.go(2000); assert.deepEqual(r.lost, ['theme']); assert.equal(r.band.now, null); assert.ok(!r.band.can('theme')); r.at('land'); await r.clock.go(4000); assert.deepEqual([...r.alive], ['land']); await r.clock.go(SULK); assert.ok(r.band.can('theme'));
  const s = room({ never: true }); s.band.want('theme', false, false); await s.clock.go(LATE + 100); assert.deepEqual(s.lost, ['theme']); s.band.want(null, false, false); await s.clock.go(100); assert.equal(s.band.now, null);
});
test('out of sight it stands still', async () => { const r = room(); r.at('land'); await r.clock.go(3000); r.band.show(false); assert.ok(!r.runs()); r.band.show(true); assert.ok(r.runs()); });

// ---- the whole of page/sound.ts, with a browser's sound that only takes notes
const asked: string[] = [], sent: any[] = []; let missing = false; class Knob { value = 0; setTargetAtTime() {} cancelScheduledValues() {} setValueAtTime(v: number) { this.value = v; } linearRampToValueAtTime(v: number) { this.value = v; } setValueCurveAtTime() {} }
class Node0 { gain = new Knob(); playbackRate = new Knob(); buffer = null; port = { postMessage: (m: any) => sent.push(m) }; connect(x: unknown) { return x; } disconnect() {} start() {} stop() {} }
class Ctx { sampleRate = 44100; currentTime = 0; state = 'running'; destination = {}; audioWorklet = { addModule: async () => {} }; async resume() { this.state = 'running'; } async suspend() { this.state = 'suspended'; } createGain() { return Object.assign(new Node0(), { context: this }); } }
Object.assign(globalThis, { window: { AudioContext: Ctx }, AudioWorkletNode: Node0, fetch: async (u: string) => { asked.push(u); if (missing) return { ok: false }; return new Promise(() => {}); } });
registerHooks({ load: (url, context, next) => (url.endsWith('.sid') ? { format: 'module', shortCircuit: true, source: `export default Uint8Array.from(${JSON.stringify([...readFileSync(fileURLToPath(url))])})` } : next(url, context)) }); // as the build takes them in
const { Sound } = await import('../page/sound.ts'), { prefs } = await import('../page/prefs.ts'), rest = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const chip = () => sent.filter((m) => m.start?.part === 'theme').length;
test('the look decides who plays the title; without a tape the chip does; in 1987 nothing is fetched', async () => {
  const start = async (look: 'solid' | 'original') => { asked.length = sent.length = 0; prefs.look = look; const s = new Sound(); await (s as any).open(); return s; };
  let s = await start('original'); s.music('title'); s.where({ place: 'overworld', fight: false, alarm: false }); await rest(PATIENCE + 100); assert.equal(chip(), 1); assert.equal(asked.length, 0);
  s = await start('solid'); s.music('title'); await rest(50); assert.equal(chip(), 0); assert.match(asked[0], /^music\/\w+\.mp3$/); prefs.look = 'original'; s.volume(); await rest(20); assert.equal(chip(), 1, 'the look was changed at the title'); s.music(null);
  missing = true; s = await start('solid'); s.music('title'); await rest(50); assert.equal(chip(), 1); s.volume(); assert.equal(chip(), 1, 'and it is not begun again'); s.music(null); assert.ok(sent.some((m) => m.stop === 'theme'));
  s = await start('solid'); prefs.sound = false; s.where({ place: 'museum', fight: false, alarm: false }); await rest(PATIENCE + 100); assert.equal(asked.length, 0, 'nothing is fetched for whoever wants no sound'); prefs.sound = true;
});
test('every tape a piece needs is there to be fetched, and is the one the band was cut from', () => { const want = new Set(['theme', 'land', 'museum'].flatMap((p) => [...needs(PIECES[p](), takes as unknown as Table).keys()])), at = (d: string) => new URL(`../${d}/`, import.meta.url); for (const t of want) assert.ok(existsSync(new URL(`${t}.mp3`, at('web/music'))), t); for (const f of readdirSync(at('page/music/takes'))) assert.ok(readFileSync(new URL(f, at('page/music/takes'))).equals(readFileSync(new URL(f, at('web/music')))), f); });
