# What makes this book itself

*Legacy of the Ancients*, 1987, by John and Charles Dougherty for Quest Software. This page says what was its own in it, why that mattered to someone at a Commodore 64 that year, and what the remake must therefore do. It was written from the original’s maps, pictures, words and programs in `../data/`. Whoever builds a place, a screen or a sheet of art is judged against it.

Each point has three parts: **the original**, with where it is in the data; **why it matters**, which is our reading of what the game did to its player and not anyone’s testimony; and **the rule**. A rule is meant to be followed as it stands. Where we could not check something it says so. Rules of the game are not decided here. What only Paul can choose is in one list, in `../sources/art/packets/README.md`; what he has decided is in `decisions.md`.

Points 16 to 19 were added last and keep the numbers of the others as they were. They are not the least: 16 is the heart of the story.

The neighbour to keep apart from is Landor (*Questron II*, 1988). The two share a family: flat pixel figures in a solid, lit world, one lettering, one bar, one box. The differences are these.

| | Landor | The Ancients |
| --- | --- | --- |
| Home | a castle, a wizard, visions | **a museum** seen through your own eyes, on a planet of farmers, built by beings from elsewhere |
| How the story moves | a wizard at home gives you ranks for deeds | an old man at home gives you levels for deeds too; but he **keeps a museum**, and the way to the deeds is **a coin put into a display case** |
| Shops | their trade is written on the floor in front of them | **nothing is written anywhere**; you walk in and the roof comes off |
| Townsfolk | townsfolk who stand about and talk | **only guards in the streets and one merchant behind each counter** |
| Figures | drawn in many colours | **one ruling colour each, and it says who it is**: white the hero and the keepers, yellow the guards, light green the Warlord |
| Mountains | grey, with snow | **brown and black, no snow** |
| Light | sun, moon and weather change with the hours: mist at dawn, low sunbeams, snow | **two lights that never mix**, fire and cold glass; outdoors one sun that always stands in the north-west, and long black shadows |
| Tone | a chronicle | **a museum guide with a dry sense of humour** |

## The face of the book

**Two lights that never mix.** One is fire: straw-yellow with a white heart, on red brick. The other is the light of the Ancients: cold, clean, pulsing, in the colours of jewels. The title’s white museum on a planet of cottages, the pale blue counter in a pirate town, the moving floor in the Warlord’s rock, the box that heals you in a filthy dungeon: whenever something is not of this world, it has the second light. That contrast is the book’s mood, and Landor does not have it.

**The sleeve sets the depth.** Paul’s front painting (`../sources/art/title/sleeve-front.jpg`), after the cover of 1987, is an arch of blazing orange behind a wall of near-black foreground, a grey-blue beast on a stair, bronze, wet stone, and an open eye carved in the keystone. Interiors take their contrast from it: glowing middle, black edges, warm rim-light on cold bodies. The eye in the arch may be used as the sign of the Ancients. (Our idea: the original has no emblem.)

**The colours come from the machine.** The Commodore had sixteen, and this game used them in large flat areas. Painted today they become:

| Original | What it was used for | Painted |
| --- | --- | --- |
| red (2) | museum brick, half the castle, roofs, chests, tables | oxblood, dry and brown in shade |
| orange (8) | brick in light, counters, planks, half of all roofs, bare earth with grey | terracotta to burnt orange |
| yellow (7) | torches, guards, the Compendium, desert, gilding | straw to egg-yolk, never lemon-green |
| white (1) | the hero, merchants, the museum’s stone, castle piping | chalk and polished marble |
| pale blue (3) | still water, the Ancients’ glass, the maze, sickbeds | ice-blue, slightly green |
| purple (4) | castle walls and floors, poison, roofs, amethyst | orchid to heather; plum in shade |
| blue (6) | sea, river, dungeon stone, running floors | ultramarine and lapis, very dark |
| light blue (14) | bronze torch brackets, card numerals, the Blue Lion | verdigris to cobalt |
| green (5) | grass, moss, forest | full emerald-green outdoors, pond-green below ground |
| brown (9) | mountains, forest, Armak | burnt umber |
| light red (10) | the fortress floor, some creatures | raw, rusty rose |
| greys (11, 12) and black | rock, paving, the dark | charcoal, slate; blacks stay black |

