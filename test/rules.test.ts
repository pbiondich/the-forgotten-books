import test from 'node:test'; import assert from 'node:assert/strict';
import * as R from '../src/rules.ts'; import { DATA } from '../src/data.ts';
import { ISLE, TOWNS, ENTRANCES, isleTerrain, findPath, tileAt, setLand } from '../src/world.ts';
import { Game } from '../src/game.ts'; import * as Q from '../src/story.ts'; import { chestAsk, tombRisk } from '../src/warn.ts';

const seq = (...n: number[]) => { let i = 0; return () => n[i++ % n.length]; };
export const lcg = (seed: number) => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 5;
const hero = (o: Partial<R.Hero> = {}) => Object.assign(R.newHero('T'), o);

test('new hero matches the original start', () => {
  const h = hero(); assert.deepEqual([h.hp, h.food, h.gold, h.strength, h.rank], [200, 200, 200, 15, 0]);
  assert.deepEqual([0, 1, 2, 3, 4].map(R.hpCap), [300, 400, 500, 600, 65535]);
});
test('town prices follow the modifier byte', () => {
  assert.equal(R.weaponPrice(0, 0), 30); assert.equal(R.townPrice(100, 134), 84); assert.equal(R.townPrice(100, 10), 110);
  assert.equal(R.goodsPrice(5, 0), 3000); assert.equal(R.armorPrice(6, 0), 1300);
});
test('every table has one entry per monster', () => { for (const [k, v] of Object.entries(DATA.monsters)) assert.equal(v.length, 43, k); assert.equal(DATA.hints.length, 24); });
test('twenty fatigue costs one food, and starving costs ten hit points', () => {
  const h = hero({ food: 1 }); R.tire(h, 20); assert.equal(h.food, 0); assert.equal(h.hp, 200); R.tire(h, 20); assert.equal(h.hp, 190);
});
test('the bank pays five per cent every 256 days', () => { const h = hero({ bank: 1000, day: 255 }); R.tire(h, 20); assert.equal(h.bank, 1050); });
test('monster blows scale with armour and stamina', () => {
  const always = seq(0, 0, 0); assert.equal(R.monsterAttack(always, 0, hero()), Math.trunc(70 / 30));
  assert.equal(R.monsterAttack(seq(0, 0, 1), 0, hero()), Math.trunc(140 / 30));
  assert.ok(R.monsterAttack(seq(0, 0, 1), 0, hero({ armor: 6 })) < 4); assert.equal(R.monsterAttack(seq(101), 0, hero()), 0);
});
test('your blows: ordinary, special-weapon and wrong-weapon', () => {
  assert.equal(R.playerAttack(seq(0, 0), 0, hero()), 11);
  const boar = 5; assert.equal(DATA.monsters.weak[boar], 6);
  assert.equal(R.playerAttack(seq(99, 0), boar, hero({ weapon: 6 })), 20); assert.equal(R.playerAttack(seq(100, 0), boar, hero({ weapon: 6 })), 0);
  assert.deepEqual([0, 1].map((far) => R.playerAttack(seq(0, 0), 0, hero({ strength: 40, weapon: 9 }), far)), [101, 51], 'the Realm shrugs off more of a blow');
  assert.deepEqual([0, 1, 2, 3, 4].map((t) => [R.encounterChance(t), R.encounterChance(t, 1)]), [[4, 8], [4, 8], [7, 7], [15, 15], [15, 15]]); assert.ok(R.playerAttack(seq(0, 3), boar, hero()) <= 6);
});
test('group size is capped by rank and health', () => {
  const big = () => seq(0, 101, 101, 0); assert.equal(R.rollEncounter(big(), hero(), 1)!.count, 1);
  assert.equal(R.rollEncounter(big(), hero({ rank: 4, hp: 900 }), 1)!.count, 5); assert.equal(R.rollEncounter(big(), hero({ rank: 4, hp: 200 }), 1)!.count, 2);
});
test('encounter rate over open field is about five in a hundred', () => {
  const r = lcg(7), h = hero(); let n = 0; for (let i = 0; i < 20000; i++) if (R.rollEncounter(r, h, 1)) n++;
  assert.ok(n > 800 && n < 1200, String(n));
});
test('blackjack: only a true one pays double, five cards win, the dealer stands on 17', () => {
  assert.equal(R.handValue([0, 12]), 21); assert.equal(R.handValue([0, 13, 8]), 21); const at20 = [9, 10];
  assert.equal(R.blackjackPay([0, 12], at20), 2); assert.equal(R.blackjackPay([0, 12], at20, true), 1); assert.equal(R.blackjackPay([6, 19, 32], at20), 1); assert.equal(R.blackjackPay([6, 19, 32], [6, 19, 32]), 0);
  assert.equal(R.blackjackPay([9, 10, 11], [9, 5, 9]), -1); assert.equal(R.blackjackPay([1, 14, 27, 2, 3], at20), 1); assert.equal(R.blackjackPay([9, 1], [9, 5, 9]), 1); assert.equal(R.blackjackPay([9, 10], [9, 10]), 0);
  assert.ok(R.canSplit([9, 12])); assert.ok(R.canSplit([0, 13])); assert.ok(!R.canSplit([8, 9])); assert.ok(!R.canSplit([4, 17, 30])); assert.ok(R.handFull([6, 19, 32])); assert.ok(!R.handFull([9, 10]));
  const d = [9, 5]; R.dealerPlays(() => 0, d); assert.deepEqual(d, [9, 5, 0]); const e = [9, 6]; R.dealerPlays(() => 0, e); assert.equal(e.length, 2);
});
test('high-low ties on eight and counts aces high', () => { assert.equal(R.highLow(7, true), 0); assert.equal(R.highLow(0, true), 1); assert.equal(R.highLow(1, true), -1); });
test("Wizard's Squares: neighbours are mutual and the ball walks to a neighbour or slips a diagonal past it", () => {
  for (let a = 0; a < 16; a++) { assert.ok(R.squareNeighbours(a).length >= 1); for (const b of R.squareNeighbours(a)) assert.ok(R.squareNeighbours(b).includes(a), `${a}-${b}`); }
  const p = R.rollBall(lcg(3)), near = R.squareNeighbours; for (let i = 1; i < p.length; i++) assert.ok(near(p[i - 1]).some((n) => n === p[i] || near(n).includes(p[i])));
});
test('movement table: boats, ropes, towns', () => {
  assert.equal(R.stepRule(0, R.WATER, false), 'boat'); assert.equal(R.stepRule(0, R.MOUNTAIN, false), 'rope'); assert.equal(R.stepRule(0, R.MOUNTAIN, true), 'ok');
  assert.equal(R.stepRule(0, R.TOWN, false), 'enter'); assert.equal(R.stepRule(2, R.WATER, false), 'ok'); assert.equal(R.stepRule(2, R.FIELD, false), 'dismount'); assert.equal(R.stepRule(1, R.WATER, false), 'ok');
});
test('maps: sizes, start square, entrances sit on town tiles', () => {
  assert.equal(ISLE.cells.length, ISLE.w * ISLE.h); assert.ok([R.FIELD, R.FOREST, R.SWAMP].includes(isleTerrain(72, 43)));
  for (const e of ENTRANCES) { const t = tileAt(ISLE, e.x, e.y); assert.ok(t >= 186 && t <= 200, `${e.name} ${t}`); }
});
test('every counter in every town can be reached on foot from its gate', () => {
  for (const t of Object.values(TOWNS)) {
    const g = new Game(lcg(1)); g.s.town = { id: t.id, people: [], bodies: [], hostile: false, frozen: 0, tries: [], served: [] };
    for (const q of t.shops) {
      let ok = false;
      for (let y = q.y1; y <= q.y2 && !ok; y++) for (let x = q.x1; x <= q.x2 && !ok; x++)
        if (!(x === q.kx && y === q.ky) && g.cell(x, y) >= t.map.walk && ((x === t.map.x && y === t.map.y) || findPath(t.map.w, t.map.h, t.map.x, t.map.y, x, y, (a, b) => g.cell(a, b) >= t.map.walk))) ok = true;
      assert.ok(ok, `${t.name}: ${q.name}`);
    }
  }
});
test('transport shops park on ground that suits what they sell', () => {
  for (const t of Object.values(TOWNS)) for (const q of t.shops) if (q.type === 4) { setLand(t.land);
    if ((q.stock![4] ?? 9) < 5) assert.equal(isleTerrain(q.park![0], q.park![1]), R.WATER, `${t.name} boat`);
    assert.notEqual(isleTerrain(q.park![2], q.park![3]), R.WATER, `${t.name} mount`);
  }
  setLand(0);
});
test('which Landor towns can be walked to from the start without rope or boat', () => {
  const reach = ENTRANCES.filter((e) => [[0, 0], [1, 0]].some(([i]) => findPath(ISLE.w, ISLE.h, ISLE.x, ISLE.y, e.x + i, e.y, (x, y) => [1, 2, 3].includes(isleTerrain(x, y)), 1e6))).map((e) => e.name);
  console.log('reachable on foot:', reach.join(', ')); assert.ok(reach.length >= 1);
});
test('a thousand random games never break the state', () => {
  for (let seed = 1; seed <= 1000; seed++) {
    const r = lcg(seed), g = new Game(r); g.begin();
    for (let i = 0; i < 400; i++) {
      const s = g.s, h = s.hero, k = r() % 20;
      if (s.over) g.resurrect();
      else if (s.fight) { if (s.fight.offer) (k & 1 ? g.accept() : g.decline()); else if (s.fight.stranger && k < 10) g.talk(); else if (k < 14) g.attack(r() % 5); else if (k < 16) g.cast(r() % 4); else g.flee(); }
      else if (s.town && k === 0) { const t = g.targets()[0]; if (t) g.townStrike(t.p); } else if (k === 1) g.loot(); else if (k === 2) g.buy(r() % 14); else if (k === 3) { g.buyFood(5); g.service(); g.buyHealing(20); g.bank(r() % 50 - 25); g.sell('weapon', r() % 14); }
      else if (k === 4) g.dismount(); else if (k === 5 && seed % 3 === 0 && !s.town) { const e = ENTRANCES[r() % 15]; s.x = e.x; s.y = e.y - 1; g.step(2); if (seed % 6 === 0) { h.gold = 9999; h.rank = r() % 5; } }
      else g.step(r() % 4);
      for (const [n, v] of Object.entries({ hp: h.hp, food: h.food, gold: h.gold, bank: h.bank })) assert.ok(Number.isInteger(v) && v >= 0 && v <= 65535, `seed ${seed} step ${i} ${n}=${v}`);
      assert.ok(h.weapons[h.weapon] > 0 && (h.armor < 0 || h.armors[h.armor] > 0), `seed ${seed} equipped`);
      g.events.length = 0;
    }
    assert.deepEqual(JSON.parse(JSON.stringify(g.s)), g.s);
  }
});

