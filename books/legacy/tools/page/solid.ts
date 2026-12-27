// Looks at the solid world in a real Chrome: puts the hero somewhere and takes pictures, also some moments apart, so that flicker and jumps can be seen.
//   node --experimental-strip-types tools/page/solid.ts <folder> <what> [w h dpr]      what: museum, or a name in SHOTS; several with commas
import { hands, rest } from './hands.mjs'; import { able, take, text } from './scenes.ts'; import { town } from '../../src/town.ts'; import { MAP } from '../../src/pack/museum.ts'; import type { State } from '../../src/state.ts'; import type { Game } from '../../src/game.ts';
const [out = '/tmp/solid', what = 'museum', w = '1280', h = '800', dpr = '1'] = process.argv.slice(2), only = what.split(','), mobile = +w < 700 || +h < 500, m = await hands(out, { w: +w, h: +h, dpr: +dpr, mobile });
export const inTown = (which: number, more: (s: State) => void = () => {}) => text((s, g: Game) => { able(s); more(s); s.place = 'town'; const t = town.arrive(g, 'overworld', { which }); while (!t.next(false as never).done); });
export const outside = (x: number, y: number, more: (s: State) => void = () => {}) => text((s) => { able(s); s.place = 'overworld'; s.road.x = x; s.road.y = y; more(s); });
export const museum = (x: number, y: number, facing: number, more: (s: State) => void = () => {}) => text((s) => { s.story.exhibits[15] = 2; s.museum.changed = {}; Object.assign(s.museum, { x, y, facing, here: MAP[x + y * 24] }); more(s); });
const see = async (name: string, wait = 900) => { await rest(wait); await m.shot(name); };
const SHOTS: Record<string, () => Promise<void>> = {
  async start() { await take(m, text(() => {})); await see('start'); },
  async corridor() { await take(m, museum(7, 5, 3)); await see('corridor'); await take(m, museum(6, 14, 2)); await see('blue'); await take(m, museum(20, 1, 1)); await see('long'); },
  async case() { await take(m, museum(8, 5, 0)); await see('artifact'); await take(m, museum(12, 7, 3)); await see('thornberry'); await m.key('x'); await rest(500); await m.settle(); await see('asked'); },
  async out() { await take(m, outside(177, 109)); await see('out', 1500); await take(m, outside(160, 98)); await see('desert', 1500); await take(m, outside(182, 118, (s) => { s.road.aboard = true; })); await see('sea', 1500); await take(m, outside(120, 100)); await see('west', 1500); },
  async town() { await take(m, inTown(5)); await see('town', 2500); for (const [x, y] of [[15, 16], [15, 12], [58, 25], [58, 30], [28, 19], [40, 33]]) { await take(m, inTown(5)); await m.js(`(() => { const t = page.game.s.town; t.x = ${x}; t.y = ${y}; page.seen.all(page.game.s); })()`); await see(`t${x}-${y}`, 1200); } },
  async door() { await take(m, museum(12, 28, 0)); await see('door'); },
  async walk() { await take(m, museum(11, 5, 3)); await rest(800); await m.down('ArrowUp'); for (let i = 0; i < 6; i++) { await rest(60); await m.shot('walk'); } await m.up('ArrowUp'); await rest(600); await m.down('ArrowRight'); for (let i = 0; i < 4; i++) { await rest(50); await m.shot('turn'); } await m.up('ArrowRight'); },
};
for (const k of only) { const t0 = Date.now(); if (SHOTS[k]) await SHOTS[k](); else { const v = k.match(/^m(\d+)-(\d+)-(\d)$/), o = k.match(/^o(\d+)-(\d+)$/); if (o) { await take(m, outside(+o[1], +o[2])); await see(k, 1500); } if (v) { await take(m, museum(+v[1], +v[2], +v[3])); await see(k); } } console.log(k, Date.now() - t0, 'ms', JSON.stringify(await m.js('page.solid?.told()'))); }
await m.close();
