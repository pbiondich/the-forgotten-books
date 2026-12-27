// The dungeons beside the original's program 118: the same states, the same dice, the same answers; and the beasts beside its machine code.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/game.ts'; import { dungeon } from '../src/dungeon.ts'; import { MAPS } from '../src/pack/dungeon.ts';
import { EXHIBIT, ITEM, newState, type Dir, type DungeonVisit, type State } from '../src/state.ts'; import { COMMANDS, type Command } from '../src/turn.ts'; import { readFileSync } from 'node:fs'; import { findBelow } from '../src/rules.ts'; import { DUNGEON } from '../src/words/dungeon.ts'; import type { Event } from '../src/events.ts';
import { squeeze, Tape, type Input } from './original/beside.ts'; import { Basic } from './original/basic.ts'; import { DungeonBeside } from './original/dungeon.ts'; import { Bot, enter, LAIR, wellFitted } from './bot.ts'; import { load, save } from '../src/save.ts'; import { MAP } from '../src/pack/museum.ts'; import { listing } from './original/basic.ts'; import { still } from './original/still.ts';

const MANY = process.env.FULL ? 200000 : 9000, STEP = [[0, -1], [1, 0], [0, 1], [-1, 0]], NAMES = Object.keys(COMMANDS) as Command[];
function alone<T>(play: () => T): T { const back = still('dungeon'); try { return play(); } finally { back(); } }
const tile = (d: DungeonVisit, x: number, y: number, level = d.level) => d.changed[x + y * 16 + (level - 1) * 256] ?? MAPS[d.id - 1][x + y * 16 + (level - 1) * 256];

