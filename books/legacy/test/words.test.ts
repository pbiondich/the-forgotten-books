// Every line of the game against the original's, word for word, until Paul has edited it.
import test from 'node:test'; import assert from 'node:assert/strict';
import { WORDS, words, type Entry, type WordId } from '../src/words.ts'; import { listing } from './original/basic.ts'; import { squeeze } from './original/beside.ts';

/** Lines Paul has edited, or that are ours: they need not match. A line that is ours has '' for where it comes from. */
const EDITED = new Set<string>([]);
const all = Object.entries(WORDS).flatMap(([m, book]) => Object.entries(book as Record<string, Entry>).map(([k, e]) => [`${m}.${k}` as WordId, e] as const));

/** What stands between quotes in those lines of a program, piece by piece. */
const pieces = (program: string, lines: string[], id: string) => { const source = listing(program); return lines.map((n) => { const l = source.get(+n); assert.ok(l !== undefined, `${id}: ${program} has no line ${n}`); const bare = /(?:^|:)DATA([^"]*)$/.exec(l); return [...[...l.matchAll(/"([^"]*)"?/g)].map((m) => m[1]), ...(bare ? bare[1].split(',') : [])]; }).flat(); }; // some DATA is without quotes
/** The original puts some lines together out of pieces ("THE CREATURE", then "IS" or "S ARE", then " TOO"). So `said` may also be whole pieces, each used
 *  once and in any order; only the last may be cut short. Nothing looser than that: a changed, added or missing letter anywhere else is found. */
function built(said: string, from: string[]): boolean { return !said || from.some((p, i) => p && (p.startsWith(said) || (said.startsWith(p) && built(said.slice(p.length), from.filter((_, k) => k !== i))))); }

/** Whether a line of ours is what the original says there; the names and numbers filled in, {so}, divide it into parts. Letters and digits are compared,
 *  not case or punctuation. That the whole of a line is there, and when it is said, is for each program's comparison (test/overworld.test.ts and its like). */
function wrong(id: string, [where, text]: Entry): string[] {
  const [program, rest] = where.split(':'), from = pieces(program, rest.split(' '), id), run = from.join(''), said = [squeeze(run), squeeze(run.replace(/\\x9D/g, ''))]; // with and without what it takes back
  return text.split(/\{\w+\}/).map(squeeze).filter((p) => p && !said.some((s) => s.includes(p)) && !built(p, from.map(squeeze)));
}
test('each line says what the original says where it says it', () => {
  let held = 0; const bad: string[] = [];
  for (const [id, e] of all) {
    // The museum's long texts are in no BASIC line but in the text store (data/text/messages.json): test/museum.test.ts holds them to it.
    if (id.startsWith('museum.message') || !e[0] || EDITED.has(id)) continue;
    held++; for (const p of wrong(id, e)) bad.push(`${id}: "${p}" is not at ${e[0]}`);
  }
  assert.deepEqual(bad, []); assert.ok(held > 150, `only ${held} lines were compared`);
});
test('and a line that is off by a word or a letter is noticed', () => {
  const holds: Entry = ['14E:8006 8007', 'The creatures are not in range.']; assert.deepEqual(wrong('x', holds), []);
  for (const text of ['The creatures are not in reach.', 'The creature are not in range.', 'The creatures are never in range.', 'Creatures are not in range.']) assert.equal(wrong('x', [holds[0], text]).length, 1, text);
});

test('style: curly quotes, one character for an ellipsis, no em-dash, nothing left unfilled', () => { for (const [id, [, text]] of all) { assert.doesNotMatch(text, /['"]|\.\.\.|—|  +$/, id); const said = Object.fromEntries([...text.matchAll(/\{(\w+)\}/g)].map((m) => [m[1], 'x'])); assert.doesNotMatch(words(id, said), /[{}]/); if (text.includes('{')) assert.throws(() => words(id), id); } });
