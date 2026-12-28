# The page

How The Book of the Ancients is shown and played in a browser. The rules are in `src/` and know nothing of this; the page asks them, shows what they tell, and decides nothing. Everything here is in `page/`, `web/` and `tools/page/`.

## To play and to look

    npm run build                        # writes web/game.js (pictures and sounds are inside it) and web/voice.js, and copies the band's tapes to web/music/; commit all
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
| `score.ts`, `music/` | which of the band's pieces belongs where, how they come and go; the band itself (`docs/music.md`) |
| `names.ts` | what a thing is called before the hero |
| `memory.ts`, `atlas.ts` | what this hero has seen: lands, towns, houses, dungeons, creatures met; the maps |
| `menu.ts`, `saves.ts`, `prefs.ts`, `words.ts` | the menu; the slots, under `forgotten-legacy`; the settings; every word the page adds |

What comes from the original beyond `data/` is taken out by `tools/page/views.py`, which runs the original's own code: the pieces of the corridors, the torches, the moving pictures and tiles, the boards of the two games.

## The solid world

The look a player meets: Paul's flat pixel figures standing in a solid, lit world. The original look is a setting (`prefs.look`), and it stands in for every place that is not built yet, hung in a frame. Built so far: the Galactic Museum, the open lands and the sea, all twelve towns, the three dungeons with their eight levels each, and the fights in all of these. Not yet: the castle, the fortress, the gaming tables, the ending. `page/solid/`:

| | |
| --- | --- |
| `solid.ts` | which place is drawn and how, presses on the picture, what is staged |
| `stride.ts`, `quick.ts`, `way.ts` | walking; which turns are only a step; the way to where one pressed |
| `museum-plan.ts`, `museum3d.ts`, `pictures.ts` | the museum's rooms and sides out of the map; the building; the pictures in the cases |
| `outdoors.ts`, `lie.ts`, `land3d.ts`, `flora.ts`, `places3d.ts` | sun and camera; heights out of the original's dots; the ground, sea and rock; trees; what stands for a town or the museum |
| `town-plan.ts`, `town-style.ts`, `town3d.ts` | what every square of a town is; the roofs, a line to a wing; the building |
| `brawl.ts` | blows in a town, on the street where they fall |
| `dungeon3d.ts`, `deep.ts` | the dungeons: what lies about, landmarks, shafts, chests, the creatures, the hand and its weapon; their stone and light |
| `goods.ts` | what lies on the counters, by trade; the bell of the alarm |
| `garden.ts`, `mark3d.ts` | grass, flowers; the mark a press leaves on the ground |
| `figures.ts`, `beasts.ts`, `weapons.ts`, `fight3d.ts`, `spring.ts` | figures dot for dot; creatures; weapons; the fight |
| `mason.ts`, `kit.ts`, `colours.ts`, `lens.ts` | bricks, tiles and boards worked out dot by dot; the colours; the last pass over the picture |

**Walking.** The rules know squares and nothing else. In the museum a square is a room of the passage; above ground a square is half the hero's width, and he stands on two by two. The picture follows the rules at an even pace, and in the very frame in which one step ends the next is asked for, so that a held key walks on without a stop. Two directions held together are two steps of the rules, one after the other, seen as one slant. The hero is never where the rules have not put him: he is on his way there. `page.solid.stride.ways = 4` in the console takes the slants away, to compare. A turn that was nothing but a step (`plain` in `quick.ts`) is taken in at once; any other is played by `show.ts` as in the old look.

**A press** on the picture walks there. Whoever stands there is asked for first, then counters, then the ground. A ring shows where he will go; a cross says that there is no way that is nearly as short as it looks. On a case it walks up and gives Xamine, on a keeper Speak, on a shut house it goes to the door, and on the museum's door it gives Use if the armband is held. A drag in the museum looks about. That is only a picture: the hero faces where he did, and the look comes back when he moves.

