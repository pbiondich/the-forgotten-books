# Paul's decisions for The Book of the Ancients

Last gone through with him on 26 December 2026, late evening.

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

- **Flip-Flop and Stones of Wisdom were checked against the raw original files by an independent auditor** at Paul's asking (27 December 2026; `research/audits/flip-flop-and-stones/report.md`). Both play as the original: Flip-Flop is a game of skill by its own words (“as much skill as chance”), and the Stones dealer never sees your dice and is beatable by a player who listens to his bids. One error was found in the port and is to be put right: the ball in Flip-Flop fell about a quarter too slowly. The exact length of the fall depends on the real machine's interrupts and should be measured on an emulator of the whole machine.

- The gaming houses use truly random numbers, with the original's ranges (26 December 2026).
- Everywhere else chance comes from the Commodore's own two generators, reproduced (Paul, 27 December: "Original generators elsewhere"): BASIC's RND and the machine code's small generator, each proved against the original's own code, begun anew for every new game. Merged 27 December. One thing of the original is not yet carried over and waits for Paul: in 1987 RND began anew whenever a saved game was loaded, which also got a hero out of RND's short loop of 724 numbers (about one start in six falls into it); `docs/OPEN.md`.
- Rules of the games of chance are not changed without asking. “I want the ability to nudge the rules a bit, but I really want to honor what made each game distinctive.”

## Slips of the original (26 December 2026)

Paul went through the list of slips a player could notice. The rule is: **keep them**, except these.

| | The original | Now | Where |
| --- | --- | --- | --- |
| Mended | A friendly traveller offers food with a chance of .45, but .25 when you have under 50 days of food: `.45+.2*(FO<50)`, where yes is -1 | .65 when you have under 50 days of food, .45 otherwise | 14E:4100 |
| Mended | The fortune teller's counter turns back after 36, so the last fortune in the store (“You may find the evil fortress. Don't get trapped.”) is never told | All 37 are told in turn | 154:8570 |
| Left out | After a spell in a town, asking for magic outdoors with no spells left could throw away the gold armband, and the museum's door then never opens again | Cannot happen | `docs/OPEN.md`, call 6 |
| Closed | Bandits take the Compendium from anyone of level 3 to 6. A hero who skipped the Caretaker's call for level 7 can be robbed again after the fortress has fallen, and then cannot finish | Nobody is robbed of it once it has been won back from the fortress; the first ambush, which the story needs, is as it was. The condition: nobody is robbed once `story.guardians > 3`, which only leaving the fortress alive with the Compendium sets [122:1850] | 14E:1304 |
| Closed | Bringing the crown out of the Pirate's Lair without the sapphire coin and then trading crown and Sceptor for the Magic Ice: the crown's chest never holds the crown again and the game cannot be won | The crown stays to be had until crown and coin have come out together | 118:4592; `docs/OPEN.md` 18 |
| Closed | A hero jailed after a killing that has not been found out yet is locked in for ever: the jailer never answers and no guard can reach him | Jail forgets such a killing | `docs/OPEN.md` 24 |
| Mended | The bank adds interest before anything else but notes the day only when it tells the balance, so whoever then asks for nothing is paid the same interest again, as often as he likes | Interest is paid once for the days that have passed. The cap of 5,000 stays | 154:5008, 5030, 5070 |
| Mended | Asking for a raft in Alanville with more than three bought takes the oldest away even if you then decline | The oldest raft goes only when a new one is really bought | 154 |
| Kept, by Paul's word (27 December) | The gas trap writes its three door squares into the great hall, not at the gas room | As the original: the gas hurts, the way back stays open, and the stray doors in the great hall are walked round | 122:1730 |
| Closed (27 December) | The Warlord's spell leaves you 28 hit points and unable to step; without a healing herb and with nobody after you, you stand there for ever and cannot even die | The spell lets go at the next step he tries, but only when he has no herb, nobody is striking him and nobody ever will (the guards are not after him and he cannot rouse one, or no guard can find a way to him). No wait, no throw, no charge; he keeps the 28 hit points. The spell is otherwise as it was | 122:410, 20420 |
| Closed (27 December) | In the fortress, if the alarm is up when the trap room catches you, the jailer can be stuck behind the wall and never come, and there is no other way out | The alarm ends when you wake in the fortress jail, as in the towns | 122:4400 |