Bold areas of one colour, side by side, are the look. **Do not blend them into a tasteful brown.** A purple castle, a pale blue labyrinth and an orange counter should still be startling. The paint in the colour strip of packet 00 is the least they may be: stronger is allowed, duller is not.

**Materials.** Rough hand-made red brick. Polished white stone. Bronze gone blue-green. Lacquered walls with white piping. Broken black-and-white rock. Glazed tiles in two colours a house. Nothing rustic is cute, nothing magical is gothic.

**The sun stands in the north-west.** In every town of the original, houses, trees, walls, chimneys and gravestones have a solid black shadow to the right and below, and trees are yellow at the upper left and *blue* at the lower right (`pictures/places/*.png`). Keep that direction in every outdoor place at every hour the player normally walks in; lengthen or cool the shadow with the time of day, but do not turn it round. Tree shade is blue.

**And the side that faces us is not black.** Our camera looks north, so with this sun every front wall and every figure turned to us stands on the shaded side. Give that side a cool, soft light of its own from the south, without shadows: a white wall that faces us comes out at about half the brightness of its sunlit roof, blue-grey, with doorways, mats and patterns plain to read; and never less than a third, at any hour. The painted figures carry their own light, from the upper left, and take only the colour of the hour from the scene and not its shade. (The numbers are ours; try them in the first town.)

## 1. The museum is the hub, and you are inside it

**The original.** The game begins, returns and ends in the Galactic Museum (`maps/museum.json`, 24 by 32 cells, wrapping round at the edges). It is seen in the first person, one cell at a time, turning by quarters: red brick, a low barrel vault, black floor, torches (`pictures`, museum views). Sixteen display cases are set into the walls like shop windows, their glass a field of dancing flecks. The flecks have the colour of the coin that opens the case: green for jade, yellow for topaz, purple for amethyst, dark blue for sapphire, pale blue for turquoise, dark red for ruby, white for diamond. Of the three that need no coin, the empty pedestal’s are pale blue and the other two white. (Read by letting the original’s own code draw the view in front of each of the sixteen, `SYS 30048`; only some of those views are in `data/pictures`.) Xamine reads you the plaque; you put in a coin; the flecks give way to a picture (`13A:4110-4720`); and six of the pictures are doors: to a town, an island, two dungeons, a game of dice, the back of a winged horse. A seventh, the Lost Displays, opens a wing of the museum itself. Two parts of the building are closed at first. You go outside by a door without a knob, which only the gold armband opens. If you die, “the powers of the museum resurrect you from the grave”.

**Why it matters.** This is the idea the game is built on. You did not follow a road through this game, you *collected admission*. Coming home with a new coin and walking the dim corridors to find what it opened was the reward for everything else. And it was a museum about the planet you were walking on.

**The rule.**

- The museum is a real first-person place in the solid world, cell for cell from the map, with step and quarter-turn. It is never replaced by a menu, a list of exhibits or a plan with buttons.
- Each closed case is a standing sheet of pulsing light in the colour of its coin, seven colours as above. The first three a player opens are green. Ask nothing of the player to learn that; let him notice.
- An exhibit opens **in its place in the wall**. The flecks draw together into the painting, 15 to 8, with the title below in the original’s letters. No separate screen, no zoom that leaves the corridor.
- If the exhibit is a gateway, you go through the picture: the last thing seen of the museum is the painting growing up to the edges of the view.
- The hum of a case rises as you near it, a torch crackles, and one can find one’s way by ear (`13A:1200`). Steps ring on stone.
- The way out needs the armband in hand, at the door. Outside is daylight at once.
- What has been seen stays seen: a case marked “Exhibit closed” goes dark, and the new wings stay open.

## 2. Towns: roofs, and what happens to them

**The original.** Twelve towns, each 80 by 40 cells, seen from above through a window of 25 by 17 cells that follows you (SYS 6184 in `routines.json`). So a town is about seven windows large and you never see all of it: unlike the towns of the first Questron, which stand on one screen. From above, every house is a roof in one or two loud colours with a pattern of its own. **No sign says what it is.** You step on a blue mat or a grey sill; a door sounds; and the whole roof is gone at once, with the black-floored rooms, the counters, shelves and the white merchant lying open, while the street and the other roofs stay as they were. Step out, and it closes (`maps/meanings.json`, codes 32 to 44; `buildings` in every town file). If you have fought or robbed inside, it stays open for the rest of the visit. Some houses hold one trade, some four, one in Merchant Square holds the whole market, and two are empty: one of those is a bridge.

