# Questron II (Atari ST): formats and rules recovered from the program

Source: Paul's disk image `questr2e.zip` (an MSA image of a FAT12 disk). `QUESTRON.PRG` is packed with UPX 4.2.4; unpacked it is 159,800 bytes. `docs/disassembly.asm.gz` is the annotated listing. Names such as `[-7786]` are the program's variables. `data/tables.json` holds every static table by that offset. `src/rules.ts` is the authority for rules already in use.

## File formats
- `.ICN` and `.CMP`: 32-byte palette (16 words, 3 bits a channel at shifts 8, 4, 0), 2-byte payload length, 1-byte method, then a byte stream. Code 0 is a run (word count, byte), 1 to 127 copies literals, 128 to 255 repeats the next byte 256-c times. Always 32,000 bytes out. Method 1 is 250 tiles of 16x16 in four planes. Method 2 is a 320x200 screen.
- `PLEBIAN.ICN` is unpacked: palette, then 32 hero sprites in ordinary ST interleaved order.
- `.MAP`: 12-byte header (0 width, 2 height, 4 outside tile, 5 facing in the high four bits, 9 and 10 start x and y), then width x height tiles. In towns, tile 86 and up can be walked on. In the castle it is tile 90 and up. T29 and T30 (tombs): 12-byte header, then a bitmap of 26 bytes a row (208 across, 160 down, high bit first; a set bit is open floor, a clear one is wall), then at 0x1474 a list of x, y, tile to 0xFF. T26 and T27 (dungeons): see original-endgame.md.
- `T*.DAT`: price modifier, floor tile, then 10-byte shop records to 0xFF: x1 y1 x2 y2 (counter area), keeper x y, type, stock offset, name offset, greeting. Stock is the minimum rank for each item, ended by 0xFA or more. Travel shops follow it with boat x y and mount x y. For a casino the stock byte is a mask of games: 1 Blackjack, 2 Wizard's Squares, 4 High-Low.
- `T*.DAT` for castles, cathedrals and fortresses: price, floor tile, then pairs of (kind, offset) to 0xFF.
  - Kind 0, things to take: 26 is a gold chest (tiles 76 and 77), 27 a key chest (tiles 74 and 75) with a list of item and gain bytes to 0xFF, 28 a single treasure (tile, rank needed, item, position).
  - Kind 1, doors: after 5 bytes, x1 y1 x2 y2 key orientation.
  - Kind 3, rooms: x1 y1 x2 y2 0xFF type. 20 donation, 21 relic return and Bread of Life, 29 Hall of Maps, 30 Hall of Visions, 31 Elfron, 36 and 37 King Kelfar and Simon the Stooge (only in T28, the fortress of the second land).
- Creature m in ISLE.ICN is tiles 2m+1 and 2m+2.
- Tile sets: ISLE (both lands), T0 (towns), CHURCH (13, 14, 15, 25), CASTLE (16), RUINTOWN (ruined towns), TOMB, FORTRESS, CONCLAVE.

## Second land, entrances [size, x, y, place]
[2,6,57,28] [4,7,10,25] [2,10,34,23] [2,13,86,22] [2,20,9,24] [2,39,46,27] [2,48,47,20] [2,55,6,18] [2,57,23,19] [2,67,66,21] [2,78,35,17] [2,84,45,26]
17 Slippery Rock, 18 Lookout Point, 19 Big Oak, 20 Demph, 21 Grissold, 22 Orchard Lake, 23 Brantown, 24 Burnside, 25 Twilight Cathedral, 26 a dungeon, 27 Dungeon of Despair, 28 a Great Fortress, 29 Rivercrest Tomb, 30 Twilight Tomb, 31 Conclave of Sorcerers.
Encounter odds, in 102, by water, field, forest, swamp and mountain: 4, 4, 7, 15, 15 in Landor and 8, 8, 7, 15, 15 in the Realm [ee7e]. Creatures come from table -2198. The divisor of your damage outdoors is 2 higher there (4 to 7, not 2 to 5) [ed74], and town hit chance by 39 rather than 38. Guards add 211 to their blow. A weapon a creature is weak to hits 100 times in 102 [ecae].

## The opening
Read from the program (disassembly lines 10696 to 10738; also seen running in an emulator). Four screens of text, shown once a new character is named. Spelling is the original's. `src/prologue.ts` uses it, shortened.

1. NAME, in Questron 1 with the aid of the great and kind wizard Mesron, you sought and destroyed the evil wizard Mantor and retrieved the immensely evil book of magic.  But this was only the first part of your quest.
2. Along the way through what seems to be an endless black void you hear Mesron's voice: "Legends say the evil book was created long ago on a distant planet.  It is the creation of six twisted sorcerers who labored years to write it.  By its own diabolical design the magic book resists all efforts to destroy it.
3. "You are traveling to the planet Landor, the book's origin, and back to the time before the book was made.  You must prevent the book from ever being created! / "I can do little for you while you are away.  Although you are now a baron on Questron, you will have no title on Landor.  Gather your strength.  Marshal your allies.  Learn where the Sorcerers are and how to attack them.  Remember your people and good luck."
4. Suddenly you find youself blinded by the sun and after recovering your vision you begin to take in your surroundings.  You note that some of your possesions are gone and you feel somewhat weaker, almost younger...

