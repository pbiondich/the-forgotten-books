# How the game works

The working notes for The Book of the Ancients: what each file does, what comes from the 1987 original and what is invented. Setting up is in [AGENTS.md](../AGENTS.md), the plan for what is not ported yet in [port-map.md](port-map.md), doubts and calls in [OPEN.md](OPEN.md).

The original is Legacy of the Ancients (John and Charles Dougherty, Quest Software for Electronic Arts, 1987) for the Commodore 64: eighteen BASIC programs that load one another, and the machine code they call. All of it was recovered into `research/extraction/`. Where the cartridge and the disk release differ in a rule, Paul has chosen, five times (`research/extraction/legacy-rule-decisions.json`).

**State of things.** The state, dice, events, questions, saving and the shared rules are done, and so are the open country, the museum and the three dungeons with everything in them, the twelve towns, the four contests, the people of the story and the ending. The castle and the fortress are done too, so a whole game can be played with nothing stood in. The page is in [page.md](page.md).

## What each file does

- `src/state.ts` is everything a game is, as plain data, with the original's variable named beside each field, and `newState`, a new hero exactly as the original starts one.
- `src/dice.ts` is the one source of chance, and `src/commodore.ts` the two generators of the Commodore behind it ("How chance works", below). Where all dice stand is part of the state, so the same calls always make the same game.
- `src/events.ts` lists what the game can tell: facts for a look that stages things, and the original's own words and noises in its own order for one that does not. The rules settle a whole turn first; what happened is read afterwards. That is what lets a fight be staged after the dice are thrown.
- `src/turn.ts` is how the game asks. A turn is a generator that stops at a question and goes on with the answer. `src/game.ts` runs it, and has what all places share: telling, asking, changing the hero, going elsewhere.
- `src/save.ts` turns a game into text and back, at any moment. In the middle of a question the save holds the state from before the turn and the answers so far, and the turn is played again.
- `src/rules.ts` is the original's arithmetic: fights in the open, in towns, in the castle and below; prices; levels; what the shops have. Pure functions.
- `src/land.ts` is what lies on each square of the three lands and whether and how dearly it can be crossed. `src/guards.ts` is the same for towns, the castle and the fortress, and how guards come after you.
- `src/overworld.ts` is the open country: walking, rafts, storms, Pegasus, creatures and strangers, the ambush, and dying, which always ends there. It is the model for the other places.
- `src/museum.ts` is the Galactic Museum: walking with a facing, the sixteen displays, the Caretaker and the ladder of levels. `src/pack/museum.ts` is its map.
- `src/dungeon.ts` is the three dungeons: walking, hidden things, ladders and falls, chests, the beasts and the magic of the deep. `src/pack/dungeon.ts` is their maps and the beasts' names.
- `src/town.ts` is the twelve towns: a turn, walking, doors, guards and their blows, fighting, who answers when you speak, robbing, jail. What is said and sold at the counters is in `src/town/`: `shops.ts` (food and letters, arms, magic, rafts, the healer, the fortune teller), `buyback.ts` (selling, haggling), `money.ts` (bank and lender), `counter.ts` (what all of them share, and the merchant with a museum coin). `src/town/ground.ts` is the map while you are in it, with the houses whose roofs come off. `src/pack/town.ts` has the towns as the original's files have them.
- `src/castle.ts` is Kelfor Castle and the Warlord's fortress, two floors each: walking, doors and keys, chests, traps, guards and disguise, the jail, the Warlord and the Compendium. `src/pack/castle.ts` is their floors, with everybody's post and the places of the chests.
- `src/contests/` has Blackjack, Flip-Flop, Stones of Wisdom and the stadium of the training schools; they are turns inside a turn, called by a town or the museum. Every throw they make goes through `src/contests/chance.ts`, which gives them even dice of their own. `src/pack/contests.ts` is their numbers. `src/story.ts` is the Guardians, the castle's three side rooms and the ending.
- `src/places.ts` says which plays which place.
- `src/words.ts` and `src/words/` hold every line the game says, each with the place in the original it comes from.
- `src/pack.ts` is what the rules need of the original's tables. `src/pack-from-data.ts` makes it from `data/`.

## What a page needs in a town

