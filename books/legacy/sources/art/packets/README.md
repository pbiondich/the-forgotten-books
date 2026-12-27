# Art packets for The Book of the Ancients

Eighteen packets, in the order they are wanted. Each is a folder with:

- `sheet.png`: the original’s pictures, enlarged, with numbers and names. For you to look at.
- `upload.png`: the same without words, on flat magenta. For the image model. Packets of paintings also have `upload-01.png` and so on, one for each painting.
- `prompts.md`: the words to paste.

You need an image model that takes pictures as input.

## What to do

1. **Start with packet 00.** Open a new chat, upload the two files that `00-style/prompts.md` names for picture A, paste the block of words, and keep the best result. Then B, C and D.
2. **Then 01, and stop.** Send both back. We put the hero into the museum and into a town and see whether figure and place belong together. Everything after that copies him.
3. **Then in order.** For every sheet: upload `00-style/upload.png`, then the packet’s own file, and paste the words. A new chat for each packet, or the model starts to repeat itself. From 03 on you may add your finished `01-hero.png` as a third picture.
4. **Save what comes back, as it comes,** full size, in `books/legacy/sources/art/returns/`, under the name that stands above each block (`01-hero.png`, `02-1-welcome.png`). PNG if you can choose. Do not cut, shrink or clean anything. A second version gets a letter: `01-hero-b.png`.

Paintings (02, 12, 13, 17) are made one at a time. The sheets of figures are made whole, so that all on one sheet come from one hand.

| Packet | What | Wanted |
| --- | --- | --- |
| 00 style | four pictures of places | first of all |
| 01 hero | walking, 12 figures | first of all |
| 02 exhibits, first visit | 6 paintings | first hour of play |
| 03 guard | walking, 12 figures; also the hero in disguise | first hour |
| 04 people | 8 keepers, Casandra, two old men, the Warlord | first hour (rows 1 and 2) |
| 05, 06 creatures | the road; grass and forest | first hour |
| 07, 08 creatures | swamp and desert; sea and mountains | next |
| 09 raft and Pegasus | 9 figures | next |
| 10, 11 dungeon creatures | 6 and 6 | next |
| 12, 13 exhibits | 12 paintings | later in the story |
| 14 curiosities, 15 games, 16 stadium | objects and figures | later |
| 17 title and ending | 5 paintings | the title early, the rest last |

## What a good return looks like

For sheets of figures:

- the same number of cells in the same order, one object in the middle of each;
- flat magenta behind, right into the corners, without shadow, ground, lines or words;
- a wide gap round every object, nothing cut off;
- crisp square pixels, no blur;
- shown as small as a thumbnail, each object still has the outline and the colour of the original beside it;
- the walking man has one face, one height and one set of clothes in all twelve cells. This matters most, because it cannot be repaired.

For paintings:

- the large shapes stand where they stand in the original;
- nothing important in the top or bottom tenth;
- no lettering, no frame, no signature.

If one fails, send the picture back with the matching line:

| What is wrong | Say this |
| --- | --- |
| Things missing, added or moved | Use exactly the grid of my sheet, one object in the centre of each cell, in the same order. |
| Shadows, ground or a mixed background | Same figures, but make the whole background flat #FF00FF, with no shadows. |
| Things touching or cut off | Make every object a little smaller, with a wide magenta gap on all sides. |
| Blurred or painted figures | Redraw as true pixel art: crisp square pixels, about 96 of them from head to foot, fewer colours. |
| The walking man changes | Keep the figure in the first cell exactly as it is and redraw the others to match it. |
| It looks like any fantasy game | Go back to the second image. Keep its outline and its one main colour, and take away whatever is not in it. |
| The colours have gone brown and tasteful | Use the lower row of the colour strip. Strong, flat areas of colour next to each other. |
| A painting has turned into pixel art, or the other way round | Say which of the two it is, and nothing else. |

## What is yours to decide

Our recommendation is in the packets already. Say so if you want it otherwise, best before packet 01.

1. **Who is the hero?** The original never says, not even whether it is a man. *Recommended:* a young country man in white, with the tied hair of the warrior on your sleeve. If you would like the player to choose between a man and a woman, 01, 09, 16 and 17 are needed twice, and it is best to know now.
2. **How large is an outdoor creature’s drama?** Landor’s have a calm and an attacking pose. The original here has one still picture each. *Recommended:* one pose, and the game moves it. A second row can be added later to any sheet.
3. **What is the caretaker?** In the original he is not quite human. *Recommended:* leave it so, and never explain it.
4. **How far may the Blue Lion lean on your sleeve?** *Recommended:* the game’s own upright, folded pose with the sleeve’s muscle and orange light.
5. **The eight shopkeepers.** The original has one figure for all of them. *Recommended:* one family in white and grey, told apart by what they hold.
6. **Coins, keys, crown and sceptre.** The original has no pictures of them, so there is no packet. *Recommended:* once the style is settled, a sheet like Landor’s treasures, made from words alone. Shall we write it?

`docs/distinctives.md` ends with five more questions, about how the game looks and moves rather than about these sheets.

## For builders

The sheets are made by `python3 books/legacy/tools/make_art_packets.py` from the pictures in `data/`; never edit them by hand. `--check` compares. The grids are regular: cell width is the picture’s width divided by the columns, and likewise for the rows. The full description of every object is in `../descriptions/`. How the choices were made is in `../NOTES.md`.
