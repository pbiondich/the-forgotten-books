// Puts the page into any situation at once: a new hero's game, changed as asked, as a save the page then takes up. For looking at things that take long to reach.
import { Game } from '../../src/game.ts'; import { save } from '../../src/save.ts'; import type { State } from '../../src/state.ts';
export function text(change: (s: State, g: Game) => void, seed = 7): string { const g = Game.begin('Paul', seed); g.take(); change(g.s, g); return save(g); }
/** Rich, armed and well fed. */
export function able(s: State) { Object.assign(s.hero, { hp: 900, maxHp: 1000, food: 300, gold: 5000, level: 4, strength: 40, agility: 40, intelligence: 40 }); s.arms[0] = { kind: 5, quality: 3 }; s.arms[5] = { kind: 11, quality: 2 }; s.weapon = { slot: 0, kind: 5 }; s.armor = { slot: 5, kind: 11 }; s.items[11] = 1; s.items[3] = 4; s.items[24] = 9; s.items[25] = 9; s.items[28] = 2; s.items[26] = 2; s.items[2] = 1; }
export async function take(me: { js(c: string): Promise<unknown>; settle(): Promise<unknown> }, t: string) { await me.js(`window.take(${JSON.stringify(t)}).then(() => 1)`); return me.settle(); }
