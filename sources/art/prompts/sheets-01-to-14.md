# Questron II sprite art package

You are the artist for this job. Redraw the original 1988 sprites in `sheets/` as detailed pixel art and save the results in `returns/`. Everything you need is in this folder.

## The job

This is a private prototype modernizing a 1988 fantasy role-playing game. The finished game shows flat pixel art characters standing in a 3D world seen from a tilted camera, in the style of Octopath Traveler and the Dragon Quest III remake. The land, sea, buildings, lighting and shadows are already built in code. You make only the characters, creatures, mounts and vehicles.

- `00-style.png` shows the colours and amount of detail of the game world. Match these.
- `00-3d-world.png` shows the 3D view the figures will stand in. Its boat is an old placeholder, so don't copy how it is drawn.
- `sheets/` holds the numbered sheets of original sprites. Each has a prompt below.

You need an image model that accepts pictures as input. If you can't generate images, say so. Don't draw the sprites with code instead.

## Order of work

1. Do **sheet 01 and sheet 03 first, then stop** and show them to the person, so the style can be tested in the game.
2. Once they approve the style, do 02, then 04 to 12, in the same chat or with the approved sheets as references, so the style stays consistent.
3. Sheet 14 (portraits) is optional and comes last. There is no sheet 13: those pieces are now built in 3D.

## Rules for every sheet

- Keep exactly the same grid: the same number of columns and rows, with each figure in the same cell as in my sheet.
- Fill the whole background with flat pure magenta, #FF00FF. No scenery, ground, shadows, borders, grid lines, numbers or text.
- Leave a wide magenta gap around every figure. Nothing may touch a neighbour or the edge of the image.
- Do not use magenta or hot pink in the figures.
- Keep each figure's main colours, pose and direction, so a fan of the original would recognize it. Add the detail the original had no room for: faces, hands, cloth, fur, armour.
- Draw real pixel art: crisp square pixels, a limited palette, a thin dark outline, no blur and no soft gradients.
- Draw every figure straight on, at eye level, standing upright. Do not draw them from above, even where my sheet does. The figures will stand as flat cut-outs in a 3D world.
- Keep the shading soft and even, with light gently from above. The game adds its own strong light and shadows.
- Draw each figure as if on a grid about 96 pixels tall, then enlarge it to fill its cell. Use bold shapes and a clear silhouette, because it will also be shown smaller.
- Output one landscape image, 1536 x 1024 or larger, in the same proportions as my sheet.

## What to hand back

- One image per sheet, saved in `returns/` under the same name as the original, such as `returns/01-hero.png`. For a second version, add a letter: `01-hero-b.png`.
- The full-size image from the model, as PNG if possible. Don't shrink it, cut it up or make the background transparent. That happens when the art goes into the game.

Look at each result before you hand it back:

- [ ] The grid, number of figures and order match the original sheet.
- [ ] The background is flat magenta, with no scenery, shadows, lines or text.
- [ ] No figure touches another or is cut off.
- [ ] The pixels are crisp, not blurred or painted.
- [ ] A character has the same face, size, clothes and colours in every pose. This matters most, because it can't be fixed afterwards.

If one fails, send the matching correction to the image model:

| Problem | Correction |
|---|---|
| Figures missing, added or moved | Use exactly the grid in my sheet, with one figure in the centre of each cell. |
| Scenery, shadows or a mixed background | Same figures, but make the whole background flat #FF00FF with no shadows. |
| Figures touching or cut off | Make every figure a little smaller, with a wide magenta gap on all sides. |
| Blurry or painted look | Redraw as true pixel art: crisp square pixels, about 96 of them from head to toe, and fewer colours. |
| A character changes between poses | Keep the figure in the first cell exactly as it is and redraw the others to match it. |

## Opening prompt for the image model

Send this once, with `00-style.png`.

```text
I am modernizing a 1988 fantasy role-playing game and need new pixel art sprites. The attached image shows the game world the sprites will stand in. Use it for the colours and the amount of detail. The finished game will look like Octopath Traveler: flat pixel art characters standing in a 3D world seen from a tilted camera. Do not draw any scenery.

I will send you numbered sheets of the original 16-pixel sprites, one at a time. Redraw each sheet as detailed, polished pixel art.

Rules for every sheet:
- Keep exactly the same grid: the same number of columns and rows, with each figure in the same cell as in my sheet.
- Fill the whole background with flat pure magenta, #FF00FF. No scenery, ground, shadows, borders, grid lines, numbers or text.
- Leave a wide magenta gap around every figure. Nothing may touch a neighbour or the edge of the image.
- Do not use magenta or hot pink in the figures.
- Keep each figure's main colours, pose and direction, so a fan of the original would recognize it. Add the detail the original had no room for: faces, hands, cloth, fur, armour.
- Draw real pixel art: crisp square pixels, a limited palette, a thin dark outline, no blur and no soft gradients.
- Draw every figure straight on, at eye level, standing upright. Do not draw them from above, even where my sheet does. The figures will stand as flat cut-outs in a 3D world.
- Keep the shading soft and even, with light gently from above. The game adds its own strong light and shadows.
- Draw each figure as if on a grid about 96 pixels tall, then enlarge it to fill its cell. Use bold shapes and a clear silhouette, because it will also be shown smaller.
- Output one landscape image, 1536 x 1024 or larger, in the same proportions as my sheet.

Reply "ready" and wait for the first sheet.
```

