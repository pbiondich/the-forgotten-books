// The theme as notes (page/music/theme.ts) against the trace of what the original wrote to the sound chip: every note of all three voices, its pitch, its start and its end.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readdirSync, readFileSync, statSync } from 'node:fs';
import { needs, perform, SEATS } from '../page/music/band.ts';
import { seat, tail } from '../page/music/hall.ts';
import { broken, read, voices } from '../page/music/notes.ts';
import { PIECES } from '../page/music/pieces.ts';
import { lift, type Table } from '../page/music/takes.ts';
import { COUNTS, ORDER, SPEED, theme, VOICES } from '../page/music/theme.ts';

const trace = JSON.parse(readFileSync(new URL('../../../research/extraction/media/audio-traces/legacy_music.json', import.meta.url), 'utf8')).songs['11'].ticks_with_writes as [number, [number, number][]][];
interface Heard { from: number; to: number; m: number; off: number }
/** What each voice of the chip played: a note runs from the write that opens its gate to the one that closes it. */
function heard(): Heard[][] {
  const reg = new Array(25).fill(0), out: Heard[][] = [[], [], []], open: (Heard | null)[] = [null, null, null], CLOCK = 1022727; // the NTSC machine
  for (const [tick, writes] of trace) for (const [r, v] of writes) {
    reg[r] = v; if (r % 7 !== 4 || r > 20) continue; const voice = (r - 4) / 7, was = open[voice]; if (was) { was.to = tick; out[voice].push(was); open[voice] = null; }
    if (v & 1) { const hz = ((reg[voice * 7] + 256 * reg[voice * 7 + 1]) * CLOCK) / 2 ** 24, m = 69 + 12 * Math.log2(hz / 440); open[voice] = { from: tick, to: 0, m: Math.round(m), off: Math.abs(m - Math.round(m)) }; }
  }
  return out;
}
/** Which chip voice has the tune, the middle and the bass in each part; the original passes them round. */
const SEAT: Record<string, [number, number, number]> = { opening: [2, 1, 0], leap: [2, 0, 1], rock: [2, 0, 1], alone: [2, 0, 1], walk: [0, 1, 2], run: [2, 1, 0], close: [2, 1, 0] };
const START = 122, TICKS = 10; // the original waits 120 ticks and opens its first gate on the third; a count is ten ticks

test('the theme as written is the theme as the chip plays it', () => {
  const chip = heard(), used = [0, 0, 0]; let bar = 0, worst = 0, count = 0;
  for (const part of ORDER) {
    const v = VOICES[part], from = START + bar * COUNTS * TICKS, to = from + v.bars * COUNTS * TICKS, late = bar >= 50 ? 2 : 0; // from the fiftieth bar on the original runs two ticks late, a rounding in its own tables, which we do not copy
    const mine = (seat: number) => chip[SEAT[part][seat]].filter((n) => n.from >= from - 5 && n.from < to - 5);
    [v.tune, v.middle, v.bass].forEach((text, seat) => {
      if (!text) return; const want = read(text).filter((n) => n.m !== null), got = mine(seat); assert.equal(got.length, want.length, `${part} at bar ${bar}, voice ${seat}: number of notes`);
      want.forEach((w, i) => { const g = got[i], at = from + late + w.t * TICKS, end = at + w.d * TICKS - 2, where = `${part} at bar ${bar}, voice ${seat}, note ${i}`; assert.equal(g.m, w.m, where + ': pitch'); assert.ok(g.off < 0.06, where + ': in tune'); worst = Math.max(worst, Math.abs(g.from - at), Math.abs(g.to - end)); assert.ok(Math.abs(g.from - at) <= 1, `${where}: starts at ${g.from}, not ${at}`); assert.ok(Math.abs(g.to - end) <= 1, `${where}: ends at ${g.to}, not ${end}`); count++; }); used[SEAT[part][seat]] += got.length;
      const last = want[want.length - 1], sum = read(text).reduce((s, n) => s + n.d, 0); assert.ok(sum === v.bars * COUNTS || part === 'close', `${part}, voice ${seat}: ${sum} counts for ${v.bars} bars after note ${last.m}`);
    });
    if (part === 'alone') { // the two other voices double the tune in turn, and add nothing
      const tune = read(v.tune).filter((n) => n.m !== null); for (const n of tune) assert.ok([0, 1].some((c) => chip[c].some((g) => Math.abs(g.from - (from + n.t * TICKS)) <= 1 && g.m === n.m)), 'the tune is doubled'); const others = [...mine(1), ...mine(2)]; assert.equal(others.length, tune.length); used[0] += mine(1).length; used[1] += mine(2).length;
    }
    bar += v.bars;
  }
  assert.deepEqual(used, chip.map((c) => c.length), 'every note the chip played is written down'); assert.equal(bar, 75); assert.ok(worst <= 1); assert.ok(count > 1100);
});

