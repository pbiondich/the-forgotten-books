# What the game was made from

Nothing here is needed to play or build the game. It is the full-size material behind the smaller files in `web/art` and `src/sound`, so that they can be made again or improved.

| Folder | What it holds | Taken into the game by |
| --- | --- | --- |
| `art/returns/` | The finished sheets, named by number, and the ending's painting. Replaced ones are in `first-try/` | `tools/adopt.py` (01 to 14), `tools/cast.py` (15 to 35), `tools/queen.py` (30), `tools/treasures.py` (36, 37), `tools/outfits.py` (40 to 44), `tools/ending.py` |
| `art/title/`, `art/prologue/` | The paintings of the title and the opening | `tools/prologue.py`, `tools/fall.py` |
| `art/box/`, `art/desk/` | The parts of the game box and of the room in the disk scene, with their fonts | `tools/box/make.mjs`, `tools/desk/` |
| `art/prompts/` | What the image models were asked for, sheets 01 to 27. Later prompts lie beside their art, in the files called `prompts.md` | |
| `art/sheets/`, `art/cast/`, `art/outfits/`, `art/treasures/`, `art/ending-and-shops/`, `art/new-style/` | The pictures the image models started from, and references | |
| `sounds/` | The 202 recordings used, all CC0 | `tools/takes.py` |
| `copy-edit/` | All the game's text as it was sent to Paul, and as it came back on 25 December 2026. `maker/` lists the text afresh (it needs `npm install typescript@5` in a separate copy) | |
| `page-checks/` | Checks of the real page, beyond those in `test/`. See its `README.txt` | |
| `first-plan.md` | The plan of 24 December 2026, kept as history. How the code is shared now is in `AGENTS.md` | |

A new version of a sheet replaces the old one in `art/returns/`: keep one file for each sheet there. The small scripts called `make.py` and the like, and those ending in `-example.py`, made the starting pictures once. They are kept as examples, and still name folders of the machine they ran on.

Left out on purpose: saved games, which are personal, and the 1988 disk image with the files taken from it.
