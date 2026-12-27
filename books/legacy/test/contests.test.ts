// The gaming houses, the Stones and the schools beside the original's programs 16D, 16F, 177 and 172, and their two machines beside its machine code.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { blackjack } from '../src/contests/blackjack.ts'; import { Board, boardOf, drop, flipflop, meetHouse, patience, SCRAMBLE } from '../src/contests/flipflop.ts'; import { Arena, beginsAt, boltsIn, markFor, stadium, type ArenaTerms } from '../src/contests/stadium.ts'; import { stones } from '../src/contests/stones.ts';
import { StateDice } from '../src/dice.ts'; import { Game } from '../src/game.ts'; import { AT_ROW, FALL, HOUSE, PAYS, SEEN_AT_ROW, SEEN_DOWN } from '../src/pack/contests.ts'; import gaming from '../data/tables/gaming.json' with { type: 'json' }; import { load, save } from '../src/save.ts'; import { newState, type Dir, type State } from '../src/state.ts'; import type { Event } from '../src/events.ts'; import type { Turn } from '../src/turn.ts'; import { CONTESTS } from '../src/words/contests.ts';
import { BallMachine, ContestBeside, StadiumMachine, type Contest, type Hand } from './original/contests.ts'; import { atTheTable, seated, train, type Purse } from './contest-player.ts';

const FULL = !!process.env.FULL, MANY = FULL ? 8 : 1;
const rnd = (seed: number) => { const d = new StateDice({ dice: seed }); return () => d.rnd(); }, pick = <T>(r: () => number, a: readonly T[]) => a[Math.floor(r() * a.length)];
/** Somebody who could sit down: with any purse, any wits, any history with the house. */
function anybody(r: () => number): State {
  const s = newState('T', 0), h = s.hero, d = s.dealings, n = (k: number) => Math.floor(r() * k); s.place = 'town';
  Object.assign(h, { gold: pick(r, [n(12), n(80), n(600), 500 + n(3000), 20000 + n(20000)]), strength: 15 + n(30), agility: 5 + n(40), endurance: 5 + n(40), charm: 15 + n(20), intelligence: pick(r, [1 + n(15), 10 + n(30), 30 + n(35)]), hp: 1 + n(500) }); s.days = pick(r, [n(400), n(1500), n(9000)]);
  Object.assign(d.flipFlop, { won: pick(r, [99, 99 + n(2000), 27900 + n(200)]), lost: pick(r, [99, 99 + n(2000), 29950 + n(200)]), level: 1 + n(8) }); if (r() < 0.2) Object.assign(d.flipFlop, { won: 27950 + n(50), lost: 29700 + n(70) }); /* where the house's books run over and begin again */ d.stonesNerve = n(80); d.enduranceTraining = pick(r, [0, n(8), n(25)]); d.agilityTraining = pick(r, [0, n(8), n(25)]); return s;
}
/** Plays whole visits in both and says how they differ. */
function visits(program: string, count: number, play: (g: Game, k: number) => Turn<unknown>, hand: Hand | null, extra: (b: ContestBeside, out: ReturnType<ContestBeside['both']>, k: number) => string[], s0: (k: number) => Partial<Record<string, number>> = () => ({}), wise: boolean | ((start: State) => ContestBeside['player']) = false) {
  const seen: Record<string, number> = {}, bad: string[] = []; let asked = 0;
  for (let k = 0; k < count && bad.length < 4; k++) {
    const start = anybody(rnd(k * 7919 + 13)), b = new ContestBeside(program, k + 1, hand, program === '177' ? 108 : 100, s0(k)); if (typeof wise === 'function') b.player = wise(start); else if (wise) { const p: Purse = { bet: 5 + (k % 7) * 40, came: start.hero.gold, games: 3 + (k % 9) }; b.player = (q, g, r) => atTheTable(q, g.s.table, g.s.hero.gold, p, r)!; } let out: ReturnType<ContestBeside['both']>; try { out = b.both(start, (g) => play(g, k)); } catch (e) { throw new Error(`${program}, visit ${k}: ${(e as Error).stack}`); }
    const differ = [...out.differ, ...extra(b, out, k)]; asked += b.asked; for (const e of out.events) { const id = e.e === 'say' ? e.id : e.e; seen[id] = (seen[id] ?? 0) + 1; } if (out.g.s.table) differ.push('the table is still there'); if (differ.length) bad.push(`visit ${k}\n  ${differ.join('\n  ').slice(0, 3000)}`);
  }
  assert.equal(bad.length, 0, `${bad.length} different:\n${bad.join('\n')}`); if (process.env.SHOW) console.log(program, count, 'visits,', asked, 'questions', seen); return seen;
}
/** Every line of a game was said, in both. */
const said = (seen: Record<string, number>, program: string, not: string[] = []) => assert.deepEqual(Object.entries(CONTESTS).filter(([k, [where]]) => where.startsWith(program) && !seen[`contests.${k}`] && !not.includes(k)).map(([k]) => k), []);
const closed = (_b: ContestBeside, out: ReturnType<ContestBeside['both']>) => (!!out.result === (out.there.num('AF') === 1) ? [] : [`the house is closed: ${out.there.num('AF')} there, ${out.result} here`]);

