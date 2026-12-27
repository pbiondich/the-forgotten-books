# The data of The Book of the Ancients

Everything the rebuilt game needs to know about *Legacy of the Ancients* (Commodore 64, 1987): maps, pictures, tables, words, sounds, the new character, and the original's own programs. It was written by the tools in `../tools` from the recovered original in `research/`. You should not have to open `research/` to write the rules or the page. If you do, something is missing here: add it to the tools.

What is doubtful, unknown or was decided is in [`OPEN.md`](OPEN.md). Read it before you start.

    npm run data            # writes everything here again (about 15 seconds; Python 3.10 or later, nothing to install)
    npm test                # is it whole? also builds it once more and compares every file

Never edit a file here by hand, except this one and `OPEN.md`. A copy edit of the words goes beside `text/`, as in Landor (`data/copy-edit.json`), keyed by `key`.

## How to read it

- **Line numbers.** `14E:1302` is line 1302 of program 14E. The programs are in `listings/`, word for word. Where a table and a listing disagree, the listing is right. A piece of machine code is named by its number (`SYS 6199`) and described in `routines.json`.
- **BASIC's true is -1.** `1.5-(VE>0)` is 2.5 when VE is above 0. The tables have this worked in already. The listings do not.
- **Paul's decisions.** Where the disk release was chosen over the cartridge, the entry has `"decision": "<id>"`, the version to follow, and the cartridge's beside it. There are five. The ids are those of `research/extraction/legacy-rule-decisions.json`. Do not extend them to other places.
- **Marks of doubt.** `how` says whether the research ran the original code, read it, or inferred. `unsure`, `open`, `withoutMeaning`, `note` say the rest. Nothing was smoothed over.
- **Whose words.** Names in capitals are the game's. Names in small letters are ours (`namedBy`, `nameFrom` say so).

## The files

