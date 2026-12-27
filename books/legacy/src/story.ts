// The people on whom the story turns, wherever they are met, and the ending. The original's programs 174 (the Guardians of the Scroll), 12E (the
// castle's side rooms), 131 (the ending) and the opening pages of 116.
// NOT PORTED YET. docs/port-map.md, "Story and ending". The Caretaker is the museum's own (museum.ts), because he is most of its program.
import type { Game } from './game.ts'; import type { Turn } from './turn.ts';
/** Behind a healer, for somebody who bears the mark [174]. Called by town.ts at 154:5490. */
export function* guardians(g: Game): Turn { g.say('common.notBuilt'); }
/** The castle's three side rooms [12E]. Called by castle.ts at 122:4010, by the tile spoken at: 210, 204, 211. */
export function* wizard(g: Game): Turn { g.say('common.notBuilt'); }
export function* baron(g: Game): Turn { g.say('common.notBuilt'); }
export function* casandra(g: Game): Turn { g.say('common.notBuilt'); }
/** The last pages [131]. Called by museum.ts at 13A:4455. It ends the game: `g.s.over = 'won'` and the event `won`. */
export function* ending(g: Game): Turn { g.say('common.notBuilt'); }
