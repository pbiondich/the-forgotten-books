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
export type Measure = 'hp' | 'food' | 'gold' | 'bank' | 'maxHp' | 'level' | 'strength' | 'agility' | 'endurance' | 'charm' | 'intelligence';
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
  | { e: 'struck'; at: number; with: number; spell: boolean; hit: boolean; amount: number; left: number } // the hero's blow. `with` is a weapon's kind, or a spell's item; `at` is -1 for a spell that met nobody
  | { e: 'slain'; at: number }
  | { e: 'attacked'; by: 'beast' | 'guard' | 'compendium' | 'warlord' | 'trap' | 'gas' | 'bandit'; blows: { at: number; amount: number }[]; total: number } // 0 is a miss. The change of `hp` follows
  | { e: 'arrives'; at: number; x: number; y: number } | { e: 'walks'; at: number; x: number; y: number } // guards and beasts in places with a map
  // places
  | { e: 'left'; place: Place } | { e: 'entered'; place: Place; which: number }
  // the museum. `case`: you look into a display, or away from it again; `second` is the other thing it can hold, the staff and not the knife, or the Compendium and not the bare pedestal
  | { e: 'plaque'; display: number; coin: number; closed: boolean; used: number } // read, before any coin is paid. `coin` is the item it takes, 0 for none; `used` is how often before, as the original counts it
  | { e: 'case'; display: number; open: boolean; second: boolean }
  | { e: 'light'; dim: boolean } // the light goes, or comes back
  | { e: 'altered'; cells: number[]; tiles?: number[] } // squares of the map here that are not what they were: see the visit's `changed`. The castle and the fortress also say what each becomes, because some change again before the turn is over (a door that slams, a jailer who lets himself in)
  // the dungeons. Squares in `altered` count through all eight levels: x + y * 16 + (level - 1) * 256
  | { e: 'floor'; floor: number; how: 'climb' | 'fall' } // another level of the same place, on the same square. Beasts go along where they stood, but for those that vanish
  | { e: 'sprung'; what: number } // a trap, by its number on the map when it is seen: 9 gas, 10 a hole, 11 slime, 12 a wire, 14 a chest. The harm follows as `attacked` by a trap
  | { e: 'opened'; what: number; holds: 'nothing' | 'trap' | 'gold' | 'arm' | 'item' | 'health'; kind: number } // a chest (14) or a box (15). `kind` is the weapon's or armour's, or the item's, else 0. What it gives follows
  | { e: 'vanished'; at: number } // a beast is no longer here, and was not killed
  | { e: 'spoiled'; what: 'weapon' | 'armor'; kind: number } // a beast has broken what you held, or eaten what you wore
  | { e: 'cast'; spell: number; worked: boolean } // a spell without a target, by its item; false if it was wasted or turned on you
  // the castle and the fortress, besides what they share with towns (`alarm`, `aimed`). Squares in `altered` count x + y * width of the floor the hero is on, and after `floor` that map begins afresh
  | { e: 'guise'; guise: 'none' | 'invisible' | 'uniform' } // how you look to them
  | { e: 'siren'; level: 0 | 1 | 2 } // the fortress's lights: not yet, yellow, red
  | { e: 'beyond'; tile: number } // what lies past the edge of the map is drawn otherwise from now on
  // the gaming houses, the schools and the Stones (src/contests/). What lies on the table at any moment is `table` in the state; these say what moves
  | { e: 'game'; game: 'blackjack' | 'flipflop' | 'stones' | 'stadium'; on: boolean } // you sit down, or get up again
  | { e: 'card'; to: 'hero' | 'dealer'; place: number; card: number | null } // 1 to 10, null for one that lies face down. The dealer's first is told again, in its place, when he turns it up
  | { e: 'ball'; way: number[]; bucket: number; red: boolean; wanted: number | null } // a ball of Flip-Flop fell: at each of the eight rows 1 to the right, 0 to the left. `wanted` is the bucket you named, null when the house only shows you
  | { e: 'dice'; hero: number[]; dealer: number[] | null } // the Stones as you see them: his are null until somebody challenges
  | { e: 'bid'; by: 'hero' | 'dealer'; count: number; value: number }
  | { e: 'challenge'; by: 'hero' | 'dealer'; count: number; value: number; there: number; won: boolean } // the bid, how many there really were, and whether it went your way
  | { e: 'wave'; level: number; wave: number; hits: number } // a wave of the stadium is over; `hits` in this session so far
  | { e: 'scene'; id: string } // the page may stop and show something: 'ambush', 'pegasus', 'warlord'... The names are listed in docs/port-map.md
  // towns
  | { e: 'roof'; house: number; off: boolean; cells: number[] } // a house opens before you or closes behind you: the squares are the map's (`changed`), and `altered` is not told as well
  | { e: 'alarm'; on: boolean } // the guards are after you, or no longer
  | { e: 'aimed'; way: 0 | 1 | 2 | 3; with: number; spell: boolean; range: number; away: number; met: 'guard' | 'merchant' | 'wall' | 'nothing' } // a blow, an arrow or a spell sets out, and what it comes to, so many squares off. What it does follows
  | { e: 'merchantSlain'; x: number; y: number } // the one who stood about there. `altered` follows with his squares
  | { e: 'counter'; at: string; name: string } // somebody serves you, or stands helpless while you rob: `at` as in src/town/counter.ts, `name` over the door, or empty
  | { e: 'won' };
