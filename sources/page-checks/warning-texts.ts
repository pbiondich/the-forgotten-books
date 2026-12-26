// What the two new warnings say to a real hero of the first hour: the automatic player's own hero at the moment it reaches each place.
const root = process.cwd();
const { Game } = await import(`${root}/src/game.ts`), { setLand } = await import(`${root}/src/world.ts`), { Bot } = await import(`${root}/test/bot.ts`);
const W = await import(`${root}/src/warn.ts`), Q = await import(`${root}/src/story.ts`), R = await import(`${root}/src/rules.ts`);
const lcg = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return (t ^ (t >>> 14)) >>> 0; };
for (const ease of ['1988', 'story']) for (const n of [1, 2, 3]) {
  setLand(0); const g = new Game(lcg(n * 7919)); g.s.ease = ease; g.begin(); const b = new Bot(g); let c = false, t = false; const t1 = Date.now();
  const hero = () => { const h = g.s.hero; return `rank ${h.rank} hp ${h.hp}/${R.hpCap(h.rank)} armor ${h.armor} (${R.ARMORS[h.armor]}) weapon ${R.WEAPONS[h.weapon]} str ${h.strength} sta ${h.stamina} agi ${h.agility} gold ${h.gold} bank ${h.bank} spells ${h.spells} food ${h.food} day ${h.day}`; };
  while (b.secs < 12 * 3600 && b.ticks < 2e6 && Date.now() - t1 < 60000 && b.tick()) {
    g.events.length = 0; const s = g.s, q = s.quest;
    if (!c && q.stage === 1 && !Q.holds(q, Q.EMERALD) && s.town?.id === 16) { c = true; console.log(`\n[${ease} game ${n}] at the castle, minute ${Math.round(b.secs / 60)}: ${hero()}`); console.log('  as is:   ', W.chestAsk(s, 'castle').text); const keep = [...s.hero.spells]; s.hero.spells = [0, 0, 0, 0]; console.log('  no magic:', W.chestAsk(s, 'castle').text); s.hero.spells = keep; }
    if (!t && q.stage === 1 && Q.holds(q, Q.EMERALD) && !Q.holds(q, Q.WAND) && s.town?.id === 14) { t = true; console.log(`[${ease} game ${n}] at the cathedral, minute ${Math.round(b.secs / 60)}: ${hero()}`); console.log('  as is:   ', W.tombRisk(s)); const keep = [...s.hero.spells], hp = s.hero.hp; s.hero.spells = [0, 0, 0, 0]; console.log('  no magic:', W.tombRisk(s)); s.hero.hp = Math.round(R.hpCap(s.hero.rank) * 0.55); console.log('  hurt too:', W.tombRisk(s)); s.hero.spells = keep; s.hero.hp = hp; }
    if (c && t) break;
  }
}
// a brand-new hero, straight off the boat, for comparison
{ setLand(0); const g = new Game(lcg(7919)); g.begin(); const h = g.s.hero; console.log(`\nnew hero: rank ${h.rank} hp ${h.hp}/${R.hpCap(h.rank)} armor ${h.armor} sta ${h.stamina} gold ${h.gold} spells ${h.spells}`); console.log(' chest:', W.chestAsk(g.s, 'castle').text); console.log(' tomb: ', W.tombRisk(g.s)); console.log(' journal:', JSON.stringify(Q.goal(g.s.quest))); g.s.quest.stage = 1; console.log(' stage 1:', JSON.stringify(Q.goal(g.s.quest))); g.s.quest.has.push(Q.EMERALD); console.log(' with key:', JSON.stringify(Q.goal(g.s.quest))); }
