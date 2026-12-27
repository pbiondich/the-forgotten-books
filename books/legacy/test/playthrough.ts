// Plays games without a screen and says how they went: `npm run play` for five, `npm run play -- 20 1987` for twenty from that seed on.
import { Game } from '../src/game.ts'; import { PACK } from '../src/pack.ts'; import { townAt } from '../src/land.ts'; import { Bot, townsOnFoot, wellFitted } from './bot.ts';
const [count = 5, seed = 1] = process.argv.slice(2).map(Number), towns = townsOnFoot(); console.log(`${towns.length} towns on foot: ${towns.map((t) => PACK.towns[townAt(t.x, t.y)!]).join(', ')}`);
for (let i = 0; i < count; i++) {
  const g = Game.begin('Bot', seed + i), b = new Bot(g, [...towns, { x: 178, y: 106 }]); b.rogue = 5; while (b.tally.turns < 100000 && b.tick()); const h = g.s.hero, t = b.tally, c = b.crimes;
  console.log(`seed ${seed + i}: ${b.done || 'gave up'}; ${t.turns} turns, ${Math.floor(g.s.days)} days, ${t.met} meetings, ${t.slain} slain, ${t.deals} deals, ${t.faints} faints, ${t.deaths} deaths (${t.starved} of hunger), scroll taken ${t.robbed}; displays ${t.displays.join(' ')}, levels ${t.levels.join(' ') || 'none'}, dungeons ${t.dungeons.join(' ') || 'none'}; in towns ${c.counters} counters, ${c.killed} merchants killed, ${c.robbed} robberies, ${c.jailed} times in jail; ${Math.floor(h.gold)} gold, ${h.hp.toFixed(1)} hit points, ${h.food.toFixed(1)} food`);
}
// The dungeons by themselves, with somebody who is fit for them, since a new hero seldom gets that far.
for (const id of [1, 2, 3] as const) for (let i = 0; i < count; i++) {
  const g = wellFitted(id, seed + i), b = new Bot(g, []); while (g.s.place === 'dungeon' && b.tally.turns < 6000 && b.tick()); const t = b.tally, h = g.s.hero;
  console.log(`dungeon ${id}, seed ${seed + i}: ${t.deaths ? 'died there' : g.s.place === 'dungeon' ? b.done || 'gave up' : `came out with ${t.prizes} of its treasures`}; ${t.turns} turns, ${t.slain} slain, ${t.opened} chests and boxes, strength ${h.strength}, ${Math.floor(h.hp)} hit points`);
}
