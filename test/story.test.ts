// The story from place to place: what Mesron asks for, the cathedrals, the guardians, Seacrest and the sea.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as R from '../src/rules.ts'; import { Game } from '../src/game.ts'; import * as Q from '../src/story.ts';
import { CASTLE, LANDS, SEACREST, findPath, findRoute, isleTerrain, roughness, setLand, whereIs } from '../src/world.ts';
import { guest } from '../src/visits.ts';

const lcg = (seed: number) => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 5;
const game = (seed: number, o: Partial<R.Hero> = {}) => { setLand(0); const g = new Game(lcg(seed)); Object.assign(g.s.hero, { hp: 600, rank: 3, gold: 9000, food: 900 }, o); return g; };
/** Walk a square at a time, as a click does; false if there is no way. */
function walk(g: Game, x: number, y: number): boolean {
  const m = g.townDef!.map, p = findPath(m.w, m.h, g.s.x, g.s.y, x, y, (a, b) => g.open(a, b), 1e6); if (!p) return false;
  for (const [a, b] of p) g.step(b < g.s.y ? 0 : a > g.s.x ? 1 : b > g.s.y ? 2 : 3); return g.s.x === x && g.s.y === y;
}
const press = (g: Game, label: RegExp) => { const c = g.here!.choices.find((q) => label.test(q.label)); assert.ok(c, `a choice like ${label}`); if (c.walk) return walk(g, ...(c.walk as [number, number])); assert.ok(!c.off, `${c.label} can be chosen`); c.go!(g); return true; };

test('Mesron: seven audiences, from Plebe to Knight, each with what he was waiting for', () => {
  const g = game(1, { rank: 0, hp: 200 }), q = g.s.quest, h = g.s.hero, was = { ...h }; g.enterPlace(16); g.s.x = 39; g.s.y = 34;
  const steps: [(() => void) | null, number][] = [[null, 1], [() => Q.gives(q, Q.WAND), 2], [() => Q.gives(q, Q.ORB), 3], [() => Q.gives(q, Q.AGATE), 3], [() => q.been.push(30), 3], [() => { q.clock = Q.SAVED; }, 3], [() => Q.gives(q, Q.BLACK), 4]];
  steps.forEach(([ready, rank], i) => { if (ready) { assert.ok(!Q.ready(q), `stage ${i} waits`); g.vision(); assert.equal(q.stage, i, 'he sends you on your way'); ready(); } assert.ok(Q.ready(q)); g.vision(); assert.equal(q.stage, i + 1); assert.equal(h.rank, rank); });
  assert.equal(R.RANKS[h.rank], 'Knight'); assert.equal(h.strength, Math.min(80, was.strength + 20)); assert.equal(h.stamina, Math.min(80, was.stamina + 10)); assert.ok(!Q.holds(q, Q.GOLD) && Q.holds(q, Q.SILVER)); assert.match(g.goal.title, /Dungeon of Despair/);
});
test('the cathedrals: the priest can be reached, the way is barred without the Amulet, and a relic given back earns more bread', () => {
  for (const [id, relic] of [[13, null], [14, Q.CHALICE], [15, Q.HORN], [25, Q.GOBLET]] as const) {
    const g = game(id, { hp: 550 }); g.enterPlace(id); assert.ok(press(g, /^The priest$/), `${id}: the priest`); assert.equal(g.here!.who, 'priest'); press(g, /^10 gold/); press(g, /To the Holy One/); assert.match(JSON.stringify(g.s.log), /strange force/, `${id}: barred`); assert.notEqual(g.here?.who, 'holyone');
    const b = game(id, { hp: 550 }); Q.gives(b.s.quest, Q.AMULET); if (relic) Q.gives(b.s.quest, relic); b.enterPlace(id); assert.ok(press(b, /^The Holy One$/), `${id}: the chamber`); assert.equal(b.here!.who, 'holyone'); if (relic) { assert.ok(b.s.quest.worthy.includes(id)); assert.ok(!Q.holds(b.s.quest, relic)); press(b, /loaves|loaf/); assert.ok(b.s.quest.bread >= 1); } else assert.ok(b.here!.choices[0].off);
  }
});
test('a guardian has to fall before its prize is won: running away wins nothing', () => {
  for (const [id, x, y, item, set] of [[29, 90, 148, Q.WAND, { gate: 1 }], [30, 13, 156, Q.BLACK, { flame: 1 }]] as const) {
    const g = game(id, { hp: 5000, agility: 80, strength: 80 }); g.enterPlace(id); g.s.town!.people = []; g.s.town!.flags = { ...set }; g.s.x = x; g.s.y = y; g.s.dir = 0; assert.ok(g.ahead);
    const lift = () => { g.rules!.open!(g, g.ahead as never); }; lift(); assert.ok(g.s.fight?.boss); for (let i = 0; i < 200 && g.s.fight; i++) g.flee(); assert.ok(!g.s.fight && !g.s.over); lift(); assert.ok(g.s.fight?.boss, 'it is still there'); assert.ok(!Q.holds(g.s.quest, item));
    g.s.hero.hp = 5000; g.s.fight!.foes[0].hp = 1; for (let i = 0; i < 200 && g.s.fight; i++) g.attack(0); assert.ok(!g.s.fight && !g.s.over); lift(); assert.ok(Q.holds(g.s.quest, item), 'the prize');
  }
});
test('Seacrest: 39 meals to reach it, one blow frees it, and too late it is a ruin', () => {
  const g = game(9), q = g.s.quest; q.stage = 5; q.clock = 1; g.enterPlace(SEACREST); assert.ok(g.s.town!.hostile); const lord = g.s.town!.people.find((p) => p.cast === 'mantor')!; assert.ok(lord); g.s.x = lord.x; g.s.y = lord.y + 1; g.s.dir = 0;
  const guard = g.s.town!.people.find((p) => p.kind === 'guard')!; guard.x = g.s.x - 1; guard.y = g.s.y; assert.equal(g.targets()[0].p, lord); g.events = []; g.step(0); // a guard who stands as near does not draw the blow
  assert.equal(q.clock, Q.SAVED); assert.ok(g.events.some((e) => e.e === 'banish')); assert.ok(!g.s.town!.hostile && !g.s.town!.people.some((p) => p.cast === 'mantor')); assert.ok(Q.ready(q)); g.s.town = null; const wits = g.s.hero.intelligence; g.vision(); assert.equal(q.stage, 6); assert.equal(g.s.hero.intelligence, Math.min(80, wits + 5));
  const late = game(10); late.s.ease = '1988'; late.s.quest.stage = 5; late.s.quest.clock = 1; for (let i = 0; i < 60 && late.s.quest.clock < Q.LOST; i++) late.tire(20); assert.equal(late.s.quest.clock, Q.LOST); late.enterPlace(SEACREST); assert.ok(late.townDef!.ruined); assert.ok(Q.ready(late.s.quest)); late.s.town = null; late.vision(); assert.ok(late.s.quest.stage >= 6, 'the story goes on without Seacrest');
});
test('the sea can be crossed both ways, by boat and by eagle, and Morle sends you on foot', () => {
  for (const [ride, cost] of [[2, 15], [1, 3]] as const) {
    const g = game(11 + ride), s = g.s; s.riding = ride; const w = LANDS[0].grid.w; s.x = w - 1; s.y = 5; s.dir = 1; assert.ok(g.horizon, 'open sea ahead'); const food = s.hero.food; g.crossSea(); assert.equal(s.land, 1); assert.equal(s.x, 0); assert.equal(s.riding, ride); assert.equal(food - s.hero.food, cost);
    s.dir = 3; assert.ok(g.horizon); g.crossSea(); assert.equal(s.land, 0); assert.equal(s.x, w - 1); assert.equal(s.y, 5);
  }
  const g = game(14); g.transport(); assert.equal(g.s.land, 0, 'not without the Orb'); Q.gives(g.s.quest, Q.ORB); g.enterPlace(29); g.transport(); assert.deepEqual([g.s.land, g.s.x, g.s.y, g.s.riding, g.s.town], [1, 50, 50, 0, null]); setLand(0);
});

