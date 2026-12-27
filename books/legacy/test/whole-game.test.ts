// One game from a new hero to the ending, by the bot, with stand-ins (stand-ins.ts) for the places that are not ported yet. The museum, the open country, the contests, the people of the
// story and the ending are the real ones. When a place is ported, take it off the list below and out of campaign.ts, and this test plays more of the real game.
import test from 'node:test'; import assert from 'node:assert/strict'; import { Game } from '../src/game.ts'; import { load, save } from '../src/save.ts'; import { ITEM } from '../src/state.ts'; import { Campaign } from './campaign.ts'; import { standIn } from './stand-ins.ts';

const STOOD_IN = ['town', 'castle', 'fortress', 'dungeon'] as const;
test('from a new hero to the last page, saved and loaded on the way', () => {
  const back = standIn([...STOOD_IN]), sat: Record<string, number> = {}; try {
    for (let seed = 1; seed <= (process.env.FULL ? 12 : 2); seed++) {
      let g = Game.begin('Hero', seed); const b = new Campaign(g); let i = 0, last = ''; while (b.tick()) { assert.ok(++i < 60000, `seed ${seed}: ${JSON.stringify(g.s.story)}`); if (i % 61 === 0) { g = b.g = load(save(b.g))!; assert.ok(g); } last = b.events.at(-1)!.e; }
      const s = b.g.s; assert.equal(b.done, 'won', `seed ${seed}`); assert.equal(s.over, 'won'); assert.equal(last, 'won'); assert.equal(s.hero.level, 10); assert.equal(s.story.guardians, 4); assert.equal(s.items[ITEM.compendium], 0); assert.equal(s.table, null);
      for (const who of ['baron', 'guardians', 'ending']) assert.ok(b.record.story.includes(who), `${who}, seed ${seed}`); assert.equal(b.record.story.filter((w) => w === 'guardians').length, 2, 'they mark the way twice: the jewels, and the fortress'); assert.equal(b.record.story.at(-1), 'ending');
      for (const [k, n] of Object.entries(b.record.contests)) sat[k] = (sat[k] ?? 0) + n; if (process.env.SHOW) console.log(seed, i, b.record.contests, b.record.calls, b.record.atTables);
    }
  } finally { back(); } assert.deepEqual(Object.keys(sat).sort(), ['blackjack', 'flipflop', 'stadium', 'stones']);
});