**The two sets of tiles.** Seven towns are drawn with the brick set and five (`STONE` in `town-plan.ts`: Isle City, Big Rapids, Thompson Crossing, Merchant Square, Eagle Hollow) with the stone set, which numbers everything otherwise. `outdoors`, `indoors` and `soil` read the one, `outdoorsStone`, `indoorsStone` and `soilStone` the other; the tests fail if any tile that stands somewhere comes out as `other`. The roofs of all twelve are in `STYLES`, a line to a wing, with `flat`, `mansard` and a painted tower (`lift`, `base`) for the stone towns. `lake` makes the water go on beyond the map.

**The dungeons** are the museum's building in other stone: `Dungeon3D` extends `Museum3D`, `levelPlan` in `museum-plan.ts` reads a level's 256 squares, and `deep.ts` has the material and the light. The only light is the hero's, a healing box's and a little day in a hole above. It is whole to one square, half to the eye at two, a quarter at three, and goes round no corner: a side passage is black until he stands at its mouth. Grey comes in loose dots after three squares and closes at five. The creatures are the original's own five drawings by distance, in the same light as the walls; when Paul's come they go in the same place. A trap that is hidden is never given away, and the tests hold every level to that. `ROUND_THE_EDGE` in `museum-plan.ts` is the one switch for the passage of call 7: `'wall'` as now, a wall one can walk through, or `'way'`, an open passage.

**What happens is shown by the look, if it can.** `Stage` in `show.ts` has a few hooks that may give back nothing: `travels` (through a shaft to another level), `opened` (a chest), `falls`, `curtain` and `wakes` (going down, the words on the black, the light again). The old look has none of them and does as it always did. Between `falls` and `wakes` nothing beside the picture changes. `quick.ts` says which turns a walk may run through: `plain`, `chase` for blows on the run, and `inSight` with `nearer` for a creature below.

**Invented:** all heights; where trees, stones and tufts stand within a wood or a meadow; the vaults, ribs and the reach of the torches in the museum; the names over the fights; the daylight, always the same; the walls and chimneys under the roofs; the staging of the fights; what a railing, a bridge, a chimney or a meadow of a town is made of, from its tile; in the dungeons the ladder that hangs from a hole above, the light of a healing box, the shafts, how the stone changes with depth and the landmarks (calls 74 to 77); the goods in the shops; the roofs by which a town is known on the land; rain, waves and the light of a storm. In the open the hero is drawn before a small building whose squares he shares, where the rules let the two overlap.

**To look at it:** `node --experimental-strip-types tools/page/solid.ts <folder> town,fight,motion [w h ratio]`; the names are in the file. Without a graphics chip Chrome draws about five pictures a second, so what moves is seen in jumps.

## The family's, and this book's

**The family's**: the bar, journal, satchel, menu, lettering and buttons; saving after every turn, with six slots; comforts (text size, reduced motion, thumb side); the hero's figure in the satchel, in the armour he wears.

**This book's** (`distinctives.md`): the list of commands beside the picture with their first letters, only those that exist where you stand; one window at the foot for everything that is said; the shop that fills the picture in its trade's two colours; the corridor and the display case; silence between the theme's two places; time that passes if you wait too long.

## Copied from Landor, to go to `shared/`

A third book will want all of this. `press.ts`, `patch.ts`, `thumb.ts`, `badges.ts` are Landor's as they stand; `pad.ts` with one constructor written out. Taken after Landor's and changed: `dom.ts` (`h`, `button`), `saves.ts` (the slots), the comforts in `prefs.ts`, the frame of `menu.ts`. New here and of use to others: `sound/` but for `made.ts` (any Commodore book), `screen.ts`, `tools/page/hands.mjs` with `tools/sleeve/look.mjs`, and the way of `show.ts` and `seen.ts`.

## Stand-ins