## Sheet prompts

The originals are only 16 pixels across, so these descriptions are a best reading. If the person describes a figure differently, follow them.

### 01 Hero

Send with `sheets/01-hero.png`. Save as `returns/01-hero.png`.

```text
Sheet 01: the hero walking, 4 columns x 3 rows, 12 figures. It is the same man in every cell: red cap with a feather, lavender shirt, gold belt, red trousers, brown boots.
Row 1: seen from the side, facing right. Row 2: facing the viewer. Row 3: seen from behind.
Column 1: standing still. Columns 2, 3 and 4: three steps of a walk.
His size, face, clothes and colours must be identical in all 12. Keep his feet at the same height across each row.
```

### 02 Townsfolk

Send with `sheets/02-townsfolk.png`. Save as `returns/02-townsfolk.png`.

```text
Sheet 02: 3 columns x 2 rows, 6 separate figures.
Row 1: a town guard with a spear, in a teal tunic; a shopkeeper with golden hair, a red shirt and a white apron; a robed mage in blue and teal, holding up a staff with a green gem.
Row 2: a townsperson with golden hair, in a dark green cloak; the hero (red cap, lavender shirt, red trousers) fallen on hands and knees; a low heap of bones on the ground.
Draw the first four standing and facing the viewer.
```

### 03 Creatures: Sovan Priest, Gypsy Imp, Beggar, Troll

Send with `sheets/03-creatures-a.png`. Save as `returns/03-creatures-a.png`.

```text
Sheet 03: four creatures, 4 columns x 2 rows, 8 figures. Each column is one creature. Top row: calm. Bottom row: the same creature attacking. Both poses must clearly be the same creature at the same size.
1. A hooded priest in a deep blue robe, face hidden in shadow with red eyes. Attacking: both arms raised.
2. A horned, golden-brown imp with claws. Attacking: hunched and lunging, teeth bared.
3. A seated beggar in a blue hood and ragged red and orange robes, holding out a cup. Attacking: swinging an arm.
4. A huge, round-shouldered green troll with red eyes. Attacking: fists raised, roaring.
```

### 04 Creatures: Brawn Warrior, Wave Slapper, Mutant Carp, Hull Bore

Send with `sheets/04-creatures-b.png`. Save as `returns/04-creatures-b.png`.

```text
Sheet 04: four creatures, 4 columns x 2 rows, 8 figures. Each column is one creature. Top row: calm. Bottom row: the same creature attacking. Both poses must clearly be the same creature at the same size.
1. A knight in blue armour with a red shield and a sword. Attacking: turned sideways behind the shield.
2. A living wave, curled like a serpent, blue with white foam. Attacking: crashing down in spray.
3. A big golden carp, leaping. Attacking: turned toward us, with a huge round red mouth.
4. A coiled blue sea creature with a long orange drill for a nose. Attacking: drill thrust downward.
```

### 05 Creatures: Spincer, Mavin, Snooper Slink, Slasher Boar

Send with `sheets/05-creatures-c.png`. Save as `returns/05-creatures-c.png`.

```text
Sheet 05: four creatures, 4 columns x 2 rows, 8 figures. Each column is one creature. Top row: calm. Bottom row: the same creature attacking. Both poses must clearly be the same creature at the same size.
1. A red crab with heavy claws. Attacking: reared up, claws high.
2. A hunched brown ape-like brute with long arms. Attacking: upright, fists out, red eyes.
3. A blue lizard-like sneak with a green shell and bulging red and green eyes. Attacking: standing upright, tail curled.
4. A massive brown boar with white tusks. Attacking: head down, charging.
```

### 06 Creatures: Antisaur, Grub Snuffler, Vipod, Ramdart

Send with `sheets/06-creatures-d.png`. Save as `returns/06-creatures-d.png`.

```text
Sheet 06: four creatures, 4 columns x 2 rows, 8 figures. Each column is one creature. Top row: calm. Bottom row: the same creature attacking. Both poses must clearly be the same creature at the same size.
1. A small red-orange dinosaur with antennae like an ant. Attacking: reared up, claws spread.
2. A low brown mole-like animal with a long snout. Attacking: scuttling forward.
3. A blue-grey cobra with green eyes. Attacking: reared up, wide red mouth and white fangs.
4. A golden, long-necked animal on thin legs. Attacking: neck stretched forward to ram.
```

