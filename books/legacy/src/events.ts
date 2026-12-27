// What the game tells whoever is watching. The rules settle everything first, dice and all, and put down what happened in order; a page
// (or a test, or nobody) reads the list afterwards and shows it in its own time and manner.
//
// Two kinds of telling go side by side:
//   - what happened, as facts: a blow and what it did, gold gained, a place entered. A look that stages things uses these.
//   - the original's own words (`say`) and noises (`sound`, `tone`), as the original had them, in its order. A plain look needs only these.
// A `say` that puts in words what the facts beside it already show has `told: true`, so that a staged look may leave it out.
// Add a kind here when a module needs one; do not give two names to one thing.
import type { Place } from './state.ts';
import type { Said, WordId } from './words.ts';

/** What can go up and down. */
export type Measure = 'hp' | 'food' | 'gold' | 'maxHp' | 'level' | 'strength' | 'agility' | 'endurance' | 'charm' | 'intelligence';
export type Event =
  | { e: 'say'; id: WordId; with?: Said; text: string; told?: true }
  /** One of the original's effects, by its number (research/extraction/media/, sfx). `level` is the number some of them are played with. */
  | { e: 'sound'; id: number; level?: number }
  | { e: 'tone'; tone: [number, number, number, number] } // a note of the original's own making [SYS 50992]
  // the hero
  | { e: 'change'; what: Measure; by: number; now: number }
  | { e: 'packs' } // weapons, armour, items or what is in hand are not what they were
  | { e: 'moved'; x: number; y: number; how: 'step' | 'climb' | 'aboard' | 'ashore' | 'flight' | 'put' } // `put`: by the game, without walking
  | { e: 'turned'; facing: number } // indoors in the first person
  | { e: 'bump' } // a step that could not be taken
  | { e: 'fell'; how: 'died' | 'unconscious' } | { e: 'woke'; where: 'here' | 'museum' | 'jail' }
  // people and creatures. `at` is the place in the list the state keeps them in
  | { e: 'near'; count: number; from: number } // something not made out yet, on that side
  | { e: 'met'; kind: number; count: number; friendly: boolean; from: number | null }
  | { e: 'parted'; why: 'left' | 'avoided' | 'dealt' | 'refused' | 'asleep' } // nobody stands before you any more
  | { e: 'struck'; at: number; with: number; spell: boolean; hit: boolean; amount: number; left: number } // the hero's blow. `with` is a weapon's kind, or a spell's item
  | { e: 'slain'; at: number }
  | { e: 'attacked'; by: 'beast' | 'guard' | 'compendium' | 'warlord' | 'trap' | 'gas' | 'bandit'; blows: { at: number; amount: number }[]; total: number } // 0 is a miss. The change of `hp` follows
  | { e: 'arrives'; at: number; x: number; y: number } | { e: 'walks'; at: number; x: number; y: number } // guards and beasts in places with a map
  // places
  | { e: 'left'; place: Place } | { e: 'entered'; place: Place; which: number }
  // the museum. `case`: you look into a display, or away from it again; `second` is the other thing it can hold, the staff and not the knife, or the Compendium and not the bare pedestal
  | { e: 'plaque'; display: number; coin: number; closed: boolean; used: number } // read, before any coin is paid. `coin` is the item it takes, 0 for none; `used` is how often before, as the original counts it
  | { e: 'case'; display: number; open: boolean; second: boolean }
  | { e: 'light'; dim: boolean } // the light goes, or comes back
  | { e: 'altered'; cells: number[] } // squares of the map here that are not what they were: see the visit's `changed`
  // the gaming houses, the schools and the Stones (src/contests/). What lies on the table at any moment is `table` in the state; these say what moves
  | { e: 'game'; game: 'blackjack' | 'flipflop' | 'stones' | 'stadium'; on: boolean } // you sit down, or get up again
  | { e: 'card'; to: 'hero' | 'dealer'; place: number; card: number | null } // 1 to 10, null for one that lies face down. The dealer's first is told again, in its place, when he turns it up
  | { e: 'ball'; way: number[]; bucket: number; red: boolean; wanted: number | null } // a ball of Flip-Flop fell: at each of the eight rows 1 to the right, 0 to the left. `wanted` is the bucket you named, null when the house only shows you
  | { e: 'dice'; hero: number[]; dealer: number[] | null } // the Stones as you see them: his are null until somebody challenges
  | { e: 'bid'; by: 'hero' | 'dealer'; count: number; value: number }
  | { e: 'challenge'; by: 'hero' | 'dealer'; count: number; value: number; there: number; won: boolean } // the bid, how many there really were, and whether it went your way
  | { e: 'wave'; level: number; wave: number; hits: number } // a wave of the stadium is over; `hits` in this session so far
  | { e: 'scene'; id: string } // the page may stop and show something: 'ambush', 'pegasus', 'warlord'... The names are listed in docs/port-map.md
  | { e: 'won' };
