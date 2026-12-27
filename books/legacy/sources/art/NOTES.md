# Notes on the art of The Book of the Ancients

What was decided and why, what was corrected, what we could not tell, and what is weak. Written on 26 December 2026 with the descriptions, the packets and `docs/distinctives.md`, and revised the same day after a fresh critic had read them.

## Decided by Paul

All on 26 December 2026, and recorded in `docs/decisions.md`.

- **The hero is a man**, a young country man in white with tied hair and the gold armband. **His standing figure is approved** (`returns/01-1-standing.png`), with a short flat mouth.
- **He looks different in each of his five armours**, to show progress, and the armour is what you see: each look plainly heavier than the last, and the white goes. Paul wrote and drew all five himself, with his pipeline, and approved them (27 December 2026): a dark jerkin with brass studs over the white tunic; a ring-mail shirt with a touch of white at collar and hem; full mail with a hood and steel caps; polished steel plate with an open helmet; Mythan Plate, pale silver with ice-blue shadows, gold trim and a gold crest.
- **Steps, creatures and things are made by the sprite pipeline** (27 December 2026). What was built is in `sprites/PROPOSAL.md`.
- **The Compendium is a roll of hide that opens into bound leaves**, one object everywhere, so that the game’s word “scroll” and its pictures of an open book are both true. The one description is under `compendium` in `descriptions/10-fortress.md`; packet 19 paints it closed and open, and packets 13 and 17 are given that picture. The small ones are `compendium_closed` and `compendium_open` in `things.json`.

What is still his to decide is in one list, in `packets/README.md`.

## Decided, and why

1. **The sun stands in the north-west and shadows fall to the south-east.** Every town picture of the original does it, and the trees are yellow above left and blue below right. It is the book’s most consistent habit.
2. **Two lights**, fire and the cold light of the Ancients. The original has the torches and the cases. That the second light also explains the pale blue counter, the healing box, the moving floors and the white landing block is our reading; it ties things together that only share a colour. A builder may drop any one of these without harm.
3. **One dominant colour a figure.** The original’s one-colour figures become dress: white, yellow, light green. Creatures keep theirs.
4. **One sheet for the guard and for the hero in disguise**, because they are the same picture in the original.
5. **One pose for each outdoor creature.** The original has one. Fights now have a scene of their own (`docs/decisions.md`); whether that wants a second pose is open.
6. **No signs on houses.** The original has none; decided by Paul.
7. **Creatures with a light patch behind them** (Wind Stalker, Carrion Mangler, Venom Floater) are sent to the image model without it, like the others. The Neural Cloud is the exception: we take the yellow patch for the cloud itself.
8. **The pictures to send carry no words.** Image models copy words into their pictures. The title’s lettering is covered with its own sky for the same reason.
9. **The pictures in `sprites/originals/` change three things in the original’s pictures, and nothing else.** The floor or card round an object is taken away from the edge inwards. Small enclosed holes in the dungeon creatures (pupils, mouths), where the dark corridor showed, are filled with near-black, or a model would paint them magenta; the large gaps under the Nerve Streaker’s arch and between the Tendro Snapper’s shoots stay open. The dark hollow of the Blistopod’s hood stays, although it is open at one side. Nothing in `data/` is touched.
10. **Buildings, ground, walls, water, chests and doors have descriptions but no packet.** In Landor these are built in code, and the family stays that way. If a painted roof covering or a wall is wanted later, `make_art_packets.py` can cut one from the same pictures.
11. **The Guardians, the lender and the banker** have no picture of their own in the original; they use the merchant’s. `keeper_healer` has the ice-blue cloth, and the Guardian of Eagle Hollow is that healer.
12. **Four pictures of places come before the hero**, unlike in Landor, where the style sheet was a finished screen. This book has none yet to show.
13. **Tarmalon’s outline on the tapestry** should come from the game’s map. The exhibit’s own picture agrees with it as far as 120 by 64 dots can.
14. **The hero** is a white tunic, sandy tied hair and an armband on the right wrist, where it shows when he walks to the right. The text gives rawhide, bare hands and the armband; the figure gives white and the stance; the hair is from the sleeve.
15. **Edition of words.** Quotations keep the game’s spelling (magnificient, millenia) and are set in mixed case only so that they can be read. They are not a copy edit.

