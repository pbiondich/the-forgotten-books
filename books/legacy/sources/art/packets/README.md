# Art packets for The Book of the Ancients

Two ways lead to the finished art.

- **Everything drawn in pixels** is made by your sprite pipeline, `sprites/` at the top of the repository: people in three views, their walking steps, creatures, and things. The words for each are fields in `sprites/manifests/`, and nowhere else. The handover is `sprites/sprite_pipeline_handover.md`; what was added to it, and why, is in `sprites/PROPOSAL.md`.
- **Paintings and places** (exhibits, title, ending, the look of the book) are made from the packets here.

The idea is the same in both. The model gets one finished picture, is told what to keep, and changes one thing. It copies what it sees far better than what it reads.

## The pipeline

In `sprites/`, once: `pip install -r scripts/requirements.txt`, and your `GEMINI_API_KEY` or `OPENROUTER_API_KEY` in the environment. With both there Gemini is used; `--provider openrouter` chooses the other, for every kind. The key is never written into a file here.

| Kind | Make candidates | Bring them onto the grid |
| --- | --- | --- |
| people, three views (22) | `python3 scripts/generate_sprites.py --kind characters` | `python3 scripts/normalize_batch.py --kind characters` |
| walking steps (3 for each of 7 people) | `python3 scripts/generate_sprites.py --kind steps` | `python3 scripts/normalize_batch.py --kind steps` |
| creatures, one view (47) | `python3 scripts/generate_sprites.py --kind creatures` | `python3 scripts/normalize_batch.py --kind creatures` |
| things, one view (38) | `python3 scripts/generate_sprites.py --kind things` | `python3 scripts/normalize_batch.py --kind things` |

1. **Say which.** `--only hero_studded_hide guard` takes only these. For steps it takes the people, the steps, or both: `--only hero step_near`. Without `--only` the whole kind runs, two candidates each. What is in `raw/` already is skipped, so nothing is paid for twice.
2. **Look at `qa/`.** Every candidate gets `<name>_c1_compare.png`, with what it started from at the left, and `<name>_c1_metrics.json`, where `flags` must be empty. The command prints the flags too.
3. **Choose.** The first candidate goes into `out_6x/` and `out_1x/` by itself, unless one is there already. For the second: `--only pixie --pick 2`.
4. **Keep it or roll again.** For colour and contrast do not roll again; tell us and we correct the dots.
5. **Commit** `raw/`, `out_6x/` and `out_1x/`. `python3 books/legacy/tools/art_intake.py --adopt` takes everything in `out_1x/` into the game.

Some start from another finished one, and the command stops and says which is missing: a step needs its person’s standing sheet, the light stuffed heads need `head_dark`, the later sails and raft pictures need `raft_sail_full`, Pegasus’s wings up and down need `pegasus_level`, five of the coins need `coin_jade`.

**What to look for**

- **People:** the armband or sword on the right side in all three views, a head as large as the master’s, the flat mouth, white that is white.
- **The size of the cells.** Rings and polished plate mislead the measuring in `normalize_sprite.py`, and not always with a flag: of your nine candidates it would have made three a sixteenth too small and one a sixth too large without saying so. `normalize_batch.py` therefore does what you did with `--pitch 4.875`: it takes the width of the picture / 256. With the single command, give `--pitch` yourself.
- **The five armours** are done and approved. Only their steps are missing. Watch that the gold band stays on the right wrist in every step; in Mythan Plate only the front view has it, and there it is hard to tell from the gold trim.
- **Steps:** lay `step_near` and `step_far` side by side. The same leg in front in both is the usual mistake. Only the side view is used from `step_pass` and `step_far`; the second step of the front and back view is the first one mirrored by the tool.
- **Creatures:** seen as small as a thumbnail, the outline and the one colour of the original.
- **Night Stalker and Dangler:** nothing in the family is near them. Ask for six (`--candidates 6`). Copy the good one from `out_6x/` to `master/night_stalker.png` or `master/dangler.png`, and in `creatures.json` give the entry that name as its `master` in place of `null`. From then on it is changed like all the others. The first good card, stone, bumper and stuffed head do the same for their kind.

**In this order**, for the first hour of play:

