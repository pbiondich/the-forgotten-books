// Every line of the game against the original's, word for word, until Paul has edited it.
import test from 'node:test'; import assert from 'node:assert/strict';
import { WORDS, words, type Entry, type WordId } from '../src/words.ts'; import { listing } from './original/basic.ts'; import { squeeze } from './original/beside.ts';

/** Lines Paul has edited, or that are ours: they need not match. A line that is ours has '' for where it comes from. */
const EDITED = new Set<string>([]);
const all = Object.entries(WORDS).flatMap(([m, book]) => Object.entries(book as Record<string, Entry>).map(([k, e]) => [`${m}.${k}` as WordId, e] as const));

test('each line says what the original says where it says it', () => {
  for (const [id, [where, text]] of all) {
    if (!where || EDITED.has(id)) continue; const [program, rest] = where.split(':'), source = listing(program), lines = rest.split(' ').map((n) => { const l = source.get(+n); assert.ok(l, `${id}: no line ${where}`); return l!; });
    const all = lines.map((l) => [...l.matchAll(/"([^"]*)"?/g)].map((m) => m[1]).join('')).join(''), said = squeeze(all) + squeeze(all.replace(/\\x9D/g, '')); // with and without what it takes back for (const part of text.split(/\{\w+\}/)) { const p = squeeze(part); if (p.length > 1) assert.ok(said.includes(p) || inOrder(p, said) || part.split(' ').every((w) => said.includes(squeeze(w).replace(/S$/, ''))), `${id}: "${part}" is not at ${where}`); }
  }
});
/** The original builds some lines out of pieces ("IS" or "ARE", an S or none), so the letters may have others between them, or a short word come from
 *  an earlier piece. test/overworld.test.ts compares the finished lines, letter for letter. */
function inOrder(p: string, said: string) { let i = 0; for (const c of said) if (c === p[i]) i++; return i === p.length; }

test('style: curly quotes, one character for an ellipsis, no em-dash, nothing left unfilled', () => { for (const [id, [, text]] of all) { assert.doesNotMatch(text, /['"]|\.\.\.|—|  +$/, id); const said = Object.fromEntries([...text.matchAll(/\{(\w+)\}/g)].map((m) => [m[1], 'x'])); assert.doesNotMatch(words(id, said), /[{}]/); if (text.includes('{')) assert.throws(() => words(id), id); } });
