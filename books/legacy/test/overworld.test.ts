// The open country beside the original's program 14E: the same states, the same dice, the same answers.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/game.ts'; import * as L from '../src/land.ts';
import { ITEM, newState, type Dir, type Meeting, type State } from '../src/state.ts';
import { COMMANDS, type Command } from '../src/turn.ts'; import { PACK } from '../src/pack.ts'; import { crowd, foeHp } from '../src/rules.ts';
import { Basic } from './original/basic.ts'; import { Tape } from './original/beside.ts'; import { RoadBeside } from './original/road.ts';
import { still } from './original/still.ts'; import { overworld } from '../src/overworld.ts'; import { OVERWORLD } from '../src/words/overworld.ts';

const MANY = process.env.FULL ? 60000 : 6000;
still('overworld'); // the other places do not play on from where this one ends
/** Every way in, on each land. */
const DOORS = [0, 1, 2].map((land) => { const at: [number, number][] = []; for (let y = 64; y < 192; y++) for (let x = 64; x < 192; x++) if (L.groundAt(land, x, y) > 7) at.push([x, y]); return at; });
/** A hero somewhere in the middle of a game, with anything the rules allow. */
function anywhere(t: Tape): State {
  const n = (k: number) => Math.floor(t.rnd() * k), one = <T>(a: readonly T[]) => a[n(a.length)], s = newState('T', 0), h = s.hero, r = s.road; s.place = 'overworld';
  Object.assign(h, { level: 1 + n(8), hp: one([5 + n(30), 60 + n(90), 100 + t.rnd() * 900]), food: one([0.05, n(60), 40 + t.rnd() * 400]), gold: one([0, n(80), t.rnd() * 6000]), bank: n(3) * n(4000), strength: 12 + n(40), agility: 10 + n(40), endurance: 10 + n(40), charm: 15 + n(30), intelligence: 12 + n(40) }); h.maxHp = Math.max(200, Math.ceil(h.hp) + one([0, 0, 40, 500]));
  s.turns = one([n(500), n(6000), n(25000)]); s.days = n(2000); s.items = s.items.map((_, i) => (t.rnd() < 0.35 ? (i >= ITEM.flame ? 1 + n(20) : 1) : 0)); s.items[0] = 0; s.held = one([0, ITEM.climbingGear, ITEM.climbingGear, ITEM.herbs, ITEM.compass, ITEM.armband]); if (s.held) s.items[s.held] ||= 1; s.magic = one([0, 0, ITEM.flame, ITEM.firebolt, ITEM.seek, ITEM.killFlash]);
  const kinds = [0, 1, 2, 3, 4].map((i) => (t.rnd() < 0.5 ? 1 + n(8) : 0)), armor = [0, 1, 2].map(() => (t.rnd() < 0.5 ? 9 + n(5) : 0)); s.arms = [...kinds, ...armor].map((kind) => ({ kind, quality: n(5) }));
  const rest = (k: number) => (s.arms[k].kind || 255) * 8 + s.arms[k].quality; const w = [0, 1, 2, 3, 4].sort((a, b) => rest(a) - rest(b)).map((i) => s.arms[i]), a = [5, 6, 7].sort((x, y) => rest(x) - rest(y)).map((i) => s.arms[i]); s.arms = [...w, ...a];
  const pick = (from: number, to: number) => { const have = Array.from({ length: to - from + 1 }, (_, i) => from + i).filter((i) => s.arms[i].kind); if (!have.length || t.rnd() < 0.2) return { slot: null, kind: 0 }; const i = one(have); return { slot: i, kind: s.arms[i].kind }; }; s.weapon = pick(0, 4); s.armor = pick(5, 7);
  s.chests = s.chests.map((c) => (t.rnd() < 0.4 ? -c : c)); s.story.learned = s.story.learned.map((_, i) => i > 0 && i < 15 && t.rnd() < 0.5); s.story.exhibits[3] = n(3); s.story.coinStage = n(8); s.story.coins = [one([0, 17, 18, 19]), one([0, 20, 23]), one([0, 18])]; s.story.guardians = n(5); s.dealings.loan = n(3) * 400; s.dealings.loanDue = one([-1, 50, 900]);
  r.land = one([0, 0, 0, 1, 2]); Object.assign(r, { armorValue: t.rnd() * 6, weaponValue: s.weapon.kind + t.rnd(), faintAt: one([-1000, -1000, 14 + t.rnd() * 15]), stormSteps: n(8), mealSteps: one([0, 0, n(11)]), mealRisk: one([0.03, 0.005, 0.9]), raftsBought: n(4) }); r.stepped = t.rnd() < 0.6;
  // Where: anywhere it is possible to stand, with a liking for shores, doors and storms.
  const free = { land: r.land, rafts: Array(5).fill(null), lastStep: 0 }; r.aboard = t.rnd() < 0.25;
  if (r.aboard) { const [x0, y0, w0] = one([[67, 67, 120], [80, 80, 90], [190, 80, 60], [30, 90, 14], [205, 100, 20], [100, 125, 30]]); do { r.x = x0 + n(w0); r.y = y0 + n(w0); } while (r.x > 240 || r.y > 240 || L.tryStep({ ...free, aboard: true }, r.x, r.y, 'walk').terrain !== 7); r.terrain = 7; r.lastStep = one([0, 5, 6, 7, 8]); }
  else for (;;) { r.x = 66 + n(122); r.y = 66 + n(122); if (t.rnd() < 0.25) { const [x, y] = one(DOORS[r.land]), [a, b] = one([[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]); r.x = x + a; r.y = y + b; } const g = L.groundAt(r.land, r.x, r.y); if (g === 7) continue; r.terrain = g; r.lastStep = g > 7 ? 3 : 0; if (t.rnd() < 0.5) break; if ([[0, 1], [1, 0], [0, -1], [-1, 0]].some(([a, b]) => { const q = L.groundAt(r.land, r.x + a, r.y + b); return q >= 6; })) break; }
  for (let i = 0; i < 5; i++) if (t.rnd() < 0.3) { r.rafts[i] = { x: r.x + one([-1, 0, 1]), y: r.y + one([-1, 0, 1]) }; if (r.rafts[i]!.x === r.x && r.rafts[i]!.y === r.y) r.rafts[i] = null; } if (r.land) r.raftsAtHome = r.raftsAtHome.map((_, i) => (t.rnd() < 0.5 ? { x: 80 + i, y: 90 } : null));
  const q = r.terrain < 8 ? [[0.25, 0.5], [0.22, 0.4], [0.25, 0.5], [0.35, 0.55], [0.4, 0.6], [0.35, 0.55], [0.4, 0.6], [-1, 0.5]][r.terrain] : [0.3, 0.5]; r.oddsOther = q[0]; r.oddsFriendly = q[1];
  if (t.rnd() < 0.6) {
    const stage = one(['coming', 'hostile', 'hostile', 'friendly'] as const), count = crowd(t, s.turns), kind = n(32), f = PACK.foes[kind], m: Meeting = { stage, from: n(4) as Dir, count, met: count + n(3), kind: -1, hp: [], strength: 0, agility: 0, weakness: 99, blocked: 0 }; if (stage !== 'coming') Object.assign(m, { kind, strength: f.strength, agility: f.agility, weakness: f.weakness, blocked: n(5), hp: Array.from({ length: count }, () => Math.ceil(foeHp(t, f.hp, r.land) * t.rnd()) || 1) }); r.meeting = m;
  }
  return s;
}
const PLACES: Record<string, string[]> = { '84': ['town'], '34': ['castle', 'fortress'], '58': ['museum'], '24': ['dungeon'] };

test('any turn, from anywhere: the same as in the original', () => {
  const seen: Record<string, number> = {}, bad: string[] = [];
  for (let k = 0; k < MANY; k++) {
    const t = new Tape(k * 7919 + 13), start = anywhere(t), b = new RoadBeside(k + 1), way = Math.floor(t.rnd() * 4) as Dir, cmds = overworld.commands, what = t.rnd() < 0.45 ? null : cmds[Math.floor(t.rnd() * cmds.length)];
    const basic = b.original(start, what ? { command: COMMANDS[what] } : { way }); let why: string; try { why = basic.gosub(400); } catch (e) { throw new Error(`case ${k}, the original: ${(e as Error).message}`); }
    const thrown = b.tape.at, asked = b.asked, g = new Game(structuredClone(start), b.tape); let out; try { out = b.port(g, (g) => (what ? g.do(what) : g.move(way))); } catch (e) { throw new Error(`case ${k}, the port (${what ?? way}): ${(e as Error).stack}`); }
    const left = why.startsWith('load '), to = why.slice(5); let diff = b.compare(g.s, out.events, left);
    // Two differences are meant; docs/OPEN.md says why. The cartridge forgets the rafts of Tarmalon at the museum's door, and on a doorstep "Check your supplies!!" goes by a left-over number.
    if (g.s.place === 'museum' && !start.road.land) diff = diff.filter((d) => !d.startsWith('rafts')); if (g.s.road.terrain > 7 || out.events.some((e) => e.e === 'say' && e.id === 'overworld.enter')) diff = diff.filter((d) => !(d.startsWith('words') && new Set(d.replace(/CHECKYOURSUPPLIES/g, '').match(/[A-Z0-9]{9,}/g)).size === 1));
    if (left ? !PLACES[to]?.includes(g.s.place) : g.s.place !== 'overworld') diff.push(`place: ${why} there, ${g.s.place} here`); if (b.tape.at !== thrown) diff.push(`throws: ${thrown} there, ${b.tape.at} here`); if (out.asked !== asked) diff.push(`questions: ${asked} there, ${out.asked} here`);
    for (const e of out.events) seen[e.e === 'say' ? e.id : e.e] = (seen[e.e === 'say' ? e.id : e.e] ?? 0) + 1;
    if (diff.length) { bad.push(`case ${k}: ${what ?? `move ${way}`}, ${JSON.stringify(start.road.meeting?.stage ?? null)} on ${start.road.terrain} in land ${start.road.land}\n  ${diff.join('\n  ')}`); if (bad.length > 7) break; }
  }
  assert.equal(bad.length, 0, `${bad.length} different:\n${bad.join('\n')}`); if (process.env.SHOW) console.log(seen);
  const never = Object.keys(OVERWORLD).filter((k) => !seen[`overworld.${k}`] && !/^(castle|museum|dungeon|ground|average|easy|slow|medium|low|high|owned|crafted|sparkling|wonderful|awesome)/.test(k)); // these are parts of other lines
  if (process.env.FULL) assert.deepEqual(never, ['pegasus'], 'every line was said by both, but for the flight out, which is below'); else assert.ok(never.length < 12, String(never));
});

test('arriving: from a town, dead or alive, and by Pegasus', () => {
  for (let k = 0; k < MANY / 10; k++) {
    const t = new Tape(k * 104729 + 5), start = anywhere(t), b = new RoadBeside(k + 9); start.road.meeting = null; start.road.stepped = false; const flight = k % 5 === 0; start.road.aboard = flight; if (flight) { start.road.land = 3; start.hero.food += 60; } if (k % 3 === 0) start.hero.hp = k % 2 ? 0 : -4.5; if (k % 31 === 0) start.hero.endurance = 0;
    start.place = 'town'; const basic = b.original(start, null), why = basic.gosub(200); assert.equal(why, 'again'); const thrown = b.tape.at, g = new Game(structuredClone(start), b.tape), out = b.port(g, (g) => g.do('leave'));
    const diff = b.compare(g.s, out.events, false); if (b.tape.at !== thrown) diff.push(`throws: ${thrown} there, ${b.tape.at} here`); assert.deepEqual(diff, [], `case ${k}`); assert.equal(g.s.place, 'overworld'); if (flight && start.hero.hp > 0 && start.hero.endurance > 0) { assert.equal(g.s.road.land, 2); assert.ok(out.events.some((e) => e.e === 'say' && e.id === 'overworld.pegasus')); }
  }
});

test('the bandits: as in the original until the fortress is rubble, and never after', () => {
  // The two versions of the line itself, for every kind of hero. They part only where the fortress is gone.
  const robbed = (lines: Record<number, string> | undefined, v: Record<string, number>, items: number, guardians: number, early: boolean) => { const b = new Basic('14E', { rnd: () => (early ? 0.05 : 0.5), sys: () => {} }, lines); for (const [k, n] of Object.entries(v)) b.set(k, n); b.put('PI%', 15, items); b.put('ST%', 18, guardians); b.stops = new Set([1305, 12000]); return b.gosub(1304) === 'line 12000'; };
  for (let LV = 1; LV <= 10; LV++) for (const TQ of [500, 501, 20000]) for (const items of [0, 1]) for (const early of [true, false]) for (let guardians = 0; guardians <= 4; guardians++) { const was = robbed({}, { LV, TQ }, items, guardians, early); assert.equal(robbed(undefined, { LV, TQ }, items, guardians, early), was && guardians < 4, `level ${LV}, ${TQ} turns, Guardians ${guardians}`); }
  // And the game: the same hero on the same dice, on his way from the fortress to Pegasus.
  for (const guardians of [0, 1, 2, 3, 4]) { let taken = 0;
    for (let k = 0; k < 60; k++) { const t = new Tape(k + 1), s = newState('T', 0); Object.assign(s, { place: 'overworld', turns: 15000 }); Object.assign(s.hero, { level: 6, hp: 900, maxHp: 1600, food: 300 }); s.story.guardians = guardians; Object.assign(s.road, { land: 2, x: 171, y: 79, terrain: L.groundAt(2, 171, 79), stepped: false });
      const g = new Game(s, t); for (let i = 0; i < 12 && !g.s.road.meeting && g.s.items[ITEM.compendium]; i++) g.move((i % 4) as Dir); taken += +!g.s.items[ITEM.compendium]; }
    if (guardians > 3) assert.equal(taken, 0); else assert.ok(taken > 10, `Guardians ${guardians}: robbed ${taken} times in 60`); }
});
