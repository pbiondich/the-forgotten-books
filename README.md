# The Book of Landor

![The title painting: a hero in a winged helmet raises a sword before a glowing book, with a wizard, a king and a castle behind](web/thumb.jpg)

A remake of *Questron II*, the 1988 role-playing game, for the web browser.

## Rationale

This is a private prototype, made to see what can be done to modernise a very old game. The goal is something retro, yet spectacular.

- **The old game underneath.** The maps, story, prices, fights and odds come from the original's own disk, and the balance stays close to them.
- **A new one on top.** A 3D world with pixel art figures, painted scenes, music and sound, a map and journal, and controls for keyboard, mouse, touch screen and controller.

It is not for publishing. The repository holds text, maps and pictures from a commercial game, so it must stay private.

## Background

*Questron* came out in 1984 and was the first fantasy game from Strategic Simulations, Inc. (SSI), a company known for war games. *Questron II* followed in 1988, built by Westwood Associates. This remake works from the Atari ST version.

You have already beaten the evil wizard Mantor once, but his book of magic cannot be destroyed. The wizard Mesron sends you back in time to the planet Landor, with no title and little gold, to stop six sorcerers before they write it.

The whole story can be played, from the title to the ending: two lands, nineteen towns, a castle, cathedrals, tombs, dungeons, a fortress and the Conclave of Sorcerers. Where the remake differs from the original, the game's own How to play page says so.

## How to Play

The finished game is in the `web/` folder, with nothing to build. Serve it with any static server, for example:

    python3 -m http.server -d web 8000

Then open `http://localhost:8000`. The game saves as you play, in that browser.

| Action | Keyboard and mouse | Touch | Controller |
| --- | --- | --- | --- |
| Walk | Arrow keys, WASD or click | Press and drag, or tap a spot | Left stick or D-pad |
| Use the gold button | Space or Enter | Tap it | A |
| Attack once, or fight it out | F, or G | Tap the button | Choose with A, or X |
| Map, journal, satchel | M, Q, I | Tap the bar | Y, Y then right shoulder, left shoulder |
| Menu | Esc | Tap the bar | Start |

Three things to know at the start:

- Walk onto a town to enter it, and up to a counter to trade. Your next task is shown under the name of the place you are in.
- Talk to people. What they tell you goes into your journal and onto your map.
- Hit points do not come back on their own, so know when to run, and keep enough food for the walk home.

Normal difficulty uses the numbers of 1988. Casual is quicker and kinder. The full list of keys is in the game, under Menu, How to play.

## Credits

**The original, *Questron II* (1988)**

- Story and original design: Charles W. Dougherty and John C. Dougherty of Quest Software
- Programming, artwork, music and additional design: Westwood Associates
- Published by Strategic Simulations, Inc.

**This edition**

- Direction, paintings, pixel art, box design and the edit of all the text: Paul Biondich, with the art made using image models
- Code, 3D world, music and sound design: Claude, by Anthropic

**Borrowed, with thanks**

- Recorded sounds, all CC0: [Kenney](https://kenney.nl), and authors on OpenGameArt and Freesound, from lavender's CC0 sound packs and the npm package game-sound-effects
- Fonts: Pirata One and Alegreya Sans, under the SIL Open Font License
- 3D drawing: [three.js](https://threejs.org)

---

Working on the code? Start with [AGENTS.md](AGENTS.md), then [how the game works](docs/how-it-works.md). The full-size art and sounds are in [sources](sources/README.md). What was recovered from the original is in [the original's rules](docs/original-rules.md) and [its endgame](docs/original-endgame.md).
