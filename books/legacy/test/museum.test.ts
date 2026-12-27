// The museum beside the original's program 13A: the same states, the same dice, the same answers.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { Game } from '../src/game.ts'; import type { PlaceModule } from '../src/game.ts'; import { museum, others } from '../src/museum.ts'; import { MAP } from '../src/pack/museum.ts'; import { PLACES } from '../src/places.ts';
import { EXHIBIT, ITEM, newState, type Dir, type Place, type State } from '../src/state.ts'; import { COMMANDS, type Command } from '../src/turn.ts'; import { load, save } from '../src/save.ts'; import { MUSEUM } from '../src/words/museum.ts'; import type { Event } from '../src/events.ts';
import { squeeze, Tape, type Input } from './original/beside.ts'; import { Bot, townsOnFoot } from './bot.ts'; import { MuseumBeside } from './original/museum.ts'; import { still } from './original/still.ts'; import { Machine64 } from './original/cpu.ts'; import { listing } from './original/basic.ts';

const MANY = process.env.FULL ? 150000 : 12000;
const at = (x: number, y: number) => x + y * 24, STEP = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** The other programs stand still, so that what is compared ends where the original loads them. */
function alone<T>(play: () => T): T {
  const back = still('museum'), them = { ...others }; others.stones = others.ending = function* (g) { g.enough(); }; try { return play(); } finally { back(); Object.assign(others, them); }
}
/** The squares a hero can stand on, and those right before a display, facing it. */
const FREE = [...MAP].flatMap((v, i) => (v < 128 ? [[i % 24, Math.floor(i / 24)]] : [])), CASES = [...MAP].flatMap((v, i) => { if (v < 224) return []; const x = i % 24, y = Math.floor(i / 24); return STEP.flatMap(([a, b], f) => { const c = MAP[at(x - a, y - b)]; return (c & 240) === 64 ? [{ x: x - a, y: y - b, facing: f as Dir, d: v - 224 }] : []; }); });

