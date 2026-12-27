// The castle and the fortress beside the original's program 122 and its machine code: the same states, the same dice, the same answers.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { Game } from '../src/game.ts'; import { castle, others, tileOf } from '../src/castle.ts'; import { BEYOND, CHESTS, FLOORS, UPPER_CHESTS } from '../src/pack/castle.ts';
import { EXHIBIT, ITEM, newState, type CastleVisit, type Dir, type State } from '../src/state.ts'; import { COMMANDS, type Command } from '../src/turn.ts'; import { CASTLE } from '../src/words/castle.ts'; import type { Event } from '../src/events.ts';
import { squeeze, Tape, type Input } from './original/beside.ts'; import { Basic, listing } from './original/basic.ts'; import { Castellan, chestFrom, ONWARD, wayIn } from './castle-bot.ts'; import { Bot, goInside, wellFittedInside } from './bot.ts'; import { load, save } from '../src/save.ts'; import { CastleBeside } from './original/castle.ts'; import { still } from './original/still.ts';

const REAL = { ...others }; // the story's own
const MANY = process.env.FULL ? 60000 : 5000;
/** The other places and the people of the story stand still, so that what is compared ends where the original loads another program. */
function alone<T>(play: () => T): T { const back = still('castle'), them = { ...others }; others.wizard = others.baron = others.casandra = function* () {}; try { return play(); } finally { back(); Object.assign(others, them); } }
type House = 'castle' | 'fortress'; type XY = readonly [number, number];
const enter = goInside;

/** Every square a hero can stand on, by the highest number under him; and those beside them, from which a step leads there. */
const SQUARES = (['castle', 'fortress'] as const).flatMap((place) => [1, 2].map((n) => {
  const f = FLOORS[place][n - 1], at = (x: number, y: number) => f.tiles[x + y * f.width], by = new Map<number, XY[]>(), all: XY[] = [];
  for (let y = 0; y < f.height - 1; y++) for (let x = 0; x < f.width - 1; x++) { const t = [at(x, y), at(x + 1, y), at(x, y + 1), at(x + 1, y + 1)]; if (t.some((v) => v > 31 && v < 192)) continue; all.push([x, y]); const top = Math.max(...t); if (top > 191 || (top > 7 && top < 13)) by.set(top, [...(by.get(top) ?? []), [x, y]]); } return { place, floor: n as 1 | 2, f, all, by, kinds: [...by.keys()] };
}));