16. **Every figure is an edit of a finished one.** The first packets sent a style picture, the original’s figure as a template and a description; the model followed the template’s shoulders and drew tall painted men, twice (`returns/first-try/`). An edit of Landor’s hero, enlarged in exact blocks, came back with his pixels, outline and proportions at once. Whoever stands in three views is made by Paul’s sprite pipeline (`sprites/`), as an edit of the approved hero or of Landor’s; the words for them are in `sprites/manifests/characters.json`. A step starts from the figure’s own standing sheet, a creature or thing from the nearest finished figure of Landor’s (table below). The original’s picture goes along second, for silhouette and colour only. Only one step is asked for front and back, since the original’s second is the first mirrored, and so is facing left in the stadium.
17. **Pixels.** Every sheet of the pipeline is exact blocks of 6 dots, and the game takes the small one dot for dot. Creatures of the dungeon are 96 dots like all others now, not 140; larger than life they will show larger pixels, as Landor’s do.
18. **White belongs to the plain hero and to the keepers**, as in the original. In armour he is known by the look he has earned.
19. **Purple things stand on green**: the Giant Slug, the right-hand bumper, the amethyst coin. On magenta, half of the Giant Slug and more of the purple arrow went to the key.
20. **The paint is never duller than the machine’s colours.** The lower row of the strip was; it has been strengthened, and a test compares the two.

21. **The plain tunic is the hero without armour**, and Studded Hide is his first look: decided by Paul.
22. **Who starts from which anchor.** The master (white tunic, bare head, fists on hips) for the hero’s looks, the guard, the keepers and the man in the stadium; Landor’s sheet for the dark, hooded and long-haired: Casandra, the sick nobleman, the wizard of potions, the Warlord, the caretaker, a Guardian. The guard could have come from Landor’s armoured side; he does not, because he must be the hero in other clothes.
23. **Who is not in the manifest.** No townsfolk: the original has nobody in its streets but guards (`docs/distinctives.md`, 3). No Baron of his own: the man our port map calls the baron is the sick nobleman, whom the game never names. The disguise and the guard are one entry. Banker, lender, travel and buy-back sellers use the keepers there are.
24. **The caretaker and the Guardian** have no standing figure in the original. The first is drawn from exhibit 14, the second from exhibit 11, which is a reading.

## Which finished figure each of ours starts from

The entry in `sprites/manifests/` names it, and `tools/make_sprite_inputs.py` cuts it from Landor’s sheets; the number is the square, counted from 0 in rows. We looked at all of them; `dungeon-foes.png` was left out, because its monsters are the 1988 pictures smoothed and not the family’s drawing. The nearest is often not near: what comes along is the size of the pixels, the outline and the amount of detail, not the animal.