/** A hero somewhere in the museum, in the middle of a game, with anything the rules allow and a good deal they do not. */
function anywhere(t: Tape): State {
  const n = (k: number) => Math.floor(t.rnd() * k), one = <T>(a: readonly T[]) => a[n(a.length)], s = newState('T', 0), h = s.hero, y = s.story, m = s.museum, ex = y.exhibits;
  Object.assign(h, { level: one([1, 1, 2, 3, 4, 5, 6, 7, 7, 8, 10]), hp: 1 + t.rnd() * 900, food: one([5, 149.5, 40 + t.rnd() * 400]), gold: one([0, t.rnd() * 6000, 45000, 60000]), charm: 15 + n(30) }); h.maxHp = 200 + n(1000);
  s.turns = one([n(500), n(12000) / 2, n(50000) / 2]); s.days = n(2000); s.items = s.items.map((_, i) => (i > 16 ? (t.rnd() < 0.7 ? 1 + n(3) : 0) : t.rnd() < 0.4 ? 1 : 0)); s.items[0] = 0; s.items[ITEM.armband] = 1; if (t.rnd() < 0.3) s.items[ITEM.herbs] = 2; s.held = one([0, ITEM.armband, ITEM.armband, ITEM.armband, ITEM.herbs, ITEM.compass, ITEM.climbingGear, ITEM.tulip]); if (s.held) s.items[s.held] ||= 1;
  if (t.rnd() < 0.5) s.items[ITEM.crown] = s.items[ITEM.sceptor] = 0;
  s.arms = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ kind: t.rnd() < 0.6 ? (i < 5 ? 1 + n(8) : 9 + n(5)) : 0, quality: n(5) })); const rank = (k: number) => (s.arms[k].kind || 255) * 8 + s.arms[k].quality; s.arms = [...[0, 1, 2, 3, 4].sort((a, b) => rank(a) - rank(b)), ...[5, 6, 7].sort((a, b) => rank(a) - rank(b))].map((i) => s.arms[i]);
  const w = n(5), a = 5 + n(3); if (s.arms[w].kind) s.weapon = { slot: w, kind: s.arms[w].kind }; s.armor = s.arms[a].kind ? { slot: a, kind: s.arms[a].kind } : { slot: null, kind: 0 };
  const much = one([0.2, 0.6, 0.9, 1]); y.learned = y.learned.map((_, i) => i > 0 && i < 15 && t.rnd() < much); for (let i = 2; i < 13; i++) ex[i] = n(4); ex[0] = one([-1, -1, -1, 1, 1, 2, 3]); ex[1] = one([-2, -1, 0, 1]); ex[3] = one([-1, 0, 0, 1, 2]); ex[11] = one([-1, 0]); ex[13] = one([-2, 0, 0, 1, 2]); ex[14] = one([-2, 1, 1, 1, 2, 3]); ex[15] = n(4);
  y.coinStage = n(8); const told = n(8); y.accepted = !!(told & 1); y.toldOfCrown = !!(told & 2); y.toldOfSceptor = !!(told & 4); if (t.rnd() < 0.4) y.accepted = y.toldOfCrown = y.toldOfSceptor = false; y.caretakerTales = n(4); y.caretakerLast = one([32000, -3000, n(20000)]); y.guardians = n(5); y.beenBelow = t.rnd() < 0.6; for (const i of [4, 9, 10]) y.healerGone[i] = t.rnd() < 0.5;
  for (let i = 0; i < 5; i++) if (t.rnd() < 0.4) s.road.rafts[i] = { x: 64 + n(120), y: 64 + n(120) };
  if (ex[15] < 2) { m.changed[at(12, 13)] = 126; m.changed[at(4, 1)] = 128; if (!ex[15]) m.changed[at(3, 10)] = 128; } else if (t.rnd() < 0.3) { m.changed[at(4, 1)] = 2; m.changed[at(12, 13)] = 32; } if (ex[10] > 0) { for (let i = 3; i < 10; i++) m.changed[at(i, 15)] = 2; m.changed[at(6, 16)] = 3; }
  if (t.rnd() < 0.55) { const c = t.rnd() < 0.2 ? CASES.find((c) => c.d === EXHIBIT.caretaker)! : one(CASES); Object.assign(m, { x: c.x, y: c.y, facing: c.facing }); if (t.rnd() < 0.5) { m.display = c.d; m.stale = true; m.close = t.rnd() < 0.8; } if (t.rnd() < 0.1) m.facing = n(4) as Dir; }
  else { let p = one(FREE); if (t.rnd() < 0.15) p = one([[8, 1], [21, 7], [12, 28]]); else if (t.rnd() < 0.15) p = one([[12, 12], [11, 13], [3, 9], [3, 1]]); else if (t.rnd() < 0.2) p = one(FREE.filter(([x, y]) => [8, 9].includes(MAP[at(x, y)]))); if ((m.changed[at(p[0], p[1])] ?? 0) > 127) p = [2, 1]; Object.assign(m, { x: p[0], y: p[1], facing: n(4) }); m.stale = t.rnd() < 0.2; m.display = n(16); }
  m.here = m.changed[at(m.x, m.y)] ?? MAP[at(m.x, m.y)]; if (m.here === 126) m.here = 0; m.dim = t.rnd() < 0.3; m.call = one([-10, -10, 2, 3, 4, 5, 6, 7, 8, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68]); return s;
}
const GOES: Record<string, (g: Game) => boolean> = { '78': (g) => g.s.place === 'overworld', '84': (g) => g.s.place === 'town', '24': (g) => g.s.place === 'dungeon', '119': (g) => g.s.place === 'museum' && g.s.museum.display === 7, '49': (g) => g.s.place === 'museum' && g.s.story.exhibits[0] >= 2 };
const which = (events: Event[]) => events.flatMap((e) => (e.e === 'entered' ? [`${e.place} ${e.which}`] : [])).at(-1);

