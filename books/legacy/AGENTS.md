# Working on The Book of the Ancients

For any bot or person who changes this book. The repository's own `AGENTS.md` and `docs/framework.md` come first; this adds what applies here. `docs/how-it-works.md` says what each file does and what comes from the 1987 original; `docs/port-map.md` says what each module still to be ported consists of; `docs/OPEN.md` keeps every doubt and every call that was made.

## Set up and check

Node 22 or later, in this folder.

    npm install
    npm run check     # types, of the game and of its tests
    npm test          # under a minute; the rules beside the original's own code, and the data
    npm run play      # five games by the bot, without a screen; `-- whole` for one from a new hero to the ending
    npm run build     # the page, into web/; commit what it writes. A test says when it is stale
    FULL=1 npm test   # every square of every land and ten times the cases, some minutes; before a big change is handed in

The game reads the original's tables and maps from `data/` (`data/README.md` says what is where; `npm run data` writes it again). Only the tests read `research/extraction/`, because they run the original's own code; `src/` never does. `npm test` also checks the data, and builds it once more to compare.

## Rules that are easy to break

- Keep the original's numbers, its order of throws and its slips, except the few slips Paul had mended (`docs/decisions.md`). A slip that is kept is noted beside the code and in `docs/OPEN.md`. Nothing is made gentler here; if there is ever a gentler game, it is a second setting, and invented.
- Paul's choices are in `docs/decisions.md` (all of them for this book: which release to follow, the slips he had mended, the look) and, for the cartridge and disk differences, line by line in `research/extraction/legacy-rule-decisions.json`. Do not reopen them or stretch them.
- Every chance comes from `g.dice`, which are the Commodore's own generators, or in the four contests from `fair(g)`. Never `Math.random`, never a clock.
- A turn keeps nothing outside the state, because a save made at a question plays the turn again.
- No drawing, no browser and no Node in `src/`. Data files are imported (`with { type: 'json' }`), not read, so that a page can be built from them.
- Saved games keep working. Add fields with a default, never rename or drop one. `test/saves/first.json` is the first save ever made of this book: never change it, and put a new one beside it when the state has grown a good deal.
- The words of the game are the original's until Paul has edited them. They are in `src/words/`, each with the line it comes from, and a test holds them to it. When he has edited one, add its name to `EDITED` in `test/words.test.ts`.
- A module is ported when its turns have been compared with the original's own lines (`test/original/beside.ts`) and nothing differs. Any difference that is meant is written into the test and into `docs/OPEN.md`.

## Where to work

Each module has files of its own, listed at the top of `docs/port-map.md`. Stay in yours. Work on a branch; the orchestrator merges.