It explains two later lines: Mesron's Hall of Visions "lets us talk past the bounds of time and space", and the ending makes the baron a Count of Questron and Baron of Landor.

## Rank and story (built up to Apprentice)
Mesron in the Hall of Visions at Redstone Castle (code at 0x15d34, text in C4.TXT) drives rank. `[-7701]` is the story stage and `[-7786]` the rank. Scores stop at 80.
1. First meeting: Adventurer, Agility +5, Strength +5.
2. With the Wand of Power: Scout, Stamina +10.
3. With the Orb of Enchantment: Apprentice, Strength +10. He takes the Gold, Iron, Brass and Copper Keys and gives the Silver Key, which opens every castle door.
4. From here on, see original-endgame.md.

Items are flags at `[-7815+n]`; the DAT files call them 47+n. 0 Gold Key, 1 Opal, 2 Iron, 3 Brass, 4 Copper, 5 Silver, 6 Emerald, 7 Onyx, 8 Ruby, 9 Agate, 10 Sapphire, 11 Black, 12 Diamond, 13 Unicorn Horn, 14 Wand of Power, 15 Eternal Flame, 16 Book of Magic, 17 Crystal Goblet, 18 Chalice of Arvyl, 19 Moonstone Amulet, 20 Orb of Enchantment, 21 Scroll of Scalna, 22 Rope & Hooks, 23 Bread of Life. A new hero starts with the Gold Key.

### Redstone Castle (T16, 60x50, you arrive at 58,23)
- Doors: gold at 38 to 40,38 (Hall of Visions), brass at 13,16 to 17 and 15 to 17,22, copper at 7 to 9,27, iron at 5 to 7,35.
- The Orb is at 3,29 and needs rank 2 (Scout). Mesron's circle is 38,31 to 41,34. Elfron is at 2,33, the keeper of the maps at 5,18.
- 45 chests. Five are key chests: 4,43, 20,26 and 22,3 can be reached at once, 10,3 and 11,8 lie behind brass. Whichever you open, they give the first of these you lack: Emerald Key, Copper Key with Strength +5, Iron Key, Unicorn Horn, then "Empty!". They look like the others in the original.
- A gold chest holds g - g/4, where g = (r & 63) + 5 + 5(r & 1). Opening any chest raises the alarm. The castle forgets you once you leave.
- Elfron sells Charisma +10 for 1500 gold, then +5 for 3000, one lesson a visit. The Hall of Maps shows Landor, the Realm of Sorcerers and the Twilight Tomb for 1000 gold.

### What comes next in the original
- The Wand of Power and the Moonstone Amulet lie in Rivercrest Tomb (T29), down a stair in Rivercrest Cathedral (T14). Moral the Magician lives there. He gives the Brass Key and, once you have the Orb, sends you to the Realm of Sorcerers.
- Twilight Tomb (T30, under T25) holds the Diamond and Black Keys and the Chalice.
- Cathedrals want relics back: 14 the Chalice of Arvyl, 15 the Unicorn Horn, 25 the Crystal Goblet.
- King Kelfar and Simon the Stooge (C5.TXT) are in the fortress of the second land, not in Redstone Castle.

## Other rules recovered but not used yet
- Fortress guards have 60 or more hit points (castle guards, now built, have 40 to 55). Mantor's Mind Zap does 20 to 51.
- Unicorn Horn costs 10 hit points. Moonstone gives 60 to 187 food, four times. Bread of Life gives 100 hit points. The Wand (now built) gives 200, three times.
- Bolts do 20 more in tombs and dungeons.

- Guards notice you within 13 columns and 9 rows [125c6]. Each turn they step first, in any of eight directions, and then every guard in the eight squares around you strikes [12688, 12c92]. You can strike in eight directions too [fa84].
- No casino takes a bet over 1,000 [3aa8]. The ball at Wizard's Squares slips on to a square beside the next one about half the time, a diagonal [4bca].
- A healer sells up to 1,000 hit points at a time, 1 gold each, and refuses once you have bought more than 1,000 in the visit [10bc4].

## Corrections to the handoff
- Maps do have headers. "Rob chances" 8, 8, 11, 23, 23 are encounter odds. Kill gold is divided by 1 to 4, not multiplied.
- The "defence" and "hit" bytes are plain Stamina and Agility. There is no hidden conversion.
- Theft only works once the merchant is dead. It succeeds when the roll beats Agility, so a low score helps.

The rest of the story, the fortress, the Conclave, the dungeons and tomb interiors are in [original-endgame.md](original-endgame.md), with their maps and text in `data/places/`.
