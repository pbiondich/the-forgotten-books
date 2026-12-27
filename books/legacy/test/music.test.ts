// The theme as notes (page/music/theme.ts) against the trace of what the original wrote to the sound chip: every note of all three voices, its pitch, its start and its end.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { DRUMS, lay, made, SEATS } from '../page/music/band.ts';
import { read } from '../page/music/notes.ts';
import { Choice, lift, REACH, type Table } from '../page/music/takes.ts';
import { makeSynth } from '../page/music/synth.ts';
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

test('the setting plays the written notes and no others', () => {
  const t = theme(), written: { from: number; to: number; pc: number }[] = []; let bar = 0; for (const part of ORDER) { const v = VOICES[part]; for (const text of [v.tune, v.middle, v.bass]) for (const n of read(text)) if (n.m !== null) written.push({ from: bar * COUNTS + n.t, to: bar * COUNTS + n.t + n.d, pc: n.m % 12 }); bar += v.bars; }
  assert.equal(t.len, 75 * COUNTS); assert.equal((t.len * 60) / t.bpm, 150);
  for (const n of t.notes) { assert.ok(SEATS[n.i], n.i); if (DRUMS.has(n.i)) continue; if (n.i === 'timpani') { assert.equal(n.m, 36); continue; } assert.ok(written.some((w) => w.pc === n.m % 12 && Math.abs(w.from - n.t) < 0.06), `${n.i} ${n.m} at ${n.t.toFixed(2)} is not in the original`); }
});
test('the instruments can be made anywhere, always come out the same, and join at their loops', () => {
  const synth = (0, eval)(`(${makeSynth.toString()})()`) as ReturnType<typeof makeSynth>, again = makeSynth(); // from its text alone, as a background worker gets it
  assert.deepEqual([...synth.voices, ...synth.drums].sort(), Object.keys(SEATS).sort());
  for (const name of Object.keys(SEATS)) {
    const m = made(name, name === 'timpani' || name === 'cellos' ? 36 : name === 'flute' ? 84 : 60), a = synth.voice(name, m), b = again.voice(name, m); assert.deepEqual(a.ch[0].subarray(0, 4000), b.ch[0].subarray(0, 4000), name);
    for (const x of a.ch) { let top = 0; for (const v of x) { assert.ok(Number.isFinite(v)); top = Math.max(top, Math.abs(v)); } assert.ok(top > 0.05 && top < 1.2, `${name}: peak ${top}`); if (!a.loop) { assert.ok(Math.abs(x[x.length - 1]) < 0.01, `${name} is cut off`); continue; } const from = Math.round(a.loop[0] * a.rate), to = x.length; let step = 0; for (let i = from + 1; i < to; i++) step = Math.max(step, Math.abs(x[i] - x[i - 1])); assert.ok(Math.abs(x[from] - x[to - 1]) <= step, `${name}: a click at the loop`); }
  }
});
test('a note begins and ends in silence and never jumps', () => {
  const count = 60 / SPEED; for (const n of theme().notes) { const l = lay(n, count); assert.ok(l.stop > l.from && l.from >= 0); let at = -1; for (const q of l.moves) { assert.ok(q.at >= at, `${n.i} at ${n.t}: moves in order`); assert.ok(q.to >= 0 && q.to < 2.5); at = q.at; } assert.equal(l.moves[l.moves.length - 1].to, 0); }
});

const table = JSON.parse(readFileSync(new URL('../page/music/takes.json', import.meta.url), 'utf8')) as Table, tape = readFileSync(new URL('../page/music/takes.mp3', import.meta.url));
test('every real note has its source, and every source is free of rights', () => {
  assert.ok(tape.length < 2.2e6, `the tape is ${tape.length} bytes`); let end = 0;
  for (const [name, l] of Object.entries(table.libraries)) { assert.ok(['CC0-1.0', 'Public domain'].includes(l.licence), `${name}: ${l.licence}`); assert.match(l.address, /^https:/); assert.match(l.commit, /^[0-9a-f]{40}$/); }
  for (const [inst, kind] of Object.entries(table.band)) { assert.ok(SEATS[inst], inst); for (const t of kind.takes) { assert.ok(t.file && table.libraries[t.from], `${inst}: ${t.file} from ${t.from}`); if (t.also) assert.ok(table.libraries[t.alsoFrom!]); assert.ok(t.at >= end, 'laid one after another'); end = t.at + t.long; } }
  assert.ok(!table.silent && !table.gain, 'the table of our own band, not of a trial');
});
test('the band has a real note for everything in the theme, within reach, and seldom the same one twice running', () => {
  const c = new Choice(table), last = new Map<string, unknown>(); let all = 0, same = 0;
  for (const n of theme().notes) { const t = c.pick(n.i, n.m, n.v); assert.ok(t, `${n.i} ${n.m}`); if (table.band[n.i].how !== 'stroke') assert.ok(Math.abs(t.m! - n.m) <= (table.band[n.i].reach ?? REACH)); all++; if (last.get(n.i) === t) same++; last.set(n.i, t); }
  assert.ok(same / all < 0.02, `${same} of ${all}`);
});
test('a held note goes round without a jump', () => {
  const rate = 8000, x = Float32Array.from({ length: rate * 3 }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 330 * i) / rate)), c = lift([x], 0, rate, { how: 'hold', wide: false, takes: [] }, { at: 0.1, long: 2.35, k: 1, m: 64, from: '', file: '' }), y = c.ch[0], [a, b] = c.loop!.map((t) => Math.round(t * rate));
  assert.equal(b, y.length); assert.ok(b - a > rate / 2); assert.ok(Math.abs(y[a] - y[b - 1]) < 0.2); for (const v of y) assert.ok(Math.abs(v) < 0.56);
});