Kept on purpose, by Paul's word (added on the same evening: a coin paid for a journey is lost if you then say no; taking Thornberry's journey before the knife loses the knife for good): mountains by the sea cost 2; the creature lists of grassland and mixed ground as the original has them; getting off a raft onto any neighbouring square; a weapon lost in a faint still counting; fighting on with less than one hit point; the strider at the castle's door; a stranger's weapon praised a step too high; the storm starting afresh when you choose arms at sea; the sixth raft; guards and people on a map who never appear.

Misprints in the words (“Sceptor”, “Millenia”, “Whenver”, “Fowards”) wait for Paul's complete modern copy edit. Until then the original's spelling stays.

## How it plays (26 December 2026)

- **The game saves as you play**, after every turn, and has six slots for saves made on purpose, as Landor. The original saved only by a command, in the open country and the dungeons.
- **Starving in a dungeon** stays a double death in the rules, as in the original; the page shows one.
- **Chance.** In the gaming houses, truly random numbers with the original's ranges. **Everywhere else, the Commodore's own number generators are reproduced** (BASIC's RND and the machine code's small generator), seeded afresh for each new game. This replaces the builder's call 5 (one even source for everything).
- **Fights have a scene of their own**, a departure from the original, where a creature is a card laid beside you on the map. Paul's shape for it: the first battle is staged in full, as Landor stages a fight; later ones are shorter, the creature painted large on the ground you stand on. The original's lead-in stays: first only words, a sound and a direction. The rules of a fight do not change. **The full staging is for the first fight with each kind of creature** (27 December 2026); every later fight with that kind gets the short one. The Warlord and the dungeons' guardians, being met once, get the full one.
- **Dungeons have a map once you have the compass**: blank until it is found, then it fills in as you walk. The original has none.
- **No shop signs** in towns, as in the original; the map and the journal remember the houses you have visited.
- **Music plays widely**: in the open lands, the towns, the museum and dungeons, the castle, the fortress and fights, as well as at the title and the ending. The original has one theme, at the title and ending only; the rest are **new pieces in its manner**.

- **Rafts stay when you enter the museum**, as on the disk; the cartridge threw away those bought since the last save (`docs/OPEN.md`, call 1). Confirmed by Paul.
- **Time passes by itself.** As in the original, a player who waits too long loses the turn. The rules offer `pass()`; the page calls it, pacing it by the original's game speed. With reduced motion or the game paused it does not.

## The look (26 December 2026)

- **The hero is a man**: a young country man in a white tunic, hair tied back, the gold armband on his wrist. His standing figure is approved: `sources/art/returns/01-1-standing.png` (side, front, back), with a flat mouth, not a smile. Every other picture of him, and the other figures of the book, are made as edits of that picture.
- **The hero's look changes with his armour**, one look for each of the five (Studded Hide, Ring Mail, Double Mail, Plated Mail, Mythan Plate): “that's a way of showing progress”. The original has one white figure throughout, so this is the family's manner, from Landor. White stays his colour: the armour shows at shoulders, arms, legs and head, with the white tunic or a white surcoat kept over it. The two changes the original itself makes stay: yellow in the guards' disguise, grey with the magic seeds. Each look is an edit of the approved hero.
- **Studded Hide**, which he wears from the start, is the approved man with a few hide pieces added; the plain tunic is what he wears with no armour at all. **Approved by Paul on 27 December 2026 as his pipeline first drew it** (`sprites/out_6x/hero_studded_hide.png`): a dark hide jerkin with brass studs over the white tunic, open in front. It covers his back, so from behind he is no longer mostly white; the orchestrator said so and Paul prefers the look. Paul then rewrote Ring Mail and Double Mail himself and drew them: the mail is worn on the outside, and from Double Mail on no white shows at all. He wrote and drew Plated Mail and Mythan Plate the same night, and approved all five as “good for now... a great start” (`sprites/out_6x/hero_*.png`). **So in armour he is known by the look he has earned, each plainly heavier than the last; white is the colour of the plain hero only.** The guard must stay plainly yellow, so that a hero in steel is never taken for one.
- **The Caretaker** is not quite human, and the game never says what he is.
- **The disk** carries no makers' names for now, like the back of the sleeve; the mark on its paper sleeve is all white.
- **Walking steps, creatures with one view, and things join the sprite pipeline** as `sprites/PROPOSAL.md` proposed: “yes to all three sprite proposals” (27 December 2026). Paintings (exhibits, title, ending) stay outside it.
- **Figures are made by Paul's sprite pipeline** (`sprites/sprite_pipeline_handover.md`): every three-view figure is an edit of the master sheet, described in a manifest, and brought onto the master's exact grid by a tool.
- **The Compendium is a roll of hide that opens into bound leaves.** One object everywhere it is shown (the exhibit, the castle, the ending), so that the game's word “scroll” and its pictures of an open book are both true.
- The box is a record-style sleeve with Paul's painting on the front; its drawing is never altered.

