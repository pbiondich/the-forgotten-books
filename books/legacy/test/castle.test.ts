// The castle and the fortress beside the original's program 122 and its machine code: the same states, the same dice, the same answers.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/game.ts'; import { castle, others } from '../src/castle.ts'; import { CHESTS, FLOORS, UPPER_CHESTS } from '../src/pack/castle.ts';
import { EXHIBIT, ITEM, newState, type CastleVisit, type Dir, type State } from '../src/state.ts'; import { COMMANDS, type Command } from '../src/turn.ts'; import { CASTLE } from '../src/words/castle.ts'; import type { Event } from '../src/events.ts';
import { Tape } from './original/beside.ts'; import { CastleBeside } from './original/castle.ts'; import { still } from './original/still.ts';

const MANY = process.env.FULL ? 150000 : 7000;
/** The other places and the people of the story stand still, so that what is compared ends where the original loads another program. */
function alone<T>(play: () => T): T { const back = still('castle'), them = { ...others }; others.wizard = others.baron = others.casandra = function* () {}; try { return play(); } finally { back(); Object.assign(others, them); } }
type House = 'castle' | 'fortress'; type XY = readonly [number, number];
const enter = (g: Game, place: House) => (g as unknown as { play(c: object, a: []): boolean }).play({ do: 'arrive', at: place }, []);