const DIR = (dx: number, dy: number) => [[0, -1], [1, 0], [0, 1], [-1, 0]].findIndex(([a, b]) => a === dx && b === dy);
/** Walk a game to a spot on its present map, the way a tap does. */
function walk(g: Game, x: number, y: number): string {
  let res = 'moved';
  for (let n = 0; n < 400 && (g.s.x !== x || g.s.y !== y); n++) {
    const m = g.townDef!.map, p = findPath(m.w, m.h, g.s.x, g.s.y, x, y, (a, b) => g.open(a, b)); if (!p) return 'no way';
    res = g.step(DIR(p[0][0] - g.s.x, p[0][1] - g.s.y)); if (p.length === 1) return res;
  }
  return res;
}
const atCastle = () => { const g = new Game(lcg(5)); g.begin(); g.s.x = 17; g.s.y = 75; g.step(0); assert.equal(g.s.town?.id, 16); return g; };
test('the castle: first audience, locks, chests, the Orb and all three promotions', () => {
  const g = atCastle(), h = g.s.hero, q = g.s.quest;
  assert.equal(walk(g, 8, 16), 'no way'); // the brass doors are shut
  walk(g, 39, 33); assert.equal(g.room, 'visions'); assert.deepEqual([h.rank, h.strength, h.agility, q.stage], [1, 20, 20, 1]); assert.ok(g.events.some((e) => e.e === 'scene' && /Adventurer/.test(e.text)));
  walk(g, 39, 40); walk(g, 39, 33); assert.equal(q.stage, 1); assert.ok(g.events.some((e) => e.e === 'scene' && /^A moment later/.test(e.text)));
  const loot = (x: number, y: number) => { g.s.town!.people = g.s.town!.people.filter((p) => p.kind !== 'guard'); g.s.town!.hostile = false; walk(g, x, y); assert.equal(g.ahead?.kind, 'chest', `chest at ${x},${y}`); g.openChest(); assert.ok(g.s.town!.hostile); };
  loot(20, 26); assert.ok(Q.holds(q, Q.EMERALD)); loot(23, 3); assert.ok(Q.holds(q, Q.COPPER)); assert.equal(h.strength, 25); loot(5, 43); assert.ok(Q.holds(q, Q.IRON));
  const gold = h.gold; loot(29, 43); assert.ok(h.gold > gold); const left = h.gold; g.openChest(); assert.equal(h.gold, left); assert.equal(g.cell(29, 43), 78);
  g.s.town!.hostile = false; walk(g, 4, 33); assert.equal(g.room, 'elfron'); assert.ok(g.host); h.gold = 9000; g.learnCharm(); assert.deepEqual([h.charisma, h.gold], [25, 7500]); g.learnCharm(); assert.equal(h.charisma, 25);
  g.leave(); assert.equal(g.s.wanted, null);
  q.has.push(Q.WAND, Q.BRASS); q.wand = 3; g.s.x = 17; g.s.y = 75; g.step(0); walk(g, 39, 33); assert.deepEqual([h.rank, h.stamina, q.stage], [2, 25, 2]);
  walk(g, 5, 20); assert.equal(g.room, 'maps'); g.buyMaps(); assert.deepEqual([q.maps, h.gold, g.s.over, !!g.host, h.hp], [true, 6500, null, true, h.hp]);
  walk(g, 3, 29); assert.equal(g.ahead?.kind, 'orb'); g.takeOrb(); assert.ok(Q.holds(q, Q.ORB)); assert.equal(g.cell(3, 29), 88);
  walk(g, 39, 33); assert.deepEqual([h.rank, h.strength, q.stage], [3, 35, 3]); assert.ok(Q.holds(q, Q.SILVER) && !Q.holds(q, Q.GOLD) && !Q.holds(q, Q.BRASS));
  g.leave(); g.s.x = 17; g.s.y = 75; g.step(0); assert.notEqual(walk(g, 39, 33), 'no way'); assert.notEqual(walk(g, 4, 33), 'no way');
});
test('the Orb waits for a Scout, and every chest and room can be reached', () => {
  const g = atCastle(); g.s.quest.has = [Q.SILVER]; const m = g.townDef!.map; g.s.town!.people = g.s.town!.people.filter((p) => p.kind === 'keeper');
  walk(g, 3, 29); g.takeOrb(); assert.ok(!Q.holds(g.s.quest, Q.ORB)); let chests = 0;
  for (let i = 0; i < m.cells.length; i++) if (m.cells[i] === 74 || m.cells[i] === 76) { chests++; assert.ok([0, 1].some((k) => findPath(m.w, m.h, m.x, m.y, i % m.w + k, (i / m.w) | 0, (x, y) => g.open(x, y))), `chest ${i % m.w},${(i / m.w) | 0}`); }
  console.log('castle chests:', chests);
});
test('older saves keep the rank and scores they won, and start the quest', () => {
  const s = Game.fresh('Old'); delete (s as any).quest; s.hero.rank = 2; s.hero.strength = 20; const g = new Game(lcg(3), s); assert.equal(g.s.quest.stage, 0);
  g.s.x = 17; g.s.y = 75; g.step(0); walk(g, 39, 33); assert.deepEqual([g.s.hero.rank, g.s.hero.strength, g.s.quest.stage], [2, 20, 1]);
});
/** Every square that can be walked to, opening doors on the way but never a gate that needs a key. */
function reach(g: Game, x0 = g.s.x, y0 = g.s.y) { const m = g.townDef!.map, seen = new Set([y0 * m.w + x0]), q = [[x0, y0]]; for (const [x, y] of q) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + i, b = y + j, k = b * m.w + a; if (a < 0 || b < 0 || a >= m.w || b >= m.h || seen.has(k)) continue; if (g.cell(a, b) < m.walk) { seen.add(-k); continue; } seen.add(k); q.push([a, b]); } return (x: number, y: number) => seen.has(y * m.w + x); }
const beside = (r: (x: number, y: number) => boolean, x: number, y: number, w = 1) => r(x - 1, y) || r(x + w, y) || Array.from({ length: w }, (_, i) => r(x + i, y - 1) || r(x + i, y + 1)).some(Boolean);
test('the tombs: the Amulet is near, the Wand is behind the emerald gate, and Morle past the blind priest', () => {
  const g = new Game(lcg(3)); g.enterPlace(29); let r = reach(g); assert.ok(beside(r, 12, 8, 2), 'Amulet'); assert.ok(beside(r, 80, 129), 'gate'); assert.ok(r(90, 3), 'the blind priest'); assert.ok(!r(112, 22) && !beside(r, 90, 147, 2), 'the rest is shut away');
g.s.town!.flags = { gate: 1 }; r = reach(g); assert.ok(beside(r, 90, 147, 2), 'the gate opens the way to the Wand'); assert.ok(!r(112, 22)); g.s.town!.flags = { paid: 1 }; r = reach(g); assert.ok(r(112, 22) && beside(r, 191, 59, 2), 'the priest opens the way to Morle'); assert.ok(!beside(r, 90, 147, 2));
  const d = new Game(lcg(4)); d.enterPlace(30); r = reach(d); assert.ok(!beside(r, 13, 155, 2), 'the Black Key is past the dark hall'); assert.ok(beside(r, 158, 75, 2), 'Chalice'); d.s.town!.flags!.flame = 1; r = reach(d); assert.ok(beside(r, 13, 155, 2), 'Black Key');
});
test('the dungeons: every level can be reached, treasure found, and hero and monsters fight', async () => {
  const D = await import('../src/dungeon.ts'); const { DUNGEON } = await import('../src/dungeon-data.ts'); const W = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  for (const id of [26, 27]) {
    const g = new Game(lcg(id)); g.s.quest.has.push(11); g.s.hero.rank = 4; g.s.hero.rope = true; assert.equal(D.enterDungeon(g, id), 'moved'); const d = g.s.delve!;
    const start = new Set(['0,1,1']), todo: [number, number, number][] = [[0, 1, 1]]; // every step, ladder, pit and hole
    while (todo.length) { const [l, x, y] = todo.pop()!, k = D.cellAt(d, x, y, l), go = (a: number, b: number, c: number) => { const q = `${a},${b},${c}`; if (a >= 0 && a < 8 && !start.has(q)) { start.add(q); todo.push([a, b, c]); } }; for (let w = 0; w < 4; w++) { const nx = x + W[w][0], ny = y + W[w][1]; if (D.wallAt(d, x, y, w, l) !== 1 && D.cellAt(d, nx, ny, l) !== D.ROCK) go(l, nx, ny); } if (k === 9 || k === 7) go(l - 1, x, y); if (k === 10 || k === 8 || k === 4) go(l + 1, x, y); }
    for (let l = 0; l < 8; l++) { let chests = 0, n = 0; for (const q of start) { const [a, x, y] = q.split(',').map(Number); if (a === l) { n++; if (D.cellAt(d, x, y, l) === D.CHEST) chests++; } } assert.ok(n > 60 && chests > 0, `dungeon ${id} level ${l}: ${n} squares, ${chests} chests`); }
    if (id === 27) assert.ok([...start].some((q) => { const [l, x, y] = q.split(',').map(Number); return l === 7 && D.cellAt(d, x, y, 7) === D.PIT; }), 'the pit to the Conclave');
  }
  const g = new Game(lcg(5)), h = g.s.hero; h.rope = true; h.rank = 4; h.food = 60000; h.strength = 60; h.agility = 60; h.stamina = 50; h.weapon = 9; h.weapons[9] = 1; h.spells = [9, 9, 9, 9]; let kills = 0; D.enterDungeon(g, 26);
  for (let i = 0; i < 9000; i++) { h.hp = 2000; if (!g.s.delve) D.enterDungeon(g, 26); const d = g.s.delve!; if (D.inSight(g)) { if (i % 97 === 0) D.cast(g, i % 4); else D.strike(g); } else if (D.treasure(g)) D.open(g); else if (D.climbs(g) && d.level < 7 && g.r() % 3 === 0 && D.cellAt(d, d.x, d.y) !== 9) D.climb(g); else if (g.r() % 4 === 0 || !D.forward(g)) D.turn(g, g.r() & 1 ? 1 : -1); if (g.s.over) { assert.fail('died with 2000 hit points'); } kills = h.wins; g.events.length = 0; }
  assert.ok(kills > 4, `kills ${kills}`); { if (!g.s.delve) D.enterDungeon(g, 26); const d = g.s.delve!; d.level = 2; for (let i = 0; i < 30 && !g.s.quest.has.includes(21); i++) { h.hp = 2000; const at = d.cells[2].indexOf('b'); if (at < 0) { d.cells[2] = 'b' + d.cells[2].slice(1); continue; } d.x = at % 16; d.y = at >> 4; D.open(g); } assert.ok(g.s.quest.has.includes(21), 'the Scroll'); } console.log('dungeon run: level', g.s.delve?.level, 'kills', kills, 'has', g.s.quest.has); JSON.parse(JSON.stringify(g.s));
});
test('theft pays only once the merchant is dead, and then for the clumsy more often than the nimble', () => {
  const rob = (agility: number, seed: number) => { // walk in, kill the grocer of Folman, and take all six tries at the shelves
    const g = new Game(lcg(seed)); g.begin(); const e = ENTRANCES.find((a) => a.id === 4)!; g.enter(e.x, e.y); const s = g.s, q = g.townDef!.shops.find((a) => a.type === 6)!, i = g.townDef!.shops.indexOf(q);
    s.hero.agility = agility; s.x = q.x1; s.y = q.y1; g.loot(); assert.equal(s.town!.tries[i], R.LOOT_TRIES, 'the living merchant stops you'); assert.equal(s.town!.hostile, false);
    s.town!.people = s.town!.people.filter((p) => p.kind !== 'guard' && !(p.x === q.kx && p.y === q.ky)); let wins = 0;
    for (let n = 0; n < 8; n++) { const had = s.hero.food; g.loot(); if (s.hero.food > had + 15) wins++; } assert.equal(s.town!.tries[i], 0); assert.equal(s.town!.hostile, true); return wins;
  };
  const sum = (agility: number) => Array.from({ length: 200 }, (_, k) => rob(agility, k + 1)).reduce((a, b) => a + b, 0) / 1200;
  const clumsy = sum(15), nimble = sum(60); console.log('theft works', clumsy.toFixed(2), 'of the time at agility 15,', nimble.toFixed(2), 'at 60'); assert.ok(clumsy > 0.36 && clumsy < 0.48); assert.ok(nimble > 0.13 && nimble < 0.27);
});
test('the Great Fortress: three locks in turn, the Flame, the king and Simon', async () => {
  const g = new Game(lcg(21)), q = g.s.quest, h = g.s.hero; h.rank = 3; h.hp = 600; q.stage = 4; assert.equal(g.enterPlace(28), 'moved'); const calm = () => { g.s.town!.people = g.s.town!.people.filter((p) => p.kind !== 'guard'); g.s.town!.hostile = false; };
  calm(); let r = reach(g); assert.ok(beside(r, 7, 21, 2), 'the first key'); assert.ok(!beside(r, 38, 38, 2) && !beside(r, 37, 12) && !r(16, 11) && !r(42, 36), 'everything else is locked');
  const face = (x: number, y: number) => { g.s.x = x; g.s.y = y; g.s.dir = 0; }; face(7, 22); assert.equal(g.ahead?.kind, 'chest'); g.take(); assert.ok(Q.holds(q, Q.SAPPHIRE)); assert.equal(g.s.town!.hostile, true); assert.equal(g.ahead, null); calm();
  g.s.x = 28; g.s.y = 46; walk(g, 39, 39); face(39, 39); g.take(); assert.ok(Q.holds(q, Q.RUBY)); calm(); g.s.x = 28; g.s.y = 46; g.s.town!.open = []; walk(g, 37, 13); assert.equal(g.ahead?.kind ?? (face(37, 13), g.ahead?.kind), 'flame'); g.take(); assert.ok(Q.holds(q, Q.FLAME));
  assert.equal(walk(g, 16, 11), 'no way'); q.has.push(Q.AGATE); walk(g, 16, 11); assert.equal(g.here?.title, 'King Kelfar'); const gold = h.gold, st = h.stamina; g.here!.choices[0].go!(g); assert.ok(Q.holds(q, Q.OPAL) && !Q.holds(q, Q.RUBY) && !Q.holds(q, Q.AGATE)); assert.deepEqual([h.gold - gold, h.stamina - st], [5000, 5]);
  walk(g, 42, 36); walk(g, 42, 35); assert.equal(g.here?.title, 'Simon the Stooge'); const i = h.intelligence; g.here!.choices[0].go!(g); assert.equal(h.intelligence, Math.min(80, i + 10)); assert.ok(!g.here!.choices.length); assert.notEqual(walk(g, 28, 48), 'no way');
  let chests = 0; g.s.town!.people = []; g.s.town!.open = g.townDef!.doors!.map((_, i2) => i2); r = reach(g); const m = g.townDef!.map; for (let k = 0; k < m.cells.length; k++) if (m.cells[k] === 74 || m.cells[k] === 76) { chests++; assert.ok(beside(r, k % m.w, (k / m.w) | 0, 2), `chest ${k % m.w},${(k / m.w) | 0}`); } assert.equal(chests, 29);
});
/** A knight who heads for the circle, strikes what blocks the way, and heals with what they carry. */
function crusade(seed: number, hp: number, armor: number, stat: number, bread: number) {
  const g = new Game(lcg(seed)), q = g.s.quest, h = g.s.hero; Object.assign(h, { rank: 4, hp, armor, weapon: 12, strength: stat, agility: stat, stamina: stat, intelligence: stat, food: 900 }); q.stage = 7; q.has.push(Q.WAND, Q.BREAD); q.wand = 3; q.bread = bread; g.enterPlace(31); let steps = 0;
  while (!g.s.over && !q.won && steps++ < 1500) {
    if (h.hp < 160 && q.wand) { g.waveWand(); continue; } if (h.hp < 200 && q.bread) { g.use(Q.BREAD); continue; }
    if (g.s.x >= 34 && g.s.x <= 41 && g.s.y >= 9 && g.s.y <= 17) { const read = g.here!.choices[0]; if (read.off) break; read.go!(g); continue; }
    const near = g.s.town!.people.find((p) => p.cast !== 'mantor' && Math.abs(p.x - g.s.x) + Math.abs(p.y - g.s.y) === 1); if (near) { g.townStrike(near); continue; }
    const m = g.townDef!.map, p = findPath(m.w, m.h, g.s.x, g.s.y, 35, 12, (x, y) => g.cell(x, y) >= m.walk, 40000)!, [x, y] = p[0]; g.step([[0, -1], [1, 0], [0, 1], [-1, 0]].findIndex(([a, b]) => a === x - g.s.x && b === y - g.s.y));
  }
  return { g, steps };
}
test('the Conclave: the road is long, Mantor cannot be beaten, and Destruct ends it', () => {
  for (const [hp, armor, stat, bread] of [[600, 7, 50, 0], [900, 8, 55, 5], [1200, 9, 60, 10], [2000, 9, 60, 10]]) { const all = Array.from({ length: 40 }, (_, i) => crusade(i + 1, hp, armor, stat, bread)); console.log('Conclave with', hp, 'hit points, armour', armor, 'scores', stat, 'loaves', bread, ': won', all.filter((a) => a.g.s.quest.won).length, 'of 40, steps', Math.round(all.reduce((a, b) => a + b.steps, 0) / 40), 'left', Math.round(all.reduce((a, b) => a + b.g.s.hero.hp, 0) / 40)); }
  const g = new Game(lcg(5)); g.s.hero.hp = 5000; g.s.hero.rank = 4; g.enterPlace(31); g.s.hero.spells[3] = 1; g.cast(3); assert.equal(g.s.hero.spells[3], 1); g.s.x = 42; g.s.y = 7; const m = g.s.town!.people.find((p) => p.cast === 'mantor')!; for (let i = 0; i < 20; i++) g.townStrike(m); assert.equal(m.hp, 999); assert.ok(g.events.some((e) => e.e === 'scene' && /weakling/.test(e.text)));
  g.s.x = 20; g.s.y = 9; const read = () => g.here!.choices.find((c) => c.label === 'Read Destruct')?.go!(g); read(); assert.ok(!g.s.quest.won); g.s.hero.hp = 1; g.s.hero.agility = 1; for (let i = 0; i < 60 && !g.s.over; i++) g.wait(); assert.equal(g.s.over, 'dead'); assert.ok(g.second); g.retry(); assert.deepEqual([g.s.over, g.s.town!.id, g.s.hero.hp, g.s.x], [null, 31, 5000, 1]);
  g.s.x = 36; g.s.y = 13; g.here!.choices[0].go!(g); assert.ok(g.s.quest.won && !g.s.town && g.s.land === 0); assert.deepEqual(g.events.map((e) => e.e), ['finale']); assert.ok(!Q.holds(g.s.quest, Q.BOOK)); assert.equal(g.goal.title, 'Count of Questron, Baron of Landor'); assert.equal(g.step(2), 'moved');
});
test('nobody can stand where they block the only road past the blind priest once he is paid', () => {
  const g = new Game(lcg(5)); g.s.quest.alms = true; g.enterPlace(29); const priest = g.s.town!.people.find((p) => p.cast === 'blindpriest')!; assert.ok(priest);
  const m = g.townDef!.map, on = (x: number, y: number) => g.townOpen(x, y); assert.ok(findPath(m.w, m.h, g.s.x, g.s.y, 112, 23, on, 1e6)?.length, 'the road to the magician is clear with everyone in place');
});
test('death on Casual leaves what you carry and half your gold, but never less than the original gives, and may wake you nearby', () => {
  for (const [gold, food, left, fed] of [[101, 0, 200, 200], [900, 350, 450, 350]]) {
  const g = new Game(lcg(6)); g.s.ease = 'story'; g.begin(); Object.assign(g.s.hero, { gold, food, hp: 0 }); g.s.hero.weapons[5] = 1; g.s.back = { x: g.s.x, y: g.s.y }; g.checkDeath(); assert.equal(g.s.over, 'dead');
  assert.ok(g.nearby); g.resurrect(true); assert.equal(g.s.over, null); assert.deepEqual([g.s.hero.hp, g.s.hero.gold, g.s.hero.food, g.s.hero.weapons[5]], [200, left, fed, 1]);
  }
});
test('death as in 1988: 200 of each whatever you had, stripped of magic, weapons, rope and mount, with keys, bank and rank kept', () => {
  for (const [gold, food] of [[0, 0], [9000, 900]]) {
    const g = new Game(lcg(gold + 6)); g.begin(); g.s.ease = '1988'; const h = g.s.hero; Object.assign(h, { gold, food, hp: 0, bank: 777, rank: 3, rope: true, weapon: 5, armor: 4, spells: [3, 3, 3, 3] }); h.weapons[5] = 2; h.armors = [3, 3, 3, 3, 3, 3, 3];
    const keys = [...g.s.quest.has]; g.s.quest.has.push(Q.BREAD); g.s.quest.bread = 4; g.s.quest.chests = Array.from({ length: 40 }, (_, i) => i); g.s.riding = 1; g.checkDeath(); assert.ok(!g.nearby); g.resurrect(true);
    assert.deepEqual([h.hp, h.food, h.gold, h.bank, h.rank, h.rope], [200, 200, 200, 777, 3, false]); assert.deepEqual(h.spells, [0, 0, 0, 0]); assert.deepEqual(h.weapons, [1, ...Array(13).fill(0)]); assert.equal(h.armor, -1); assert.equal(h.armors[0], 1); assert.ok(h.armors.every((n) => n < 2));
    assert.deepEqual(g.s.quest.has, keys); assert.equal(g.s.quest.bread, 0); assert.ok(g.s.quest.chests.length > 5 && g.s.quest.chests.length < 35); assert.equal(g.s.riding, 0); assert.ok(!g.s.parked[1]); assert.equal(isleTerrain(g.s.x, g.s.y), R.FIELD);
    const best = h.armors.lastIndexOf(1); assert.equal(g.spare, best); assert.match(g.s.log.at(-1)!.t, new RegExp(`${R.ARMORS[best]} to put on`)); g.equip('armor', g.spare); assert.equal(h.armor, best); assert.equal(g.spare, -1); // you wake undressed, and are told what there is to wear
  }
});
test('a boat never leaves you standing in the sea, and what you leave can be got on again', () => {
  setLand(0); const g = new Game(lcg(3)); g.begin(); const s = g.s, wet = (x: number, y: number) => isleTerrain(x, y) === R.WATER; let deep: number[] | null = null, shore: number[] | null = null;
  for (let y = 2; y < ISLE.h - 2; y++) for (let x = 2; x < ISLE.w - 2; x++) { if (!wet(x, y)) continue; const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => wet(x + a, y + b)).length; if (n === 4) deep ??= [x, y]; if (n < 4 && isleTerrain(x, y + 1) === R.FIELD) shore ??= [x, y]; }
  s.riding = 2; [s.x, s.y] = deep!; assert.equal(g.dismount(), false); assert.equal(s.riding, 2);
  [s.x, s.y] = shore!; assert.equal(g.dismount(), true); assert.equal(g.mount, 2); g.board(); assert.equal(s.riding, 2); assert.equal(g.mount, 0);
  const at = [s.x, s.y]; s.dir = 2; g.alight(); assert.equal(s.riding, 0); assert.ok(!wet(s.x, s.y), 'on land'); assert.deepEqual([s.parked[2]!.x, s.parked[2]!.y], at, 'the boat waits at the edge'); assert.equal(g.shore, -1);
});
test('a dungeon warns once at its door, of a missing rope or too few hit points, and then lets you in', () => {
  const g = new Game(lcg(8)); g.begin(); const s = g.s; s.land = 1; setLand(1); Object.assign(s, { x: 84, y: 46, dir: 0 }); Object.assign(s.hero, { rank: 4, hp: 900, rope: false }); s.quest.has.push(Q.BLACK);
  assert.equal(g.step(0), 'stopped'); assert.ok(!s.delve); assert.deepEqual(g.events.map((e) => e.e), ['dare']); g.events.length = 0; g.step(0); assert.equal(s.delve?.id, 26); s.delve = null;
  s.hero.rope = true; g.step(0); assert.equal((s.delve as { id: number } | null)?.id, 26, 'nothing to warn of'); s.delve = null; g.events.length = 0;
  Object.assign(s, { x: 39, y: 47 }); assert.equal(g.step(0), 'stopped'); assert.equal(g.events.length, 1); g.step(0); assert.equal((s.delve as { id: number } | null)?.id, 27); s.delve = null; g.events.length = 0;
  s.hero.hp = 14000; g.step(0); assert.equal((s.delve as { id: number } | null)?.id, 27); assert.ok(!g.events.some((e) => e.e === 'dare')); setLand(0);
});
test('the trapdoor of a tomb warns once when the food will not last there and back', () => {
  for (const [food, ease, warned] of [[200, '1988', true], [460, '1988', false], [200, 'story', false]] as const) {
    const g = new Game(lcg(8)); g.begin(); const s = g.s; s.ease = ease; s.land = 1; setLand(1); s.quest.has.push(Q.ONYX); g.enterPlace(25); Object.assign(s, { x: 8, y: 19, dir: 2 }); s.hero.food = food; g.events.length = 0;
    g.step(2); assert.equal(g.events.some((e) => e.e === 'dare'), warned); assert.equal(s.town?.id, warned ? 25 : 30); if (warned) { g.events.length = 0; g.step(2); assert.equal(s.town?.id, 30); assert.ok(!g.events.some((e) => e.e === 'dare')); }
  } setLand(0);
});
test('on Casual a foe\'s blow counts double only when you have just struck too', () => {
  const worst = (ease: 'story' | '1988', act: (g: Game) => void) => { let most = 0; for (let k = 1; k <= 80; k++) { setLand(0); const g = new Game(lcg(k)); g.s.ease = ease; g.begin(); Object.assign(g.s.hero, { hp: 900, rank: 4 }); g.challenge({ key: 'test', name: 'A test', set: 'land' } as never, 4, 1, 900); g.events.length = 0; act(g); for (const e of g.events) if (e.e === 'hurt') most = Math.max(most, e.amount); } return most; };
  const strike = (g: Game) => g.attack(), other = (g: Game) => { g.s.hero.weapons[1] = 1; g.equip('weapon', 1); }; assert.ok(worst('1988', other) > 0); assert.ok(worst('story', strike) > worst('1988', strike) * 1.6, 'an exchange'); assert.equal(worst('story', other), worst('1988', other), 'a turn without a blow of yours');
});
test('a chest in the castle says what it may cost, and Rivercrest Tomb what lives there, for as long as you are not ready', () => {
  setLand(0); const g = new Game(lcg(8)), s = g.s, h = s.hero; g.begin(); Object.assign(h, { gold: 2402, rank: 1, hp: 221 });
  assert.match(chestAsk(s, 'castle').text, /every guard in the castle .* Fireballs stop them cold: ten give you a fighting chance, and you have none\. If you die, you lose all but 200 of your 2,402 gold\. Gold in the bank stays safe\.$/);
  h.weapons[3] = 1; h.spells[1] = 4; assert.match(chestAsk(s, 'castle').text, /you have 4\. If you die, you lose your weapons, your magic and all but 200 of your 2,402 gold\./); h.spells[1] = 10; assert.doesNotMatch(chestAsk(s, 'castle').text, /Fireballs/);
  s.ease = 'story'; assert.match(chestAsk(s, 'castle').text, /you’ll lose 1,201 of your 2,402 gold/); h.gold = 150; assert.doesNotMatch(chestAsk(s, 'castle').text, /gold/);
  s.ease = '1988'; h.spells = [0, 0, 0, 0]; assert.match(tombRisk(s)!, /^A single hit down there can cost \d+ hit points\. You have 221 of 400, and no spells\. Pack five Fireballs, and fall back on the Book of Magic/); h.hp = 400; assert.match(tombRisk(s)!, /You have 400 and no spells\./); h.spells[3] = 5; assert.equal(tombRisk(s), null); h.hp = 100; assert.match(tombRisk(s)!, /A healer/); s.quest.has.push(Q.WAND); assert.equal(tombRisk(s), null);
});
test('the Book of Magic can be read wherever it would do something, for hit points, and never takes the last of them', async () => {
  const D = await import('../src/dungeon.ts'), at = (hp = 400, k = 5) => { setLand(0); const g = new Game(lcg(k)); g.begin(); Object.assign(g.s.hero, { hp, rank: 4, spells: [2, 2, 2, 2] }); return g; };
  const meet = (g: Game, n = 3, more = {}) => { g.s.fight = { monster: 4, stranger: false, terrain: R.FIELD, frozen: 0, offer: null, foes: Array.from({ length: n }, () => ({ hp: 900, max: 900 })), ...more }; g.events.length = 0; return g; };
  const refused = (g: Game, ...spells: number[]) => { for (const i of spells) { const hp = g.s.hero.hp; assert.ok(g.unread(i), `${R.SPELLS[i]} should be a waste`); g.read(i); assert.equal(g.s.hero.hp, hp); } assert.deepEqual(g.s.hero.spells, [2, 2, 2, 2]); };
  assert.deepEqual([...R.BLOOD], [35, 70, 120, 120, 120]); assert.ok(Q.holds(at().s.quest, Q.BOOK), 'from the first day'); refused(at(), 0, 1, 2, 3, 4);
  for (const i of [0, 1, 2, 3]) { const g = meet(at()); g.read(i); assert.deepEqual(g.events[0], { e: 'hurt', amount: R.BLOOD[i], by: undefined }); assert.deepEqual(g.s.hero.spells, [2, 2, 2, 2], 'what you carry is not touched'); if (i === 2) { assert.equal(g.s.fight, null); assert.equal(g.s.hero.hp, 280); } if (i === 3) assert.ok(g.s.fight!.frozen >= 6); }
  refused(meet(at(120)), 2, 3); const last = meet(at(121)); last.read(2); assert.equal(last.s.hero.hp, 1); assert.ok(!last.s.over); refused(meet(at(), 1, { stranger: true }), 0, 1, 2, 3); refused(meet(at(), 1, { boss: { key: 'x', name: 'A test' } }), 2);
  const town = at(); town.enterPlace(4); refused(town, 0, 1, 2); town.read(3); assert.equal(town.s.town!.frozen, 3); assert.equal(town.s.hero.hp, 280); refused(town, 3);
  const tomb = at(); tomb.enterPlace(29); tomb.read(3); assert.ok(tomb.s.town!.frozen >= 7); assert.equal(tomb.s.hero.hp, 280); refused(tomb, 2, 3);
  const deep = at(900); D.enterDungeon(deep, 26); const d = deep.s.delve!; d.mobs.length = 0; refused(deep, 0, 1, 2, 3); const [x, y] = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([a, b]) => [d.x + a, d.y + b]).find(([a, b]) => D.cellAt(d, a, b) !== D.ROCK)!; d.mobs.push({ id: 999, kind: 1, level: d.level, x, y, hp: 900, max: 900 }); deep.read(2); assert.equal(D.mobsHere(d).length, 0); assert.equal(deep.s.hero.hp, 780); setLand(0);
});
test('an eagle left behind stays in the land where you left it', () => {
  setLand(1); const g = new Game(lcg(7)); g.s.ease = 'story'; g.begin(); g.s.land = 1; setLand(1); g.s.riding = 1; g.s.back = { x: g.s.x, y: g.s.y }; g.s.hero.hp = 0; g.checkDeath(); g.resurrect(false);
  assert.equal(g.s.parked[1]?.land, 1); assert.equal(g.s.land, 0); assert.equal(g.s.riding, 0); setLand(0);
});

