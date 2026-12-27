// Plays games without a screen and says how they went: `npm run play` for five, `npm run play -- 20 1987` for twenty from that seed on. `npm run play -- whole 3 1` plays
// three from a new hero to the ending, with stand-ins for the places that are not ported (stand-ins.ts), and says what of it was real.
import { Game } from '../src/game.ts'; import { PACK } from '../src/pack.ts'; import { townAt } from '../src/land.ts'; import { Bot, townsOnFoot } from './bot.ts'; import { Campaign } from './campaign.ts'; import { standIn } from './stand-ins.ts';
if (process.argv[2] === 'whole') {
  const [count = 3, seed = 1] = process.argv.slice(3).map(Number); standIn(); for (let i = 0; i < count; i++) {
    const g = Game.begin('Bot', seed + i), b = new Campaign(g); while (b.tally.turns < 100000 && b.tick()); const r = b.record, calls = Object.entries(r.calls).map(([p, n]) => `${p} ${n}`).join(', ');
    console.log(`seed ${seed + i}: ${b.done || 'gave up'} after ${Math.floor(g.s.days)} days and ${b.tally.deaths} deaths; levels ${b.tally.levels.join(' ')}\n  real: ${calls.split(', ').filter((c) => /^(museum|overworld)/.test(c)).join(', ')}, at the tables ${r.atTables} (${Object.entries(r.contests).map(([k, n]) => `${k} ${n}`).join(', ')}); met ${r.story.join(', ')}\n  stood in for: ${r.standIn.length} visits (${calls.split(', ').filter((c) => !/^(museum|overworld)/.test(c)).join(', ')} calls, those at the tables among them)`);
  }
  process.exit();
}
const [count = 5, seed = 1] = process.argv.slice(2).map(Number), towns = townsOnFoot(); console.log(`${towns.length} towns on foot: ${towns.map((t) => PACK.towns[townAt(t.x, t.y)!]).join(', ')}`);
for (let i = 0; i < count; i++) {
  const g = Game.begin('Bot', seed + i), b = new Bot(g, [...towns, { x: 178, y: 106 }]); while (b.tally.turns < 100000 && b.tick()); const h = g.s.hero, t = b.tally;
  console.log(`seed ${seed + i}: ${b.done || 'gave up'}; ${t.turns} turns, ${Math.floor(g.s.days)} days, ${t.met} meetings, ${t.slain} slain, ${t.deals} deals, ${t.faints} faints, ${t.deaths} deaths (${t.starved} of hunger), scroll taken ${t.robbed}; displays ${t.displays.join(' ')}, levels ${t.levels.join(' ') || 'none'}; ${Math.floor(h.gold)} gold, ${h.hp.toFixed(1)} hit points, ${h.food.toFixed(1)} food`);
}
