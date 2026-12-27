# Art packets for The Book of the Ancients

Two ways lead to the finished art.

- **Everyone who stands in three views** (the hero’s armours, the guard, the keepers, the people of the story, the man in the stadium) is made by your sprite pipeline, `sprites/` at the top of the repository. Its handover is `sprites/sprite_pipeline_handover.md`. The words for each are fields in `sprites/manifests/characters.json`, and nowhere else.
- **Everything else** (creatures, steps, raft and Pegasus, things, places, paintings) is made from the packets here. `sprites/PROPOSAL.md` says how steps, creatures and things could join the pipeline.

The idea is the same in both. The model gets one finished picture, is told what to keep, and changes one thing. It copies what it sees far better than what it reads: from a description alone we got tall painted men, and from Landor’s hero, edited, we got yours. So the pixels, the outline and the large heads come along by themselves.

## The pipeline

In `sprites/`, once: `pip install -r scripts/requirements.txt`, and your `GEMINI_API_KEY` in the environment. The key is never written into a file here.

1. **Make candidates.** `python3 scripts/generate_sprites.py --only hero_studded_hide` writes two into `raw/`. Without `--only` it runs all 22 characters. What is in `raw/` already is skipped.
2. **Bring one onto the grid.** `python3 scripts/normalize_sprite.py raw/hero_studded_hide_c1.png --out-6x out_6x/hero_studded_hide.png --out-1x out_1x/hero_studded_hide.png`
3. **Look at `qa/`.** `<id>_compare.png` shows the master’s front view, then the new front and side. Check that the armband or sword is on the right side in all three views, that the head is as large as the master’s, that white is white, and that no eye has lost its white. In `<id>_metrics.json`, `flags` must be empty, and heights should be 80 to 86 cells bare-headed, 88 to 94 with a hat. The back view is only in `out_6x/`.
4. **Keep it or roll again.** For colour and contrast do not roll again; tell us and we correct the dots.
5. **Commit** `raw/`, `out_6x/` and `out_1x/`. `python3 books/legacy/tools/art_intake.py --adopt` takes everything in `out_1x/` into the game.

**In this order:** `hero_studded_hide`, `hero_ring_mail`, `hero_double_mail`, `hero_plated_mail`, `hero_mythan_plate`, and lay the five side by side: they must read as a climb at the size of a stamp. Then `guard`, the eight `keeper_…`, and the rest.

## The packets

Each is a folder with:

- `sheet.png`: the original’s pictures with their names. For you to look at.
- `start-….png`: finished figures to be changed. Send this **first**.
- `originals-….png`: the original’s pictures of ours, in the same places, for silhouette and colour only. Send it second, where the packet says so.
- `upload-….png`: the original’s picture, for paintings and for the few things that have no relative in Landor.
- `prompts.md`: what to send, the words to paste, and a few single corrections.

A new chat for each picture. Save what comes back as it comes, full size, **as PNG**, in `books/legacy/sources/art/returns/`, under the name that stands above each block. A second version gets a letter: `05-1-creatures-b.png`.

| Packet | What | Wanted |
| --- | --- | --- |
| 01 hero’s steps | 2 pictures by hand, or the proposal | early |
| 00 style | 4 places; we rebuild `style-place.png` from them | early |
| 02 exhibits, first visit | 6 paintings | first hour of play |
| 05, 06 creatures | road; grass and forest; 4 pictures | first hour |
| 07, 08 creatures | swamp and desert; sea and mountains; 4 pictures | next |
| 09 raft and Pegasus | 2 pictures | next |
| 10, 11, 18 dungeon creatures | 3, 2, and 2 on green | next |
| 12 exhibits | 6 paintings | later in the story |
| 19 the Compendium | 1 painting, needed by 13, 14 and 17 | before 13 |
| 13 exhibits | 6 paintings | later |
| 14 curiosities, 15 games, 16 firebolts | 3 pictures | later |
| 17 title and ending | 5 paintings | the title early, the rest last |

03 and 04 only point to the pipeline.

## What a good return looks like

For sheets of figures:

- the same number of figures in the same places and of the same size as in the picture you sent;
- the same large square pixels, sharp to the edge;
- one flat colour behind, right into the corners, without shadow, ground, lines or words;
- a wide gap round every object, nothing cut off;
- shown as small as a thumbnail, each object still has the outline and the colour of the original beside it;
- the hero has one face, with a short flat mouth, one height and one set of clothes in all his pictures, and the right leg in front. This matters most, because it is hard to repair.

For paintings:

- the large shapes stand where they stand in the original;
- nothing important in the top or bottom tenth;
- no lettering, no frame, no signature.

If one fails, send the picture back with the matching line:

| What is wrong | Say this |
| --- | --- |
| Things missing, added or moved | Keep everything. Only put every figure back where it stands in the first picture. |
| Shadows, ground or a mixed background | Keep everything. Only make the whole background flat #FF00FF, with no shadows. |
| Things touching or cut off | Keep everything. Only make every figure as large as in the first picture. |
| Blurred or painted figures | Start again from the first picture, and ask for fewer changes. |
| The head has shrunk, the man has grown | Keep everything. Only make the head as large as in the first picture. |
| The wrong leg is in front | Keep everything. Only the legs: the leg nearer to us (or: farther from us) is in front. |
| He smiles | Keep everything. Only make the mouth one short flat line. |
| An edit has changed the man | Start again from the approved picture and ask for fewer changes. |
| It looks like any fantasy game | Go back to the second image. Keep its outline and its one main colour, and take away whatever is not in it. |
| The colours have gone brown and tasteful | Make every colour as strong as in the second image. Strong, flat areas of colour next to each other. |
| A painting has turned into pixel art, or the other way round | Say which of the two it is, and nothing else. |

## What is yours to decide

One list, for the art and for how the game looks and plays, in the order you will meet it. Our recommendation is in the packets already.

1. **Steps, creatures and things in the pipeline** (`sprites/PROPOSAL.md`). *Recommended:* yes, steps first.
2. **The sun** (packet 00). *Recommended:* always in the north-west, with day and night. A sun that wanders would be more real and less this game.
3. **The eight shopkeepers** (04). The original has one figure for all of them, as white as the hero. *Recommended:* one family in white and grey, told apart by what they hold, and from the hero by grey hair, apron and counter.
4. **How far may the Blue Lion lean on your sleeve?** (11) *Recommended:* the game’s own upright pose, with the sleeve’s muscle and orange light.
5. **Coins, keys, crown and sceptre.** The original has no pictures of them, so there is no packet. *Recommended:* once the style is settled, a sheet like Landor’s treasures, made from words alone. Shall we write it?
6. **Inside a secret wall** (the castle). In 1987 the hero was simply drawn on top of it. *Recommended:* the wall stays whole and he shows through it as a flat white shape.

Decided so far is in `books/legacy/docs/decisions.md`.

## For builders

`python3 books/legacy/tools/make_art_packets.py` makes the sheets and `layouts.json` from the pictures in `data/`, from Landor’s finished figures and from `sprites/master/master_reference.png`; never edit them by hand. `python3 books/legacy/tools/art_intake.py` looks at everything in `returns/` and says what is wrong with it; run it the day a return comes. With `--adopt` it takes `sprites/out_1x/`, and every good return whose pixels are exact blocks, into the game, dot for dot: `web/art/figures.png`, with `web/art/figures.json` naming each square. The full description of every object is in `../descriptions/`. How the choices were made, and which figure each of ours starts from, is in `../NOTES.md`.