test('a visit has no task and no advice to save, while a real game keeps both', () => {
  for (const on of [true, false]) {
    const g = new Game(R.systemRand, on ? guest() : Game.fresh('Hero')), w = whereIs(CASTLE)!; g.arrive(w.land, w.x, w.y + 2); g.enterPlace(CASTLE);
    assert.equal(g.goal.title === 'Just visiting', on); assert.equal(g.s.log.some((l) => l.t.includes('save your game')), !on);
  }
});

test('a walk over open country goes round the swamps, and still gets there by the shortest way when there is no other', () => {
  setLand(0); const g = game(1), swamp = (p: [number, number][]) => p.filter(([x, y]) => isleTerrain(x, y) === R.SWAMP).length, { grid } = LANDS[0], a = whereIs(7)!, b = whereIs(CASTLE)!;
  const open = (x: number, y: number) => g.open(x, y), from: [number, number] = [a.x, a.y + 1], short = findPath(grid.w, grid.h, ...from, b.x, b.y, open, 40000)!, safe = findRoute(grid.w, grid.h, ...from, b.x, b.y, open, roughness)!;
  assert.ok(swamp(safe.path) < swamp(short) / 2); assert.ok(safe.path.length < short.length * 1.6); assert.deepEqual(safe.path.at(-1), [b.x, b.y]);
  let [x, y] = from; for (const [p, q] of safe.path) { assert.equal(Math.abs(p - x) + Math.abs(q - y), 1); [x, y] = [p, q]; }
  assert.equal(findRoute(grid.w, grid.h, ...from, b.x, b.y, open, () => 1)!.path.length, short.length); assert.equal(findRoute(grid.w, grid.h, ...from, b.x, b.y, () => false, roughness), null);
});