- **The fight's scene** in the original look is the land under you, three times as large, with the creature's card and your figure. The solid world stages the first fight with each kind in full; `Fight.first` says when it is one, and the save remembers who has been met.
- **Creatures without a drawing** stand in the solid world as the original's own card, whole, on its dark patch, and are fought in the short way (`solid/beasts.ts`; add a drawing's name to `DRAWN`). `staged` in the page's memory says which creatures have had their great first fight, apart from `met`, so one that was met as a card is still staged in full the first time after its drawing has come.
- **Goods, the alarm's bell, the forearm below, coins** are drawn in code (`goods.ts`, `weapons.ts`).
- **Weapons** in a blow are small pictures of the page's own (`solid/weapons.ts`), until there are drawings.
- **The four better armours** have no walking steps yet. The steps are looked up by name (`hero-ring-mail-side-near-leg` and so on), so they are used as soon as they are on the sheet, with no change in the code. Boats and rafts are sold by the jailer's figure, used goods and armour by the armourer's, and the bank and the lender have the schoolmaster's (`KEEPERS` in `solid/town3d.ts`).
- **Music**: towns, dungeons, the castle, the fortress, fights and the sea have no piece of their own. The first five are as silent as in 1987; the sea has the land's.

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

The solid world:

42. The new look is what a player gets, also one who has played already (Paul, 27 December 2026). The original's is in the settings.
43. Movement glides from square to square, and slants are two steps. Nothing is in the picture that the rules have not settled.
44. It is quicker than the old look: 11 squares a second in the open, 10 in a town, 3.6 in the museum, a quarter turn in about 0.16 seconds, all at game speed 1. Each slower speed takes a little longer.
45. The museum is looked about in by dragging, and that never turns the hero.
46. The camera goes down to the first fight with each creature that is drawn, and back by itself, but not within six squares of a town, the museum or a cave; the old look's moment of darkness is left out there. While it moves the figures grow with it, so for that moment their dots are no whole number of the screen's.
47. Later fights with the same creature are short and seen from above.
48. A fight that would stand in water or in a wood is drawn on the nearest firm ground.
49. Armour without walking steps glides with a small rise and fall.
50. A machine that cannot keep up gets a coarser picture, by steps, and a finer one again when it can.
51. Guards under a shut roof are not shown.
52. Something that happens in mid-walk (a meeting, a blow, a question, a door) drops every held key, the walk and the finger on the picture. It takes a fresh press to go on. Water or rock ahead does not.
53. Shadows are blue-black and hard, and light from the south falls on walls only.
54. The hero has an outline when head and chest are both behind something, and nobody has a coloured shape seen through walls: that stays for the castle’s secret.
55. A roof stays whole for the first 60 parts in 100 of its way, then goes in grains, its shadow with it. The south wall of an open house sinks to about half a square.
56. Trees to the south of the hero bow down.
57. The light of the first display comes round the first corner to meet a new hero, further than light would, and goes as he turns to follow it.
58. The original’s pictures in the cases are shown as lit glass until they are painted.
59. Going through a picture takes a second the first time and less than half of that later, and nothing goes dark.
60. When a turn passes by itself the new look says “Time passes.” and not Pass.
61. Under a thumb Xamine, Speak and Use come first among the commands.
62. There are four steps of fineness, and a readout of them in the settings.
63. Blows in a town are seen where they fall: whoever strikes goes across and back, whoever is hit flashes. The camera stays where it is, because a chase goes on around them.
64. A guard or a keeper who is struck down goes in grains, like a creature.
65. A fight below stays in the corridor and is seen through the hero's eyes, his weapon coming up from the foot of the picture.
66. A creature below is the original's drawing for its distance, so that it grows by steps as it comes, while the passage glides. It has the light of the walls, a dark patch under it, a few lit dots on its upper edge, and is a tenth larger beside you. The blue and grey dots at the Night Stalker's edges are left out: they were the wall behind him.
67. The dungeons have no torches. Light falls from the hero, and the end of sight is grey and not black, as in 1987.
68. A hole above has a ladder of rope hanging from it, so that a way up and a way down cannot be taken for each other.
69. A pressed walk goes over a trap that has been seen, because in plain sight none does anything [118:1140; `src/dungeon.ts`]. It says nothing of one that has not. (It used to go round.)
70. The false wall of call 7 stays a wall to look at, and one walks through it.
71. In a fight on the water the hero stays on his raft. The creature comes to him, and his own blow goes no further than the edge of the boards.
72. The storm comes on over some eight squares and not at a line. The rules’ own line lies somewhere in the middle of that.
73. What is south of a door inside a town is shown by the same sunk wall in every house, the bank and the jail too.

