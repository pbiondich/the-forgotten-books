// Towns as part of a whole game, played by the bot through the calls a person has: an honest life, a life of crime, and games saved in between.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { Game } from '../src/game.ts'; import { load, save } from '../src/save.ts'; import { TOWNS } from '../src/pack/town.ts'; import { tileOf } from '../src/town/ground.ts'; import { townAt } from '../src/land.ts'; import type { Event } from '../src/events.ts'; import { Bot, townsOnFoot } from './bot.ts';

const towns = townsOnFoot(), rich = (seed: number) => { const g = Game.begin('Bot', seed); Object.assign(g.s.hero, { hp: 2500, maxHp: 2500, gold: 4000, food: 300, bank: 500, agility: 30, strength: 35 }); g.s.turns = 9000; g.s.story.exhibits[4] = 1; return g; };
test('an honest life: business at the counters of every town on foot, and nobody after you', () => {
  for (const seed of [1, 2]) { const g = rich(seed), b = new Bot(g, towns), seen = new Set<string>(); while (b.tally.turns < 20000 && b.tick()) for (const e of b.events) if (e.e === 'counter') seen.add(e.at); assert.equal(b.done, 'every goal reached'); assert.ok(b.crimes.counters > 25, String(b.crimes.counters)); assert.equal(b.crimes.jailed, 0); for (const at of ['food', 'weapons', 'armor', 'healer', 'bank', 'fortune', 'magic']) assert.ok(seen.has(at), at); assert.equal(g.s.dealings.wantedIn, null); }
});
test('a life of crime: merchants killed, tills robbed, guards fought and fled from, jail, and death, and the game goes on', () => {
  const all = { robbed: 0, killed: 0, jailed: 0, fled: 0 }; for (const seed of [3, 4, 5]) { const g = rich(seed), b = new Bot(g, towns); b.rogue = seed === 3 ? 2 : 1; while (b.tally.turns < 20000 && b.tick()); assert.equal(b.done, 'every goal reached', `seed ${seed}`); for (const k of Object.keys(all) as (keyof typeof all)[]) all[k] += b.crimes[k]; } assert.ok(all.robbed > 20 && all.killed > 8 && all.jailed > 0 && all.fled > 100, JSON.stringify(all));
});
test('what is told is enough to follow a visit without looking at the state: who stands where, which roofs are off, what the map is like, whether they are after you', () => {
  for (const seed of [4, 6]) {
    const g = rich(seed), b = new Bot(g, towns); b.rogue = 1; let page: { id: number; x: number; y: number; at: { x: number; y: number }[]; off: Set<number>; alarm: boolean; hp: number; gold: number } | null = null, followed = 0;
    const follow = (events: Event[]) => { for (const e of events) {
      if (e.e === 'entered') page = e.place === 'town' ? { id: e.which, ...TOWNS[e.which].entry, at: TOWNS[e.which].people.map((p) => p ?? { x: 255, y: 255 }), off: new Set(), alarm: false, hp: g.s.hero.hp, gold: g.s.hero.gold } : null; if (!page) continue; const p: NonNullable<typeof page> = page;
      if (e.e === 'moved') { p.x = e.x; p.y = e.y; } if (e.e === 'walks') p.at[e.at] = { x: e.x, y: e.y }; if (e.e === 'slain') p.at[e.at] = { x: 255, y: 255 }; if (e.e === 'roof') { if (e.off) p.off.add(e.house); else p.off.delete(e.house); } if (e.e === 'alarm') p.alarm = e.on;
    } };
    const take = g.take.bind(g); g.take = () => { const e = take(); follow(e); const v = g.s.town, p = page as NonNullable<typeof page> | null; if (v && p) { followed++; assert.deepEqual([p.id, p.x, p.y, p.alarm], [v.id, v.x, v.y, v.alarm]); assert.deepEqual(p.at, v.guards.map((o) => ({ x: o.x, y: o.y }))); assert.deepEqual([...p.off].sort(), [...v.lifted].sort()); } return e; };
    while (b.tally.turns < 4000 && b.tick()); assert.ok(followed > 500);
  }
});
test('a game saved in a town before there were towns goes on: LEAVE leaves, anything else begins the visit', () => {
  const old = JSON.parse(readFileSync(new URL('saves/first.json', import.meta.url), 'utf8')); delete old.open; Object.assign(old.state, { place: 'town', town: null }); Object.assign(old.state.road, { x: 82, y: 120, land: 0, meeting: null }); assert.equal(townAt(82, 120), 5);
  const a = load(JSON.stringify(old))!; assert.ok(a.do('leave')); assert.equal(a.s.place, 'overworld'); const b = load(JSON.stringify(old))!; assert.ok(b.move(1)); assert.equal(b.s.town!.id, 5); assert.deepEqual([b.s.town!.x, b.s.town!.y], [75, 17]);
});
test('a save made in a town keeps the houses as they are, and is not large', () => { const g = rich(4), b = new Bot(g, towns); b.rogue = 1; let most = 0, n = 0; while (b.tally.turns < 3000 && b.tick()) { if (!g.s.town || ++n % 40) continue; const text = save(g), v = g.s.town; most = Math.max(most, text.length); const w = load(text)!.s.town!; if (!g.question) for (let i = 0; i < 3200; i++) assert.equal(tileOf(w, i % 80, Math.floor(i / 80)), tileOf(v, i % 80, Math.floor(i / 80))); } assert.ok(most < 60000, String(most)); });