- On `entered` with a town, everything is in `g.s.town`: where you stand, the guards (`guards`, by number; 255, 255 is nobody), whether they are after you. The map is `tileOf(visit, x, y)` in `src/town/ground.ts`, the roofs that are off `lifted`, and the house a square belongs to is in `TOWNS[id].houses` (`src/pack/town.ts`). From then on the events say every change; `test/town-life.test.ts` follows whole visits by them alone.
- `roof` when a house opens or closes, with its number and squares: the original's roofs that lift. `walks` for each guard who takes a step, `aimed` for a blow, an arrow or a spell with its direction and how far it goes, then `struck` and `slain`, or `merchantSlain` with `altered`. `attacked` comes once for every guard who strikes, with his number in `blows`. `alarm` when they begin to be after you and when it is over.
- `counter` when somebody serves you (or is robbed), with who it is and the name over the door. The shop's list comes as the choices of the question that follows, with prices.
- `scene` `jail`, with `fell`, `moved` (`put`) and `woke` (`jail`) around it.

## Original

- Every number, chance and order of throws in `rules.ts`, `land.ts`, `guards.ts`, `overworld.ts`, `museum.ts`, `town.ts`, `town/`, `contests/` and `story.ts`, including the slips. The ones a player can notice are listed in [OPEN.md](OPEN.md).
- The words, apart from capitals and quotation marks.
- That the Compendium is stolen in an ambush, whatever you do; that death costs weapons, herbs, spells and most armour, but not the level, the bank or the story; that the museum's coins on offer are settled each time you go into a place; that the clock is pushed forward or held back at each door to keep the shops in step with the story.

## Invented, or different on purpose

