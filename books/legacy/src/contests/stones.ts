// Stones of Wisdom: bidding on dice against a dealer, in the museum's display. The original's program 177, "STDRV".
// NOT PORTED YET. docs/port-map.md, "Contests".
import type { Game } from '../game.ts'; import type { Turn } from '../turn.ts';
/** Play until the hero leaves. It is won and lost in intelligence. */
export function* stones(g: Game): Turn { g.say('common.notBuilt'); }