test('any turn, from anywhere in the museum: the same as in the original', () => alone(() => {
  const seen: Record<string, number> = {}, bad: string[] = [], went: Record<string, number> = {};
  for (let k = 0; k < MANY; k++) {
    const t = new Tape(k * 7919 + 13), start = anywhere(t), b = new MuseumBeside(k + 1), way = Math.floor(t.rnd() * 4) as Dir, cmds = museum.commands, what: Command | null = start.museum.close && start.museum.display === EXHIBIT.caretaker && t.rnd() < 0.5 ? 'speak' : t.rnd() < 0.3 ? null : t.rnd() < 0.55 ? 'xamine' : cmds[Math.floor(t.rnd() * cmds.length)];
    const basic = b.original(start, what ? { command: COMMANDS[what] } : { way }); let why: string; try { why = basic.gosub(400); } catch (e) { throw new Error(`case ${k}, the original (${what ?? way}): ${(e as Error).message}`); }
    const thrown = b.tape.at, asked = b.asked, g = new Game(structuredClone(start), b.tape); let out; try { out = b.port(g, (g) => (what ? g.do(what) : g.move(way))); } catch (e) { throw new Error(`case ${k}, the port (${what ?? way}): ${(e as Error).stack}`); }
    const left = why.startsWith('load '), to = why.slice(5), diff = b.compare(g.s, out.events, left);
    if (left ? !GOES[to]?.(g) : g.s.place !== 'museum') diff.push(`place: ${why} there, ${g.s.place} here`); if (!left && basic.num('V2') !== g.s.museum.display) diff.push(`V2: ${basic.num('V2')} there, ${g.s.museum.display} here`);
    if (to === '84' && which(out.events) !== `town ${basic.num('VC')}`) diff.push(`town ${basic.num('VC')} there`); if (to === '24' && (which(out.events) !== `dungeon ${basic.num('V2')}` || g.s.museum.facing)) diff.push(`dungeon ${basic.num('V2')} there`);
    if (b.tape.at !== thrown) diff.push(`throws: ${thrown} there, ${b.tape.at} here`); if (out.asked !== asked) diff.push(`questions: ${asked} there, ${out.asked} here`); if (left) went[to] = (went[to] ?? 0) + 1;
    for (const e of out.events) { const id = e.e === 'say' ? e.id : e.e === 'scene' ? e.id : e.e; seen[id] = (seen[id] ?? 0) + 1; }
    if (diff.length) { bad.push(`case ${k}: ${what ?? `move ${way}`}, at ${start.museum.x},${start.museum.y} facing ${start.museum.facing}, call ${start.museum.call}\n  ${diff.join('\n  ')}`); if (bad.length > 5) break; }
  }
  assert.equal(bad.length, 0, `${bad.length} different:\n${bad.join('\n')}`); if (process.env.SHOW) console.log(went, seen);
  assert.deepEqual(Object.keys(went).sort(), ['119', '24', '49', '78', '84'], 'every way out was taken'); assert.deepEqual(Object.keys(MUSEUM).filter((k) => !seen[`museum.${k}`]), [], 'every line was said by both');
}));

test('coming in: from anywhere, at any stage of the story', () => alone(() => {
  const seen: Record<string, number> = {};
  for (let k = 0; k < MANY / 2; k++) {
    const t = new Tape(k * 104729 + 5), start = anywhere(t), b = new MuseumBeside(k + 9); start.place = 'town'; start.museum.stale = false; /* what the last program left in V3 is not looked at: docs/OPEN.md */ if (t.rnd() < 0.3) Object.assign(start.museum, { x: 8, y: 1, facing: 0 }); start.museum.changed[at(9, 2)] = 128; /* from an earlier visit */ start.road.x = start.road.y = 100;
    const basic = b.original(start, null), why = basic.gosub(100); assert.equal(why, 'again'); const thrown = b.tape.at, g = new Game(structuredClone(start), b.tape), out = b.port(g, (g) => g.do('leave'));
    const diff = b.compare(g.s, out.events, false); if (b.tape.at !== thrown) diff.push(`throws: ${thrown} there, ${b.tape.at} here`); assert.deepEqual(diff, [], `case ${k}`); assert.equal(thrown, 1); for (const e of out.events) if (e.e === 'say') seen[e.id] = (seen[e.id] ?? 0) + 1;
    assert.deepEqual([g.s.road.x, g.s.road.y, g.s.museum.close, g.s.museum.display], [178, 106, false, 0]);
  }
  assert.ok(seen['museum.wantsYou'] > 50);
}));