/** Where the Warlord's spell finds him, with the rock down behind him: the one place where anybody is ever held. */
function hold(s: State, down: number, herbs: number) { const v = s.castle!, w = 112; for (let y = 40; y < 51; y++) for (let x = 71; x < 82; x++) v.changed[x + y * w] = 40; for (const [x, y, t] of [[94, 48, 224], [99, 47, 164], [100, 47, 165], [99, 48, 166], [100, 48, 167]]) v.changed[x + y * w] = t; const dx = 93 - v.x, dy = 47 + down - v.y; for (const p of v.guards) if (p.x < 200 && Math.abs(p.x - v.x) < 14 && Math.abs(p.y - v.y) < 14) { p.x += dx; p.y += dy; } Object.assign(v, { x: 93, y: 47 + down, held: 1 }); s.hero.hp = 28; s.items[ITEM.herbs] = herbs; if (s.held === ITEM.herbs && !herbs) s.held = 0; }
/** A hero somewhere inside, in the middle of a visit, with anything the rules allow and a good deal they do not. */
function anywhere(t: Tape): State {
  const n = (k: number) => Math.floor(t.rnd() * k), one = <T>(a: readonly T[]) => a[n(a.length)], maybe = (p: number) => t.rnd() < p, s = newState('T', 0), h = s.hero, y = s.story, q = SQUARES[n(4)], f = q.f, fort = q.place === 'fortress'; s.place = q.place;
  Object.assign(h, { level: 1 + n(8), maxHp: 200 + n(2500), gold: t.rnd() * 9000, strength: 15 + n(45), agility: 15 + n(60), endurance: 15 + n(35), intelligence: 15 + n(30) }); h.hp = maybe(0.15) ? 1 + t.rnd() * 60 : maybe(0.05) ? h.maxHp + 3.5 : 1 + t.rnd() * h.maxHp;
  s.items = s.items.map(() => (maybe(0.4) ? 1 + n(3) : 0)); s.items[0] = 0; s.items[ITEM.herbs] = one([0, 1, 2, 9, 24, 25, 26, 27, 60, 130]); s.items[ITEM.seeds] = one([0, 0, 1, 4]); s.items[ITEM.compendium] = maybe(0.3) ? 1 : 0; s.held = one([0, 1, 3, 3, 4, 5, 6, 7, 8, 8, 12, 12, 12, 14, 14, 14, 11]); if (s.held) s.items[s.held] ||= 1; s.magic = one([0, 24, 25]);
  const full = maybe(0.4) ? 1 : maybe(0.2) ? 0 : 0.5; s.arms = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ kind: t.rnd() < full ? (i < 5 ? 1 + n(8) : 9 + n(5)) : 0, quality: n(5) })); const rank = (k: number) => (s.arms[k].kind || 255) * 8 + s.arms[k].quality; s.arms = [...[0, 1, 2, 3, 4].sort((a, b) => rank(a) - rank(b)), ...[5, 6, 7].sort((a, b) => rank(a) - rank(b))].map((i) => s.arms[i]);
  const w = n(5), a = 5 + n(3); if (s.arms[w].kind) s.weapon = { slot: w, kind: s.arms[w].kind }; s.armor = s.arms[a].kind ? { slot: a, kind: s.arms[a].kind } : { slot: null, kind: 0 };
  y.exhibits[EXHIBIT.guardian] = one([-1, 0, 1]); y.gasRoom = one([0, 0, 8, 9]); y.guardians = n(4); const coins = n(4); y.coins = [0, 1, 2].map((i) => (i < coins ? 17 + n(7) : 0)) as [number, number, number]; s.chests = s.chests.map((c) => (maybe(0.3) ? -c : c)); if (maybe(0.4)) s.items[ITEM.copperKey] = 0;
  const changed: Record<number, number> = {}, put = (x: number, y: number, v: number) => { changed[x + y * f.width] = v; }, box = ([x1, x2, y1, y2]: number[], v: () => number) => { for (let j = y1; j <= y2; j++) for (let i = x1; i <= x2; i++) put(i, j, v()); }, near = q.place === 'castle' ? CHESTS.filter((_, i) => i < UPPER_CHESTS === (q.floor === 1)) : [];
  if (!fort) near.forEach((c) => { const i = CHESTS.indexOf(c); if (s.chests[i] < 0) for (let k = 0; k < 3; k++) { put(c.x + k, c.y, 159 + k); put(c.x + k, c.y + 1, 164 - k); } });
  if (!fort && q.floor === 2 && maybe(0.3)) { box([11, 23, 79, 89], () => 23 + n(3)); for (const x of [57, 58, 59]) put(x, 32, 165); } if (!fort && q.floor === 2 && maybe(0.3)) { box([2, 16, 13, 26], () => 6); if (maybe(0.5)) box([7, 10, 6, 20], () => 2); } if (!fort && q.floor === 1 && maybe(0.3)) box([41, 48, 8, 11], () => 19 + n(3));
  if (fort && q.floor === 1) { if (maybe(0.2)) box([25, 29, 45, 49], () => 210); else if (maybe(0.15)) { box([25, 29, 45, 49], () => 0); for (const x of [25, 26, 27]) put(x, 50, 0); } if (maybe(0.2)) { box([44, 54, 42, 48], () => 19 + n(3)); box([38, 54, 49, 54], () => 19 + n(3)); } }
  if (fort && q.floor === 2) { put(10, 7, 54); put(10, 8, 55); if (maybe(0.3)) box([12, 14, 33, 35], () => 19 + n(3)); }
  const v: CastleVisit = (s.castle = {
    floor: q.floor, x: 0, y: 0, alarm: maybe(0.5), guards: f.people.map((p) => ({ ...p, hp: one([5, 30, 50, 140, 1 + n(160)]) })), acting: fort ? [32, 63][q.floor - 1] : 64, guardsLeft: one([3, 9, 10, 40]), close: maybe(0.8) ? 0 : 1 + n(3), changed, guise: one(['none', 'none', 'none', fort ? 'uniform' : 'invisible'] as const), seedsLeft: maybe(0.7), gas: maybe(0.6) ? 0 : h.maxHp / 4,
    suspicion: maybe(0.3), box: one([0, 1, 2] as const), frozen: maybe(0.4), held: fort ? one([0, 0, 0, 1, 2] as const) : 0, attack: fort && q.floor === 2 && maybe(0.35) ? 140 * 0.95 ** n(5) : 0, herbsAtRisk: n(14), warlord: fort && q.floor === 2 && maybe(0.25) ? one([420, 1 + n(420), 1 + n(60), -1 - n(60)]) : 0, grabbed: maybe(0.3), siren: fort ? one([0, 7500, 10002, 123, 249, 627, 3000, 15798, 15801]) : 0, alarmLevel: fort ? one([0, 1, 2] as const) : 0,
    beyond: fort ? one([75, 104]) : q.floor === 1 ? 104 : 191,
  }); if (v.held === 1 && q.floor === 2) v.held = 2; if (v.warlord > 0) v.attack = 0; if (q.floor === 1) v.warlord = v.attack = 0;
  let [x, yy] = maybe(0.75) ? one(q.by.get(one(q.kinds))!) : one(q.all); if (maybe(0.5)) { const [a, b] = one([[0, 1], [1, 0], [0, -1], [-1, 0]]); if (q.all.some(([i, j]) => i === x + a && j === yy + b)) { x += a; yy += b; } }
  if (!fort && maybe(0.2)) { const c = one(near), [a, b] = one([[1, -2], [3, 1], [1, 2], [-1, 1]]); const to = [c.x + a, c.y + b]; if (q.all.some(([i, j]) => i === to[0] && j === to[1])) [x, yy] = to; } const edge = q.all.filter(([a, b]) => !a || !b || a === f.width - 2 || b === f.height - 2); if (edge.length && maybe(0.1)) [x, yy] = one(edge); v.x = Math.min(x, f.width - 2); v.y = Math.min(yy, f.height - 2);
  v.guards.forEach((p, i) => { if (maybe(0.1)) p.x = p.y = 255; else if (i < v.acting && t.rnd() * v.acting < 5) { p.x = Math.max(0, Math.min(f.width - 2, v.x + n(13) - 6)); p.y = Math.max(0, Math.min(f.height - 2, v.y + n(13) - 6)); } else if (i < v.acting && t.rnd() * v.acting < 2) { const [a, b] = one([[0, -2], [2, 0], [0, 2], [-2, 0]]), far = 1 + n(4); p.x = Math.max(0, Math.min(f.width - 2, v.x + a * far)); p.y = Math.max(0, Math.min(f.height - 2, v.y + b * far)); } });
  if (fort && q.floor === 1 && maybe(0.25)) { v.guards[18].x = Math.max(0, v.x + one([-2, 0, 2])); v.guards[18].y = Math.max(0, v.y + one([-2, 0, 2])); } if (v.warlord > 0) { v.guards[0].x = maybe(0.5) ? 5 : Math.max(0, v.x - 2); v.guards[0].y = maybe(0.5) ? 45 : v.y; }
  if (v.held === 1) hold(s, n(2), maybe(0.6) ? 0 : 1 + n(3));
  for (const p of v.guards) if (p.x < 2 && fort || p.y < 1 || p.x < 1) p.x = p.y = 255; /* the original lets them walk off at the top and the left, where no real one ever gets: docs/OPEN.md, call 8 */ return s;
}
/** What somebody who knows the place would do where he stands, if there is anything: the right key, ice on water, a step on to what lies beside him. It may put the thing in his hand. */
function apt(t: Tape, s: State): Command | Dir | null {
  const n = (k: number) => Math.floor(t.rnd() * k), one = <T>(a: readonly T[]) => a[n(a.length)], v = s.castle!, fort = s.place === 'fortress', q = SQUARES.find((q) => q.place === s.place && q.floor === v.floor)!, held = (i: number): Command => { s.held = i; s.items[i] ||= 1; return 'use'; };
  if (t.rnd() < 0.6) { const on = q.kinds.filter((k) => fort ? k === 255 || (k > 195 && k < 206 && k !== 198) || k === 193 || k === 199 || k === 221 : [227, 217, 202, 200].includes(k)), [x, y] = one(q.by.get(one(on))!), way = n(4) as Dir, a = x - [0, 1, 0, -1][way], b = y - [-1, 0, 1, 0][way]; if (!q.all.some(([i, j]) => i === a && j === b)) return null; v.x = a; v.y = b; return way; }
  const jobs: [number, () => Command][] = fort ? [[208, () => 'speak'], [208, () => 'xamine'], [210, () => 'speak'], [195, () => one(['open', 'take', 'xamine'])], [225, () => held(ITEM.magicIce)], [194, () => held(ITEM.magicIce)], [209, () => one([held(ITEM.magicIce), 'xamine'])], [222, () => held(ITEM.guardJewel)], [223, () => (t.rnd() < 0.5 ? held(ITEM.guardJewel) : 'take')], [223, () => 'fight'], [208, () => 'fight'], [211, () => one(['fight', 'xamine'])]]
    : [[192, () => held(ITEM.ironKey)], [193, () => held(ITEM.stoneKey)], [218, () => held(ITEM.stoneKey)], [230, () => held(ITEM.copperKey)], [231, () => held(ITEM.brassKey)], [203, () => 'speak'], [193, () => 'fight'], [224, () => one(['take', 'xamine'])], [224, () => one(['take', 'xamine'])], [204, () => 'speak'], [210, () => 'speak'], [211, () => 'speak'], ...[228, 229, 194, 242, 232, 233].map((k) => [k, () => held(ITEM.magicIce)] as [number, () => Command]), ...[196, 197, 198, 199, 206, 207, 208, 209, 213, 214, 215, 216, 220, 221, 222, 223, 238, 239, 240, 241].map((k) => [k, () => 'open'] as [number, () => Command]), [210, () => 'xamine'], [211, () => 'xamine']];
  if (fort && v.floor === 2 && t.rnd() < 0.25) { Object.assign(v, { x: 12, y: 40, warlord: one([1 + n(40), 1 + n(200), -5]), attack: 0, guise: 'none' }); for (const [i, x, y] of [[0, 12, 38], [1, 14, 40], [2, 10, 40]]) Object.assign(v.guards[i], { x, y, hp: 1 + n(50) }); return t.rnd() < 0.8 ? 'fight' : 'magic'; }
  if (t.rnd() < 0.08) { const [x, y] = fort ? v.floor === 1 ? [46, 44] : [12, 33] : v.floor === 1 ? [43, 9] : [52, 6], w = q.f.width; for (let b = y; b < y + 2; b++) for (let a = x; a < x + 2; a++) v.changed[a + b * w] = 19 + n(3); v.x = x; v.y = y; return 'xamine'; }
  const can = jobs.filter(([k]) => q.by.has(k)), [k, act] = one(can); [v.x, v.y] = one(q.by.get(k)!); if (k === 224 && !fort && t.rnd() < 0.7) { v.seedsLeft = true; s.items[ITEM.seeds] = 0; } if (k === 223 && t.rnd() < 0.6) { v.attack = 0; s.items[ITEM.compendium] = 0; } return act();
}
/** What a throw is for that only made a wait longer: the flashes of the fortress as it goes up. 1891 */
const WAITS = 182;
/** Whether the castle's side rooms are played, or stand still. */
let rooms = false;
/** One call on both sides, and every difference. */
function both(b: CastleBeside, g: Game, why: string, what: Command | null, way: Dir): { diff: string[]; events: Event[]; left: boolean } {
  if (why === 'load 46') why = rooms ? b.room() : b.b.gosub(100); let thrown = b.tape.at; const asked = b.asked; let diff: string[]; const out = b.port(g, (g) => (what ? g.do(what) : g.move(way))), left = why === 'load 78'; diff = b.compare(g.s, out.events, left || !g.s.castle); if (out.events.some((e) => e.e === 'scene' && e.id === 'explosion')) { thrown -= WAITS; diff = diff.filter((d) => !d.startsWith('dice: ')); }
  if (left ? g.s.place !== 'overworld' || g.s.castle : why !== 'again' || !g.s.castle) diff.push(`place: ${why} there, ${g.s.place} here`); if (b.tape.at !== thrown) diff.push(`throws: ${thrown} there, ${b.tape.at} here`); if (out.asked !== asked) diff.push(`questions: ${asked} there, ${out.asked} here`); return { diff, events: out.events, left };
}