### 07 Creatures: Swine Swallow, Boll Rot, Tangler, Hornet Cloud

Send with `sheets/07-creatures-e.png`. Save as `returns/07-creatures-e.png`.

```text
Sheet 07: four creatures, 4 columns x 2 rows, 8 figures. Each column is one creature. Top row: calm. Bottom row: the same creature attacking. Both poses must clearly be the same creature at the same size.
1. A squat brown beast with eyes on stalks. Attacking: enormous toothy mouth open, long red tongue out.
2. A black and yellow rotting seed pod, glowing from inside. Attacking: the stalk whips over like a scorpion's tail.
3. A walking tangle of dark green vines with two red eyes. Attacking: vines lashing outward.
4. A dense swarm of yellow-green hornets. Attacking: the swarm bursts wider. Keep the swarm as one connected clump.
```

### 08 Creatures: Baboon, Ball Slime, Carrion Creeper, Jelly Nymph

Send with `sheets/08-creatures-f.png`. Save as `returns/08-creatures-f.png`.

```text
Sheet 08: four creatures, 4 columns x 2 rows, 8 figures. Each column is one creature. Top row: calm. Bottom row: the same creature attacking. Both poses must clearly be the same creature at the same size.
1. A brown baboon with a pale muzzle and red mouth, sitting. Attacking: arms raised high.
2. A lumpy ball of brown slime with green eyes. Attacking: rearing up in a tall wave with a red mouth.
3. A fat yellow caterpillar with a white and red head. Attacking: facing us, round mouth wide open.
4. An amber jelly spirit with long golden hair and blue eyes. Attacking: swelling taller, hair flaring.
```

### 09 Creatures: Giant Cockroach, Stink Worm, Hurler, Ice Urchin

Send with `sheets/09-creatures-g.png`. Save as `returns/09-creatures-g.png`.

```text
Sheet 09: four creatures, 4 columns x 2 rows, 8 figures. Each column is one creature. Top row: calm. Bottom row: the same creature attacking. Both poses must clearly be the same creature at the same size.
1. A red-orange giant cockroach with long feelers. Attacking: wings lifting, legs forward.
2. A segmented yellow and white worm. Attacking: front half reared up.
3. A thin white figure with long arms held over its head. Attacking: heaving a big brown boulder overhead.
4. A spiky ice-blue urchin with long thin spines and a red core. Attacking: spines shooting outward.
```

### 10 Creatures: Cloud Creeper, Spiker, Venom Ant, Constrictor

Send with `sheets/10-creatures-h.png`. Save as `returns/10-creatures-h.png`.

```text
Sheet 10: four creatures, 4 columns x 2 rows, 8 figures. Each column is one creature. Top row: calm. Bottom row: the same creature attacking. Both poses must clearly be the same creature at the same size.
1. An angry grey-white storm cloud with a face and red eyes. Attacking: a huge grin full of teeth.
2. A curled orange shelled creature with a spiked tail. Attacking: tail arched high over its body.
3. A giant red ant. Attacking: jaws open, front legs lifted.
4. A thick golden-brown snake in a coil. Attacking: neck raised to strike.
```

### 11 Mounts

Send with `sheets/11-mounts.png`. Save as `returns/11-mounts.png`.

```text
Sheet 11: three riding animals with no riders, 4 columns x 3 rows, 12 figures.
Row 1: a grey mule with a golden saddle blanket. Row 2: a chestnut pony with a red one. Row 3: a tan camel-like beast.
Columns 1 and 2: seen from the side, facing right, two steps of a walk. Column 3: facing the viewer. Column 4: seen from behind.
Each animal must stay the same size and colours across its row.
```

### 12 Boat and eagle

Send with `sheets/12-boat-and-eagle.png`. Save as `returns/12-boat-and-eagle.png`.

```text
Sheet 12: 4 columns x 2 rows, 8 figures.
Row 1: a small wooden sailing ship with a white sail and a red cross. Do not draw any water. Row 2: a huge golden-brown eagle in flight.
Columns 1 and 2: seen from the side, facing right, two moments of movement (sail filling, wings up then down). Column 3: coming toward the viewer. Column 4: going away.
Each must stay the same size and colours across its row.
```

### 14 Portraits (optional)

Send with `sheets/14-portraits.png`. Save as `returns/14-portraits.png`.

```text
Sheet 14: portraits of six shopkeepers, 3 columns x 2 rows, head and shoulders, facing the same way as in my sheet.
Row 1: a grinning man in a floppy red cap; a curly-haired man in a brown tunic; a man in a dark red velvet cap.
Row 2: a smiling man in a white and blue tunic; a man in a red and gold patterned headdress; a dark-haired man in black with a gold chain of office.
These are shown 144 pixels tall, so they can carry more detail than the other sheets.
```
