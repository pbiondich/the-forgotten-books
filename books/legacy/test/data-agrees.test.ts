// The rules and the data pack were made apart from each other, from the same original. Here they are held against one another.
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, globSync, readFileSync } from 'node:fs';
import { FIELDS, STORY } from './original/beside.ts'; import { newState } from '../src/state.ts';
const book = new URL('../', import.meta.url), json = (path: string) => JSON.parse(readFileSync(new URL(`data/${path}`, book), 'utf8'));

test('a new hero has every number of the original\'s, field by field', () => {
  const start = json('start.json'), s = newState('', 0), values = new Map<string, number>(start.variables.map((v: { name: string; value: number }) => [v.name, v.value])), arrays = new Map<string, number[]>(start.arrays.map((a: { name: string; values: number[] }) => [a.name, a.values]));
  const differ: string[] = [], same = (what: string, ours: unknown, theirs: unknown) => { if (JSON.stringify(ours) !== JSON.stringify(theirs)) differ.push(`${what}: ${JSON.stringify(ours)}, the original ${JSON.stringify(theirs)}`); };
  for (const [name, get] of FIELDS) if (/^[A-Z]+$/.test(name)) { assert.ok(values.has(name), name); same(name, get(s), values.get(name)); }
  for (const [n, get] of STORY) same(`ST%(${n})`, get(s), start['ST%'][n].value);
  for (const e of start['EX%'].slice(0, 16)) same(`EX%(${e.exhibit})`, s.story.exhibits[e.exhibit], e.value);
  same('PW%', s.arms.map((a) => a.kind), arrays.get('PW%')); same('PQ%', s.arms.map((a) => a.quality), arrays.get('PQ%')); same('PI%', s.items, arrays.get('PI%')); same('CC%', s.chests, arrays.get('CC%'));
  assert.deepEqual(differ, []);
});
test('the port map names only data files that are there', () => {
  const part = readFileSync(new URL('docs/port-map.md', book), 'utf8').split('## What each module reads')[1].split('\n## ')[0], named = [...part.matchAll(/`((?:data\/|maps\/|tables\/|text\/|listings\/)?[\w*/-]+\.(?:json|bas))`/g)].map((m) => m[1]); assert.ok(named.length > 30);
  assert.deepEqual(named.filter((f) => !globSync(f.endsWith('.bas') && !f.includes('/') ? `listings/${f}` : f, { cwd: new URL('data/', book).pathname }).length), []);
});
test('the game reads nothing outside its own book, and needs no Node', () => {
  const files = globSync('src/**/*.ts', { cwd: book.pathname }), bad: string[] = []; assert.ok(files.length > 20);
  for (const f of files) for (const [, from] of readFileSync(new URL(f, book), 'utf8').matchAll(/^(?:import|export)\b[^;]*?\bfrom '([^']+)'/gm)) { const to = new URL(from, new URL(f, book)); if (!from.startsWith('.') || !to.href.startsWith(book.href) || !existsSync(to)) bad.push(`${f}: ${from}`); }
  assert.deepEqual(bad, []);
});
