# The framework

How this repository is laid out, what every book has in common, and the order of the work. Written on 26 December 2026, when Landor was playable in its own repository and Legacy and Blacksilver had just been recovered. Nothing here is built yet except the folders and this text.

## What we are making

One site. Its front page is a shelf with four books on it. Opening a book starts that game. All four look and feel like one collection, and a player's saved games, settings and account follow them from book to book and from device to device.

## Layout

```
the-forgotten-books/
  README.md  AGENTS.md  package.json  tsconfig.base.json
  docs/framework.md          this file
  shelf/                     the front page: the four books, saves at a glance, settings
  books/
    landor/                  Questron II. The whole of pbiondich/book-of-landor, unchanged, with its history
    legacy/                  Legacy of the Ancients
    blacksilver/             Legend of Blacksilver
    questron/                Questron
  shared/                    what two or more books use: the look, the page, sound, saves, testing, building
  research/                  recovery of the originals: extraction/, tools/, RECOVERY_*.md
```

Each book is a package of its own with its own `package.json`, installed and built from inside its folder; the root `package.json` only passes `check`, `test` and `build` on to the books that have them. The root becomes an npm workspace on the day the first piece moves to `shared/`, not before, so that Landor keeps installing exactly as it did in its own repository.

Each book has a `book.json` that the shelf reads: its name, the original it comes from, how far along it is, where its page is and what its saved games are called.

## A book

Landor is the pattern, because it already has the one property that matters: its rules and its running game have no drawing in them, and a program with no screen can play it from the title to the ending.

```
books/<book>/
  book.json                what the shelf shows
  AGENTS.md                rules that apply only to this book
  docs/how-it-works.md     what each file does, what is original, what is invented
  docs/original-rules.md   what was recovered (Legacy and Blacksilver point into research/ for this)
  src/rules.ts             the original's arithmetic and tables: pure functions, no state, no drawing
  src/game.ts              the running game: a State with a version, methods for everything the player
                           can do, events for everything that happened. No drawing.
  src/world.ts             maps
  src/story.ts             the quest
  src/ui.ts                the page: draws the game and listens to the player. Entry point of the build
  data/                    files written by tools from the original (tables, text beside Paul's copy edit)
  test/                    rule tests, and a bot that plays the whole story
  web/                     the finished page of this book
```

Three things about that pattern, as Landor has them:

- **State is plain data with a version** (`v: 1`), so it can be saved as it is. Fields are added with defaults and never renamed.
- **The game speaks in events**, and the page decides how to show them. That is what lets one set of rules have several looks, and lets a fight be staged after the dice are thrown.
- **The original's numbers are one setting** (Normal). Anything gentler is a second setting and is invented.

For Legacy and Blacksilver, `rules.ts` is written from the recovered BASIC and from `research/extraction/interface-ledger.json`, which says for every machine-code call what it takes, returns and changes. Each ledger entry that carries a rule becomes a function with a test; the entries that were checked by running the original code give the test cases.

## What is shared

Landor has all of this today, inside `src/`. A piece moves to `shared/` when the second book needs it, not before, and Landor then uses it from there. The likely order:

1. **Saves** (`saves.ts`): six slots, autosave, the copy kept with the account or on the home server. Made to take a book's own key, so each book's games stay apart and Landor's keep their names.
2. **The page** (`patch.ts`, `press.ts`, `pad.ts`, `thumb.ts`, `menu.ts`, `coach.ts`, `comforts.ts`, the fonts and `style.css`): the bar with Map, Journal, Satchel and Menu, the gold button, tips, settings, controller and touch.
3. **Building and testing** (`tools/build.mjs`, the picture packing, the page players in `test/`).
4. **The look** (`mason.ts`, `stones.ts`, `flora.ts`, `crags.ts`, `water3d.ts`, `weather3d.ts`, `heaven.ts`, `light.ts`, `fx3d.ts`, `feet.ts`): the kit that builds a solid world for flat pixel figures to stand in.
5. **Sound** (`sound/synth.ts`, `orchestra.ts`, `scene.ts`): the instruments and the player. Each book brings its own score. Legacy and Blacksilver also have their original themes and effects, recovered as SID files and recordings.
6. **Staging** (`spectacle.ts`, `brush.ts`, `outfit.ts`, `atlas.ts`): fights, the parchment map, what the hero wears.

What stays in a book: its rules, maps, story, text, and whatever in its look is its own.

## The shelf

A plain page at the root of the site. It reads the four `book.json` files, shows each book in its state (playable, coming, not begun), and for a playable one the latest saved game. Books are pages of their own under it (`/landor/`, `/legacy/`), so a book can be built, tested and opened without the others, and Landor needs no change to take its place on the shelf. The shelf and the books share saves, settings and the account through `shared/`, not through each other.

## Every book has a box

Landor's title is a game box of 1988 that the player can turn over and open (`src/box.ts`, `tools/box/` in Landor). That is where the collection's whimsy lives, so no book has a subtitle: its box says it. Each book gets a box made the same way, with the same parts:

