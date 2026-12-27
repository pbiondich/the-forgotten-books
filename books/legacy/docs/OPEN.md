# Doubts, slips and calls

What concerns the maps, tables, words and pictures is in [data/OPEN.md](../data/OPEN.md). Everything that is uncertain about this book's rules, everything odd in the original that was kept, and every decision a builder made without being able to ask. Add to it; when something is settled, say so beside it and leave it.

## Calls that were made

1. **The rafts and the museum's door.** On the cartridge, going into the museum from Tarmalon (14E:1205 to 3111, 3115) throws away every raft and puts back those that were written down at the last save, so a raft bought since is gone. The disk goes in without touching them. This difference is not among Paul's five, and `RECOVERY_NEXT.md` lists the line as "not a rule"; it is one. This game counts as saved after every turn, and then the cartridge's way comes to the same as the disk's: the rafts stay. Followed so. The test names it as a meant difference. **Settled by Paul, 26 December 2026: the rafts stay.**
2. **A save is whole.** The original wrote out BASIC's memory, and on loading began the place anew: guards, beasts and doors back at their beginnings, dice wherever they were, and a fifth raft (place 0) forgotten. Here everything comes back as it was.
3. **Looking at the inventory costs nothing.** In the original it was a turn, so whoever stood before you struck. Inventory, game speed and saving are the page's here.
4. **Time does not pass by itself.** The original passes your turn after about 2,000 turns of a waiting loop for each step of game speed. The rules offer `pass()`; whether a page calls it is for the page and for Paul. **Settled by Paul, 26 December 2026: time passes; the page calls it** (how, is in `decisions.md`).
5. **Chance.** At first all of it was one evenly spread source. **Settled by Paul, 26 December 2026: the gaming houses keep truly even numbers, and everything else goes by the Commodore's own two generators, begun afresh for each new game** (`decisions.md`). Done on 27 December in `src/commodore.ts` and `src/dice.ts`; how it works is in `how-it-works.md`. Four calls in it:
   - *The original's own new beginnings are kept.* Its machine code begins its generator again from the low byte of the clock [$0396] whenever a town's shelves are stocked [SYS 6223] and the people of a place are counted [SYS 6154]. That is a rule of the original (it is why a town has only 256 looks), so it is here, but no true chance is used: what the clock would show is thrown from dice of its own in the state. RND(0) reads its timer from there too.
   - *BASIC's generator is begun once.* The original did it with RND(-TI) at a new game **and each time a saved one was loaded** [116:4030]. Here only at the new game, as decided. See "For Paul".
   - *The carry.* The machine code's numbers depend on the processor's carry where they are asked for, which the research left open. For the guards it is set at the first throw [$1DA3 to $1FCD], and for the shelves clear at the first and then what the last comparison left [$2958]. Both are held to the original's code, run with its own generator.
   - *Not reproduced:* in the castle and the fortress the moving tiles draw from the machine code's generator too, from the interrupt, many times a second [$CA9C]. So on the real machine a guard there met whatever number the time had come to. Here the numbers there follow one another as in the towns.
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
16. **While the ending was not built** the hero came back into the museum after the medal. It is built, and nobody comes back.
17. **Titles and questions.** "WOULD YOU LIKE TO GO TO" and "DO YOU WANT TO" are put together from pieces in the original; here each question is a whole line, for the copy edit. Hyphens that only broke a line are gone ("PASS-WORD"); "north-east" keeps its own.

Dungeons:

