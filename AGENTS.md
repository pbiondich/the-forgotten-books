# Working on The Book of Landor

For any bot or person who changes this code. `README.md` says what each file does and what comes from the 1988 original; read the part you are about to change.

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
- Numbers for fights, prices and ranks are the original's. Do not rebalance by feel. `docs/original-rules.md` has what was recovered. Say in the README what is invented.
- Paul copy edited all the text. Read the style line in the README before writing any, and do not reword what is there.
- `src/words.ts`, `src/data.ts`, `src/data2.ts` and `src/dungeon-data.ts` are written by tools from the original disk, which is not in this repository. Neither are the full-size art, the sound recordings or anything else under `/mnt/project-files/`, so the tools that read those cannot be run from a plain clone.
- In the 3D world, walls keep one height as you approach, and ground you cannot walk on must look plainly different from ground you can.

## Putting a new version out

Merging changes neither copy that Paul plays.

- At home: `npm run home` makes `home-build/landor-home.sh`. Run it as root on the Proxmox box that already has the game: it swaps the game and keeps the saves. See "On a home server" in the README.
- The page on claude.ai is updated only by Claude, from a build of `main`.