**Why it matters.** Lifting the roofs was the pleasure of the towns. Every house was a box to be opened, and you never lost sight of the street while you were inside. And because nothing was written outside, a town was something you came to know.

**The rule.**

- Towns scroll with the hero in the middle, from the original’s map, cell for cell. Show roughly 25 by 17 cells, a little more to the north for the tilt of the camera; never the whole town at once.
- **A roof stays shut until the hero stands on the threshold cell.** Being near, or behind the house, does not open it. (Landor’s roofs fade when one stands beside them. These must not.)
- It then lifts **as one piece**, whole house at a time, including far wings such as the two halls of Thompson Crossing, in less than half a second, with the sound of a door. The rest of the town does not dim.
- It closes when he steps on the outer cell. After a fight or a theft inside, it stays off until he leaves town.
- Each house keeps its own colours and pattern from `../sources/art/descriptions/06-town-houses.md`. The colour of the walls inside is a surprise, as it was.
- Floors inside are nearly black. Light falls on the counter, the keeper and the goods. No furniture the map does not have.
- **No signboards, no words on the ground, no icons over doors.** The house’s name appears when you deal with its keeper, and the map and the journal remember it. (Paul’s decision.)
- Doorways are never covered: no awning, no guard at rest on the mat. North doors, hidden from a tilted camera by the house itself, have a step that reaches out beyond the eaves.
- Walls of houses are low, about one and a half times the hero’s height, so that a town seen from above is a town of roofs.
- Gates are two round white stones. They must be findable from the middle of the screen.

## 3. Who is in the streets

**The original.** The people of a town are its guards, 9 to 27 of them, all yellow, all moving when you move; and one merchant to each service, a white man who never leaves his counter (`people` in the town files; `tables/services.json`). There is no one else. A guard salutes, or, when something has happened, scowls and comes. In shops that will not serve thieves the merchant can be killed with one blow, by accident, and then you have about twenty steps.

**Why it matters.** The emptiness made the towns tense. Every moving thing was the law, and it was always counting.

**The rule.** No crowds, no children, no market women, no cats that move about like people. A few still, homely things (smoke, a lit lamp) may make a town lived in; nothing but guards and the hero walks. Guards step on the hero’s beat. When the alarm is up, all of them turn at once.

## 4. The figures: two cells by two, one colour each

**The original.** Everyone seen from above is the same silhouette, 16 by 14 dots, covering two by two cells: feet apart, elbows out, hands on hips (`sheets/figures.png`). It has eleven shapes and no front or back. Colour alone tells who it is: white the hero, yellow the guards, light green the Warlord, dark grey the hero when he has eaten magic seeds. So the disguise in the fortress works by turning you yellow, and then you truly cannot be told from a guard. The merchant and the four people of the castle are drawn into the floor in two to four colours. Movement is in four directions.

**Why it matters.** It was economy, and it became a language that nobody had to be taught. The stance is the hero’s only portrait: the ending shows him in it against the sun.

**The rule.**

- A figure covers two by two cells, and a doorway, a gap and a corridor are exactly as wide as they were for it.
- Each kind of person has **one dominant colour over at least two thirds of the figure**: white, yellow, light green. **White is the plain hero’s and the keepers’**, as in the original. A keeper is told by his grey hair, his apron and his counter. The two thirds hold for the hero without armour and for everyone else, not for his armours (next point). No guard, and nobody in the street, wears white. Two creatures that stand beside the hero on the map are white too, the Bandit and the Huggyn; the shade of their card keeps them apart from him.
- The hero’s look changes with each of his five armours, to show how far he has come (Paul, 26 December 2026; the original has one figure throughout). **White is the plain hero’s colour; in armour he is known by the look he has earned.** The armour is what you see, each plainly heavier than the last, and the white goes: a brown hide jerkin with brass studs over the white tunic; a shirt of grey rings, with a touch of white at collar and hem; mail from head to foot, with a hood and steel caps on the shoulders; polished steel plate with an open helmet; pale silver and ice blue with gold trim and a gold crest. What stays is the man: his open face, his height, the gold band on the right wrist. The two changes the original makes stay as they are, yellow in the disguise and dark grey with the seeds. A guard is yellow all over, so a hero in grey mail is never taken for one.
- One sheet of drawings serves the guard and the disguised hero. If the disguise can be seen through at a glance, it is wrong.
- Standing still means fists on hips and daylight between arm and body.
- Four directions. The new figures get a back and a front, which the original had not; that is the family’s manner.

