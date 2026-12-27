// The towns beside the original's program 154 and its machine code: the same states, the same dice, the same answers.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { Game } from '../src/game.ts'; import { TOWNS } from '../src/pack/town.ts'; import { load, save } from '../src/save.ts';
import { ITEM, type Dir, type State } from '../src/state.ts'; import { GUESTS } from '../src/town.ts'; import { groundOf, houseAt, swapRoof } from '../src/town/ground.ts'; import { under } from '../src/guards.ts'; import { COMMANDS, type Call, type Command } from '../src/turn.ts'; import { TOWN } from '../src/words/town.ts'; import type { Event } from '../src/events.ts';
import { Basic, CHOSEN } from './original/basic.ts'; import { squeeze, Tape } from './original/beside.ts'; import { still } from './original/still.ts'; import { TownBeside } from './original/town.ts'; import { call, hero, inTown, spots } from './town-states.ts'; import { routeIn } from './town-bot.ts';

const MANY = process.env.FULL ? 30000 : 2500;
// The contests and the Guardians have tests of their own, and so has the open country: here only that they are called, and what the town does afterwards.
let closed = false, guests = 0; const guest = function* () { guests++; return closed; }; Object.assign(GUESTS, { blackjack: guest, flipflop: guest, stadium: guest, guardians: guest }); still('town');
const seen = new Set<string>(), note = (events: Event[]) => { for (const e of events) seen.add(e.e === 'say' ? e.id : e.e); };
const play = (g: Game, c: Dir | Command) => (typeof c === 'number' ? g.move(c) : g.do(c)), input = (c: Dir | Command) => (typeof c === 'number' ? { way: c } : { command: COMMANDS[c] });
/** What is different after a turn on both sides, the original first. */
function differ(b: TownBeside, why: string, g: Game, playing: (g: Game) => boolean): { diff: string[]; events: Event[] } {
  const thrown = b.tape.at, asked = b.asked, theirs = b.guests; guests = 0; const out = b.port(g, playing), left = why === 'load 78', gone = g.s.place !== 'town', jailed = out.events.some((e) => e.e === 'woke'), was = b.b.num('V8'); if (jailed) b.b.set('V8', 0); // the one difference that is meant: nobody stays in jail for ever for a killing that is found out while he sits there (docs/OPEN.md, call 24)
  const diff = b.compare(g.s, out.events, left || gone); note(out.events); if (jailed && was) seen.add('theft forgotten in jail');
  if (left !== gone) diff.push(`place: ${why} there, ${g.s.place} here`); if (b.tape.at !== thrown) diff.push(`throws: ${thrown} there, ${b.tape.at} here`); if (out.asked !== asked) diff.push(`questions: ${asked} there, ${out.asked} here`); if (guests !== theirs) diff.push(`other programs: ${theirs} there, ${guests} here`); return { diff, events: out.events };
}

test('any turn, from anywhere in any town: the same as in the original', () => {
  const bad: string[] = [];
  for (let k = 0; k < MANY && bad.length < 8; k++) {
    const t = new Tape(k * 7919 + 13), start = inTown(t), c = call(t, start), b = new TownBeside(k + 1); closed = b.closed = t.rnd() < 0.5; b.original(start, input(c)); const why = b.run(400), g = new Game(structuredClone(start), b.tape), { diff } = differ(b, why, g, (g) => play(g, c));
    if (diff.length) bad.push(`case ${k}: ${c} in ${start.town!.id}, alarm ${start.town!.alarm}, theft ${start.town!.theft}\n  ${diff.join('\n  ')}`);
  }
  assert.equal(bad.length, 0, `${bad.length} different:\n${bad.join('\n')}`);
});

const arriving = (id: number) => (g: Game) => g['play']({ do: 'arrive', at: 'town', how: { which: id } } satisfies Call, []);
/** Come to a town on both sides. */
function arrive(k: number, start: State, id: number) { start.place = 'overworld'; start.town = null; const b = new TownBeside(k, id); b.original(start, null); const why = b.run(100), g = new Game(structuredClone(start), b.tape), r = differ(b, why, g, arriving(id)); return { b, g, ...r }; }
test('coming to a town: what is on the shelves, who remembers you, whom you owe, and who has vanished', () => {
  for (let k = 0; k < MANY / 10; k++) { const t = new Tape(k * 104729 + 5), id = k % 12, start = hero(t); start.dealings.wantedIn = t.rnd() < 0.3 ? id : t.rnd() < 0.3 ? 3 : null; const { diff } = arrive(k + 9, start, id); assert.deepEqual(diff, [], `case ${k}, town ${id}`); }
});

