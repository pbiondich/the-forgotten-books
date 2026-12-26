# Questron II cast, batch 2: priests, guards, tomb and dungeon creatures

You are the artist. There are nine pictures, in order of importance, so stopping early is fine. Save them in `returns/`.

This is a private prototype that modernizes a 1988 fantasy role-playing game in pixel art. You need an image model that can **edit** a picture you give it. If you can't do that, say so. Don't draw with code instead.

## How this works: edit, don't redraw

New drawings came out in a different style from the rest of the game each time. So every sheet starts from a picture in `start-from/`, made of figures that are already approved and in the game. Give the model that picture and ask only for the listed changes. The result should look as if the same artist made it on the same day.

- `start-from/`: the picture to edit, one for each sheet. Always send it **first**.
- `originals/`: the 1988 creatures, for shape and colours only.
- `looks/main-portraits.png`: approved portraits, for who people are, not for how figures are drawn. Top row: Morle, Elfron, the keeper of the maps. Bottom row: King Kelfar, Simon, Mantor.

If a result drifts into another style, don't correct it. Go back to the starting picture and ask again, for fewer changes at a time: one row, or one figure.

## Order

18, 22, 23, 19, 24, 25, 26, 27, 21. Show 18 to the person before going on.

### 18 Guards, Simon, maps and priests. Send `start-from/18-figures-others.png` and `looks/main-portraits.png`. Save `returns/18-figures-others.png`

```text
This is an edit, not a new drawing. The first attached image is finished pixel art from my game, laid out in a grid. Keep everything about how it is drawn: the size of the pixels, the big heads and large simple eyes, the flat bright colours, the thick dark outline, the size, place and pose of each figure, and the flat magenta background, #FF00FF. Change only what I list, and draw the changes in the same simple style. No new detail, no realistic faces, no texture, shadows, scenery or text. Nothing may touch its neighbour or the edge.

The second image shows who two of these people are. Take only their hair, hats, clothes and colours from it, not its drawing style.
Changes, left to right:
Top row:
1. A castle guard: blue-grey steel armour and open helmet instead of the green clothes and cap, and a short red cloak. Keep the spear.
2. A fortress guard: armour in very dark blue with purple trim and a purple plume, a purple shield. Keep the closed helmet and sword.
3. Simon the jester (second image, bottom row, middle): a red and blue jester's cap with gold bells, pointed ears, brown hair, a wide smile, a jagged red collar over a blue tunic instead of the apron, a wooden spoon in one hand.
Bottom row:
4. The keeper of the maps (second image, top row, right): no hood, long grey-white hair, a short beard, round spectacles, a white cravat, a dark blue coat with a brown collar, an armful of rolled maps instead of the staff.
5. The Holy One: pale blue and white robes, a high collar and no beard, a serene face, a golden staff topped with a cross.
6. A priest: deep green hood and robes, a short brown beard, a small golden cross held up instead of the staff.
```

### 22 Tomb creatures. Send `start-from/22-creatures-tomb-a.png` and `originals/22-creatures-tomb-a.png`. Save `returns/22-creatures-tomb-a.png`

```text
This is an edit, not a new drawing. The first attached image is finished pixel art from my game, laid out in a grid. Keep everything about how it is drawn: the size of the pixels, the big heads and large simple eyes, the flat bright colours, the thick dark outline, the size, place and pose of each figure, and the flat magenta background, #FF00FF. Change only what I list, and draw the changes in the same simple style. No new detail, no realistic faces, no texture, shadows, scenery or text. Nothing may touch its neighbour or the edge.

The top row is each creature calm, the bottom row the same creature attacking: make the same changes to both. The second image shows the original 1988 creatures in the same order, for their shape and colours only.
Changes, by column:
1. Dust Fiend: from the white skeleton-man. Grey, dusty and crumbling at the edges, hollow eyes. Attacking: a cloud of dust overhead instead of the rock.
2. Rat Lord: from the brown mole. A huge sleek grey rat with round ears, red eyes, a short scarred snout, sharp teeth and a long bare tail.
3. Asp of Pain: from the blue cobra. Bright red and orange, with a slim neck instead of the hood.
4. Wrathful Vermin: from the boar. A humpbacked brown rodent with no tusks or hooves, but red-stained fangs, claws and yellow eyes.
```

### 23 Tomb creatures. Send `start-from/23-creatures-tomb-b.png` and `originals/23-creatures-tomb-b.png`. Save `returns/23-creatures-tomb-b.png`