test('several rounds told as one follow the same dice as single blows, and leave one line', () => {
  const dice = (seed: number) => () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 16; const make = (hp: number, seed: number) => { const g = new Game(dice(seed)); g.s.ease = '1988'; g.s.hero.hp = hp; g.s.hero.weapon = 2; g.s.fight = { monster: 9, stranger: false, terrain: 1, frozen: 0, offer: null, foes: [{ hp: 40, max: 40 }, { hp: 30, max: 30 }] }; return g; };
  for (let seed = 1; seed < 40; seed++) {
    const a = make(900, seed), b = make(900, seed); while (a.s.fight && !a.s.over) a.attack(0); const lines = b.s.log.length; for (let k = 0; k < 400 && b.s.fight && !b.s.over; k++) b.brawl(0, 6, 1);
    assert.equal(a.s.hero.hp, b.s.hero.hp); assert.equal(a.s.hero.gold, b.s.hero.gold); assert.equal(a.s.hero.wins, b.s.hero.wins); const told = b.s.log.slice(lines).filter((l) => /You (trade|beat)|too much/.test(l.t)); assert.equal(told.length, 1); assert.ok(!b.s.log.some((l) => /You (hit|miss)|hits you/.test(l.t)));
  }
  const g = make(200, 3); g.brawl(0, 500, 150); assert.ok(!g.s.fight || g.s.hero.hp < 150 || g.s.fight.foes.some((q) => q.hp <= 0), 'it stops in time');
});
test('a dreaded weapon stays a secret until it is heard of or found out, and changing weapons takes a turn', () => {
  const g = new Game(() => 0), h = g.s.hero; g.s.ease = '1988'; h.hp = 900; h.agility = 20; h.weapons[1] = h.weapons[4] = 1; h.weapon = 1; const meet = () => { g.s.fight = { monster: 29, stranger: false, terrain: 1, frozen: 0, offer: null, foes: [{ hp: 9000, max: 9000 }] }; }; meet();
  const day = h.day, food = h.food, tired = JSON.stringify(h); g.equip('weapon', 1); assert.equal(JSON.stringify(h), tired, 'the weapon in hand costs nothing'); g.events.length = 0; g.equip('weapon', 4); assert.ok(g.events.some((e) => e.e === 'hurt' || e.e === 'foeMiss'), 'the foe answers'); void day; void food;
  assert.ok(g.aim(29) > g.odds(29), 'the odds shown give nothing away'); g.attack(0); assert.equal(g.aim(29), g.odds(29)); assert.ok(g.s.heard!.some((q) => q.id === 'dread29')); assert.equal(g.s.heard!.filter((q) => q.id === 'dread29').length, 1);
});