18. **The crown is not lost for good.** In the original the crown's chest is an ordinary one for anybody who has the Caretaker's Magic Ice [118:4592]. Somebody who comes out of the Pirate's Lair with the crown but without the sapphire coin has not done what display 5 is for [118:3250]; if he then gives crown and Sceptor for the ice, he can never have both again, display 5 is never done, the story stands still at its third stage [13A:4214], and the game cannot be won. Left out: until the two were once brought out together, the crown lies in its chest for him too. A second crown does nothing else: the Caretaker asks for it only together with the Sceptor. For Paul to confirm.
19. **Coming in.** The gold after which chests are empty is what you have on coming in and 17,000, 26,000 or 35,000 more. Both programs that lead here clear what was left of it, so nothing is carried over from place to place.
20. **"You avoid the ..."** [118:1130] is not in the words. It stands behind a test that can never be true: only a hidden thing gets there, and it is asked for one in plain sight.
21. **Inventory, game speed and saving** cost a turn below as elsewhere in the original, so the beasts came nearer. Here they are the page's (3).
22. **Starved below.** The original says "You died!", and then puts you in the open with hit points left and no food, where the next turn is your death a second time. Kept as it is, so `fell` is told twice, and `woke` only after the second. A page may pass over the first when `woke` does not follow.
23. **A game saved in the stand-in** that was here before has no visit. It begins the dungeon anew; which one, the land and the display last read tell.

Towns:

24. **A killing is forgotten in jail.** Whoever kills a merchant and is not found out yet (V8 counts his steps), then robs the bank or the mint and is overwhelmed, sits in jail with the count still running. The jailer does not answer while it runs, and when it is up the alarm goes, and he does not answer because of that. No guard can reach into the cell, nothing can be struck through the bars, LEAVE is refused: in the original the game is over there and then, without saying so. Here the count stops with the jail. Besides what Paul has had mended (below), it is the only rule of the towns that differs from the original; `test/town.test.ts` names both. **Settled by Paul, 26 December 2026: it stays so.**
25. **Remembered and in debt.** When the guards remember you, the original does not look whether the lender is waiting (154:25100 jumps over it) and leaves in that variable what the open country last kept there, the number of creatures of the last meeting. So after a stay in jail the shops might or might not serve you. Here they do.
26. **The spell last chosen** is an item's number here (call 6 above). The town's menu still shows flame, bolt and nothing, had or not, and stands on the flame unless the bolt was last.
27. **Lists.** A shop's list is the choices of its question, with prices. Where the original had a heading over a part of the list (“dungeon use only”) or a note beside an entry (“not needed”), it stands in brackets behind the name. “Gold: 123”, “Items” and “Prices” over the lists and “Press key to continue” are left to the page.
28. **The fortunes** are in `src/words/town.ts` as `fortune0` to `fortune36`, which are `fortune:0` to `fortune:36` in `data/text/messages.json`. They come from no BASIC line, so their place is empty there, and a test holds them to that file.
29. **A letter’s name.** The original renames the mail in your pack after the town it is for (“Thornberry Mail”, 154:4398). Here the pack says Mail and `dealings.mailTo` says where; the page can put it together.
30. **Less than no gold.** A shop can be made to end up with a negative offer (see below), and somebody who takes it owes gold. The fortune teller’s price is then reckoned as for no gold; the original stops with an error on the root of a negative number.
31. **A game saved in a town before the towns were built** has no visit in it. LEAVE leaves; anything else begins the visit.

Contests and story:

