# Steps, creatures and things in the pipeline

Accepted by Paul, 27 December 2026; built as follows. How to run it, and in which order, is in `books/legacy/sources/art/packets/README.md`.

## 1. Walking steps

`manifests/steps.json` holds each step once for the whole cast: `step_near`, `step_pass`, `step_far`, for the hero, his five looks and the guard, 21 sheets. **A step is an edit of the character’s own finished standing sheet,** `out_6x/<id>.png`. The generator looks for it before anything is paid for, and stops with its name if it is missing.

- **Files:** `raw/<id>__step_near_c1.png`, `out_6x/<id>__step_near.png`, `out_1x/<id>__step_near.png`.
- **Anchors:** `normalize_sprite.py --align head --standing out_6x/<id>.png`. The floor stays at y = 799. The middle comes from the head (the top 20 rows of cells), since a lifted foot would push the body sideways. On the master the heads are at 278.5, 764.5 and 1277.5.
- **Flag:** a step more than 3 cells taller or shorter than the standing figure.
- **The second step** of the front and back view is the first one mirrored, by `art_intake.py`. The armband changes sides with it, as everything on the original’s figure does. Only the side view is used from `step_pass` and `step_far`.

## 2. Creatures with one view

`manifests/creatures.json`: 32 of the open lands, 12 of the dungeons, and Pegasus in three wing beats. One figure on the middle anchor, 764.5, the same grid, the same floor.

- **Start:** each entry names a finished creature of Landor’s in `master/creature_….png`. The original’s own picture goes along second, from `originals/`, “for silhouette, direction and colour only”.
- **Normaliser:** `--views 1` takes the whole sheet as one band, `--key green` takes a green ground, and `--size-class` flags what is too large or small for its class:

| Class | Cells wide | Cells tall |
| --- | --- | --- |
| `upright` | 45 to 96 | 72 to 96 |
| `large` | 70 to 96 | 72 to 96 |
| `wide` | 70 to 96 | 50 to 88 |

- **Green:** the Giant Slug, the right-hand bumper and the amethyst coin are purple and stand on green. On magenta the slug lost about half of itself. The finished sheets are on magenta again, like all others.
- **Night Stalker and Dangler** have nothing near them in Landor. Their entries say `"master": null`, and `manner` names a sheet that only shows how to draw. The first good one becomes its own master; the note in the entry says how.

## 3. Things

`manifests/things.json`: card, stone, ball, bumpers and buckets, the stuffed heads and the strange plant, the Compendium closed and open, the raft, firebolts and arrow, keys, coins, crown and sceptre. The same fields, `"anchor": "centre"` where a thing does not stand on a floor (`--align centre`, the middle of its height at 511.5).

**The first good one becomes the master of its kind:** card, stone, bumper, and the dark stuffed head. Paintings stay outside the pipeline.

## One command for each kind

`scripts/normalize_batch.py --kind characters`, `steps`, `creatures` or `things` finds every candidate in `raw/`, reads from the manifest which flags it needs, and writes `out_6x/`, `out_1x/` and `qa/`. It gives each sheet the pitch you found, its width / 256 (4.875 for 1248 x 832), because rings and polished plate mislead the measuring.

## What changed in the building

- **More masters, one for each kind of body.** The proposal had three, one for each size class. There are 48, because what a creature starts from matters more than its size: a snake from a snake, a winged one from an eagle.
- **`edit_of`.** Some things start from another finished one of ours, so that they match: Pegasus’s wings, the sails, the raft waiting, five coins, five stuffed heads, the red bucket.
- **Masters have been through the normaliser once,** so that they come back from it unchanged. Landor’s outlines are a little lighter than yours and were deepened.
- **The middle of a creature is the middle of its whole width,** not of its feet, which may stand anywhere under it.
- **The middle of a head comes from the character’s own standing sheet,** and from the master only when none is given. A helmet with a crest has its middle elsewhere.
- **Coins, keys, crown and sceptre were added.** The original only names them. They start from Landor’s keys and treasures.
- **The comparison picture shows the back view too,** and for creatures and things what they started from.
- **Nothing here has been tried with the image model,** apart from the hero’s standing sheets.