## 5. The open lands

**The original.** Three lands, each 128 by 128 cells made from 64 by 64 squares: every square stands for a fixed pattern of two by two cells (`maps/expansion.json`). You see 23 by 17 cells, stand on four at a time, and what ground you are on is decided by those four together (`meanings.json`, overworld), so that coast, wood and mountain are shaded into each other rather than laid like bathroom tiles. The colours are flat and very strong. Places on the map are tiny: all twelve towns share one picture of four white cottages, and the museum is one low white house among green. Nothing has a name until you stand on it. Mountains need climbing gear in hand, the sea a raft; the raft waits where you left it, with a little flag, and in storm water the sea itself changes to warn you.

**Why it matters.** The land was large, plain and unlabelled, and one learned it like a country.

**The rule.**

- Ground is drawn from the full 128 by 128 cells and their classes, never from smoothed-out regions: the ragged two-cell steps of coast and wood are the land’s handwriting. Rounding them by less than a cell is allowed; moving them is not.
- Grass is bare and even. Forest is a dark, closed mass that opens round the hero. Swamp is grass with blue water winking through it. Mountains are brown broken upland without snow. Coasts drop straight into deep water, without beach or foam.
- Places stay small, a little larger than the hero. All towns look alike from outside. The museum is the whitest thing in the land.
- No names over places until the hero stands on them.
- The sea has three states that can be told apart without reading: calm, storm, and the outer water where the raft will founder.
- What cannot be walked on is plainly different from what can, as everywhere in the family.

## 6. Creatures come as cards

**The original.** Outdoors a creature is announced before it is seen: “Unknown creatures approaching from the west” (`14E:1312`). You may wait, or walk away. Then a small picture appears beside you on the map, on the side it came from (SYS 11297): one creature in one colour on a round-cornered patch of dark, whatever their number, 26 by 23 dots (`sheets/creatures.png`). The number is said in words. It does not move. “4 Scorpods stand before you.” The fight is told in the message window, on the open map; there is no other screen. Some of what comes is friendly and wants to sell you something, and you cannot tell which from the first line.

**Why it matters.** The unknown was in the wording. One bright silhouette with a strange name, and the rest was yours to imagine.

**The rule.**

- Keep the two stages. First only words, a sound and a direction. The figure is not shown, nor hinted at by shape or size, until the original would show it.
- Fights have **a scene of their own**. This is Paul’s decision and a departure from the original, described in `decisions.md`: the first battle staged in full, later ones shorter, with the creature large on the ground you stand on. What must survive of the original is the lead-in above, the one figure in its one colour, and the ground of the very place where you met it.
- One figure stands for the group, however many they are, on the side it came from, on a soft round patch of shade in its card’s colour. The number is said in words, as in the original. No repeats behind it.
- Each creature keeps its one colour and its outline. At thumbnail size the new picture must match the old one.
- It stands. Movement is the game’s own (a sway, a lunge of the whole flat picture, a fall), not new poses.

## 7. Kelfor Castle

**The original.** Two floors of 90 by 91 cells through the same 25 by 17 window. Walls are thick masses of one flat colour with double white piping: purple, dark red, pale blue, yellow round the garden (`pictures/places/castle-1.png`, `castle-2.png`). Floor checks in matching colours tell you where you are. No roofs, no torches. A river runs through it, a garden grows in it, forty-two chests stand about, and more than sixty people are set down on each floor, nearly all of them guards. Many walls are false and look precisely like the true ones (codes 245 to 249). Some floors run or pulse with light. Four keys, one password, a spiral, a gas trap, seven stuffed heads on the ground floor and more above.

**Why it matters.** It is the most original place in the game after the museum, and the least like a castle: a coloured labyrinth to be learned by hue.

**The rule.**