After the second critic. What is marked *invented* has nothing behind it in the original:

74. *Invented.* Each dungeon begins in the stone of 1987, and going on changes it slowly: the Pirate's Lair towards green-black, the Four Jewel Dungeon towards a cold violet, both wetter and more overgrown; Armak, which one enters at the bottom, towards a paler ochre. More ribs are broken the further one comes.
75. *Invented.* Some crossings have a mark of their own: a broken rib, a fallen block, roots, a niche, a stain. It comes from the square's own number. None stands on or beside a square on which anything is hidden or lies, so that a mark is never a hint (tested).
76. *Invented.* Between two levels lies a shaft. One climbs past the rungs, falls with a jolt and dust, and comes into a dungeon from above, with its name on the black. There is no static in the solid look any more: darkness closes in from the edges.
77. Whoever arrives with his nose to a wall looks to the open side. The hero does not turn, and the look comes back with the first step.
78. Where something lies at his feet the eye steps back and looks down at it; under a hole it looks up a little. Not while a creature is beside him.
79. A chest opens before you: lid, warm light, coins, or the weapon that was in it; then it goes in grains. Climb and Open glow in the list when they would do something just there.
80. The hand on the weapon below is a stand-in drawn by the page, bare or in the colour of the armour.
81. A creature that comes into sight below, or nearer, ends a held key, with the original's sound for one that shows itself out of doors (24).
82. In a chase only the first blow ends a held key. After that he runs on, and the blows are seen and counted as he goes, until something stands in his way.
83. When the alarm goes up all guards turn on that frame, a bell stands over the nearest, and the light goes a little towards violet for as long as it lasts. What the robbed keeper says is told in the window, because his board would cover the street.
84. Overwhelmed, the guards close in and he lies there: his own drawing by a quarter turn, dot for dot. Dying below, the eye goes down.
85. Death: at least two seconds of black with the original's two lines, the numbers beside it standing still at nothing; then day, and a cold light round him that goes out.
86. Three seas: calm; storm, with less light, rain, a raft that rolls and broken green lines on the crests; and the outer sea, with black troughs and pale edges. Each step out there sinks the raft a little further.
87. A sea creature that nobody has drawn stays the card of 1987, a third of it under water, and the camera does not come down for it.
88. While he is under a roof the walls to his south sink to a hand's height, the neighbour's roof lies down to its eaves, and the frames of side doors go with their own roof.
89. *Invented, a stand-in.* Small flat goods by trade lie on counters and shelves, until Paul's things are drawn. No signs and no icons over doors.
90. The paving is the grey brick with dark red joints of 1987, and the fenced meadows of Laingsburg are green and mown. Mazelton's lawns are a tone darker, so that its white walls read from above.
91. *Invented.* The towns have roofs in their own colours on the land, and one thing each: a white tower, a white block, a fence. In 1987 all towns were one picture. The hero stands before a town and not on it.
92. With climbing gear he stands on the mountain and not in it.
93. On a phone the commands begin with Fight, Open, Climb and Xamine below ground.

The five stone-built towns:

