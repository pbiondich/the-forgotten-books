// The boards of the two games played by hand, beside the original's machine code: files 171 and 173, run on the small processor of test/original/.
import './page/bare.ts';
import assert from 'node:assert/strict'; import test from 'node:test';
import { boardAt } from '../src/contests/flipflop.ts'; import { SEEN_AT_ROW, SEEN_DOWN } from '../src/pack/contests.ts'; import { Arena } from '../src/contests/stadium.ts';
import { ARENA, arenaView, ballAt, stepsBy, BOARD, boardView, bucketAt, COLUMN, GAMES } from '../page/boards.ts'; import { Screen } from '../page/screen.ts'; import { Contest } from '../page/contest.ts'; import { SILENT } from '../page/noise.ts';
import * as made from '../page/sound/made.ts'; import type { Pokes } from '../page/sound/made.ts'; import { Engine } from '../page/sound/engine.ts';
import { BallMachine } from './original/contests.ts'; import { displayView, dungeonView, flicker, H, W } from '../page/corridor.ts'; import { choiceName, coins, itemName } from '../page/names.ts'; import { Game } from '../src/game.ts'; import { EXHIBIT, ITEM } from '../src/state.ts';
import { brought } from '../page/prefs.ts';
import { arts } from './page/arts.ts';