| Ours | Starts from | Master | Sheet and square |
| --- | --- | --- | --- |
| Practon Piercer, Stinging Rakish, Wave Skimmer | the ant, reared up | `creature_ant` | `new96.png`, 80 |
| Huggyn | the Winsel, reared up | `creature_ape` | `cast96.png`, 37 |
| Blue Lion | the baboon, sitting | `creature_baboon` | `new96.png`, 58 |
| Rock Beetle | the beetle | `creature_beetle` | `new96.png`, 66 |
| Carrion Mangler | the Hideous Pluck | `creature_bird` | `cast96.png`, 26 |
| Bone Dweller | the heap of bones | `creature_bones` | `new96.png`, 17 |
| Bandit | the man with the raised club | `creature_clubman` | `new96.png`, 24 |
| Neural Cloud | the angry cloud | `creature_cloud` | `new96.png`, 74 |
| Nerve Streaker | the coiled orange beast | `creature_coil` | `new96.png`, 79 |
| Scorpod | the crab | `creature_crab` | `new96.png`, 34 |
| Wind Stalker | the eagle | `creature_eagle` | `new96.png`, 98 |
| Mammoth Screecher, Mr Potato | the brown eye monster, mouth open | `creature_eye_monster` | `new96.png`, 54 |
| Sprayfish | the goldfish | `creature_fish` | `new96.png`, 28 |
| Shadow Wisp | the flame spirit | `creature_flame` | `new96.png`, 65 |
| Scrabbler, Mime Ghoul | the pale ghoul | `creature_ghoul` | `cast96.png`, 60 |
| Pixie | the goblin with the bone | `creature_goblin` | `cast96.png`, 68 |
| Churler | the Mindless Drone | `creature_golem` | `cast96.png`, 40 |
| Grappler | the grey worm in its ring of stones | `creature_grey_worm` | `cast96.png`, 62 |
| Knuckles | the horned beast | `creature_horned` | `new96.png`, 19 |
| Pegasus with the hero, wings level | the horse | `creature_horse` | `new96.png`, 86 |
| Eaton Warrior | the blue knight | `creature_knight` | `new96.png`, 26 |
| Maston Leaper | the small red lizard | `creature_lizard` | `new96.png`, 42 |
| Pulp Crawler | the brown lump | `creature_lump` | `new96.png`, 59 |
| Giant Mantray | the manta ray | `creature_manta` | `cast96.png`, 58 |
| Blistopod, Sea Swallow | the brown mound, mouth open | `creature_mound` | `new96.png`, 63 |
| Giant Slug | the same, on green | `creature_mound_green` | `new96.png`, 63 |
| Raker Brute | the Churl Ogre | `creature_ogre` | `cast96.png`, 56 |
| Slime Wart | the green ogre | `creature_ogre_bare` | `new96.png`, 21 |
| Slime Weird | the blue ribbon-snake | `creature_ribbon` | `cast96.png`, 73 |
| Strider | the hooded man in blue | `creature_robed` | `new96.png`, 18 |
| Farmer | the shopkeeper in the apron | `creature_shopkeeper` | `new96.png`, 13 |
| Pit Striker | the coiled golden snake | `creature_snake` | `new96.png`, 77 |
| Slash Nettle | the spiny star | `creature_star` | `new96.png`, 69 |
| Ventro Flailer, Venom Floater | the Weird Thing | `creature_tentacles` | `cast96.png`, 24 |
| Gnasher Turtle | the Vicious Toad | `creature_toad` | `cast96.png`, 20 |
| Tendro Snapper, The strange plant | the Nasty Vine | `creature_vine` | `cast96.png`, 22 |
| Thrust Creeper | the yellow worm | `creature_worm` | `new96.png`, 67 |
| The Compendium, open | the book | `thing_book` | `relics.png`, 16 |
| Firebolt, coming at us, Firebolt, flying right | the fire | `thing_fire` | `relics.png`, 15 |
| Bucket of Flip-Flop, white | the goblet | `thing_goblet` | `relics.png`, 18 |
| Iron Key, Copper Key, Brass Key, Stone Key | the key | `thing_key` | `relics.png`, 2 |
| The jewelled crown of Mancella | the key with a crown | `thing_key_crown` | `relics.png`, 5 |
| Jade coin | the medallion | `thing_medallion` | `relics.png`, 19 |
| Amethyst coin | the same, on green | `thing_medallion_green` | `relics.png`, 19 |
| Ball of Flip-Flop | the orb | `thing_orb` | `relics.png`, 20 |
| The Compendium, closed and tied | the scroll | `thing_scroll` | `relics.png`, 21 |
| Raft under sail, sail full | the ship | `thing_ship` | `new96.png`, 94 |
| Arrow, The jewelled sceptre of Mancella | the wand | `thing_wand` | `relics.png`, 14 |

**From another of ours:** Pegasus’s wings up and down from the level one, the other sails and the waiting raft from the full sail, five coins from the jade one, five stuffed heads from the dark one, the red bucket from the white.

**Nothing near:** the Night Stalker (a hole in the dark with one eye), the Dangler (hangs head down), the card, the stone, the bumpers and the first stuffed head. For these the first image shows only the manner, and the first good one becomes the master. The remaining curiosities of the castle are built in code.

