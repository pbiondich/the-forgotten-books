# Doubts, slips and calls

What concerns the maps, tables, words and pictures is in [data/OPEN.md](../data/OPEN.md). Everything that is uncertain about this book's rules, everything odd in the original that was kept, and every decision a builder made without being able to ask. Add to it; when something is settled, say so beside it and leave it.

## Calls that were made

1. **The rafts and the museum's door.** On the cartridge, going into the museum from Tarmalon (14E:1205 to 3111, 3115) throws away every raft and puts back those that were written down at the last save, so a raft bought since is gone. The disk goes in without touching them. This difference is not among Paul's five, and `RECOVERY_NEXT.md` lists the line as "not a rule"; it is one. This game counts as saved after every turn, and then the cartridge's way comes to the same as the disk's: the rafts stay. Followed so. The test names it as a meant difference. **Settled by Paul, 26 December 2026: the rafts stay.**
2. **A save is whole.** The original wrote out BASIC's memory, and on loading began the place anew: guards, beasts and doors back at their beginnings, dice wherever they were, and a fifth raft (place 0) forgotten. Here everything comes back as it was.
3. **Looking at the inventory costs nothing.** In the original it was a turn, so whoever stood before you struck. Inventory, game speed and saving are the page's here.
4. **Time does not pass by itself.** The original passes your turn after about 2,000 turns of a waiting loop for each step of game speed. The rules offer `pass()`; whether a page calls it is for the page and for Paul. **Settled by Paul, 26 December 2026: time passes; the page calls it** (how, is in `decisions.md`).
5. **All chance is one evenly spread source**, as the plan asked. The original's BASIC used the Commodore's RND, and its machine code a small generator with a cycle of a few hundred. The odds are the original's (a shelf loses a quality 65 times in 256). Paul decided this for the casino; for the shelves and for the side a guard goes round by, it is this builder's call.
6. **The last spell chosen** (`magic`, MT) is one thing here. In the original the open country and dungeons keep an item's number in it and towns a place in a menu. Somebody who threw a bolt in a town, had no spells left and asked for magic outside would then throw the gold armband, lose it, and never leave the museum by its door again. Not reproduced. **Settled by Paul, 26 December 2026: leave it out.**
7. **"Check your supplies!!"** after a faint is said by the original whether or not anything is gone, except in one case on a doorstep where a left-over number is 0. Always said here.
8. **Guards at the top of a map.** The original lets one step off it, and he is gone. Here he stays. It has not been checked whether any real map lets it happen.
9. **Words.** Capitals became sentences, quotation marks curly, nothing was reworded, and the original's spelling stays ("Sceptor"). Names of things and creatures have capitals, qualities do not. All for Paul's copy edit.
10. **Pegasus waiting to take you home** is a raft at (175, 76), as in the original, which draws it as something else. A page must do the same: on `road.land` 2 every raft is Pegasus.
11. **A fault in the rules** puts the game back to where it was before the turn and throws, so that a page can say so and go on.

Museum:

12. **The hero comes in with fresh eyes.** Two of the original's variables keep what the last program left in them. One (V3) makes the first bump into a wall play the torches' sound once more when it happens to be 1; here it starts at 0. The other (V2) is the display last read; no case is open on coming in, so it cannot matter, and here it is 0.
13. **Looking at the inventory changes nothing.** In the original it also turned the light up in the dark part and closed an open case, because it drew the view anew (13A:2100, 30500). Inventory is the page's here (3).
14. **The Caretaker's own count at the end.** Spoken to with S when the medal is due, the original writes a left-over number into EX%(14) as it loads the ending. Here the count stays as it is. Nothing reads it afterwards.
15. **After Stones of Wisdom** the original loads the museum anew, so the inner doors shut again if they were not open for good, the knife's case opens again, and the hero stands turned as he was. The same here, in one turn: `stones` is played inside the turn that paid the coin, then the museum begins again (`entered` is told).
16. **While the ending is not built**, the hero comes back into the museum after the medal. The line goes when `ending` sets `over`. **It does now**, so that line in `museum.ts` (`medal`) is never reached and can go.
17. **Titles and questions.** "WOULD YOU LIKE TO GO TO" and "DO YOU WANT TO" are put together from pieces in the original; here each question is a whole line, for the copy edit. Hyphens that only broke a line are gone ("PASS-WORD"); "north-east" keeps its own.