94. Water in a town lies in the ground and is not lower than the street; a quay shows a hand of stone and piles above it. Isle City's lake goes on to the edge of the picture.
95. The dark undergrowth of Big Rapids can be walked through, as the map has it, so it is drawn low. The thickets of Thompson Crossing cannot, and are bushes.
96. The patch in a wall behind an outside chimney is a hearth with embers. *Invented*: the embers.
97. The roof over the bridge of Big Rapids, and both halls with the gatehouse of Thompson Crossing, lift as one piece. The road under the gatehouse stays a road.
98. *Invented.* The broken heights of the old walls in Merchant Square.
99. When the Guardians speak at Eagle Hollow, three of them come in round the counter, by Paul's one figure, and the healer's board goes away. They go when the hero walks on. *Invented*: that there are three, and where they stand; the original has only words.
100. *Invented.* The five towns have marks of their own on the land too: Isle City's yellow and white roofs with a footbridge, the red hall with four white towers over a river, the purple gatehouse between orange roofs, the white hall in its red wall, a basin with a red and a purple roof.

The band's music, a trial:

101. In the new look Paul's orchestral recording plays at the title and the ending, once through, and the band has a piece each in the open land and the museum. The look of 1987 keeps the chip and fetches nothing. A change of look changes the music at once.
102. Nothing waits for the music. A piece is made ready beside the game and comes in over a second and a half; until then it is silent. The theme is a stream, and begins with its first note as soon as the browser has enough of it.
103. A change of place counts after 1.2 seconds. Whoever is in and out of a door faster hears no change, and the piece is not begun afresh.
104. The band has a sound clock of its own, so that a piece can stand still while the effects go on.
105. In a town, a dungeon or a fight the land's piece stands still, for up to two minutes, and goes on from there. After that it is let go and begins at the start.
106. Going from the land into the museum and staying begins a new piece each time, because there is only ever one in memory.
107. If the recording cannot be played, or has not begun after 8 seconds, the chip plays the theme. If a tape cannot be had, the place is as silent as it was. The page says nothing about either, and asks again after a minute.
108. With the sound off or the music at 0 nothing is fetched.
109. At the ending the knocks stop the theme, as in the original; it begins again under the fourth picture, without a gap.
110. The slider that was called Theme is called Music, since it now sets both.

What it costs to load, once, after which the browser keeps the tapes: the theme 3.7 MB, and only if it is asked for; the land 8.1, the museum 4.6, the two together 8.1. `tools/page/listen.ts` records what the real page plays, and `tools/page/hear.py` measures it.

## Weak, or not checked

- Nobody has listened to the music inside the page. It was recorded in Chrome and measured: the right piece, nothing torn at the changes, one piece at a time. The museum's piece is 13 decibels softer than the land's, and may be lost on a phone's loudspeaker. The door's sound is far above both.
- Making a piece ready took 1 to 12 seconds on a machine that also draws the world without a graphics chip. How long a phone takes, and what the memory (40 MB for the land, 9 for the museum) does to it, is not known. Every walk from the museum to the land pays it again.
- If the connection is lost in the middle of the recording, the music stops there; the chip does not take over.
- Safari lets a stream play only after a touch. The page asks for that at the first touch, for the ending's sake; this is not tried.

- The solid world has been seen only in Chrome without a graphics chip. How fast it runs on a phone is not known.
- The dungeons' levels were all built and compared with the map by the tests; about twenty places in them were looked at, not every passage.
- The twelve creatures below were looked at from one, two and four squares away. Only Knuckles was fought to the end in the picture.
- Jail was seen in Cobbleton, Alanville, Mazelton, Holy Point, Thornberry and Thompson Crossing. The other towns have none.

- No person has listened to the sound yet. It was measured against another emulator of the chip: most effects agree well, the hums, the surf and the torch less so. The filter is an approximation.
- Only Chrome was tried, on a computer, and at the sizes of phones. No real phone, no Safari or Firefox, no real controller.
- The pauses and colours inside the museum's long texts (`marked` in `data/text/messages.json`) are not used.