- A game can be saved at any moment and comes back exactly as it was. The original saved from its main loop, and put guards, creatures and doors back to their beginnings on loading.
- Looking at what you carry, saving and the speed of the game are the page's and cost no turn. In the original they gave whoever stood before you a blow.
- Time does not pass by itself in the rules. The original passed your turn when nothing had been pressed for a while. A page may call `pass()` for that, or not.
- The gaming houses have even dice (Paul's decision). Everywhere else the numbers are the Commodore's, but a new game begins them from true chance and not from the time since the machine was switched on, and a game can be played again exactly.
- Going to jail ends the count to being found out for a killing. In the original it went on, and there was no way out of the jail any more ([OPEN.md](OPEN.md), call 24).
- How long the house at Flip-Flop waits, in sixtieths of a second. The original waits in BASIC loops; the number of loops is its own, the time each takes is reckoned (`LOOP` and `LOOK` in `contests/flipflop.ts`).
- `table` in the state: what the original had on the screen while a game was going on.
- `resume`, `take`, answers given along with a call, and the checks on them exist only here.

## How chance works

There are three sources, all in the state.

- **`g.dice.rnd()` is BASIC's RND(1)**, bit for bit: the ROM's multiplication (with its slip over bytes that are 0), addition and turning round of the four bytes. Every 1987 game of this book drew these numbers. `rndZero(g.dice)` is RND(0).
- **`byte(g.dice, carry)` is the machine code's**, from $03A6: which side a guard goes round by, and what is off a town's shelves. The carry of the processor has a part in the number, so a routine that asks says what it is there. `restart(g.dice)` is $0396, where the original begins it again from the clock.
- **`g.fair` are even dice**, for the four contests only, through `src/contests/chance.ts`. They are `dice` in the state; the other two are `commodore`.

A new hero gets all of them from one number, `Game.begin(name)`, which is true chance if none is given. Afterwards nothing is begun from outside: where the original looks at its clock, the reading is thrown from dice of its own in the state (`commodore.clock`), because on the real machine it hung on how long the player had taken.

**Kept of the original:** the sequences themselves, with their patterns; the few hundred numbers after which the machine code's come round; the 256 looks of a town; RND's loop of 724. BASIC's is begun with RND(-TI), as the original did, TI being any sixtieth of a second of a day, so every sequence here could have come up there. **Not kept:** that a game began the same if the same was done in the same time after switching on; that waiting, and in the castle the moving tiles, moved things along; and that loading a saved game began RND anew.

`test/commodore.test.ts` holds RND to what the ROM's own code made of the same seeds (`test/original/rnd.json`; the ROM is not here) and the other to the original's code, run on the tests' own processor.

## How it is tested

- `test/original/basic.ts` runs the original's BASIC and `test/original/cpu.ts` its machine code. `beside.ts` (with a class for each program: `road.ts`) plays one turn in the original's lines and one in the port, from the same state, on the same dice, with the same answers, and compares every variable, every word, every sound and the number of throws.
- `test/overworld.test.ts` does that from thousands of made-up states, and for every way of arriving. `test/rules.test.ts` holds each formula against the very lines it came from; `test/land.test.ts` and `test/guards.test.ts` hold steps, storms, rafts, blows and guards against the machine code, on the original's own maps.
- `test/museum.test.ts` does the same for the museum: single turns from made-up states, every way of coming in, and whole visits in which the original's program runs on from turn to turn with everything its variables were left at. Then a bot climbs the whole ladder, from a new hero to the medal, with the rest of the world played by a stand-in that does its deeds.
- `test/town.test.ts` does the same for the towns: single turns from anywhere in any town, arrivals, haggling, and whole visits in which the original keeps its own memory from turn to turn. There the original's machine code itself does the walking, the guards, the houses and the shelves (`test/original/town.ts`), so map and houses are compared byte for byte. `test/town-map.test.ts` holds the maps, roofs and shelves against its files and routines. `test/town-life.test.ts` is towns as part of a whole game.
- `test/contests.test.ts` plays whole visits to each of the four games in the port and in the original's lines, and runs the two machines, the board of Flip-Flop and the stadium, beside the machine code itself, tick by tick and beat by beat. `test/story.test.ts` does the same for the people of the story, and holds the ending to the original's own pages.
- `test/whole-game.test.ts` plays from a new hero to the last page, by the real rules everywhere. `test/campaign.ts` is the bot that knows the story, on top of `bot.ts` (the open country, the museum, the dungeons), `town-bot.ts` (the streets), `castle-bot.ts` (the castle and the fortress) and `contest-player.ts` (the tables). `npm run play -- whole` tells how such a game went: some 26,000 to 40,000 calls and answers, about ten seconds.
- Where Paul had a slip of the original mended, the line as he wants it stands in `MENDED` in `basic.ts`, and the port is compared with that.
- `test/dungeon.test.ts` does it for the dungeons, and there the beasts are moved by the original's own machine code on its own map, for every turn that is compared. Whole visits are played on both sides on all twenty-four levels.
- `test/castle.test.ts` does it for the castle and the fortress, with walking, guards, blows, doors and chests moved by the original's machine code in its own memory (`test/original/castle.ts`): single turns, whole visits, every chest from every square beside it, every lock with every key. The castle's side rooms are played in it by program 12E. Where Paul closed a trap, tests there show the original's course, the line as he wants it and ours.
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

## The dungeons, for whoever draws them

- `dungeon.level`, `x`, `y`, `facing` is where the hero stands; the map is `MAPS[id - 1]` in `src/pack/dungeon.ts` with `dungeon.changed` over it (square x + 16y + 256(level - 1)). 0 is open and 255 a wall, 9 to 15 are things to be seen. **1 to 7 are hidden: a page must draw nothing there**, and no map may give them away. Edges meet: a step off one side comes in at the other.
- `moved`, `turned`, `bump` and `altered` mean what they mean in the museum, so one first-person view serves both. `floor` is another level on the same square, by `climb` or by `fall`; the square there has just become the other end of the way (`altered`).
- `sprung` names the trap, `attacked` by `trap` what it took. In plain sight a trap does nothing: you may walk over it.
- `arrives`, `walks`, `slain` and `vanished` keep a list of beasts true, by their place in `dungeon.beasts` (kind, hit points and `side` are there). A beast whose square on this level is a wall is in the rock: do not draw it, it cannot be struck and does not strike until it has stepped out.
- `attacked` by `beast` comes once for each beast, in the order in which they strike, with its words beside it. The words name a beast only if you face it; `beasts[at].side` (1 north to 4 west) says where it is.
- `struck` with `at` -1 is a spell that met nobody. `cast` is a spell without a target: Befuddle, Psycho Strength, Kill Flash. `dungeon.confused`, `befuddled` and `strong` say how long each goes on; while `befuddled` is above 0 whatever is called for is lost.
- `opened` says what a chest or box holds before it is given. `spoiled` is a weapon broken or armour eaten. Scene: `prize`.
- There is no darkness here, no lamp and no map to look at: the original has none. The compass only puts the direction into the words of a step. A page that shows a compass rose should do so only for somebody who carries one.

## The castle and the fortress, for whoever draws them

- `castle.floor`, `x`, `y` is where the hero stands, on two squares by two as in a town, with (x, y) the top left one; `tileOf(state, x, y)` in `src/castle.ts` says what a square is now (`castle.changed` over the floors in `src/pack/castle.ts`), and `data/maps/meanings.json` how each number is drawn. `place` says whether it is the castle or the fortress. There are no roofs. Numbers from 192 on are drawn as the floor or the wall around them, and no page may give the secret ones away: 245 to 249 look like wall and can be walked through, and 200, 202, 204, 205 and 255 are traps and ways.
- The same top-down view serves as for towns: `moved`, `bump`, `walks`, `slain`, `alarm`, `aimed`, `struck`, `attacked` by `guard`, `altered` (here x + width y of the floor he is on, with `tiles` for what each square becomes, since the doors of the trap room and of the jail change more than once in a turn) mean the same. `guards[at]` is who.
- `floor` begins another floor: everybody is at his post in the pack again and nothing is changed, but for the chests in `chests` that are below 0, which stand open. Then come `moved` and what else happens there.
- `arrives` sets somebody down (only the Warlord, always number 0 in the list) and `vanished` takes him off. The jailer is number 18 on the fortress's first floor.
- `guise` is how the hero looks: `invisible` after the magic seeds, `uniform` in the yellow guard's armour. Both end when he strikes a guard, the first also when he opens a chest.
- `siren` is the fortress's lights, yellow and then red, and none again once the Warlord is dead. `beyond` is what lies past the edge of the map: 104 round the castle, 191 on its private level, 75, the sea, round the fortress; two squares near its gas rooms and in its lower halls change it. `castle.beyond` has it for a page that begins in the middle.
- `opened` with 14 is a chest, with 15 the box with the armour. `altered` turns 153 to 158 into 159 to 164: a chest is three squares wide and two high.
- `attacked` by `gas`, `compendium` and `warlord` need nobody near. While the Warlord fights (`castle.warlord` not 0) every blow that lands on anybody is his: `struck` gives his hit points as `left`.
- Scenes, with their facts and words after them: `gasTrap`, `trapRoom` (then `fell` unconscious and `woke` in jail, without any weapon or armour), `tunnel` (199 squares, told one by one as `moved` by `put`), `jailer`, `warlord` (he walks in, talks and walks off with the scroll; the hit points are 28 after it), `warlordFights`, `warlordFalls`, `explosion`.
- Time does not pass and nobody gets hungry in here.

## The contests and the ending, for whoever draws them

- While a game goes on, `table` in the state says what lies on it, as the player may see it: after loading a game in the middle of a hand it is there, though the events are not. `game` says that you sit down and get up.
- **What each asks of the player.** Blackjack asks for judgement only. Stones asks for reckoning and bluff: how likely is it that there are so many of a value under his hand and yours. Flip-Flop asks for reading: every bumper shows which way it will send the ball, and whoever follows the line from the top knows where a ball dropped now would land; but three to seven of the thirty-two turn over while it falls, and there are seven seconds at first and four in the end to choose. So the bumpers must be plain to read at a glance, and to be seen turning. The stadium asks for quickness: in armour, to face the bolt that arrives at the moment it arrives; with a bow, to face it and shoot in time, with two arrows in the air at most. A bolt is on its way for a second and a half at first and under one in the end.
- **Blackjack.** `card` puts a card in a place; null lies face down, and the dealer's first is told again when he turns it up. No card has a suit. `contests.total` comes as a question (hit or stay) or, when there is nothing to choose, as a line.
- **Flip-Flop.** Show `boardOf(question)`. The bumpers are numbered by rows of 1, 2, 3, 4, 5, 6, 5 and 6; the seventh row stands between two walls. The buckets under the twelve slots are 6, 5, 4, 3, 2, 1, 1, 2, 3, 4, 5, 6, white and red by turns. `ball` tells the way it went, and `SEEN_AT_ROW` and `SEEN_DOWN` in `src/pack/contests.ts` when it is where, in sixtieths of a second (`AT_ROW` and `FALL` count the board's own ticks: it stands still for a moment at each row, while the bumper flashes). Lines come with the ball's event after them or before: `contests.willPay` is said as it is let go.
- **Stones.** `dice` tells yours and hides his until a `challenge`, which has the bid, what there was, and who was right.
- **The stadium.** Run `arenaOf(question)` at `beats` a second. Positions are in 256ths of a dot of the old screen, 320 by 200, on which the hero stands in the middle, near 172, 140. `news` is for sounds and sparks.
- **The ending.** `ending1` to `ending5` are the five pictures; each stays under the pages that follow. The eight notes and sound 12 come before the fourth. The original then goes round for ever with pictures and credits. `won` is the last event, and `over` is set.
- The opening is not told by any rule: `OPENING` in `src/words/story.ts` has its two pages.
- The gaming house's own name is the town's (`places` in its map); the contests do not know it.
