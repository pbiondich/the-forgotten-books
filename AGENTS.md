# Working on The Book of Landor

For any bot or person who changes this code. `docs/how-it-works.md` says what each file does and what comes from the 1988 original; read the part you are about to change. `README.md` is only the short introduction, so keep working details out of it.

This repository is private and must stay so: it holds text, maps and pictures taken from a commercial game.

## Set up and check

Node 22 or later.

    npm install
    npm run check     # types
    npm test          # rules, story and rumours, about 15 seconds
    npm run build     # writes web/game.js

Serve `web/` with any static server to play. `node test/page.mjs desktop 50 /tmp/shots` plays the real page with the automatic player and saves pictures; it needs Playwright with Chromium, which `npm install` does not bring.

## Sharing the code

- `main` here is the one shared copy. Several workers change it at the same time, so start from a fresh `git fetch`.
- Work on a branch of your own and open a pull request into `main`. Paul decides what is merged. (The Claude threads of Paul's project push small, checked changes straight to `main`.)
- Never force-push `main`, and never rewrite or delete someone else's branch.
- Before each push, bring in the latest `main`, then run the check, the tests and the build.
- `web/game.js` is built from `src/` but is committed. Never edit it by hand or merge it by hand: on a conflict take either side and run `npm run build`.
- `src/ui.ts` and `src/game.ts` are touched by everyone. Put new work in a file of its own, with a small hook in those two.

## Rules that are easy to break

- Paul's saved games must keep working. Add fields with a default; never rename or drop one. The keys called `questron2-...` keep their old name on purpose.
- Never commit saved games, or a `landor-home.sh` that was packed with some.
- Numbers for fights, prices and ranks are the original's. Do not rebalance by feel. `docs/original-rules.md` has what was recovered. Say in `docs/how-it-works.md` what is invented.
- Paul copy edited all the text. Read the style line in `docs/how-it-works.md` before writing any, and do not reword what is there.
- `src/words.ts`, `src/data.ts`, `src/data2.ts` and `src/dungeon-data.ts` are written by tools from the original disk, which is not in this repository, so those tools cannot be run from a plain clone. Never add the disk image or its files.
- The full-size art and the sound recordings are in `sources/`; its `README.md` says which tool takes each into the game. The game never reads that folder. Do not add zips or screenshots to it, because every clone carries its size (about 120 MB).
- In the 3D world, walls keep one height as you approach, and ground you cannot walk on must look plainly different from ground you can.

## Putting a new version out

Merging changes neither copy that Paul plays.

- At home: see the next section.
- The page on claude.ai is updated only by Claude, from a build of `main`.

## Updating the home server from `main`

The game runs in a small container on one of Paul's Proxmox boxes, found by its tag `landor-game`. `/srv/landor/web` is the game and is replaced by every update. `/srv/landor/saves` holds Paul's saved games: never delete, overwrite or move it, and never point a sync or a `git clean` at `/srv/landor`.

1. Get the new version, in a clone on any machine with git and Node 22: `git switch main && git pull --ff-only`.
2. Pack it: `node tools/home.mjs`. It uses the committed `web/game.js`, so it needs no `npm install`, and writes `home-build/landor-home.sh`. Give it no folder of saves.
3. Put it on the server, one of two ways:
   - from the Proxmox box that has the container, as root: `bash landor-home.sh`. On another box of Paul's it would make a second, empty server.
   - from inside the container, as root:

         d=$(mktemp -d)
         sed '1,/^__GAME__$/d' landor-home.sh | base64 -d | tar -xz -C "$d"
         sh "$d/inside.sh" && rm -r "$d"

4. Check it: `curl -s http://ADDRESS/game.js | sha256sum` must give the same as `sha256sum web/game.js` in the clone. Reload the page to see it.

Do not copy or `git pull` the bare `web/` folder onto the server. The packed page differs by one line in its head, `landor-saves`, and without it the game stops keeping its saves on the server.

To go back to an earlier version, check out that commit and do steps 2 to 4 again. The saves stay.