test('any turn, from anywhere in the castle and the fortress: the same as in the original', () => alone(() => {
  const seen: Record<string, number> = {}, bad: string[] = [];
  for (let k = 0; k < MANY; k++) {
    const t = new Tape(k * 7919 + 13), start = anywhere(t), v = start.castle!, b = new CastleBeside(k + 1, (['even', 'loaded', 'edged'] as const)[k % 3]), dir = Math.floor(t.rnd() * 4) as Dir, r = t.rnd(), hint = k % 2 ? apt(t, start) : null, what: Command | null = typeof hint === 'string' ? hint : hint !== null || r < 0.35 ? null : castle.commands[Math.floor(t.rnd() * castle.commands.length)], way = typeof hint === 'number' ? hint : dir;
    const basic = b.original(start, what ? { command: COMMANDS[what] } : { way }); let why: string; try { why = basic.gosub(400); } catch (e) { throw new Error(`case ${k}, the original (${what ?? way}): ${(e as Error).stack}`); }
    const g = new Game(structuredClone(start), b.tape); let out; try { out = both(b, g, why, what, way); } catch (e) { throw new Error(`case ${k}, the port (${what ?? way}): ${(e as Error).stack}`); }
    for (const e of out.events) { const id = e.e === 'say' ? e.id : e.e === 'scene' ? e.id : e.e; seen[id] = (seen[id] ?? 0) + 1; }
    if (out.diff.length) { bad.push(`case ${k}: ${what ?? `move ${way}`}, ${start.place} ${v.floor}, at ${v.x},${v.y}, held ${start.held}, ${v.guise}, alarm ${v.alarm}\n  ${out.diff.join('\n  ')}`); if (bad.length > 5) break; }
  }
  assert.equal(bad.length, 0, `${bad.length} different:\n${bad.join('\n')}`); if (process.env.SHOW) console.log(seen);
  assert.deepEqual(Object.keys(CASTLE).filter((k) => !seen[`castle.${k}`]), ['hiddenCorridor'], 'every line was said by both, but the one that no map has a square for');
}));

test('coming in, from the land: the same as in the original, and a new map each time', () => alone(() => {
  for (let k = 0; k < 400; k++) {
    const t = new Tape(k * 104729 + 5), start = anywhere(t), place = k % 2 ? 'fortress' : 'castle'; start.castle = null; start.place = place; const b = new CastleBeside(k + 9), basic = b.original(start, null); assert.equal(basic.gosub(100), 'again'); const thrown = b.tape.at; start.place = 'overworld'; const g = new Game(structuredClone(start), b.tape), out = b.port(g, (g) => enter(g, place));
    assert.deepEqual(b.compare(g.s, out.events, false), [], `case ${k}`); assert.equal(b.tape.at, thrown); assert.equal(thrown, 64); const v = g.s.castle!; assert.deepEqual([v.x, v.y, v.acting, castle.lowAt(g.s)], place === 'castle' ? [39, 87, 64, 30] : [4, 34, 32, 505]); v.alarm = true; assert.equal(castle.lowAt(g.s), place === 'castle' ? 75 : 550);
  }
}));

/** The answers a call was given, as the shares of the ways to answer that both sides read them from. */
function shares(s: State, call: (g: Game) => boolean, given: readonly unknown[]): number[] {
  const g = new Game(structuredClone(s)), out: number[] = []; call(g); for (const a of given) { const q = g.question; if (!q) break; const [i, n] = q.ask === 'pick' ? [q.choices.findIndex((c) => c.id === a), q.choices.length] : q.ask === 'way' ? [a as number, 4] : [0, 1]; if (i < 0) break; out.push((i + 0.5) / n); if (!g.answer(a as number)) break; } return out;
}
test('whole visits, in which the original runs on from turn to turn with everything its variables were left at', () => alone(() => {
  const ends: Record<string, number> = {}, most = (place: House) => (process.env.FULL ? 9000 : place === 'castle' ? 900 : 2500); let turns = 0;
  for (let visit = 1; visit <= (process.env.FULL ? 12 : 3); visit++) {
    const place: House = visit % 3 ? 'fortress' : 'castle', t = new Tape(visit * 65537 + 3), n = (k: number) => Math.floor(t.rnd() * k), first = wellFittedInside(place, visit, visit % 4 !== 2).s; if (visit % 3 === 2) { first.story.gasRoom = 8 + n(2); first.items[ITEM.compendium] = 0; } first.castle = null; const b = new CastleBeside(visit * 100, visit % 5 === 4 ? 'loaded' : 'even'), basic = b.original({ ...first, place }, null); assert.equal(basic.gosub(100), 'again');
    const g = new Game(structuredClone({ ...first, place: 'overworld' }), b.tape); let out = b.port(g, (g) => enter(g, place)); assert.deepEqual(b.compare(g.s, out.events, false), [], `visit ${visit}, coming in`);
    // The bot says what a player would do next, and what he would answer; one time in twenty something else is done, and the answers are anybody's.
    let why = 'again', input: Input = { command: 11 }, given: unknown[] = []; const eyes = { get s() { return g.s; }, question: null, pass: () => !!(input = { command: 11 }), move: (way: Dir) => !!(input = { way }), do: (c: Command, ...a: unknown[]) => { given = a; return !!(input = { command: COMMANDS[c] }); } } as unknown as Game, bot = new Castellan(eyes);
    for (let i = 0; i < most(place) && why === 'again'; i++) {
      turns++; given = []; if (!bot.tick()) break; const odd = t.rnd() < 0.05; if (odd) { given = []; input = t.rnd() < 0.5 ? { way: n(4) as Dir } : { command: COMMANDS[castle.commands[n(castle.commands.length)]] }; } const what: Command | null = 'command' in input ? (Object.keys(COMMANDS) as Command[]).find((c) => COMMANDS[c] === (input as { command: number }).command)! : null, way: Dir = what ? 0 : (input as { way: Dir }).way;
      why = b.goOn(input, visit * 1000003 + i, what ? shares(g.s, (g) => g.do(what), given) : []); const r = both(b, g, why, what, way); if (why === 'load 46') why = 'again'; assert.deepEqual(r.diff, [], `visit ${visit}, turn ${i}: ${what ?? `move ${way}`} at ${g.s.castle?.x},${g.s.castle?.y}`);
    } const end = `${place} ${why === 'again' ? bot.done || 'still there' : g.s.hero.hp <= 0 ? 'dead' : g.s.story.guardians === 4 ? 'won' : 'out'}`; ends[end] = (ends[end] ?? 0) + 1; if (process.env.SHOW) console.log(end, bot.tally, g.s.castle && [g.s.castle.floor, g.s.castle.x, g.s.castle.y], g.s.hero.hp, g.s.items[3]);
  }
  if (process.env.SHOW) console.log(turns, ends); assert.ok(ends['fortress won'] > 0, JSON.stringify(ends));
}));

