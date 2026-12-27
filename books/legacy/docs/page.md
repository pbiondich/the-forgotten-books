# The page

How The Book of the Ancients is shown and played in a browser. The rules are in `src/` and know nothing of this; the page asks them, shows what they tell, and decides nothing. Everything here is in `page/`, `web/` and `tools/page/`.

## To play and to look

    npm run build                        # writes web/game.js (pictures and sounds are inside it) and web/voice.js; commit both
    cd web && python3 -m http.server     # any plain server will do; nothing comes from another host

- `node --experimental-strip-types tools/page/tour.ts /tmp/frames` walks through the whole page in a real Chrome and saves a picture of every stop with a list. `... /tmp/frames town,phone` does only those.
- `tools/page/hands.mjs` presses keys, taps and looks; `scenes.ts` puts a hero into any situation at once; `walk.ts` finds the way to a counter, a display or a square. On the page itself, `take(text)` takes up a saved game and `text()` gives one.
- The tests: `page-views` (corridors, cases, torches and beasts, dot for dot against the original's machine code), `page-look` (towns and lands against the pack's pictures), `page-games` (Flip-Flop's ball and board against file 171, the stadium, and that none of their sounds is silent), `page-seen` (whole games shown from their events alone must agree with the state after every turn, one of them from a new hero to the ending), `page-built` (the built page is not stale, asks no other host, and says nothing that is not in `page/words.ts`). `FULL=1` looks at every square.

## How it is made

`Game` settles a whole turn at once and then tells what happened. `show.ts` takes those events one after another and gives each its moment. `seen.ts` is what has been shown so far; it follows the events and is put right by the state at the end of the turn. A **look** (`look.ts`) draws a `Seen`. There is one look, `flat.ts`, the original's; a second one, the solid world to come, has to do the same two things and nothing else changes.

| | |
| --- | --- |
| `main.ts` | the title (the sleeve), the name, the opening words, taking up a game |
| `ui.ts` | the page of a game: keys, touch, controller, commands, questions, words, the clock that loses a turn, saving |
| `show.ts`, `seen.ts` | see above |
| `flat.ts`, `corridor.ts`, `screen.ts`, `art.ts` | the original look: 16 colours by number, whole dots |
| `boards.ts`, `contest.ts` | Flip-Flop and the stadium: the drawing, and what runs them |
| `table.ts`, `counter.ts`, `fight.ts` | cards and stones; the shops' own colours; the fight's scene |
| `sound.ts`, `sound/` | the original's sound program on a small 6502, and a sound chip made of arithmetic. `sound/made.ts` has the sounds the two games made for themselves |
| `names.ts` | what a thing is called before the hero |
| `memory.ts`, `atlas.ts` | what this hero has seen: lands, towns, houses, dungeons, creatures met; the maps |
| `menu.ts`, `saves.ts`, `prefs.ts`, `words.ts` | the menu; the slots, under `forgotten-legacy`; the settings; every word the page adds |

What comes from the original beyond `data/` is taken out by `tools/page/views.py`, which runs the original's own code: the pieces of the corridors, the torches, the moving pictures and tiles, the boards of the two games.

## The family's, and this book's

**The family's**: the bar, journal, satchel, menu, lettering and buttons; saving after every turn, with six slots; comforts (text size, reduced motion, thumb side); the hero's figure in the satchel, in the armour he wears.

**This book's** (`distinctives.md`): the list of commands beside the picture with their first letters, only those that exist where you stand; one window at the foot for everything that is said; the shop that fills the picture in its trade's two colours; the corridor and the display case; silence between the theme's two places; time that passes if you wait too long.

## Copied from Landor, to go to `shared/`

A third book will want all of this. `press.ts`, `patch.ts`, `thumb.ts`, `badges.ts` are Landor's as they stand; `pad.ts` with one constructor written out. Taken after Landor's and changed: `dom.ts` (`h`, `button`), `saves.ts` (the slots), the comforts in `prefs.ts`, the frame of `menu.ts`. New here and of use to others: `sound/` but for `made.ts` (any Commodore book), `screen.ts`, `tools/page/hands.mjs` with `tools/sleeve/look.mjs`, and the way of `show.ts` and `seen.ts`.

## Stand-ins

- **The fight's scene** is the land under you, three times as large, with the creature's card and your figure. The full staging of a first fight waits for its art; `Fight.first` says when it is one, and the save remembers who has been met.
- **Music**: `PIECES` in `sound.ts` is empty. It says which piece belongs where, for the pieces still to be written.

## Calls that were made

Look and arrangement:

1. Seen from above, the ground slides by whole dots where the original jumped a square. With reduced motion it jumps.
2. Hurt, healed and the museum's flash show on the picture's edge, not as a flash of the whole screen. The dungeon's and the outer sea's border colours are kept.
3. The commands stand in the order of their letters. Gamespeed, Inventory and End are the page's and stand among them, as in the original's list. End is there only outdoors and in dungeons, as it was; it opens the slots.
4. While a question is open, its answers stand where the commands were. What was answered is put behind the question.
5. Bricks that the original threw at random before a display are fixed by their place, so that they do not boil.
6. A raft on the Warlord's island is drawn as Pegasus.
7. In the first level of the second dungeon one passage comes round at the edge of the map. The original walks through and draws a wall there; the page shows it as the original drew it, and the map does not give it away.
8. The satchel calls the Compendium "Leather scroll" until the hero has been told what it is.
9. The ambush stays on the map with the Bandit's card. Fights below stay in the corridor; you are close enough there.
10. The fight's scene opens with the first blow, not with the creature, so that it does not give away who is a friend.
11. The castle and the fortress have no map: Paul gave one to lands, towns and dungeons and has not been asked about these. In the tunnel the ground runs under you for its 199 squares, about four and a half seconds.
12. What people say at the turns of the story is spelled out, like the museum's long texts, but a page waits only when the window is full.
13. The ending's title under the pictures is that of the display you stand at. When all is said the five pictures go round, as in the original; the credits do not.

Time:

14. Game speed is 1 of 5 by default, the fastest (Paul: “Game speed I played was too slow”); each slower one adds half as much again, and settings stored before are moved to it once. A step takes 105 thousandths of a second at speed 1. You lose a turn after 2.7 seconds times the speed, measured from the original's loop (SYS 49194), but at speed 1 after 5.4 as at speed 2, so that the brisk setting does not hurry a reader; never while something is told, asked or open, out of sight, or with reduced motion. One tap is one step: a key has to be held for 0.14 seconds, or 0.21 in a corridor, before it goes on.
15. A dungeon's second death by starvation is passed over, so that one is shown.
16. The knocks before the ending's fourth picture wait as the original's loops did, reckoned.

The two games played by hand:

17. Nothing starts without the player: the stadium has a button before each wave, and so does a ball that was waiting in a saved game. Both stand still while the menu is open.
18. Flip-Flop's bumpers go on turning while you think about your bet, as in the original, but not with reduced motion.
19. A bar shows the time that is left, for whoever plays without sound. The original only ticked.
20. In the stadium a press on a side turns you there, and shoots with the bow, for as long as it lasts. On a controller, A shoots once a press.
21. The bet starts empty, so that nobody bets all he has by leaning on Enter.
22. Leaving in the middle of a wave and coming back plays the wave again. The rules keep it so.
23. BASIC's own waiting times are reckoned, as in `src/contests/flipflop.ts`. When the ball is where, the page takes from `SEEN_AT_ROW` and `SEEN_DOWN` in `src/pack/contests.ts`, for the picture and for the whistle.

Sound:

24. What goes on (a torch, a hum, the surf), what happens, and the theme each have a chip of their own, so that a step does not cut off a torch. The original had one chip.
25. A level of a sound that was never recorded is played by the nearest one that was.
26. The theme starts by a button at the title, because browsers forbid sound before a touch and nobody likes to be startled.

Saves:

27. A new game sets the last one aside ("before") until another is begun.
28. Saves stay in this browser. Landor's way to an account or a home server is not here yet.

The second pass, after a critic from outside and Paul’s own first minutes:

29. The first room speaks. A few plain lines say what the manual of 1987 told its reader: the coins, the displays, the keys. Seven hints follow, each once and only at level 1: at the first display, when a weapon is won, where to walk on, when the wall opens, at the door, outside, and in a town. All of them are the page’s own, together in `words.ts` under “the first minutes”, and in a colour of their own.
30. The museum’s coins stand in the bar while you are in the museum.
31. No command is marked, and no turn passes by itself, before the first key or tap; also in a game that is taken up again.
32. What was done last (“Walk south ×5”) has a line of its own at the foot, always in the same place, and never pushes away what was said.
33. A question stands where it is answered, and is written down with its answer. What is said in a shop is read in the shop, and in the window below when you have left.
34. Gold buttons are for one plain next step. Where there is a choice, the usual answer has the ring and Enter takes it.
35. Esc goes back where going back is one of the answers: it keeps what is in hand, leaves a shop, puts down no gold. At yes and no it opens the menu, because no is not always harmless in the museum. Keeping what is in hand still takes the turn, as the rules have it.
36. A purchase starts at one; every other amount starts empty. “The most” knows how much can be carried, which the shop says only after you have asked. Those three limits stand in `ui.ts` (`most`) as they do in `src/town/shops.ts`.
37. All that is seen in play has one frame, as wide as a town; the narrower pictures stand in it on black. The two boards have a wider one. On a phone the picture has the width there is.
38. On a phone Flip-Flop shows its board alone, and the bet and the colour are told below it.
39. A case opens in 0.4 seconds, its flecks settling into the picture. Going through a display the picture comes nearer in two whole steps. A beast below is pushed when it is hit and goes by grains.
40. The fight’s picture has no name on it, because the words have it; both figures throw a flat black shadow.
41. Blackjack’s hands are laid from the left, as the original lays them [16D:310-355], so no card moves when another comes.
42. The ball lies in its bucket for most of a second before anybody speaks.

## Weak, or not checked

- No person has listened to the sound yet. It was measured against another emulator of the chip: most effects agree well, the hums, the surf and the torch less so. The filter is an approximation.
- Only Chrome was tried, on a computer, and at the sizes of phones. No real phone, no Safari or Firefox, no real controller.
- The pauses and colours inside the museum's long texts (`marked` in `data/text/messages.json`) are not used.
