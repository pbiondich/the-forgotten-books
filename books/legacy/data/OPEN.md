# What is open, doubtful or decided

Nothing here stops the work. Each point says what we know, what the data does about it, and what would settle it.

## Decided by Paul (in the data, not to be reopened)

1. Bank interest counts at most 5,000 of the balance: `tables/services.json`.
2. LEAVE lets you walk out of town only when V8 is 0 as well: `tables/services.json`, `leaving`.
3. Exhibit 1 says YOU HAVEN'T USED THIS EXHIBIT also when EX%(1)=1: `text/programs.json`, `13A:4163`.
4. Fortune 20 has the disk's words: `text/messages.json`.
5. PEGASUS SETS YOU DOWN is also said at the end of the flight out: `14E:3450`, `tables/journeys.json`.

Also his: truly random numbers in the gaming houses, and the stray write in file 10F is left out.

## Slips of the original. Someone must decide whether to keep them

The data keeps all of them as they are.

6. **Fewer meals for the hungry.** A friendly traveller offers food with a chance of .45, but .25 when you have less than 50 days. The line (`14E:4100`) most likely meant .65.
7. **The gas trap mends the wrong wall.** `122:1730` writes door cells at (57..59,32) of castle level 2, in the great hall. The gas room is at x 11..23, y 79..89. Kept in `maps/castle-2.json`, `changes`.
8. **A fortune nobody hears.** Fortune 36, YOU MAY FIND THE EVIL FORTRESS. DON'T GET TRAPPED, is in the store, but the counter turns back before it (`154:8570`). Mended by Paul on 26 December 2026: it is told, as the last of 37 ([decisions](../docs/decisions.md)).
9. **Travel words.** XAMINE says AVERAGE, EASY or SLOW, and the numbers behind do not always agree (`tables/terrain.json`).
10. **Mountains by the sea** cost 2 where others cost 15. Nobody knows whether that was meant.
11. **People who never wake.** Thornberry lists 28 and uses 25, Laingsburg 10 and 9, the first fortress level 39 and 32: a gap in the list ends it. Kept as in the file, with `activePeople`.
12. **Misprints** in the words (SCEPTOR, MILLENIA, WHENVER, FOWARDS, MAGNIFICIENT, CHARACTER DICK, TO FAR) are kept for the copy edit.

## Where the research was wrong, or said something else

The data has our reading. `research/` was not changed.

13. **Town code 219.** The ledger calls it a barrier that the caretaker's news takes away. The picture shows the healer. When the news comes true in Big Rapids, Laingsburg and Holy Point, his figure and his service are cleared: the healer is gone. That fits HEALER IN HOLY POINT IS NOW MISSING. It fits less well in Big Rapids, where the news speaks of a merchant.
14. **Creatures by ground.** The analysis has the creatures of mixed terrain and grassland the wrong way round. `14E:1604` counts from TC+1: mixed 3 to 6, grass 11 to 16.
15. **Hitting outdoors.** You hit when RND is below the chance (`14E:8020`), not above it.
16. **Psycho strength** makes blows 2.5 instead of 1.5, not weaker. A fall through a hidden hole hurts 1.6 times as much, not .4.
17. **Armour** is numbered 9 to 13, not 1 to 5.
18. **Tile files** hold 192 shapes, a colour for each, then two background colours. The research took them for 216 shapes.
19. **The fortress beyond its edge** is tile 75 (sea), by -1 for true. The ledger says 133.
20. **Flip-Flop.** The bucket table of the minigame analysis does not hold. The ledger's, run in all 256 cases, is used.
21. **The castle's name** is Kelfor (exhibits 8 and 11). ISLE CITY CASTLE in the map recovery is not in the game.
22. **Long texts** in the BASIC analysis are cut in the wrong places and show pauses as letters. They were read again from file EFF.

## Not known

23. **Pictures without a name:** five pieces of art have `namedBy: "nobody"` and say what can be seen: `block-white-pale-blue-top`, `ladder-road`, `vegetable-patch`, `wall-thing-pale`, `red-floor`. Tile 111 of the brick towns is in no piece of art. For Paul's art: 159 more are named by eye (`namedBy: "eye"`). The game never says what they are, so look before you describe them.
24. **Stadium:** which bolt shape follows which was not traced (`unsure` in the index).
25. **Museum cell 130** is a wall like 128. What sets it apart was not found.
26. **Codes that no map uses:** castle 234 (YOU'RE IN A HIDDEN CORRIDOR can never be read), fortress 247 to 249. Command 16, the star, exists nowhere.
27. **ST%(32)** is written and never read. **D** is never used. **A$** points outside the start image, so its first value is unknown; every program sets it before use as far as the listings show.
28. **Sound 255** is asked for once (`14E:7110`) and writes nothing to the sound chip.
29. **Sounds made by the machine code of the stadium (173)** were neither traced nor named. Those of Flip-Flop (171) are described, not recorded. See `madeByTheProgram` in `sounds.json`.
30. **The character disk** (its directory and the save's layout) was not recovered. A rebuilt game saves in its own way. `start.json` says what must be kept.
31. **Names of the lands.** The game never prints TARMALON over a map, nor any name for the land behind the flight. `nameFrom` says whose names they are.

## What was checked, and how far

32. The step rules, the overworld classes, doors, chests, dungeon creatures and the ball of Flip-Flop were run by the research on the original code. Our test works out the class of every one of the 49,152 positions again from the rule and agrees.
33. **The formulas, services, items and journeys are read from the listings, not run.** They were gone through line by line, and that found mistakes of our own. A few may be left. When you write a rule, read the lines it names.
34. The shared routines at $C000 (choices, number entry, windows, inventory) are described from the way they are used, not from their code.
35. Prices were worked out in exact arithmetic. The nearest any comes to a whole number is .0027, so BASIC's rounding cannot have given another.
36. **The sounds were not listened to.** The SID player was checked against the traced writes, note for note. No recording is in the repository (`research/tools/render_with_vsid.py` makes them). `legacy_sfx_3.sid` holds the 29 calls the research had left open; their possible values were read from the listings.
37. The pictures of dungeons, museum, title, cards, dice and boards were made by running the original drawing code on the research's processor, and looked at. No real machine or emulator was at hand to compare them with. The colours are those the research chose; every Commodore looks a little different.
38. The disk release was compared by the research, not again here. Besides Paul's five there are small differences in the title menu (it prints MUSEYM and 0RANGE) and in saving. The cartridge is followed there.

## How it is laid out, and why

39. Maps are kept in the original's codes, not in tile numbers, because the codes carry the rules. Hexadecimal rows keep a map readable in a diff.
40. Listings and routines are here so that the next builder has the real rules at hand and `research/` stays closed.
41. The words of the original stand alone. Nothing was corrected, joined or moved. Entries follow the lines they are on, because that is where the game says them.
42. The SID files are copies (87 KB in all), because a book must not read `research/` when it runs.
43. Pictures come enlarged as well as in sheets, 7 MB in all, because Paul will draw from them. If the page needs less, take only `sheets/`, `index.json` and `tiles.json`.