| Stage | `--only` | Calls at two candidates |
| --- | --- | --- |
| 1. his steps | steps: `hero` | 6 |
| 2. Studded Hide, which he wears from the start | steps: `hero_studded_hide` | 6 |
| 3. the guard and his steps | characters: `guard`, then steps: `guard` | 2 + 6 |
| 4. Isle City, the town nearest the museum | characters: `keeper_food keeper_weapons keeper_magic` | 6 |
| 5. the road, creatures that come on any ground | creatures: `pixie strider farmer eaton_warrior bandit shadow_wisp huggyn` | 14 |
| 6. the grassland | creatures: `wind_stalker scorpod bone_dweller practon_piercer carrion_mangler ventro_flailer` | 12 |
| 7. Thornberry, where exhibit 2 takes you | characters: `keeper_fortune_teller keeper_card_dealer keeper_jailer`; things: `card_blank ball bumper_left bumper_right bucket_white`, then `bucket_red` | 6 + 12 |
| | **together** | **70** |

After that the forest, swamp, desert, sea and mountains, the raft and Pegasus, the steps of the four heavier armours as he comes to earn them (6 calls each), the people of the castle, the dungeons, the games, and the curiosities last.

## The packets

Each is a folder with `sheet.png`, the original’s pictures with their names, for you to look at; `upload-….png`, the pictures to send; and `prompts.md`, what to send, the words to paste, and a few single corrections.

A new chat for each picture. Save what comes back as it comes, full size, **as PNG**, in `books/legacy/sources/art/returns/`, under the name that stands above each block. A second version gets a letter: `02-1-welcome-b.png`.

| Packet | What | Wanted |
| --- | --- | --- |
| 00 style | 4 places; we rebuild `style-place.png` from them | first |
| 02 exhibits, first visit | 6 paintings | first hour of play |
| 12 exhibits | 6 paintings | later in the story |
| 19 the Compendium | 1 painting, needed by 13 and 17 | before 13 |
| 13 exhibits | 6 paintings | later |
| 17 title and ending | 5 paintings | the title early, the rest last |

The numbers that are missing were figures and are in the pipeline now.

## What a good return looks like

- the large shapes stand where they stand in the original;
- nothing important in the top or bottom tenth;
- no lettering, no frame, no signature.

If one fails, send the picture back with the matching line:

| What is wrong | Say this |
| --- | --- |
| Things missing, added or moved | Keep everything. Only put everything back where it stands in the picture I sent. |
| It looks like any fantasy game | Go back to the second image. Keep its outline and its one main colour, and take away whatever is not in it. |
| The colours have gone brown and tasteful | Make every colour as strong as in the second image. Strong, flat areas of colour next to each other. |
| A painting has turned into pixel art, or the other way round | Say which of the two it is, and nothing else. |

## What is yours to decide

One list, for the art and for how the game looks and plays, in the order you will meet it. Our recommendation is in the packets already.

1. **The sun** (packet 00). *Recommended:* always in the north-west, with day and night. A sun that wanders would be more real and less this game.
2. **The eight shopkeepers** (`keeper_…`). The original has one figure for all of them, as white as the hero. *Recommended:* one family in white and grey, told apart by what they hold, and from the hero by grey hair, apron and counter.
3. **How far may the Blue Lion lean on your sleeve?** (`blue_lion`) *Recommended:* the game’s own upright pose, with the sleeve’s muscle and orange light.
4. **Coins, keys, crown and sceptre.** The original has no pictures of them, so their look is ours, from Landor’s keys and treasures. *Recommended:* as `things.json` has them, coins with an eye after the sleeve, in the colours of the cases they open.
5. **Inside a secret wall** (the castle). In 1987 the hero was simply drawn on top of it. *Recommended:* the wall stays whole and he shows through it as a flat white shape.

Decided so far is in `books/legacy/docs/decisions.md`.

## For builders

`python3 books/legacy/tools/make_art_packets.py` makes the sheets here and `layouts.json` from the pictures in `data/`. `python3 books/legacy/tools/make_sprite_inputs.py` makes what the pipeline starts from: the one-view masters in `sprites/master/`, from Landor’s finished figures, and the original’s pictures in `sprites/originals/`. Never edit either by hand; with `--check` both only compare. `python3 books/legacy/tools/art_intake.py` looks at the paintings in `returns/`; with `--adopt` it takes `sprites/out_1x/` into the game, dot for dot: `web/art/figures.png`, with `web/art/figures.json` naming each square. The full description of every object is in `../descriptions/`. How the choices were made, and which figure each of ours starts from, is in `../NOTES.md`.