32. **A bid that nobody can top.** When the dealer at Stones has bid all the dice there are and in sixes, or more than there are, the original still offers you a bid, asks for one of no numbers, writes its list over its own program [SYS 49200, $AF03] and is lost for good. Here only the challenge is offered then. It happens about once in two thousand rounds. [177:230]
33. **The Baron and the fallen fortress.** Spoken to again, he marks you again and sets story number 18 back to 1 [12E:300]. Kept while the Compendium is still to be won. But once the fortress is rubble (4) it stays 4: otherwise the bandits could take the Compendium from a hero who has brought it home that far, which Paul has closed, and from level 6 on Pegasus will not fly a second time.
34. **Flip-Flop's seconds.** How long the house waits is reckoned, not read: the original counts BASIC loops (seven passes at the easiest level and five at the hardest, with 28 to 21 looks at the keys in each). Taken as 14.5 sixtieths for the empty loop and 1.8 for a look, which makes 7.6 seconds at the first level and 4.4 at the last, and 108 sixtieths for the quick turning before each ball. A tenth more or less would not surprise. **The ball:** exact are where it falls for any board (run on the original's code) and how many cycles it takes to each row and to the bottom (counted there: 3,555,847, or 3,538,495 for the first ball of a visit, whose first wait is shorter; the port lets it fall as the others, one sixtieth later). Estimated is what the screen and the interrupts add, 13.7 in 100, by the audit in `research/audits/flip-flop-and-stones`: `MACHINE_LOAD` in `tools/make_tables.py`, to be replaced by a measurement on an emulator of the whole machine. So the fall lasts about 237 sixtieths, 4 seconds, in which the board's count goes on by 225. Until 27 December 2026 the port had 286, from the research ledger, which is wrong there, and more bumpers turned than should.
35. **One throw for a seed** is made where the original's machine code used a source of its own: one for a visit to Flip-Flop, one for a wave in the stadium. The random numbers inside are even ones in the original's ranges, by Paul's decision.
36. **The button in the stadium is up as a wave begins.** The original looks at it once more before the first beat, so somebody who holds it down already shoots up to three beats earlier, some hundredths of a second.
37. **What touches what in the stadium** is reckoned from the original's own figures, dot by dot, in the lines that the screen drew since the last beat, because it left that to the video chip. The chip's lines are taken to begin where the interrupt was asked for; the real machine is a few lines later.
38. **The bumpers' haste.** They turn quickly (8) while the house pays or gloats, for as long as the original's waits come to; in practice they turned at 50 while you were asked whether to go on, which is left to the page (`before`).
39. **Instructions, briefing and practice** are asked for at each visit, as in the original. A page may answer for a player who knows the game.
40. **The credits** are said once. The original goes round with them for ever.

Castle and fortress:

41. **Two things are closed here** (“Settled by Paul”, below), and the gas trap's door is kept. Everything else of the castle and the fortress is the original's.
42. **The spell last chosen** is forgotten on coming in, as in the original (122:120), so the menu stands on the flame. The spells go by their short names there, Flame and Bolt.
43. **What only paces.** The original sounds a note for each letter of what the loudspeakers say when the Warlord falls; here `tone` is told once a line. It also throws the dice 182 times to make the light of the explosion flicker (122:1891), after which it loads the open country. Those throws are not made.
44. **The way through the tunnel** is told square by square, 199 of them, each with its sound, because the original shows them one at a time. A page may well run them together: the scene `tunnel` comes first.
45. **Who strikes.** The original only counts who can reach you. Here `attacked` also says who, by the list. When it counts somebody who is no longer there (in uniform, after a miss, the guards are not counted anew), `at` is -1.
46. **A game saved in the castle or the fortress before they were built** begins the visit.

## Settled by Paul: slips that are not kept

All of his decisions are in [decisions.md](decisions.md). The first two concern the open country, the next three the towns. The comparison runs the original with the line as he wants it (`MENDED` in `test/original/basic.ts`), and one more test holds that line to the original's wherever they should agree.

- **Food from a friendly stranger.** The original has `.45+.2*(FO<50)`, and yes is -1, so somebody with under 50 days of food was offered it 25 times in 100 and everybody else 45. Now it is 65 and 45. [14E:4100] Mended by Paul, 26 December 2026.
- **The bandits after the fortress.** They take the Compendium from anybody of level 3 to 6 at the next meeting in the open, and now and then from a lower one. Whoever put off the Caretaker's call for level 7 came out of the fortress at level 6 and could be robbed on the way back to Pegasus, or later on Tarmalon if he carried it out of the museum again. The fortress is rubble by then, so the game was lost for good. Now nobody is robbed while story number 18 (`story.guardians`) is 4. Only one line ever sets that: leaving the fortress alive with the Compendium in hand [122:1850], and it is the very test that says "Only rubble is left" [14E:1204]. The Compendium can only be won back inside the fortress, so whoever has it at 0 to 3 has never lost it yet, and for him the bandits are the original's to the last throw. The throw for the ambush is made as before, so nothing after it shifts. [14E:1304] Closed by Paul, 26 December 2026.
- **The last fortune.** The original's count turns back after the thirty-sixth, so nobody ever heard the last of the 37. Now all are told in turn. [154:8570] Mended by Paul, 26 December 2026.
- **The bank's interest.** The original adds it before anything else, but noted the day it was reckoned to only when it told the balance [154:5070]. Whoever asked for nothing, or had nothing to deposit, was paid the same interest again the next time. Now the day is noted in the line that adds the interest [154:5008]. Nothing else about the bank is changed. Mended by Paul, 26 December 2026.
- **The raft in Alanville.** With more than three rafts bought, the original took the raft you had longest before it asked whether you wanted another [154:5201]. Now it goes once the new one is paid for, before that is put in the water (after 5220). Mended by Paul, 26 December 2026.