test('whole visits, in which the original keeps what it has from turn to turn', () => {
  let turns = 0, jailed = 0, left = 0;
  for (let k = 0; turns < MANY || (turns < 4 * MANY && !(jailed > 0 && left > 3)); k++) {
    const t = new Tape(k * 1299709 + 3), id = k % 12, start = hero(t); start.dealings.wantedIn = t.rnd() < 0.15 ? id : null; start.hero.hp = 150 + t.rnd() * 1500; start.hero.maxHp = 2000; const { b, g, diff: first } = arrive(k + 77, start, id); assert.deepEqual(first, [], `visit ${k}`);
    for (let n = 0; n < 150 && g.s.place === 'town'; n++) {
      // Being carried about can leave the jail's house shut for good, and the original would look for its cell for ever [154:8820]. Such a visit ends here.
      { const v = g.s.town!, jail = TOWNS[v.id].jail, house = jail && houseAt(v, jail.x, jail.y); if (house !== null && v.opened.includes(house) && !v.lifted.includes(house)) break; }
      turns++; const v = g.s.town!, set = (name: string, what: number) => b.b.set(name, what);
      if (t.rnd() < 0.12 && !(under(groundOf(v), v.x, v.y) === 215 && v.cell)) { const at = [...spots(v).values()], one = at[Math.floor(t.rnd() * at.length)], p = one[Math.floor(t.rnd() * one.length)]; v.x = p.x; v.y = p.y; set('X', p.x); set('Y', p.y); b.m.m[0x2188] = p.x; b.m.m[0x2189] = p.y; } // carried to somewhere else, to see more of the town
      if (t.rnd() < 0.05) { g.s.hero.hp = Math.floor(20 + t.rnd() * 900); set('HP', g.s.hero.hp); }
      const was = JSON.stringify(g.s), c = call(t, g.s); if (c === 'leave' && t.rnd() < 0.9) continue; closed = b.closed = t.rnd() < 0.3; b.guests = 0; b.next(input(c), k * 1000 + n); const why = b.run(400), { diff, events } = differ(b, why, g, (g) => play(g, c)); if (events.some((e) => e.e === 'woke')) jailed++;
      assert.deepEqual(diff, [], `visit ${k}, turn ${n}: ${c}, from ${was}`); 
    }
    if (g.s.place !== 'town') left++;
  }
  assert.ok(jailed > 0 && left > 3, `${jailed} in jail, ${left} left`);
});

test('business at every counter of every town, and robbing it', () => {
  const bad: string[] = []; for (let k = 0; k < MANY && bad.length < 8; k++) {
    const t = new Tape(k * 49979687 + 11), start = inTown(t, k % 12), v = start.town!; for (const d of TOWNS[v.id].doors) if (!v.lifted.includes(d.house)) swapRoof(v, d.x, d.y, true); const at = spots(v), tiles = [...at.keys()].filter((c) => c >= 200), one = at.get(tiles[Math.floor(t.rnd() * tiles.length)])!, rob = t.rnd() < 0.3;
    Object.assign(v, one[Math.floor(t.rnd() * one.length)], rob ? {} : { alarm: false, theft: 0 }); const edge = t.rnd() < 0.5; // near what can be carried, and with room for a letter
    if (edge) { const n = (k: number) => Math.floor(t.rnd() * k); start.items.forEach((_, i) => { if (i >= ITEM.flame) start.items[i] = 97 + n(4); }); start.items[ITEM.killFlash] = 17 + n(4); start.items[ITEM.herbs] = 37 + n(4); start.dealings.mailTo = v.mailOnArrival = null; start.items[ITEM.mail] = 0; start.story.exhibits[4] = 1; } if (edge || t.rnd() < 0.5) start.hero.gold = Math.floor(200 + t.rnd() * 9000); if (t.rnd() < 0.7) v.lenderWaits = false;
    const what = rob ? 'rob' : 'speak', b = new TownBeside(k + 3); b.modest = edge; closed = b.closed = t.rnd() < 0.5; b.original(start, { command: COMMANDS[what] }); const why = b.run(400), g = new Game(structuredClone(start), b.tape), { diff } = differ(b, why, g, (g) => g.do(what)); if (diff.length) bad.push(`case ${k}: ${what} in ${v.id}\n  ${diff.join('\n  ')}`);
  } assert.equal(bad.length, 0, `${bad.length} different:\n${bad.join('\n')}`);
});