test('whole visits, one after another, with the original running on from turn to turn', () => alone(() => {
  let turns = 0, visits = 0, k = 0; const levels = new Set<number>(), left: Record<string, number> = {};
  while (turns < MANY) {
    const t = new Tape(++k * 65537 + 3), n = (m: number) => Math.floor(t.rnd() * m); let s = k % 3 ? newState('T', 0) : anywhere(t); if (k % 3 && t.rnd() < 0.5) s.story.exhibits[15] = 2;
    for (let visit = 0; visit < 30; visit++) {
      visits++; s.place = 'town'; s.museum.stale = false; const b = new MuseumBeside(k * 100 + visit), g = new Game(structuredClone(s), b.tape), basic = b.original(s, null); assert.equal(basic.gosub(100), 'again'); let out = b.port(g, (g) => g.do('leave')); assert.deepEqual(b.compare(g.s, out.events, false), [], `game ${k}, visit ${visit}, coming in`);
      // The bot says what a player would do next; one time in six something else is done. The answers are anybody's.
      let why = 'again', input: Input = { command: 11 }, told: Event[] = []; const eyes = { get s() { return g.s; }, question: null, take: () => told, move: (way: Dir) => (input = { way }), do: (c: Command) => (input = { command: COMMANDS[c] }) } as unknown as Game, bot = new Bot(eyes, []);
      for (let i = 0; i < 400 && why === 'again'; i++) {
        turns++; if (!bot.tick()) break; if (t.rnd() < 0.16) input = t.rnd() < 0.5 ? { way: n(4) as Dir } : { command: COMMANDS[museum.commands[n(museum.commands.length)]] };
        const seed = k * 1000003 + visit * 1009 + i; why = b.goOn(input, seed); const thrown = b.tape.at, asked = b.asked, what: Command | null = 'command' in input ? (Object.keys(COMMANDS) as Command[]).find((c) => COMMANDS[c] === (input as { command: number }).command)! : null; out = b.port(g, (g) => (what ? g.do(what) : g.move((input as { way: Dir }).way)));
        told = out.events; const diff = b.compare(g.s, out.events, why !== 'again'); if (b.tape.at !== thrown) diff.push(`throws: ${thrown} there, ${b.tape.at} here`); if (out.asked !== asked) diff.push(`questions: ${asked} there, ${out.asked} here`); assert.deepEqual(diff, [], `game ${k}, visit ${visit}, turn ${i}: ${what ?? JSON.stringify(input)}`); levels.add(g.s.hero.level);
      }
      if (why !== 'again') { left[why] = (left[why] ?? 0) + 1; if (why === 'load 49') break; }
      // What the rest of the world may have done meanwhile.
      s = structuredClone(g.s); s.road.land = 0; s.road.aboard = false; for (let c = ITEM.jadeCoin; c <= ITEM.diamondCoin; c++) if (t.rnd() < 0.7) s.items[c]++; s.turns = Math.min(25000, s.turns + n(3000)); if (t.rnd() < 0.5) s.story.beenBelow = true; for (const d of [5, 9, 12]) if (s.story.exhibits[d] > 0 && t.rnd() < 0.7) s.story.learned[d] = true; if (s.story.learned[9] && t.rnd() < 0.6) s.story.guardians = Math.min(4, s.story.guardians + 2);
      if (s.story.accepted && t.rnd() < 0.5) s.items[t.rnd() < 0.5 ? ITEM.crown : ITEM.sceptor] = 1; s.items[ITEM.compendium] = s.hero.level > 6 && s.story.exhibits[0] < 0 && t.rnd() < 0.5 ? 1 : 0; if (t.rnd() < 0.2) s.items[ITEM.tulip] = 1; if (t.rnd() < 0.3) s.items[ITEM.herbs]++;
      if (s.story.coinStage === 0 && s.story.caretakerLast === 32000 && t.rnd() < 0.5) s.story.caretakerLast = -3000; s.held = t.rnd() < 0.8 ? ITEM.armband : ITEM.nothing;
    }
  }
  if (process.env.SHOW) console.log(turns, visits, k, left, levels); assert.ok(levels.has(10) && levels.size >= (process.env.FULL ? 9 : 5), [...levels].join());
}));

test('a turn saved and loaded at every question ends as one that was not', () => alone(() => {
  let asked = 0; for (let k = 0; k < MANY / 5; k++) {
    const t = new Tape(k * 31337 + 1), start = anywhere(t), a = new Game(structuredClone(start)), r = () => t.rnd(); let b = new Game(structuredClone(start)); const act = (g: Game) => g.do(k % 4 ? 'xamine' : 'hold'); act(a); act(b);
    while (a.question) { asked++; b = load(save(b))!; assert.deepEqual(b.question, a.question); const q = a.question, v = q.ask === 'pick' ? q.choices[Math.floor(r() * q.choices.length)].id : r() < 0.6; a.answer(v); b.answer(v); } assert.equal(JSON.stringify(b.s), JSON.stringify(a.s), `case ${k}`);
  } assert.ok(asked > MANY / 20, String(asked));
}));