### After the first page (27 December, about 2 in the morning)

Paul played the first page, which shows the game in the original's look, and said:

- "i just walk around with no coins... it's kinda lame lol" (he had two Jade Coins; nothing on the screen said so)
- "so this game isn't tile-based... that's pretty key. it's free walking"
- "the original game is slow, and graphically... just not good at all lol."

He then explained the second: "when i referred to 'free walking', usually with games like questron, questron 2, ultima, nethack, etc... when you move a direction, you move one block... and it's obvious. This rendition feels more like open movement, even though its emulated as such..."

**Decided by that:** this game's open feel of movement is a distinctive to keep. It comes from the hero covering two by two cells and stepping one cell, half his own width; no look of this book may read as a board of hero-sized blocks, or step a whole body at a time as Landor does.

**Confirmed by Paul at 3 in the morning ("Y"):** the look a new player gets is a modern 2.5D solid world with his figures in it, gliding and brisk; the original's look stays as a choice in the settings and as the fallback for places not yet built; the rules stay as they are underneath. Whether the hero may also stand between cells or walk in any direction is left to the world builder to try and to Paul to judge when he plays it. He also said the 1x sheets of his figures "will work well in the 2.5d game".

His other answers then:

| Question | Answer |
| --- | --- |
| Starting game speed | "Game speed I played was too slow" (he played at 2 of 5). The fastest setting becomes the default and is made brisker. |
| Gamespeed, Inventory and End in the commands list | "keep commands" |
| A map for castle and fortress | "not sure on map": none for now |
| The theme only by its button | Not understood; left as it is, not decided |
| The first-minute hints | He will say after playing them |
| Naming the makers on the About page | "Sure". The dedication line is his to write. The sleeve and disk stay without names for now. |
| Mythan Plate's gold band in one view only | "Not a big deal" |
| Measuring Flip-Flop's fall in VICE | "At some point" |

### The new look's colour and light (27 December, about 11 in the morning)

Paul looked at the 2.5D world and said: "There's something about the 2.5D look that's off.. maybe it's the color choices? It doesn't look 'cohesive'." and "Book of Landor looks clean in comparison. Can't put it into words". Set beside Landor, the difference could be measured: in Landor 3 to 5% of a picture is in very strong colour and the figures are the loudest thing in it; in the Ancients' new look 46 to 77% was, and his figures were quieter than the ground they stood on. Shown a toned-down mock-up he said: "It's definitely better! Yes everything I've seen including the museum feels this way so far." And then: "Yes let's give it a go. Remember the key is consistency, and something pleasing to the eye. The bricks in the museum might still be too loud."

**Decided by that:**

- The rule in `distinctives.md` that "bold areas of one colour, side by side, are the look... stronger is allowed, duller is not", and its solid black shadows, no longer hold for the new look. They were the builders' reading of the 1987 screens, and two critics enforced them.
- The world of the new look is quiet and natural, in Landor's manner: warm light, soft tinted shadows, a varied ground. Strong colour is kept for the figures and for accents that carry this game's character: the glass of the display cases, the patterns of the roofs, the counters, the castle's purple.
- What he asks for in two words: consistency, and something pleasing to the eye. Where faithful to 1987 and pleasing pull apart in the new look, pleasing wins. (The 1987 look itself stays as it is, as a choice in the settings.)
- First four target pictures (the land, a town, the museum, a dungeon), each beside Landor, for him to approve; nothing is rolled out before that.

### Music (27 December, about noon)

Paul had a music tool re-orchestrate the 1987 theme (his prompt: melody by "bright wooden flutes, recorders, and solo violins over delicate plucked lute, harp arpeggios, rich chamber string ensembles, resonant natural horns, and grounded by subtle acoustic frame drums and soft orchestral timpani"), sent the recording and its seven stems, asked how Landor's music is made, and decided: "Let's emulate Landors method but match the sound of the MP3".

- The Ancients' music is written as notes and played by a synthesizer in the page, as Landor's is, with the instruments of his recording.
- His earlier decision stands: new pieces in the manner of the 1987 theme for the lands, towns, museum, dungeons, castle, fortress and fights.
- First step, for his ears: the theme transcribed from the original's sound data, the recording's instruments as synthesizer recipes fitted to the stems, and the theme played by them, with short pairs to compare against his recording. No pieces for the places before he has heard that.
- Not decided: whether the title of the new look plays the synthesized theme or his recording itself; the 1987 look keeps the chip theme.

