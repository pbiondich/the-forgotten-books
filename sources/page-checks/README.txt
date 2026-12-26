Checks of the real page, written for the second critique (2026-12-25). They are test tools only and change nothing in the game.

Each script starts its own small server and a browser without a window, plays to one place, measures it, prints JSON and closes both.
Run them one at a time (they share port 8771), from a clone of the game whose web/game.js is built:

  mkdir -p /tmp/ux-shots
  cd <clone> && QSHOTS=/tmp/ux-shots node sources/page-checks/targets.mjs > targets.json

  targets.mjs         every visible control under 44 pixels, on fifteen screens of both phone layouts
  sizes.mjs           every text size under 15 pixels, on seven screens of the three layouts
  layout.mjs          how the screen divides on both phone layouts: road, town, counter, shop window
  fight-new-hero.mjs  a new hero's first fight and the Book of Magic in it, three layouts
  fight-knight.mjs    a Knight with every spell and weapon: one foe, the Book open, five foes
  questions.mjs       the questions at a castle's chest and at Rivercrest Tomb's stairs, three layouts
  question-keys.mjs   arrows, Esc, Space and a second press while a question stands (computer only)
  question-hands.mjs  which answer a question opens on for a stand-in controller, the keyboard, the mouse and touch (it should be
                      "Never mind" for all of them)
  controller.mjs      a stand-in controller in a new hero's first fight, the Book of Magic by controller, and the first tips
  fade.mjs            the fade at the foot of a panel that holds more than fits: nine screens of each layout, how much lies
                      below, whether the fade is drawn, and which buttons lie in it or under it
  fight-rows.mjs      a Knight's Attack, Fight it out and Run in a fight on the map and in a full scene, with a short, a middling
                      and the longest weapon name: each button's size, its lines, and whether its note fits inside it
  task-shown.mjs      where the next step is on the screen: shore, road, fight, town, counter and Journal, three layouts.
                      It shows on the shore and the road everywhere and over the picture on an upright phone; inside a town
                      on a computer and a sideways phone the panel is the town's, and the Journal has it
  warning-texts.ts    the wording of both warnings for the automatic player's own hero:
                      node --experimental-strip-types sources/page-checks/warning-texts.ts
  deaths.ts           every death of N automatic games, by place and killer
  pictures.mjs        pictures for a person to look at: road, fight, the Book of Magic and a chest's question, in the default
                      3D look at twice the sharpness. BUILD=before with QWEB=<an older web folder> takes the same of an old version
  figures.mjs         lays those pictures side by side with labels, as JPEG, the way the review document's six figures were made

The three sizes are 1280 by 800, 390 by 844 with touch and 844 by 390 with touch. 640 by 400 is what 200% zoom gives on a small laptop.
The default look ('deep') is too slow to play in a browser without a window, but still pictures of it come out well: wait some seconds.
Tricks the scripts use: window.questronSky.sky.look = 'old' makes the page fast enough to drive; a fight is started by calling
game.meets(terrain, land) in a loop inside one questron.act() until game.s.fight is set, throwing strangers away; "Visit any place"
in the Menu gives a Knight with everything. Look at the pictures as well as the numbers.
Judge what covers what in the default look, not in 'old': there the hero stands in the middle of the picture, and in the
3D world higher up. And put every new question or button to all four kinds of hands: keyboard, mouse, touch and controller.