/** A hero somewhere in a dungeon, in the middle of a visit, with anything the rules allow and a good deal they do not. */
function anywhere(t: Tape): State {
  const n = (k: number) => Math.floor(t.rnd() * k), one = <T>(a: readonly T[]) => a[n(a.length)], s = newState('T', 0), h = s.hero, y = s.story; s.place = 'dungeon';
  Object.assign(h, { level: one([1, 2, 3, 4, 5, 6, 7, 8, 10]), maxHp: 200 + n(2500), food: one([0.04, 0.05, 3, 40 + t.rnd() * 400]), gold: one([0, t.rnd() * 6000, 20000, 60000]), strength: 15 + n(45), agility: 15 + n(60), endurance: 15 + n(30), intelligence: 15 + n(30) }); h.hp = t.rnd() < 0.2 ? 1 + t.rnd() * 60 : t.rnd() < 0.1 ? h.maxHp - 0.5 : t.rnd() < 0.05 ? h.maxHp + 5 : 1 + t.rnd() * h.maxHp;
  if (t.rnd() < 0.15) h.hp = one([249.9, 250]); s.turns = one([n(500), n(12000), n(25000)]); s.days = n(2000); s.items = s.items.map((_, i) => (t.rnd() < 0.45 ? 1 + n(2) : 0)); s.items[0] = 0; if (t.rnd() < 0.5) s.items[ITEM.compass] = 0; if (t.rnd() < 0.7) s.items[ITEM.magicIce] = 0; s.items[ITEM.guardJewel] = one([0, 1, 3, 4, 5]); if (t.rnd() < 0.3) for (let i = 26; i < 29; i++) s.items[i] = 0; s.held = one([0, ITEM.herbs, ITEM.compass, ITEM.climbingGear, ITEM.armband]); if (s.held) s.items[s.held] ||= 1; s.magic = one([0, 24, 25, 26, 27, 28, 29]);
  const full = t.rnd() < 0.4 ? 1 : 0.5; s.arms = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ kind: t.rnd() < full ? (i < 5 ? 1 + n(8) : 9 + n(5)) : 0, quality: n(5) })); const rank = (k: number) => (s.arms[k].kind || 255) * 8 + s.arms[k].quality; s.arms = [...[0, 1, 2, 3, 4].sort((a, b) => rank(a) - rank(b)), ...[5, 6, 7].sort((a, b) => rank(a) - rank(b))].map((i) => s.arms[i]);
  const w = n(5), a = 5 + n(3); if (s.arms[w].kind) s.weapon = { slot: w, kind: t.rnd() < 0.05 ? 1 + n(8) : s.arms[w].kind }; s.armor = s.arms[a].kind ? { slot: a, kind: s.arms[a].kind } : { slot: null, kind: 0 };
  y.learned = y.learned.map((_, i) => i > 0 && i < 15 && t.rnd() < 0.4); y.coinStage = n(8); const coins = n(4); y.coins = [0, 1, 2].map((i) => (i < coins ? 17 + n(7) : 0)) as [number, number, number]; y.beenBelow = t.rnd() < 0.9; s.dealings.enduranceTraining = n(9);
  const d: DungeonVisit = (s.dungeon = { id: (1 + n(3)) as 1 | 2 | 3, level: t.rnd() < 0.25 ? 8 : 1 + n(8), x: 0, y: 1, facing: n(4) as Dir, here: 0, changed: {}, beasts: Array(8).fill(null), close: 0, confused: one([0, 0, 0, 0, -0.5, 0.5, 1, 12.75, 30]), befuddled: t.rnd() < 0.05 ? 1 + n(9) : 0, strong: one([0, 0, 0, -0.3, 0.6, 1.4, 21.2]), richAt: one([26000, 30000]) });
  if (t.rnd() < 0.1) d.richAt = h.gold;
  const open: [number, number][] = [], base = (d.level - 1) * 256; for (let c = 0; c < 256; c++) if (tile(d, c & 15, c >> 4) !== 255) open.push([c & 15, c >> 4]); const things = open.filter(([x, y]) => tile(d, x, y) > 0);
  const lastRow = open.filter(([x, y]) => y === 8 && x > 7 && tile(d, x, y) === 14); [d.x, d.y] = d.level === 8 && lastRow.length && t.rnd() < 0.3 ? one(lastRow) : t.rnd() < 0.55 ? one(things) : one(open);
  for (let i = 0; i < 40; i++) if (t.rnd() < 0.5) { const [x, y] = one(open), was = tile(d, x, y); d.changed[x + y * 16 + base] = was > 0 && was < 8 ? was + 8 : was > 13 ? 0 : one([was, was, d.level < 8 ? 10 : was, 13]); } // on this level, what was found and opened, and holes that were not there
  if (tile(d, d.x, d.y) > 0 && tile(d, d.x, d.y) < 5) d.changed[d.x + d.y * 16 + base] = tile(d, d.x, d.y) + 8; if (t.rnd() < 0.05) d.changed[d.x + d.y * 16 + base] = 5; d.here = tile(d, d.x, d.y);
  if (t.rnd() < 0.3) { const [dx, dy] = STEP[d.facing], x = (d.x + dx) & 15, y = (d.y + dy) & 15; if (tile(d, x, y) !== 255) d.changed[x + y * 16 + base] = d.level < 8 ? 1 + n(5) : one([1, 3, 4]); }
  const crowd = t.rnd() < 0.25 ? 0 : 1 + n(8), near = t.rnd() < 0.6; for (let i = 0; i < crowd; i++) {
    let x: number, y: number; if (near) { const f = t.rnd() < 0.6 ? d.facing : n(4), far = 1 + n(t.rnd() < 0.5 ? 1 : 5); x = d.x + STEP[f][0] * far; y = d.y + STEP[f][1] * far; } else { x = n(15); y = n(15); }
    if (x < 0 || y < 0 || x > 14 || y > 14 || (x === d.x && y === d.y) || d.beasts.some((b) => b?.x === x && b.y === y) || (tile(d, x, y) === 255 && t.rnd() < 0.8)) continue; const at = t.rnd() < 0.8 ? d.beasts.lastIndexOf(null) : n(8), kind = (d.level > 4 ? 6 : 0) + (t.rnd() < 0.3 ? one(d.level > 4 ? [0, 4] : [5]) : n(6)); d.beasts[at] = { x, y, kind, hp: 1 + n(t.rnd() < 0.5 ? 40 : 200), side: 0 };
  } return s;
}
const which = (events: Event[]) => events.flatMap((e) => (e.e === 'entered' ? [`${e.place} ${e.which}`] : [])).at(-1), GOES: Record<string, string> = { '78': 'overworld', '58': 'museum' };
/** One call on both sides, and every difference. */
function both(b: DungeonBeside, g: Game, why: string, what: Command | null, way: Dir): { diff: string[]; events: Event[]; left: string } {
  const thrown = b.tape.at, asked = b.asked, out = b.port(g, (g) => (what ? g.do(what) : g.move(way))), left = why.startsWith('load ') ? why.slice(5) : '', diff = b.compare(g.s, out.events, !!left); if (left ? g.s.place !== GOES[left] || g.s.dungeon : g.s.place !== 'dungeon') diff.push(`place: ${why} there, ${g.s.place} here`);
  if (b.tape.at !== thrown) diff.push(`throws: ${thrown} there, ${b.tape.at} here`); if (out.asked !== asked) diff.push(`questions: ${asked} there, ${out.asked} here`); return { diff, events: out.events, left };
}

