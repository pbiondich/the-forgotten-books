// One game from a new hero to the ending, by the bot of campaign.ts, with every place real.
import test from 'node:test'; import assert from 'node:assert/strict'; import { Game } from '../src/game.ts'; import { load, save } from '../src/save.ts'; import { ITEM } from '../src/state.ts'; import { Campaign } from './campaign.ts';

test('from a new hero to the last page, saved and loaded on the way', () => {
  const sat: Record<string, number> = {};
  for (let seed = 1; seed <= (process.env.FULL ? 12 : 2); seed++) {
    let g = Game.begin('Hero', seed); const b = new Campaign(g); let i = 0, last = ''; while (b.tick()) { assert.ok(++i < 150000, `seed ${seed}: ${JSON.stringify(g.s.story)}`); if (i % 61 === 0) { g = b.g = load(save(b.g))!; assert.ok(g); } last = b.events.at(-1)!.e; }
    const s = b.g.s; assert.equal(b.done, 'won', `seed ${seed}`); assert.equal(s.over, 'won'); assert.equal(last, 'won'); assert.equal(s.hero.level, 10); assert.equal(s.story.guardians, 4); assert.equal(s.items[ITEM.compendium], 0); assert.equal(s.table, null);
    for (const who of ['baron', 'guardians', 'ending']) assert.ok(b.record.story.includes(who), `${who}, seed ${seed}`); assert.equal(b.record.story.filter((w) => w === 'guardians').length, 2, 'they mark the way twice: the jewels, and the fortress'); assert.equal(b.record.story.at(-1), 'ending'); assert.ok(b.record.castles.includes('castle') && b.record.castles.includes('fortress')); assert.equal(s.chests[41], -ITEM.turquoiseCoin, 'the password was paid for with the coin out of the last chest');
    for (const [k, n] of Object.entries(b.record.contests)) sat[k] = (sat[k] ?? 0) + n; if (process.env.SHOW) console.log(seed, i, b.record.contests, b.record.calls, b.record.atTables);
  }
  assert.deepEqual(Object.keys(sat).sort(), ['blackjack', 'flipflop', 'stadium', 'stones']);
});