- **Held fast for good.** The Warlord's spell leaves you with 28 hit points and unable to take a step, and only a healing herb breaks it [122:410, 20420]. Somebody without one, whom nobody was after, stood there for ever, could not even die, and in a game that saves itself had lost it. Now the spell lets go of him at the next step he tries, if (1) he has no herb, (2) nobody is striking him, and (3) nobody ever will: either the guards are not after him and there is nobody he could strike, by hand or with a spell he has, to rouse them; or none of those who take part would find the way to him, going as guards go (SYS 6157). It costs him nothing more than the spell already has: he goes on with 28 hit points and no herb. It is the narrowest condition there is, because in every state where a herb, a guard or a blow of his own could still have ended it, all of these fail and the original's line holds him as before; and it is reckoned from where everybody stands, so there is no waiting and no throw. The guards' way is reckoned for each by himself. That one guard is pushed aside by another, and so gets round a corner that he would not have got round alone, could matter from a single square, (109, 39). It is no rare case: a bot that flew to the fortress as soon as it could, with the herbs it happened to have, was held so on 263 of its 418 journeys there (415 of them got as far as the Warlord). `lostForGood` in `src/castle.ts`; the comparison finds out the same by letting the original's own guards loose on him. Closed by Paul, 27 December 2026.
- **When the hold lets go** is worked out by letting the guards run on copies, on dice that are not the game's, because they can bar each other's way. Until 27 December each was looked at alone, and in 17 of 12,000 made-up states somebody was held for ever whom nobody could reach. The decision is the same; the rule now keeps to it.
- **The jailer who did not come.** The alarm is over when you wake in the fortress's jail, as in the towns' [122:1970, after 154:8850]. In the original it went on; then the jailer set out toward you at once, was caught behind the wall, and did not find the door when he was called [122:4400]. With the alarm up it ended so in 25 of 60 tries. Nothing else about the jail is changed. Closed by Paul, 27 December 2026.
- **The gas trap is as the original has it** [122:1730]: the gas hurts, the way back stays open, and the three stray squares of a door go up in the great hall, where one walks round them. Kept by Paul, 27 December 2026.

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

Dungeons:

- Traps harm only while they are hidden. Seen, a vent, a slime splotch, a trip wire and even a hole in the floor are walked over without a word. [118:1070]
- Xamine says you are "standing next to" whatever you stand on, and of several things it names the first and says nothing of the others. With a beast in sight it speaks only of the beast. [118:4050]
- A beast one square beyond what you can otherwise see is found, by Xamine, by bows and by spells. [118:4230]
- Knuckles breaks your weapon and the Giant Slug eats your armour only if the second place of the pack is filled, so nobody loses the last one. [118:6210, 6220]
- The Dangler takes only endurance that was won in training, while there is 3 or more of it, and can take one's share down to 0. [118:6230]
- The beasts' weapons and tricks work only from in front; from the side and behind they only strike. [118:6025]
- Psycho Strength is counted in blows that hit, not in turns, and a second spell while it lasts is given back. The line that says it works is missing after its last blow. [118:7030, 7036, 8200]
- A spell shot where nobody is, is spent. [118:8040]
- With hit points over the most you can have, a box takes the difference away and says you find nothing. [118:4610]
- A booby trapped chest has nothing else in it, and an empty one is gone too: whoever has too much gold loses the chest. [118:4570]
- Beasts give nothing: no gold, no food. [118:7080]
- A compass lies in no box on the first level. [118:4600]
- The chest of the sapphire coin has it on every visit. [118:4591]

Towns:

