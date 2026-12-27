# The port map

How the 1987 game becomes modules, so that several builders can each take one and their work fits. Every line of the original's BASIC and every machine call it makes is on this page once, with the name of what it becomes. `test/port-map.test.ts` reads the tables below and fails if a line or a call is missing or claimed twice, so keep them true when something moves.

Program numbers are the original's file numbers ("14E"). `14E:1070` is line 1070 of program 14E, to be read in `data/listings/14E-overworld.bas`; `SYS 11264` is a machine call, described in `data/routines.json`. The overworld is done and is the model: read `src/overworld.ts` beside 14E before starting.

## Who takes what

| Module | Plays | Original | Files that are yours |
| --- | --- | --- | --- |
| Overworld (done) | the three lands, meetings, death | 14E | `src/overworld.ts`, `src/land.ts`, `src/words/overworld.ts` |
| Towns (done) | twelve towns | 154 | `src/town.ts`, `src/town/*.ts`, `src/words/town.ts`, `src/pack/town.ts` |
| Castle and fortress (done) | both, on one set of rules | 122 | `src/castle.ts`, `src/words/castle.ts`, `src/pack/castle.ts` |
| Museum (done) | sixteen displays, the Caretaker, levels | 13A | `src/museum.ts`, `src/words/museum.ts`, `src/pack/museum.ts` |
| Dungeons (done) | three | 118 | `src/dungeon.ts`, `src/words/dungeon.ts`, `src/pack/dungeon.ts` |
| Contests (done) | Blackjack, Flip-Flop, Stones of Wisdom, the training schools | 16D, 16F, 177, 172 | `src/contests/*.ts`, `src/words/contests.ts`, `src/pack/contests.ts` |
| Story and ending (done) | the Guardians, the castle's three side rooms, the ending, the opening's words | 174, 12E, 131, 116 | `src/story.ts`, `src/words/story.ts` |
| Core (done) | what all of them use | the rest, and walking and guards for Towns and Castle | `src/guards.ts`, `src/state.ts`, `dice.ts`, `rules.ts`, `events.ts`, `turn.ts`, `game.ts`, `save.ts`, `pack.ts`, `places.ts`, `words.ts` |

Contests and Story together are about one builder's work, which makes five. Towns is the largest. Museum and Dungeons are the most self-contained.

Towns and Castle share `src/guards.ts`, which is done and checked: make a `Ground` of your map and its `changed` squares, and keep `guards` and `acting` in your visit.

**So that nobody is in anybody's way:**

