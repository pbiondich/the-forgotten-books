# Questron II (Atari ST): the story after Apprentice, and the places it needs

Everything here was **read from the program** (addresses in brackets) or its data files, unless a line starts with *Inferred*. Maps, doors, creatures and text are in `data/places/*.json`, made by `tools/places.py` (except `tomb-creatures.json` and `dungeon-coffins.json`, read from the program's own tables). Text is quoted by file and line number as in `data/places/text.json`, which counts lines the way the program does. `r` is a fresh random number each time it appears.

## What the player must do, in order
1. Rank 1 to 3 as in original-rules.md: Hall of Visions, Wand of Power, Orb of Enchantment. Mesron makes you Apprentice and gives the Silver Key.
2. Cross to the Realm of Sorcerers (next section).
3. Get the **Agate Key** (dungeon T26, a chest on level 6), or the **Opal Key** (King Kelfar). Kelfar's own door needs the Agate Key, so in practice Agate comes first.
4. Tell Mesron, back in Redstone Castle. He says Cramford is attacked (castle 9). From that moment **Cramford (T12) is a ruin for good**. Nothing can save it.
5. Get the **Onyx Key** (dungeon T26, a chest on level 8) and the **Eternal Flame** (the fortress).
6. Unlock Twilight Tomb (T30) under Twilight Cathedral with the Onyx Key. **Entering it once** is what moves the story on [15a9e]. Inside are the Black Key and the Chalice. The Black Key hall needs the Eternal Flame.
7. Tell Mesron. He says Mantor is attacking Seacrest (castle 10). A clock starts.
8. Reach **Seacrest (T10)** in time and strike Mantor once. He vanishes and the town is saved.
9. Mesron: Intelligence +5 (castle 11). Speak again with the Black Key: **Knight**, with Agility, Strength and Intelligence +5 (castle 12). He says Morle has been kidnapped; Moral's home in Rivercrest Tomb is now empty.
10. As a Knight with the Black Key, enter the **Dungeon of Despair** (T27). The pit on level 8 leads into the **Conclave** (T31).
11. Stand in the magic circle and cast **Destruct** from the Book of Magic. That is the ending. Mantor is never beaten by hand.

### Mesron, stage by stage [15d34]
| Stage | He looks for | If you have it | If not |
|---|---|---|---|
| 3 | Opal or Agate Key | castle 9, stage 4 | castle 13 |
| 4 | Twilight Tomb entered | castle 10, stage 5, Seacrest clock = 1 | castle 13 |
| 5 | clock 255 (saved), or 40 (too late) | saved: castle 11, Intelligence +5, stage 6. Too late: stage 6, no words and no reward | castle 13 |
| 6 | Black Key | castle 12, rank Knight, Agility, Strength, Intelligence +5, stage 7 | castle 13 |
| 7 | nothing more | castle 13 | |

Failing at Seacrest does not stop the game. All scores stop at 80. There is no rank above Knight; Count and Baron come only in the ending text. A Knight has no hit point cap (below that it is 300 + 100 x rank).

If you go to Seacrest before Mesron mentions it, nothing happens.

### The attack on Seacrest [fdc2, 1ed2, 2c1c]
- The clock goes up by 1 each time food is eaten outdoors, on either land. That is every 20 travel units: a step on open field costs 7 on foot, 5 on a mule, 3 by pony, 4 by camalon, 1 by eagle; the boat costs 5. At 40 the town is lost, so you have 39 meals, or about 110 steps on foot over open ground. *Inferred*: the order mule, pony, camalon.
- While it runs (1 to 39), the town looks normal, but Mantor stands at (6,15), you hear a message on entering, and the guards are hostile at once.
- Any attack that reaches Mantor, by weapon or spell, always works: "Before your attack hits Mantor, he vanishes!", then "The spell is broken! Seacrest has been saved!" The town is reloaded, calm, with its shops open and any grudge forgotten.

### Ruined towns [2964, 12aba, 116fe, e5f4]
Cramford from stage 4, and Seacrest if the clock ran out. It is the same map drawn with `RUINTOWN.ICN`. Every person and guard is replaced by a skeleton (tile 91). Nobody to speak to, nothing to loot, no guards, no alarm, no spells. You can only walk about and leave.

## Crossing to the second land
There are three ways, all in the program:
1. **Moral the Magician** [194e8], in Rivercrest Tomb at (111 to 113, 21 to 23). First meeting: he gives the Brass Key (if you have neither Brass nor Silver). Later, without the Orb: rivercrestTomb 16. With the Orb: rivercrestTomb 15, then yes or no. Yes puts you on foot at **(50,50) in the Realm of Sorcerers**. Your mounts and boat stay in Landor. He only sends you one way.
2. **Boat or eagle over the edge** [8a8, 2268]. Both maps lie in 30 squares of open sea. Go 30 squares past any edge and you reach the other land, 29 squares off its opposite edge, still aboard. This is how you return. The Orb is not checked, so in the original a boat reaches the Realm at any time.
3. **Dying** in the Realm brings you back to Landor.

Each kind of transport has one place in memory, with its land. Parked ones wait where they were left. Buying another of the same kind replaces it.

### What death costs [e4c, d54]
Hit points, food and gold are each **set to 200**, up or down. The bank is untouched. Lost: all magic, all weapons (you wake with one Dagger and one Rawhide), Bread of Life, Rope and Hooks, and the transport you were riding. Each better kind of armour has an even chance of being lost, or cut to one; nothing is worn or wielded. Keys, relics, rank, scores and story stay. Each opened castle or fortress chest has an even chance of being full again. You wake in Landor at one of (24,7) (29,23) (45,17) (55,47) (34,59) (11,49) (19,43) (39,38).

## The Great Fortress, T28 (`fortress.json`)
60 x 50, entered at (28,48), in the Realm at x=6, y=57. Works like Redstone Castle.
- **Doors** need Ruby, Agate or Sapphire Keys. The Opal Key opens them all.
  - Ruby: the Eternal Flame's vault (29 to 31, 6 to 8), and the outer door to the king (16 to 18, 15 to 17).
  - Agate: the inner door to the king (16 to 18, 18 to 20), and Simon (42 to 44, 41 to 43).
  - Sapphire: the three east cells at (27 to 29) x 25, 32 and 39.
- **Chests:** 29. The two key chests are at (7,21), open to all, and (38,38), in the third Sapphire cell. Whichever you open first gives the Sapphire Key, the second the Ruby Key. The others hold gold: g - g/4, g = (r & 63) + 15 + 5(r & 1).
- **Eternal Flame** at (37,12). No rank needed. "You take the Eternal Flame."
- **Guards** have 60 to 75 hit points and add 211 to the strength of a blow. Opening a chest raises the alarm.
- **King Kelfar** [15412], speak in (14 to 19, 9 to 11). Without the Opal Key: fortress 5, 6, yes or no. Yes: the Opal Key, 5000 gold, Stamina +5, and he takes the Sapphire, Ruby and Agate Keys (fortress 7). No: "Begone, you slime!", and he won't talk again until you leave and return. Later: fortress 8.
- **Simon the Stooge** [1591e], speak in (38 to 43, 28 to 35). 2000 gold, once, for **Intelligence +10** (fortress 1 to 3). Later: fortress 4.

## Dungeons, T26 and T27 (`dungeon-26.json`, `dungeon-27.json`)
In the Realm of Sorcerers, T26 is entered at x=84, y=45 and T27 at x=39, y=46. First person in the original. T27 is shut by "A huge black door" without the Black Key; with it but below Knight, "Only a Knight with the Key may enter."

### File format
6144 bytes: 8 levels of 768. Each level has 256 bytes of north (high four bits) and east (low) walls, 256 of south and west, and 256 of contents, 16 x 16 in row order. Wall 0 is open, 1 wall, 2 door. Contents (low four bits): 1 spikes, 2 bear trap, 3 falling rocks, 4 hidden pit; 5, 6, 7, 8 the same once known (7 is a hole in the ceiling, 8 an open pit); 9 ladder up, 10 ladder down, 11 chest, 12 coffin, 13 urn, 14 the space between two doors, 15 solid rock. Bits 4 to 6 hold a monster while playing.

Checked: every chest, coffin and urn can be walked to from the start, and pits and ladders line up between levels. T26 has 72 chests, 6 coffins, 17 urns. T27 has 57 chests, 9 coffins, 19 urns. You start on level 1 at (1,1) facing south, by the ladder out. T26 also has a chain of pits in the northeast corner linking all its levels. In T27 the way to the last pit, (14,1) on level 8, is at least 332 steps.

### Moving
- You turn left, right or round, and step forward. Doors open by walking. A monster in the square ahead blocks you.
- **Climb** uses ladders. Holes in the ceiling need Rope and Hooks. Open pits: with the rope you climb down safely, without it you jump and are hurt. Climbing up from level 1 leaves. Going down from level 8 enters the Conclave; only T27 has such a pit.
- You see 5 squares ahead. No light is needed.
- The **Scroll of Scalna** gives the automatic map, the compass and the level number. Without it there is none of these.
- 10 actions eat one food.
- Leaving resets the dungeon: chests refill and monsters go.

### Traps [1afca]
Hidden until stepped on, or until **Xamine**, which shows traps in the 4 squares ahead. Known spikes and bear traps are then avoided. Damage = (100 - Agility + (r & 31)) x n / (armour + 2), n = hit points / 256, plus 1 if that is under 5; armour counts from 0 for Rawhide, and with none there is no division. A bear trap also **destroys the armour you wear**. A hidden pit drops you one level.

### Monsters [1aac6, 1a14c, 1a3cc]
- None at first. One tries to appear after 2 turns, then one every 40 - level turns (7 in 8 succeed), anywhere on the level, up to 6 a level.
- Each turn they step towards you, east or west first. They ignore walls and doors, but not rock or each other.
- Any monster in the 4 neighbouring squares attacks, even from behind or through a wall.
- It hits when r(0 to 99) < skill / Agility. Damage is the outdoor formula with this strength. Hit points are base + r(0 to base-1).
- They carry nothing.

| n | T26: skill, strength | T27: skill, strength | Base hit points |
|---|---|---|---|
| 1 | Shape Shifter 1300, 2750 (even levels: Zabor 1500, 2870) | Rotan Knight 1580, 3200 (even levels: Churl Ogre 1800, 3700) | 58 |
| 2 | Hell Hulk 1400, 2750 | Mind Zap 1800, 3500 | 68 |
| 3 | Soul Seeker 1200, 2990 | Disembowler 1680, 3900 | 75 |
| 4 | Warlock 1100, 2950 | Death Wraith 1900, 3500 | 88 |
| 5 | Winsel 1500, 2850 | Shredder Serpent 2000, 3600 | 96 |
| 6 | Thunder Lizard 1700, 2780 | A Vision 1900, 3950 | 79 |
| 7 | Mindless Drone 1600, 2850 | A Squealer 2000, 3500 | 85 |

### Magic here
Magic Missile and Fireball do 20 extra. Sonic Whine works (only in dungeons and outdoors) and removes monsters in all 4 neighbouring squares. Time Sap freezes monsters for 7 to 14 turns.

### What is found
- **Chests:** 1 in 4 holds supplies: food 50 to 360 (T27: 50 to 680), or 1 time in 8 a weapon and 1 in 8 a suit of armour, of a kind no better than the best you own. Otherwise, any chest on these levels gives its item until you have it: **level 3 Scroll of Scalna, 4 Crystal Goblet, 6 Agate Key** (not once you have the Opal), **8 Onyx Key**. Both dungeons share this list. Otherwise gold: g - g/4, g = 10((r & 31) + 10), in T27 10((r & 63) + 10), plus 5 half the time.
- **Urns:** 15 in 16 heal ("You find fragrant herbs"), 10((r & 31) + 20) = 220 to 510. The rest harm: 200 to 230 (T27: 200 to 350).
- **Coffins:** a fixed list, taken in order over the whole game, then empty. Hit points +400; Strength +3; Agility +2; a corpse; 1000 gold; Agility -1; Intelligence +5; a fauchard; hit points -150; Agility +3; Stamina -1; a weighted spear; about half your gold gone; chain mail. The wording of each is in `data/places/dungeon-coffins.json`.

## The Conclave of Sorcerers, T31 (`conclave.json`)
50 x 50, starting at (1,48). You can walk back out of the bottom edge. Alarmed from the first step.
- **Mantor's Mind Zap** hits every turn, anywhere, for 20 to 51, whatever your armour [12880]. The shortest way to the circle is about 160 steps, so it costs some 5,700 hit points. Time Sap does nothing here.
- **42 guards** (tile 80, drawn as red demons) with 90 to 105 hit points chase you when within 13 columns and 9 rows.
- **6 wizards** (tile 82, 90 to 105 hit points) and **Mantor** (tile 69) stand still until a wizard dies or you walk through column 28, rows 7 to 10. Then they hunt you too. Mantor also strikes when beside you.
- Every attack on Mantor misses. The first time he says: "You weakling! You will never outfight me!"
- **Morle** is bound at (22,25) behind a barrier. At (23,28) he shouts, once: "Morle yells: Quickly! In moments the evil book will be born!" He cannot be freed.
- The new Evil Book lies at (36,11), in the middle of the circle.
- **To win** [13248]: stand inside columns 34 to 41, rows 9 to 17, use the Book of Magic and cast Destruct. Anywhere else: "Nothing happens". Every hero has the Book, with all five spells, from the start. Reading a spell from it costs hit points: Magic Missile 35, Fireball 70, Sonic Whine 120, Time Sap 120, **Destruct 120**. You must have at least that many.

### The ending [1b7d6]
Text `ending`, by line, `<name>` being the hero's name, with a key press between screens:
1. Line 0.
2. Line 1, then the picture `WINSCREE.CMP` with a sound.
3. Line 2, `<name>`, line 3.
4. A fanfare. `<name>`, line 6, `<name>`, line 7.
5. The picture again.
6. Line 8, `<name>`, line 9, line 10, line 12. "The story will continue in Questron III". The program stops there; there is no way back to the title.

## Inside the tombs, T29 and T30
### Objects
The list at 0x1474 is x, y, tile. In Rivercrest entry 2 gives the Moonstone Amulet and entry 26 the Wand of Power, whatever chest they look like; in Twilight entry 2 gives the **Black Key**, entry 9 the **Diamond** and entry 51 the **Chalice of Arvyl** [18074, 1858c]. Entries count from 0. The Diamond is taken off the map on every visit [18318], and nothing in the program asks for it, so it cannot be had and does nothing.
- **Gold chest** (76, 77): g - g/4, g = 10((r & 31) + 5), in Twilight 10((r & 31) + 9), plus 5 half the time.
- **Tile 29:** 1 time in 8 a weapon, 1 in 8 armour, otherwise 2(5 + (r & 63)) food.
- **Urn** (30): r & 15 above 1 (7 in 8) heals 10 x (that + 7), in Twilight 15 x (that + 9); the rest harm 10((r & 7) + 2), in Twilight 20((r & 7) + 4).
- **Coffin** (31, 32): 1 in 4 empty; 1 in 2 food 15(5 + (r & 15)), a weapon or armour; 1 in 4 heals 20((r & 15) + 1), "A voice whispers 'Oolatek!'", or, 1 time in 8 of those, burns for 10((r & 7) + 4).

### People and secrets
- **Rivercrest, (89 to 91, 2 to 4):** the blind priest asks 200 gold (text 10). Pay and the way beyond him opens (12). Refuse: 11, and you can ask again.
- **Rivercrest, (90 to 92, 98 to 100):** the gnarled old man takes 500 gold and vanishes (24, 25). A swindle.
- **Rivercrest, (79,129):** use the **Emerald Key** there to open the hidden way to the Inner Sanctum (19).
- **Twilight, (97,10), walking west:** with the Eternal Flame the dark hall opens (11). Without it, 10, and you cannot go on.

### Creatures [1739e, 18d0a, 1882c]
- 32 at the start: 11 stand still until disturbed, 21 hunt you. They start from 40 fixed points a tomb. When one dies, another hunter appears elsewhere.
- Hunters step towards you each turn, around corners at random, and never through walls.
- Any in the 8 neighbouring squares attacks. It hits when r(0 to 99) >= Agility. Damage = ((s + r(0 to s-1)) / (armour + 2) + 2) / (Stamina x 2/3).
- Time Sap freezes them for 7 to 14 turns. Sonic Whine fails. Each step costs 5 travel units, so 4 steps eat one food.
- There is no light to manage. You see only the room or passage you are in, up to 6 squares left and right and 4 up and down.

The 40 points of each tomb are in `data/places/tomb-creatures.json`.

| Creature | Strength s | Base hit points (Twilight +50), then + r(0 to base-1) |
|---|---|---|
| Dust Fiend | 900 | 30 |
| Rat Lord | 700 | 30 |
| Asp of Pain | 750 | 40 |
| Wrathful Vermin | 850 | 45 |
| Vicious Toad | 900 | 35 |
| Nasty Vine | 1000 | 20 |
| Weird Thing | 600 | 30 |
| Hideous Pluck | 1050 | 50 |

## Small things the player may use
- **Gazing into the Orb freezes you** for 5 to 20 turns.
- Time Sap has a 1 in 128 chance of freezing you for 3 turns instead.
- A place you angered stays angry until you anger another one, or die.