test('Blackjack: whole sittings, the same as in the original', () => {
  let broke = 0; const seen = visits('16D', 1500 * MANY, blackjack, null, (b, out) => { if (out.result) broke++; return closed(b, out); }); said(seen, '16D', ['white']); assert.ok(broke > 3 * MANY, `the bank was broken ${broke} times`);
});

/** Bets what is wanting to win exactly so much, and then goes: for the house's limits. */
const exactly = (goal: (s: State) => number) => (start: State): ContestBeside['player'] => { let n = 0; return (q, g) => { const want = goal(start) - (g.s.hero.gold - start.hero.gold); return q.id === 'contests.enterBet' || q.id === 'contests.enterBetOrQuit' ? (n++ > 40 || want <= 0 ? 0 : Math.min(500, Math.floor(g.s.hero.gold), want)) : q.id === 'contests.total' ? (Number(/\d+/.exec(q.text)![0]) < 16 ? 5 : 6) : q.ask === 'pick' ? q.usual : ['contests.wantToQuit', 'contests.readyToQuit'].includes(q.id); }; };
test('Blackjack: whoever has won exactly 2000 may play on, and has broken the bank if he goes', () => {
  let just = 0; visits('16D', 300 * MANY, blackjack, null, (b, out) => { if (out.g.s.hero.gold - out.events.reduce((n, e) => (e.e === 'change' && e.what === 'gold' ? n + e.by : n), 0) + 2000 === out.g.s.hero.gold) { just++; assert.equal(out.result, true); } return closed(b, out); }, undefined, exactly(() => 2000)); assert.ok(just > 5, String(just));
});