/** A hero with everything he could want on a square of a floor, and nobody after him. */
function standing(place: House, floor: 1 | 2, x: number, y: number, change: (s: State) => void = () => {}): Game {
  const g = wellFittedInside(place, x * 100 + y), s = g.s, v = s.castle!, f = FLOORS[place][floor - 1]; Object.assign(v, { floor, x, y, changed: {}, beyond: place === 'fortress' ? BEYOND.fortress : floor === 1 ? BEYOND.castle : BEYOND.inside }); f.people.forEach((p, i) => Object.assign(v.guards[i], p)); s.items[ITEM.copperKey] = s.items[ITEM.brassKey] = s.items[ITEM.stoneKey] = s.items[ITEM.ironKey] = 1; change(s); return g;
}
const said = (g: Game) => g.take().flatMap((e) => (e.e === 'say' ? [e.id.replace('castle.', '')] : []));
const spots = (place: House, floor: number, ...tiles: number[]) => tiles.flatMap((t) => SQUARES.find((q) => q.place === place && q.floor === floor)!.by.get(t) ?? []);
/** One command from a state on both sides. */
function command(s: State, what: Command, seed = 1, answers: number[] = []) { const b = new CastleBeside(seed); b.answers = [...answers, ...b.answers]; const why = b.original(s, { command: COMMANDS[what] }).gosub(400), g = new Game(structuredClone(s), b.tape), r = both(b, g, why, what, 0); return { b, g, ...r }; }

test('every chest from every square beside it, and every lock with every key: beside the original’s own routines', () => alone(() => {
  const opened = new Set<number>(), unlocked = new Set<number>(), step = process.env.FULL ? 1 : 4; let n = 0;
  for (const floor of [1, 2] as const) {
    const q = SQUARES.find((q) => q.place === 'castle' && q.floor === floor)!; for (const [t, at] of q.by) for (const [x, y] of at) {
      if (![195, 205, 212, 219, 237].some((b) => t >= b && t < b + 5)) continue; const g = standing('castle', floor, x, y), which = chestFrom(g.s, x, y); if (which >= 0) opened.add(which); if (n++ % step) continue; assert.deepEqual(command(g.s, 'open', n).diff, [], `open at ${floor}: ${x},${y}`);
    }
    for (const [t, key] of [[192, 4], [193, 7], [218, 7], [230, 5], [231, 6]]) for (const [x, y] of spots('castle', floor, t)) for (const held of [4, 5, 6, 7]) { if (held !== key && n++ % step) continue; const g = standing('castle', floor, x, y, (s) => { s.held = held; }), r = command(g.s, 'use'); assert.deepEqual(r.diff, []); if (held === key) { assert.ok(r.events.some((e) => e.e === 'altered'), `${t} at ${x},${y}`); unlocked.add(t); } else assert.ok(!r.events.some((e) => e.e === 'altered')); }
    for (const [x, y] of spots('castle', floor, 203)) for (const known of [-1, 0, 1]) { const g = standing('castle', floor, x, y, (s) => { s.story.exhibits[EXHIBIT.guardian] = known; }), r = command(g.s, 'speak'); assert.deepEqual(r.diff, []); assert.equal(r.events.some((e) => e.e === 'altered'), known !== 0, 'the password, once the display has told it'); unlocked.add(203); }
  } assert.equal(opened.size, 42); assert.deepEqual([...unlocked].sort(), [192, 193, 203, 218, 230, 231]);
}));

test('no key opens anything in the fortress: its two doors are the jail’s, which the jailer opens, and one behind a grate that nothing opens', () => alone(() => {
  const doors: string[] = []; for (const floor of [1, 2] as const) { const f = FLOORS.fortress[floor - 1]; f.tiles.forEach((t, c) => { if (t === 79 || t === 80) doors.push(`${floor}: ${c % f.width},${Math.floor(c / f.width)}`); }); assert.ok(![...f.tiles].some((t) => t >= 165 && t < 172), 'no square of a door that a key could turn to floor'); }
  assert.deepEqual(doors, ['1: 34,48', '1: 35,48', '1: 25,50', '1: 26,50', '1: 27,50']);
  for (const floor of [1, 2] as const) for (const [x, y] of spots('fortress', floor, 192, 193, 203)) for (const held of [4, 7]) { const g = standing('fortress', floor, x, y, (s) => { s.held = held; }), r = command(g.s, 'use'); assert.deepEqual(r.diff, []); assert.ok(!r.events.some((e) => e.e === 'altered')); }
  for (const [x, y] of spots('fortress', 1, 211)) for (const range of ['fight', 'magic'] as const) { const g = standing('fortress', 1, x, y); g.s.castle!.guards[18].x = g.s.castle!.guards[18].y = 255; for (const way of [0, 2] as const) { const n = new Game(structuredClone(g.s)); if (range === 'fight') n.do('fight', way); else n.do('magic', ITEM.flame, way); const words = said(n); if ((way === 2) === (y < 48)) assert.ok(words.includes('doorHolds'), `${x},${y} ${way}`); assert.equal(tileOf(n.s, 34, 48), 80); } }
}));

