# Notes on the art of The Book of the Ancients

What was decided and why, what was corrected, what we could not tell, and what is weak. Written on 26 December 2026 with the descriptions, the packets and `docs/distinctives.md`.

## Decided, and why

1. **The sun stands in the north-west and shadows fall to the south-east.** Every town picture of the original does it, and the trees are yellow above left and blue below right. It is the book’s most consistent habit.
2. **Two lights**, fire and the cold light of the Ancients. The original has the torches and the cases. That the second light also explains the pale blue counter, the healing box, the moving floors and the white landing block is our reading; it ties things together that only share a colour. A builder may drop any one of these without harm.
3. **One dominant colour a figure.** The original’s one-colour figures become dress: white, yellow, light green. Creatures keep theirs.
4. **One sheet for the guard and for the hero in disguise**, because they are the same picture in the original.
5. **One pose for each outdoor creature.** The original has one. The question whether to add a second is with Paul.
6. **No signs on houses.** The original has none. The question is with Paul.
7. **Creatures with a light patch behind them** (Wind Stalker, Carrion Mangler, Venom Floater) are sent to the image model without it, like the others. The Neural Cloud is the exception: we take the yellow patch for the cloud itself.
8. **The enlarged sheets come twice**, with words and without. Image models copy words into their pictures.
9. **Base sheets stay as they were found.** The upload sheets only take away the floor or card around an object, from the edge inwards; patches of it that are enclosed stay. No dot is changed or added.
10. **Buildings, ground, walls, water, chests and doors have descriptions but no packet.** In Landor these are built in code, and the family stays that way. If a painted roof covering or a wall is wanted later, `make_art_packets.py` can cut one from the same pictures.
11. **The Guardians, the lender and the banker** have no picture of their own in the original; they use the merchant’s. Packet 04 gives the healer the ice-blue cloth, and the Guardian of Eagle Hollow is that healer.
12. **Four pictures of places come before the hero**, unlike in Landor, where the style sheet was a finished screen. This book has none yet to show.
13. **Tarmalon’s outline on the tapestry** should come from the game’s map. The exhibit’s own picture agrees with it as far as 120 by 64 dots can.
14. **The hero** is a white tunic, sandy tied hair and an armband. The text gives rawhide, bare hands and the armband; the figure gives white and the stance; the hair is from the sleeve.
15. **Edition of words.** Quotations keep the game’s spelling (magnificient, millenia) and are set in mixed case only so that they can be read. They are not a copy edit.

## Names corrected

For the tools that write `data/`; nothing was changed there.

| Piece | Name in the data | What it is | How we know |
| --- | --- | --- | --- |
| `wall-thing-pale` | something pale blue, a mirror or a pane | **a stuffed head**, seen full face | the cells (32,36), (32,38) and (32,39) beside it carry code 201, for which Xamine says A STUFFED HEAD GAPES AT YOU |
| `counter-glass` | counter “only in the magic shop of Eagle Hollow” | the counter of the **healer** of Eagle Hollow, where the Guardians of the Scroll meet | the house at 9,29 holds service 206, not 205; the magic shop is the house at 5,4 |
| `wall-inside-orange-slats` | magic shop of Eagle Hollow | the **healer’s** house, The Surgery | the same |
| `wall-inside-yellow` | house with a yellow wall | the **magic shop** of Eagle Hollow, Deadly’s | service 205 |
| `block-white-pale-blue-top` | no name; “no trigger” | the **landing** of Isle City: you arrive beside it at 64,17, and the cells in its shadow (62,16 to 62,18) are code 218, the way out of town. A solid block, not a basin: its shadow falls outside it | the map |
| `ladder-road` | no name; a path or crates | a **short thick wall** of brown block that joins the town wall to the gatehouse | codes 76 and 82 are solid, and only standing things throw a shadow |
| `vegetable-patch` | no name | a **bed** made of the flower beds’ pieces without the purple; solid | code 115 |
| `red-floor` | no name | a **dead end** six cells square, floor tile 14, rock on three sides | the map; no trigger, no word. Its purpose stays unknown |
| `hedge-maze-wall` | pale blue walls (id says hedge) | the castle’s ordinary walls in pale blue; not a hedge | the picture |
| `building-gable-roof-pink` | pink | **purple** (colour 4); it is the jail | the picture; service 215 |
| `stuffed-head-horned` | white and yellow (id says horned) | white with a red stripe and a yellow point: more a beak than a horn | the picture; not certain |
| `building-roof-domed-white` | (id says domed) | no dome; three folded roofs | the picture |