const table = JSON.parse(readFileSync(new URL('../page/music/takes.json', import.meta.url), 'utf8')) as Table, tapes = new URL('../page/music/takes/', import.meta.url);
test('the setting plays every written note, at its time and for its length', () => {
  const t = theme(); let bar = 0, all = 0; assert.equal(t.len, 75 * COUNTS); assert.equal((t.len * 60) / t.bpm, 150);
  for (const part of ORDER) { const v = VOICES[part]; for (const text of [v.tune, v.middle, v.bass]) for (const n of read(text)) { if (n.m === null) continue; all++; const at = bar * COUNTS + n.t; assert.ok(t.notes.some((g) => g.way !== 'drum' && g.way !== 'pad' && Math.abs(g.t - at) < 1e-6 && (g.m - n.m!) % 12 === 0 && g.d >= n.d * 0.66), `${part}, bar ${bar}: ${n.m} at ${n.t} is not played`); } bar += v.bars; }
  assert.equal(all, 1121); // with the 36 doublings of the part that goes alone, the 1157 of the trace
  for (const n of t.notes) if (n.i === 'timpani' || n.i === 'roll') assert.equal(n.m, 36, 'the kettledrum stays on C');
});
test('every piece can be read and played by the band we have', () => {
  for (const [name, make] of Object.entries(PIECES)) {
    const t = make(), want = needs(t, table); assert.equal(t.name, name); assert.equal(t.len % t.beats, 0); assert.equal(t.round, name !== 'theme');
    for (const n of t.notes) { assert.ok(SEATS[n.i], `${name}: nobody plays ${n.i}`); assert.ok(n.t >= 0 && n.t < t.len && n.d > 0, `${name}: ${n.i} at ${n.t} for ${n.d}`); assert.ok(n.v > 0 && n.v <= 1.3); if (table.band[n.i].how !== 'stroke') assert.ok(Math.min(...table.band[n.i].takes.map((k) => Math.abs(k.m! - n.m))) <= (n.i === 'horn' ? 4.1 : 3.2), `${name}: no recording near ${n.i} ${n.m}`); }
    let kept = 0; for (const [tape, l] of want) for (const { take, until } of l) kept += Math.min(take.long, until) * table.tapes[tape].rate * 4 * (take.one ? 1 : 2); assert.ok(kept < 62e6, `${name} keeps ${(kept / 1e6).toFixed(0)} MB`);
  }
});
test('a piece that goes round is full to its last bar and ends no line in the air', () => {
  for (const make of Object.values(PIECES)) { const t = make(); if (!t.round) continue; const end = Math.max(...t.notes.filter((n) => n.way === 'line' || n.way === 'pad').map((n) => n.t + n.d)); assert.ok(end <= t.len + 0.01, `${t.name} runs ${end - t.len} counts over`); const a = perform(t, table, 0), b = perform(t, table, 1); assert.ok(a.some((p, i) => p.take !== b[i]?.take), 'the second time is not note for note the first'); assert.deepEqual(perform(t, table, 2), a, 'and the third is the first again'); }
});
test('a note begins and ends in silence and never jumps', () => {
  for (const make of Object.values(PIECES)) for (const p of perform(make(), table)) { let at = -9, was = 0; assert.ok(p.stop > p.at && p.skip >= 0 && p.rate > 0.5 && p.rate < 2, `${p.kind} at ${p.at}`); for (const q of p.moves) { assert.ok(q.at >= at - 1e-9, `${p.kind} at ${p.at}: moves in order`); assert.ok(q.to >= 0 && q.to < 6, `${p.kind}: ${q.to}`); if (q.how === 'set' && q.at > p.at) assert.equal(q.to, was); at = q.at; was = q.to; } assert.equal(was, 0); }
});
test('every real note has its source, and every source is free of rights', () => {
  for (const [name, l] of Object.entries(table.libraries)) { assert.ok(['CC0-1.0', 'Public domain'].includes(l.licence), `${name}: ${l.licence}`); assert.match(l.address, /^https:/); assert.match(l.commit, /^[0-9a-f]{40}$/); }
  assert.deepEqual(readdirSync(tapes).sort(), Object.keys(table.tapes).map((t) => t + '.mp3').sort()); const size = readdirSync(tapes).reduce((s, f) => s + statSync(new URL(f, tapes)).size, 0); assert.ok(size < 9e6, `the tapes are ${size} bytes`);
  const end = new Map<string, number>(); for (const [kind, k] of Object.entries(table.band)) { assert.ok(SEATS[kind.split('.')[0]], kind); for (const t of k.takes) { assert.ok(t.file && table.libraries[t.from], `${kind}: ${t.file} from ${t.from}`); assert.ok(t.at >= (end.get(k.tape) ?? 0), 'laid one after another'); end.set(k.tape, t.at + t.long); assert.ok(t.at + t.long <= table.tapes[k.tape].seconds + 0.1); } }
});
test('a held note goes round without a jump, and what is never heard is not kept', () => {
  const rate = 8000, x = Float32Array.from({ length: rate * 3 }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 330 * i) / rate)), take = { at: 0.1, long: 2.35, k: 1, rise: 0, m: 64, from: '', file: '' }, c = lift([x], 0, rate, 'hold', take), y = c.ch[0], [a, b] = c.loop!.map((t) => Math.round(t * rate));
  assert.equal(b, y.length); assert.ok(b - a > rate / 2); assert.ok(Math.abs(y[a] - y[b - 1]) < 0.2); for (const v of y) assert.ok(Math.abs(v) < 0.56); const short = lift([x], 0, rate, 'hold', take, 0.5); assert.equal(short.loop, null); assert.equal(short.ch[0].length, rate / 2);
});
test('the hall answers every seat, dies away, and is the same every time', () => {
  for (const i of Object.keys(SEATS)) { const h = seat(i, 22050); assert.equal(h.length, 4); assert.deepEqual(h, seat(i, 22050)); for (const x of h) for (const v of x) assert.ok(Number.isFinite(v) && Math.abs(v) < 2, i); }
  const t = tail(22050); for (const x of t) { const e = (a: number, b: number) => x.slice(a * 22050, b * 22050).reduce((s, v) => s + v * v, 0); assert.ok(e(0, 0.5) > 20 * e(1, 1.5) && e(1, 1.5) > 5 * e(2, 2.5)); assert.ok(Math.abs(x[x.length - 1]) < 1e-4); }
});
test('chords and broken chords are read as they are meant', () => {
  assert.deepEqual(voices('C3+E3:6 G3 | r:3 A3+C4'), ['C3:6 G3:6 r:3 A3:3', 'E3:6 r:6 r:3 C4:3']); assert.deepEqual(broken('lute', 1, 'C3+E3+G3:6 D3+F3+A3:3', '1:3 2:1.5 3')({ bars: 1, beats: 12 })[0].map((n) => [n.t, n.m]), [[0, 48], [3, 52], [4.5, 55], [6, 50]]);
});