- Build it from the plan as solid coloured masses with flat tops and white piping along the edge. Their height is between the hero’s chest and the crown of his head, one height throughout, so that the plan can be read over them. No grey stone walls, no tapestries.
- The colours stay where they are and stay strong.
- **A secret way is exactly like the wall round it**, in shape, colour, sound and shade. The builder’s checks must include comparing the two.
- **Inside a secret way** the wall stays whole and does not open, fade or sink: the original simply drew the hero on top of it. He shows through the mass as a flat white shape, his own outline without inner drawing or shadow, and so does a guard, in yellow. The piping and the flat top run on unbroken over him. Nothing marks the place before he steps in or after he has left.
- Lit evenly, without visible lamps. The running floors are the only lights that move.
- Chests stand open for ever once opened.

## 8. The Warlord’s fortress

**The original.** Two levels of 112 by 73 cells hacked through black, white and grey rock, floors light red (`fortress-1.png`, `fortress-2.png`). A battery of eight cannon at the shore. Only a few rooms have straight, black-lined walls: the two rooms with the scroll, the gas room, the jail. A floor of grey plates with purple seams carries you off. Its guards are as yellow as anyone’s.

**Why it matters.** After the polish of the castle it was brutal. You are one man in stolen yellow armour, and the calm blue room at the end of the tunnel is the trap.

**The rule.** Same camera and same way of moving as the castle, opposite material: torn rock against a raw red floor, no two edges alike. The few finished rooms are finished to perfection. The moving floor has the second light, the Ancients’. The alarm changes the border of the picture, first to yellow and then to red, with a rising swell of noise; keep a coloured edge round the view for it.

## 9. The dungeons

**The original.** Three, eight levels each, 16 by 16 cells. First person, by single steps and quarter-turns, through a view of 23 by 17 characters. The same vault as the museum, but blue stone (brown in Armak), green with growth, and no torches; sight ends in plain grey five cells off (`dungeon-views`). Creatures have a separate drawing for each of the five distances, in three or more colours, and are the best drawings in the game. Traps and holes are hidden until Xamine finds them or you tread on them. You go down through holes in the floor and up through holes in the ceiling. **The game does not tell you which way you are facing** until you have found a compass (`118:1100`).

**Why it matters.** Something with one red eye stood at the end of the corridor, and at the next step it was larger. The step was the beat of the fear.

**The rule.**

- Steps and quarter-turns by cells. Movement between cells may glide for a moment; the player cannot stand between them or look about freely.
- Only the hero’s own light. Clear to three cells, doubtful to five, then a flat grey.
- A creature steps nearer by whole cells and stands. At one cell it fills the passage.
- The hidden stays hidden: nothing in the picture gives away an unseen trap.
- **No compass, no map that shows north, no heading in the messages before the compass is found.** Afterwards the map fills in as you walk. (Paul’s decision; the original has no map.)
- Museum and dungeon share their proportions. The same kit of parts should build both.

## 10. The flight

**The original.** Exhibit 13. The ice cracks, the horse lowers a wing, and for a hundred and fifty cells you do nothing at all: five stretches over calm sea and storm, between them pauses in which he hangs in the air (`14E:3000-3450`). It is the map you know, with Pegasus in the raft’s place, white on blue.

**Why it matters.** The one time the game takes the controls away, and it is a gift.

**The rule.** The same map, the same sea, the same view from above, with the camera lower and the shadow of wings on the water. Five stretches at the original’s places, storm in the second, third and fourth, and the pauses between. No controls, no fight, no words until “Pegasus sets you down”. It is not to be skipped the first time.

## 11. The screen and its commands

**The original.** A black screen in a dark grey border. The picture sits at the upper right (in town and castle columns 14 to 38 and rows 1 to 17: `122:25190`); the commands stand in a column on the left with hit points, food and gold under them; across the foot runs a window of five lines for everything that is said (`SYS 49221,19,23,2,38`).

```
+----------+--------------------------+
| ARMOR    |                          |
| FIGHT    |                          |
| GAMESPEED|        the picture       |
|<HOLD     |     25 x 17 or 23 x 17   |
| ...      |                          |
| H.P. 200 |                          |
| FOOD  40 |                          |
| GOLD  25 |                          |
+----------+--------------------------+
| WALK NORTH                          |
| YOU SEE A PLAQUE.  IT READS...      |
+-------------------------------------+
```