test('any turn, from anywhere in the dungeons: the same as in the original', () => alone(() => {
  const seen: Record<string, number> = {}, bad: string[] = [], went: Record<string, number> = {};
  for (let k = 0; k < MANY; k++) {
    const t = new Tape(k * 7919 + 13), start = anywhere(t), d = start.dungeon!, b = new DungeonBeside(k + 1, (['even', 'loaded', 'edged'] as const)[k % 3]), way = Math.floor(t.rnd() * 4) as Dir, r = t.rnd(); let what: Command | null = r < 0.3 ? null : dungeon.commands[Math.floor(t.rnd() * dungeon.commands.length)]; if (d.here > 13 && t.rnd() < 0.6) what = 'open'; if ((d.here === 10 || d.here === 13) && t.rnd() < 0.6) what = 'climb'; if (d.beasts.some((b) => b && Math.sign(b.x - d.x) === STEP[d.facing][0] && Math.sign(b.y - d.y) === STEP[d.facing][1]) && t.rnd() < 0.5) what = t.rnd() < 0.7 ? 'fight' : 'magic';
    const basic = b.original(start, what ? { command: COMMANDS[what] } : { way }); let why: string; try { why = basic.gosub(400); } catch (e) { throw new Error(`case ${k}, the original (${what ?? way}): ${(e as Error).message}`); }
    const g = new Game(structuredClone(start), b.tape); let out; try { out = both(b, g, why, what, way); } catch (e) { throw new Error(`case ${k}, the port (${what ?? way}): ${(e as Error).stack}`); }
    if (out.left) went[out.left] = (went[out.left] ?? 0) + 1; for (const e of out.events) { const id = e.e === 'say' ? e.id : e.e; seen[id] = (seen[id] ?? 0) + 1; }
    if (out.diff.length) { bad.push(`case ${k}: ${what ?? `move ${way}`}, dungeon ${d.id}, level ${d.level}, at ${d.x},${d.y} on ${d.here} facing ${d.facing}\n  ${out.diff.join('\n  ')}`); if (bad.length > 5) break; }
  }
  assert.equal(bad.length, 0, `${bad.length} different:\n${bad.join('\n')}`); if (process.env.SHOW) console.log(went, seen);
  assert.deepEqual(Object.keys(went).sort(), ['58', '78']); assert.deepEqual(Object.keys(DUNGEON).filter((k) => !seen[`dungeon.${k}`] && k !== 'other' && !k.startsWith('thing')), [], 'every line was said by both');
}));