test('a turn saved and loaded at every question ends as one that was not', () => alone(() => {
  let asked = 0; for (let k = 0; k < MANY / 10; k++) {
    const t = new Tape(k * 31337 + 1), start = anywhere(t), a = new Game(structuredClone(start)), act = (g: Game) => g.do((['magic', 'fight', 'weapon', 'armor', 'hold', 'magic'] as const)[k % 6]); let b = new Game(structuredClone(start)); act(a); act(b);
    while (a.question) { asked++; b = load(save(b))!; assert.deepEqual(b.question, a.question); const q = a.question, v = q.ask === 'pick' ? q.choices[Math.floor(t.rnd() * q.choices.length)].id : q.ask === 'way' ? Math.floor(t.rnd() * 4) : true; assert.ok(a.answer(v)); assert.ok(b.answer(v)); } b = load(save(b))!; assert.equal(JSON.stringify(b.s), JSON.stringify(a.s), `case ${k}`);
  } assert.ok(asked > MANY / 12, String(asked));
}));

test('what is told is enough to draw by: where you and everybody are, which floor, what changed on it, the alarm, the lights, how you look', () => alone(() => {
  const moments = new Set<string>(); for (let k = 0; k < MANY / 2; k++) {
    const t = new Tape(k * 4241 + 11), start = anywhere(t), hint = k % 2 ? apt(t, start) : null, g = new Game(structuredClone(start), t), v = start.castle!, h = { ...start.hero }, look = (v: CastleVisit) => ({ x: v.x, y: v.y, floor: v.floor as number, alarm: v.alarm, guise: v.guise as string, lights: v.alarmLevel as number, beyond: v.beyond, changed: { ...v.changed }, people: v.guards.map((p) => ({ x: p.x, y: p.y })) }), seen = look(v), what = castle.commands[k % castle.commands.length];
    if (typeof hint === 'number') g.move(hint); else if (hint) g.do(hint); else if (k % 3) g.do(what); else g.move((k % 4) as Dir); while (g.question) { const q = g.question; g.answer(q.ask === 'pick' ? q.choices[Math.floor(t.rnd() * q.choices.length)].id : q.ask === 'way' ? Math.floor(t.rnd() * 4) : true); }
    let gone = false, harm = 0, eaten = false; for (const e of g.take()) {
      moments.add(e.e === 'scene' ? e.id : e.e); if (e.e === 'moved') { Object.assign(seen, { x: e.x, y: e.y }); } if (e.e === 'floor') { seen.floor = e.floor; seen.changed = {}; seen.people = FLOORS[start.place as House][e.floor - 1].people.map((p) => ({ x: p.x, y: p.y })); /* and the chests that stand open there: the visit has them */ if (g.s.castle) for (const [c, t] of Object.entries(g.s.castle.changed)) if (t > 158 && t < 165 && start.place === 'castle') seen.changed[+c] = t; }
      if (e.e === 'altered') e.cells.forEach((c, i) => { seen.changed[c] = e.tiles![i]; }); if (e.e === 'alarm') { assert.notEqual(seen.alarm, e.on); seen.alarm = e.on; } if (e.e === 'guise') seen.guise = e.guise; if (e.e === 'siren') seen.lights = e.level; if (e.e === 'beyond') seen.beyond = e.tile;
      if (e.e === 'arrives') seen.people[e.at] = { x: e.x, y: e.y }; if (e.e === 'walks') { const p = seen.people[e.at]; assert.equal(Math.abs(p.x - e.x) + Math.abs(p.y - e.y), 1); seen.people[e.at] = { x: e.x, y: e.y }; } if (e.e === 'slain' || e.e === 'vanished') { assert.notEqual(seen.people[e.at].x, 255); seen.people[e.at] = { x: 255, y: 255 }; }
      if (e.e === 'attacked') harm += e.total; if (e.e === 'change') { assert.ok(Math.abs(h[e.what] + e.by - e.now) < 1e-9, `case ${k}: ${e.what}`); if (e.what === 'hp') { if (e.by < 0 && e.now !== 28 && !gone && h.hp > 0) harm += e.by; else eaten = true; } h[e.what] = e.now; } if (e.e === 'left') gone = true;
    }
    assert.deepEqual(h, g.s.hero, `case ${k}`); if (gone) continue; assert.deepEqual(seen, look(g.s.castle!), `case ${k}`); assert.ok(Math.abs(harm) < 1e-6 || eaten || start.hero.hp > start.hero.maxHp /* a herb takes what is over the most */, `case ${k}: blows and losses do not agree, ${harm}`);
  } for (const m of ['warlord', 'jailer', 'trapRoom', 'gasTrap', 'tunnel', 'warlordFights', 'warlordFalls', 'explosion', 'floor', 'beyond', 'siren', 'guise']) assert.ok(moments.has(m), m);
}));

test('the fortress is rubble only when somebody has walked out of it alive with the Compendium in hand', () => alone(() => {
  for (const place of ['castle', 'fortress'] as const) for (const alive of [true, false]) for (const scroll of [0, 1]) for (const had of [0, 1, 2, 3]) {
    const [x, y] = place === 'castle' ? [39, 89] : [0, 14], g = standing(place, 1, x, y, (s) => { s.items[ITEM.compendium] = scroll; s.story.guardians = had; if (!alive) { s.hero.hp = 1; s.castle!.alarm = true; s.castle!.close = 1; Object.assign(s.castle!.guards[0], { x: x + 2, y: y - 1 }); s.hero.agility = 0; } }); if (alive) g.move(place === 'castle' ? 2 : 3); else g.pass(); assert.equal(g.s.place, 'overworld');
    assert.equal(g.s.story.guardians, place === 'fortress' && alive && scroll ? 4 : had); assert.equal(g.s.items[ITEM.compendium], place === 'fortress' && !alive ? 0 : scroll); const words = said(g); assert.equal(words.includes('forgot'), place === 'fortress' && alive && !scroll); assert.equal(words.includes('explodes'), place === 'fortress' && alive && !!scroll);
  }
}));

/** Every square that can be walked to from one, on a map that may have been changed, without a thought for guards or triggers. */
function around(s: State, x: number, y: number): Set<string> { const f = FLOORS[s.place as House][s.castle!.floor - 1], free = (a: number, b: number) => [[a, b], [a + 1, b], [a, b + 1], [a + 1, b + 1]].every(([i, j]) => { const t = tileOf(s, i, j); return t < 32 || t > 191; }), seen = new Set([`${x},${y}`]), list = [[x, y]]; for (const [a, b] of list) for (const [i, j] of [[a, b - 1], [a + 1, b], [a, b + 1], [a - 1, b]]) if (i >= 0 && j >= 0 && i < f.width - 1 && j < f.height - 1 && !seen.has(`${i},${j}`) && free(i, j)) { seen.add(`${i},${j}`); list.push([i, j]); } return seen; }
test('the gas trap, kept by Paul: the door goes up in the great hall, as in the original; and what it would be like at the gas room’s own door', () => alone(() => {
  // The room is reached by the iron key's door at (27, 83 to 85); the trap lies between it and the room with the five chests to the north.
  const spring = () => { const g = standing('castle', 2, 13, 78, (s) => { for (const y of [83, 84, 85]) s.castle!.changed[27 + y * 90] = 2; }); g.move(2); return g; }, g = spring(), v = g.s.castle!, words = said(g); assert.deepEqual(words.slice(0, 1), ['gasTrap']); assert.ok(words.includes('gasDamage')); assert.equal(v.gas, g.s.hero.maxHp / 4); assert.ok(v.alarm);
  assert.deepEqual([57, 58, 59].map((x) => tileOf(g.s, x, 32)), [165, 165, 165]); assert.equal(tileOf(g.s, 27, 84), 2, 'the way he came stands open'); const all = around(g.s, v.x, v.y); assert.ok(all.has('37,6'), 'and leads back to the stairs'); assert.ok(!all.has('57,31') && all.has('57,30'), 'the hall has three squares of a door standing in it, to be walked round');
  // Instead: the door shut again. It opens only from the other side, so the way out is by death.
  const other = spring(); for (const x of [57, 58, 59]) delete other.s.castle!.changed[x + 32 * 90]; for (const [y, t] of [[83, 167], [84, 170], [85, 167]]) other.s.castle!.changed[27 + y * 90] = t; const shut = around(other.s, 13, 79); assert.ok(!shut.has('37,6'), 'no way to the stairs, not by the secret ways either'); assert.ok(shut.has('5,72') && shut.has('25,65'), 'the chests and the secret ways are all there is'); assert.ok(![...shut].some((p) => { const [x, y] = p.split(',').map(Number); return tileOf(other.s, x, y) === 192 || tileOf(other.s, x + 1, y + 1) === 192 || tileOf(other.s, x + 1, y) === 192 || tileOf(other.s, x, y + 1) === 192; }), 'and nowhere to use the key from');
}));