Contests and story:

18. **A bid that nobody can top.** When the dealer at Stones has bid all the dice there are and in sixes, or more than there are, the original still offers you a bid, asks for one of no numbers, writes its list over its own program [SYS 49200, $AF03] and is lost for good. Here only the challenge is offered then. It happens about once in two thousand rounds. [177:230]
19. **The Baron and the fallen fortress.** Spoken to again, he marks you again and sets story number 18 back to 1 [12E:300]. Kept while the Compendium is still to be won. But once the fortress is rubble (4) it stays 4: otherwise the bandits could take the Compendium from a hero who has brought it home that far, which Paul has closed, and from level 6 on Pegasus will not fly a second time.
20. **How long Flip-Flop waits** is reckoned, not read: the original counts BASIC loops (seven passes at the easiest level and five at the hardest, with 28 to 21 looks at the keys in each). Taken as 14.5 sixtieths for the empty loop and 1.8 for a look, which makes 7.6 seconds at the first level and 4.4 at the last, and 108 sixtieths for the quick turning before each ball. A tenth more or less would not surprise. The bumpers and the ball go by the machine's own clock and are exact.
21. **One throw for a seed** is made where the original's machine code used a source of its own: one for a visit to Flip-Flop, one for a wave in the stadium. The random numbers inside are even ones in the original's ranges, by Paul's decision.
22. **The button in the stadium is up as a wave begins.** The original looks at it once more before the first beat, so somebody who holds it down already shoots up to three beats earlier, some hundredths of a second.
23. **What touches what in the stadium** is reckoned from the original's own figures, dot by dot, in the lines that the screen drew since the last beat, because it left that to the video chip. The chip's lines are taken to begin where the interrupt was asked for; the real machine is a few lines later.
24. **The bumpers' haste.** They turn quickly (8) while the house pays or gloats, for as long as the original's waits come to; in practice they turned at 50 while you were asked whether to go on, which is left to the page (`before`).
25. **Instructions, briefing and practice** are asked for at each visit, as in the original. A page may answer for a player who knows the game.
26. **The credits** are said once. The original goes round with them for ever.

## Settled by Paul: slips that are not kept

All of his decisions are in [decisions.md](decisions.md). These two concern the open country. The comparison runs the original with the line as he wants it (`MENDED` in `test/original/basic.ts`), and one more test holds that line to the original's wherever they should agree.

- **Food from a friendly stranger.** The original has `.45+.2*(FO<50)`, and yes is -1, so somebody with under 50 days of food was offered it 25 times in 100 and everybody else 45. Now it is 65 and 45. [14E:4100] Mended by Paul, 26 December 2026.
- **The bandits after the fortress.** They take the Compendium from anybody of level 3 to 6 at the next meeting in the open, and now and then from a lower one. Whoever put off the Caretaker's call for level 7 came out of the fortress at level 6 and could be robbed on the way back to Pegasus, or later on Tarmalon if he carried it out of the museum again. The fortress is rubble by then, so the game was lost for good. Now nobody is robbed while story number 18 (`story.guardians`) is 4. Only one line ever sets that: leaving the fortress alive with the Compendium in hand [122:1850], and it is the very test that says "Only rubble is left" [14E:1204]. The Compendium can only be won back inside the fortress, so whoever has it at 0 to 3 has never lost it yet, and for him the bandits are the original's to the last throw. The throw for the ambush is made as before, so nothing after it shifts. [14E:1304] Closed by Paul, 26 December 2026.

Put right on the same day, from the list "Found while porting the museum" below: `data/tables/levels.json` (in `tools/make_tables.py`), `test/words.test.ts`, and the remark on the turquoise coin.

## Slips of the original that are kept

What a player might notice, and might be asked about one day:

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

Museum:

