// Flip-Flop: a ball, thirty-two bumpers that turn by themselves, six buckets. The original's program 16F, "GMB 2", and its machine code in file 171.
// NOT PORTED YET. docs/port-map.md, "Contests".
import type { Game } from '../game.ts'; import type { Turn } from '../turn.ts';
/** Play until the hero leaves. True if the house has closed because the hero won too much: then the town's guards come. */
export function* flipflop(g: Game): Turn<boolean> { g.say('common.notBuilt'); return false; }
