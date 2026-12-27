# The sleeve of The Book of the Ancients

The box of this book is a flat, square sleeve, like a record's, because that is how its 1987 publisher sold games. The player can turn it over, hold it close, and slide out a disk and a booklet. It stands beside Landor's box as one of the family.

To see it: `npm install`, `npm run sleeve`, then serve `web/` with any static server and open `sleeve.html`.

## Whose it is

- **Paul's:** the painting with its banner lettering (`sources/art/title/sleeve-front.jpg`), which the tool only reads and never changes; the publisher, Healthy Appreciation, and its mark; the manner of the box, which is Landor's.
- **From the original:** every name, number and place on it (see “Where the words come from”), the four pictures on the back, the museum on the booklet and the lion on the disk.
- **Invented:** the sleeve itself, its wear, the stickers, the words of the back, the booklet, the disk's label and its paper, the light.

## What is where

| File | What it is |
|---|---|
| `page/sleeve.ts` | the sleeve in the browser: its shape, its light, how it moves. `page/`, because `src/` is kept free of drawing |
| `page/sleeve-demo.ts`, `web/sleeve.html` | a page of its own, to look at it before the game's page exists |
| `web/sleeve.css` | where it hangs. `web/sleeve.js` is built; never edit it |
| `web/art/sleeve-*.webp` | the printed faces. `-form` files hold three grey pictures side by side: how the surface leans across, how it leans down, how much varnish is left |
| `tools/sleeve/faces.html` | everything printed or stuck on, laid out at 1024 dots for 8.75 inches |
| `tools/sleeve/make.py` | prints the faces and says what happened to each of them |
| `tools/sleeve/wear.py` | how card wears |
| `tools/sleeve/banner.py` | lifts the title banner off the painting, for the back and the disk |
| `tools/sleeve/stand_ins.py` | makes the four pictures on the back from the original's |
| `tools/sleeve/look.mjs` | takes pictures of the page in Chrome, turns and taps it |
| `sources/art/sleeve/` | the fonts (all under the SIL Open Font License), the banner, the stand-ins; `renders/` has pictures for Paul |

## Printing it again

    npm run sleeve:faces                                   # all of it, about a minute
    npm run sleeve:faces -- back                           # one or more by name: front back edges disk diskback envelope booklet
    npm run sleeve:faces -- --painting FILE                # another copy of the painting: square, any size. Print all, because the banner is on the disk too
    npm run sleeve:faces -- front --size 4096              # printed finer than 2048 dots
    python3 tools/sleeve/stand_ins.py                      # only if the stand-ins are to be made again

Needs Python 3 with numpy, scipy, pillow and opencv, and Google Chrome. The wear comes from fixed seeds, so the same sources give the same files. Chrome sometimes takes its picture before it has finished painting, so the tool asks until two pictures agree.

The painting is shown whole but for the foot of it: the publisher's band covers the lowest 8 per cent (skulls and small treasure).

## How it is made

- **The object.** 8.75 inches square and an eighth of an inch thick, which is what a museum's record of a real sleeve of this kind gives. Two sheets are glued at head and foot and folded at the spine, with a disk between them. The open side is on the right, and there one sees both cut edges, the dark between them and the booklet. The front's top right corner has lifted a little and stays so.
- **The wear has causes.** The spine has rubbed in one thin line. The middle of the open side is worn by thumbs, the foot by shelves, the head hardly at all. One corner has had the worst of it. The disk has pushed through as a broad, shallow swell, dull along its crest and bare at two corners. The hinge has one long soft bend that only the light finds.
- **The light** is Landor's: a narrow warm streak with a bright heart and a thin one beside it, worked out from where each spot would mirror to. Dents bend it and scuffs break it. The ink stays dark everywhere else, because Paul found faded ink dusty.
- **The price sticker's corner** is a real piece of paper that has rolled over and throws a shadow.
- **What moves.** A tap or “Turn over” turns it; a drag turns it by hand. “Look closer”, or the wheel, brings it to the eye, and a drag then moves it about; on a phone the back opens at its first column. “Slide out the disk” brings out the disk in its paper and then the booklet; a tap picks either up. With less motion asked for, nothing drifts and everything changes at once. Without WebGL the flat sleeve stays and still turns over.

## For the game's page

    const sleeve = new Sleeve({ calm: false, taken: startTheGame, changed: updateButtons }, document.querySelector('#shelf .front'));
    document.body.prepend(sleeve.air); sleeve.show();     // flip(), pull(), closer(), leave(then)

`taken` is called when the player taps the disk. `sleeve.disk` is the disk alone, without its paper, for a room with a drive in it.

## To move to `shared/` when the shelf is built

From here and from Landor's `src/box.ts`, which do the same things apart: hanging, leaning, turning and letting go; the streak of light; the drawing layer and what happens when WebGL fails; the publisher's mark; the layout of the back; the grey card. `wear.py` and `look.mjs` could print and photograph all four boxes.

## The words of the back, for Paul's copy edit

They live in `tools/sleeve/faces.html`; print `back` after a change.

