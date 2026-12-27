// What the page shows, held to the state: whole games by the bot, and after every turn the picture that was made from the events alone must be the state's own.
import assert from 'node:assert/strict'; import test from 'node:test'; import { Game } from '../src/game.ts'; import { Seen } from '../page/seen.ts'; import type { Dir } from '../src/state.ts'; import type { Answer } from '../src/turn.ts';
import { TOWNS } from '../src/pack/town.ts';  import type { Event } from '../src/events.ts'; import { Campaign } from './campaign.ts';
const FULL = !!process.env.FULL;
/** Somebody who does anything at all, and mostly walks. */
function play(seed: number, turns: number, change: (g: Game) => void) {
  let r = seed; const rnd = () => ((r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 2 ** 32), g = Game.begin('Test', seed); change(g); g.take(); let seen = new Seen(g.s), places = new Set<string>();
  for (let n = 0; n < turns; n++) {
    const was = g.s.place, what = rnd(); if (g.question) { const q = g.question, a: Answer = q.ask === 'yes' ? rnd() < 0.6 : q.ask === 'way' ? Math.floor(rnd() * 4) : q.ask === 'pick' ? q.choices[Math.floor(rnd() * q.choices.length)].id : q.ask === 'amount' ? Math.floor(rnd() * Math.min(q.most, 5)) : q.contest === 'flipflop' ? { ticks: 0, bucket: 6 } : { hits: 0 }; g.answer(a); } else if (what < 0.72) g.move(((rnd() < 0.7 ? n >> 3 : Math.floor(rnd() * 4)) & 3) as Dir); else { const c = g.commands[Math.floor(rnd() * g.commands.length)]; g.do(c); }
    const e = g.take(); for (const x of e) { seen.apply(x, g); } places.add(g.s.place); if (g.question) continue; const wrong = seen.agrees(g.s); assert.deepEqual(wrong, [], `seed ${seed}, turn ${n}, ${was} to ${g.s.place}: ${e.map((x) => x.e).join(' ')}`); seen.settle(g.s); if (g.s.hero.hp < 50 && !g.question) { g.s.hero.hp = 200; seen = new Seen(g.s); }
  } return places;
}
test('the museum and the open country', () => { for (let s = 1; s <= (FULL ? 60 : 8); s++) play(s, 900, (g) => { Object.assign(g.s.hero, { hp: 900, maxHp: 900, food: 900, gold: 900 }); if (s & 1) Object.assign(g.s, { place: 'overworld' }); g.s.items[17] = 3; if (s % 4 === 2) { g.s.story.exhibits[15] = 2; g.s.story.exhibits[10] = 1; Object.assign(g.s.museum, [{ x: 9, y: 21 }, { x: 16, y: 22 }][(s >> 2) & 1]); // at the edge of the light
    (g as unknown as { play(c: unknown, a: unknown[]): void }).play({ do: 'arrive', at: 'museum' }, []); } }); });
test('a display read again while its case is open stays open, also while the question waits', () => {
  const g = Game.begin('Test', 1); g.s.museum.changed = {}; Object.assign(g.s.museum, { x: 2, y: 10, facing: 2, here: 0x42 }); g.s.story.exhibits[15] = 2; g.take(); const seen = new Seen(g.s);
  for (let n = 0; n < 2; n++) { g.do('xamine'); assert.equal(g.question?.id, 'museum.readAgain'); for (const x of g.take()) seen.apply(x, g); assert.deepEqual([seen.plaque, seen.open], [15, { display: 15, second: false }], `reading ${n + 1}`); g.answer(false); for (const x of g.take()) seen.apply(x, g); assert.deepEqual(seen.agrees(g.s), []); }
});
test('towns, with thieves in them', () => { for (let id = 0; id < 12; id++) play(id + 50, FULL ? 3000 : 500, (g) => { Object.assign(g.s.hero, { hp: 900, maxHp: 900, food: 900, gold: 9000 }); g.s.place = 'overworld'; Object.assign(g.s.road, { land: id === 11 ? 1 : 0 }); g.take(); (g as unknown as { play(c: unknown, a: unknown[]): void }).play({ do: 'arrive', at: 'town', how: { which: id } }, []); assert.equal(g.s.town!.x, TOWNS[id].entry.x); if (id & 1) g.s.town!.alarm = true; }); });
test('the dungeons', () => { for (const id of [1, 2, 3]) for (let s = 0; s < (FULL ? 8 : 2); s++) play(id * 10 + s, 900, (g) => { Object.assign(g.s.hero, { hp: 900, maxHp: 900, food: 900 }); g.s.items[11] = 1; (g as unknown as { play(c: unknown, a: unknown[]): void }).play({ do: 'arrive', at: 'dungeon', how: { which: id } }, []); }); });
test('the castle and the fortress', () => { for (const at of ['castle', 'fortress']) for (let s = 0; s < (FULL ? 12 : 4); s++) play(s + 80, FULL ? 3000 : 900, (g) => { Object.assign(g.s.hero, { hp: 900, maxHp: 900, food: 900, gold: 900 }); g.s.items[17] = 3; g.s.items[24] = 9; g.s.arms[0] = { kind: 5, quality: 3 }; g.s.weapon = { slot: 0, kind: 5 }; (g as unknown as { play(c: unknown, a: unknown[]): void }).play({ do: 'arrive', at }, []); if (s & 1) g.s.castle!.alarm = true; }); });
class Watched extends Campaign { told: Event[] = []; protected override note(e: Event) { this.told.push(e); super.note(e); } }
test('a whole game, from the first step to the ending: the cards and the stones too, while a question is still open', () => {
  {
    const g = Game.begin('Hero', 3), b = new Watched(g), seen = new Seen(g.s); let i = 0, tables = 0; const pictures = new Set<number>();
    while (b.tick()) {
      assert.ok(++i < 60000); const s = b.g.s, e = b.told.splice(0); for (const x of e) { seen.apply(x, b.g); if (seen.ending) pictures.add(seen.ending); }
      const t = s.table; if (b.g.question && t && seen.table && (t.game === 'blackjack' || t.game === 'stones')) { tables++; const bare = (o: object) => JSON.stringify({ ...o, bet: 0 }); assert.equal(bare(seen.table), bare(t), `at the table, ${b.g.question.id}: ${e.map((x) => x.e).join(' ')}`); }
      if (!b.g.question && !s.over) { const wrong = seen.agrees(s); assert.deepEqual(wrong, [], `turn ${i}, ${s.place}: ${e.map((x) => x.e).join(' ')}`); seen.settle(s); }
    }
    assert.equal(b.done, 'won'); assert.ok(tables > 5, `${tables}`); assert.deepEqual([...pictures], [1, 2, 3, 4, 5]); assert.equal(new Seen(b.g.s).ending, 5);
  }
});
