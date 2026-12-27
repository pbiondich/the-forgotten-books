// The running game as whoever plays it sees it: calls, questions, saving at any moment, playing again on the same dice.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { Game } from '../src/game.ts'; import { complete, load, save, VERSION } from '../src/save.ts'; import { ITEM, newState, type State } from '../src/state.ts'; import { StateDice } from '../src/dice.ts'; import { fits } from '../src/turn.ts'; import { townAt } from '../src/land.ts';
import { Bot, route, stepOut, townsOnFoot } from './bot.ts'; import type { Event } from '../src/events.ts';

const out = (seed: number) => { const g = Game.begin('Paul', seed); assert.ok(stepOut(g)); g.take(); return g; };

test('a new game begins in the museum, and its door leads to Tarmalon', () => { const g = Game.begin('Paul', 1); assert.equal(g.s.place, 'museum'); assert.deepEqual([g.s.museum.x, g.s.museum.y, g.s.museum.facing], [3, 1, 3]); assert.ok(stepOut(g)); assert.equal(g.s.place, 'overworld'); assert.deepEqual([g.s.road.x, g.s.road.y, g.s.road.land], [178, 106, 0]); });

test('only what the place has can be called for, and nothing while a question is open', () => {
  const g = out(3); assert.equal(g.do('rob'), false); assert.equal(g.do('take'), false); assert.ok(g.do('weapon')); assert.equal(g.question, null, 'nobody asks what to wield of somebody who has nothing');
  assert.ok(g.do('armor')); const q = g.question!; assert.equal(q.ask, 'pick'); if (q.ask === 'pick') assert.deepEqual(q.choices.map((c) => c.label), ['Nothing', 'shoddy Studded Hide']);
  assert.equal(g.move(1), false); assert.equal(g.pass(), false); assert.deepEqual(g.commands, []); assert.equal(g.answer(7), false); assert.equal(g.answer(true), false); assert.ok(g.question); assert.ok(g.answer(-1)); assert.equal(g.question, null); assert.equal(g.s.armor.slot, null); assert.equal(g.s.road.armorValue, 0);
  assert.ok(g.do('armor', 5), 'an answer given along with the call'); assert.equal(g.question, null); assert.equal(g.s.armor.kind, 9);
});
test('what can be an answer', () => { const q = { ask: 'amount', id: 'common.chooseAbove', text: '', most: 5 } as const; assert.ok(fits(q, 0)); assert.ok(fits(q, 9), 'the rule decides about too much'); for (const a of [-1, 1.5, true, NaN]) assert.equal(fits(q, a), false); assert.equal(fits({ ask: 'way', id: 'common.chooseAbove', text: '' }, 4), false); });

test('the same calls on the same dice are the same game', () => { const play = () => { const g = Game.begin('Paul', 77), b = new Bot(g, townsOnFoot()), all: Event[][] = []; for (let i = 0; i < 1500 && b.tick(); i++) all.push([...b.events]); return [JSON.stringify(g.s), JSON.stringify(all)]; }; assert.deepEqual(play(), play()); });

test('a game saved and loaded after every call and every answer goes on exactly as one that was not', () => {
  const towns = townsOnFoot(), a = Game.begin('Paul', 5), one = new Bot(a, towns); let b = Game.begin('Paul', 5); const two = new Bot(b, towns); let open = 0, turns = 0;
  for (; turns < 1200; turns++) { const more = one.tick(); assert.equal(two.tick(), more); if (a.question) open++; const again = load(save(b)); assert.ok(again); b = two.g = again!; assert.deepEqual(b.question, a.question); assert.equal(JSON.stringify(b.s), JSON.stringify(a.s), `after ${turns}`); if (!more) break; }
  assert.ok(open > 20, `${open} of them with a question open`);
});
test('a save made while a question is open holds the state from before the turn, and the answers so far', () => {
  const g = out(4); g.s.items[ITEM.herbs] = 2; const before = JSON.stringify(g.s); g.do('hold'); const s = JSON.parse(save(g)); assert.equal(JSON.stringify(s.state), before); assert.deepEqual(s.open, { call: { do: 'hold' }, answers: [] });
});

