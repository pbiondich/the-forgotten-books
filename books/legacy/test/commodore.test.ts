// The Commodore's two number generators, beside the code they were taken from.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { fromTimer, next, smallFrom, smallNext, startedBy, SWITCHED_ON, TIMER, valueOf, type Seed, type Small } from '../src/commodore.ts'; import { byte, commodore, CommodoreDice, restart, rndZero, StateDice } from '../src/dice.ts';
import { Game } from '../src/game.ts'; import { load, save } from '../src/save.ts'; import { newState } from '../src/state.ts'; import { TOWNS } from '../src/pack/town.ts'; import { thinStock } from '../src/town.ts'; import { fair } from '../src/contests/chance.ts'; import { Machine64 } from './original/cpu.ts';

const rom = JSON.parse(readFileSync(new URL('original/rnd.json', import.meta.url), 'utf8')) as { afterSwitchingOn: [number, Seed][]; oneStep: [Seed, Seed][]; minusTI: [number, Seed][]; zeroFromTimer: [number, Seed][] };
test('RND: what every Commodore 64 says first when it is switched on', () => { let s = SWITCHED_ON; const said = Array.from({ length: 5 }, () => valueOf((s = next(s))).toPrecision(9)); assert.deepEqual(said, ['0.185564016', '0.0468986348', '0.827743801', '0.554749226', '0.897233831']); });
test('RND: bit for bit what the ROM\'s own code made of the same seeds', () => {
  const at = new Map(rom.afterSwitchingOn); let s = SWITCHED_ON, held = 0; for (let i = 1; i <= 100000; i++) { s = next(s); const w = at.get(i); if (w) { assert.deepEqual(s, w, `number ${i}`); held++; } } assert.equal(held, 40);
  for (const [from, to] of rom.oneStep) assert.deepEqual(next(from), to, `from ${from}`); for (const [ti, to] of rom.minusTI) assert.deepEqual(startedBy(ti), to, `RND(-${ti})`); for (const [count, to] of rom.zeroFromTimer) assert.deepEqual(fromTimer(count), to, `RND(0) with the timer at ${count}`);
});
test('RND(0) begins RND(1) anew, looks at the clock in the state, and has little more than 256 different things to say', () => {
  const d = new CommodoreDice({ commodore: commodore(7) }), seen = new Set<number>(); for (let i = 0; i < 3000; i++) { const v = rndZero(d); assert.ok(v >= 0 && v < 1); assert.equal(d.rnd(), valueOf(next(fromTimer([...Array(TIMER).keys()].find((t) => valueOf(fromTimer(t)) === v)!)))); seen.add(Math.floor(v * 256)); if (i > 60) break; } assert.ok(seen.size > 30);
  const all = new Set<number>(); for (let t = 0; t < TIMER; t++) all.add(Math.round(valueOf(fromTimer(t)) * 256)); assert.equal(all.size, 256);
});

const code = new Machine64([['109', 0x33c]]);
/** One number by the original's own code. */
const original = ([last, adds, countdown]: Small, carry: number): Small => { code.m.set([last, adds, countdown], 0x393); code.p = (code.p & 0xfe) | carry; code.call(0x3a6); assert.equal(code.a, code.m[0x393]); return [code.a, code.m[0x394], code.m[0x395], code.p & 1]; };
test('the machine code\'s generator: every state it can be in, with either carry, beside the code itself', () => {
  let n = 0; for (const countdown of [1, 2, 10, 0]) for (let last = 0; last < 256; last++) for (let adds = 0; adds < 256; adds += countdown === 1 || process.env.FULL ? 1 : 5) for (const carry of [0, 1]) { const at: Small = [last, adds, countdown, 0], a = smallNext(at, carry), b = original(at, carry); if (a.join() !== b.join()) assert.deepEqual(a, b, `${at} with ${carry}`); n++; } assert.ok(n > 200000);
  for (let clock = 0; clock < 256; clock++) { code.m[0xa2] = clock; code.call(0x396); assert.deepEqual(smallFrom(clock).slice(0, 3), [...code.m.slice(0x393, 0x396)]); }
});
test('and its cycles are the ones the research found: 444 to 744 numbers long, or 156 to 456', () => { for (const [carry, want] of [[0, [444, 600, 612, 744]], [1, [156, 300, 456]]] as const) { const found = new Set<number>(); for (let clock = 0; clock < 256; clock++) { let s = smallFrom(clock); const seen = new Map<string, number>(); for (let i = 0; ; i++) { const k = s.slice(0, 3).join(), was = seen.get(k); if (was !== undefined) { found.add(i - was); break; } seen.set(k, i); s = smallNext(s, carry); } } assert.deepEqual([...found].sort((a, b) => a - b), want); } });