```text
This is an edit, not a new drawing. The first attached image is finished pixel art from my game, laid out in a grid. Keep everything about how it is drawn: the size of the pixels, the big heads and large simple eyes, the flat bright colours, the thick dark outline, the size, place and pose of each figure, and the flat magenta background, #FF00FF. Change only what I list, and draw the changes in the same simple style. No new detail, no realistic faces, no texture, shadows, scenery or text. Nothing may touch its neighbour or the edge.

The top row is each creature calm, the bottom row the same creature attacking: make the same changes to both. The second image shows the original 1988 creatures in the same order, for their shape and colours only.
Changes, by column:
1. Vicious Toad: from the brown lump. A fat blue-green toad with a grey back, orange and red eyes and long bent legs. Keep the wide open mouth when attacking.
2. Nasty Vine: from the vine man. A knot of thorny vines without arms or legs, two glowing orange eyes on stalks.
3. Weird Thing: from the cloud. A floating, balloon-like head with a brown checkered hide, a small teal collar under it and a bundle of long pale tentacles below.
4. Hideous Pluck: from the blue bird-serpent. A big, half-plucked grey-white bird with a round body, thick orange legs, a heavy orange beak and one red eye. Attacking: wings spread.
```

### 19 Priests and guards, portraits. Send `start-from/19-portraits-others.png`. Save `returns/19-portraits-others.png`

```text
This is an edit, not a new drawing. The first attached image is finished pixel art from my game, laid out in a grid. Keep everything about how it is drawn: the size of the pixels, the big heads and large simple eyes, the flat bright colours, the thick dark outline, the size, place and pose of each figure, and the flat magenta background, #FF00FF. Change only what I list, and draw the changes in the same simple style. No new detail, no realistic faces, no texture, shadows, scenery or text. Nothing may touch its neighbour or the edge.

These are finished portraits. Keep the framing and turn each into a different person:
Top row:
1. From the king: the Holy One. No crown and no beard, a serene, ageless face, a high-collared robe in pale blue and white.
2. From the man in green and blue: a cathedral priest. A deep green hood, a kind face, a short brown beard, a golden cross in place of the brooch.
3. From the man in spectacles: the blind priest. No spectacles, clouded white eyes, very old, a grey-violet hood and robe.
Bottom row:
4. From the man in spectacles: a ghost. No spectacles, a long nose, a sly toothless grin, wisps of hair, ragged clothes, everything in pale blue-greens. Solid, not see-through.
5. From the man in dark red: a castle guard. Blue-grey steel armour and an open helmet, a red cloak, a short dark beard.
6. From the man in green and blue: a mystic. A blue and teal hood, a short grey beard, a green gem in place of the brooch.
```

### 24 Dungeon creatures. Send `start-from/24-creatures-dungeon-a.png` and `originals/24-creatures-dungeon-a.png`. Save `returns/24-creatures-dungeon-a.png`

```text
This is an edit, not a new drawing. The first attached image is finished pixel art from my game, laid out in a grid. Keep everything about how it is drawn: the size of the pixels, the big heads and large simple eyes, the flat bright colours, the thick dark outline, the size, place and pose of each figure, and the flat magenta background, #FF00FF. Change only what I list, and draw the changes in the same simple style. No new detail, no realistic faces, no texture, shadows, scenery or text. Nothing may touch its neighbour or the edge.

The top row is each creature calm, the bottom row the same creature attacking: make the same changes to both. The second image shows the original 1988 creatures in the same order, for their shape and colours only.
Changes, by column:
1. Shape Shifter: from the golden flame spirit. A shaggy, half-melted golden-brown mass with mismatched eyes, one raised arm and a wide grin of white teeth.
2. Hell Hulk: from the green ogre. Golden-brown skin, pale eyes, curved white hooks for hands.
3. Soul Seeker: from the vine man. Teal and dark red sinew instead of vines, a skull-like head, roots for feet.
4. Warlock: from the blue hooded man. Pale grey robes, an old bearded face in the hood, a short wand in one hand. Attacking: the wand flares with cold light.
```

### 25 Dungeon creatures. Send `start-from/25-creatures-dungeon-b.png` and `originals/25-creatures-dungeon-b.png`. Save `returns/25-creatures-dungeon-b.png`

```text
This is an edit, not a new drawing. The first attached image is finished pixel art from my game, laid out in a grid. Keep everything about how it is drawn: the size of the pixels, the big heads and large simple eyes, the flat bright colours, the thick dark outline, the size, place and pose of each figure, and the flat magenta background, #FF00FF. Change only what I list, and draw the changes in the same simple style. No new detail, no realistic faces, no texture, shadows, scenery or text. Nothing may touch its neighbour or the edge.

The top row is each creature calm, the bottom row the same creature attacking: make the same changes to both. The second image shows the original 1988 creatures in the same order, for their shape and colours only.
Changes, by column:
1. Winsel: from the baboon. Darker and shaggier, a fanged mouth low to the ground, long claws.
2. Thunder Lizard: from the red dragon. Teal and heavier, with ridges down its back and no ears. Attacking: sparks along its spine.
3. Mindless Drone: from the green ogre. Grey stone with glowing orange cracks, almost no head, a round body, no loincloth.
4. Zabor: from the boar. Black stripes, a horned brow, a thin tail curling above it. Keep the white tusks.
```