test('after a game of Stones the museum begins anew around you', () => alone(() => {
  for (let k = 0; k < 400; k++) {
    const t = new Tape(k * 977 + 7), s = anywhere(t); Object.assign(s.museum, { x: 6, y: 5, facing: 2 }, CASES.find((c) => c.d === 7)); s.museum.here = 0x43; s.items[ITEM.amethystCoin] = 1; s.place = 'museum'; let played = 0; others.stones = function* (g) { played++; g.s.hero.intelligence += 2; };
    const b = new MuseumBeside(k), g = new Game(structuredClone(s), b.tape); assert.ok(g.do('xamine', true, false)); assert.equal(played, 1); assert.equal(g.question, null); const events = g.take(), i = events.findIndex((e) => e.e === 'entered');
    // The original: this display up to the loading of the other program, then from its first line.
    const c = new MuseumBeside(k); c.answers = [0.9, 0, ...c.answers]; const there = c.original(s, { command: 18 }); assert.equal(there.gosub(400), 'load 119'); const between = structuredClone(g.s); assert.ok(i > 0);
    for (const n of ['EX%'] as const) between.story.exhibits.forEach((_, d) => (between.story.exhibits[d] = there.item(n, d))); between.story.coinStage = there.item('ST%', 10); between.museum.changed = {}; const packed = there.item('ST%', 1); Object.assign(between.museum, { x: packed & 31, y: (packed >> 5) & 31, facing: packed >> 10 }); between.place = 'town';
    const d = new MuseumBeside(k); d.original(between, null).gosub(100); d.tape.at = 0; const later = new Game(structuredClone(between), d.tape); later.do('leave'); assert.deepEqual(d.compare(later.s, later.take().slice(2), false), []); later.s.dice = g.s.dice; assert.deepEqual(later.s.museum, g.s.museum); assert.deepEqual(later.s.story, g.s.story);
  }
}));

test('looking away closes the case, and nothing else does: the original’s own drawing code', () => {
  const m = new Machine64([['13B', 0x6000], ['13C', 0x0a00]]); for (let a = 0x300; a < 0x400; a++) m.hooks.set(a, () => {}); m.hooks.set(0xc0cd, (c) => { if (c.m[0xf8] === 0x8d && c.m[0xfd] === 0x8a) c.m[2768] = 127; }); // the resident code copies the view's own data back over the picture
  assert.equal(m.m[2768], 127); assert.deepEqual([...m.m.slice(0x8100, 0x8100 + 768)], [...MAP], 'the map in the data is the map in the program'); m.m[53283] = 0xf8;
  for (const [x, y] of FREE) for (let f = 0; f < 4; f++) { m.m[2768] = 0; try { m.sys(30048, x, y, f); } catch (e) { assert.match(String(e), /BRK at e/); } assert.equal(m.m[2768], 127, `${x},${y},${f}`); }
  m.m[2768] = 0; m.sys(30057); for (let i = 0; i < 100; i++) m.sys(30051); assert.equal(m.m[2768], 0); assert.equal(m.m[53283], 0xf8, 'and none of it touches the light'); assert.deepEqual([...m.m.slice(0x8100, 0x8100 + 768)], [...MAP]);
});

test('Paul’s choice: after Thornberry the weapons still say that you have not used them', () => alone(() => {
  const c = CASES.find((c) => c.d === EXHIBIT.weaponry)!, read = (used: number) => { const s = newState('T', 0); s.story.exhibits[1] = used; Object.assign(s.museum, c, { here: 0x43, changed: {} }); const g = new Game(s); g.do('xamine', false); return g.take().flatMap((e) => (e.e === 'say' ? [e.id] : [])).includes('museum.notUsed'); };
  assert.equal(read(0), true); assert.equal(read(1), true); assert.equal(read(-2), false); assert.equal(read(-1), false);
  // And for no other display.
  for (const d of [2, 4, 6, 8, 12]) { const s = newState('T', 0); s.story.exhibits[d] = 1; Object.assign(s.museum, CASES.find((c) => c.d === d), { here: 0x43 }); for (let i = 17; i < 24; i++) s.items[i] = 1; const g = new Game(s); g.do('xamine', false); assert.ok(!g.take().some((e) => e.e === 'say' && e.id === 'museum.notUsed')); }
}));

