import test from 'node:test'; import assert from 'node:assert/strict';
import { Game, type State } from '../src/game.ts'; import * as Q from '../src/story.ts'; import { DATA } from '../src/data.ts';
import { DREADS, RUMOURS, dreadKnown, guideOf, heard, journal, knows, mesronSaid, tell, toldOf, wanting } from '../src/rumours.ts';
import { anyUnheard, unheard } from '../src/folk.ts'; import { directions } from '../src/rumours.ts';
const lcg = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return (t ^ (t >>> 14)) >>> 0; };
const at = (stage: number, has: number[] = [], more: Partial<Q.Quest> = {}, land = 0): State => { const s = Game.fresh('Told'); s.guide = 'journal'; s.land = land; Object.assign(s.quest, { stage }, more); Q.gives(s.quest, ...has); return s; };
/** Every step of the story at which the hero could be left wondering. */
const STEPS: [string, () => State][] = [
  ['the Wand', () => at(1)], ['the Wand, key in hand', () => at(1, [Q.EMERALD])], ['Morle', () => at(2, [Q.WAND])], ['the copper key', () => at(2, [Q.WAND, Q.BRASS])], ['the crossing', () => at(3, [Q.ORB, Q.SILVER])], ['the Realm', () => at(3, [Q.ORB, Q.SILVER], {}, 1)],
  ['Twilight, from Landor', () => at(4, [Q.AGATE])], ['Twilight', () => at(4, [Q.AGATE], {}, 1)], ['Twilight, key in hand', () => at(4, [Q.ONYX], {}, 1)], ['the Black Key', () => at(6, [Q.ONYX], { been: [25, 30], clock: Q.SAVED })], ['the Black Key, Seacrest lost', () => at(6, [Q.ONYX], { been: [25, 30], clock: Q.LOST }, 1)], ['the sorcerers', () => at(7, [Q.BLACK, Q.FLAME], { been: [25, 30] }, 1)],
];
test('nobody can get stuck: a few rumours always bring back all the guidance there is', () => {
  for (const [name, make] of STEPS) for (let seed = 1; seed <= 40; seed++) {
    const s = make(), r = lcg(seed), n = wanting(s).length; assert.ok(n > 0, name); let bought = 0;
    while (wanting(s).length) { tell(s, r, 'someone'); assert.ok(++bought <= 2 * n, `${name}: ${bought} rumours for ${n} things`); }
    const g = journal(s), full = Q.goal(s.quest, s.land); assert.deepEqual([g.title, g.at, g.land], [full.title, full.at, full.land], name);
  }
});
test('the journal names no place that nobody has told of', () => {
  for (const [name, make] of STEPS) { const s = make(), g = journal(s); if (g.at) continue; assert.doesNotMatch(g.text, /Rivercrest|Twilight|Fortress|Despair|dungeon/i, name); assert.match(g.text, /Innkeepers/, name); }
  const s = at(1); assert.equal(journal(s).at, null); (s.heard ??= []).push({ id: 'wand', day: 1, from: 'x' }); assert.match(journal(s).text, /Rivercrest/); assert.ok(toldOf(s).has(14)); assert.ok(!toldOf(s).has(25));
});
test('Mesron\'s words alone never mark a place, and he always has some', () => { for (let k = 0; k <= 7; k++) { const s = at(k); s.guide = 'mesron'; assert.equal(journal(s).at, null); assert.ok(mesronSaid(s).length > 20); assert.doesNotMatch(mesronSaid(s), /^Agility|undefined/m); } });
test('every rumour can be heard, each is written down once, and all the original\'s are there', () => {
  const s = at(1), r = lcg(9); for (let i = 0; i < 400; i++) tell(s, r, 'someone'); const ids = s.heard!.map((h) => h.id); assert.equal(new Set(ids).size, ids.length); for (let i = 0; i < DATA.hints.length; i++) assert.ok(heard(s, `old${i}`) && RUMOURS[`old${i}`].text === DATA.hints[i]);
  assert.equal(DREADS.length, 5); for (const d of DREADS) assert.ok(dreadKnown(s, d.monster)); assert.ok(!dreadKnown(at(1), DREADS[0].monster));
});
test('the original\'s advice comes when it helps: what to flee first, and the bank and Time Sap with the castle\'s chest', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const s = at(0), r = lcg(seed); assert.equal(tell(s, r, 'someone').text, 'Learn what to fight and what to flee.');
    const c = at(1, [Q.WAND].slice(1)); let t = tell(c, r, 'someone'); for (let i = 0; i < 9 && !heard(c, 'emerald'); i++) t = tell(c, r, 'someone'); assert.ok(heard(c, 'emerald')); assert.ok(heard(c, 'old6') && heard(c, 'old20')); assert.equal(new Set(c.heard!.map((h) => h.id)).size, c.heard!.length); void t;
  }
  const s = at(1); s.heard = [{ id: 'old5', day: 1, from: 'x' }, { id: 'wand', day: 1, from: 'x' }, { id: 'old15', day: 1, from: 'x' }]; s.idle = 1; const t = tell(s, lcg(3), 'x'); assert.match(t.text, /finest chests in Redstone Castle\. Keep your gold in the bank, just in case you don’t make it back\. Time Sap the guards\.$/); assert.ok(t.fresh);
});
test('older saves keep their full guidance, and a new game writes a journal', () => {
  const s = at(2, [Q.WAND]); delete s.guide; delete s.heard; const g = new Game(lcg(1), JSON.parse(JSON.stringify(s))); assert.equal(guideOf(g.s), 'guide'); assert.deepEqual(g.goal, Q.goal(g.s.quest, 0)); assert.ok(!knows(g.s, 'moral'));
  const n = new Game(lcg(1)); n.begin(); assert.equal(guideOf(n.s), 'journal'); assert.equal(n.goal.title, 'Speak with Mesron'); assert.ok(n.goal.at);
});
test('a tavern tells a poor hero of the casino first, once, and nobody else does', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = at(0), r = lcg(seed); for (let i = 0; i < 60; i++) tell(s, r, 'The barber in Demph'); assert.ok(!heard(s, 'casino'));
    const p = at(0); assert.match(tell(p, r, 'The tavern in Santor').text, /^The tables/); assert.equal(p.heard!.filter((h) => h.id === 'casino').length, 1);
    const late = at(1); late.hero.rank = 1; assert.ok([1, 2].some(() => /^The tables/.test(tell(late, r, 'The tavern in Santor').text))); // after Mesron too
  }
});
test('the door of the castle, a tomb, the fortress and a dungeon says it is a good time to save, and a town does not', () => {
  const said = (id: number, set?: (g: Game) => void) => { const g = new Game(lcg(3)); g.begin(); set?.(g); g.s.log.length = 0; g.enterPlace(id); return g.s.log.filter((l) => /good time to save/.test(l.t)).length; };
  for (const id of [16, 26, 28, 29, 30]) assert.equal(said(id, (g) => { g.s.quest.has.push(Q.WAND); }), 1, `place ${id}`); for (const id of [4, 7, 14]) assert.equal(said(id), 0);
});
test('a magic shop\'s prices are remembered once the hero has stood at its counter', () => {
  const g = new Game(lcg(3)); g.begin(); g.enterPlace(7); assert.equal(g.s.wares, undefined); const q = g.townDef!.shops.find((x) => x.type === 1)!; g.s.town!.people = g.s.town!.people.filter((p) => p.x === q.kx && p.y === q.ky);
  for (let y = q.y1; y <= q.y2 && !g.s.wares; y++) for (let x = q.x1; x <= q.x2 && !g.s.wares; x++) for (const d of [0, 1, 2, 3]) { g.s.x = x; g.s.y = y; g.step(d); if (g.s.wares) break; }
  assert.equal(g.s.wares![7].length, 4); assert.ok(g.s.wares![7].every((n) => n > 0));
});
test('each of the townsfolk of Folman points a newcomer somewhere, and nobody does it elsewhere or for a Scout', () => {
  const said = (town: number, rank: number) => { const g = new Game(lcg(5)); g.begin(); g.s.hero.rank = rank; g.enterPlace(town); return g.s.town!.people.filter((p) => p.kind === 'folk').map((p) => { g.s.x = p.x - 1; g.s.y = p.y; g.s.log.length = 0; g.step(1, 0); return g.s.log.at(-1)?.t ?? ''; }); };
  const lines = said(4, 0); assert.equal(new Set(lines).size, 6); assert.ok(lines.every((l) => /^“.*”$/.test(l) && !/Good day/.test(l)), lines.join('\n')); assert.ok(lines.some((l) => /weapon.*Bay View/.test(l)) && lines.some((l) => /Taverns.*Bay View/.test(l)));
  { const g = new Game(lcg(5)); g.begin(); g.enterPlace(4); const all = g.s.town!.people.filter((p) => p.kind === 'folk'), p = all[0]; assert.ok(all.every((q) => unheard(g.s, q.id))); g.s.x = p.x - 1; g.s.y = p.y; g.step(1, 0); assert.ok(!unheard(g.s, p.id) && anyUnheard(g.s)); g.leave(); g.enterPlace(4); assert.ok(!unheard(g.s, p.id), 'the mark does not come back'); assert.equal(directions(g.s).length, 1);
    const n = g.s.town!.people.find((q) => q.kind === 'folk' && q.id !== p.id)!; g.s.x = n.x - 1; g.s.y = n.y; const at = [n.x, n.y]; for (let i = 0; i < 40; i++) g.wait(); assert.deepEqual([n.x, n.y], at, 'someone with something to say waits for you'); assert.equal(g.company, n); g.chat(); assert.equal(directions(g.s).length, 2); }
  assert.ok(said(4, 2).every((l) => /Good day/.test(l))); assert.ok(!said(7, 0).some((l) => /Bay View|Ontaga/.test(l)));
});
