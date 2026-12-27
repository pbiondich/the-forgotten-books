# What the game is made from

Nothing here is needed to play or build the game. It is the full-size material behind the smaller files the game uses, kept so that they can be made again or improved, as in `books/landor/sources/`.

| Folder | What it holds |
| --- | --- |
| `art/title/` | `sleeve-front.jpg`: Paul's painting for the front of the box, 26 December 2026, after the cover of the 1987 original, with the title on its parchment banner. Second version, as received in the chat (1408 x 1408); a larger copy replaces it if Paul sends one. |
| `art/descriptions/` | A description of every one of the original’s 328 pieces of art: what it shows, what it is, and what it becomes in the remake. `index.json` lists them for programs. Facts and list are kept by `tools/make_art_index.py` |
| `art/packets/` | Twenty numbered packets for making the finished art with image models: sheets, words, and instructions in `README.md`. The sheets are made by `tools/make_art_packets.py`; what comes back is judged by `tools/art_intake.py`, which also takes it into `web/art/figures.png` |
| `art/returns/` | The finished art as it comes back, named by packet |
| `art/NOTES.md` | What was decided about the art, names corrected, and what is weak |
| `page-checks/` | Eleven pictures of the first page of the game, 27 December 2026, from `tools/page/tour.ts` |

The box of this book is a flat, square record-style sleeve, as the original's publisher sold its games, not a tall box like Landor's. The builders weather the painting, add the stickers and give the sleeve its depth; the painting itself is not repainted.