test('Befuddle turns on you from 250 hit points on, one time in fourteen', () => alone(() => {
  let back = 0; for (let k = 0; k < 600; k++) {
    const s = anywhere(new Tape(k * 613 + 2)), d = s.dungeon!; Object.assign(d, { befuddled: 0 }); s.items[26] = 2; s.items[27] = s.items[28] = 0; s.hero.hp = [249.9, 250, 250.1][k % 3]; const b = new DungeonBeside(k, 'edged'); b.answers = [0.9, 0.9, ...b.answers]; const why = b.original(s, { command: COMMANDS.magic }).gosub(400), g = new Game(structuredClone(s), b.tape), out = both(b, g, why, 'magic', 0);
    assert.deepEqual(out.diff, [], `case ${k}`); if (out.events.some((e) => e.e === 'cast' && !e.worked)) { back++; assert.ok(s.hero.hp >= 250); }
  } assert.ok(back > 10, String(back));
}));

test('coming in, from the museum and from the land: a new map each time, and the same as in the original', () => alone(() => {
  for (let k = 0; k < 900; k++) {
    const t = new Tape(k * 104729 + 5), start = anywhere(t), id = ((k % 3) + 1) as 1 | 2 | 3, b = new DungeonBeside(k + 9); start.dungeon = null; start.place = id === 1 ? 'overworld' : 'museum'; start.story.beenBelow = t.rnd() < 0.5; const s = structuredClone(start);
    const basic = b.original(s, null); basic.set('V2', id); basic.set('VF', 0); /* both programs that lead here set it so [14E:6105, 13A:8013] */ const why = basic.gosub(120); assert.equal(why, 'again'); const g = new Game(structuredClone(start), b.tape), out = b.port(g, (g) => enter(g, id));
    assert.deepEqual(b.compare(g.s, out.events, false), [], `case ${k}`); assert.equal(b.tape.at, 0); assert.equal(which(out.events), `dungeon ${id}`); assert.equal(g.s.story.beenBelow, true); assert.ok(b.files.includes(27 + id) && b.files.includes(id === 2 ? 33 : 32));
  }
}));

test('whole visits, one after another, with the original running on from turn to turn', () => alone(() => {
  let turns = 0, visits = 0; const left: Record<string, number> = {}, floors = new Set<string>(); let far = 0;
  while (turns < MANY || (floors.size < 24 && turns < 6 * MANY)) {
    const t = new Tape(++visits * 65537 + 3), n = (m: number) => Math.floor(t.rnd() * m), s = anywhere(t), id = (1 + (visits % 3)) as 1 | 2 | 3, b = new DungeonBeside(visits * 100, visits % 4 ? 'even' : 'loaded'); s.dungeon = null; s.place = 'museum'; s.hero.food = 60 + n(400); s.hero.gold = n(9000); if (visits % 5) { s.hero.hp = s.hero.maxHp = 2000 + n(2500); s.hero.agility += 20; s.hero.strength += 20; }
    const g = new Game(structuredClone(s), b.tape), basic = b.original(s, null); basic.set('V2', id); basic.set('VF', 0); assert.equal(basic.gosub(120), 'again'); let out = b.port(g, (g) => enter(g, id)); assert.deepEqual(b.compare(g.s, out.events, false), [], `visit ${visits}, coming in`);
    // The bot says what a player would do next; one time in ten something else is done. The answers are anybody's.
    let why = 'again', input: Input = { command: 11 }, told: Event[] = []; const eyes = { get s() { return g.s; }, question: null, take: () => told, pass: () => (input = { command: 11 }), move: (way: Dir) => (input = { way }), do: (c: Command) => (input = { command: COMMANDS[c] }) } as unknown as Game, bot = new Bot(eyes, []);
    for (let i = 0; i < 1500 && why === 'again'; i++) {
      turns++; if (!bot.tick()) throw new Error(`visit ${visits}, turn ${i}: ${bot.done} ${JSON.stringify(g.s.dungeon)}`); if (t.rnd() < 0.1) input = t.rnd() < 0.5 ? { way: n(4) as Dir } : { command: COMMANDS[dungeon.commands[n(dungeon.commands.length)]] };
      why = b.goOn(input, visits * 1000003 + i); const what: Command | null = 'command' in input ? NAMES.find((c) => COMMANDS[c] === (input as { command: number }).command)! : null, r: ReturnType<typeof both> = both(b, g, why, what, what ? 0 : (input as { way: Dir }).way); told = r.events; assert.deepEqual(r.diff, [], `visit ${visits}, turn ${i}: ${what ?? JSON.stringify(input)}`); if (g.s.dungeon) floors.add(`${id} ${g.s.dungeon.level}`); far = Math.max(far, i);
    } left[why] = (left[why] ?? 0) + 1;
  }
  if (process.env.SHOW) console.log(turns, visits, left, floors.size, far); assert.ok(left['load 58'] > 0 && left['load 78'] > 0); assert.equal(floors.size, 24, 'every level of every dungeon');
}));