/** The original's program as it was, before Paul had two lines of it mended, with everything its variables are left at. */
function asItWas(b: CastleBeside): Basic { const was = new Basic('122', b, {}); was.vars = b.b.vars; was.arrays = b.b.arrays; b.b = was; return was; }
/** The spell has just been cast on him. Nobody is near; `change` may bring somebody. */
const held = (change: (s: State) => void = () => {}, herbs = 0) => { const g = standing('fortress', 1, 60, 47, (s) => { hold(s, 0, herbs); s.held = ITEM.magicIce; s.items[ITEM.flame] = s.items[ITEM.firebolt] = 0; change(s); }); return g.s; };

test('closed by Paul: whoever is held without a herb, and whom nobody will ever reach, walks at the next step he tries. In the original he stands there for ever', () => alone(() => {
  // The original, in uniform and with nobody after him: three hundred turns later he is where he was.
  const s = held((s) => { s.castle!.guise = 'uniform'; }); let b = new CastleBeside(5); b.original(s, { way: 1 }); asItWas(b); assert.equal(b.b.gosub(400), 'again'); assert.match(b.b.out, /PARALYZED/);
  for (let i = 0; i < 300; i++) { const what = i % 3 ? castle.commands[i % castle.commands.length] : null; assert.equal(b.goOn(what ? { command: COMMANDS[what] } : { way: (i % 4) as Dir }, i + 10), 'again'); } assert.deepEqual([b.b.num('X'), b.b.num('Y'), b.b.num('VC'), b.b.num('HP'), b.b.num('AF')], [93, 47, 1, 28, 0]);
  // The line as he wants it, and ours: the step is taken, with 28 hit points and nothing said about it.
  b = new CastleBeside(6); const why = b.original(s, { way: 1 }).gosub(400), g = new Game(structuredClone(s), b.tape), r = both(b, g, why, null, 1); assert.deepEqual(r.diff, []); assert.deepEqual([g.s.castle!.x, g.s.castle!.held, g.s.hero.hp], [94, 2, 28]); assert.equal(r.events.some((e) => e.e === 'say' && e.id === 'castle.paralyzed'), false);
}));
test('and in every other case the spell is what it was: with a herb, with somebody striking or on his way, or with somebody he can rouse; found out by letting the original’s own guards loose', () => alone(() => {
  const near = (x: number, y: number) => (s: State) => { Object.assign(s.castle!.guards[5], { x, y }); }, stays = (s: State) => { const b = new CastleBeside(3), why = b.original(s, { way: 1 }).gosub(400), g = new Game(structuredClone(s), b.tape); assert.deepEqual(both(b, g, why, null, 1).diff, []); return !g.s.castle || g.s.castle.held === 1; };
  assert.ok(stays(held(undefined, 1)), 'a herb'); assert.ok(stays(held((s) => { s.castle!.alarm = true; near(97, 47)(s); })), 'somebody comes'); assert.ok(!stays(held((s) => { s.castle!.alarm = true; near(72, 44)(s); })), 'somebody behind the rock'); assert.ok(!stays(held(near(97, 47))), 'somebody who is not after him, and too far to strike');
  assert.ok(stays(held((s) => { s.items[ITEM.flame] = 1; near(97, 47)(s); })), 'the same, and a spell to rouse him with'); assert.ok(stays(held(near(95, 47))), 'somebody beside him, whom he can strike'); assert.ok(!stays(held((s) => { s.weapon = { slot: 0, kind: 6 }; near(95, 47)(s); })), 'but not with a bow');
  let free = 0, bound = 0, ended = 0; for (let k = 0; k < MANY / 5; k++) {
    const t = new Tape(k * 8111 + 3), n = (m: number) => Math.floor(t.rnd() * m), s = held((s) => {
      const v = s.castle!; Object.assign(v, { alarm: n(3) > 0, guise: n(4) ? 'none' : 'uniform', close: n(5) ? 0 : n(3) }); hold(s, n(2), n(6) ? 0 : 1); const q = SQUARES[2].all.filter(([x, y]) => x > 74 && y > 28 && y < 66 && !(x > 69 && x < 82 && y > 38 && y < 51)); v.guards.forEach((p, i) => { if (i === 18 || n(8)) p.x = p.y = 255; else [p.x, p.y] = q[n(q.length)]; }); if (n(3) === 0) s.items[ITEM.firebolt] = 1; if (n(4) === 0) s.weapon = { slot: 0, kind: 8 };
    }); if (stays(s)) bound++; else free++;
    // Whoever is still held, has no herb and is hunted: it does come to an end, one way or the other.
    if (k % 5 || s.items[ITEM.herbs] || !s.castle!.alarm || s.castle!.guise !== 'none') continue; const g = new Game(structuredClone(s), new Tape(k, true)); let i = 0; while (i++ < 400 && g.s.castle && g.s.castle.held === 1) g.move(1); assert.ok(i < 400, `case ${k}`); ended++;
  }
  // Two on one place bar each other's way for good, though it is open to either alone: he is let go.
  assert.ok(!stays(held((s) => { s.castle!.alarm = true; s.castle!.guards.forEach((p) => { p.x = p.y = 255; }); for (const i of [21, 28]) Object.assign(s.castle!.guards[i], { x: 98, y: 44 }); })), 'two who bar each other');
  assert.ok(free > 50 && bound > 50 && ended > 20, `${free}, ${bound}, ${ended}`);
}));
test('closed by Paul: the alarm is over when you wake in the fortress’s jail, and the jailer comes. In the original it goes on, and he may be caught behind the wall for ever', () => alone(() => {
  let stuck = 0; const tries = process.env.FULL ? 60 : 24; for (let k = 0; k < tries; k++) {
    const start = standing('fortress', 1, 40, 21, (s) => { s.castle!.alarm = true; s.story.gasRoom = 8; s.dice = k * 77; }).s;
    // Ours, beside the original with the line as Paul wants it.
    let b = new CastleBeside(k), g = new Game(structuredClone(start), b.tape), why = b.original(start, { way: 2 }).gosub(400), r = both(b, g, why, null, 2); assert.deepEqual(r.diff, []); for (let i = 0; i < 5 && !r.events.some((e) => e.e === 'woke'); i++) { why = b.goOn({ way: 2 }, i); r = both(b, g, why, null, 2); assert.deepEqual(r.diff, []); }
    const v = g.s.castle!; assert.deepEqual([v.x, v.y, v.alarm], [25, 45, false]); g.dice = new Tape(k + 5); for (let i = 0; i < k % 12; i++) g.move((k * 7 + i) % 4 as Dir); g.do('speak'); const bot = new Castellan(g); let i = 0; while (i++ < 80 && !bot.done && v.guards[18].x !== 255) { bot.tick(); while (g.question) g.answer(bot.answer(g.question)!); } assert.equal(v.guards[18].x, 255, `calm, ${k}: he comes and can be struck`);
    // The original as it was: the alarm still up, the same steps, the same call; then an hour of blows and shouts.
    b = new CastleBeside(k); b.original(start, { way: 2 }); asItWas(b); why = b.b.gosub(400); for (let i = 0; i < 5 && b.b.num('Y') !== 45; i++) why = b.goOn({ way: 2 }, i); assert.equal(b.b.num('AF'), 1); for (let i = 0; i < k % 12; i++) b.goOn({ way: (k * 7 + i) % 4 as Dir }, k * 50 + i); b.goOn({ command: COMMANDS.speak }, k); const m = b.machine.m, x = m[0x178a + 18], y = m[0x17ca + 18];
    if (Math.abs(x - 26) < 6 || x === 255 || b.b.num('HP') <= 0) continue; stuck++; for (let i = 0; i < 60; i++) assert.equal(b.goOn(i % 2 ? { way: ((i + 1) >> 1) % 4 as Dir } : { command: COMMANDS[i % 4 ? 'speak' : 'fight'] }, i), 'again'); assert.deepEqual([m[0x178a + 18], m[0x17ca + 18], m[0x7000 + 25 + 50 * 112]], [x, y, 79], 'he stands behind the wall, and the door is shut');
  } if (process.env.SHOW) console.log(`in the original the jailer did not come ${stuck} times in ${tries}`); assert.ok(stuck > tries / 6, String(stuck));
}));

