// How long the story takes, and where a careful player dies. node --experimental-strip-types test/playthrough.ts [games] [hours] [-v] [-1988]
import { Game } from '../src/game.ts'; import { setLand } from '../src/world.ts'; import { Bot } from './bot.ts';
const t0 = Date.now(), lcg = (seed: number) => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 5;
const [games, hours, loud, hard] = [+(process.argv[2] ?? 20), +(process.argv[3] ?? 12), process.argv.includes('-v'), process.argv.includes('-1988')], all: Record<string, number[]> = {}, ends: Record<string, number> = {}, lost: Record<string, number> = {}; const mid = (a: number[]) => a.sort((x, y) => x - y)[a.length >> 1];
for (let n = 1; n <= games; n++) {
  setLand(0); const g = new Game(lcg(n * 7919)); if (hard) g.s.ease = '1988'; g.begin(); const b = new Bot(g); while (b.secs < hours * 3600 && b.ticks < 2e6 && Date.now() - t0 < 1500000 && b.tick()) g.events.length = 0;
  for (const m of b.marks) { (all[m.what] ??= []).push(m.secs / 60); (all['deaths by ' + m.what] ??= []).push(m.deaths); } const e = b.done || 'out of time'; ends[e.replace(/[\d,]+/g, '#').slice(0, 90)] = (ends[e.replace(/[\d,]+/g, '#').slice(0, 90)] ?? 0) + 1; for (const t of b.notes) if (/died/.test(t)) { const k = t.replace(/^.*?day \d+ /, '').replace(/ -?\d+,\d+/g, '').replace(/\d+\./, '#.').replace(/ \(.*/, ''); lost[k] = (lost[k] ?? 0) + 1; }
  if (loud && n === 1) { console.log(b.notes.join('\n')); console.table(b.marks); console.log(b.tally, b.by, e); }
}
console.log(`${games} games in ${((Date.now() - t0) / 1000).toFixed(1)} s`); for (const [k, v] of Object.entries(all)) if (!k.startsWith('deaths')) console.log(`${k.padEnd(34)} ${String(v.length).padStart(3)}/${games}  median ${Math.round(mid(v))} min, slowest ${Math.round(Math.max(...v))}; deaths ${mid(all['deaths by ' + k])}`); console.log('ends', ends); console.log('died', lost);