### Music, after Paul listened (27 December, half past one)

Paul heard the theme played by the synthesized band beside his recording: "It does sound like a cheap cousin, and it's because the instruments don't sound authentic. In particular, the lute, the harp, and the drums. But all of them could benefit from some improvement." Asked whether the instruments may then play from small real recordings, as Landor's sound effects do, he said: "Sure".

- The music stays written as a score, as in Landor. The instruments play from a small set of real recorded notes, public domain or CC0 only, each with its source written down.
- Lute, harp and drums first, then the rest.
- The first round's recipes stay as what plays if the recorded notes cannot be loaded.
- His own recording and stems remain reference only; no note is cut from them.

### Music, a step back (27 December, about eight in the evening)

After three rounds and several sources (free recorded notes; notes cut from his stems; a note catalogue and a lute from his music model), Paul: "i feel as if we've dug into a bit of a hole here and I'm lost. What I want to do is create a way for you to have reasonably high quality instruments through a computable form that accurately recreates and modernizes the sounds of this game." On hearing the round-two theme again (free recorded notes): "it's decent... not great, but better than your first attempt for sure".

The route taken on that, proposed by the orchestrator and not objected to; his to change:

- The band of free recorded notes (CC0) is the foundation.
- His orchestral recording is the reference for arrangement and mood, not a sound to copy instrument by instrument. Notes cut from his stems and the catalogue are set aside.
- From decent to good by three things, tried first on one short passage: a deeper set of notes, how the notes are played, the room and the mix.
- One small thing for his ears at a time.

### Music: the band is settled (27 December, twenty to nine in the evening)

Paul sent his orchestral recording again: "This is what I loved", and said of ours: "drums... more complexity...". He then heard the last 34 seconds of the theme played by the band of free recorded notes with a drum part after his recording, added inner parts, a deeper set of notes, shaped playing and a better room, and said: "That'll work!"

- The music of this book is a written score played in the page by a band of free recorded notes (CC0), in that manner.
- Every written note of the 1987 theme stays; the band may play more than those notes. What is added is listed, and what is invented is marked.
- His orchestral recording remains the reference for arrangement and mood. It, its stems, the note catalogue and the music model's lute are not used in the game.
- Still his to say: what plays at the title of the new look (taken for now to be this band's theme, the 1987 look keeping the chip's), and whether the classical guitar may stand for the lute.

### Music into the game, as a trial; the museum's pictures (27 December, midnight)

- Asked whether the music was "baked into the game yet", and told what wiring involves, Paul: "Seems like there's very little downside to doing that, so go ahead", and then: "Yeah commit it as a trial". So the three pieces go into the page as a trial: the new look's title plays the band's theme, the open land and the museum their pieces, everything else what it plays today, and the 1987 look keeps the chip. He has not yet said whether the pieces themselves are right; they may still change.
- "the museum art needs to be modernized... give me pictures of all of those along with robust descriptions, I will create modern versions of all of them." The eighteen pictures of the sixteen displays are described and briefed in `docs/exhibits.md`; the paintings are his to make. Assumed, his to overturn: a case shows the 1987 picture first and it sharpens into his painting, so the main shapes keep their places; 15:8; Pegasus painted in ice; the tapestry woven from the game's true map.
- "Have you seen all of the intro of Landor pass the box art? It's way better than what we currently have for ancient. Take a look at it to see where I want to go with all of the four games." Landor's opening is the measure for every book: box, disk, the room and the machine, the first painting in sixteen colours sharpening into paint, the story in paintings, the painted hero becoming the small one in the game's own world, with no cut anywhere. The Ancients has only the sleeve so far.

### The theme is Paul's orchestral recording (28 December, half past three in the afternoon)

Paul: "let's use the medeival-orchestral as the theme of legacy".

- In the new look, the theme (title and ending) is his orchestral recording itself, the one he made from the 1987 theme with a music model and of which he said "This is what I loved". This replaces the earlier note that nothing of that recording goes into the game.
- The band of recorded notes stays for everything else: the open land, the museum and the pieces still to write. Its own setting of the theme stays in the repository, unused at the title.
- The 1987 look keeps the chip's theme.
- The recording was made with Google's Lyria; whether its terms allow this use in the gift is his to check, and he has been told so.

## Not yet decided

See “For Paul” on the progress board.
