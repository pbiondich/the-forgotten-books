# Questron II cast, batch 1: Mesron and the main characters

You are the artist. Make the three pictures below and save them in `returns/`. This is a private prototype that modernizes a 1988 fantasy role-playing game. Characters stand in a 3D world as pixel art figures. When someone speaks, a large painted portrait of them appears beside their words.

You need an image model that accepts pictures as input. If you can't generate images, say so. Don't draw with code instead.

## References

- `painting-style.jpg`: the game's title painting. All **portraits** (15 and 17) must look painted by the same hand.
- `figure-style.png`: finished figures already in the game. All **figures** (16) must match it exactly in pixel size, outline, shading and proportions.
- `mesron-original.png`: Mesron as the 1988 game drew him. Left, his face as a vision. Right, Mesron in orange-red, with Morle beside him in blue and green.
- `mantor-original.png`: Mantor, the villain, lurking at the edge of the 1988 title screen.

## Order

1. Make **15** first and show it to the person. Mesron sets the style for every other portrait.
2. Then **17**, sending the finished 15 along as a reference so that they match.
3. Then **16**, sending 15 and 17 along so that each figure is clearly the same person as the portrait.

## 15 Mesron, portrait

Send with `painting-style.jpg` and `mesron-original.png`. Save as `returns/15-mesron.png`.

```text
Paint one square character portrait, 1024 x 1024 or larger, for a fantasy role-playing game. Use the first image for the painting style only: a classic 1980s fantasy box cover, rich oil colours, dramatic light, fine detail. The second image shows the character as he was drawn in 1988. Keep him recognizable.

This is Mesron, a great and ancient wizard who appears as a vision among the stars. Head and shoulders, facing the viewer. He wears a tall, tapering red-orange hat with gold seams, and on its front a single open green eye in a gold setting. Weathered, sun-browned face, deep-set eyes under heavy white brows, stern but kind. A huge white beard and wild white hair. An orange-red robe with a wide collar edged in gold braid. The lower end of his beard dissolves into drifting starlight, with small red, gold and white stars.

Background: a dark midnight blue night sky with faint stars, darker toward the edges. The whole hat and the top of the shoulders must be inside the picture, with a little space around them. No frame, no border, no text, no logo.
```

## 17 Main characters, portraits

Send with `painting-style.jpg`, the finished `15-mesron.png`, `mesron-original.png` and `mantor-original.png`. Save as `returns/17-portraits-main.png`.

```text
Paint six square character portraits on one sheet, 1536 x 1024 or larger, 3 columns x 2 rows. Each portrait is its own square panel with its own dark background. Separate the panels from each other and from the edge of the image with a straight band of flat pure magenta, #FF00FF, about 40 pixels wide. No frames, text or numbers.

Use exactly the painting style, light and level of detail of the finished Mesron portrait. In every panel: one person, head and shoulders, filling the panel to the same degree, facing the viewer or turned slightly. The whole head and any hat or crown must be inside the panel. The six must be easy to tell apart at a glance.

Row 1:
1. Morle the Magician, the hero's helper, who lives in a tomb. A lean, wizened old man with a lined, kindly face, short pale blond hair going white, and a trimmed faded red beard. Flowing deep blue robes and a green shawl edged in gold. Background: a stone crypt in blue candlelight.
2. Elfron the Beguiler, who sells lessons in charm. A stout, middle-aged man with a wide, sly smile showing gold-capped teeth, oiled dark curls, a rosy face, one raised eyebrow. Rich crimson velvet with gold trim and rings. Background: a dim, luxurious red chamber.
3. The keeper of the Hall of Maps. An elderly woman scholar with silver hair pinned up, small round spectacles, a sharp and curious look, ink on her fingers. Brown and dark red robes, a rolled map under one arm. Background: dark shelves of scrolls.

Row 2:
4. King Kelfar, proud ruler of the second land. A powerful man of sixty with a heavy gold crown, a grey-streaked brown beard and a hard, measuring stare. Royal blue and silver robes with a fur collar. He must not look like Mesron. Background: a dark throne room, blue-green banners.
5. Simon the Stooge, the king's slow-witted, good-hearted jester. A round, young face, a gap-toothed, unsure smile, vacant friendly eyes. A floppy purple and blue fool's cap with small gold bells. Background: a plain, dark castle corridor.
6. Mantor, the evil sorcerer. A gaunt, dark, burnt-looking face deep in a black hood, with glowing orange eyes, and one long clawed hand raised. Lit from below by dull red light. Background: near-black with embers.
```

## 16 Main characters, figures

Send with `figure-style.png` first, then the finished 15 and 17. Save as `returns/16-figures-main.png`.

```text
Draw six pixel art characters on one sheet, 1536 x 1024 or larger, 3 columns x 2 rows, one figure in the centre of each cell. The first image shows finished figures from the same game. Match it exactly: the same size of pixels, the same large-headed proportions, thin dark outline, soft even shading and simple faces. The other images show who these people are. Keep each one's face, hair, clothes and colours.

Rules:
- The whole background is flat pure magenta, #FF00FF. No scenery, ground, shadows, grid lines, numbers or text.
- A wide magenta gap around every figure. Nothing touches a neighbour or the edge.
- No magenta or hot pink in the figures.
- Real pixel art: crisp square pixels, a limited palette, no blur, no gradients. Each figure is about 96 pixels tall, enlarged to fill its cell.
- Full body, straight on at eye level, standing upright, facing the viewer. All feet at the same height across a row.

Row 1:
1. Mesron standing calmly, hands folded. Tall red-orange hat with a green eye, huge white beard, floor-length orange-red robe with a gold-edged collar.
2. Mesron again, exactly the same face, clothes, size and colours, with both arms spread wide in welcome.
3. Morle: pale blond hair, faded red beard, blue robes, green shawl with a gold edge, a wooden staff.

Row 2:
4. Elfron: stout, dark curls, crimson velvet with gold trim, one hand on his belly, smiling.
5. King Kelfar: gold crown, grey-streaked brown beard, royal blue and silver robes with a fur collar, one fist on his hip.
6. Mantor: tall and thin in a tattered black hooded robe with dark red lining, glowing orange eyes, clawed hands raised.
```

## Before you hand back

- [ ] 15 is one square picture. 17 has six panels with flat magenta bands between them. 16 has six figures on flat magenta.
- [ ] No text, frames or shadows on the magenta.
- [ ] In 16, both Mesrons are clearly the same man at the same size.
- [ ] Full-size images from the model, as PNG if possible. Don't shrink them, cut them up or make the background transparent.