| File | What it holds | Where it comes from |
|---|---|---|
| `start.json` | a new character: 79 variables, 21 arrays, ST%(0..37) and EX%(0..16) one by one, each with its meaning, and what a save must keep | file 112 (a photograph of BASIC's memory); `state-index-usage.json` |
| `routines.json` | what each piece of machine code does that the programs call | the four `interface-ledger/legacy_*.json`; the shared routines at $C000 are read from their use |
| `sounds.json` | `events`: each of the 249 calls for a sound, what is happening, and which sound. `sounds`: each sound by name, with SID file and song | the listings; `media/sid`, `media/audio-traces` |
| `sounds/*.sid` | the original effects and the theme. `legacy_sfx_3.sid` is made here | the original sound program |
| `listings/*.bas` | the 17 BASIC programs. 17E is word for word 153 and left out | `legacy-basic-analysis.json` |
| **maps/** | | |
| `maps/index.json` | the 23 maps, with kind and tile set | |
| `maps/tarmalon.json`, `three-sisters.json`, `flight.json` | the three lands: cells, class of ground for every position, the places on them | files 14F, 150, 151 |
| `maps/expansion.json` | the 2x2 cells behind each of the original's squares | file 10B |
| `maps/towns/*.json` | twelve towns: outside, the inside of every house, doors, people, shop signs, prices, stock, entrance | files 155 to 16C |
| `maps/castle-1.json`, `castle-2.json`, `fortress-1.json`, `fortress-2.json` | halls, chests, guards, arrival, and in `changes` everything that alters the map while you play | files 124 to 12B |
| `maps/dungeon-1.json` to `dungeon-3.json` | eight levels each | files 11C to 11E |
| `maps/museum.json` | the museum, its exhibits, coins and doors | file 13B |
| `maps/meanings.json` | what a code in a map means, by kind of map: tile drawn, what it stops, what it triggers, service, door and key, chest, stairs | `routines.json`, the listings, the drawing code in 10F |
| **tables/** | | |
| `tables/creatures.json` | the 32 outdoor creatures | file 112 |
| `tables/dungeon-creatures.json` | the twelve in the dungeons, which have no numbers of their own | 118 |
| `tables/terrain.json` | classes of ground: cost of a step, chance of creatures, who lives there; rafts and storm water | 14E, SYS 11264 and 11273 |
| `tables/equipment.json` | weapons, armour, qualities, prices worked out, how shops choose their stock | file 112, 154 |
| `tables/items.json` | the 29 possessions: what each does, where it comes from, what is lost at death | file 112, all programs |
| `tables/towns.json` | where the towns lie, which houses each has, its prices | the town files |
| `tables/services.json` | what each house does for SPEAK and for ROB; alarm, jail, debts, letters, coins | 154 |
| `tables/levels.json` | hit points by level, the ladder of deeds the caretaker goes by, coins on offer, the two clocks | 13A, 14E |
| `tables/commands.json` | the 19 commands, their keys, and where each exists | file 112, 101 |
| `tables/chests.json` | what the 42 castle chests hold | file 112 |
| `tables/journeys.json` | from where to where, and what is set on the way; the flight; after a death | 13A, 14E, 118 |
| `tables/gaming.json` | Blackjack, Flip-Flop, Stones of Wisdom, the training stadium | 16D, 16F, 177, 172, files 171 and 173 |
| `tables/formulas.json` | 38 formulas: fights, traps, finds | the listings |
| **text/** | | |
| `text/programs.json` | the 1,123 texts of the programs, with key, condition, colours, and the BASIC itself | the listings |
| `text/messages.json` | the 36 fortunes that are told, one that never is, and everything the museum and the caretaker say | file EFF; the disk's for fortune 20 |
| `text/machine.json` | texts inside machine code (inventory, choices, titles of the exhibits) | files 101, 13B, 171 |
| `text/names.json` | names: weapons, items, towns, creatures, commands, shop signs | file 112, the town files |
| **pictures/** | | |
| `pictures/index.json` | 328 pieces of art, each on its own: what it is, where, size, colours, frames, and its enlarged picture | the graphics files, drawn by the original code where it takes code |
| `pictures/tiles.json` | the seven tile sets, tile by tile: in which maps, and part of which piece of art | files 110, 111, 115, 11F, 12C, 12D, 13C |
| `pictures/sheets/*.png` | the same in original size, laid out for a game | |
| `pictures/large/` | one enlarged PNG for every piece of art and every tile, whole pixels, no smoothing | |
| `pictures/places/*.png` | every town, castle, fortress and land as one picture; towns also with the roofs off (`-open`) | |

## What a rule writer must know

**Places and sizes.** In towns, castle, fortress and outdoors every figure covers two by two cells, and x, y is its upper left cell. A trigger or service counts when the highest code under the four cells is that code. In dungeons and museum you stand on one cell and face a way: 0 north, 1 east, 2 south, 3 west. Outdoors x and y are the cell plus 64, so the game's (178,106) is `rows[42]`, cell 114.

**Rows.** Two hexadecimal digits a cell. `parseInt(row.substr(2*x, 2), 16)` or `Buffer.from(row, "hex")[x]`. To draw a town, castle or fortress cell, go through `draw` in `maps/meanings.json`: services, triggers and secret ways are codes that look like floor or wall.

**Towns.** The map shows roofs. Each house in `buildings` has one or more `parts`: rectangles of cells that change places with the map when you step on a floor code 32 to 39, and back on 40 to 44. Which house: the first in `doors` less than 4 away in x and in y. The order matters. A fight or a theft inside makes the change stay.

**People.** `people` keeps the original's gaps (`null`) and `activePeople` says how many of the list ever wake up. The rest are in the file and never appear.

**Time.** Two clocks, TQ (turns) and TM (days): `tables/levels.json`, `clock`. Shops, groups of creatures and finds grow with TQ, so a rebuilt game must count it as the original does, with .03 a step in town and .5 in the museum.

**Text.** One saying is often several entries, because the original prints a line at a time: `passage` ties the lines of a paragraph together, `runsOn` ties an entry to what is printed after it. `{X}` is a value. In `use`, `disk` marks texts about saving that a rebuilt game replaces. Fortunes are `fortune:0` to `fortune:36`, the long texts `message:37` to `message:76`.

**Pictures.** Colours are the machine's sixteen, by number. Every PNG has them as its palette in that order, and entry 16 is see-through. `card` on the outdoor creatures is the patch the original puts behind them. Nothing was redrawn. `large.scale` is how many times it is enlarged.

**Sounds.** Any SID player will do (6581, NTSC, 60 calls a second). Cut the first half second of an effect. `holds` and `ends` say which go on until something stops them.