test('haggling, with prices a person might ask', () => {
  const ends = new Set<string>(); for (let k = 0; k < MANY / 3; k++) {
    const t = new Tape(k * 15485863 + 1), start = inTown(t, [0, 1, 3, 5, 7, 10][k % 6]), v = start.town!; for (const d of TOWNS[v.id].doors) swapRoof(v, d.x, d.y, true); const at = spots(v).get(204); if (!at) continue; Object.assign(v, at[Math.floor(t.rnd() * at.length)], { alarm: false, theft: 0 }); const cheap = k % 2 === 0; start.arms.forEach((a, i) => { if (cheap) Object.assign(a, { kind: i < 5 ? 1 : 9, quality: i % 3 }); else if (!a.kind) a.kind = i < 5 ? 8 : 13; });
    const b = new TownBeside(k + 5); b.close = k % 3 === 0; b.worth = cheap ? 14 + t.rnd() * 40 : 20 + t.rnd() * 900; b.answers = b.answers.map((a, i) => (i && a < 0.25 ? a + 0.5 : a)); if (b.close) b.answers = b.answers.map((a, i) => (i < 2 ? 0.5 : 0) + a / 2); /* something to sell, and no to every offer */ b.original(start, { command: COMMANDS.speak }); const why = b.run(400), g = new Game(structuredClone(start), b.tape), { diff, events } = differ(b, why, g, (g) => g.do('speak')); assert.deepEqual(diff, [], `case ${k}`); for (const e of events) if (e.e === 'say') ends.add(e.id);
  } for (const id of ['tooHigh', 'wayTooHigh', 'finalOffer', 'whenSerious', 'deal']) assert.ok(ends.has(`town.${id}`), id);
});

test('every line of the towns was said by both, but for the fortunes, which are many', () => {
  const never = Object.keys(TOWN).filter((k) => !seen.has(`town.${k}`) && !/^(fortune|deposit$|withdraw$|inquiry|woundCare|notNeeded|herbs|general|dungeonOnly|outsideOnly|several|raft$|blackjack|flipflop|armorOne|weapon$)/.test(k)); // these are parts of other lines
  if (process.env.SHOW) console.log('never said:', never); if (process.env.FULL) assert.deepEqual(never, []); else assert.ok(never.length < 16, String(never));
});
test('the fortunes are the original’s, with the disk’s words for number 20', () => {
  const store = JSON.parse(readFileSync(new URL('../data/text/messages.json', import.meta.url), 'utf8')).messages as { key: string; text: string }[], text = (n: number) => store.find((m) => m.key === `fortune:${n}`)!.text;
  for (let n = 0; n < 37; n++) assert.equal(squeeze(TOWN[`fortune${n}` as 'fortune0'][1]), squeeze(text(n).replace(/\n/g, ' ')), `fortune ${n}`); assert.equal(Object.keys(TOWN).filter((k) => /^fortune\d/.test(k)).length, 37); assert.equal(TOWN.fortune20[1], 'You must use each museum display to its fullest.');
});