test('a new hero begins both from chance, and nothing begins them again but the original\'s own calls, which read a clock that is in the state', () => {
  const made = Array.from({ length: 50 }, () => Game.begin('T').s.commodore); assert.equal(new Set(made.map((c) => c.basic.join())).size, 50); assert.equal(new Set(made.map((c) => c.clock)).size, 50); assert.deepEqual(newState('T', 5), newState('T', 5));
  const g = Game.begin('T', 3); g.dice.rnd(); byte(g.dice, 1); restart(g.dice); const h = load(save(g))!; assert.deepEqual(h.s.commodore, g.s.commodore); for (let i = 0; i < 40; i++) { assert.equal(h.dice.rnd(), g.dice.rnd()); assert.equal(byte(h.dice), byte(g.dice)); if (i % 9 === 0) { restart(h.dice); restart(g.dice); assert.equal(rndZero(h.dice), rndZero(g.dice)); } }
});
test('a game saved before the generators were here goes on, with its own place in them', () => { const old = (dice: number) => { const s = JSON.parse(save(Game.begin('Old', dice))); delete s.state.commodore; return load(JSON.stringify(s))!; }; assert.deepEqual(old(8).s.commodore, old(8).s.commodore); assert.notDeepEqual(old(8).s.commodore, old(9).s.commodore); });
test('the gaming houses have dice of their own: they and the Commodore\'s never move each other', () => { const g = Game.begin('T', 4), was = structuredClone(g.s.commodore), dice = g.s.dice, even = new StateDice({ dice }); for (let i = 0; i < 100; i++) assert.equal(fair(g).rnd(), even.rnd()); assert.deepEqual(g.s.commodore, was); const now = g.s.dice; g.dice.rnd(); byte(g.dice); restart(g.dice); assert.equal(g.s.dice, now); });

test('RND falls into a loop of 724 numbers from about one start in six, and then stays there; nothing in the rules can hang in it', () => {
  let s = startedBy(3570); for (let i = 0; i < 500; i++) s = next(s); const loop = [s]; for (let e = next(s); e.join() !== s.join(); e = next(e)) loop.push(e); assert.equal(loop.length, 724); const v = loop.map(valueOf); assert.ok(Math.abs(v.reduce((a, b) => a + b) / 724 - 0.5) < 0.01, 'even enough within it');
  // Where the museum puts back somebody who died, the one search in the rules that asks for much: from every place in the loop it finds something.
  for (let i = 0; i < 724; i++) { const g = Game.begin('T', 1); g.s.place = 'overworld'; g.s.commodore.basic = loop[i]; g.s.hero.food = 0; g.pass(); assert.ok(g.take().some((e) => e.e === 'woke'), `from ${i}`); }
});
test('what the short generator does to the shelves: each town has 256 looks and no more, and every ware is there in some of them', () => {
  const off = new Map<string, number>(), looks = new Set<string>(); for (let clock = 0; clock < 256; clock++) { const d = new CommodoreDice({ commodore: commodore(0) }); d.restart = () => { d.s.commodore.small = smallFrom(clock); }; const stock = thinStock(d, Array(14).fill(31)); looks.add(stock.join()); for (let kind = 2; kind < 14; kind++) for (let q = 0; q < 5; q++) if (!(stock[kind] & (1 << q))) off.set(`${kind}.${q}`, (off.get(`${kind}.${q}`) ?? 0) + 1); }
  if (process.env.SHOW) console.log(looks.size, [...off].sort((a, b) => a[1] - b[1]).map(([k, n]) => `${k}: ${n}`).join('  ')); assert.ok(looks.size <= 256); assert.equal(off.size, 55); assert.deepEqual([Math.min(...off.values()), Math.max(...off.values())], [32, 118], 'even dice would miss each of them 65 times in 256'); assert.equal(TOWNS.length, 12);
});
test('what it does to the guards: which way one goes round who stands straight in line with you', () => {
  const share: number[] = [], stuck: number[] = []; for (let clock = 0; clock < 256; clock++) { let s = smallFrom(clock), right = 0, longest = 0, run = 0, before = 0; for (let i = 0; i < 3000; i++) { s = smallNext(s, 1); while (!s[0]) s = smallNext(s, s[3]); const way = s[0] < 128 ? 1 : -1; if (way > 0) right++; run = way === before ? run + 1 : 1; before = way; longest = Math.max(longest, run); } share.push(right / 3000); stuck.push(longest); }
  if (process.env.SHOW) console.log('to the right', Math.min(...share), Math.max(...share), 'longest run one way', Math.max(...stuck)); assert.ok(Math.min(...share) > 0.3 && Math.max(...share) < 0.7); assert.ok(Math.max(...stuck) === 52);
});
