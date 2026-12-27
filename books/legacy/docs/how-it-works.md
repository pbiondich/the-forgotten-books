# How the game works

The working notes for The Book of the Ancients: what each file does, what comes from the 1987 original and what is invented. Setting up is in [AGENTS.md](../AGENTS.md), the plan for what is not ported yet in [port-map.md](port-map.md), doubts and calls in [OPEN.md](OPEN.md).

The original is Legacy of the Ancients (John and Charles Dougherty, Quest Software for Electronic Arts, 1987) for the Commodore 64: eighteen BASIC programs that load one another, and the machine code they call. All of it was recovered into `research/extraction/`. Where the cartridge and the disk release differ in a rule, Paul has chosen, five times (`research/extraction/legacy-rule-decisions.json`).

**State of things.** The state, dice, events, questions, saving and the shared rules are done, and so are the open country and the museum with everything in them. The other places stand in for themselves: the hero can go in and come out. There is no page.

## What each file does

- `src/state.ts` is everything a game is, as plain data, with the original's variable named beside each field, and `newState`, a new hero exactly as the original starts one.
- `src/dice.ts` is the one source of chance. Where the dice stand is part of the state, so the same calls always make the same game.
- `src/events.ts` lists what the game can tell: facts for a look that stages things, and the original's own words and noises in its own order for one that does not. The rules settle a whole turn first; what happened is read afterwards. That is what lets a fight be staged after the dice are thrown.
- `src/turn.ts` is how the game asks. A turn is a generator that stops at a question and goes on with the answer. `src/game.ts` runs it, and has what all places share: telling, asking, changing the hero, going elsewhere.
- `src/save.ts` turns a game into text and back, at any moment. In the middle of a question the save holds the state from before the turn and the answers so far, and the turn is played again.
- `src/rules.ts` is the original's arithmetic: fights in the open, in towns, in the castle and below; prices; levels; what the shops have. Pure functions.
- `src/land.ts` is what lies on each square of the three lands and whether and how dearly it can be crossed. `src/guards.ts` is the same for towns, the castle and the fortress, and how guards come after you.
- `src/overworld.ts` is the open country: walking, rafts, storms, Pegasus, creatures and strangers, the ambush, and dying, which always ends there. It is the model for the other places.
- `src/museum.ts` is the Galactic Museum: walking with a facing, the sixteen displays, the Caretaker and the ladder of levels. `src/pack/museum.ts` is its map.
- `src/town.ts`, `castle.ts`, `dungeon.ts`, `story.ts` and `contests/` are to be ported. `src/places.ts` says which plays which place; `src/not-yet.ts` stands in.
- `src/words.ts` and `src/words/` hold every line the game says, each with the place in the original it comes from.
- `src/pack.ts` is what the rules need of the original's tables. `src/pack-from-data.ts` makes it from `data/`.

## Original

- Every number, chance and order of throws in `rules.ts`, `land.ts`, `guards.ts`, `overworld.ts` and `museum.ts`, including the slips. The ones a player can notice are listed in [OPEN.md](OPEN.md).
- The words, apart from capitals and quotation marks.
- That the Compendium is stolen in an ambush, whatever you do; that death costs weapons, herbs, spells and most armour, but not the level, the bank or the story; that the museum's coins on offer are settled each time you go into a place; that the clock is pushed forward or held back at each door to keep the shops in step with the story.

## Invented, or different on purpose

- A game can be saved at any moment and comes back exactly as it was. The original saved from its main loop, and put guards, creatures and doors back to their beginnings on loading.
- Looking at what you carry, saving and the speed of the game are the page's and cost no turn. In the original they gave whoever stood before you a blow.
- Time does not pass by itself in the rules. The original passed your turn when nothing had been pressed for a while. A page may call `pass()` for that, or not.
- The dice are better than the original's: evenly spread, and every game can be played again. The odds are the same.
- `resume`, `take`, answers given along with a call, and the checks on them exist only here.

## How it is tested

- `test/original/basic.ts` runs the original's BASIC and `test/original/cpu.ts` its machine code. `beside.ts` (with a class for each program: `road.ts`) plays one turn in the original's lines and one in the port, from the same state, on the same dice, with the same answers, and compares every variable, every word, every sound and the number of throws.
- `test/overworld.test.ts` does that from thousands of made-up states, and for every way of arriving. `test/rules.test.ts` holds each formula against the very lines it came from; `test/land.test.ts` and `test/guards.test.ts` hold steps, storms, rafts, blows and guards against the machine code, on the original's own maps.
- `test/museum.test.ts` does the same for the museum: single turns from made-up states, every way of coming in, and whole visits in which the original's program runs on from turn to turn with everything its variables were left at. Then a bot climbs the whole ladder, from a new hero to the medal, with the rest of the world played by a stand-in that does its deeds.
- Where Paul had a slip of the original mended, the line as he wants it stands in `MENDED` in `basic.ts`, and the port is compared with that.
- `test/bot.ts` plays by the same calls a person has. `test/game.test.ts` lets it walk to all eleven towns of Tarmalon through its deaths, sail to the castle, and play a game that is saved and loaded after every call.
- `test/data-agrees.test.ts` holds a new hero against the data pack, which other hands made, and sees that `src/` reads nothing outside this book. `test/data.test.mjs` checks the data itself.
- `test/port-map.test.ts` fails if a line of the original's BASIC or one of its machine calls has no place in the plan.

## The museum, for whoever draws it

- `museum.x`, `y`, `facing` is where the hero stands; the map is `src/pack/museum.ts` with `museum.changed` over it (square x + 24y), and what the numbers mean is in `data/maps/meanings.json`. Read both on `entered`; it is also told when the hero gets up from a game of Stones.
- `moved`, `turned` and `bump` are the steps. A step back is `moved` without `turned`. `altered` names squares that changed: the two inner doors (4, 1) and (12, 13), the wall by the welcome (3, 10), and the way south through the case of the lost displays (3 to 9, 15 and 6, 16).
- `light` says when it gets dark and when it is light again. It is a state of the eye and not of a square: ahead into the dark it changes as you turn to face it at its edge.
- `plaque` is the sign on a case, before a coin is paid. `case` with `open` is looking in; `second` picks the other picture of display 0 (the Compendium in it) and 1 (the staff). It closes at the next look round, and only then does the Caretaker stop listening: `speak` reaches him while case 14 is open.
- The long texts come a page to a `say`. The id gives the record and page (`museum.message37_2`), and `data/text/messages.json` has the original's pauses and colours for it under `marked`.
- Scenes: `caretaker`, `level`, `compendiumHome`, `medal`.