// ---- without the original: what is asked of a game, and what Paul chose ----
const whole = (s: State) => JSON.stringify(s);
test('a game saved at every question, and loaded, goes on as one that was not', () => {
  let asked = 0; for (let k = 0; k < MANY / 5; k++) {
    const t = new Tape(k * 32452843 + 7), start = inTown(t); if (t.rnd() < 0.7) Object.assign(start.town!, { alarm: false, theft: 0 }); start.dice = k; const c = call(t, start), a = new Game(structuredClone(start)); let b = load(save(new Game(structuredClone(start))))!; closed = k % 2 === 0; play(a, c); play(b, c);
    for (let n = 0; a.question && n < 60; n++) { asked++; b = load(save(b))!; assert.deepEqual(b.question, a.question); const q = a.question, answer = q.ask === 'yes' ? t.rnd() < 0.7 : q.ask === 'way' ? Math.floor(t.rnd() * 4) : q.ask === 'pick' ? q.choices[Math.floor(t.rnd() * q.choices.length)].id : q.ask === 'amount' ? Math.floor(t.rnd() * Math.min(q.most, 200)) : {}; assert.ok(a.answer(answer)); assert.ok(b.answer(answer)); } assert.equal(whole(b.s), whole(a.s), `case ${k}: ${c}`); assert.equal(whole(load(save(b))!.s), whole(a.s));
  } assert.ok(asked > 200, String(asked));
});
/** A hero with some gold, on a counter of a town with the house open. */
function at(id: number, tile: number, change: (s: State) => void = () => {}): Game { const s = inTown(new Tape(4), id), v = s.town!; Object.assign(v, { changed: {}, opened: [], lifted: [], house: null, behind: {}, indoors: true, alarm: false, theft: 0, lenderWaits: false, fortunes: 0 }); for (const d of TOWNS[id].doors) swapRoof(v, d.x, d.y, true); Object.assign(v, spots(v).get(tile)![0]); s.hero.gold = 1000; s.dice = 5; change(s); return new Game(s); }
const said = (g: Game) => g.take().flatMap((e) => (e.e === 'say' ? [e.id] : []));