There are nineteen commands in the list, one of them a star that nothing uses, each with its own first letter (`tables/commands.json`). **Only those that exist where you stand are shown**: Climb is in dungeons only, Rob only in towns and the museum, Take where something can be taken. The last one used is marked, and the button repeats it. Dealing in eight of the houses (food, weapons, armour, magic, healer, bank, lender, buy-back) turns the whole screen into that shop: name at the top, prices, gold at the foot, and a ground and border colour of its own for each (`154:6000`, read and not run). The travel shop, the fortune teller, the school and the gaming houses ask their question in the window below.

**Why it matters.** The list was the game’s grammar: Rob in the museum, where a force field throws you back, is a joke that only works because it is *offered*. “Xamine” everything was the habit it taught.

**The rule.**

- The family’s bar, box and lettering carry the interface. Within them the commands stay **verbs with letters**, in the original’s words: Fight, Hold, Magic, Open, Rob, Speak, Take, Use, Xamine and the rest.
- What cannot be done here is not shown; what can be done foolishly is. Rob is offered in the museum.
- Hit points, food and gold are always in view.
- Speech and events have one place at the foot of the screen and two or three lines at a time. No floating numbers in place of the sentence.
- Dealing in a shop fills the view with that house: its name in large letters, its own pair of colours, its price list. Eight trades, eight pairs.
- Xamine always answers, also when there is nothing.

## 12. The houses of chance, and the stadium

All of them play by the original’s rules (`tables/gaming.json`); this is about how each looks and feels.

- **Blackjack** (`16D`, cards in `sheets/cards.png`). A green cloth, the dealer above and you below under your own name, up to five cards in a row, your total beneath. The cards have **no suits and no faces**: white, a red double corner, a light blue numeral. Everything above ten is a ten. The dealer’s first card lies there *blank*. *Rule:* keep all of that. Cards are dealt one at a time with a knock. The blank card is a face without a number, not a patterned back. No French pack; this is what cards look like on Tarmalon.
- **Flip-Flop** (`16F`). Thirty-two little arrows in eight rows, purple pointing right and green left, that turn over at random *while you are reading them*. You bet, you name one of six buckets and a colour, white or red, against a ticking clock, and then follow the ball. *Rule:* the whole board is seen straight on at all times, every arrow legible, with GOLD, BET, NUMBER and COLOR in a column at its left. The ticking sharpens in two steps and the border turns red. The ball falls in distinct hops with a click for each. Nothing may be hidden by perspective. This is a game of reading, not of luck, and the picture has to respect that.
- **Stones of Wisdom** (`177`). Liar’s dice against one dealer. His five stones stand above, blank; yours below, open; bids are said in words, “three fives”. *Rule:* big, heavy, orange stones with red sides on a dark table under a blue and gold board with the game’s name. The bids are the loudest thing on the screen. At a challenge all of his turn over together. Whoever loses a challenge loses a stone, and it is taken away before your eyes. Losing the whole match costs you intelligence, winning it gives some.
- **The training stadium** (`172`). You stand in the exact middle of an arena seen from straight above, turn to one of four gates, and stop the fire that comes out, with a shield or with arrows. Real time, seven levels, five hits and it is over. *Rule:* a steep view with all four gates equally far and equally visible; the figure never leaves the centre; a crowd that is only flecks of colour. The count of firebolts and hits stands at the top.

**Why it matters.** Each was a complete small game with its own table manners, and the money and the points were real.

## 13. Sound and silence

**The original.** Music plays twice: over the title, and over the ending (`sounds.json`, `music`). In between there is no music at all. What there is, is close and physical: a step on stone, a lid, a key, coins, the swell of the sea, a hum that grows, a crackle that grows, a click for every bumper. Good and bad news each have their little phrase.

**Why it matters.** You steered by ear in the museum. The silence made the dungeons deeper, and the theme, when it came back after weeks, was the prize.

**The rule.** Music plays widely, in new pieces in the manner of the one theme (Paul’s decision, `decisions.md`; a departure from the original). The original’s own theme stays with the title and the ending, so that it is still the prize. The near sounds come first and are placed in the room: no piece may cover the hum of a case, the crackle of a torch or a step on stone.

## 14. The voice

**The original.** Capitals, second person, present tense, short: “You grow sick from something you ate!” But the voice changes with the speaker. The plaques are written by a museum for passing visitors from other planets: “While this claim is doubtful, the fruit is really quite tasty.” “Museum insurance rates were skyrocketing!” “Please do not give away coins, or feed the Tarmalon natives. Have a nice day!” The caretaker is courteous and bound by policy. Guards say “Slime!” and “Shut yer trap”. Shops are called Captain Greed’s and Ern’s Fairly Decent Grocery. Solemn speeches come letter by letter.