test('how far a blow, an arrow and a spell reach, with a bow in hand and without', () => alone(() => {
  const far: Record<string, number> = {}; for (const kind of [7, 6, 8]) for (const what of ['fight', 'magic'] as const) for (let away = 2; away < 24; away++) {
    const s = standing('castle', 2, 37, 25, (s) => { s.arms[0].kind = kind; s.weapon = { slot: 0, kind }; s.castle!.guards.forEach((p, i) => Object.assign(p, i ? { x: 255, y: 255 } : { x: 37 + away, y: 21, hp: 50 })); s.castle!.y = 21; }).s, r = command(s, what, away, what === 'fight' ? [0.3] : [0, 0.3]); assert.deepEqual(r.diff, [], `${what} with ${kind} at ${away}`); if (r.events.some((e) => e.e === 'struck')) far[`${what} ${kind}`] = away - 1;
  } assert.deepEqual(far, { 'fight 7': 1, 'magic 7': 10, 'fight 6': 10, 'magic 6': 19, 'fight 8': 10, 'magic 8': 19 });
}));
test('the Warlord: any blow on anybody is his, one that takes all he has leaves him one, and he falls with whoever falls next; a spell that kills then also sounds the alarm', () => alone(() => {
  let spared = 0, late = 0, bells = 0; for (let k = 0; k < 160; k++) {
    const spell = k % 2 > 0, make = (warlord: number, hp: number) => standing('fortress', 2, 12, 40, (s) => { Object.assign(s.castle!, { warlord, grabbed: true, alarm: true }); s.items[ITEM.compendium] = 1; s.castle!.guards.forEach((p, i) => Object.assign(p, i === 3 ? { x: 14, y: 40, hp } : { x: 255, y: 255 })); }).s, answers = spell ? [0, 0.3] : [0.3], first = command(make(400, 900), spell ? 'magic' : 'fight', k, answers), blow = first.events.find((e) => e.e === 'struck'); assert.deepEqual(first.diff, []); if (!blow || blow.e !== 'struck' || !blow.hit) continue;
    for (const [warlord, hp] of [[blow.amount, 900], [blow.amount - 1, 900], [blow.amount - 1, 1], [-5, 1]]) { if (!warlord) continue; const r = command(make(warlord, hp), spell ? 'magic' : 'fight', k, answers), v = r.g.s.castle; assert.deepEqual(r.diff, [], `${k}: ${warlord}, ${hp}`); if (!v) continue; if (warlord === blow.amount) { spared++; assert.equal(v.warlord, 1); } else if (hp > 1) { late++; assert.equal(v.warlord, -1); } else { assert.equal(v.warlord, 0); assert.ok(r.events.some((e) => e.e === 'scene' && e.id === 'warlordFalls')); if (spell) { bells++; assert.ok(r.events.some((e) => e.e === 'sound' && e.id === 10)); } } }
  } assert.ok(spared > 20 && late > 20 && bells > 8, `${spared}, ${late}, ${bells}`);
}));
test('the real side rooms: the Wizard, the Baron and Casandra as in program 12E, and then the guards’ turn, with everything as it was in the castle', () => alone(() => {
  Object.assign(others, REAL); rooms = true; const seen: Record<string, number> = {}; try {
    for (let k = 0; k < MANY / 4; k++) {
      const t = new Tape(k * 6007 + 9), start = anywhere(t), n = (m: number) => Math.floor(t.rnd() * m), h = start.hero, y = start.story, [tile, floor] = ([[210, 2], [204, 2], [211, 1]] as const)[k % 3], q = SQUARES.find((q) => q.place === 'castle' && q.floor === floor)!, at = q.by.get(tile)!, [x, yy] = at[n(at.length)], v = start.castle!;
      Object.assign(v, { floor, x, y: yy, changed: {}, warlord: 0, attack: 0, held: 0, siren: 0, alarmLevel: 0, guise: v.guise === 'uniform' ? 'invisible' : v.guise, beyond: floor === 1 ? BEYOND.castle : BEYOND.inside, acting: 64 }); start.place = 'castle'; q.f.people.forEach((p, i) => Object.assign(v.guards[i], n(12) ? p : { x: x + 2, y: yy }));
      Object.assign(h, { gold: [n(2500), 2499.5, 2500, 2500 + n(9000)][n(4)], strength: 20 + n(12) }); y.potion = n(4) === 0; y.casandra = n(4) === 0; y.guardians = n(5); y.learned[EXHIBIT.fountain] = n(2) > 0;
      const b = new CastleBeside(k + 5), why = b.original(start, { command: COMMANDS.speak }).gosub(400); assert.equal(why, 'load 46'); const g = new Game(structuredClone(start), b.tape), r = both(b, g, why, 'speak', 0); let diff = r.diff; if (tile === 204 && start.story.guardians === 4 && h.strength > 25) { assert.ok(diff.includes('ST%(18): 1 there, 4 here')); diff = diff.filter((d) => !d.startsWith('ST%(18)')); } // meant: docs/OPEN.md, call 33
      assert.deepEqual(diff, [], `case ${k}, ${tile}`); for (const e of r.events) { const id = e.e === 'say' || e.e === 'scene' ? e.id : e.e; seen[id] = (seen[id] ?? 0) + 1; }
    }
  } finally { rooms = false; } for (const id of ['wizard', 'baron', 'casandra', 'story.checkAttributes', 'story.maybeLater', 'story.noGold', 'story.noMore', 'story.markOnArm', 'story.notStrongEnough', 'story.beGone', 'story.gold5000', 'story.charm15', 'story.passageways', 'walks', 'attacked', 'left']) assert.ok(seen[id] > 0, id);
}));

