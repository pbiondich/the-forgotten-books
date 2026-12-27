# Paul's decisions for The Book of the Ancients

What Paul has decided, in one place. A decision here outranks the original and every builder's call. Do not extend one to another case by analogy: ask. The orchestrator keeps this file; a builder who needs a decision writes the question in `docs/OPEN.md` and reports it.

## Which release to follow (26 December 2026)

Where the cartridge and the disk release differ in a rule, the disk's is followed in five places. They are listed with their lines in `research/extraction/legacy-rule-decisions.json` and marked in `data/` with `"decision"`.

1. Bank interest counts at most 5,000 of the balance [154:5007, 5008].
2. LEAVE walks you out of a town only when V8 is 0 as well [154:1700].
3. Exhibit 1 says “You haven't used this exhibit” also when EX%(1)=1 [13A:4162].
4. Fortune 20 has the disk's words.
5. “Pegasus sets you down” is also said at the end of the flight out [14E:3010].

Also: the stray write in file 10F is left out.

## Chance

- The gaming houses use truly random numbers, with the original's ranges (26 December 2026). A builder extended one even source of chance to shop shelves and guards (`docs/OPEN.md`, call 5); Paul has not been asked about that yet.
- Rules of the games of chance are not changed without asking. “I want the ability to nudge the rules a bit, but I really want to honor what made each game distinctive.”

## Slips of the original (26 December 2026)

Paul went through the list of slips a player could notice. The rule is: **keep them**, except these.

| | The original | Now | Where |
| --- | --- | --- | --- |
| Mended | A friendly traveller offers food with a chance of .45, but .25 when you have under 50 days of food: `.45+.2*(FO<50)`, where yes is -1 | .65 when you have under 50 days of food, .45 otherwise | 14E:4100 |
| Mended | The fortune teller's counter turns back after 36, so the last fortune in the store (“You may find the evil fortress. Don't get trapped.”) is never told | All 37 are told in turn | 154:8570 |
| Left out | After a spell in a town, asking for magic outdoors with no spells left could throw away the gold armband, and the museum's door then never opens again | Cannot happen | `docs/OPEN.md`, call 6 |
| Closed | Bandits take the Compendium from anyone of level 3 to 6. A hero who skipped the Caretaker's call for level 7 can be robbed again after the fortress has fallen, and then cannot finish | Nobody is robbed of it once it has been won back from the fortress; the first ambush, which the story needs, is as it was. The condition: nobody is robbed once `story.guardians > 3`, which only leaving the fortress alive with the Compendium sets [122:1850] | 14E:1304 |
| To decide when the castle is built | The gas trap writes its door cells into the great hall, not the gas room | Kept until it can be seen in play | 122:1730 |

Kept on purpose, by Paul's word: mountains by the sea cost 2; the creature lists of grassland and mixed ground as the original has them; getting off a raft onto any neighbouring square; a weapon lost in a faint still counting; fighting on with less than one hit point; the strider at the castle's door; a stranger's weapon praised a step too high; the storm starting afresh when you choose arms at sea; the sixth raft; guards and people on a map who never appear.

Misprints in the words (“Sceptor”, “Millenia”, “Whenver”, “Fowards”) wait for Paul's complete modern copy edit. Until then the original's spelling stays.

## How it plays (26 December 2026)

- **Rafts stay when you enter the museum**, as on the disk; the cartridge threw away those bought since the last save (`docs/OPEN.md`, call 1). Confirmed by Paul.
- **Time passes by itself.** As in the original, a player who waits too long loses the turn. The rules offer `pass()`; the page calls it, pacing it by the original's game speed. With reduced motion or the game paused it does not.

## The look (26 December 2026)

- **The hero is a man**: a young country man in a white tunic, hair tied back, the gold armband on his wrist. His standing figure is approved: `sources/art/returns/01-1-standing.png` (side, front, back), with a flat mouth, not a smile. Every other picture of him, and the other figures of the book, are made as edits of that picture.
- **The hero's look changes with his armour**, one look for each of the five (Studded Hide, Ring Mail, Double Mail, Plated Mail, Mythan Plate): “that's a way of showing progress”. The original has one white figure throughout, so this is the family's manner, from Landor. White stays his colour: the armour shows at shoulders, arms, legs and head, with the white tunic or a white surcoat kept over it. The two changes the original itself makes stay: yellow in the guards' disguise, grey with the magic seeds. Each look is an edit of the approved hero.
- **The Compendium is a roll of hide that opens into bound leaves.** One object everywhere it is shown (the exhibit, the castle, the ending), so that the game's word “scroll” and its pictures of an open book are both true.
- The box is a record-style sleeve with Paul's painting on the front; its drawing is never altered.

## Not yet decided

See “For Paul” on the progress board.