**Why it matters.** It is a funny game, and never winks at you while it is being funny.

**The rule.** The words are the original’s until Paul has edited them. The game opens with words alone, a dead man by the road and what you take from him, and only then comes the first picture, the museum’s corridor; keep that order, darkness and text first. The look must allow for deadpan: paintings and places are done in full earnest, and the joke stays in the text. Important speeches are spelled out slowly and cannot be hurried by accident. Nothing we add may explain a joke.

## 15. The pace

**The original.** Nothing happens until you act, with one exception: who waits too long at the prompt loses the turn, sooner at a fast game speed than at a slow one. Two clocks run underneath: turns, which decide how strong the world’s creatures are and what shops have in stock, and days, which cost food (`tables/levels.json`, `clock`). A step in town is hardly any time, in the museum half a turn, outdoors a whole one. Waiting has a command of its own, Pass. Only three things are wholly in real time: Flip-Flop’s clock, the stadium, and the floors that carry you.

**Why it matters.** One could think, but not for ever, and nobody told you so.

**The rule.**

- The world holds its breath between your steps. Idle movement in the picture (flames, water, flags, a swaying stalk) must never look like something taking its turn.
- A turn that passes by itself (Paul, 26 December 2026; see `decisions.md`) is told in words, like any other. No countdown is shown.
- A practised player never waits. At game speed 1 a step outdoors, in a town or in a castle takes 105 milliseconds, a step or quarter-turn in the museum and the dungeons 72, a blow 115, a roof 110 (shortened on 27 December 2026: Paul found 160, 220, 350 and 400 at the second speed too slow). A key pressed before that is kept and done next. Each slower game speed adds half as much again. (These numbers are ours. The original’s fastest speed adds no wait of its own, `118:925`; what remained was the time its programs took, which nobody has measured here.)

## 16. The thing you carry

**The original.** You are not sent for the evil thing. In the first minute, before the first picture, you take it yourself from a dead man’s arms: “You’ve never been a thief, yet something compels you to reach for the leather scroll” (`116:5200`). So the first case of the museum, “An Ancient Artifact”, shows an empty pedestal, and nobody says why. Some steps further in, the dead man’s own voice tells you out of the armband what you have there: “the leather scroll you now carry is the immensely evil wizards’ compendium” (`message:57`). You carry it for the first part of the game and can do nothing with it. Then bandits take it on the open road, now and then early on and without fail once you have reached level 3 (`14E:1304, 12000`): “You awake. The Compendium is gone.” And a voice: “Do not be discouraged. It was inevitable.” From then on you hear of it only through others: sold on the black market, sold to a warlord, towns burning. It takes four jewels out of the worst dungeon to still it (`122:20500`), and then you carry it once more, home, into the empty case.

**Why it matters.** The evil of this story was in your own bag, you had put it there, and you lost it. The empty case was the first thing you could have understood and the last thing you did.

**The rule.**

- The empty case stands where the original has it and is not explained. The outline in the dust is all the help there is. Nothing in the bag, the journal or the map points from the one to the other before the voice has spoken.
- While you carry the Compendium it is in your list of things, under its name after the voice, and it can be looked at: closed and tied, one picture. It gives nothing and does nothing.
- The ambush has no first stage: no “unknown creatures”, no direction. The Bandit’s card is beside you at once, then blows, then dark. No warning, no way out, no staged scene, and no hint that the player did something wrong. When the picture comes back, he stands where he fell.
- It is one object everywhere: a roll of hide that opens into bound leaves (Paul, 26 December 2026). Its one description is under `compendium` in `../sources/art/descriptions/10-fortress.md`.
- In the fortress its room beats with light at every blow it strikes, and each jewel used slackens the beat. When it is stilled, the light is steady and it can be taken.
- At the end the case is not empty, and the four jewels float round what lies in it, one after another going dark. It is the same room, the same lamp and the same pedestal. This is the picture the whole game has been leading to: let the player find it by himself, as the original does. The caretaker only says “Please look at the Ancient Artifact exhibit and then return here!”

## 17. The caretaker and the ladder of deeds