## Names corrected

For the tools that write `data/` (`tools/things.py`); nothing was changed there. “Name now” is the `name` in `data/pictures/index.json`, word for word.

| Id | Name now | Name it should have | Why |
| --- | --- | --- | --- |
| `wall-thing-pale` | Something pale blue on the east wall of the dining hall | Stuffed head, pale blue, seen full face, on the east wall of the dining hall | The cells (32,36), (32,38) and (32,39) beside it carry code 201, for which Xamine says A STUFFED HEAD GAPES AT YOU (122:6120). Its `unsure` note (a mirror or a pane) can go, and `namedBy` becomes “the game” |
| `counter-glass` | Pale blue counter | Pale blue counter of the healer of Eagle Hollow | The house at 9,29 holds service 206, the healer, not 205. Its `what` (“only in the magic shop of Eagle Hollow”) is wrong. The Guardians of the Scroll meet here |
| `wall-inside-orange-slats` | Magic shop with a slatted orange wall from inside | Healer’s house with a slatted orange wall from inside | The same house, The Surgery |
| `wall-inside-yellow` | House with a yellow wall from inside | Magic shop with a yellow wall from inside | The house at 5,4 holds service 205; it is Deadly’s |
| `block-white-pale-blue-top` | White block with a pale blue top, alone on its own pavement | White block with a pale blue top, the landing of Isle City | You arrive beside it at 64,17, and the cells in its shadow (62,16 to 62,18) are code 218, the way out of town. So “no entrance, no trigger” in `unsure` is wrong. Its shadow falls outside it: a solid block, not a basin |
| `ladder-road` | Two columns of brown blocks leading to the roof | Short thick wall of brown blocks between the town wall and the gatehouse | Codes 76 and 82 are solid, and only standing things throw a shadow |
| `vegetable-patch` | Yellow patch behind a white picket fence | Flower bed without purple flowers, behind a white picket fence | It is made of the flower beds’ pieces, code 115, solid |
| `red-floor` | Patch of red floor | Dead end with a red floor, purpose unknown | Six cells square, tile 14, rock on three sides; no trigger, no word |
| `building-gable-roof-pink` | Building with a pink gable roof | Jail with a purple gable roof | Colour 4 is purple; service 215 |
| `building-roof-domed-white` | White-roofed hall in two parts with steps | White-roofed hall in three parts with steps | Three folded roofs in the picture |

In three pieces only the **id** misleads, and the name is right: `hedge-maze-wall` is a castle wall and no hedge, `building-roof-domed-white` has no dome, `stuffed-head-horned` has a yellow beak rather than horns (not certain). An id is better left alone, since files are named after it.

The other names given “by eye” were looked at one by one and agree with the pictures and with what the houses hold. The descriptions add which trade each house has; that comes from the service codes inside it.

Two more points for the data: `pictures/places/*.png` and the enlarged pictures carry a see-through entry whose colour is black like entry 0. Converted carelessly to plain RGB, black turns see-through too, and some viewers then show it white. Convert to RGBA first. And the piece `stadium-moving-things` is a strip of cells of unequal width; the sheet `sheets/stadium.png` is the better source.

## Looked up in `research/`, because `data/` does not say it

- The window of the open lands is 23 by 17 cells (`overworld-renderer-emulation.json`). `data/routines.json` gives 25 by 17 for town and castle, and only the pictures give 23 by 17 for museum and dungeon.
- Where the list of commands and H.P., FOOD and GOLD stand on the screen: file 101 prints the status lines from row 15 at the left margin, under the commands. `data/text/machine.json` lists the words without their place. This was read, not run.

These two facts belong in `routines.json`.