test('what is told is enough to draw by: place, facing, light, the open case and the squares that changed', () => alone(() => {
  for (let k = 0; k < MANY / 2; k++) {
    const t = new Tape(k * 4241 + 11), start = anywhere(t), g = new Game(structuredClone(start), t), seen = { x: start.museum.x, y: start.museum.y, facing: start.museum.facing, dim: start.museum.dim, close: start.museum.close, changed: { ...start.museum.changed } }, h = { ...start.hero }; const what = museum.commands[k % museum.commands.length]; if (k % 3) g.do(what); else g.move((k % 4) as Dir); while (g.question) { const q = g.question; g.answer(q.ask === 'pick' ? q.usual : t.rnd() < 0.7); }
    let gone = false; for (const e of g.take()) {
      if (e.e === 'moved') Object.assign(seen, { x: e.x, y: e.y }); if (e.e === 'turned') seen.facing = e.facing as Dir; if (e.e === 'light') seen.dim = e.dim; if (e.e === 'case') { assert.notEqual(seen.close, e.open); seen.close = e.open; } if (e.e === 'altered') for (const c of e.cells) seen.changed[c] = g.s.museum.changed[c];
      if (e.e === 'change') { assert.ok(Math.abs(h[e.what] + e.by - e.now) < 1e-9, `case ${k}: ${e.what}`); h[e.what] = e.now; } if (e.e === 'left') gone = true;
    }
    assert.deepEqual(h, g.s.hero, `case ${k}`); if (gone || g.s.museum.close !== seen.close && g.s.museum.display === EXHIBIT.stones) continue; if (g.s.story.exhibits[0] >= 2 && start.museum.x === 6 && g.s.museum.x === 8) continue; // to Stones, or the end: another program shows itself
    const m = g.s.museum; assert.deepEqual(seen, { x: m.x, y: m.y, facing: m.facing, dim: m.dim, close: m.close, changed: m.changed }, `case ${k}`);
  }
}));

test('the whole ladder, from a new hero to the medal, when the rest of the world does its part', () => alone(() => {
  others.ending = function* (g) { g.s.over = 'won'; g.tell({ e: 'won' }); };
  let t = new Tape(0); const field: PlaceModule = { commands: [], lowAt: () => 0, *turn() {}, *arrive(g) { // whatever is outside: the deeds that the stages wait for are done, sooner or later
    const y = g.s.story, it = g.s.items; g.s.turns += 900; Object.assign(g.s.road, { land: 0, aboard: false }); if (t.rnd() < 0.5) g.go('museum'); for (let c = ITEM.jadeCoin; c <= ITEM.diamondCoin; c++) it[c] ||= 1; const does = [() => { for (const d of [5, 9, 12]) if (y.exhibits[d] > 0) y.learned[d] = y.beenBelow = true; }, () => { if (y.exhibits[3] > 0) it[ITEM.tulip] = 1; }, () => { if (y.accepted && !it[ITEM.magicIce]) it[ITEM.crown] = it[ITEM.sceptor] = 1; }, () => { if (y.learned[9]) y.guardians = 3; }]; does[Math.floor(t.rnd() * 4)](); if (y.exhibits[13] > 0 && y.exhibits[0] < 0) it[ITEM.compendium] = 1; else if (g.s.hero.level < 7) { it[ITEM.compendium] = 0; if (y.caretakerLast === 32000) y.caretakerLast = -3000; } g.go('museum');
  } }; for (const p of Object.keys(PLACES) as Place[]) if (p !== 'museum') PLACES[p] = field;
  const news = new Set<number>(); for (let seed = 1; seed < (process.env.FULL ? 60 : 6); seed++) {
    t = new Tape(seed);    const g = Game.begin('Bot', seed), b = new Bot(g, townsOnFoot()), said = new Set<string>(); const take = g.take.bind(g); g.take = () => { const e = take(); for (const v of e) if (v.e === 'say') said.add(v.id); return e; }; let i = 0; while (b.tick()) assert.ok(++i < 20000, `seed ${seed}: ${JSON.stringify(g.s.story)}`);
    assert.equal(b.done, 'won'); assert.deepEqual(b.tally.levels.at(-1), 10); assert.equal(g.s.hero.maxHp, 4600); assert.equal(g.s.hero.hp, 3000); assert.ok(g.s.hero.gold >= 50000); assert.equal(g.s.items[ITEM.compendium], 0); assert.equal(g.s.items[ITEM.magicIce], 1); assert.equal(g.s.arms.filter((a) => a.kind === 3 && a.quality === 3).length, 1, 'the staff');
    for (const w of ['message57_8', 'message58_1', 'message62_1', 'message71_1', 'message72_2', 'message74_1', 'message75_1']) assert.ok(said.has(`museum.${w}`), `seed ${seed}: ${w}`);
    g.s.story.healerGone.forEach((v, i) => { if (v) news.add(i); }); if (process.env.SHOW) console.log(seed, i, b.tally.levels.join(' '), g.s.story.healerGone.flatMap((v, i) => (v ? [i] : [])));
  } assert.ok(news.has(4) && news.has(9), [...news].join()); // the news of a town is told only to somebody who stays that long at its level
}));