- Of spells you may carry 100, of Kill Flash 20. But somebody with gold for only one of them is sold it without a question and past that number. [154:4960]
- A robber whose hands are full loses his poorest weapon or armour for the new one. If it was the one in use, the new one is in use and goes on counting as the old, until he chooses again. [154:4791]
- A counter goes on serving after its merchant is dead, once the alarm is over (which only jail brings about). [154:4100]
- A merchant who will not let you rob him may offer you a museum coin in the same breath. [154:6565, 9000]
- In haggling, somebody who asks much more than the last time is sent away only half the time. The other half the shop’s own offer falls, also below nothing, and may be taken. [154:7400-7470]
- An overdue debtor without any gold gets 14 more days, every time. [154:8060]
- The jailer has your name put down as wanted, and leaving the town with the alarm down strikes it off again. So the guards remember only those who leave with the alarm up. [154:8980, 1730]
- Someone overwhelmed in the house of a mint he has just robbed leaves its roof off. It goes on over him when he next goes in, and off as he comes out. He can always get out again. [154:903, 8820]
- “Purchase how many Healing Herbss?”: an S is put behind every name. Kept for the copy edit. [154:6155]

Castle and fortress:

- **The gas trap writes three squares of a door into the great hall**, (57 to 59, 32), far from the gas room at 11 to 23, 79 to 89, and nothing into the room. They stand in the hall and have to be walked round until you have been on the other floor. [122:1730] Kept by Paul, 27 December 2026. The cloud is one to four turns deep, and four are deadly. At the gas room's own door (27, 83 to 85), which opens only from the other side, they would have shut you in with the chests for good.
- The other floor is new each time: guards back at their posts and alive, doors locked again, ice water again. Only the chests stay as they are. The river before the stairs is water again when you come up. [122:1630]
- The castle's stairs give the guards new hit points; the fortress's do not. Each guard below has what the one of his number above was left with, so where one was killed his namesake falls at the first blow. [122:2300-2340 has no GOSUB 380] The data and the first port map say 160 for that floor. Nobody ever has it.
- On a step the guards of the private level see you at once; on a command they do not. Somebody who only stands there and opens a chest is found out by the chest. [122:450, 720]
- Walls do not keep a guard from striking you, only from coming nearer. [SYS 6157]
- Beside the castle's largest fountain and beside the sick nobleman OPEN says “Doors locked”; beside a door that is open already it says so too, and Xamine that it is locked. [122:11000, 6070]
- A coin out of a chest makes it one coin of that kind, however many you had. The gold that was in the chest is gone. [122:11100, 11120]
- With a bow in hand a spell flies nineteen squares and not ten. [122:2420]
- In the fortress a bow drops its arrow, always. [122:2415]
- In the fortress keys say “Unlock door” at three kinds of square and open nothing. [122:20120, SYS 6208]
- The box with the armour is never empty: each time you take from it you have one more, in the last place of the pack, whatever was there, and the guards lose you again. [122:7020-7025]
- In uniform a blow that misses raises the alarm but does not give you away: nobody comes, and whoever could reach you when you put it on goes on striking. [122:2505, 450]
- The guards “eye you warily” once, and nothing comes of it. [122:2200]
- Of the two trap rooms the first you go into catches you, and from then on only that one ever does, on every later visit as well. [122:1920]
- The jailer's axe is put in the first place of the pack, whatever was there. [122:4560] He is not counted among the fallen. [122:4520]
- While the Warlord fights, every blow that lands on anybody is his. A blow that takes exactly what he has left leaves him one. If it is not he who is struck last, he stops fighting, and falls together with the next who does. [122:2565, 2595]
- One jewel is as good as four, and none is used up. Away from the stand it says “To far” (the original's spelling), beside it the scroll loses a twentieth. [122:20500]
- “Self-destruction in 5 minutes”: there is no such clock, however long you stay. [122:2960]
- The ground of the dark room can be spoilt: one step on the ring of pulsing squares (202) lays the whole floor bare and takes away the square that opens the way on (217). Then it has to be left by the stairs and tried again. This is surely meant; it is here because it is easily taken for a fault. [122:1900]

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
- The Baron marks you again whenever you ask, and the Guardians then begin again with their coin. See call 33. [12E:300]
- Somebody with five guard jewels would be congratulated and never told of the fortress. Nobody can have five: the chests of the third dungeon stop at four. [174:220]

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

Found while porting the dungeons:

- `data/maps/meanings.json`, `afterClimbing`, says that the square you come out on becomes 16 when you came by 13. It becomes 10, a hole in the floor: 118:3080 is `13+3*(TC=13)`, and yes is -1. The game does not read it. Not changed; it wants a word in `tools/make_meanings.py`.
- `routines.json` is right about the beasts' machine code to the last case that was tried, and leaves out one thing: a beast that steps to x = 15 would be taken for an empty place. No map lets one do it.
- Every hole and ladder in the three maps has its other end where it should be, so climbing never destroys anything.

Found while porting the towns:

- `maps/meanings.json` says of tile 219 that the three cells after it are cleared. It is the cell itself and the two after it: SYS 49269 gives the place of the tile it finds, not of the next one. The port map said the same and is put right.

Found while porting the castle and the fortress:

- `data/maps/fortress-1.json`, `changes`: the second stretch that ice covers is x 38 to 54, not 38 to 48. S2 is still 54 from the first [122:20206]. Corrected in `tools/make_maps.py`, 27 December 2026.
- `data/maps/meanings.json` says of a chest (153 to 158) that it is 2 wide and 3 high. It is 3 wide and 2 high [SYS 6214]. Corrected in `tools/make_meanings.py`.
- `data/tables/formulas.json`, “guards' hit points”: 160 on the fortress's second level is never given (above). Corrected in `tools/make_tables.py`.
- `src/state.ts` says of `castle.siren` that it counts down. It counts up, by 3 a step to 15,800 and a little [122:460]; the remark is put right. What it says of the armour box, “empty” for 2, is only that you have had something out of it.
- `interface-ledger` is right about SYS 6208, 6211 and 6214 to the last square that was tried. If a chest's top left square is not among the squares looked at, SYS 6211 answers with the chest that was opened before. No square on the maps lets that happen: all 42 were opened from every square beside them.
- `interface-ledger/legacy_8000-9FFF_and_variables.json` takes (57 to 59, 32) for the gas room's exit. It is not there, as the data's builder saw.

Found while porting the contests:

- `data/tables/gaming.json` said that five cards "not over 21" win at Blackjack; it is under 21 (16D:365 comes before 366). Corrected in `tools/make_tables.py`, which now also writes where the stadium's bolts and arrows start and go, and their shapes.
- `minigame-machine-code-analysis.json` has the stadium's entry points wrong (7000 and 7015 are no such things) and says that its random numbers pick a target; the ledger has it right. The ledger's times for the ball of Flip-Flop (SYS 20495: 16 to 255, 286) are too long by a quarter; see call 34. What it leaves out about the stadium: a bolt that is stopped or shot keeps its place for twelve steps more, until its burst is over; it goes on moving while it bursts; and one arrow can take two bolts in one beat.
- `test/words.test.ts` could not find words that stand in DATA without quotation marks. It does now.

## Uncertain

- ST%(32) is set to -99 at a death and in a new hero, and never read. EX%(16) exists and is never used.
- Sums are made with more digits here than on a Commodore. A result that falls within a hair of a whole number could be one different. The interpreter in the tests shares this, so it would not show.
- On the real machine the sea moves, and a wave could now and then make a mountain by the sea cost 15 after all (the ledger says so). Not reproduced.
- RND(0), which the castle uses in three places [122:5550, 5590, 11100], reads a timer and begins RND(1) anew from it. `rndZero(g.dice)` is that, held to the ROM; whether the makers wanted anything by it is unknown.
- What opens the fortress's doors, if anything (the ledger's own question). **Answered:** there are two. The jail's (79, at 25 to 27, 50) opens when the jailer comes in and shuts behind him, and stays open once he is dead [122:4410-4450]. The other (80, at 34 and 35, 48), behind a grate on either side, nothing opens. No key, password or blow does anything to them; the way out of the jail is over the frozen water. On the second floor there is no door at all.
- Rules that were not compared with the original's lines yet are only the formulas for places not ported; each was held against its own line in `test/rules.test.ts`, but not in the course of a turn.