- A coin is gone and the display counts as used even if you then say no to the journey; only the herb, the pirates and the fountain take the count back, and none gives the coin back. [13A:4185, 4421, 4440, 4484]
- The knife or the staff is put in the fifth place of the pack whatever is there, so a fifth weapon is lost, and if it was in hand its kind still counts for blows until another is chosen. [13A:4350]
- Taking Thornberry's journey before the knife loses the knife for good, and the weapons' case gives the staff at once. [13A:4402]
- Reading the currency's text again, or not, pays each time a topaz coin is put in. [13A:4500]
- The light goes when you turn towards the dark at its edge, not when you walk into it, and stays gone if you leave the dark straight ahead, until you turn at an edge again. Walking backwards it goes when the square behind you is dark. [13A:1010, 1070]
- After the lost displays have opened the way south, the square you stand on counts as a plain one, not as one before a case, until you step. [13A:4580]
- The fountain's case counts as a torch when you look about you, because its number ends in 3. [13A:4015]
- Within one talk the Caretaker keeps his bad news back, so a hero who goes through a level in one visit never hears it, and the healer there stays. The healer of Big Rapids is lost after news of "a merchant". [13A:4251, 4256]
- From level 8 on the Caretaker's plain answer is "please look at the ancient artifact exhibit", whether or not the scroll is there. [13A:4456]
- The minimum of 500 gold in the currency room can never be needed: the least it pays is 700. [13A:4501]
- With the Compendium in hand from level 6 on, Pegasus is closed for good, also after it has gone home. [13A:30031]
- `learned` for Pegasus (bit 4096) is asked for when coins are offered and set by nothing, so diamond coins stay on offer from the last stage but one on. [14E:1276]

Contests and story:

- An ace that the dealer may not have, because his hidden card is one too, still counts as a card, so the ten that he always gets as his fifth comes one card early. [16D:315, 950]
- Five cards win only under 21. With exactly 21 the dealer plays on and may tie, since that line comes first. [16D:365, 366]
- At exactly 2,000 gold won you may go on playing, and yet leaving then counts as breaking the bank. [16D:693, 2000]
- The house at Flip-Flop looks at what you won in this visit before it grows harder, and forgets it when it does: `ahead` begins again at 1. [16F:2000]
- When the Stones dealer bluffs with another value he bids as many as the last of his dice shows, whatever that is; and when he bluffs with more dice, it is always sixes, because a loop had left a 7. [177:7815, 7820]
- He takes a tenth off a bid by the number of dice he cannot see and not by its value, because the same variable was used for both. [177:7655]
- His lists stand one behind the other, and a few sums read over the end of one into the next. Kept, by keeping the lists as they stood. [177:7910]
- There is no word for ten: ten dice of a value would be called " fives". [177:8023]
- A better mark at a school raises endurance or dexterity by the difference, and a worse one takes as much away again. So whoever has trained well should not come back tired. [172:2220]
- The first bolt of a visit to the stadium never comes from above. [$72F9]
- Only whoever listens to the briefing is offered practice. [172:200, 9300]
- The wizard makes the lesser of agility and endurance 36, also when it was more. [12E:250]
- The Baron marks you again whenever you ask, and the Guardians then begin again with their coin. See call 19. [12E:300]
- Somebody with five guard jewels would be congratulated and never told of the fortress. Nobody can have five, unless the dungeons are ported wrongly. [174:220]

## Wrong in the research files

Found by running the original's own lines. Nobody has changed the files.

- `legacy-machine-code-analysis.json`: with Psycho Strength a blow counts 2.5 against 1.5, not 0.5 (yes is -1). A hidden hole hurts 1.6 times as much, not 0.4. Grass and mixed ground have their creatures the other way round. Display 10 (EX%(10)) is "The lost displays"; the tapestry is 8.
- `interface-ledger.json` has no reading for the 37 calls of the resident code (49185 to 49336), although `RECOVERY_NEXT.md` calls the ledger complete. Most carry no rule. Six do, and were read here from the disassembly: 49194 (passes by itself), 49200 and 49257 (what can be answered), 49203 (what can be chosen), 49206 (the warning) and 49260, which also **sorts the packs**. Without that, "place 4 is empty" would not mean "there is room". The sorting was checked by running the code; the others were only read.
- Story number 35 and town tile 219 are not a barrier that opens, as the ledger has it. When the Caretaker has told his bad news of Big Rapids, Laingsburg or Holy Point, the healer there is gone [13A:4473, 154:970]. The builder of the data found it from the pictures; the lines agree.
- The builder of the data came to the same readings of Psycho Strength, the hidden hole and the creatures by ground without having seen this list.
- `interface-ledger/legacy_low_2C00_misc.json` is right to the last case that was tried.

