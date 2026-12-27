// The people of the story and the ending beside the original's programs 174, 12E and 131, and the words of 116.
import test from 'node:test'; import assert from 'node:assert/strict';
import { baron, casandra, ending, guardians, wizard } from '../src/story.ts'; import { Game } from '../src/game.ts'; import type { Event } from '../src/events.ts'; import { StateDice } from '../src/dice.ts'; import { EXHIBIT, ITEM, newState, type State } from '../src/state.ts'; import type { Turn } from '../src/turn.ts'; import { load, save } from '../src/save.ts'; import { words } from '../src/words.ts'; import { OPENING, STORY } from '../src/words/story.ts';
import { listing } from './original/basic.ts'; import { squeeze } from './original/beside.ts'; import { ContestBeside } from './original/contests.ts'; import { seated } from './contest-player.ts';
const MANY = process.env.FULL ? 20000 : 1500;

function anybody(k: number): State {
  const d = new StateDice({ dice: k * 7919 + 5 }), n = (m: number) => Math.floor(d.rnd() * m), one = <T>(a: readonly T[]) => a[n(a.length)], s = newState('T', 0), h = s.hero, y = s.story;
  Object.assign(h, { gold: one([n(2500), 2500, 2499, 2500 + n(9000)]), strength: 20 + n(12), agility: 10 + n(40), endurance: 10 + n(40), charm: 15 + n(30) }); y.potion = d.rnd() < 0.3; y.casandra = d.rnd() < 0.3; y.guardians = n(5); y.learned[EXHIBIT.fountain] = d.rnd() < 0.5;
  s.items[ITEM.tulip] = n(2); s.items[ITEM.guardJewel] = one([0, 3, 4, 4, 5]); s.items[ITEM.rubyCoin] = n(3); s.items[ITEM.compendium] = n(2); return s;
}
test('the Guardians and the castle’s three rooms: the same as in the original', () => {
  const seen = new Set<string>(); let marked = 0;
  for (const [program, tile, play] of [['174', 0, guardians], ['12E', 210, wizard], ['12E', 204, baron], ['12E', 211, casandra]] as [string, number, (g: Game) => Turn][]) for (let k = 0; k < MANY; k++) {
    const start = anybody(k), b = new ContestBeside(program, k + 1, null, 100, { S0: tile }), out = b.both(start, play); let differ = out.differ;
    if (tile === 204 && start.story.guardians === 4 && start.hero.strength > 25) { assert.deepEqual(differ, ['ST%(18): 1 there, 4 here']); differ = []; marked++; } // meant: docs/OPEN.md
    assert.deepEqual(differ, [], `${program}, ${tile}, case ${k}`); assert.equal(b.tape.at, 0, 'nothing here is left to chance'); for (const e of out.events) if (e.e === 'say') seen.add(e.id);
  }
  assert.ok(marked > 20); const mine = Object.entries(STORY).filter(([k, [where]]) => /^(174|12E)/.test(where) && !['gold', 'charm'].includes(k)).map(([k]) => `story.${k}`); assert.deepEqual(mine.filter((k) => !seen.has(k)), []);
});

/** The pages of 131 as its own lines 200 to 210 and 300 to 341 would print them: from the DATA, with the name where a string ends so that the name goes there. */
function pages(name: string) {
  const data: (string | number)[] = []; for (const [n, l] of listing('131')) if (n >= 1000) for (const m of l.replace(/^DATA/, '').matchAll(/"([^"]*)"|[^,]+/g)) data.push(m[1] !== undefined ? m[1] : /^-?\d+$/.test(m[0]) ? +m[0] : m[0]);
  const out: (string | number)[] = []; let i = 0, text = ''; for (;;) { const a = String(data[i++]); text += ` ${a}`; if (a.endsWith('\\x05\\x05') || a.endsWith('\\x05\\x9F')) { text += name; continue; } if (!a.endsWith('\\x05\\x9C')) continue; out.push(squeeze(text)); text = ''; const j = data[i++] as number; if (j > 997) { out.push(j === 998 ? 'credits' : 'end'); if (j === 999) return out; } else if (j <= 0) { const picture = data[i++] as number; out.push(picture); if (picture === 4) { out.push(...(data.slice(i, i + 8) as number[])); i += 8; } } }
}
test('the ending: every page, in the original’s order, with its pictures and notes, and then the game is over', () => {
  const s = newState('Paul', 1), g = seated(s, ending), e = g.take(); assert.equal(g.s.over, 'won'); assert.equal(e.at(-1)?.e, 'won'); assert.equal(g.question, null); assert.equal(g.move(0), false); assert.deepEqual(g.commands, []);
  const there = pages('Paul'), said = e.flatMap((v): (string | number)[] => (v.e === 'say' ? (v.id.startsWith('story.ending') ? [squeeze(v.text)] : v.id === 'story.credits1' ? ['credits'] : []) : v.e === 'scene' && /^ending\d/.test(v.id) ? [+v.id.slice(6)] : v.e === 'tone' ? [v.tone[0]] : [])); assert.equal(said.shift(), 1);
  assert.equal(there.filter((v) => typeof v === 'string' && v.length > 10).length, 11); const want: (string | number)[] = []; for (let i = 0; i < there.length; i++) { const v = there[i]; if (v === 4) { want.push(...(there.slice(i + 1, i + 9) as number[]).map((w) => (w > 250 ? 202 : 201)), 4); i += 8; } else if (v !== 'end') want.push(v); } assert.deepEqual(said, want);
  assert.deepEqual(e.flatMap((v) => (v.e === 'sound' ? [v.id] : [])), [11, 12]); const again = load(save(g))!; assert.equal(again.s.over, 'won'); assert.equal(again.do('speak'), false);
});
test('Casandra waits for an answer in a saved game, and the opening is there for the page', () => {
  const back = seated.put(casandra); try { const g = seated(newState('T', 2), casandra), h = load(save(g))!; assert.equal(h.question?.id, 'story.magicalRoom'); h.answer(1); assert.equal(h.s.hero.charm, 30); assert.ok(h.s.story.casandra); const e: Event[] = h.take(); assert.ok(e.some((v) => v.e === 'say' && v.id === 'story.passageways')); } finally { back(); }
  assert.deepEqual(OPENING.flat().length, 4); assert.ok(OPENING.flat().every((id) => words(id).length > 100));
  assert.equal(squeeze(OPENING.flat().map((id) => words(id)).join(' ')), squeeze([...listing('116')].filter(([n]) => n >= 5010 && n <= 5340).flatMap(([, l]) => [...l.matchAll(/"([^"]*)"?/g)].map((m) => m[1])).join(' ')));
});