- Museum: the pauses and colours inside the long texts are left to the page (`marked` in `data/text/messages.json`).
- Museum: that the texts in `data/text/messages.json` are cut and ended as in file EFF was taken from the data's builder; the comparison reads them from there.

- Dungeons: how the hidden things are searched for by a page that shows more than the corridor ahead. The rules look only straight ahead, and tell only that.

Towns:

- Whether the store of the houses in the original also loses anything else when every 206 in it is made 0 (154:971). In the three towns where it happens it does not: compared byte for byte.
- The contests and the Guardians were not there yet. The tests put a guest in their place who does nothing, or says that the house has closed. What the town does before and after them was compared; what they do to the town’s own state (nothing, by the listing) must be looked at once more when they are in.

- If the jail's house is shut for good while its roof is on, the original looks for the cell for ever [154:8820 to 8830]. The tests can bring that about by carrying the hero from house to house. In 223,658 calls of the rogue bot no house was ever shut so. The port puts him down by the jail's door then, and does not hang.

Castle and fortress:

- What a guard meets who walks below the last row at the castle's gate. The original reads on into the start of its file 112 there. The port and the test have bare floor.

## For Paul, some day

- **RND's short loop.** The Commodore's RND goes round in a loop sooner or later, and from about one start in six (63 of 400 tried) it is one of only 724 numbers. A whole game by the bot takes 39,000 to 59,000. The original got out of it whenever a saved game was loaded, because it began RND anew then; here a hero who falls in gets out only by RND(0) in the castle and the fortress. The numbers in the loop are even enough, no search in the rules can hang in it, and eight whole games begun inside it all reached the ending, and had left it by then (`test/commodore.test.ts` has the loop). But somebody who does the same thing over and over could meet the same luck over and over. If that is not wanted: begin RND anew when a game is loaded, as the original did, from the clock in the state. One line in `src/save.ts`.
- **What the machine code's generator does to the towns.** All wares can be had, but not equally: a quality is off the shelf in 32 to 118 of the 256 looks, where even numbers would make it 65. The good war hammer is the scarcest (118), the fair leaded club the surest (32). Guards who stand straight in line with you go round by one side between a third and half of the time, by where the numbers began, and up to 52 times running. Nothing is impossible, and all of it is the original's. Kept.