/** Lets the ball go at some moment, or not at all. */
const letGo: Hand = (q, r) => { const late = r() < 0.1, bucket = 1 + Math.floor(r() * 6), most = q.terms.limit; return late ? { answer: { ticks: most + Math.floor(r() * 3), bucket }, look: null } : { answer: { ticks: Math.floor(r() * most), bucket, before: Math.floor(r() * 300) }, look: Math.floor(r() * 80) }; };
/** One who sees where the ball will fall, so that the house is beaten and its other lines are heard. */
const seer: Hand = (q, r) => { const ticks = Math.floor(r() * q.terms.limit), b = boardOf(q); b.run(SCRAMBLE, 2); b.run(ticks); return { answer: { ticks, bucket: r() < 0.85 ? drop(b).bucket : 1 }, look: Math.floor(r() * 80) }; };
test('Flip-Flop: whole visits, the same as in the original', () => {
  let shut = 0; const times = (b: ContestBeside) => b.looks.flatMap((n) => (n < 0 || HOUSE.some((_, i) => [patience(i + 1, false), patience(i + 1, true)].some((p) => p.passes * p.loop === n)) ? [] : [`looked at the keys ${n} times`]));
  const seen = visits('16F', 500 * MANY, flipflop, (q, r) => letGo(q, r), (b, out) => [...closed(b, out), ...times(b)]); const more = visits('16F', 250 * MANY, flipflop, seer, (b, out) => { if (out.result) shut++; return [...closed(b, out), ...times(b)]; }); for (const [k, n] of Object.entries(more)) seen[k] = (seen[k] ?? 0) + n; said(seen, '16F', ['red', 'white']);
  let just = 0; const limit = (s: State) => Math.min(2500, 800 + Math.floor(s.days / 500) * 500); visits('16F', 150 * MANY, flipflop, seer, (b, out, k) => { if (out.events.reduce((n, e) => (e.e === 'change' && e.what === 'gold' ? n + e.by : n), 0) === limit(anybody(rnd(k * 7919 + 13)))) { just++; assert.equal(out.result, true); } return closed(b, out); }, undefined, exactly(limit)); assert.ok(just > 5, String(just)); assert.ok(shut > 20, String(shut));
});
test('Flip-Flop: the time that the house gives you, at every level, is the original’s number of looks at the keys', () => {
  for (let level = 1; level < 9; level++) for (const practice of [false, true]) {
    const s = newState('T', 0); Object.assign(s.dealings.flipFlop, { level }); s.hero.gold = 100; let looked = -9, first = true; const b = new ContestBeside('16F', 1, () => ({ answer: { ticks: 1e9, bucket: 2 }, look: null }));
    b.answers = b.answers.map((_, i) => (i === 0 ? 0 : practice ? (i === 1 ? 0.9 : i === 2 ? 0 : i === 3 ? 0.1 : 0.9) : i === 1 ? 0 : i === 2 ? 0.5 : i === 3 ? 0.9 : i === 4 ? 0 : i === 5 ? 0.1 : 0.9)); const out = b.both(s, flipflop); assert.deepEqual(out.differ, []); if (first) looked = b.looks[0]; first = false; const p = patience(level, practice); assert.equal(looked, p.passes * p.loop, `level ${level}, ${practice}`); assert.equal(out.g.s.table, null);
  }
});
test('Flip-Flop: the board, tick by tick, and the ball, beside the machine code', () => {
  const m = new BallMachine(), r = rnd(4); for (let k = 0; k < 40 * MANY; k++) { const seed = k * 31 + 7, interval = pick(r, [2, 8, 31, 34, 40, 50, 70]), a = new Board(seed, interval, Math.floor(r() * 2 ** 32), m.m[0x96]); m.dice = new StateDice({ dice: seed }); m.bumpers = a.bumpers; m.interval(interval); for (let i = 0; i < 400; i++) { a.tick(); m.tick(); if (i === 200) { a.interval = 2; m.interval(2); } assert.deepEqual(m.bumpers, a.bumpers, `${k}, ${i}`); } assert.equal(m.m[0x96], a.since); }
  const all = new Set<string>(); for (let k = 0; k < 1500 * MANY; k++) { const a = new Board(1, 0, Math.floor(r() * 2 ** 32)); m.bumpers = a.bumpers; const ball = drop(a), there = m.drop(); assert.deepEqual({ bucket: ball.bucket, red: ball.red }, there); assert.deepEqual(m.bumpers, a.bumpers); all.add(ball.way.join('')); } assert.ok(all.size > 180, String(all.size));
});
test('Flip-Flop: when the ball meets each row, by the cycles of the original’s own code with all its waits', () => {
  const m = new BallMachine(), t = gaming.flipFlop.ball.times, board = (bits: number[]) => { m.bumpers = Array.from({ length: 32 }, (_, i) => !!bits[i % bits.length]); return m.timed(); }, about = (c: { rows: number[]; down: number }) => ({ rows: c.rows, down: c.down });
  assert.deepEqual(about(board([1, 0])), t.firstOfVisit.cycles, 'the first ball after the file is loaded'); const b = board([1, 0]); assert.deepEqual({ ...about(b), held: b.held[0] }, t.cycles, 'and any later one'); assert.equal(new Set(b.held).size, 1);
  // From the cycles to the table: the machine's load is the one number that is estimated.
  const long = (1 + t.load) / t.tick, still = b.held[0] * long - 1, ticks = (c: { rows: number[]; down: number }) => ({ rows: c.rows.map((n, i) => Math.floor(n * long - i * still)), down: Math.floor(c.down * long - 8 * still) });
  assert.deepEqual({ rows: [...AT_ROW], down: FALL }, ticks(b)); assert.deepEqual(t.firstOfVisit.ticks, ticks(t.firstOfVisit.cycles)); b.rows.forEach((n, i) => assert.ok(Math.abs(n * long - SEEN_AT_ROW[i]) < 0.06)); assert.ok(Math.abs(b.down * long - SEEN_DOWN) < 0.06);
  // Whichever way it goes, it is never as much as one sixtieth off (all 256 ways were run once; here a few).
  for (const bits of [[0], [0, 1], [1, 1, 0], [0, 0, 1, 1, 1]]) { const c = board(bits); assert.equal(c.held[0], t.cycles.held); assert.equal(c.rows.length, 8); c.rows.forEach((n, i) => assert.ok(Math.abs(n - t.cycles.rows[i]) < t.tick, `${bits} row ${i}: ${n}`)); assert.ok(Math.abs(c.down - t.cycles.down) < t.tick); }
});
test('Flip-Flop: who reads the board without a mistake wins what the audit found in the original: 77 in 100 at the easiest speed, 59 at the hardest', () => {
  for (const [level, wins] of [[1, 0.77], [8, 0.59]]) { const r = rnd(level * 77), { interval } = HOUSE[level - 1], many = 20000; let won = 0; for (let k = 0; k < many; k++) { const b = new Board(Math.floor(r() * 2 ** 32), interval, Math.floor(r() * 2 ** 32), Math.floor(r() * interval)), rest = new Board(0, 0, b.now.bumpers); if (drop(rest).bucket === drop(b).bucket) won++; } assert.ok(Math.abs(won / many - wins) < 0.015, `level ${level}: ${won / many}`); }
});
test('Flip-Flop: a board goes on from how it stood, and the odds of a fair one are the buckets’ 70, 42 and 16 in 256', () => {
  const a = new Board(99, 40); a.run(1234); const t = a.now, b = new Board(t.seed, t.interval, t.bumpers, t.since); a.run(5000, 7); b.run(5000, 7); assert.deepEqual(a.now, b.now); assert.equal(AT_ROW.length, 8);
  const n = Array(7).fill(0), r = rnd(8); let red = 0; for (let i = 0; i < 40000; i++) { const d = drop(new Board(1, 0, Math.floor(r() * 2 ** 32))); n[d.bucket]++; red += +d.red; } [0, 70, 70, 42, 42, 16, 16].forEach((w, i) => assert.ok(Math.abs(n[i] / 40000 - w / 256) < 0.01, `${i}: ${n[i]}`)); assert.ok(Math.abs(red / 40000 - 0.5) < 0.01); assert.deepEqual(PAYS, [1, 1, 2, 2, 5, 5]);
  // What the player is told is enough to see what the rules will find: nobody loses by a board that differs from the one he sees.
  for (let k = 0; k < 50; k++) { const s = newState('T', k); s.hero.gold = 1000; const g = seated(s, flipflop); g.answer(false, false, 10, 1); const q = g.question as Contest, own = boardOf(q); own.run(300); own.run(SCRAMBLE, 2); own.run(90); const want = drop(own); g.take(); g.answer({ before: 300, ticks: 90, bucket: want.bucket }); const e = g.take().find((e) => e.e === 'ball') as Event & { e: 'ball' }; assert.deepEqual([e.bucket, e.red, e.way], [want.bucket, want.red, want.way]); assert.ok(g.s.hero.gold > 1000); }
});
test('Flip-Flop: a page that answers nonsense breaks nothing', () => {
  for (const a of [{}, { ticks: -5, bucket: 9 }, { ticks: NaN, bucket: 2.5, before: Infinity }, { ticks: 1e12, bucket: 1, before: -1 }]) { const s = newState('T', 3); s.hero.gold = 100; const g = seated(s, flipflop); g.answer(false, false, 10, 1); assert.ok(g.answer(a as Record<string, number>)); assert.ok(g.question); const e = g.take().find((e) => e.e === 'ball') as Event & { e: 'ball' }; assert.ok(e.wanted! >= 1 && e.wanted! <= 6); }
  const h = { won: 99, lost: 99, level: 1 }; meetHouse(h); assert.equal(h.level, 1); h.lost = 200; meetHouse(h); assert.deepEqual(h, { won: 99, lost: 99, level: 1 }); h.won = 200; meetHouse(h); assert.deepEqual(h, { won: 99, lost: 99, level: 2 });
});

