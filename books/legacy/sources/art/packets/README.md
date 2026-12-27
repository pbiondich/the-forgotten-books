# Art packets for The Book of the Ancients

Twenty packets. Each is a folder with:

- `sheet.png`: the original’s pictures, enlarged, with names. For you to look at.
- `upload….png`: the same without words, on one flat colour. For the image model.
- `prompts.md`: which pictures to send, in which order, and the words to paste.

You need an image model that takes pictures as input and can **edit** a picture you give it.

## What to do

1. **Start with packet 00**, pictures A to D. Open a new chat, upload the files named above the block of words, paste the block, and keep the best result.
2. **Then 01, the hero.** First one picture of him standing. Only when you like that man, the three steps, each as a change to that picture.
3. **Send both back, and stop.** We put him into the museum and into a town and see whether figure and place belong together. Then we rebuild the style pictures from yours: `style-place.png` from A to D, `style-figures.png` from the hero. Wait for them. Everything after that copies them.
4. **Then in the order of the table.** A new chat for each packet, or the model starts to repeat itself.
5. **Save what comes back, as it comes,** full size, in `books/legacy/sources/art/returns/`, under the name that stands above each block (`01-1-standing.png`). PNG if you can choose. Do not cut, shrink or clean anything. A second version gets a letter: `01-1-standing-b.png`.

Where a block says “This is an edit”, always start from the approved picture it names and never from another edit, or the man changes a little each time.

| Packet | What | Wanted |
| --- | --- | --- |
| 00 style | four pictures of places | first of all |
| 01 hero | one standing picture, three edits | first of all, then stop |
| 02 exhibits, first visit | 6 paintings | first hour of play |
| 03 guard | the hero in other clothes, 4 edits | first hour |
| 04 people | one keeper, then eight; four people of the story | first hour |
| 05, 06 creatures | the road; grass and forest | first hour |
| 07, 08 creatures | swamp and desert; sea and mountains | next |
| 09 raft and Pegasus | 9 figures | next |
| 10, 11, 18 dungeon creatures | 6, 5, and the purple one on green | next |
| 12 exhibits | 6 paintings | later in the story |
| 19 the Compendium | one painting, needed by 13, 14 and 17 | before 13 |
| 13 exhibits | 6 paintings | later |
| 14 curiosities, 15 games, 16 stadium | objects and figures | later |
| 17 title and ending | 5 paintings | the title early, the rest last |

## What a good return looks like

For sheets of figures:

- the same number of cells in the same order, one object in the middle of each;
- one flat colour behind, right into the corners, without shadow, ground, lines or words;
- a wide gap round every object, nothing cut off;
- crisp square pixels, no blur;
- shown as small as a thumbnail, each object still has the outline and the colour of the original beside it;
- the walking man has one face, one height and one set of clothes in all his pictures, and the right leg in front. This matters most, because it is hard to repair.

For paintings:

- the large shapes stand where they stand in the original;
- nothing important in the top or bottom tenth;
- no lettering, no frame, no signature.

If one fails, send the picture back with the matching line:

| What is wrong | Say this |
| --- | --- |
| Things missing, added or moved | Use exactly the grid of my sheet, one object in the centre of each cell, in the same order. |
| Shadows, ground or a mixed background | Same figures, but make the whole background flat #FF00FF, with no shadows. |
| Things touching or cut off | Make every object a little smaller, with a wide gap on all sides. |
| Blurred or painted figures | Redraw as true pixel art: crisp square pixels, about 96 of them from head to foot, fewer colours. |
| The wrong leg is in front | Keep everything. Only the legs: the leg nearer to us (or: farther from us) is in front. |
| An edit has changed the man | Start again from the approved picture and ask for fewer changes. |
| It looks like any fantasy game | Go back to the second image. Keep its outline and its one main colour, and take away whatever is not in it. |
| The colours have gone brown and tasteful | Make every colour as strong as in the second image. Strong, flat areas of colour next to each other. |
| A painting has turned into pixel art, or the other way round | Say which of the two it is, and nothing else. |

## What is yours to decide

One list, for the art and for how the game looks and plays, in the order you will meet it. Our recommendation is in the packets already.

1. **The sun** (packet 00). *Recommended:* always in the north-west, with day and night. A sun that wanders would be more real and less this game.
2. **Shop signs** (00, B). *Recommended:* none, but the map and the journal remember each house you have been in, by name. The original has no signs and Landor has. A newcomer will walk into a jail or two.
3. **What is the caretaker?** (02) In the original he is not quite human. *Recommended:* leave it so, and never explain it.
4. **The eight shopkeepers** (04). The original has one figure for all of them, as white as the hero. *Recommended:* one family in white and grey, told apart by what they hold, and from the hero by grey hair, apron and counter.
5. **Fights** (05). *Recommended:* they stay on the map where you stand, with one still picture for each creature, as in the original; the game moves it. Landor’s stage and second pose stay Landor’s. A second row can be added later to any sheet.
6. **How far may the Blue Lion lean on your sleeve?** (11) *Recommended:* the game’s own upright pose, with the sleeve’s muscle and orange light.
7. **Coins, keys, crown and sceptre.** The original has no pictures of them, so there is no packet. *Recommended:* once the style is settled, a sheet like Landor’s treasures, made from words alone. Shall we write it?
8. **Inside a secret wall** (the castle). In 1987 the hero was simply drawn on top of it. *Recommended:* the wall stays whole and he shows through it as a flat white shape.
9. **The map in the dungeons.** *Recommended:* it stays blank, without cells and without north, until the compass is found. The original has no map; without this the compass would be worth nothing.
10. **Music.** *Recommended:* title, flight and ending only. The flight had none in 1987; giving it the theme would be our one liberty.

Decided on 26 December 2026: **the hero is a man**, a young country man in white with tied hair and the gold armband; **the Compendium is a roll of hide that opens into bound leaves**, one object everywhere.

## For builders

`python3 books/legacy/tools/make_art_packets.py` makes the sheets and `layouts.json` from the pictures in `data/`; never edit them by hand. `--check` compares. `python3 books/legacy/tools/art_intake.py` looks at everything in `returns/`: it keys out the ground, cuts the cells, and says what is empty, cut off, joined or eaten by the key. Run it on every return the day it comes. For packet 04, `art_intake.py 04-1-keeper.png --repeat 4x2 -o …/04-people/start-keepers.png` lays the approved keeper out eight times. The full description of every object is in `../descriptions/`. How the choices were made is in `../NOTES.md`.