test('older saves load: what they lack comes from a new game, what they have stays', () => {
  const old = JSON.parse(readFileSync(new URL('saves/first.json', import.meta.url), 'utf8')); delete old.state.road.mealRisk; delete old.state.dealings.flipFlop; delete old.state.magic; delete old.state.story.healerGone; old.state.extra = 'kept';
  const g = load(JSON.stringify(old))!, fresh = newState('', 0); assert.ok(g); assert.equal(g.s.road.mealRisk, 0); assert.deepEqual(g.s.dealings.flipFlop, fresh.dealings.flipFlop); assert.deepEqual(g.s.story.healerGone, fresh.story.healerGone); assert.equal((g.s as State & { extra?: string }).extra, 'kept'); assert.equal(g.s.hero.gold, old.state.hero.gold); assert.deepEqual(g.s.arms, old.state.arms);
  assert.equal(g.question?.id, 'overworld.useFlesh', 'and the question it was saved at is asked again'); assert.ok(g.answer(true)); assert.equal(g.question, null);
});
test('the first save ever made of this book still loads, and plays on', () => { const g = load(readFileSync(new URL('saves/first.json', import.meta.url), 'utf8'))!; assert.ok(g); assert.equal(g.s.name, 'First'); const b = new Bot(g, townsOnFoot()); let i = 0; while (i++ < 300 && b.tick()); assert.ok(i > 100); });
test('what is not a save of ours is refused', () => { for (const t of ['', '{', '5', 'null', '{}', '{"v":1}', JSON.stringify({ v: VERSION + 1, state: newState('x', 1) })]) assert.equal(load(t), null); assert.deepEqual(complete({ a: 1, b: null }, { a: 2, b: { c: 1 }, d: [1] }), { a: 1, b: null, d: [1] }); });

test('a fault in the rules leaves the game as it was', () => { const g = out(6), was = JSON.stringify(g.s); g.s.items[ITEM.herbs] = 1; const now = JSON.stringify(g.s); g.dice = { rnd() { throw new Error('dice on the floor'); } }; g.s.road.meeting = { stage: 'friendly', from: 0, count: 1, met: 1, kind: 0, hp: [10], strength: 1, agility: 1, weakness: 99, blocked: 0 }; const with_ = JSON.stringify(g.s); assert.throws(() => g.do('speak'), /floor/); assert.equal(JSON.stringify(g.s), with_); assert.notEqual(was, now); g.dice = new StateDice(g.s); assert.ok(g.do('pass')); });

test('the bot goes in at every town that can be walked to, through its deaths, and home again', () => {
  const towns = townsOnFoot(); assert.equal(towns.length, 11, 'all of Tarmalon’s; the twelfth is on the Three Sisters');
  let robbed = 0; for (const seed of [1, 2, 3, 4]) { const g = Game.begin('Bot', seed), b = new Bot(g, [...towns, { x: 178, y: 106 }]); while (b.tally.turns < 20000 && b.tick()); assert.equal(b.done, 'every goal reached', `seed ${seed}`); const went = new Set(b.tally.entered); for (const t of towns) assert.ok(went.has(`town${townAt(t.x, t.y)}`)); assert.ok(b.tally.entered.at(-1)!.startsWith('museum')); robbed += b.tally.robbed; assert.equal(g.s.items[ITEM.compendium], 1 - b.tally.robbed, 'the Compendium is taken once at most'); }
  assert.ok(robbed > 1, 'and mostly it is: at level 1 it takes a meeting in seventeen, so a short life may keep it');
});
test('by raft to the castle on its island, and by Pegasus to the fortress', () => {
  const g = out(8), r = g.s.road; Object.assign(g.s.hero, { food: 500, hp: 5000, maxHp: 5000 }); g.s.items[ITEM.compendium] = 0;
  Object.assign(r, { x: 132, y: 142 }); r.rafts[4] = { x: 132, y: 140 }; // on Alanville's doorstep, with the raft it sells where it leaves it (154:5230)
  const castle = { x: 136, y: 136 }; assert.equal(route({ ...r, rafts: [] }, castle, false), null, 'no way there on foot'); assert.ok(route(r, castle, false));
  const b = new Bot(g, [castle]); for (let i = 0; i < 4000 && b.tick(); i++); assert.equal(b.done, 'every goal reached'); assert.ok(b.tally.entered.includes('castle0')); assert.equal(r.rafts.filter(Boolean).length, 1, 'the raft lies where it was left');
  r.meeting = null; g.s.place = 'town'; Object.assign(r, { x: 178, y: 106, land: 3, aboard: true }); assert.ok(g.do('leave')); assert.deepEqual([r.land, r.x, r.y, r.aboard], [2, 172, 76, false]); g.take();
  const on = new Bot(g, [{ x: 166, y: 76 }]); for (let i = 0; i < 400 && on.tick(); i++); assert.ok(on.tally.entered.includes('fortress0'), String(on.done));
});
