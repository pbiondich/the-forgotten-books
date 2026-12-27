// The theme as notes (page/music/theme.ts) against the trace of what the original wrote to the sound chip: every note of all three voices, its pitch, its start and its end.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { read } from '../page/music/notes.ts';
import { COUNTS, ORDER, VOICES } from '../page/music/theme.ts';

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