test('a turn saved and loaded at every question ends as one that was not', () => alone(() => {
  let asked = 0; for (let k = 0; k < MANY / 8; k++) {
    const t = new Tape(k * 31337 + 1), start = anywhere(t), a = new Game(structuredClone(start)), act = (g: Game) => g.do((['magic', 'weapon', 'armor', 'hold'] as const)[k & 3]); let b = new Game(structuredClone(start)); act(a); act(b);
    while (a.question) { asked++; b = load(save(b))!; assert.deepEqual(b.question, a.question); const q = a.question, v = q.ask === 'pick' ? q.choices[Math.floor(t.rnd() * q.choices.length)].id : true; a.answer(v); b.answer(v); } b = load(save(b))!; assert.equal(JSON.stringify(b.s), JSON.stringify(a.s), `case ${k}`);
  } assert.ok(asked > MANY / 20, String(asked));
}));

test('what is told is enough to draw by: place, facing, level, what changed, and where every beast stands', () => alone(() => {
  for (let k = 0; k < MANY / 2; k++) {
    const t = new Tape(k * 4241 + 11), start = anywhere(t), g = new Game(structuredClone(start), t), d = start.dungeon!, h = { ...start.hero }, seen = { x: d.x, y: d.y, facing: d.facing, level: d.level, changed: { ...d.changed } }, beasts = d.beasts.map((b) => b && { x: b.x, y: b.y }), what = dungeon.commands[k % dungeon.commands.length]; if (k % 3) g.do(what); else g.move((k % 4) as Dir); while (g.question) { const q = g.question; g.answer(q.ask === 'pick' ? q.choices[Math.floor(t.rnd() * q.choices.length)].id : true); }
    let gone = false, harm = 0; for (const e of g.take()) {
      if (e.e === 'moved') Object.assign(seen, { x: e.x, y: e.y }); if (e.e === 'turned') seen.facing = e.facing as Dir; if (e.e === 'floor') { assert.equal(Math.abs(e.floor - seen.level), 1); seen.level = e.floor; } if (e.e === 'altered') for (const c of e.cells) seen.changed[c] = g.s.dungeon?.changed[c] ?? -1;
      if (e.e === 'arrives') { assert.equal(beasts[e.at], null); beasts[e.at] = { x: e.x, y: e.y }; } if (e.e === 'walks') { const b = beasts[e.at]!; assert.equal(Math.abs(b.x - e.x) + Math.abs(b.y - e.y), 1); beasts[e.at] = { x: e.x, y: e.y }; } if (e.e === 'slain' || e.e === 'vanished') { assert.ok(beasts[e.at]); beasts[e.at] = null; }
      if (e.e === 'attacked') { harm += e.total; if (e.by === 'beast') { assert.equal(e.blows.length, 1); assert.ok(beasts[e.blows[0].at]); assert.equal(e.blows[0].amount, e.total); } }
      if (e.e === 'change') { assert.ok(Math.abs(h[e.what] + e.by - e.now) < 1e-9, `case ${k}: ${e.what}`); if (e.what === 'hp' && e.by < 0 && !gone && h.hp <= h.maxHp && h.hp > 0) harm += e.by; h[e.what] = e.now; } if (e.e === 'left') gone = true;
    }
    assert.deepEqual(h, g.s.hero, `case ${k}`); if (gone) continue; const v = g.s.dungeon!; assert.deepEqual(seen, { x: v.x, y: v.y, facing: v.facing, level: v.level, changed: v.changed }, `case ${k}`); assert.deepEqual(beasts, v.beasts.map((b) => b && { x: b.x, y: b.y })); assert.ok(Math.abs(harm) < 1e-6 || h.hp <= 0 || start.hero.hp > start.hero.maxHp, `case ${k}: blows and losses do not agree, ${harm}`);
  }
}));

