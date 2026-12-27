// Blackjack, in six towns. The original's program 16D, "GMB 1".
// NOT PORTED YET. docs/port-map.md, "Contests".
import type { Game } from '../game.ts'; import type { Turn } from '../turn.ts';
/** Play until the hero leaves. True if the house has closed because the hero won too much: then the town's guards come. */
export function* blackjack(g: Game): Turn<boolean> { g.say('common.notBuilt'); return false; }
