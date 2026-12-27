# Doubts, slips and calls

What concerns the maps, tables, words and pictures is in [data/OPEN.md](../data/OPEN.md). Everything that is uncertain about this book's rules, everything odd in the original that was kept, and every decision a builder made without being able to ask. Add to it; when something is settled, say so beside it and leave it.

## Calls that were made

1. **The rafts and the museum's door.** On the cartridge, going into the museum from Tarmalon (14E:1205 to 3111, 3115) throws away every raft and puts back those that were written down at the last save, so a raft bought since is gone. The disk goes in without touching them. This difference is not among Paul's five, and `RECOVERY_NEXT.md` lists the line as "not a rule"; it is one. This game counts as saved after every turn, and then the cartridge's way comes to the same as the disk's: the rafts stay. Followed so. The test names it as a meant difference.
2. **A save is whole.** The original wrote out BASIC's memory, and on loading began the place anew: guards, beasts and doors back at their beginnings, dice wherever they were, and a fifth raft (place 0) forgotten. Here everything comes back as it was.
3. **Looking at the inventory costs nothing.** In the original it was a turn, so whoever stood before you struck. Inventory, game speed and saving are the page's here.
4. **Time does not pass by itself.** The original passes your turn after about 2,000 turns of a waiting loop for each step of game speed. The rules offer `pass()`; whether a page calls it is for the page and for Paul.
5. **All chance is one evenly spread source**, as the plan asked. The original's BASIC used the Commodore's RND, and its machine code a small generator with a cycle of a few hundred. The odds are the original's (a shelf loses a quality 65 times in 256). Paul decided this for the casino; for the shelves and for the side a guard goes round by, it is this builder's call.
6. **The last spell chosen** (`magic`, MT) is one thing here. In the original the open country and dungeons keep an item's number in it and towns a place in a menu. Somebody who threw a bolt in a town, had no spells left and asked for magic outside would then throw the gold armband, lose it, and never leave the museum by its door again. Not reproduced.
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

## The towns

Everything about `src/town.ts` and `src/town/`, in the same order as above.

### Calls that were made

1. **A killing is forgotten in jail.** Whoever kills a merchant and is not found out yet (V8 counts his steps), then robs the bank or the mint and is overwhelmed, sits in jail with the count still running. The jailer does not answer while it runs, and when it is up the alarm goes, and he does not answer because of that. No guard can reach into the cell, nothing can be struck through the bars, LEAVE is refused: in the original the game is over there and then, without saying so. Here the count stops with the jail. It is the one rule of the towns that differs from the original, and `test/town.test.ts` names it.
2. **Remembered and in debt.** When the guards remember you, the original does not look whether the lender is waiting (154:25100 jumps over it) and leaves in that variable what the open country last kept there, the number of creatures of the last meeting. So after a stay in jail the shops might or might not serve you. Here they do.
3. **The spell last chosen** is an item's number here (call 6 above). The town's menu still shows flame, bolt and nothing, had or not, and stands on the flame unless the bolt was last.
4. **Lists.** A shop's list is the choices of its question, with prices. Where the original had a heading over a part of the list (“dungeon use only”) or a note beside an entry (“not needed”), it stands in brackets behind the name. “Gold: 123”, “Items” and “Prices” over the lists and “Press key to continue” are left to the page.
5. **The fortunes** are in `src/words/town.ts` as `fortune0` to `fortune35`, which are `fortune:0` to `fortune:35` in `data/text/messages.json`. They come from no BASIC line, so their place is empty there, and a test holds them to that file.
6. **A letter’s name.** The original renames the mail in your pack after the town it is for (“Thornberry Mail”, 154:4398). Here the pack says Mail and `dealings.mailTo` says where; the page can put it together.
7. **Less than no gold.** A shop can be made to end up with a negative offer (see below), and somebody who takes it owes gold. The fortune teller’s price is then reckoned as for no gold; the original stops with an error on the root of a negative number.
8. **A game saved in a town before the towns were built** has no visit in it. LEAVE leaves; anything else begins the visit.

### Slips of the original that are kept

- The bank adds the interest before anything else, but writes down the day it was reckoned to only when it tells the balance. Whoever then asks for nothing, or has nothing to deposit, is paid the same interest again the next time, as often as he likes. The disk has the same. [154:5008, 5030, 5070]
- With more than three rafts bought, asking for one in Alanville takes away the raft you had longest, also if you then do not buy. [154:5201]
- Of spells you may carry 100, of Kill Flash 20. But somebody with gold for only one of them is sold it without a question and past that number. [154:4960]
- A robber whose hands are full loses his poorest weapon or armour for the new one. If it was the one in use, the new one is in use and goes on counting as the old, until he chooses again. [154:4791]
- A counter goes on serving after its merchant is dead, once the alarm is over (which only jail brings about). [154:4100]
- A merchant who will not let you rob him may offer you a museum coin in the same breath. [154:6565, 9000]
- In haggling, somebody who asks much more than the last time is sent away only half the time. The other half the shop’s own offer falls, also below nothing, and may be taken. [154:7400-7470]
- An overdue debtor without any gold gets 14 more days, every time. [154:8060]
- The jailer has your name put down as wanted, and leaving the town with the alarm down strikes it off again. So the guards remember only those who leave with the alarm up. [154:8980, 1730]
- Someone overwhelmed in the house of a mint he has just robbed leaves its roof off. It goes on over him when he next goes in, and off as he comes out. He can always get out again. [154:903, 8820]
- “Purchase how many Healing Herbss?”: an S is put behind every name. Kept for the copy edit. [154:6155]

### Wrong in the data

- `maps/meanings.json` says of tile 219 that the three cells after it are cleared. It is the cell itself and the two after it: SYS 49269 gives the place of the tile it finds, not of the next one. The port map said the same and is put right.

### Uncertain

- Whether the store of the houses in the original also loses anything else when every 206 in it is made 0 (154:971). In the three towns where it happens it does not: compared byte for byte.
- The contests and the Guardians were not there yet. The tests put a guest in their place who does nothing, or says that the house has closed. What the town does before and after them was compared; what they do to the town’s own state (nothing, by the listing) must be looked at once more when they are in.

### For Paul, some day

- The bank’s interest for nothing. It is the only slip here that makes gold without end. Kept.
- Whether the raft in Alanville should go only when a new one is bought. Kept.