test('Paul’s choices: interest on 5,000 at most; LEAVE not while a killing is waiting to be found out; fortune 20 the disk’s, and all 37 told in turn', () => {
  for (const [bank, after] of [[4000, 4400], [5000, 5500], [90000, 90500]]) { const g = at(0, 207, (s) => { s.hero.bank = bank; s.days = 99.9 + 10.8; s.dealings.bankDay = 10; }); g.s.dealings.bankDay = 10; g.s.days = 109.95; g.do('speak', 3); assert.equal(g.s.hero.bank, Math.floor(bank + (Math.min(5000, bank) * 99) / 999), `${bank}, about ${after}`); assert.equal(g.s.dealings.bankDay, 109); }
  for (const [theft, alarm, place] of [[0, false, 'overworld'], [1, false, 'town'], [0, true, 'town']] as const) { const g = at(0, 207); Object.assign(g.s.town!, { theft, alarm, guards: [], acting: 0 }); g.do('leave'); assert.equal(g.s.place, place); if (place === 'town') assert.deepEqual(said(g), ['town.walkOut']); }
  const g = at(5, 212, (s) => { s.dealings.fortune = 1; s.hero.gold = 1e6; s.story.coins = [0, 0, 0]; }), told: string[] = []; for (let n = 0; n < 74; n++) { g.s.town!.fortunes = 0; g.do('speak', true); told.push(said(g).at(-1)!); } assert.deepEqual(told, Array.from({ length: 74 }, (_, n) => `town.fortune${n % 37}`)); g.s.town!.fortunes = 3; g.do('speak', true); assert.equal(said(g).at(-1), 'town.knowNoMore');
});
/** Lines of the towns' program as the original has them, or with Paul's choices only, or as he had them mended. Machine calls are gathered. */
function lines(from: number, stop: number, instead: Record<number, string> | undefined, vars: Record<string, number>, story: Record<number, number>) { const calls: number[] = [], b = new Basic('154', { rnd: () => 0.5, sys: (b, a) => { calls.push(a); if (a === 49293) b.set('CH', vars.CH); } }, instead); for (const [k, v] of Object.entries(vars)) b.set(k, v); for (const [i, v] of Object.entries(story)) b.put('ST%', +i, v); b.stops = new Set([stop]); b.gosub(from); return { b, calls }; }
test('mended by Paul: interest once for the days that have passed. The original pays again to somebody who asks for nothing', () => {
  const twice = (instead?: Record<number, string>) => { let bank = 5000, day = 0; for (let i = 0; i < 2; i++) { const { b } = lines(5007, 5009, instead, { BU: bank, TM: 99.9 }, { 36: day }); bank = b.num('BU'); day = b.item('ST%', 36); } return [bank, day]; };
  const g = at(0, 207, (s) => { s.hero.bank = 5000; s.days = 99.9; s.dealings.bankDay = 0; }); g.do('speak', 0); g.do('speak', 0);
  assert.deepEqual([twice(CHOSEN['154']), twice(), [g.s.hero.bank, g.s.dealings.bankDay]], [[5990, 0], [5495, 99], [5495, 99]]);
  g.s.days = 199; g.do('speak', 3); assert.equal(g.s.hero.bank, 5995, 'and for the next hundred days, on 5,000 of it'); const poor = at(0, 207, (s) => { s.hero.bank = 5000; s.hero.gold = 0; s.days = 99; s.dealings.bankDay = 0; }); poor.do('speak', 1); poor.do('speak', 1); assert.equal(poor.s.hero.bank, 5495, 'nor for having nothing to deposit');
});
test('mended by Paul: in Alanville the oldest raft goes when a new one is bought. The original takes it for the asking', () => {
  const taken = (instead: Record<number, string> | undefined, CH: number) => { const { b, calls } = lines(5200, CH ? 5270 : 5230, instead, { VC: 2, V0: 1, GD: 1000, CH }, { 13: 4 }); return [calls.includes(11276), b.item('ST%', 13)]; };
  assert.deepEqual([taken(CHOSEN['154'], 1), taken(undefined, 1), taken(CHOSEN['154'], 0), taken(undefined, 0)], [[true, 3], [false, 4], [true, 3], [true, 3]]);
  const rafts = () => [70, 71, 72, 73, 74].map((x) => (x === 70 ? null : { x, y: 90 })), seller = (gold: number) => at(2, 202, (s) => { s.hero.gold = gold; s.road.raftsBought = 4; s.road.rafts = rafts(); }), no = seller(1000), poor = seller(5), yes = seller(1000); no.do('speak', false, false); poor.do('speak', true); yes.do('speak', true);
  for (const g of [no, poor]) assert.deepEqual([g.s.road.rafts, g.s.road.raftsBought], [rafts(), 4]); assert.deepEqual([yes.s.road.rafts[4]?.x === 74, yes.s.road.rafts.filter(Boolean).length, yes.s.road.raftsBought], [false, 4, 4]);
});
test('out of jail: with a killing not yet found out as well, and from the cell one can walk out of the town', () => { for (const id of [1, 2, 5, 6, 7, 10]) {
  const s = inTown(new Tape(9), id), v = s.town!; Object.assign(v, { ...TOWNS[id].entry, changed: {}, opened: [], lifted: [], house: null, behind: {}, indoors: false, cell: true, alarm: true, theft: 7 }); s.hero.hp = 50; s.hero.gold = 400; v.guards.forEach((o, i) => Object.assign(o, i < 2 ? { x: v.x + (v.x > 40 ? -2 : 2), y: v.y + 2 * i } : { x: 255, y: 255 })); const g = new Game(s); g.pass();
  assert.ok(said(g).includes('town.inJail'), `town ${id}`); assert.equal(g.s.town!.alarm, false); assert.equal(g.s.town!.theft, 0); g.do('leave'); assert.deepEqual(said(g), ['town.walkOut']); g.do('speak', true); assert.ok(said(g).includes('town.getOut')); assert.equal(g.s.hero.gold, 200); assert.equal(g.s.town!.cell, false);
  const way = routeIn(g.s.town!, null); assert.ok(way, `town ${id}: a way out`); for (const w of way!) { assert.equal(g.s.place, 'town'); g.move(w); } assert.equal(g.s.place, 'overworld'); assert.equal(g.s.dealings.wantedIn, null);
} });
test('every counter of every town can be walked to from where you come in, but for the jailer’s and what is behind the counters', () => { for (let id = 0; id < 12; id++) { const v = structuredClone(inTown(new Tape(1), id).town!); Object.assign(v, { ...TOWNS[id].entry, changed: {}, opened: [], lifted: [], house: null, behind: {}, indoors: false }); for (const tile of new Set(TOWNS[id].houses.flatMap((h) => h.inside).filter((c) => c >= 200 && c !== 215 && c !== 219))) assert.ok(routeIn(v, (u) => u === tile, false), `town ${id}: ${tile}`); } });