test('Stones of Wisdom: whole visits, the same as in the original', () => {
  let dead = 0; const seen: Record<string, number> = {}; for (const wise of [false, true]) for (const [k, n] of Object.entries(visits('177', 750 * MANY, stones, null, (b, out) => { dead += b.dead; return out.g.s.dealings.stonesNerve === out.there.item('ST%', 33) ? [] : ['nerve']; }, () => ({ V1: 19 }), wise))) seen[k] = (seen[k] ?? 0) + n; said(seen, '177', ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'bidOne', 'bidSixes', 'bidMany', 'hit', 'stay', 'bid', 'challenge']); if (process.env.SHOW) console.log('no higher bid was left', dead, 'times');
});

/** A session in which so many hits are taken in each wave. */
const taken: Hand = (q, r) => { const t = q.terms, n = t.hits + Math.floor(r() * (r() < 0.2 ? 6 : 1.4)); return { answer: { hits: n > t.limit ? t.limit + 2 : n, last: Math.floor(r() * 4) } }; };
test('Stones: whoever remembers what the dealer has named wins about half his matches', () => {
  let won = 0, lost = 0; for (let k = 0; k < 250; k++) { const s = newState('T', k * 13 + 1); Object.assign(s.hero, { gold: 9999, intelligence: 30 }); const g = seated(s, stones), p: Purse = { bet: 1, came: 0, games: 4 }; while (g.question) { g.answer(atTheTable(g.question, g.s.table, 9999, p, () => 0.5)!); for (const e of g.take()) if (e.e === 'say') { if (e.id === 'contests.smarter') won++; if (e.id === 'contests.duller') lost++; } } } assert.ok(won / (won + lost) > 0.44 && won / (won + lost) < 0.57, `${won} of ${won + lost}`);
});
test('the training schools: whole visits, the same as in the original', () => {
  for (const school of ['armor', 'weapon'] as const) { const seen = visits('172', 400 * MANY, (g) => stadium(g, school), taken, () => [], () => ({ SF: school === 'weapon' ? 1 : 0 })); said(seen, '172', [...(school === 'armor' ? ['weaponTraining', 'brief7'] : ['armorTraining']), 'endurance', 'dexterity']); }
});
test('the stadium: a player with a hand’s delay does well at first, and not for ever', () => {
  const hits = (level: number, weapon: number) => { let n = 0; for (let k = 0; k < 20; k++) n += train({ ask: 'contest', id: 'contests.wave', text: '', contest: 'stadium', seed: k * 97 + 1, terms: { attackers: 25, limit: 24, speed: level, hits: 0, weapon, last: 0 } }, rnd(k)).hits; return n / 20; };
  for (const w of [0, 1]) assert.ok(hits(1, w) < 2 && hits(7, w) > hits(1, w) + 2, `${w}: ${hits(1, w)}, ${hits(7, w)}`);
});
test('the training schools: marks, beginnings and waves', () => {
  assert.deepEqual([markFor(1, 1), markFor(1, 2), markFor(2, 2), markFor(3, 2), markFor(8, 1)], [0, 2, 6, 10, 24]); assert.deepEqual([0, 5, 6, 10, 24].map(beginsAt), [1, 1, 1, 2, 7]); assert.deepEqual([boltsIn(1, 1), boltsIn(2, 2), boltsIn(2, 3), boltsIn(3, 1), boltsIn(7, 3)], [20, 30, 25, 25, 40]);
});
test('the stadium, beat by beat, beside the machine code', () => {
  const n = { shot: 0, hit: 0, blocked: 0, launched: 0, arrow: 0 }; let beats = 0;
  for (let k = 1; k <= 24 * MANY; k++) {
    const s = { dice: k * 7919 }, m = new StadiumMachine(new StateDice(s)), r = rnd(k); let last = m.last, hits = 0; assert.equal(last, 0);
    for (let w = 0; w < 3; w++) {
      const t: ArenaTerms = { attackers: 5 + Math.floor(r() * 12), limit: 4, speed: Math.floor(r() * 8), hits: Math.min(4, hits), weapon: +(k % 3 > 0), last }, a = new Arena(s.dice, t), skill = r(); m.start(t.attackers, t.limit, t.speed, t.hits, t.weapon); let press: Dir | null = null, fire = false;
      const next = () => a.bolts.reduce((b, v) => (v && !v.burst && (!b || v.steps > b.steps) ? v : b), null)?.from ?? null;
      while (!a.over || !m.over) {
        if (r() < 0.15) { press = r() < skill ? next() : r() < 0.2 ? null : (Math.floor(r() * 4) as Dir); fire = r() < 0.7; } m.beat(press, fire); a.step(press, fire); beats++; for (const e of a.news) n[e.what]++;
        assert.deepEqual([a.hits, a.over, a.last], [m.hits, m.over, m.last], `game ${k}, wave ${w}`); if (a.over) break; const dot = (v: number) => Math.floor(v / 256);
        assert.deepEqual([a.bolts.map((b) => b && { from: b.from, steps: b.steps, burst: b.burst, shape: b.shape, x: dot(b.x), y: dot(b.y) }), a.arrows.map((b) => b && { to: b.to, beats: b.beats, x: dot(b.x), y: dot(b.y) })], [m.bolts(), m.arrows()], `game ${k}, wave ${w}`);
      }
      last = m.last; hits = m.hits;
    }
  }
  if (process.env.SHOW) console.log('the stadium:', beats, 'beats', n); assert.ok(n.shot > 100 && n.hit > 50 && n.blocked > 50, JSON.stringify(n));
});
test('the stadium: arrow upon arrow, where it matters which strikes first and at which line of the screen', () => {
  // Found by looking for games in which a port with one of the two broken goes another way: with the older arrow looked at last (the first three), with the figures a line too high (the rest).
  for (const [k, beats] of [[11751, 460], [16749, 960], [22011, 410], [3, 820], [4, 620], [5, 40], [6, 170]]) {
    const at = { dice: k * 7 }, m = new StadiumMachine(new StateDice(at)), t: ArenaTerms = { attackers: 40, limit: 200, speed: 4 + (k % 4), hits: 0, weapon: 1, last: 0 }, a = new Arena(at.dice, t); m.start(40, 200, t.speed, 0, 1); let to: Dir = 1, d = k;
    for (let i = 0; i < beats && !a.over; i++) { if (i % (5 + (k % 17)) === 0) { d = (Math.imul(d, 1103515245) + 12345) >>> 0; const near = a.bolts.filter((b) => b && !b.burst); if (near.length) to = near[(d >>> 9) % near.length]!.from; } m.beat(to, true); a.step(to, true); assert.deepEqual(a.arrows.map((b) => b && [b.to, b.beats]), m.arrows().map((b) => b && [b.to, b.beats]), `game ${k}, beat ${i}`); assert.equal(a.hits, m.hits); }
  }
});
test('every throw of the contests goes through one place', () => {
  for (const f of ['blackjack', 'flipflop', 'stones', 'stadium']) { const text = readFileSync(new URL(`../src/contests/${f}.ts`, import.meta.url), 'utf8'); assert.doesNotMatch(text, /g\.dice|StateDice|newSeed/, f); assert.match(text, /from '\.\/chance\.ts'/, f); }
});
test('the stadium: standing still is five hits, and facing the next one in time is none', () => {
  for (const speed of [1, 4, 7]) { const t: ArenaTerms = { attackers: 25, limit: 4, speed, hits: 0, weapon: 0, last: 0 }, idle = new Arena(3, t), sharp = new Arena(3, t); while (!idle.over) idle.step(null, false); assert.equal(idle.hits, 6); while (!sharp.over) { const b = sharp.bolts.reduce((b, v) => (v && !v.burst && (!b || v.steps > b.steps) ? v : b), null); sharp.step(b?.from ?? null, false); } assert.equal(sharp.hits, 0); assert.ok(sharp.beats > 60 && sharp.beats < 100); }
});

