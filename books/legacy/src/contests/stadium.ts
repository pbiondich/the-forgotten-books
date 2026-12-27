// The training schools: blocking firebolts for endurance, shooting them for agility. The original's program 172, "STADEF", and its machine code in file 173.
// NOT PORTED YET. docs/port-map.md, "Contests".
import type { Game } from '../game.ts'; import type { Turn } from '../turn.ts';
/** Train until the hero leaves; the town has asked the first time and checked for 50 gold, and this takes it. */
export function* stadium(g: Game, with_: 'armor' | 'weapon'): Turn { void with_; g.say('common.notBuilt'); }