- **Front:** a painting, the title in the gold lettering, a price sticker from a shop in the game ("Folman Market, 200 gold"), the publisher's mark (Healthy Appreciation) and "For your web browser".
- **Back:** a line of three beats ("One hero. Two worlds. Six sorcerers."), two paragraphs, four pictures from the game with captions, a short list, the "At a glance" panel, the system requirements, the product number and the line "Based on <original> (<year>)".
- **Inside:** the disk, which goes into the drive in the room at a quarter to three in the morning (`src/room.ts`, `src/micro.ts`).

A box follows its original's packaging where that was distinctive. The Book of the Ancients comes in a flat, square record-style sleeve, as its 1987 publisher sold games; Paul's front painting for it is in `books/legacy/sources/art/title/`, and keeps the original cover's own banner lettering in place of Landor's gold title. What the boxes share is their furniture: the publisher's band, the sticker, the layout of the back.

The shelf can then be what it sounds like: the four boxes standing in that room. Pick one up, turn it over, open it. Landor's box, room and machine are the first things to move to `shared/` when the shelf is built.

## Art

New art is an homage to the original's, done as modern 2.5D: the original's own subject, pose, colours and character, drawn afresh. Paul makes it, with image models, from packets the builders prepare, as Landor's sheets were made (`books/landor/sources/`).

- The book's data pack lays out every original picture as its own art object: what it is in the game, its size and colours, and an enlarged crop.
- For each art object a builder writes a **rich description** grounded in what the original shows: what the thing is and does in the game, how the original drew it (silhouette, pose, colours, the two or three marks that make it recognisable), what must survive into the new picture, and what the new picture may add. Nothing in a description is invented without saying so.
- A packet is a base sheet made from the original pictures, the book's style sheet, the descriptions, and the words to give an image model. Packets wait for Paul under "Waiting on Paul" on the board; what he sends back goes into the book the way Landor's returns do.

**Everything drawn in pixels** is made by Paul’s sprite pipeline in `sprites/`, for all books: characters in three views, walking steps, creatures and things. Each is an entry in `sprites/manifests/`, the image model edits a finished sheet, and a tool snaps the result onto the master’s exact grid. A book takes the native sheets from `sprites/out_1x/` into its own art (Legacy: `tools/art_intake.py --adopt`). Packets remain for places and paintings. `sprites/PROPOSAL.md` says how steps, creatures and things were added.

## What makes each book itself

The collection is one family, not one game in four costumes. Each book has a `docs/distinctives.md`, written from the original's screens before its look is built: how it shows a town (one screen, or scrolling), how it shows the wilderness, what its unusual places are and how the original staged them, how its games of chance and skill were laid out and played, what its screen always had on it. The new look keeps each of those in a modern form, and a reviewer checks the finished look against the list.

## Research

`research/` is the recovery of Legacy and Blacksilver: `extraction/`, `tools/` and the two `RECOVERY_*.md` files, moved there as one piece on 26 December 2026. Paths written inside those files (`extraction/...`, `tools/...`) are relative to `research/`, and the tools are run from there. A book never reads `research/` when it runs: tools write what a book needs into its `data/`, and those written files are committed. The original media (cartridge and disk images, the reference copy of another remake under `research/.reference/`) are not in the repository.

Landor's own recovery notes stay inside `books/landor/docs/`.

## The order of the work

1. **Make this folder the repository.** Done locally on 26 December 2026: the recovery moved into `research/`, first commit made. Still to do: a private repository on GitHub and the first push.
2. **Bring Landor in with its history.** Done on 26 December 2026: `books/landor` is the old repository's `main` at `0c68fdb`, file for file (the two trees have the same hash), and its commits are in this history. From there it installs, passes its type check and its 58 tests, and builds a `web/game.js` identical to the committed one. Later commits to the old repository can still be taken (`git fetch landor main && git merge -X subtree=books/landor landor/main`), but work on Landor now happens here; the old repository is to be archived with a pointer once Paul says so. Landor's own `AGENTS.md` still applies inside its folder; its commands are run from `books/landor`.
3. **Put Landor on the shelf.** The shelf page, with Landor as its one open book. The address people use for Landor keeps working.
4. **Build Legacy**: `rules.ts` and `game.ts` from the research, with tests and a bot, before any drawing. Then its page, taking from Landor whatever fits and moving it to `shared/` as it is taken.
5. **Blacksilver**, which shares a great deal with Legacy (the same engine underneath: the same sound code, the same module layout, the same two-by-two figures and step rules).
6. **Questron**: recovery first.

## Open questions

- How the shelf is staged (see "Every book has a box"). The names are settled: The Book of Questron, The Book of Landor, The Book of the Ancients, The Book of Blacksilver.
- Where the site is served from, and whether the home server and the page on claude.ai both carry the whole shelf.
- Whether Legacy and Blacksilver take Landor's 3D world as their main look, or begin with a flat look and gain the world later.
- Which version of Questron to recover.