test('a game saved and loaded at every question ends as one that was not, and the table is there after loading', () => {
  const plays: [string, (g: Game) => Turn<unknown>][] = [['blackjack', blackjack], ['flipflop', flipflop], ['stones', stones], ['stadium', (g) => stadium(g, 'weapon')]]; let asked = 0;
  for (const [name, play] of plays) for (let k = 0; k < 12 * MANY; k++) {
    const r = rnd(k * 131 + 1), start = anybody(r); start.dice = k; const back = seated.put(play); try {
      const a = seated(structuredClone(start), play); let b = seated(structuredClone(start), play), i = 0; while (a.question && i++ < 60) { asked++; const t = b.s.table; b = load(save(b))!; assert.deepEqual(b.question, a.question, name); assert.deepEqual(b.s.table, t); assert.equal(b.s.table!.game, name); const q = a.question, v = q.ask === 'pick' ? pick(r, q.choices).id : q.ask === 'yes' ? r() < 0.4 : q.ask === 'amount' ? Math.floor(r() * 40) : q.ask === 'contest' ? (q.contest === 'flipflop' ? letGo(q, r).answer : taken(q, r).answer) as Record<string, number> : 0; assert.ok(a.answer(v)); assert.ok(b.answer(v)); }
      assert.equal(JSON.stringify(b.s), JSON.stringify(a.s), `${name} ${k}`);
    } finally { back(); }
  } assert.ok(asked > 500, String(asked));
});
test('what is told is enough to stage a game by: the cards, the dice, the bids and the gold', () => {
  for (let k = 0; k < 150 * MANY; k++) {
    const r = rnd(k * 17 + 3), start = anybody(r), before = start.hero.gold; start.dice = k; const play = k % 2 ? blackjack : stones, g = seated(start, play), events: Event[] = []; let i = 0; while (g.question && i++ < 300) { const q = g.question; g.answer(q.ask === 'pick' ? pick(r, q.choices).id : q.ask === 'yes' ? r() < 0.5 : q.ask === 'amount' ? Math.floor(r() * Math.min(500, q.most + 1)) : 0);
      const t = g.s.table; events.push(...g.take()); if (t?.game === 'blackjack' && g.question?.ask === 'pick') { const hero: number[] = [], dealer: (number | null)[] = []; for (const e of events) { if (e.e === 'card') { if (e.place === 0 && e.card === null) { hero.length = dealer.length = 0; } (e.to === 'hero' ? hero : dealer)[e.place] = e.card!; } } assert.deepEqual([hero, dealer], [t.hero, t.dealer]); assert.equal(dealer[0], null, 'his first lies face down while you choose'); assert.ok(!t.dealer.slice(1).includes(null)); }
      if (t?.game === 'stones') { const dice = events.filter((e) => e.e === 'dice').at(-1) as Event & { e: 'dice' }; assert.deepEqual(dice.hero, t.hero); if (dice.dealer === null) assert.ok(t.dealer.every((d) => d === null)); } }
    assert.equal(events.reduce((n, e) => (e.e === 'change' && e.what === 'gold' ? n + e.by : n), before), g.s.hero.gold);
  }
});
test('a save made at the Stones, in the middle of a round: loads with its table, is answered, and ends in the museum', () => {
  const g = load(readFileSync(new URL('saves/stones.json', import.meta.url), 'utf8'))!; assert.ok(g); assert.equal(g.s.name, 'Third'); assert.ok(g.question?.id.startsWith('contests.')); const t = g.s.table; assert.ok(t?.game === 'stones' && t.hero.length === 5 && t.dealer.every((d) => d === null) && t.bid);
  const p: Purse = { bet: 1, came: 0, games: 0 }; let i = 0; while (g.question && i++ < 500) g.answer(atTheTable(g.question, g.s.table, g.s.hero.gold, p, () => 0.5)!); assert.equal(g.question, null); assert.equal(g.s.table, null); assert.equal(g.s.place, 'museum'); assert.notEqual(g.s.hero.intelligence, 28); assert.ok(g.move(1));
  const old = JSON.parse(readFileSync(new URL('saves/museum.json', import.meta.url), 'utf8')); assert.equal('table' in old.state, false); assert.equal(load(JSON.stringify(old))!.s.table, null, 'one from before there was a table');
});