// ---- between the places, with all of them awake ----
const MUSEUM_CASE = (d: number) => { const c = [...MAP].indexOf(224 + d), x = c % 24, y = Math.floor(c / 24); for (let f = 0; f < 4; f++) { const a = x - STEP[f][0], b = y - STEP[f][1]; if ((MAP[a + b * 24] & 240) === 64) return { x: a, y: b, facing: f as Dir, here: MAP[a + b * 24] }; } throw new Error(`no case ${d}`); };
/** In through a display, by paying its coin. */
function through(display: 9 | 12): Game { const s = newState('T', display); s.story.exhibits[EXHIBIT.welcome] = 2; s.items[display === 9 ? ITEM.sapphireCoin : ITEM.rubyCoin] = 1; Object.assign(s.museum, MUSEUM_CASE(display)); const g = new Game(s); assert.ok(g.do('xamine', true, true, true)); while (g.question) g.answer(true); return g; }
const toTheTop = (g: Game) => { const d = g.s.dungeon!, c = [...MAPS[d.id - 1].slice(0, 256)].indexOf(13); Object.assign(d, { level: 1, x: c & 15, y: c >> 4, here: 13, beasts: Array(8).fill(null) }); };

test('from the displays into the second and third dungeon, and back before the case with what was won', () => {
  for (const [display, id, strength] of [[9, 2, 40], [12, 3, 50]] as const) for (const jewels of [3, 4]) {
    const g = through(display), d = g.s.dungeon!, at = MUSEUM_CASE(display); assert.equal(g.s.place, 'dungeon'); assert.deepEqual([d.id, d.level, d.x, d.y, d.facing], [id, id === 2 ? 8 : 1, 0, 1, 1]); assert.equal(g.s.items[ITEM.climbingGear], 1, 'nobody is sent below without it'); assert.ok(g.s.story.beenBelow); assert.equal(d.richAt, 20 + id * 9000 + 8000); assert.equal(dungeon.lowAt(g.s), 50 + 50 * id);
    g.s.items[ITEM.guardJewel] = jewels; toTheTop(g); g.take(); assert.ok(g.do('climb')); assert.equal(g.s.place, 'museum'); assert.equal(g.s.dungeon, null); assert.deepEqual([g.s.museum.x, g.s.museum.y, g.s.museum.facing], [at.x, at.y, 0]); const won = id === 2 || jewels === 4; assert.equal(g.s.story.learned[display], won); assert.equal(g.s.hero.strength, won ? strength : 15); assert.equal(g.s.items[ITEM.guardJewel], jewels, 'and they are yours to keep');
    const again = through(display); again.s.hero.strength = 60; again.s.items[ITEM.guardJewel] = 4; toTheTop(again); again.do('climb'); assert.equal(again.s.hero.strength, 60);
  }
});
test('from the Three Sisters into the first dungeon, and out by its door', () => {
  for (const [crown, coin] of [[0, 0], [1, 0], [0, 1], [1, 2]]) {
    const s = newState('T', 5); s.place = 'overworld'; s.museum.display = 5; Object.assign(s.road, { land: 1, x: LAIR.x, y: LAIR.y + 1, terrain: 0 }); let g = new Game(s); for (const way of [0, 1, 2, 3] as Dir[]) { const n = structuredClone(s), [dx, dy] = STEP[way]; Object.assign(n.road, { x: LAIR.x - dx, y: LAIR.y - dy }); g = new Game(n); g.move(way, true); if (g.s.place === 'dungeon') break; }
    assert.equal(g.s.place, 'dungeon'); assert.deepEqual([g.s.dungeon!.id, g.s.dungeon!.level], [1, 1]); g.s.items[ITEM.crown] = crown; g.s.items[ITEM.sapphireCoin] = coin; toTheTop(g); g.do('climb'); assert.equal(g.s.place, 'overworld'); assert.deepEqual([g.s.road.land, g.s.road.x, g.s.road.y], [1, LAIR.x, LAIR.y]); const won = crown > 0 && coin > 0; assert.equal(g.s.story.learned[EXHIBIT.pirates], won); assert.equal(g.s.hero.strength, won ? 25 : 15);
  }
});
test('the dead wake on Tarmalon, whichever dungeon it was, without what they had not brought out; the starved die once more in the open', () => {
  for (const id of [1, 2, 3] as const) for (const brought of [false, true]) for (const how of ['slain', 'starved'] as const) {
    const s = newState('T', 7), g = new Game(s); s.place = id === 1 ? 'overworld' : 'museum'; if (id === 1) Object.assign(s.road, { land: 1, x: LAIR.x, y: LAIR.y }); enter(g, id); s.items[ITEM.crown] = s.items[ITEM.sapphireCoin] = 1; s.items[ITEM.guardJewel] = 4; s.items[ITEM.herbs] = 3; if (brought) for (const e of [EXHIBIT.pirates, EXHIBIT.jewels]) s.story.learned[e] = true;
    if (how === 'slain') s.hero.hp = 0; else s.hero.food = 0; g.take(); g.pass(); const events = g.take(), n = (i: number) => g.s.items[i]; assert.equal(g.s.place, 'overworld'); assert.equal(events.filter((e) => e.e === 'fell').length, 1); assert.equal(events.some((e) => e.e === 'woke'), how === 'slain');
    if (how === 'starved') { assert.equal(g.s.hero.hp, 200); assert.equal(g.s.hero.food, 0); g.pass(); assert.ok(g.take().some((e) => e.e === 'woke')); } assert.equal(g.s.road.land, 0); assert.equal(g.s.hero.hp, 200); assert.ok(g.s.hero.food > 30); assert.equal(n(ITEM.herbs), 0);
    assert.deepEqual([n(ITEM.crown), n(ITEM.sapphireCoin)], id === 1 && !brought ? [0, 0] : [1, 1]); assert.equal(n(ITEM.guardJewel), id === 3 && !brought ? 0 : 4);
  }
});