> **One peasant. Two green coins. Four jewels.**
>
> You are only a poor peasant on the world of Tarmalon, and until today you had never seen a dead man. This one is clutching a leather scroll. You take it, snap the gold band from his wrist round your own, scoop up two green coins and hurry on. A few steps later you are at the door of a museum that was never there before.
>
> Every display case in the Galactic Museum is a doorway. Drop in a coin and step through: to a walled town, a pirate’s lair, the back of a winged horse, and a dungeon nobody has yet left alive. The scroll is the evil Wizards’ Compendium. It cannot be destroyed. You will have to be cleverer than that. Please do not feed the natives.

Captions: The Galactic Museum. Bring your own coins. / Thornberry. The rich live on the left of the wall. / A Blue Lion, at home and not expecting visitors. / Flip-Flop at the Den o’ Delight in Cobbleton.

- Twelve towns, one castle, one fortress and 24 levels of dungeon
- 32 creatures above the ground and twelve worse ones below it
- Blackjack, Flip-Flop and Stones of Wisdom, all for real gold
- One Pegasus, slightly frozen

At a glance: Level, Peasant. Playing time, Until the museum shuts. Players, One. Type, Fantasy role-playing.

System requirements: A web browser. Colour monitor recommended. Saves as you play. **Screens shown: Commodore 64, 1987. Your web browser will vary.**

Foot: © 2026 Healthy Appreciation. Product no. HA-1987. Based on Legacy of the Ancients (1987).

On the front: For your web browser. 5¼″ disk. Colour monitor. One player. / Discount Spells, Alanville, ~~63~~ 31 gold / Honest Abe’s, Cobbleton, Bought back.
On the disk: OBSIDIAN CODE-DISK, HA-1987. LOAD "ANCIENTS",8,1. Keep away from magnets, magicians and moisture.
On the booklet: A visitor’s guide. The Galactic Museum. Tarmalon. Use standard coins to view exhibits. Please do not give away coins, or feed the Tarmalon natives. Have a nice day!

### Where the words come from

| On the sleeve | In `data/` |
|---|---|
| Discount Spells, Alanville | the magic shop: `maps/towns/alanville.json`, `shops` |
| 31 and 63 gold | what a magic flame and a firebolt cost there: `tables/towns.json`, ALANVILLE |
| Honest Abe’s, Cobbleton | the buy-back shop: `maps/towns/cobbleton.json` |
| the peasant, the dead man, the scroll, the band, two green coins, the museum in the mist | `text/programs.json`, 116:5010 to 116:5330 |
| every display is a doorway | 117:2005, 2006 |
| a town, a lair, Pegasus, a dungeon nobody left alive | the exhibits: `text/messages.json`, 39, 42, 53, 55 |
| it cannot be destroyed; the obsidian code-disk | message 57 |
| do not feed the natives; the booklet's text | message 56 |
| four jewels | message 73; 174:350 |
| the rich, the poor and the wall | message 39. The left side is the rich one by what stands there: the bank, the mint and the gaol |
| the Den o’ Delight and its Flip-Flop | `maps/towns/cobbleton.json`; `tables/towns.json` |
| 24 levels, 32 and twelve creatures | `maps/dungeon-1` to `3`; `tables/creatures.json`, `dungeon-creatures.json` |
| slightly frozen | message 54 |

## To be replaced

The four pictures on the back are the original's, softened like photographs of a monitor: `back-museum.png`, `back-town.png`, `back-lion.png` and `back-flip-flop.png` in `sources/art/sleeve/`. Put a picture of the new game under the same name (4 wide by 3 high, 640 dots or more across), print `back`, and change the sentence “Screens shown” to Landor's (“Screens shown: your web browser. Commodore 64 version may vary.”). The booklet's museum (`booklet-museum.png`) and the disk's lion (`disk-lion.png`) are the original's as well, and could stay.

## For Paul

1. **The words above.** All are a draft.
2. **“Saves as you play”** is a promise about a game that is not finished. Recommended: keep it, since the collection's saves work that way, and take it off if this book turns out otherwise.
3. **The makers' names.** The original's credits say “by John & Charles Dougherty” (131:311). Recommended: add a line to the foot of both backs, “Based on Legacy of the Ancients (1987) by John and Charles Dougherty”, because this is a gift to their children. It is not there now, because Landor's box does not have it and the line is yours.
4. **How worn?** It is worn a little more than Landor's box, on purpose: sleeves had no sides to protect them. Recommended: leave it. `edges(...)` in `make.py` is the place to change it.
5. **The band over the foot of the painting.** It covers skulls and small treasure. Recommended: keep it, because it is what makes the boxes one family. If you ever paint a version with a little more room below, it will cover nothing.
6. **Landor's bar code** ends in 5. By the rule for such codes, 0 01988 00200 ends in 0. This sleeve's ends rightly in 1. Landor was not touched. Recommended: put it right the next time that box is printed.
7. **A larger painting.** The front is printed at 2048 dots from 1408, so it is a little soft held close. A larger copy can go straight in.

## What a critic said, and what was not followed

A fresh reviewer ranked twenty faults in the first finished version; the second version answers them. Three were followed only in part. The story on the back was made smaller and tighter, but not as small as real print of 1987, because it is read on phones and Landor's type was made large for that reason. Its pictures are larger, but only as far as four in a row allow. And the publisher's own typefaces stay as they are on Landor's box; only the shops got their own.
The pinkish smear on the arch, to the left, is in the painting and was left alone.
