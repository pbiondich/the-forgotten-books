// The people on whom the story turns, wherever they are met, and the ending. The original's programs 174 (the Guardians of the Scroll), 12E (the
// castle's side rooms) and 131 (the ending); the opening pages of 116 are words only, OPENING in words/story.ts. The Caretaker is the museum's own
// (museum.ts), because he is most of its program. Read this beside data/listings/174-guardians.bas, 12E-castle-people.bas and 131-ending.bas.
// test/story.test.ts plays them here and in those lines.
import type { Game } from './game.ts';
import { EXHIBIT, ITEM } from './state.ts';
import type { Turn } from './turn.ts';
import type { WordId } from './words.ts';

/** Behind a healer, for somebody who bears the mark [174]. Called by town.ts at 154:5490, which has seen to it that he is the right one. */
export function* guardians(g: Game): Turn {
  const s = g.s, y = s.story; g.tell({ e: 'scene', id: 'guardians' }); g.sound(36);
  if (y.guardians === 1) { // 300-392
    for (const id of ['welcome', 'devoted', 'fourJewels', 'rubyCoin'] as const) g.say(`story.${id}`); g.give(ITEM.rubyCoin, 1 - s.items[ITEM.rubyCoin]); y.guardians = 2;
  } else if (y.guardians === 2 && s.items[ITEM.guardJewel] === 4) { // 500-550
    for (const id of ['located', 'inFortress', 'beCareful'] as const) g.say(`story.${id}`); y.guardians = 3;
  } else { g.say('story.congratulations'); g.say(s.items[ITEM.compendium] > 0 ? 'story.takeToMuseum' : 'story.safeAgain'); } // 240-250
}

const PRICE = 2500;
/** The wizard of potions, once in a game: the lesser of agility and endurance becomes 36 and the other goes up by 5. [12E:180-270] Called by castle.ts at 122:4010, like the two below, by the tile
 *  spoken at: 210, 204, 211. */
export function* wizard(g: Game): Turn {
  const s = g.s, h = s.hero; g.tell({ e: 'scene', id: 'wizard' }); g.sound(39); g.say('story.meetWizard'); g.sound(39); if (s.story.potion) return g.say('story.noMore');
  if (!(yield* g.yes('story.wizardOffer'))) return g.say('story.maybeLater'); if (h.gold < PRICE) return g.say('story.noGold'); g.change('gold', -PRICE); s.story.potion = true;
  const nimble = h.agility <= h.endurance; g.put(nimble ? 'agility' : 'endurance', 36); g.change(nimble ? 'endurance' : 'agility', 5); g.say('story.checkAttributes'); g.sound(39); // it becomes 36, also if it was more
}
/** The dying Baron, who marks somebody strong enough for the Guardians. [12E:280-320] Asked again he marks you again, and the Guardians begin once more with their coin; kept. But not when the fortress has
 *  fallen: then the original would open the way for the bandits again, against Paul's decision that nobody is robbed of a Compendium he has won back (docs/OPEN.md). */
export function* baron(g: Game): Turn {
  const s = g.s; g.tell({ e: 'scene', id: 'baron' }); if (s.hero.strength <= 25) return g.say('story.notStrongEnough');
  g.say('story.lastHope'); g.say('story.secretMark'); if (s.story.guardians < 4) s.story.guardians = 1; g.say('story.markOnArm');
}
/** Casandra, once in a game: gold or charm, and a word about the way down. [12E:330-436] */
export function* casandra(g: Game): Turn {
  const s = g.s, y = s.story; g.tell({ e: 'scene', id: 'casandra' }); g.say('story.casandra'); g.sound(39); if (y.casandra) return g.say('story.beGone');
  const gold = !(yield* g.pick('story.magicalRoom', undefined, [{ id: 0, label: g.text('story.gold') }, { id: 1, label: g.text('story.charm') }], 0)); g.sound(39);
  if (gold) { g.change('gold', 5000); g.say('story.gold5000'); } else { g.change('charm', 15); g.say('story.charm15'); } g.sound(36); y.casandra = true;
  if (!s.items[ITEM.tulip] && !y.learned[EXHIBIT.fountain]) g.say('story.passageways');
}

/** What the ending shows and says, page by page: the picture there is from this page on, 1 to 5, or 0 for the one that is there. 200-210, 1000-1103 */
const PAGES = [0, 2, 0, 3, 0, 4, 0, 5, 0, 0] as const;
/** The eight notes under the fourth picture come in as [SYS Q3] with 201, and 202 after a long wait. 204-206 */
const NOTES = [935, 935, 407, 108, 108, 108, 435, 435];
/** The last pages [131]. Called by museum.ts at 13A:4455. It ends the game. The original goes round for ever with its five pictures and the credits; the page may do the same. */
export function* ending(g: Game): Turn {
  const picture = (n: number) => g.tell({ e: 'scene', id: `ending${n}` }), name = { name: g.s.name }; g.tell({ e: 'scene', id: 'ending' }); g.say('story.againstOdds'); g.sound(11); picture(1);
  PAGES.forEach((n, i) => { if (n) turnTo(g, n, picture); g.say(`story.ending${i + 1}` as WordId, name); });
  g.say('story.credits1'); g.say('story.ending11'); g.say('story.credits2'); g.say('story.credits3'); g.s.over = 'won'; g.tell({ e: 'won' });
}
function turnTo(g: Game, n: number, picture: (n: number) => void) { if (n === 4) { for (const wait of NOTES) g.tone(wait > 250 ? 202 : 201, 25, 2, 5); g.sound(12); } picture(n); }