From the castle and the fortress:

- **What is left of the jail that nobody comes to.** Ending the alarm makes sure of a jailer who is at his post when you are caught, and he always is the first time. But if you have led him away from it earlier in the same visit, he does not find the door either: from all but 27 of the 720 squares he could be led to. For that you must be there a second time or later, go in by the room that does not catch you, rouse the guards near the frozen water, come all the way back and walk into the other room. In no game the bot has played did it happen. It could be closed by putting him back at his post when you wake. Not done, because Paul has decided only about the alarm.

Call 24, the bank's interest and Alanville's raft are decided, in [decisions.md](decisions.md). Told to Paul on 26 December 2026, with nothing asked of him:

- **Flip-Flop pays whoever can read it**, and nobody else. Checked against the original's own files (`research/audits/flip-flop-and-stones/report.md`): whoever follows the line without a mistake sees it hold for 77 balls in 100 at the easiest of the eight speeds and for 59 at the hardest, and makes 1.5 and .9 times his bet on each. The bot, which waits for an outer bucket and has a hand's delay, wins 71 and 56 in 100, and 1.6 and 1.0 times its bet. Somebody who picks without looking loses 38 to 55 hundredths of his bet. The house answers by growing harder, by closing at 800 gold and more, and with the guards. That is the original's own rule, and its instructions say so ("as much skill as chance"). Ported as it is.
- **The Stones dealer plays fair and can be beaten.** He never sees your dice; what decides is whether you listen to his bids, which mostly say what he holds. By the same audit a player who only reckons wins one match in four; one who credits him with a die of each value he has named wins about half; the best that was found, 65 in 100. As the original.
- Stones that cannot be topped (call 32) and the Baron (call 33) are the two places where the original was not followed.