/** Every square a hero can stand on, by the highest number under him; and those beside them, from which a step leads there. */
const SQUARES = (['castle', 'fortress'] as const).flatMap((place) => [1, 2].map((n) => {
  const f = FLOORS[place][n - 1], at = (x: number, y: number) => f.tiles[x + y * f.width], by = new Map<number, XY[]>(), all: XY[] = [];
  for (let y = 0; y < f.height - 1; y++) for (let x = 0; x < f.width - 1; x++) { const t = [at(x, y), at(x + 1, y), at(x, y + 1), at(x + 1, y + 1)]; if (t.some((v) => v > 31 && v < 192)) continue; all.push([x, y]); const top = Math.max(...t); if (top > 191 || (top > 7 && top < 13)) by.set(top, [...(by.get(top) ?? []), [x, y]]); } return { place, floor: n as 1 | 2, f, all, by, kinds: [...by.keys()] };
}));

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
  }); if (v.warlord > 0) v.attack = 0; if (q.floor === 1) v.warlord = v.attack = 0;
  let [x, yy] = maybe(0.75) ? one(q.by.get(one(q.kinds))!) : one(q.all); if (maybe(0.5)) { const [a, b] = one([[0, 1], [1, 0], [0, -1], [-1, 0]]); if (q.all.some(([i, j]) => i === x + a && j === yy + b)) { x += a; yy += b; } }
  if (!fort && maybe(0.2)) { const c = one(near), [a, b] = one([[1, -2], [3, 1], [1, 2], [-1, 1]]); const to = [c.x + a, c.y + b]; if (q.all.some(([i, j]) => i === to[0] && j === to[1])) [x, yy] = to; } const edge = q.all.filter(([a, b]) => !a || !b || a === f.width - 2 || b === f.height - 2); if (edge.length && maybe(0.1)) [x, yy] = one(edge); v.x = Math.min(x, f.width - 2); v.y = Math.min(yy, f.height - 2);
  v.guards.forEach((p, i) => { if (maybe(0.1)) p.x = p.y = 255; else if (i < v.acting && t.rnd() * v.acting < 5) { p.x = Math.max(0, Math.min(f.width - 2, v.x + n(13) - 6)); p.y = Math.max(0, Math.min(f.height - 2, v.y + n(13) - 6)); } else if (i < v.acting && t.rnd() * v.acting < 2) { const [a, b] = one([[0, -2], [2, 0], [0, 2], [-2, 0]]), far = 1 + n(4); p.x = Math.max(0, Math.min(f.width - 2, v.x + a * far)); p.y = Math.max(0, Math.min(f.height - 2, v.y + b * far)); } });
  if (fort && q.floor === 1 && maybe(0.25)) { v.guards[18].x = Math.max(0, v.x + one([-2, 0, 2])); v.guards[18].y = Math.max(0, v.y + one([-2, 0, 2])); } if (v.warlord > 0) { v.guards[0].x = maybe(0.5) ? 5 : Math.max(0, v.x - 2); v.guards[0].y = maybe(0.5) ? 45 : v.y; }
  for (const p of v.guards) if (p.x < 2 && fort || p.y < 1 || p.x < 1) p.x = p.y = 255; /* the original lets them walk off at the top and the left, where no real one ever gets: docs/OPEN.md, call 8 */ return s;
}
/** What somebody who knows the place would do where he stands, if there is anything: the right key, ice on water, a step on to what lies beside him. It may put the thing in his hand. */
function apt(t: Tape, s: State): Command | Dir | null {
  const n = (k: number) => Math.floor(t.rnd() * k), one = <T>(a: readonly T[]) => a[n(a.length)], v = s.castle!, fort = s.place === 'fortress', q = SQUARES.find((q) => q.place === s.place && q.floor === v.floor)!, held = (i: number): Command => { s.held = i; s.items[i] ||= 1; return 'use'; };
  if (t.rnd() < 0.6) { const on = q.kinds.filter((k) => fort ? k === 255 || (k > 195 && k < 206 && k !== 198) || k === 193 || k === 199 || k === 221 : [227, 217, 202, 200].includes(k)), [x, y] = one(q.by.get(one(on))!), way = n(4) as Dir, a = x - [0, 1, 0, -1][way], b = y - [-1, 0, 1, 0][way]; if (!q.all.some(([i, j]) => i === a && j === b)) return null; v.x = a; v.y = b; return way; }
  const jobs: [number, () => Command][] = fort ? [[208, () => 'speak'], [208, () => 'xamine'], [210, () => 'speak'], [195, () => one(['open', 'take', 'xamine'])], [225, () => held(ITEM.magicIce)], [194, () => held(ITEM.magicIce)], [209, () => one([held(ITEM.magicIce), 'xamine'])], [222, () => held(ITEM.guardJewel)], [223, () => (t.rnd() < 0.5 ? held(ITEM.guardJewel) : 'take')], [223, () => 'fight'], [208, () => 'fight'], [211, () => one(['fight', 'xamine'])]]
    : [[192, () => held(ITEM.ironKey)], [193, () => held(ITEM.stoneKey)], [218, () => held(ITEM.stoneKey)], [230, () => held(ITEM.copperKey)], [231, () => held(ITEM.brassKey)], [203, () => 'speak'], [193, () => 'fight'], [224, () => one(['take', 'xamine', 'take'])], [204, () => 'speak'], [210, () => 'speak'], [211, () => 'speak'], ...[228, 229, 194, 242, 232, 233].map((k) => [k, () => held(ITEM.magicIce)] as [number, () => Command]), ...[196, 197, 198, 199, 206, 207, 208, 209, 213, 214, 215, 216, 220, 221, 222, 223, 238, 239, 240, 241].map((k) => [k, () => 'open'] as [number, () => Command]), [210, () => 'xamine'], [211, () => 'xamine']];
  const can = jobs.filter(([k]) => q.by.has(k)), [k, act] = one(can); [v.x, v.y] = one(q.by.get(k)!); if (k === 223 && t.rnd() < 0.6) { v.attack = 0; s.items[ITEM.compendium] = 0; } return act();
}
/** What a throw is for that only made a wait longer: the flashes of the fortress as it goes up. 1891 */
const WAITS = 182;
/** One call on both sides, and every difference. */
function both(b: CastleBeside, g: Game, why: string, what: Command | null, way: Dir): { diff: string[]; events: Event[]; left: boolean } {
  const story = why === 'load 46'; if (story) why = b.b.gosub(100); let thrown = b.tape.at; const asked = b.asked, out = b.port(g, (g) => (what ? g.do(what) : g.move(way))), left = why === 'load 78', diff = b.compare(g.s, out.events, left || !g.s.castle); if (out.events.some((e) => e.e === 'scene' && e.id === 'explosion')) thrown -= WAITS;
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