- All the files above, but for those in `src/pack/`, which are yours to make, exist and are wired together (`places.ts`, `words.ts` and the calls between modules are finished). Until a module is ported it stands in for itself: you can go in, are told it is not built, and can leave. So every module can be played alone from the first day.
- Work only in your own files. The four core files that you may add to are `state.ts` (a new field, with its start in `newState` or in your visit's own beginning), `events.ts` (a new kind of event), `rules.ts` (a formula that two modules use; look first, most are there) and `game.ts` (a helper that two modules use). Add; do not change what is there. If something there is wrong, say so in `docs/OPEN.md` and tell the orchestrator.
- A table or map from the original goes in `src/pack/<module>.ts`, imported from `data/` as `src/pack-from-data.ts` does it ("What each module reads", below). `src/pack.ts` is only for what several modules read. Never read `research/` from `src/`.
- The port is not done until its turns have been played beside the original's own lines and nothing differs (see "How to prove it").

## What each module reads

All paths are under `data/`. Read `data/README.md` ("What a rule writer must know") and `data/OPEN.md` once before starting. Import a file only if the game needs it when it runs; the rest is for reading.

| Module | Its maps and tables, for `src/pack/<module>.ts` | To read beside them |
| --- | --- | --- |
| Overworld (done) | through `src/pack.ts`: `maps/tarmalon.json`, `maps/three-sisters.json`, `maps/flight.json`, `maps/expansion.json`, `tables/creatures.json`, `tables/towns.json`, `text/names.json` | `listings/14E-overworld.bas`, `tables/terrain.json` |
| Towns (done) | `maps/towns/*.json` (map, houses, doors, people, stock, prices, entrance), `maps/meanings.json` (kind `town`) | `listings/154-town.bas`, `tables/towns.json`, `tables/services.json`, `tables/equipment.json`; the 37 fortunes in `text/messages.json` |
| Castle and fortress (done) | `maps/castle-1.json`, `maps/castle-2.json`, `maps/fortress-1.json`, `maps/fortress-2.json` (with guards, chests and `changes`), `maps/meanings.json` (kinds `castle` and `fortress`) | `listings/122-castle.bas`, `tables/chests.json` (the same numbers as `chests` in `newState`) |
| Museum | `maps/museum.json`, `maps/meanings.json` | `listings/13A-museum.bas`, `tables/levels.json`, `tables/journeys.json`; what is said in `text/messages.json`, the displays' titles in `text/machine.json` |
| Dungeons | `maps/dungeon-1.json` to `maps/dungeon-3.json`, `maps/meanings.json`, names in `tables/dungeon-creatures.json` | `listings/118-dungeon.bas`, `tables/journeys.json` |
| Contests | `tables/gaming.json` | `listings/16D-blackjack.bas`, `16F-flip-flop.bas`, `177-stones.bas`, `172-training.bas`, `134-stones-help.bas` |
| Story and ending | none | `listings/174-guardians.bas`, `12E-castle-people.bas`, `131-ending.bas`, `116-opening.bas` |
| All of them | | `text/programs.json` (every line said, with its key), `routines.json`, `sounds.json`, `tables/formulas.json`, `tables/items.json`, `tables/commands.json`, `start.json` |

Where a table and a listing disagree the listing is right, and formulas come from `src/rules.ts`, not from a table. In the listings the disk's lines that Paul chose are not put in; `text/`, `tables/` and `CHOSEN` in `test/original/basic.ts` have them.

Four things that `data/OPEN.md` says and that are easy to trip over:

- **The gas trap mends the wrong wall.** [122:1730] writes door cells into the great hall, not into the gas room. Kept (Castle).
- **Fortune 36** is never told in the original, because the counter turns back before it [154:8570]. Paul has mended that: all 37 are told in turn (Towns).
- **Beyond the fortress's edge** lies tile 75, the sea, not 133 as the ledger says (Castle).
- **Flip-Flop's buckets** go by `tables/gaming.json`; the older analysis in `research/` has them wrong (Contests).

## How a turn is written

- **A place** is a `PlaceModule` (`game.ts`): the commands it has, `arrive` (what the original's program does on loading; it is not called when a saved game is loaded, which goes on as it was) and `turn` (one thing the player does and all that follows until the next key).
- **`turn` is a generator**, so it reads from top to bottom like the BASIC. Where the original stops to ask, write `yield* g.yes(...)`, `g.way`, `g.amount` or `g.pick`; the answer is the value. A save made during a question plays the turn again up to it, so a turn may use local variables but must keep nothing outside the state.
- **Going elsewhere** (`LOAD` in the BASIC) is `g.go('museum')`. It never returns. The core empties the visit that is left.
- **`SYS 980`** forgets where the program came from. In a port it is `return` from the right function, or `g.enough()` from deep inside to end the turn at once, without the guards' turn that would follow.
- **Dice.** `g.dice.rnd()` for every `RND`, in the order and the number the BASIC throws them. BASIC works out all of a condition, so `IF A AND RND(1)<.5` throws even when A is false: take the throw into a variable first. A byte from machine code is `byte(d, carry)`, with the processor's carry as the routine has it there (`guards.ts` and `thinStock` in `town.ts` show how to find it); `restart(d)` where the original calls $0396; `rndZero(d)` for RND(0). The contests throw `fair(g)`.
- **Whole numbers.** Names ending in `%` drop the fraction, downward, at each assignment. HP, FO, GD, TM and TQ keep theirs.
- **Yes is -1** in the original: `S=.45+.2*(FO<50)` takes .2 away when food is short.
- **Telling.** Say what happened as facts (`g.tell`), the original's words with `g.say`, or with `g.told` when the facts beside them show the same thing, and its noises with `g.sound(id, level)`. Waiting loops, colours and the drawing of windows are not told; a page paces itself.
- **Choosing** weapon, armour, the thing in hand or magic is `g.chooseArm`, `g.chooseHeld`, `g.chooseItem`. `g.sort()` after any change to the packs.

## How to prove it

`test/original/` runs the original beside the port:

- `basic.ts` runs any lines of any BASIC program with the variables you give it. `CHOSEN` there puts the disk's lines in where Paul chose them.
- `cpu.ts` runs the original's machine code. Check your version of each routine (doors, the dungeon's beasts, the ball) against the routine itself first, on many random states: `test/land.test.ts` and `test/guards.test.ts` show how.
- `beside.ts` then plays a whole turn of your program with your routines answering its `SYS` calls, and the same turn in the port, on the same dice and answers, and compares every variable, word, sound and number of throws. The shared variables and calls are there; your program gets a class on top of it in a file of its own, as `road.ts` is for the open country. `test/overworld.test.ts` makes the random states and shows how to write down a difference that is meant.

The other places must stand still meanwhile, or what is compared goes on into them: `still('town')` in `test/original/still.ts`.

For the overworld this found half a dozen slips that careful reading had missed (a left-over variable, a sound, who comes to a doorstep) and a mistake in the research files. Expect the same, and break a rule on purpose now and then to see that your test notices.

## Between the modules

`g.go` and what the place that is gone to finds. The original's `ST%(34)` told a program where the hero came from; here `arrive` is given `from`.

| From | To | When | What must be set before going |
| --- | --- | --- | --- |
| overworld | town | the door, or `which` | `{ which: town }`. Clock and coins are settled by `goIn` |
| overworld | castle, fortress | the door | nothing; the land decides which |
| overworld | dungeon 1 | the door on the Three Sisters | `{ which: 1 }` |
| overworld | museum | any museum door, or Pegasus's return | nothing |
| town | overworld | on foot, or dead (`hp` 0) | `dealings.wantedIn`: the town if the alarm is up, else null [154:1730] |
| castle, fortress | overworld | on foot, or dead | fortress: Compendium gone if dead; `guardians = 4` if carried out alive [122:1810-1855] |
| dungeon 1 | overworld | climbed out, or dead | the prize [118:3250]; dead: crown and sapphire coin lost unless already won [118:430] |
| dungeons 2, 3 | museum | climbed out | the prize [118:3260, 3270]. Dead goes to the overworld, whichever dungeon it is [118:435] |
| museum | overworld | the armband at a door, displays 5 and 13 | `museum` x, y, facing [13A:8001]. Always `road` x 178, y 106 [13A:30003], or for display 5 x 164, y 98, land 1; for 13 land 3 and `road.aboard = true`, food at least 150 [13A:4422, 4646]. Both send Tarmalon's rafts home first: `raftsAtHome` = places 1 to 4 of `rafts`, then all five empty and four dummies at (1, 1) in places 4 to 1, so that the next raft lands in place 0 [13A:4430] |
| museum | town 5 | display 2 | `road` x 82, y 120 and `{ which: 5 }` [13A:4403] |
| museum | dungeons 2, 3 | displays 9, 12 | `{ which }`; climbing gear given to somebody without [13A:8013]; the way they face is not kept |

What each place offers [POKE 49161 to 49163], and below how many hit points it warns [SYS 49206]:

| Place | `commands` | `lowAt` |
| --- | --- | --- |
| overworld | armor, disembark, fight, hold, magic, pass, speak, use, weapon, xamine | 40 |
| town | armor, fight, hold, leave, magic, pass, rob, speak, use, weapon, xamine | 25, with the alarm up 50 |
| castle, fortress | armor, fight, hold, magic, open, pass, speak, take, use, weapon, xamine | 30, with the alarm up 75; in the fortress 505 and 550 |
| dungeon | armor, climb, fight, hold, magic, open, pass, use, weapon, xamine | 50 and 50 more for each number of the dungeon |
| museum | armor, fight, hold, pass, rob, speak, take, use, weapon, xamine | 40 |

A visit (`town`, `castle`, `dungeon`) is null until its module's `arrive` makes it, and has no part in `newState`. If you add a field to one after games have been saved, read it with a default, because `save.ts` fills in only what a new game has.

Whoever arrives in the open with no hit points wakes on Tarmalon (`wake` in `overworld.ts`): that is what dying anywhere comes to. A module that kills the hero says so (`fell`, `died`), sets `hp` to 0 and goes to the overworld. Who starves in a dungeon goes there with hit points left and no food, and dies after the first turn [118:409-435]; the museum never kills.

Contests and the people of the story are not places. They are turns inside a turn: `if (yield* blackjack(g)) visit.alarm = true;`. `true` means the house has closed on a hero who won too much, and the original then sets the guards on them [16F:3220, 16D:2010].

The town's program begins again after each of them [154:100]: the town makes its sound, rounds the gold down (not after the Guardians) and gives the guards their turn. `GUESTS` in `src/town.ts` is where it calls them, and where a test may put others in their place.

| Called | By | At |
| --- | --- | --- |
| `blackjack(g)`, `flipflop(g)` | town | tiles 214 and 216, after asking [154:5500-5540] |
| `stadium(g, 'armor' or 'weapon')` | town | tile 213, after asking and checking 50 gold, which the stadium takes [154:5800-5850]. Weapons in Alanville and Laingsburg, armour elsewhere |
| `stones(g)` | museum | display 7 [13A:4521]; back in the museum afterwards |
| `guardians(g)` | town | a healer, when the story is there [154:5490] |
| `wizard(g)`, `baron(g)`, `casandra(g)` | castle | tiles 210, 204, 211 [122:4010] |
| `ending(g)` | museum | [13A:4455] |

The castle's program goes on after each of the three as after any command: the guards have their turn [122:100, 720]. `others` in `src/castle.ts` is where it calls them, and where a test may put others in their place.

**Scenes** (`{ e: 'scene', id }`), for a page that wants to stage them: `ambush`, `pegasus` (overworld, there and back); `warlord` [122:5000], `warlordFalls` [122:2900], `warlordFights` [122:7240], `explosion` [122:1880], `trapRoom` [122:1920], `gasTrap` [122:1700], `tunnel` [122:2000], `jailer` [122:4400] (castle); `caretaker` [13A:4451], `level` [13A:9000], `medal` [13A:4454], `compendiumHome` [13A:4459] (museum); `jail` [154:8800] (town); `prize` [118:4590-4598] (dungeon: the coin, the crown or a jewel out of a chest at the bottom); `guardians` [174], `wizard`, `baron`, `casandra` [12E], `ending` [131] and with it `ending1` to `ending5`, its five pictures (story). The facts and words follow them in the list as for anything else.

## The variables

Every variable that outlives a turn, and the field it became. Shared ones first; they mean the same in every program.

| Original | Field | |
| --- | --- | --- |
| HP, FO, GD, BU | `hero.hp`, `food`, `gold`, `bank` | |
| LV | `hero.level` | 1 to 8, then 10 |
| ZT, AG, EN, KA, SM | `hero.strength`, `agility`, `endurance`, `charm`, `intelligence` | |
| TM, TQ | `days`, `turns` | |
| WN, WT / AN, AT | `weapon.slot`, `weapon.kind` / `armor.slot`, `armor.kind` | 99 is null |
| IT, MT | `held`, `magic` | MT is an item number here everywhere. Towns and the castle use it as a place in a menu (0 flame, 1 bolt): turn it round. Their menu always shows both, had or not, and "nothing" |
| PW%, PQ% | `arms[i].kind`, `quality` | |
| PI%, EX%, CC% | `items`, `story.exhibits`, `chests` | |
| NA$ | `name` | up to 14 letters |
| XP, YP, TC | `road.x`, `y`, `terrain` | TC is `museum.here` and `dungeon.here` indoors |
| SF from SYS 5955 | `story.coins` | through `g.nextCoin`, `g.offerCoin` |
| AH% | hit points of whoever is there | in shops and Stones it is scratch, so local |
| DL, CM | | game speed and last command: the page's |

### ST%, the story numbers

| n | Field | Meaning |
| --- | --- | --- |
| 0 | `dealings.mint` | gold in the mints; a robbery takes it all and leaves four fifths for the next |
| 1 | `museum.x`, `y`, `facing` | packed x + 32y + 1024 facing |
| 2 | (none) | never changes, 31058: displays that show their picture before a coin is paid (2, 5, 7, 9, 12, 13, 14, 15). `SHOWN` in `src/museum.ts`, which also has 0 |
| 3 | `story.accepted`, `toldOfCrown`, `toldOfSceptor` | bits 1, 2, 4 |
| 4 | `story.caretakerTales` | how many of the three tales of the stolen scroll he has told |
| 5, 6 | `dealings.loan`, `loanDue` | |
| 7 | `dealings.mailTo` | -1 is null |
| 8 | `dealings.fortune` | 1 to 37 here |
| 9 | `road.aboard` | only while saving or changing programs |
| 10 | `story.coinStage` | |
| 11 | `story.learned[1..14]` | bit n - 1 is display n. The masks the programs test: 3 is displays 1 and 2; 43 is 1, 2, 4, 6; 56 is 4, 5, 6; 192 is 7, 8; 208 is 5, 7, 8; 768 is 9, 10; 2048 is 12; 4096 is 13; 8192 is 14 |
| 12 | `road.land` | |
| 13 | `road.raftsBought` | |
| 14, 15, 16 | `dealings.flipFlop.won`, `lost`, `level` | |
| 17 | `story.gasRoom` | |
| 18 | `story.guardians` | |
| 19 | `hero.maxHp` | |
| 20, 21 | `dealings.enduranceTraining`, `agilityTraining` | |
| 22 | `story.caretakerLast` | |
| 23, 24 | `story.potion`, `casandra` | |
| 25 | (none) | place 0 of the rafts of another land, for a save; `road.rafts` holds it |
| 26 to 29 | `road.raftsAtHome` | |
| 30 | `story.coins` | packed, for a save |
| 31 | `dealings.wantedIn` | -1 and -9 are null |
| 32 | (none) | set to -99 on dying and never read. UNCERTAIN what it was for; perhaps left over |
| 33 | `dealings.stonesNerve` | |
| 34 | `place` | 0 overworld, 1 town, 2 castle or fortress, 3 museum, 4 dungeon, 9 title, 10 the Guardians, -1 waking |
| 35 | `story.healerGone[town]` | a bit per town; only 4, 9 and 10 are ever set, by the Caretaker's bad news [13A:4473] |
| 36 | `dealings.bankDay` | |
| 37 | `story.beenBelow` | |

### EX%, how often each display has been used

`story.exhibits[n]`, and `EXHIBIT` in `state.ts` has the names. Below 0 the case is closed.

| n | Display | What its number does |
| --- | --- | --- |
| 0 | Ancient artifact | -1 closed; 1 when the Compendium comes home; 2, once read, makes the Caretaker give the medal and the ending |
| 1 | Weaponry | first the knife: then -2, closed for the rest of the visit, which becomes 1 on the next [13A:30004]; then the staff: -1, closed for good. Going to Thornberry without the knife makes it 1 as well, and the knife is missed [13A:4402]. At 1 the case still says "you haven't used this exhibit": the disk's, Paul's choice |
| 2 | Thornberry | once it is not 0, displays 2 and 3 give 300 gold and not 100 [13A:4402, 4492] |
| 3 | The flower fountain | above 0 once you help to search; -1 when the tulip is back. Not 0 also raises the gold at 2 |
| 4 | The herb of life | 1 once the fruit is eaten; each visit to a healer adds 1; over 6 he says you are ready; 99 once herbs are bought |
| 5 | Pirate treasure | |
| 6 | Native currency | |
| 7 | Stones of Wisdom | |
| 8 | A tapestry | |
| 9 | A test for knights | |
| 10 | The lost displays | above 0: the way south stays open |
| 11 | The Guardian | not 0: you know the castle's password; -1 closed |
| 12 | The four jewels | |
| 13 | A flight of fancy (Pegasus) | -2 closed from level 6 on while you carry the Compendium |
| 14 | Information (the Caretaker) | 1 open; -2 closed, half the time when he has nothing to say |
| 15 | Welcome | 2 and more: the inner doors stay open |
| 16 | (none) | the array has room for it; UNCERTAIN, never used |

### PI%, what is carried

`items[n]`, and `ITEM` in `state.ts` has the names.

| n | Thing | Where it matters |
| --- | --- | --- |
| 0 | nothing | the empty hand |
| 1 | gold armband | opens the museum's doors to the outside [13A:5025] |
| 2 | climbing gear | mountains, while held [14E:1012] |
| 3 | healing herbs | everywhere; over 24 of them the Compendium burns some [122:5590] |
| 4 to 7 | iron, copper, brass, stone key | the castle's doors, by the tile you stand on: 192 iron, 193 and 218 stone, 230 copper, 231 brass (SYS 6208; 203 opens to the password). The copper key also moves the clock [14E:1232], and a chest that holds one gives the brass key to somebody who has it [122:11110] |
| 8 | magic seeds | invisible in the castle |
| 9 | mail | one letter |
| 10 | tulip | the fountain |
| 11 | compass | directions in dungeons |
| 12 | magic ice | freezes water indoors |
| 13 | sceptor | the Caretaker |
| 14 | guard jewel | four of them; weaken the Compendium |
| 15 | Compendium | |
| 16 | crown | the Caretaker; the first dungeon's prize |
| 17 to 23 | jade, topaz, amethyst, sapphire, turquoise, ruby, diamond coin | displays: 1 to 3 jade, 4 to 6 topaz, 7 and 8 amethyst, 9 and 10 sapphire, 11 turquoise, 12 ruby, 13 diamond [13A:4120] |
| 24 to 29 | magic flame, firebolt, befuddle, psycho strength, kill flash, seek | 24, 25 anywhere; 26 to 28 in dungeons; 29 outside |

`chests[0..41]` (CC%): the castle's chests by the numbers of SYS 6211. Over 25 is gold, else an item; below 0 is emptied. 0 to 28 are on the ground floor, 29 to 41 below.

### The visits

| Program | Original | Field |
| --- | --- | --- |
| 14E | V0, V5, V6, V7, VA, VD, VB, S2=-9, S3, S4 | `road.aboard`, `faintAt`, `armorValue`, `weaponValue`, `mealSteps`, `mealRisk`, `stormSteps`, `stepped`, `oddsOther`, `oddsFriendly` |
| 14E | AF, S7, V0%, V1, V%, V2, V4, V8, V9, AH% | `road.meeting`: `stage` and `from`, `from`, `count`, `met`, `kind`, `blocked`, `weakness`, `strength`, `agility`, `hp` |
| 154 | VC, X, Y, AF, V%, VF, AH%, the count at $1B79 | `town.id`, `x`, `y`, `alarm`, `guardsLeft`, `close`, `guards[].hp`, `acting` |
| 154 | V1, V6, V7, V9, VA, V1% | `town.taken.mint`, `food`, `bank`, `weapons`, `armor`, `other` |
| 154 | $218F, $B900 and on | `town.house`, `lifted`, `opened`, `behind` |
| 154 | V2, V3, V4, V5, V8, V0% | `town.indoors`, `mailOnArrival`, `fortunes`, `cell` (over 0), `theft`, `lenderWaits` |
| 154 | V0, VB, VD, VE | the town's own numbers over 99, and its guards' hit points: read them from the pack, not the state |
| 122 | V%, V1, X, Y, AF, V8, VF, AH%, the count at $1B79 | `place`, `castle.floor`, `x`, `y`, `alarm`, `guardsLeft`, `close`, `guards[].hp`, `acting` |
| 122 | V3, V4, V9, VA, V2, I | `castle.guise` (1, 11, 7), `seedsLeft`, `box`, `frozen`, `gas`, `suspicion` |
| 122 | VC, VD, V0%, V1%, V0, S0%, the border's colour | `castle.held`, `attack`, `herbsAtRisk`, `warlord`, `grabbed`, `siren`, `alarmLevel` |
| 122 | V5, V6, V7, VE | 1 or agility / 26; 1 or 3.5; unused; the map's width: work them out |
| 122 | the second number of SYS 6190 | `castle.beyond` |
| 118 | V2, V5, X, Y, V6, TC | `dungeon.id`, `level`, `x`, `y`, `facing`, `here` |
| 118 | V0, V1, V1%, V3, VE, VF, AH% | `dungeon.close`, `confused`, `befuddled`, the number of `beasts`, `strong`, `richAt`, `beasts[].hp` |
| 118 | VC, VD, V0% | reckoned on arriving, on choosing and on losing arms, and at each level (118:2050): nothing between makes a difference, so `reckon` works them out |
| 13A | X, Y, VD, TC, V2, V7 | `museum.x`, `y`, `facing`, `here`, `display`, `call` |
| 13A | PEEK(2768), V3 | `museum.close`, `stale`: whether a case is open, and whether the next step draws the view again even against a wall |
| 13A | the floor's colour [53283] | `museum.dim`: 11 is the dark, 8 the light |
| 13A | V4 | the count of the display you are at: an argument. Left over, it matters only to the display's own count when the game is won |

## The programs, line by line

`left out` is explained at the end. `rules` is `src/rules.ts`; `core` is `src/game.ts` unless it says otherwise. A function named here and not yet written is the name to use.

### 14E, the open country: `src/overworld.ts` (done)

| Lines | Becomes | |
| --- | --- | --- |
| 14E 200 | `arrive` | |
| 14E 400-408 | `turn` | |
| 14E 409-410 | `die` | |
| 14E 411-431 | `wake` | |
| 14E 500-502 | `command` | |
| 14E 900-960 | left out | waits |
| 14E 1000-1012 | `walk` | |
| 14E 1050-1063 | `step` | |
| 14E 1070-1086 | `walk`, `board` | |
| 14E 1090-1093 | `beside` in `src/land.ts` | |
| 14E 1200-1205 | `atDoor` | |
| 14E 1210-1234 | `goIn`, rules `paceOf` | |
| 14E 1250-1299 | rules `coinsOnOffer`, `coinWanted` | |
| 14E 1300-1325 | `creatures`, `notice` | |
| 14E 1329-1339 | `comeUp` | |
| 14E 1340-1401 | `meet`, rules `foesAttack` | |
| 14E 1450-1466 | rules `GROUND`, `NATIVES` | |
| 14E 1470-1471 | `creatures` | |
| 14E 1500-1501 | rules `faintLine` | |
| 14E 1600-1630 | `makeOut`, rules `foeHp` | |
| 14E 1900-1913 | `disembark` | |
| 14E 2000-2040 | core `chooseArm`, `chooseHeld` | |
| 14E 2050-2053 | `reckon`, rules `armorOutside`, `weaponOutside` | |
| 14E 2100-2201 | left out | inventory and game speed are the page's |
| 14E 3000-3010 | `flyOut` | |
| 14E 3100-3115 | `flyBack` | |
| 14E 3250-3450 | `ride`, `wind`, `LEGS` | |
| 14E 3500-3502 | left out | saving |
| 14E 4000-4320 | `speak`, rules `potion`, `rations`, `coinPrice` | |
| 14E 4500-4600 | `deal` | |
| 14E 4700-4724 | rules `wayside` | |
| 14E 5000-5030 | `use` | |
| 14E 6000-6100 | `xamine` | |
| 14E 6101-6105 | `placeName` | |
| 14E 7000-7120 | `magic`, rules `spellOutside` | |
| 14E 7200-7220 | `seek` | |
| 14E 8000-8041 | `fight`, rules `heroAttack` | |
| 14E 8045-8401 | `wound`, `eat`, rules `flesh`, `spoils` | |
| 14E 12000-12910 | `ambush` | |
| 14E 27020 | left out | end of the disk's extra screen |
| 14E 28000-29001 | `comeHome` | |
| 14E 30000-30475 | `settle` | |
| 14E 30500-30660 | `look` | |

### 154, towns: `src/town.ts` and `src/town/` (done)

| Lines | Becomes | |
| --- | --- | --- |
| 154 10-30 | left out | waits |
| 154 100 | `arrive`; after a contest `back` | |
| 154 400-480 | `turn`, `walk`, `guards` | a step takes .03 of a turn; `theft` counts steps; then the guards' step and blows |
| 154 700-800 | `turn`, `command`, `guards` | after a command the guards step and strike too |
| 154 900-906 | `goThroughDoor` | |
| 154 910-960 | left out | windows, figures, sets of pictures. 910 also rounds gold down: `roundGold` in `counter.ts`, wherever it is called |
| 154 970-971 | `healerGone` in `ground.ts` | the healer has vanished: each of the two tiles 219 and the two squares after it become 0, and every 206 becomes 0 |
| 154 980-1020 | left out | windows |
| 154 1200-1230 | core `chooseArm`, `chooseHeld` | |
| 154 1300-1520 | left out | pass does nothing; inventory and game speed are the page's |
| 154 1700-1710 | `leave` | works at once, unless you stand at the jailer's (tile 215), the alarm is up, or you have killed a merchant and it is not found out yet: then you are told to walk. The last is the disk's: Paul's choice |
| 154 1720 | `walk` | |
| 154 1730-1790 | `goOut` | |
| 154 2000-2070 | `aim` | |
| 154 2100-2150 | `strikeMerchant` | found out after 19 steps, or after 2 |
| 154 2500-2590 | `strikeGuard`, rules `hitsGuard`, `strikesGuard`, `spellInTown` | |
| 154 2700-2710 | `stays` | a fight indoors leaves the building open |
| 154 2800-2840 | `magic` | |
| 154 3000-3100 | `attacks`, rules `guardMisses`, `guardBlow` | |
| 154 3900-3910 | `command` | |
| 154 4000-4200 | `speak`, `passerBy` | which counter it is goes by the tile: 200 weapons, 201 armour, 202 travel, 203 food, 204 buy-back, 205 magic, 206 healer, 207 bank, 208 lender, 210 mint, 212 fortune, 213 school, 214 blackjack, 215 jailer, 216 flip-flop |
| 154 4300-4304 | `foodShop` in `shops.ts`, rules `letterPay` | |
| 154 4310-4399 | `foodShop`, `takeLetter`, rules `foodPrice` | |
| 154 4500-4590 | `armsShop` in `shops.ts` (weapons), rules `bestInStock` | |
| 154 4600-4680 | `armsShop` (armour) | |
| 154 4700-4791 | `shelves` | |
| 154 4795-4798 | rules `priceOf`, `worthToShop`, `soldToShop` | |
| 154 4800-4890 | `takeArm` | a buyer throws for a clumsy hand too, for nothing |
| 154 4900-4990 | `magicShop`, `spellWorks` in `shops.ts`, rules `magicPrice` | |
| 154 5000-5004 | `robBank`, `till` in `money.ts` | |
| 154 5007-5180 | `bank` in `money.ts`, rules `withInterest` | 5007 is the disk's: Paul's choice. The day is noted at 5008, not 5070: his mend |
| 154 5200-5290 | `travelShop` in `shops.ts`, rules `raftPrice`, `climbingPrice` | 5201 comes after 5220: Paul's mend |
| 154 5300-5400 | `healer` in `shops.ts`, rules `curePrice`, `herbPrice` | |
| 154 5450-5490 | `healer`, then `guardians` in `src/story.ts` | |
| 154 5500-5540 | `casino` | |
| 154 5800-5850 | `school` | |
| 154 6000-6050 | left out | windows |
| 154 6100-6180 | `canPay`, `tooDear`, `howMany` in `counter.ts` | |
| 154 6200-6210 | `leaveCounter` in `counter.ts` | goes on to `coinSeller` |
| 154 6250 | left out | wait |
| 154 6300-6404 | `gotNothing`, `got` in `counter.ts` | |
| 154 6410-6480 | `sellHere` in `buyback.ts`, `tooMany` in `counter.ts` | |
| 154 6500 | left out | flash |
| 154 6560-6565 | `mayRob` in `counter.ts` | |
| 154 6600-6610 | `outOfReach` in `counter.ts` | |
| 154 6650-6660 | core `yes`, in `casino` and `school` | |
| 154 7000-7120 | `buyBack` in `buyback.ts` | |
| 154 7200-7590 | `haggle` in `buyback.ts`, rules `worthToShop`, `firstOffer` | |
| 154 7600-7840 | `sold`, `whichArm`, `noTransaction` in `buyback.ts` | |
| 154 8000-8270 | `lender`, `borrow` in `money.ts`, rules `mostLent`, `owedFor`, `leastPaid` | |
| 154 8500-8580 | `fortuneTeller` in `shops.ts`, rules `fortunePrice` | the count turns back after 37, not 36 [8570]: Paul's decision |
| 154 8800-8850 | `jail` | here a killing not found out yet is forgotten in jail, or nobody would ever come out (`docs/OPEN.md`) |
| 154 8900-8990 | `jailer` | |
| 154 9000-9090 | `coinSeller` in `counter.ts`, rules `coinPrice` | half the price for somebody who could not pay it: `1-(S%>GD)` is 2 then |
| 154 12000-12220 | `rob`, `robMint`, `till` | |
| 154 20000-20090 | `use` | |
| 154 25000-25140 | `arrive`, `visit`, `greeting` | |
| 154 25300-25330 | `visit`, `thinStock` | V0% is not set back here, see `docs/OPEN.md` |

### 122, castle and fortress: `src/castle.ts` (done)

| Lines | Becomes | |
| --- | --- | --- |
| 122 10-40 | left out | waits |
| 122 100-160 | `arrive` | |
| 122 230 | `commands` | |
| 122 310-350 | left out | windows, figures, flashes |
| 122 360-381 | `makeFloor` | guards' hit points: 30 in the castle, 50 on its private level, 140 in the fortress, and below it whatever the floor above left. Each throws once, for a fraction that is then dropped |
| 122 390 | left out | windows |
| 122 400-500 | `turn`, `lostForGood`, `walk`, `siren` | at 410 whoever would be held for ever is let go: Paul's decision |
| 122 700-800 | `turn`, `command` | |
| 122 1000-1020 | left out | windows |
| 122 1200-1240 | core `chooseArm`, `chooseHeld` | |
| 122 1300-1520 | left out | pass; the page's |
| 122 1600-1610 | `walk`, `tread` | what special tiles do |
| 122 1620-1690 | `stairs` | |
| 122 1700-1730 | `gasTrap` | |
| 122 1800-1891 | `goOut` | dead or alive |
| 122 1900-1910 | `secretWay` | |
| 122 1920-1995 | `trapRoom` | the alarm is over at 1970: Paul's decision |
| 122 2000-2030 | `tunnel` | |
| 122 2100 | `tread` | |
| 122 2200-2210 | `eyed` | |
| 122 2300-2340 | `lowerFortress` | |
| 122 2360 | `tread`, `beyond` | what is drawn beyond the edge: `castle.beyond` |
| 122 2400-2480 | `aim` | |
| 122 2500-2600 | `strikeGuard`, rules `hitsCastleGuard`, `strikesCastleGuard`, `spellInCastle` | |
| 122 2700-2701 | `strikeGuard` | |
| 122 2800-2850 | `magic` | |
| 122 2900-2991 | `warlordFalls` | |
| 122 3000-3100 | `guardsAttack`, rules `guardMisses`, `castleBlow` | |
| 122 3200-3240 | `hurt` | |
| 122 3800-3810 | `breathe` | |
| 122 4000-4090 | `speak` | |
| 122 4400-4460 | `callJailer` | |
| 122 4500-4580 | `killJailer` | |
| 122 5000-5220 | `warlordScene` | |
| 122 5350 | left out | flash |
| 122 5500-5597 | `compendiumAttacks` | |
| 122 5700-5740 | `warlordAttacks` | |
| 122 6000-6810 | `xamine` | |
| 122 7000-7250 | `take`, `grab` | |
| 122 7900 | left out | figure |
| 122 11000-11200 | `open`, `tryChest` | |
| 122 11300-11350 | `openBox` | |
| 122 20000-20096 | `use` | |
| 122 20100-20140 | `useKey`, `tryKey` | the password goes the same way |
| 122 20200-20295 | `useIce`, `fill` | |
| 122 20300-20302 | `useSeeds` | |
| 122 20400-20430 | `useHerb` | also breaks the paralysis |
| 122 20500-20540 | `useJewel` | |
| 122 25000-25990 | `arrive` | |

### 118, dungeons: `src/dungeon.ts` (done)

| Lines | Becomes | |
| --- | --- | --- |
| 118 120 | `arrive` | |
| 118 400-409 | `turn` | |
| 118 410-435 | `die` | |
| 118 500-501 | `command` | |
| 118 900-926 | left out | waits |
| 118 1000-1110 | `walk` | |
| 118 1130-1181 | `trap`, `hurt`, rules `trapHurts` | 1130 can never be said |
| 118 1200-1250 | left out | the view |
| 118 1300-1320 | `cell`, `ahead` | |
| 118 2000-2040 | core `chooseArm`, `chooseHeld` | |
| 118 2050-2053 | `reckon`, rules `armorBelow`, `weaponBelow`, `beastMight` | |
| 118 2100-2201 | left out | the page's |
| 118 3000-3040 | `climb` | |
| 118 3060-3093 | `toLevel` | crossing between 4 and 5 clears the beasts; otherwise they come along |
| 118 3100-3120 | `out`, rules `dungeonStrength` | |
| 118 3200-3400 | `out`, `prize` | |
| 118 3500-3510 | left out | saving |
| 118 4000-4108 | `xamine` | |
| 118 4200-4250 | `lookAhead` | |
| 118 4500-4583 | `openChest`, rules `chestGold` | |
| 118 4590-4598 | `treasure` | the crown, the sapphire coin, the four jewels, on level 8 |
| 118 4600-4630 | `openBox` | |
| 118 5000-5020 | `use` | |
| 118 6000-6100 | `beastsAttack`, rules `beastHits`, `beastBlow` | |
| 118 6210-6250 | `special` | |
| 118 6500-6530 | `appear`, rules `beastHp` | |
| 118 7000-7080 | `fight`, rules `hitsBeast`, `strikesBeast` | |
| 118 8000-8110 | `magic`, rules `spellBelow` | |
| 118 8120-8260 | `cast` | |
| 118 9000 | left out | flash |
| 118 30000-30025 | `arrive` | |
| 118 30500-30507 | left out | windows |
| 118 32000-32001 | names in `src/pack/dungeon.ts` | |

### 13A, the museum: `src/museum.ts` (done)

| Lines | Becomes | |
| --- | --- | --- |
| 13A 100-120 | `arrive` | |
| 13A 400-406 | `turn`, `command` | |
| 13A 900-920 | left out | waits |
| 13A 1000-1090 | `walk` | a step takes half a turn |
| 13A 1110-1130 | `innerDoor` | |
| 13A 1150-1210 | `look` | the view is the page's; but to look about closes an open case, and the torches nearby are heard |
| 13A 1300-1310 | `cell`, `ahead` | |
| 13A 2040 | core `chooseArm`, `chooseHeld` | |
| 13A 2100-2201 | left out | the page's |
| 13A 4000-4070 | `xamine` | |
| 13A 4100-4185 | `readPlaque` | 4162 is the disk's: Paul's choice |
| 13A 4190-4200 | `useDisplay` | |
| 13A 4202-4230 | `settle`, `advance`, `toBeDone` | the coin stage, and whether a level is due |
| 13A 4250-4271 | `callFor` | what the Caretaker has to say |
| 13A 4300-4315 | titles in `src/words/museum.ts` | |
| 13A 4330 | `display[0]` | |
| 13A 4350-4353 | `display[1]` | puts the weapon in place 4, whatever is there |
| 13A 4400-4403 | `display[2]` | |
| 13A 4420-4431 | `display[5]`, `sendRaftsHome` | |
| 13A 4440-4442 | `display[4]` | |
| 13A 4450-4475 | `display[14]`, `caretaker`, `say`, `offer`, `medal`, `compendiumHome` | |
| 13A 4480-4495 | `display[3]` | |
| 13A 4500-4504 | `display[6]`, `giveGold` | |
| 13A 4520-4521 | `display[7]` | |
| 13A 4540 | `display[8]` | |
| 13A 4560-4561 | `display[9]` | |
| 13A 4580-4590 | `display[10]`, `openSouth` | |
| 13A 4600 | `display[11]` | |
| 13A 4620-4622 | `display[12]` | |
| 13A 4640-4647 | `display[13]` | |
| 13A 4660-4665 | `display[15]` | |
| 13A 4700-4720 | `lookIn` | sets `museum.close`; the picture is the page's |
| 13A 4800 | `learn` | |
| 13A 4850-4852 | `readAgain` | |
| 13A 4900-4921 | `tellText` | the long texts, one `say` a page |
| 13A 4950-4960 | `g.yes`, with each question as a whole line in `src/words/museum.ts` | |
| 13A 5000-5050 | `use` | |
| 13A 5100-5230 | `grab` | fight, rob and take: the door stays, there is nothing, or the force field stops you |
| 13A 5300-5310 | `speak` | |
| 13A 8000-8016 | `leave`, `goThrough` | |
| 13A 9000-9004 | `raise`, `toLevel`, rules `maxHpAt` | |
| 13A 30000-30083 | `arrive`, `summon` | |
| 13A 30500-30507 | left out | windows |
| 13A 32000 | left out | the medal's picture |

### 16D, Blackjack: `src/contests/blackjack.ts`

| Lines | Becomes | |
| --- | --- | --- |
| 16D 100-200 | `blackjack` | |
| 16D 255-368 | `hand` | |
| 16D 500-640 | `hand` | |
| 16D 690-750 | `blackjack` | the next bet, up to 500 |
| 16D 810-814 | `hand` | |
| 16D 840-865 | words only | |
| 16D 900-902 | `card` | 1 to 13, over 10 counts 10 |
| 16D 910-915 | left out | windows |
| 16D 950-956 | `dealerTakes` | he throws a bad card back three times in ten |
| 16D 980-987 | `heroTakes` | so does a kind dealer for you, 35 times in 100 |
| 16D 990-1040 | left out | windows |
| 16D 2000-2100 | `blackjack` | closed at 2,000 won; five gold for somebody ruined |

### 16F, Flip-Flop: `src/contests/flipflop.ts`

| Lines | Becomes | |
| --- | --- | --- |
| 16F 100-117 | `PAYS` in `src/pack/contests.ts` | 1, 1, 2, 2, 5, 5 times the bet |
| 16F 120-148 | `meetHouse`, `HOUSE` in the pack | |
| 16F 150-591 | left out | windows and keys; the page moves the choice |
| 16F 1000-1070 | `flipflop` | |
| 16F 2000-2160 | `flipflop`, `place` | up to 500 |
| 16F 2170-2310 | `release`, `patience`, `drop` | the contest itself |
| 16F 2330-2420 | `flipflop` | lost |
| 16F 3000-3205 | `flipflop` | won |
| 16F 3210-3220 | `flipflop` | the house closes at INT(days / 500) * 500 + 800 won, at most 2,500 |
| 16F 4000-4020 | `flipflop` | |
| 16F 10000-10800 | `instructions` | with a ball to show how it falls |

### 177, Stones of Wisdom: `src/contests/stones.ts`

| Lines | Becomes | |
| --- | --- | --- |
| 177 10-110 | `stones` | |
| 177 210-250 | `heroBids` | |
| 177 270-350 | `stones` | |
| 177 400-446 | left out | drawing dice |
| 177 910-993 | `ODDS` in the pack, `Sitting` | |
| 177 1010-1030 | left out | drawing |
| 177 1110-1120 | `Sitting.throwDice` | |
| 177 1210 | left out | drawing |
| 177 2005-2065 | `stones` | again for 50 gold |
| 177 7010 | `heroBids` | |
| 177 7105-7130 | left out | your bid in a window: event `bid` |
| 177 7210-7260 | `showdown`, `Sitting.there` | who was right |
| 177 7501-7940 | `Sitting.dealerBids`, `likeliest`, `settled`, `bidding` | |
| 177 8000-8100 | `showdown`, `wits`, `Sitting.roundBegins` | won and lost in intelligence |
| 177 8210-8230 | `Sitting.settled` | second thoughts |
| 177 8310 | `Sitting.dealerBids` | |
| 177 8410-8520 | `Sitting.learnFrom` | the dealer's nerve |
| 177 8610-8635 | `Sitting.odds` | |
| 177 8700-9080 | left out | windows |
| 177 10040 | `ODDS` | |
| 177 24010-24100 | left out | drawing |
| 177 29000 | `stones` | |

### 172, the training schools: `src/contests/stadium.ts`

| Lines | Becomes | |
| --- | --- | --- |
| 172 100-200 | `stadium` | |
| 172 500-630 | `stadium`, `beginsAt`, `boltsIn`, `wave` | up from the level of your best mark, three waves each |
| 172 2000-2340 | `stadium`, `markFor` | better raises it and endurance or agility by the same, worse lowers both |
| 172 2900-2970 | `stadium` | |
| 172 5000-5295 | left out | fanfares and windows |
| 172 9000-9280 | `stadium` | the briefing |
| 172 9300-9320 | `stadium` | practice, for those who took the briefing |
| 172 9900-9930 | left out | windows |

### 174, 12E, 131, 116: `src/story.ts`

| Lines | Becomes | |
| --- | --- | --- |
| 174 100-250 | `guardians` | |
| 174 300-392 | `guardians` | the ruby coin |
| 174 500-550 | `guardians` | |
| 174 700 | `guardians` | back to the town, which goes on as it was |
| 174 800-900 | left out | waits, flashes |
| 12E 100-140 | `wizard`, `baron`, `casandra` | |
| 12E 150-170 | left out | flashes |
| 12E 180-270 | `wizard` | 2,500 gold; agility or endurance to 36, the other up by 5 |
| 12E 280-320 | `baron` | from strength 26 on: the Guardians' mark |
| 12E 330-436 | `casandra` | |
| 12E 450-480 | left out | waits |
| 131 100-120 | `ending` | |
| 131 190-300 | `ending` | |
| 131 305-350 | `ending` | the credits |
| 131 400-410 | left out | letters one by one |
| 131 1000-1103 | `ending`, `PAGES`; the words are `story.ending1` to `ending11` | |
| 116 5000-5340 | words only: `OPENING` in `src/words/story.ts` | |

### What only served the machine

| Lines | Becomes | |
| --- | --- | --- |
| 116 1000-4070 | `load` in `src/save.ts` | |
| 116 4500-4640 | left out | name and waits |
| 116 5500 | left out | |
| 153 200-901 | `save` in `src/save.ts` | |
| 17E 200-901 | `save` in `src/save.ts` | the same listing |
| 104 110-25150 | left out | title, menus, roster: the page's. From it: a name has 1 to 14 characters, and `Game.begin` starts from file 112 |
| 117 10-30000 | left out | "Scenes from Legacy", which plays by itself; its words (117 DATA) may serve the box |
| 134 10-31100 | left out | a help page for Stones; its words may serve the page |

## The machine calls and memory cells

Every address the BASIC uses, by its number. "Drawing" and "loading" carry no rule. The ledger slices say what each one does to the last case.

### With a rule in them

| Address | Becomes | |
| --- | --- | --- |
| SYS 980 | `return`, or core `enough` | |
| PEEK 2768 | `museum.close` | |
| SYS 5952, SYS 5955 | core `offerCoin`, `nextCoin` | done |
| POKE 6026, POKE 6090 | `castle.guards[0]` x and y, in `warlordScene` and `take` | |
| SYS 6154 | `howMany` in `src/guards.ts`, kept in `acting` | done. Towns 5 and 9 have a gap in their list that hides those after it |
| SYS 6157 | `guardsStep` in `src/guards.ts`, for town and castle alike | done |
| SYS 6166 | `trace` in `src/guards.ts`: what a blow or a spell meets | done |
| SYS 6169 | `guards[i].x = guards[i].y = GONE` | `acting` is not changed by it |
| SYS 6175 | town `visit` | done |
| SYS 6184 | (the position it is given is what SYS 6187 goes by) | otherwise drawing |
| SYS 6187, SYS 6193 | `swapRoof`, `settle` in `src/town/ground.ts` | done. Going in and out are one exchange of squares |
| SYS 6199 | `tryStep` in `src/guards.ts`: blocked, out, special tiles | done |
| SYS 6202 | `under` in `src/guards.ts` | done |
| SYS 6205 | `anyoneNear` in `src/guards.ts` | done |
| SYS 6208 | castle `tryKey` | done |
| SYS 6211, SYS 6214 | castle `tryChest`, `makeFloor` | done |
| SYS 6217, SYS 6220 | town `shelves` | done |
| SYS 6223 | town `thinStock` | done. 55 throws of a byte |
| SYS 11264 | `tryStep` in `src/land.ts` | done |
| SYS 11270, SYS 11276, SYS 11279, SYS 11309 | `leaveRaft`, `takeRaft`, `road.rafts` | done |
| SYS 11273 | `costOf` | done |
| SYS 11291 | `road.aboard` | done |
| SYS 11294 | `townAt` | done |
| SYS 11303 | `tileAt` | done |
| SYS 20483, SYS 20486, SYS 20489 | flip-flop `Board`: how often a bumper turns | done |
| SYS 20480, SYS 20495, SYS 20498 | flip-flop `Board`, `drop` | done |
| SYS 27782 | dungeon `beastsStep` | |
| SYS 27785 | `dungeon.beasts[i]` | |
| SYS 27788, SYS 27791, SYS 27794 | dungeon `appear`, `gone`, `clear` | |
| SYS 28755, PEEK 32322 | stadium `Arena` | done |
| POKE 29466, POKE 29578 | castle `lowerFortress`: cells (10, 7), (10, 8) of the lower fortress become 54, 55 | |
| PEEK 29934, POKE 29934 | dungeon `toLevel` | |
| PEEK 33024 | museum `cell` | |
| POKE 33052, POKE 33267, POKE 33348 | museum `innerDoor`, `display[15]`, `arrive` | |
| POKE 33384, POKE 33414 | museum `openSouth` | |
| POKE 34142 | castle `warlordScene`, once | |
| POKE 34297 | castle `callJailer`, `killJailer` | |
| PEEK 36480, PEEK 36481 | town `visit`: where you come in | |
| POKE 36512, POKE 36736 | castle `tread`: the way back closes | |
| POKE 47360 | town `healerGone` | |
| POKE 49161, POKE 49162, POKE 49163 | `commands` of each place | |
| SYS 49188 | the long texts | |
| SYS 49194 | whoever plays. After 8 x 256 turns of the waiting loop at the first game speed the original passes by itself (command 11) | |
| SYS 49200, SYS 49293 | core `yes`, `pick` | |
| SYS 49203 | core `chooseArm`, `chooseHeld`, `chooseItem` | done |
| SYS 49206 | `lowAt` of each place | done |
| SYS 49239 | core `way` | done |
| SYS 49257 | core `amount` | done |
| SYS 49260 | core `sort`, rules `tidy` | done. The ledger calls it a window; it also sorts the packs |
| SYS 49269, SYS 49275 | `find`, `clear`, `healerGone` in `src/town/ground.ts` | |
| SYS 50950, SYS 50944, SYS 50992 | core `sound`, `tone` | |

Calls through a variable: `SYS Q1`, `Q2`, `Q3` are 50950, 50944 and 50992. `SYS Q` in the two casinos places the cursor. `POKE S`, `S2`, `S3`, `N` in 122 write the castle's map (`castle.changed`); `POKE S1` there is `alarmLevel`; `POKE V7` and `PEEK(V7)` in 118 are the dungeon's map (`dungeon.changed`); `PEEK(N)` in 154:25320 are the town's own numbers.

### Without

| Address | |
| --- | --- |
| Drawing: POKE 1327, POKE 2040, POKE 2775, PEEK 4288, PEEK 4289, POKE 4304, SYS 4864, SYS 4867, SYS 5891, POKE 5896, SYS 6160, SYS 6172, SYS 6190, SYS 11285, SYS 11297, SYS 11300, SYS 11306, SYS 20492, SYS 27776, SYS 27779, SYS 28752, SYS 30048, SYS 30054, SYS 30057, POKE 30060, POKE 30061, POKE 30062, POKE 30064, POKE 31164, POKE 31165, POKE 31276, POKE 31277, POKE 33388, POKE 33500, POKE 34035, POKE 34147, PEEK 36546, POKE 48896 | the state behind each picture is in a field above |
| Loading, saving, the demonstration: POKE 4289, POKE 7168, POKE 9216, PEEK 15360, POKE 15360, SYS 28672, POKE 29184, POKE 32769, PEEK 36864, POKE 36864, SYS 49185, SYS 49245, SYS 49248, SYS 49272, SYS 49278, SYS 49281, SYS 49284, SYS 49287 | |
| Windows, waits, colours: SYS 49191, SYS 49197, SYS 49209, SYS 49212, SYS 49218, SYS 49221, SYS 49224, SYS 49230, SYS 49242, SYS 49263, SYS 49266, SYS 49290, SYS 49296, SYS 49330, SYS 49333, SYS 49336 | |

The hardware's own cells (53248 and up) and BASIC's and the system's (below 1024) carry no rule but two: the border's colour in the lower fortress (122:1607), which is `castle.alarmLevel`, and the floor's in the museum (13A:4045), which is `museum.dim`.

## Contests played by hand

All four games keep the original's rules, odds and payments; how they are presented is the page's affair.

Flip-Flop and the stadium need a quick hand, so the page has to run them, yet the rules must decide. Both are therefore small machines of their own, made from a seed, with no clock: a page advances them as time goes by, a test or a bot as fast as it likes.

- The rule asks `{ ask: 'contest', contest, seed, terms }`, with `seed` from `seedOf(g)` in `src/contests/chance.ts`, and takes numbers as the answer. Nothing a page answers can break the rules: what is not a number that could be is put right.
- **Flip-Flop.** `Board` in `src/contests/flipflop.ts`, a `tick()` being a sixtieth of a second; one bumper of 32 turns every `interval` + 1 ticks. `drop(board)` lets the ball fall by the ledger's rule for SYS 20495. `boardOf(question)` makes the board as it stands when the question is put. The page runs it `terms.scramble` ticks at an interval of 2, then on at its own interval until the player lets go, and answers `{ ticks, bucket }`: `ticks` from the end of the scramble. The rule makes its own board from the same start, runs it that many ticks and drops the ball, so the page cannot be wrong about who won. At `terms.limit` time is up, and then it is bucket 6. If the page let the bumpers turn while the hero was betting, as the original did, it says for how many ticks in `before`. One seed serves a visit: the bumpers keep their state from ball to ball.
- **The stadium.** `Arena` in `src/contests/stadium.ts`: `step(turn, fire)` is one beat, `beats` says how many there are in a second, `news` what the last one brought. `arenaOf(question)` makes it. The answer is `{ hits, last }`, as they stand in it when it is `over`; `last` is the side the last bolt came from, which the next wave needs. The rule cannot check the hits, only keep them within what is possible.
- Chance inside both is an even source on the seed, `machine` in `src/contests/chance.ts`; every other throw of the four contests is `fair` there. That file is the one place to change where they come from. Paul's decision: truly uniform, in the original's ranges (0 to 31 for a bumper; 0 to 255, 0 to 3 without a repeat, and 0 to 31 in the stadium).

A bot answers by running the machine itself: `test/contest-player.ts` shows how, with the time a hand takes.

What lies on the table in any of the four is `table` in the state, so a page can draw it after loading too. The events `game`, `card`, `ball`, `dice`, `bid`, `challenge` and `wave` say what moves.

## Left out on purpose

- Disk, cartridge and character-disk handling, the roster of eight characters, `LOAD`, bank switching.
- Tamper and copy checks: `PEEK(511)`, `PEEK(784)` (154:4020), the disk's lines 14E:1303 and 27000 to 27010, the store in file 10F.
- Screen housekeeping: windows, cursors, colours, figures, waiting loops, "press to continue".
- Game speed. It only made waits longer.
- Looking at the inventory costs no turn here. In the original it did: whoever stood before you struck while you looked.
- The demonstration (117) and the help page for Stones (134).
- Restoring the voice-3 noise as the casino's source of chance: Paul chose a true one.