### 26 Dungeon creatures. Send `start-from/26-creatures-dungeon-c.png` and `originals/26-creatures-dungeon-c.png`. Save `returns/26-creatures-dungeon-c.png`

```text
This is an edit, not a new drawing. The first attached image is finished pixel art from my game, laid out in a grid. Keep everything about how it is drawn: the size of the pixels, the big heads and large simple eyes, the flat bright colours, the thick dark outline, the size, place and pose of each figure, and the flat magenta background, #FF00FF. Change only what I list, and draw the changes in the same simple style. No new detail, no realistic faces, no texture, shadows, scenery or text. Nothing may touch its neighbour or the edge.

The top row is each creature calm, the bottom row the same creature attacking: make the same changes to both. The second image shows the original 1988 creatures in the same order, for their shape and colours only.
Changes, by column:
1. Rotan Knight: from the blue knight. Plain grey steel, no plume and no shield, a long glowing red-gold sword.
2. Mind Zap: from the cloud. A golden-brown brain with folds, and the same angry eyes. Attacking: pale blue lightning around it.
3. Disembowler: from the brown eye monster. Dark green and frog-like, the eyes set in its head and not on stalks, a huge mouth of square white teeth.
4. Death Wraith: from the blue hooded man. A ragged black robe, a skull in the hood, bony hands, a cold white flame in one hand.
```

### 27 Dungeon creatures. Send `start-from/27-creatures-dungeon-d.png` and `originals/27-creatures-dungeon-d.png`. Save `returns/27-creatures-dungeon-d.png`

```text
This is an edit, not a new drawing. The first attached image is finished pixel art from my game, laid out in a grid. Keep everything about how it is drawn: the size of the pixels, the big heads and large simple eyes, the flat bright colours, the thick dark outline, the size, place and pose of each figure, and the flat magenta background, #FF00FF. Change only what I list, and draw the changes in the same simple style. No new detail, no realistic faces, no texture, shadows, scenery or text. Nothing may touch its neighbour or the edge.

The top row is each creature calm, the bottom row the same creature attacking: make the same changes to both. The second image shows the original 1988 creatures in the same order, for their shape and colours only.
Changes, by column:
1. Shredder Serpent: from the cobra. Teal with an orange belly, blade-like fins on its head instead of the hood.
2. A Vision: from the cloaked youth, and in the bottom row from the hooded man. A ghostly dancer with long flowing auburn hair, golden veils and a long gown. Attacking: arms still raised, hood gone, the face hollow and shrieking. Both must clearly be the same dancer.
3. A Squealer: from the boar. A much bigger head on a smaller body, orange eyes, longer tusks. Attacking: mouth open, screaming.
4. Churl Ogre: from the green ogre. Golden skin, bald, a fur loincloth, a knotted club in one hand.
```

### 21 The Conclave and the tomb. Send `start-from/21-figures-conclave.png` and your finished 19. Save `returns/21-figures-conclave.png`

```text
This is an edit, not a new drawing. The first attached image is finished pixel art from my game, laid out in a grid. Keep everything about how it is drawn: the size of the pixels, the big heads and large simple eyes, the flat bright colours, the thick dark outline, the size, place and pose of each figure, and the flat magenta background, #FF00FF. Change only what I list, and draw the changes in the same simple style. No new detail, no realistic faces, no texture, shadows, scenery or text. Nothing may touch its neighbour or the edge.

The second image shows who the last two people are (its portraits 4 and 3). Take only their hair, clothes and colours from it, not its drawing style.
Changes, left to right:
Top row:
1. A sorcerer: dark green robes with gold trim, a pale blue hood and a pale blue beard, a mean look. Keep the staff.
2. The same sorcerer, casting: exactly the same changes, but green fire in the free hand, which is raised.
3. A demon guard: from the horned beast. Dark red skin, burning yellow eyes.
Bottom row:
4. The same demon, attacking: the same changes.
5. The ghost: from the man with the club. An old man leaning on a stick, wisps of hair, ragged clothes, everything in pale blue-greens.
6. The blind priest: grey-violet hood and robes, clouded white eyes, a candle in a gold holder instead of the staff.
```

## Before you hand back

- [ ] Beside its starting picture, each sheet looks drawn by the same hand.
- [ ] The right number of figures, in the right order and the same places.
- [ ] Flat magenta background, nothing touching.
- [ ] Both poses of each creature match.
- [ ] Full-size images, as PNG if possible. Don't shrink them, cut them up or make the background transparent.