**The original.** Exhibit 14, “Information”, is a window too, and behind it is a person: the museum’s caretaker. He is courteous and hemmed in by rules (“although museum policy will not let me recover them, perhaps you would like to try”, `message:59`). There is no experience to be counted. There is a ladder of seven rungs, each a deed or a few (`tables/levels.json`): exhibits seen, a dungeon entered, the Pirate’s Lair, Armak, the magic ice, the Guardians met, the four jewels, the Compendium won back. When a rung is done, the museum calls out “The caretaker wants to see you!” as you come in; you walk to his window, and he gives you the level: “You have done well since I last saw you. By my power as caretaker… your level is now 4!!” Each raises the most hit points you can have. The coins that turn up in the world are the ones the next rungs ask for. He also brings the news, and it gets worse. The last level, the tenth, is for bringing the Compendium home; then he gives you a medal, and the ending.

**Why it matters.** You grew by what you had done and seen, never by how much you had killed, and you had to come home to be told.

**The rule.**

- A level is given at his window, by him, and nowhere else. No bar that fills, no sum of points, no fanfare in the field.
- The call comes on entering the museum, in words, and he does not come to you. His window glows white; one learns the way.
- What the next rung asks for is never listed. His “You must do more before I can help you again” is all the original says. The journal may keep what he has said, word for word.
- When he gives a level, his candle is the only light that changes, and the words come slowly. The new number stands in the picture’s own place, and then the hit points.
- He is behind his glass at all times. We never see him walk, never meet him in a corridor, and nothing explains what he is.

## 18. Weapons that some creatures dread

**The original.** Every weapon hurts every creature, but five creatures of the open lands each dread one (`tables/creatures.json`, `14E:8040`). With it you always hit, and hard; with anything else you hardly scratch them. The Slash Nettle dreads the leaded club, the Sea Swallow the flail, the Thrust Creeper the knife, the Neural Cloud and the Maston Leaper the bladed staff. The fortune teller gives four of the five away, one at a time, among three dozen other sayings: “It works best to club the Slash Nettle to death.” Nobody tells you of the Thrust Creeper. The staff is the one from exhibit 1, second visit; the first visit gives a knife.

**Why it matters.** It gave the old weapons a use, made the fortune teller worth her money, and tied a museum case to things met far out in the open lands.

**The rule.** The game does not say it, by no sign, colour or word of its own. That a blow does next to nothing must be plain to see and hear, and that the right weapon goes home must be plainer. No table of weaknesses, and nothing in the journal but the fortune teller’s own words. The two weapons of exhibit 1 look the same in the hand as in the painting.

## 19. What dying does

**The original.** “You died!!!” Then: “The powers of the museum resurrect you from the grave!!” (`14E:409-431`). You wake outdoors, wherever it was you died, with full hit points, somewhere at random in the middle of the main land and not at the museum’s door (`tables/journeys.json`). Your weapons, herbs and spells are gone, most of your armour, nearly all your gold, and any raft; your level, your bank account and all that you have done remain.

**Why it matters.** Death was dear and never the end, and it threw you into the country with bare hands, as on the first day. It also made the bank the wisest house in town.

**The rule.** Words on black first, then the open land by daylight, and a man in white alone in it. No museum corridor, no angel, no menu that offers an older game. Where he stands is not said and not marked on the map unless he has been there. What he has lost is not listed for him: his things are simply no longer there. The second light, the Ancients’, may lie on the grass round him for a moment and go out; that is the museum’s power, and all the explanation there is.

## What is not a distinctive

These may follow the family’s manner freely:

- the perspective of the overhead view: tilt, height, depth of field, clouds, weather, time of day (within the rule about the sun);
- faces, clothes, hands and folds of the figures, and their backs;
- heights of ground, which the original does not have, and the insides of trees, grass and water;
- the bar, the box, the journal, the parchment map, saving, settings, touch and controller;
- how a blow, a bolt or a spell is shown, and above all the original’s flashing of the whole screen: use a slow glow or a coloured edge instead, and no flicker;
- running text in mixed case and in the family’s reading face;
- small life that does not walk: smoke, moths round a torch, a fish in the moat;
- the capital letters, the raster stripes, the four-colour cells and other marks of the machine. They were its limits and not its wishes.

## For Paul

The questions about looks and play are in one list with those about the art, in the order you meet them: `../sources/art/packets/README.md`, “What is yours to decide”.