test('the people of the castle are asked in, each by his square, and the guards have their turn afterwards', () => alone(() => {
  const came: string[] = []; others.wizard = function* (g) { came.push('wizard'); g.change('gold', 5); }; others.baron = function* () { came.push('baron'); }; others.casandra = function* () { came.push('casandra'); };
  for (const [tile, who] of [[210, 'wizard'], [204, 'baron'], [211, 'casandra']] as const) for (const floor of [1, 2] as const) for (const [x, y] of spots('castle', floor, tile).slice(0, 3)) { came.length = 0; const g = standing('castle', floor, x, y, (s) => { s.castle!.alarm = true; Object.assign(s.castle!.guards[0], { x: x + 2, y }); }); g.do('speak'); assert.deepEqual(came, [who]); assert.ok(g.take().some((e) => e.e === 'attacked' && e.blows[0]?.at === 0)); }
}));

test('the bot goes round the whole castle, empties all 42 chests and comes out; and wins the Compendium back from the fortress, or dies there if he is not fit for it', () => {
  const ends: Record<string, number> = {}; for (let seed = 1; seed <= (process.env.FULL ? 12 : 2); seed++) for (const place of ['castle', 'fortress'] as const) for (const fit of [true, false]) { if (place === 'castle' && !fit) continue;
    const g = wellFittedInside(place, seed, fit), b = new Bot(g, []); let i = 0; while (g.s.place === place && i++ < 9000) assert.ok(b.tick(), b.done); const s = g.s, end = `${place} ${fit ? 'fit' : 'unfit'} ${b.tally.deaths ? 'dead' : place === 'castle' ? `${s.chests.filter((c) => c < 0).length} chests` : s.story.guardians > 3 ? 'won' : 'out'}`; ends[end] = (ends[end] ?? 0) + 1;
    if (end === 'castle fit 42 chests') { const n = (i: number) => s.items[i]; assert.deepEqual([ITEM.ironKey, ITEM.copperKey, ITEM.brassKey, ITEM.stoneKey, ITEM.sceptor, ITEM.tulip, ITEM.turquoiseCoin].map(n), [1, 1, 1, 1, 1, 1, 1], 'the second copper key is a brass one'); } if (end === 'fortress fit won') { assert.equal(s.items[ITEM.compendium], 1); assert.equal(s.road.land, 2); }
  } if (process.env.SHOW) console.log(ends); assert.ok(ends['castle fit 42 chests'] > 0 && ends['fortress fit won'] > 0 && ends['fortress unfit dead'] > 0, JSON.stringify(ends));
});

test('words: every line is what the program says at that line', () => {
  const source = listing('122'); for (const [k, [where, text]] of Object.entries(CASTLE)) { const said = squeeze(where.slice(4).split(' ').map((n) => [...source.get(+n)!.matchAll(/"([^"]*)"?/g)].map((m) => m[1]).join(' ')).join(' ').replace(/\\x[0-9A-F]{2}/g, ' ')); for (const w of text.replace(/\{\w+\}/g, ' ').split(/\s+/)) assert.ok(said.includes(squeeze(w)), `${k}: ${w} is not at ${where}`); }
});
test('a game saved in the castle while none was built begins the visit; and one from before `beyond` was kept loads', () => {
  for (const place of ['castle', 'fortress'] as const) { const s = newState('T', 1); s.place = place; const g = load(JSON.stringify({ v: 1, state: s }))!; assert.equal(castle.lowAt(g.s), place === 'castle' ? 30 : 505); assert.ok(g.pass()); assert.equal(g.s.castle!.floor, 1); assert.equal(g.s.place, place); const old = JSON.parse(save(g)); delete old.state.castle.beyond; const h = load(JSON.stringify(old))!; assert.ok(h.move(0)); assert.equal(h.s.castle!.y, g.s.castle!.y - 1); }
});
test('a save made on the fortress’s second floor, in the middle of a blow: loads, is answered, and plays on to the end', () => {
  const g = load(readFileSync(new URL('saves/castle.json', import.meta.url), 'utf8'))!; assert.ok(g); assert.equal(g.s.name, 'Fourth'); assert.equal(g.s.place, 'fortress'); assert.equal(g.question?.id, 'castle.whichWay'); assert.ok(g.answer(1)); assert.equal(g.question, null); const b = new Bot(g, []); let i = 0; while (g.s.place === 'fortress' && i++ < 6000) assert.ok(b.tick(), b.done); assert.notEqual(g.s.place, 'fortress'); assert.equal(g.s.story.guardians, 4);
});
test('with every place awake: out of the castle by its gate, out of the fortress with the Compendium and it is rubble, dead in it and awake on Tarmalon without', () => {
  const out = standing('castle', 1, 39, 89); out.move(2); assert.deepEqual([out.s.place, out.s.castle, out.s.road.land, out.s.road.x, out.s.road.y], ['overworld', null, 0, 136, 136]);
  const won = standing('fortress', 2, 62, 71, (s) => { s.items[ITEM.compendium] = 1; s.story.guardians = 3; }); won.move(2); assert.deepEqual([won.s.place, won.s.story.guardians, won.s.items[ITEM.compendium], won.s.road.land], ['overworld', 4, 1, 2]); won.take(); won.s.road.meeting = null; won.s.road.x -= 1; let words: string[] = []; for (let i = 0; i < 20 && !words.some((w) => w.includes('rubble')); i++) { won.s.road.meeting = null; won.s.hero.hp = 2000; if (won.s.road.x === 166) won.s.road.x = 165; won.move(1, true); while (won.question) won.answer(true); words = words.concat(said(won)); } assert.ok(words.includes('overworld.rubble')); assert.equal(won.s.place, 'overworld');
  const dead = standing('fortress', 2, 62, 60, (s) => { s.items[ITEM.compendium] = 1; s.story.guardians = 3; s.hero.hp = 1; s.hero.agility = 0; s.castle!.alarm = true; Object.assign(s.castle!.guards[0], { x: 64, y: 60 }); }); dead.pass(); assert.deepEqual([dead.s.place, dead.s.road.land, dead.s.hero.hp, dead.s.items[ITEM.compendium], dead.s.story.guardians], ['overworld', 0, 2900, 0, 3]);
});
test('the dark room: a way round it that avoids the pulsing squares, and a wrong step that spoils it until you have been on the other floor', () => alone(() => {
  const round = standing('castle', 2, 2, 27); assert.ok(wayIn(round.s, () => false, [ONWARD]), 'to the square that opens the way on'); round.s.castle!.y = 20; round.move(1); assert.equal(round.s.castle!.x, 3); assert.equal(tileOf(round.s, 8, 10) > 31, true); assert.equal(tileOf(round.s, 10, 22), 6, 'the square itself is gone'); assert.equal(wayIn(round.s, () => false, [ONWARD]), null);
}));