**The colour of the glass is settled, and could go into the data.** `data/routines.json` says that `SYS 30048` draws the view and not which colour it uses, and `data/pictures` has views of only four of the sixteen cases. We let `museum_machine()` in `tools/make_pictures.py` (it runs the original’s own file 13B) draw the view in front of each case and counted the colours of its glass: 1, 2 and 3 (jade) green, colour 5; 4, 5 and 6 (topaz) yellow, 7; 7 and 8 (amethyst) purple, 4; 9 and 10 (sapphire) blue, 6; 11 (turquoise) pale blue, 3; 12 (ruby) red, 2; 13 (diamond) white, 1; 0 pale blue, 3; 14 and 15 white, 1. The flecks stand on dark grey, 11, everywhere. The titles under 9, 10 and 12 have other colours than the glass. What is missing for a builder of the museum: this list in `maps/museum.json`, as a `glass` for each exhibit.

## What we could not tell from the pictures

- What most outdoor creatures are. The game gives a name and a silhouette. We say in each entry what is reading and what is seen; the least certain are Bone Dweller, Carrion Mangler, Slime Weird, Scrabbler and Neural Cloud.
- What the yellow tuft of the Nerve Streaker is, whether the Raker Brute has a beak or a visor, whether Knuckles has a muzzle or a moustache, and whether Mr Potato’s bulb is a hump, a brow or a nose.
- Whether the white on the hero’s head in the last picture of the ending is hair or cloth.
- Whether `chimney-low-pale` is a chimney or a skylight.
- Whether the “M” on the Three Sisters is a gate, two tents or a letter.
- What the trades’ screens look like as a whole. The colours were read from the calls (`154:6000`), not seen.
- Which of the original’s firebolt shapes follows which.

## Weak

- **Apart from the hero and his five armours, no image model was tried.** The steps, creatures and things of the pipeline are checked only as far as the tools go: sheets that are already right come back unchanged. Most likely to go wrong: the leg in front of a step, long gowns from a master in leather and breeches (Casandra above all), creatures that stay too much what they were (the Slime Weird from a snake, the Slime Wart with legs, the Rock Beetle without its antler), and what has nothing near it, the Night Stalker above all (models add teeth).
- **Mythan Plate has the gold band in the front view only.** From the side and from behind the right wrist is plain metal with a thin gold edge. The entry asks for the band in all three.
- The style of this book is told in words and references. Until pictures A to D of packet 00 are back, nobody has seen it.
- The green ground was tried with our own pictures, as PNG and as JPEG, and not with a return of the model.
- The paint colours in the strip are our proposal, chosen by eye. So are the numbers for fill light and pace in `docs/distinctives.md`; the original’s own pace was not measured.
- The descriptions of town houses run close to one another where the houses do, and many of their “In the story” lines are only small jokes.
- Some invented touches are small jokes of ours. They are marked under “Invented” and can go without loss.

## The critic, and what became of it

A fresh critic read all this against the pictures on 26 December 2026. Every point was gone over again at the pictures, dot by dot where dots were in question, and nearly all of it was right and is mended: how the work is cut up, proportions, references, the missing distinctives (16 to 19), the comparison with Landor, white, the dungeon creatures, the other misread pieces, the magenta left in eyes, the strip, the instructions.

Where we saw it otherwise:

- **Slime Wart.** The critic has it end in a pointed tail inside the picture. It narrows and turns aside, but in its last row it is still seven dots wide. So it is described as a twist whose end is not shown; the genie is ours and marked so.
- **The Test.** The green stroke was said to be at the height of a man’s chest. It lies about two fifths of the way up the opening, so we say a little below the middle, at about the height of a belt.
- **Knuckles’ horns** are 21 dots across over a head of 13: half as wide again, not nearly twice.
- **Mr Potato’s bulb** stands beside and above the eye rather than straight over it. The doubt is right and is under “Invented”.
- **The Nerve Streaker** has two yellow threads at the small head besides the tuft, which the critic did not name; they are kept.
- **Repeats behind a creature.** The critic asked for a choice; we chose none, as in the original.
- **Fists or hands on hips** in the stance of the hero: the critic uses both; the dots cannot tell, and “fists” stays.

Before the critic, the builder’s own second pass had mended the Neural Cloud (cut out without its yellow), the firebolts (from the wrong strip), sheets of uneven proportions, a farmhouse with a yellow it does not have, claims about players of 1987, and two quotations that were our own words. Two more of those were found since, “makes you ill” and “carries you along”.
