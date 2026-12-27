# Doubts, slips and calls

What concerns the maps, tables, words and pictures is in [data/OPEN.md](../data/OPEN.md). Everything that is uncertain about this book's rules, everything odd in the original that was kept, and every decision a builder made without being able to ask. Add to it; when something is settled, say so beside it and leave it.

## Calls that were made

1. **The rafts and the museum's door.** On the cartridge, going into the museum from Tarmalon (14E:1205 to 3111, 3115) throws away every raft and puts back those that were written down at the last save, so a raft bought since is gone. The disk goes in without touching them. This difference is not among Paul's five, and `RECOVERY_NEXT.md` lists the line as "not a rule"; it is one. This game counts as saved after every turn, and then the cartridge's way comes to the same as the disk's: the rafts stay. Followed so. The test names it as a meant difference.
2. **A save is whole.** The original wrote out BASIC's memory, and on loading began the place anew: guards, beasts and doors back at their beginnings, dice wherever they were, and a fifth raft (place 0) forgotten. Here everything comes back as it was.
3. **Looking at the inventory costs nothing.** In the original it was a turn, so whoever stood before you struck. Inventory, game speed and saving are the page's here.
4. **Time does not pass by itself.** The original passes your turn after about 2,000 turns of a waiting loop for each step of game speed. The rules offer `pass()`; whether a page calls it is for the page and for Paul.
5. **All chance is one evenly spread source**, as the plan asked. The original's BASIC used the Commodore's RND, and its machine code a small generator with a cycle of a few hundred. The odds are the original's (a shelf loses a quality 65 times in 256). Paul decided this for the casino; for the shelves and for the side a guard goes round by, it is this builder's call.
6. **The last spell chosen** (`magic`, MT) is one thing here. In the original the open country and dungeons keep an item's number in it and towns a place in a menu. Somebody who threw a bolt in a town, had no spells left and asked for magic outside would then throw the gold armband, lose it, and never leave the museum by its door again. Not reproduced. **Settled by Paul, 26 December 2026: leave it out.**
7. **"Check your supplies!!"** after a faint is said by the original whether or not anything is gone, except in one case on a doorstep where a left-over number is 0. Always said here.
8. **Guards at the top of a map.** The original lets one step off it, and he is gone. Here he stays. It has not been checked whether any real map lets it happen.
9. **Words.** Capitals became sentences, quotation marks curly, nothing was reworded, and the original's spelling stays ("Sceptor"). Names of things and creatures have capitals, qualities do not. All for Paul's copy edit.
10. **Pegasus waiting to take you home** is a raft at (175, 76), as in the original, which draws it as something else. A page must do the same: on `road.land` 2 every raft is Pegasus.
11. **A fault in the rules** puts the game back to where it was before the turn and throws, so that a page can say so and go on.

## Slips of the original that are kept

What a player might notice, and might be asked about one day:

- Somebody short of food (under 50 days) is offered food less often than others, 25 times in 100 and not 45: a minus sign where a plus was meant. [14E:4100]
- Mountains beside the sea cost as little as the sea, 2 and not 15. [SYS 11273]
- "Mixed terrain" has four creatures of its own (Eaton Warrior to Huggyn) and grassland six (Wind Stalker to Ventro Flailer). The line before, which gives the chance of a meeting, takes the two grounds in the other order, so one of the two lines probably has them exchanged. Which was meant is unknown. [14E:1302, 1604]
- Getting off a raft puts you on whatever is beside it, mountains and open water too, and the next creature may still come out of the water. [14E:1913]
- A weapon taken from you in a faint still counts for your blows until you choose another or go somewhere. [14E:1374, 2050]
- With less than one hit point left, but not none, you fight on. [14E:1367]
- Asking about a castle's door in the middle of a fight turns the creature's name and its loot into a strider's, or on the fortress's island a farmer's; asking about a dungeon counts as having been stopped once. [14E:6103, 6105]
- A stranger's weapon is praised by one step more than it deserves about half the time. [14E:4220]
- Choosing a weapon or armour at sea starts the storm afresh. [14E:30650]
- Dying sets the day a loan is due to 100 at the earliest, also for somebody who owes nothing. [14E:417]
- With five rafts lying about, a sixth makes the original forget one. [SYS 11270]
- No more than three guards ever stand in one row near you: that was all the machine could draw. [SYS 6157]
- Two towns, Thornberry and Laingsburg, have guards on their map who never appear. [SYS 6154]

## Wrong in the research files

Found by running the original's own lines. Nobody has changed the files.

- `legacy-machine-code-analysis.json`: with Psycho Strength a blow counts 2.5 against 1.5, not 0.5 (yes is -1). A hidden hole hurts 1.6 times as much, not 0.4. Grass and mixed ground have their creatures the other way round. Display 10 (EX%(10)) is "The lost displays"; the tapestry is 8.
- `interface-ledger.json` has no reading for the 37 calls of the resident code (49185 to 49336), although `RECOVERY_NEXT.md` calls the ledger complete. Most carry no rule. Six do, and were read here from the disassembly: 49194 (passes by itself), 49200 and 49257 (what can be answered), 49203 (what can be chosen), 49206 (the warning) and 49260, which also **sorts the packs**. Without that, "place 4 is empty" would not mean "there is room". The sorting was checked by running the code; the others were only read.
- Story number 35 and town tile 219 are not a barrier that opens, as the ledger has it. When the Caretaker has told his bad news of Big Rapids, Laingsburg or Holy Point, the healer there is gone [13A:4473, 154:970]. The builder of the data found it from the pictures; the lines agree.
- The builder of the data came to the same readings of Psycho Strength, the hidden hole and the creatures by ground without having seen this list.
- `interface-ledger/legacy_low_2C00_misc.json` is right to the last case that was tried.

## Uncertain

- ST%(32) is set to -99 at a death and in a new hero, and never read. EX%(16) exists and is never used.
- Sums are made with more digits here than on a Commodore. A result that falls within a hair of a whole number could be one different. The interpreter in the tests shares this, so it would not show.
- On the real machine the sea moves, and a wave could now and then make a mountain by the sea cost 15 after all (the ledger says so). Not reproduced.
- Whether RND(0), which the castle uses in three places, is meant to differ from RND(1). It draws from a clock on the Commodore. Treat it as any other throw.
- What opens the fortress's doors, if anything (the ledger's own question). For whoever ports the castle.
- Rules that were not compared with the original's lines yet are only the formulas for places not ported; each was held against its own line in `test/rules.test.ts`, but not in the course of a turn.

## For Paul, some day

- The food offer the wrong way round, and the strider at the castle's door: kept, because everything is. Say if either should go.
- Whether a page should let time pass by itself, as the original did.
