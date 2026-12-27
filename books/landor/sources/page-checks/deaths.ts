// Lists every death of the automatic player, game by game, and tallies them by place and killer.
// Written for the second critique (2026-12-25). It is a test tool only and changes nothing.
// Run it from a clone of the game:
//   node --experimental-strip-types sources/page-checks/deaths.ts 12            (12 games on the original's numbers)
//   node --experimental-strip-types sources/page-checks/deaths.ts 12 -gentle    (the same on Gentler)
// Game n uses seed n * 7919, as test/playthrough.ts does, so one game can be played again alone.
const root = process.cwd();
const { Game } = await import(`${root}/src/game.ts`), { setLand } = await import(`${root}/src/world.ts`), { Bot } = await import(`${root}/test/bot.ts`);
const lcg = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return (t ^ (t >>> 14)) >>> 0; };
const soft = process.argv.includes('-gentle'), games = +(process.argv[2] ?? 6);
const by: Record<string, number> = {};
for (let n = 1; n <= games; n++) {
  const t1 = Date.now(); setLand(0); const g = new Game(lcg(n * 7919)); if (soft) g.s.ease = 'story'; g.begin(); const b = new Bot(g);
  while (b.secs < 12 * 3600 && b.ticks < 2e6 && Date.now() - t1 < 90000 && b.tick()) g.events.length = 0;
  for (const t of b.notes) if (/died/.test(t)) { console.log(n, t); const m = /\((.*?) hits you/.exec(t), p = /day \d+ (.*?) \d+,\d+/.exec(t); const k = `${p?.[1]}: ${m?.[1] ?? '?'}`; by[k] = (by[k] ?? 0) + 1; }
}
console.log(by);
