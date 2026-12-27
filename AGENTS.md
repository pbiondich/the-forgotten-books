# Working on The Forgotten Books

For any bot or person who changes this repository. `docs/framework.md` says how it is laid out and why; read it first. Each book has its own `AGENTS.md` and `docs/how-it-works.md`, and those win inside that book's folder.

This repository is private and must stay so: it holds text, maps, pictures and sound taken from commercial games, and it is a gift that the family should see before anyone else does.

## Rules for every book

- **The original's rules and numbers are kept.** Fights, prices, odds, ranks and maps are the original's. Do not rebalance by feel. What was recovered is written down per book (`docs/original-rules.md`, or for Legacy and Blacksilver the files under `research/extraction/`). Whatever is invented is said to be invented, in that book's `docs/how-it-works.md`.
- **Paul's decisions outrank the original where he made one.** They are recorded with both versions of the rule: `books/legacy/docs/decisions.md` (with `research/extraction/legacy-rule-decisions.json` for the cartridge and disk differences), `research/extraction/blacksilver-rule-decisions.json`, and Landor's `docs/how-it-works.md`. Do not reopen them and do not extend them by analogy; ask.
- **Rules and running game have no drawing in them.** Every book keeps the pattern Landor proved: `rules.ts` (the original's arithmetic), `game.ts` (the running game, driven by calls, telling what happened as events), and the page on top. A book must be playable from start to ending by a program with no screen. That is how it is tested.
- **Saved games keep working.** A book's saved state has a version. Add fields with a default; never rename or drop one. Each book keeps its own save keys; Landor's are called `questron2-...` on purpose.
- **One family, four faces.** The collection shares one manner, set by Landor: flat pixel figures in a solid, lit world (modern 2.5D), the same lettering, bar and box. But each book keeps what made its original look and play like itself and no other (Paul, 26 December 2026). Questron shows a whole town on one screen where Questron II scrolls; Legacy has its museum of exhibits; and so on. Before a book's look is built, its distinctives are written down in its `docs/distinctives.md`, from the original's own screens, and the look is judged against that list. Never make one book look like another for the sake of sharing code.
- **New art is homage.** Every new picture starts from the original's picture of the same thing and a written description of it; see `docs/framework.md`, "Art".
- **Figures come from the sprite pipeline.** Whoever stands in three views (side, front, back) is made in `sprites/`: an edit of an immutable master sheet, described by fields in `sprites/manifests/characters.json`, brought onto the master’s grid by `sprites/scripts/normalize_sprite.py`. It is Paul’s design (`sprites/sprite_pipeline_handover.md`) and serves every book. Never edit `sprites/master/`, `out_6x/` or `out_1x/` by hand, never write an API key into the repository, and never copy a character’s words anywhere else.
- **Games of chance and skill play as the originals did**, with the original's rules, odds and payments unless Paul has decided otherwise, and are presented in a modern way, as Landor's casino is.
- **Shared code.** Shared pieces live in `shared/` and are changed there, not copied into a book. Do not move a piece into `shared/` until a second book needs it.
- **Original media.** No disk or cartridge images in the repository. Under `research/`, the files taken out of those images are committed, because the research tools and anyone continuing that work need them; Paul allowed this on 26 December 2026 on the understanding that the repository is never made public. A book commits what its tools write from the original, with a note on which tool wrote it; Landor keeps its own stricter rule (see `books/landor/AGENTS.md` once it is here).
- **Text.** Paul copy edits all text a player reads. Do not reword what he has edited. Style, from Landor: curly quotes and apostrophes, `…` as one character, no em-dashes, British spelling in prose.

## Sharing the code

- `main` is the one shared copy. Work on a branch of your own and push it.
- Who does what (Paul, 26 December 2026): builders (Claude Opus at high effort) make everything inside a book, and what moves to `shared/`. One orchestrating session writes their briefs, checks what comes back against the recovered original and Paul's decisions, merges what passes and tells Paul what went in. Paul reverts whatever he does not like. A builder never merges its own work into `main`.
- `board/board.json` is the progress board Paul reads. The orchestrator keeps it; a builder reports, and does not edit it.
- Never force-push `main`, and never rewrite or delete someone else's branch.
- Built files that are committed (for example a book's `web/game.js`) are never edited or merged by hand: take either side and build again.