test('the bot goes down each dungeon, takes what it is for and comes out; and dies there when it is not fit for it', () => {
  const ends: Record<string, number> = {}; for (const [id, display] of [[1, 5], [2, 9], [3, 12]] as const) for (let seed = 1; seed <= (process.env.FULL ? 40 : 6); seed++) {
    const fit = seed % 3 > 0, g = wellFitted(id, seed, fit);
    const b = new Bot(g, []); let i = 0; while (g.s.place === 'dungeon' && i++ < 6000) assert.ok(b.tick(), b.done); const dead = b.tally.deaths > 0; assert.ok(i < 6000, `dungeon ${id}, seed ${seed}: still below after ${i} turns`); ends[`${id} ${fit ? 'fit' : 'unfit'} ${dead ? 'dead' : g.s.story.learned[display] ? 'won' : 'out'}`] = (ends[`${id} ${fit ? 'fit' : 'unfit'} ${dead ? 'dead' : g.s.story.learned[display] ? 'won' : 'out'}`] ?? 0) + 1;
    if (g.s.story.learned[display]) assert.equal(b.tally.prizes, [0, 2, 0, 4][id]);
  } if (process.env.SHOW) console.log(ends); for (const id of [1, 2, 3]) assert.ok(ends[`${id} fit won`] > 0, JSON.stringify(ends)); assert.ok(Object.keys(ends).some((k) => k.includes('unfit dead')));
});