The other names given “by eye” were looked at one by one and agree with the pictures and with what the houses hold. The descriptions add which trade each house has; that comes from the service codes inside it.

Two more points for the data: `pictures/places/*.png` and the enlarged pictures carry a see-through entry whose colour is black like entry 0. Converted carelessly to plain RGB, black turns see-through too, and some viewers then show it white. Convert to RGBA first. And the piece `stadium-moving-things` is a strip of cells of unequal width; the sheet `sheets/stadium.png` is the better source.

## Looked up in `research/`, because `data/` does not say it

- The window of the open lands is 23 by 17 cells (`overworld-renderer-emulation.json`). `data/routines.json` gives 25 by 17 for town and castle, and only the pictures give 23 by 17 for museum and dungeon.
- Where the list of commands and H.P., FOOD and GOLD stand on the screen: file 101 prints the status lines from row 15 at the left margin, under the commands. `data/text/machine.json` lists the words without their place. This was read, not run.

These two facts belong in `routines.json`.

## What we could not tell from the pictures

- What most outdoor creatures are. The game gives a name and a silhouette. We say in each entry what is reading and what is seen; the least certain are Bone Dweller, Carrion Mangler, Slime Weird, Scrabbler and Neural Cloud.
- What the yellow parts of the Nerve Streaker are, and whether the Raker Brute has a beak or a visor.
- What the hero holds in the last picture of the ending: sword or staff. And whether the white on his head is hair or cloth.
- Whether `chimney-low-pale` is a chimney or a skylight.
- Whether the “M” on the Three Sisters is a gate, two tents or a letter.
- The colour of the glass for jade, turquoise, ruby and diamond. The pictures show four of the cases. The titles are green for jade, pale blue for turquoise, yellow for the Four Jewels and white for Pegasus. The drawing code would settle it.
- What the trades’ screens look like as a whole. The colours were read from the calls (`154:6000`), not seen.
- Which of the original’s firebolt shapes follows which.

## Weak

- **No image model was tried with these sheets.** The words were written after Landor’s, which worked, but the first returns will teach us what to change. Most likely to go wrong: the twelve walking figures (the original’s shapes are so bare that the model may invent a different man in each cell), the Night Stalker (models add teeth) and the Slime Weird.
- The style of this book is told in words and references. Until pictures A to D of packet 00 are back, nobody has seen it.
- The “paint” colours in the strip are our proposal, chosen by eye from the machine’s colours and the sleeve.
- The original’s figures have no back. Row 3 of packets 01 and 03 shows the same shapes as row 2.
- The descriptions of town houses run close to one another where the houses do. They differ in what matters to a builder: colour, pattern, trade and place.
- Some invented touches are small jokes of ours. They are marked under “Invented” and can go without loss.

## The second pass

The brief asked for a fresh critic. The builder had no means of starting one, so **no second pair of eyes has seen this work**. The builder went over it again as a critic would: the sheets one by one, the descriptions against the pictures, the prompts against the sheets, and by program whether every colour named in “The original” occurs in that picture. A fresh critic is still wanted, best with packets 00, 01 and 10 and the creatures of the land.

What that pass found and changed:

- The Neural Cloud had been cut out like the others, and only its three dark marks were left. It keeps its yellow now.
- The two reference windows for the pictures of a town and of the castle were badly chosen: the first cut through every roof, the second had no wall in it, though walls are what is particular about the castle. Both are new, and their words with them.
- Small objects (stuffed heads, bumpers, firebolts) were lost in their cells. They are now as large as the cell allows. The firebolts had been cut from the wrong strip.
- Sheets were 4 to 3 in some packets and 3 to 2 in others. All sheets of figures are 1536 x 1024 now, the size Landor’s were made at.
- The rules at the head of three prompts contradicted what followed (pixel size of the dungeon creatures; “never from above” for two creatures that lie in the water). They agree now.
- One description named a yellow that is not in the picture (the farmhouse of Laingsburg), and two claimed to know what players of 1987 thought. Gone.
- `docs/distinctives.md` had claimed that ten trades have screens of their own; it is eight. It had nothing on the flashing screens of the original, which must not come back.
- Every quotation in the descriptions, the distinctives and the prompts was looked up in `data/` by program, and those not found whole were compared with the listings. Two were our own words in quotation marks under “In the story”, as if the game said them (the long counter and the blue door mat). Both are gone. The rest are the original’s lines, some of them put together from the parts its code prints, or plainly our own remarks.