Found while porting the museum:

- `data/tables/levels.json` has the hit points of the levels from 6 on too high (1800, 2400, 3100, 3900, 4800): line 13A:9004 adds 100 times a yes, which is -1, so 100 comes off. Right are 1600, 2200, 2900 for 6 to 8 and 4600 for 10, as `maxHpAt` in `rules.ts` has them. The game does not read the table. Not changed; it wants a line in `tools/make_tables.py`.
- `test/words.test.ts` compares nothing: its inner loop stands behind a `//` on the same line. With the loop put on a line of its own, every line of the core passes; the museum's long texts do not, because they are in no BASIC line but in the store (`message:37` to `message:75`), so the test must learn to leave out `museum.message*`. `test/museum.test.ts` holds those to the store and the rest to the program.
- `test/overworld.test.ts` went on into whatever place the hero entered, which was harmless while all of them were empty. It now keeps the others still (`test/original/still.ts`).
- A remark in `rules.ts` (`coinWanted`) calls the coin that is never sold the ruby coin. It is the turquoise one (stage 4, item 21); the ruby coin is on offer from stage 5 on. The rule itself is right.

Found while porting the contests:

- `data/tables/gaming.json` said that five cards "not over 21" win at Blackjack; it is under 21 (16D:365 comes before 366). Corrected in `tools/make_tables.py`, which now also writes where the stadium's bolts and arrows start and go, and their shapes.
- `minigame-machine-code-analysis.json` has the stadium's entry points wrong (7000 and 7015 are no such things) and says that its random numbers pick a target; the ledger has it right. What the ledger leaves out: a bolt that is stopped or shot keeps its place for twelve steps more, until its burst is over; it goes on moving while it bursts; and one arrow can take two bolts in one beat.
- `test/words.test.ts` could not find words that stand in DATA without quotation marks. It does now.

## Uncertain

- ST%(32) is set to -99 at a death and in a new hero, and never read. EX%(16) exists and is never used.
- Sums are made with more digits here than on a Commodore. A result that falls within a hair of a whole number could be one different. The interpreter in the tests shares this, so it would not show.
- On the real machine the sea moves, and a wave could now and then make a mountain by the sea cost 15 after all (the ledger says so). Not reproduced.
- Whether RND(0), which the castle uses in three places, is meant to differ from RND(1). It draws from a clock on the Commodore. Treat it as any other throw.
- What opens the fortress's doors, if anything (the ledger's own question). For whoever ports the castle.
- Rules that were not compared with the original's lines yet are only the formulas for places not ported; each was held against its own line in `test/rules.test.ts`, but not in the course of a turn.

- Museum: the pauses and colours inside the long texts are left to the page (`marked` in `data/text/messages.json`).
- Museum: that the texts in `data/text/messages.json` are cut and ended as in file EFF was taken from the data's builder; the comparison reads them from there.

## For Paul, some day

- Call 5.
- **Flip-Flop pays whoever can read it.** A player who follows the line and waits for one to an outer bucket wins about seven balls in ten at the easy level and makes one and a half times his bet on each, until the house grows harder and in the end closes at 800 gold and more (`test/contest-player.ts` plays so). That is the original's own rule, and its instructions say so ("as much skill as chance"). Ported as it is.
- **The Stones dealer is strong.** A careful player who only reckons wins about one match in four against him, and loses intelligence with each he loses. As the original.
- Stones that cannot be topped (call 18) and the Baron (call 19) are the two places where the original was not followed.