test('left out: the crown is not kept from somebody who has the ice but has not brought crown and coin out together', () => alone(() => {
  for (const won of [false, true]) for (const mended of [false, true]) {
    const s = newState('T', 1); s.place = 'dungeon'; s.items[ITEM.magicIce] = 1; s.story.learned[EXHIBIT.pirates] = won; s.dungeon = { id: 1, level: 8, x: 11, y: 8, facing: 0, here: 14, changed: {}, beasts: Array(8).fill(null), close: 0, confused: 0, befuddled: 0, strong: 0, richAt: 30000 };
    DungeonBeside.mended = mended; try { const b = new DungeonBeside(3), basic = b.original(s, { command: COMMANDS.open }); basic.gosub(400); assert.equal(basic.item('PI%', 16), mended && !won ? 1 : 0); } finally { DungeonBeside.mended = true; } const g = new Game(s); g.do('open'); assert.equal(g.s.items[ITEM.crown], won ? 0 : 1);
  }
}));

test('weapons and armour out of chests: the original’s own lines, at every stage of the game', () => {
  for (let k = 0; k < MANY; k++) {
    const t = new Tape(k * 37 + 5), turns = Math.floor(t.rnd() * 26000), armor = k % 2 > 0, tape = new Tape(k), b = new Basic('118', { rnd: () => tape.rnd(), sys() {} }); b.stops.add(4565); b.set('TQ', turns); b.gosub(armor ? 4561 : 4560); tape.at = 0;
    const a = findBelow(tape, armor, turns), i = armor ? 7 : 4; assert.deepEqual([b.item('PW%', i), b.item('PQ%', i), Math.floor(b.num('S1'))], [a.kind, a.quality, a.kind], `after ${turns} turns`);
  }
});
test('a save made in the third dungeon, in the middle of a spell: loads, is answered, and plays on to the way out', () => {
  const g = load(readFileSync(new URL('saves/dungeon.json', import.meta.url), 'utf8'))!; assert.ok(g); assert.equal(g.s.name, 'Third'); assert.equal(g.question?.id, 'common.chooseAbove'); const had = g.s.items[ITEM.killFlash]; assert.ok(g.s.dungeon!.beasts.some(Boolean)); assert.ok(g.answer(ITEM.killFlash)); assert.equal(g.s.items[ITEM.killFlash], had - 1); assert.ok(!g.s.dungeon!.beasts.some(Boolean));
  const b = new Bot(g, []); let i = 0; while (g.s.place === 'dungeon' && i++ < 6000) assert.ok(b.tick(), b.done); assert.notEqual(g.s.place, 'dungeon');
});

test('words: every line is what the program says at that line', () => {
  const source = listing('118'); for (const [k, [where, text]] of Object.entries(DUNGEON)) { const said = squeeze(where.slice(4).split(' ').map((n) => [...source.get(+n)!.matchAll(/"([^"]*)"?/g)].map((m) => m[1]).join(' ')).join(' ').replace(/\\x[0-9A-F]{2}/g, ' ')); for (const w of text.replace(/\{\w+\}/g, ' ').split(/\s+/)) assert.ok(said.includes(squeeze(w)), `${k}: ${w} is not at ${where}`); }
});
test('a game saved in a dungeon while none was built goes on at its beginning', () => {
  for (const [land, display, id] of [[1, 5, 1], [0, 9, 2], [0, 12, 3]]) { const s = newState('T', 1); s.place = 'dungeon'; s.road.land = land as 0; s.museum.display = display; const g = load(JSON.stringify({ v: 1, state: s }))!; assert.equal(dungeon.lowAt(g.s), 50 + 50 * id); assert.ok(g.pass()); assert.deepEqual([g.s.dungeon!.id, g.s.dungeon!.level, g.s.place], [id, id === 2 ? 8 : 1, 'dungeon']); }
});