test('the ball falls where the original’s ball falls', () => {
  const m = new BallMachine(); let n = 40503; const r = () => ((n = (Math.imul(n, 1103515245) + 12345) >>> 0) >>> 8) / 16777216; let far = 0;
  for (let k = 0; k < 6; k++) {
    m.bumpers = Array.from({ length: 32 }, () => r() < 0.5); const seen: [number, number][] = []; m.hooks.set(0x559d, () => { seen.push([m.m[0xd000] + 256 * (m.m[0xd010] & 1), m.m[0xd001]]); }); const bumpers = m.bumpers; m.drop();
    const starts = [0, 1, 3, 6, 10, 15, 20, 26], way: number[] = []; let at = 0; for (let row = 0; row < 8; row++) { let y = +(bumpers[starts[row] + at] ?? false); if (row === 6) { if (at === 0) y = 1; if (at === 6) y = 0; at += y - 1; } else at = row < 6 ? at + y : at; way.push(y); }
    let t = 0; seen.forEach(([x, y], i) => { while (stepsBy(t) < i && t < SEEN_DOWN) t += 0.02; const b = ballAt(way, t); far = Math.max(far, Math.abs(b.x - (x - 24)), Math.abs(b.y - (y - 50))); });
  }
  assert.ok(far <= 2, `${far} dots off at the most`); assert.equal(SEEN_AT_ROW.length, 8);
});
test('the bumpers stand where the original has them, and a press finds the bucket under it', () => {
  const m = new BallMachine().m, s = new Screen(BOARD.w, BOARD.h); COLUMN.forEach((c, i) => assert.equal(((m[0x5112 + 2 * i] | (m[0x5113 + 2 * i] << 8)) - 0x400) % 40, c)); const t = { seed: 1, bumpers: 0xffffffff, since: 0, interval: 0 };
  boardView(s, arts, { bumpers: boardAt(t).bumpers, turned: null, ball: null, gold: 0, bet: 0, number: null, red: null }); let wrong = 0; for (let y = 0; y < 160; y++) for (let x = 72; x < 320; x++) if (s.dots[y * 320 + x] !== arts.games.dots[(GAMES.board.y + y) * arts.games.w + x]) wrong++; assert.equal(wrong, 0); // all to the right, as they lie on the sheet
  assert.deepEqual([80, 100, 180, 200, 300].map((x) => bucketAt(x, 140)), [6, 5, 1, 1, 6]); assert.equal(bucketAt(80, 60), null);
});
test('the page plays a ball and a wave by itself, and answers what the rules can use', async () => {
  const said: unknown[] = [], c = new Contest({ noise: SILENT, answer: (a) => said.push(a), draw() {}, late() {}, hurt() {}, gold: () => 50, told: () => null }), table = { game: 'flipflop' as const, bet: 5, red: true, bucket: 1, seed: 77, bumpers: 0xffffffff, since: 0, interval: 70 };
  c.sync(table); for (let i = 0; i < 100; i++) c.frame(16, false); // he thinks about his bet for a while
  c.ask({ ask: 'contest', id: 'contests.toRelease', text: '', contest: 'flipflop', seed: 77, terms: { bumpers: 0xffffffff, since: 0, interval: 70, scramble: 108, limit: 455, passes: 7, bucket: 1, practice: 0 } }, false);
  for (let i = 0; i < 700 && !said.length; i++) c.frame(16, false); const a = said[0] as { ticks: number; bucket: number; before: number }; assert.deepEqual([a.ticks, a.bucket], [455, 6]); assert.ok(a.before > 90 && a.before < 100);
  const rules = boardAt(table); rules.run(a.before); rules.run(108, 2); rules.run(a.ticks); assert.deepEqual(c.boardNow(table).bumpers, rules.bumpers, 'the board that was seen is the board that counts');
  c.ask({ ask: 'contest', id: 'contests.wave', text: '', contest: 'stadium', seed: 5, terms: { attackers: 5, limit: 4, speed: 1, hits: 0, weapon: 0, last: 0 } }, false); assert.ok(!c.live); (c as unknown as { begin(): void }).begin(); assert.ok(c.live); for (let i = 0; i < 4000 && said.length < 2; i++) c.frame(16, false);
  const b = said[1] as { hits: number; last: number }; assert.ok(b.hits > 0 && b.hits <= 6, `${b.hits} hits for somebody who only stands there`);
});
test('the stadium has every picture its machine can ask for', () => { const s = new Screen(ARENA.w, ARENA.h), a = new Arena(3, { attackers: 20, limit: 40, speed: 4, hits: 0, weapon: 1, last: 0 }); let empty = 0; for (let i = 0; i < 1500 && !a.over; i++) { a.step((Math.floor(i / 50) & 3) as 0, true); for (const o of [...a.bolts, ...a.arrows]) if (o) { const f = GAMES.shape(o.shape); let on = 0; for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) if (arts.games.dots[(f.y + y) * arts.games.w + f.x + x] < 16) on++; if (!on) empty++; } } arenaView(s, arts, { weapon: true, facing: a.facing, bolts: a.bolts, arrows: a.arrows, waiting: a.waiting, hits: a.hits, title: 'Level 1 – wave 1' }); assert.equal(empty, 0); });
test('a case opens and a beast goes by grains: nothing of it at first, about half of it half way, all of it at the end', () => {
  const f = flicker(0), white = { w: 120, h: 64, dots: new Uint8Array(120 * 64).fill(9) }, seen = (q: number) => { const s = new Screen(W, H); displayView(s, 1, false, f, white, q); let n = 0; for (let y = 32; y < 96; y++) for (let x = 32; x < 152; x++) if (s.dots[y * W + x] === 9) n++; return n / (120 * 64); }; assert.deepEqual([seen(0), seen(0.5), seen(1)], [0, 0.5, 1]);
  const on = [0, 0, 0, 0, 0, 0], see = { left: on, on, right: on }, draw = (left: number, push: [number, number] = [0, 0]) => { const s = new Screen(W, H); dungeonView(s, see, false, { kind: 2, away: 1 }, arts.beasts, push, left); return s.dots; }, none = draw(0), all = draw(1), differ = (a: Uint8Array) => a.reduce((n, c, i) => n + +(c !== none[i]), 0); assert.equal(differ(none), 0); assert.ok(differ(draw(0.5)) > differ(all) * 0.35 && differ(draw(0.5)) < differ(all) * 0.65); assert.notDeepEqual(draw(1, [4, 0]), all);
});
test('what a thing is called: the scroll is a leather scroll until the voice has spoken, everywhere', () => { const s = Game.begin('Test', 1).s; assert.equal(itemName(s, ITEM.compendium), 'Leather scroll'); assert.equal(choiceName(s, 'Compendium'), 'Leather scroll'); s.story.exhibits[EXHIBIT.welcome] = 2; assert.equal(itemName(s, ITEM.compendium), 'Compendium'); assert.deepEqual(coins(s), [{ name: 'Jade', count: 2 }]); });
test('none of the sounds the two games make for themselves is silent, and none cracks', () => {
  const all: [string, Pokes][] = [['click', made.click()], ['tick', made.tick(16)], ['ball', made.ball(SEEN_AT_ROW, SEEN_DOWN)], ['sweeps', made.sweeps(3)], ['done', made.done()], ...(['launched', 'blocked', 'shot', 'hit'] as const).map((k): [string, Pokes] => [k, made.arena[k](89)])];
  for (const [name, pokes] of all) { const e = new Engine(22050), out = new Float32Array(11025); e.poke(pokes); e.mix(out); const loud = out.reduce((a, v) => Math.max(a, Math.abs(v)), 0); assert.ok(loud > 0.03 && loud < 1, `${name}: ${loud.toFixed(2)}`); }
});
test('settings stored by the first draft move to the brisk speed once, and what is chosen later stays', () => { assert.deepEqual(brought({ speed: 2, sound: false }), { v: 2, speed: 1, sound: false }); assert.deepEqual(brought({ v: 2, speed: 4 }), { v: 2, speed: 4 }); });