test('words: every page is its record’s, and every line is what the program says at that line', () => {
  const records: { record: number; saidAt: string | null; pages?: string[] }[] = JSON.parse(readFileSync(new URL('../data/text/messages.json', import.meta.url), 'utf8')).messages.filter((m: { record: number }) => m.record >= 37 && m.record <= 75); assert.equal(records.length, 39);
  const mine = Object.entries(MUSEUM).filter(([k]) => k.startsWith('message')); assert.equal(mine.length, records.reduce((n, r) => n + r.pages!.length, 0));
  for (const r of records) r.pages!.forEach((p, i) => { const [where, text] = MUSEUM[`message${r.record}_${i + 1}` as keyof typeof MUSEUM]; assert.equal(squeeze(text), squeeze(p), `${r.record}, page ${i + 1}`); for (const c of '!?.,:-()') if (c !== '-') assert.equal(text.replace(/…/g, '...').split(c).length, p.split(c).length, `${r.record}, page ${i + 1}: ${c}`); assert.equal((text.match(/[“”]/g) ?? []).length, (p.match(/"/g) ?? []).length); assert.ok(r.saidAt!.includes(where.split(' ')[0]) || where.includes(r.saidAt!.split(', ')[0].split(':')[1]), `${r.record}: ${where}`); });
  const source = listing('13A'); for (const [k, [where, text]] of Object.entries(MUSEUM)) { if (k.startsWith('message')) continue; const said = squeeze(where.slice(4).split(' ').map((n) => [...source.get(+n)!.matchAll(/"([^"]*)"?/g)].map((m) => m[1]).join(' ')).join(' ').replace(/\\x[0-9A-F]{2}/g, ' ')); for (const w of text.replace(/\{\w+\}/g, ' ').split(/\s+/)) assert.ok(said.includes(squeeze(w)), `${k}: ${w} is not at ${where}`); }
});

test('a save made in the museum, in the middle of a question: loads, is answered, and plays on', () => {
  const text = readFileSync(new URL('saves/museum.json', import.meta.url), 'utf8'), g = load(text)!; assert.ok(g); assert.equal(g.s.name, 'Second'); assert.equal(g.question?.id, 'museum.helpSearch'); assert.equal(g.s.museum.display, 3); const gold = g.s.hero.gold;
  assert.ok(g.answer(true)); assert.equal(g.question, null); assert.equal(g.s.hero.gold, gold + 100); assert.equal(g.s.story.exhibits[3], 1); const b = new Bot(g, townsOnFoot()); let i = 0; while (i++ < 300 && b.tick()); assert.notEqual(g.s.place, 'museum', 'out in the world again'); assert.ok(b.tally.turns > 100);
  // One from before the museum was built lacks its two new fields.
  const old = JSON.parse(text); delete old.state.museum.dim; delete old.state.museum.stale; delete old.open; const h = load(JSON.stringify(old))!; assert.deepEqual([h.s.museum.dim, h.s.museum.stale], [false, false]);
});
