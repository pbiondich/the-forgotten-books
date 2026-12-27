"""Makes the sheets in sources/art/packets/ from the original's own pictures. Nothing is drawn here.

    python3 books/legacy/tools/make_art_packets.py            writes every sheet
    python3 books/legacy/tools/make_art_packets.py 05 12      writes only those packets
    python3 books/legacy/tools/make_art_packets.py --check    makes them in memory and compares, dot for dot

Every packet gets two pictures of the same grid:
    sheet.png     to read: each object with its number and name, creatures on their original dark cards
    upload.png    to send to the image model: the same objects, no words, on flat magenta
Packets of paintings, and packet 00, also get one upload-NN.png for each painting, to be sent singly.

Needs Python 3.10 or later and Pillow. The labels are set in the game's own letters, so no font is needed.
The words that go with each sheet are in prompts.md beside it and are written by hand.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw

BOOK = Path(__file__).resolve().parent.parent
PICTURES = BOOK / "data" / "pictures"
PACKETS = BOOK / "sources" / "art" / "packets"
LANDOR = BOOK.parent / "landor" / "sources" / "art"
SLEEVE = BOOK / "sources" / "art" / "title" / "sleeve-front.jpg"

INDEX = json.loads((PICTURES / "index.json").read_text("utf8"))
ART = {a["id"]: a for a in INDEX["art"]}
RGB = [tuple(int(c["rgb"][i:i + 2], 16) for i in (1, 3, 5)) for c in INDEX["palette"]]

MAGENTA = (255, 0, 255)          # the ground the family's tools cut away
PAPER = (191, 186, 176)          # the ground of the labelled sheets
BAND = (240, 236, 226)
INK = (32, 28, 36)


# ---- the original's pictures ----------------------------------------------------------------------------------------

def original(ident: str, frame: int | None = None) -> Image.Image:
    """One picture at its real size, see-through where the original has nothing."""
    art = ART[ident]
    if ident == "stadium-moving-things":                                 # these differ in size; the sheet has them in equal cells
        sheet = Image.open(PICTURES / "sheets" / "stadium.png").convert("RGBA")
        cell = sheet.crop((24 * (frame % 9), 21 * (frame // 9), 24 * (frame % 9) + 24, 21 * (frame // 9) + 21))
        return cell.crop(cell.getchannel("A").getbbox())
    scale = art["large"]["scale"]
    image = Image.open(PICTURES / art["large"]["file"]).convert("RGBA")
    image = image.resize((image.width // scale, image.height // scale), Image.Resampling.NEAREST)
    if art.get("frames"):
        gap = (image.width - art["width"] * art["frames"]) // max(1, art["frames"] - 1)
        x = (frame or 0) * (art["width"] + gap)
        image = image.crop((x, 0, x + art["width"], art["height"]))
    return image


def cut_out(image: Image.Image, ground: int) -> Image.Image:
    """Takes away the colour that surrounds a thing, from the edge inwards. Enclosed patches of it stay."""
    image = image.copy()
    width, height = image.size
    dots = image.load()
    gone = lambda x, y: dots[x, y][3] == 0 or dots[x, y][:3] == RGB[ground]
    todo = [(x, y) for x in range(width) for y in (0, height - 1)] + [(x, y) for y in range(height) for x in (0, width - 1)]
    seen = set()
    while todo:
        x, y = todo.pop()
        if (x, y) in seen or not (0 <= x < width and 0 <= y < height) or not gone(x, y):
            continue
        seen.add((x, y))
        dots[x, y] = (0, 0, 0, 0)
        todo += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    return image


def place(name: str, x: int, y: int, columns: int, rows: int) -> Image.Image:
    """A window of a map, in cells."""
    image = Image.open(PICTURES / "places" / f"{name}.png").convert("RGBA")
    return image.crop((8 * x, 8 * y, 8 * (x + columns), 8 * (y + rows)))


def enlarged(image: Image.Image, scale: int) -> Image.Image:
    return image.resize((image.width * scale, image.height * scale), Image.Resampling.NEAREST)


# ---- letters --------------------------------------------------------------------------------------------------------

LETTERS = Image.open(PICTURES / "sheets" / "letters.png").convert("RGBA")


def words(text: str, scale: int, ink=INK) -> Image.Image:
    """A line in the original's own capitals."""
    out = Image.new("RGBA", (8 * scale * max(1, len(text)), 8 * scale), (0, 0, 0, 0))
    for i, letter in enumerate(text.upper().replace("’", "'")):
        code = ord(letter) - 64 if "A" <= letter <= "Z" else ord(letter)
        assert 0 < code < 64, f"the original has no letter for {letter!r}"
        glyph = LETTERS.crop((8 * (code % 16), 8 * (code // 16), 8 * (code % 16) + 8, 8 * (code // 16) + 8))
        lit = glyph.convert("RGB").convert("L").point(lambda v: 255 if v > 127 else 0)
        lit = ImageChops.multiply(lit, glyph.getchannel("A"))
        glyph = Image.new("RGBA", (8, 8), ink + (0,))
        glyph.putalpha(lit)
        out.alpha_composite(enlarged(glyph, scale), (8 * scale * i, 0))
    return out


def wrapped(text: str, most: int) -> list[str]:
    lines = [""]
    for word in text.split():
        if lines[-1] and len(lines[-1]) + 1 + len(word) > most:
            lines.append("")
        lines[-1] = f"{lines[-1]} {word}".strip()
    return lines


# ---- a packet -------------------------------------------------------------------------------------------------------

class Thing:
    """One numbered object: its label, how it is read (with card or floor) and how it is sent (cut out)."""

    def __init__(self, label: str, ident: str, frame: int | None = None, ground: int | None = None, crop=None, trim: bool = False):
        self.label = label
        self.read = original(ident, frame)
        if crop:
            self.read = self.read.crop(crop)
        card = ART[ident].get("card")
        if card and ident != "creature-26-neural-cloud":                  # there the light patch is the creature itself
            ground = card["colour"]
        self.send = self.read if ground is None else cut_out(self.read, ground)
        if trim:                                                       # no more floor than one dot round the thing
            left, top, right, bottom = self.send.getchannel("A").getbbox()
            box = max(0, left - 1), max(0, top - 1), min(self.send.width, right + 1), min(self.send.height, bottom + 1)
            self.read, self.send = self.read.crop(box), self.send.crop(box)


def grid(things: list[Thing], columns: int, width: int, height: int, fill=(0.74, 0.8), each: bool = False):
    """The two sheets of a packet of figures or objects, feet on one line in each row.

    One scale for all, so that sizes can be compared; or, with each=True, every object as large as its cell allows."""
    rows = -(-len(things) // columns)
    cell_w, cell_h = width // columns, height // rows
    fits = [max(1, int(min(fill[0] * cell_w / t.read.width, fill[1] * cell_h / t.read.height))) for t in things]
    scales = fits if each else [min(fits)] * len(things)
    size = 2 if cell_w >= 300 else 1.5
    size = int(size) or 1
    room = cell_w // (8 * size) - 2
    lines = max(len(wrapped(f"{i + 1} {t.label}", room)) for i, t in enumerate(things))
    band = 8 * size * lines + 6 * (lines - 1) + 24

    send = Image.new("RGB", (width, height), MAGENTA)
    read = Image.new("RGB", (width, rows * (cell_h + band)), PAPER)
    for i, thing in enumerate(things):
        column, row = i % columns, i // columns
        for sheet, image, top in ((send, thing.send, row * cell_h), (read, thing.read, row * (cell_h + band))):
            tallest = max(t.read.height * s for t, s in list(zip(things, scales))[row * columns:(row + 1) * columns])
            big = enlarged(image, scales[i])
            x = column * cell_w + (cell_w - big.width) // 2
            y = top + (cell_h - tallest) // 2 + tallest - big.height
            sheet.paste(big, (x, y), big)
        label(read, wrapped(f"{i + 1} {thing.label}", room), column * cell_w, row * (cell_h + band) + cell_h, cell_w, band, size)
    return {"sheet": read, "upload": send}


def label(sheet: Image.Image, lines: list[str], x: int, y: int, width: int, height: int, size: int) -> None:
    ImageDraw.Draw(sheet).rectangle((x + 2, y, x + width - 3, y + height - 4), fill=BAND)
    for n, line in enumerate(lines):
        text = words(line, size)
        sheet.paste(text, (x + (width - text.width) // 2, y + 11 + n * (8 * size + 6)), text)


def panels(things: list[Thing], columns: int, scale: int, gap: int = 24, single: int = 12):
    """A packet of paintings: a sheet to read, a sheet of all, and each one large, to be sent by itself."""
    wide, high = max(t.read.width for t in things) * scale, max(t.read.height for t in things) * scale
    rows = -(-len(things) // columns)
    size = 2
    room = wide // (8 * size)
    band = 8 * size * max(len(wrapped(f"{i + 1} {t.label}", room)) for i, t in enumerate(things)) + 34
    read = Image.new("RGB", (columns * (wide + gap) + gap, rows * (high + band + gap) + gap), PAPER)
    send = Image.new("RGB", (columns * (wide + gap) + gap, rows * (high + gap) + gap), MAGENTA)
    out = {"sheet": read, "upload": send}
    for i, thing in enumerate(things):
        x = gap + (i % columns) * (wide + gap)
        big = enlarged(thing.read, min(wide // thing.read.width, high // thing.read.height)).convert("RGBA")
        solid = Image.new("RGB", big.size)
        solid.paste(big, (0, 0), big)
        off = (wide - big.width) // 2, (high - big.height) // 2
        send.paste(solid, (x + off[0], gap + (i // columns) * (high + gap) + off[1]))
        top = gap + (i // columns) * (high + band + gap)
        read.paste(solid, (x + off[0], top + off[1]))
        label(read, wrapped(f"{i + 1} {thing.label}", room), x - 2, top + high, wide + 5, band, size)
        alone = enlarged(thing.read, min(single, 1600 // thing.read.width))
        page = Image.new("RGB", alone.size)
        page.paste(alone, (0, 0), alone)
        out[f"upload-{i + 1:02}"] = page
    return out


# ---- the packets ----------------------------------------------------------------------------------------------------

def walking(who: str, name: str):
    """Side, front, back; standing and three steps. The original has one shape for coming and going."""
    side = [10, 6, 7, 8]
    front = [0, 1, 0, 2]
    steps = ["standing", "step 1", "step 2", "step 3"]
    return grid(
        [Thing(f"side, {s}", who, f) for s, f in zip(steps, side)]
        + [Thing(f"front, {s}", who, f) for s, f in zip(steps, front)]
        + [Thing(f"back, {s}", who, f) for s, f in zip(steps, front)],
        4, 1536, 1024)


def creatures(*idents: str):
    return grid([Thing(ART[i]["name"], i) for i in idents], 4, 1536, 1024)


def dungeon(first: int, last: int):
    things = [Thing(a["name"], a["id"], 0) for a in ART.values() if a["group"] == "dungeon-creatures" and first <= int(a["id"].split("-")[2]) <= last]
    return grid(things, 3, 1536, 1152, fill=(0.8, 0.84))


def style():
    """Packet 00: what the family looks like, what this book looked like in 1987, and its colours."""
    width, gap = 2016, 24
    column = (width - 3 * gap) // 2

    def fit(image: Image.Image, w: int, h: int, smooth: bool) -> Image.Image:
        image = image.convert("RGB")
        ratio = max(w / image.width, h / image.height)
        image = image.resize((round(image.width * ratio), round(image.height * ratio)), Image.Resampling.LANCZOS if smooth else Image.Resampling.NEAREST)
        x, y = (image.width - w) // 2, (image.height - h) // 2
        return image.crop((x, y, x + w, y + h))

    def flat(image: Image.Image) -> Image.Image:
        page = Image.new("RGB", image.size, RGB[0])
        page.paste(image, (0, 0), image)
        return page

    half = (column - gap) // 2
    folk = Image.open(LANDOR / "returns" / "02-townsfolk.png")
    beasts = Image.open(LANDOR / "returns" / "31-creatures-realm-a.png")
    left = [
        ("THE FAMILY: LANDOR'S LAND", [fit(Image.open(LANDOR / "sheets" / "00-style.png"), column, 560, True)]),
        ("THE FAMILY: HOW LANDOR'S FIGURES ARE DRAWN", [fit(folk, half, 330, True), fit(beasts, half, 330, True)]),
        ("THIS BOOK'S LIGHT AND DEPTH: THE SLEEVE", [fit(Image.open(SLEEVE).crop((180, 200, 1230, 900)), column, 646, True)]),
    ]
    whole = lambda ident: flat(original(ident))
    right = [
        ("1987: THE MUSEUM INSIDE", [fit(whole("museum-corridor"), half, 384, False), fit(whole("museum-long-corridor"), half, 384, False)]),
        ("1987: THE MUSEUM OUTSIDE, AND A TOWN", [fit(whole("title"), half, 360, False), fit(flat(place("cobbleton", 27, 0, 30, 22)), half, 360, False)]),
        ("1987: THE CASTLE, AND THE WARLORD'S FORTRESS", [fit(flat(place("castle-1", 25, 58, 30, 22)), half, 360, False), fit(flat(place("fortress-1", 60, 6, 30, 22)), half, 360, False)]),
        ("1987: CREATURES, IN THE DUNGEON AND IN THE OPEN", [
            fit(whole("corridor-with-things"), half, 368, False),
            cards(half, 368)]),
    ]

    def column_height(blocks, band):
        return sum(max(i.height for i in images) + band + gap for _, images in blocks)

    swatches = [(2, (110, 26, 22)), (8, (201, 112, 62)), (7, (232, 200, 104)), (1, (244, 238, 224)), (3, (176, 226, 218)), (4, (172, 84, 168)),
                (6, (26, 38, 122)), (14, (44, 120, 190)), (5, (38, 146, 78)), (9, (96, 62, 34)), (10, (196, 98, 86)), (12, (118, 116, 118)), (11, (48, 46, 54))]
    out = {}
    for key, band in (("sheet", 40), ("upload", 0)):
        palette = 150 + band + 2 * gap
        height = gap + max(column_height(left, band), column_height(right, band)) + palette
        page = Image.new("RGB", (width, height), BAND if band else (128, 128, 128))
        for n, blocks in enumerate((left, right)):
            x, y = gap + n * (column + gap), gap
            for text, images in blocks:
                if band:
                    line = words(text, 2)
                    page.paste(line, (x, y + 10), line)
                    y += band
                across = x
                for image in images:
                    page.paste(image, (across, y))
                    across += image.width + gap
                y += max(i.height for i in images) + gap
        y = height - palette + gap
        if band:
            line = words("THE MACHINE'S COLOURS ABOVE, THE PAINT FOR THIS BOOK BELOW", 2)
            page.paste(line, (gap, y + 10), line)
            y += band
        each = (width - 2 * gap) // len(swatches)
        for n, (number, paint) in enumerate(swatches):
            page.paste(RGB[number], (gap + n * each, y, gap + (n + 1) * each - 6, y + 56))
            page.paste(paint, (gap + n * each, y + 62, gap + (n + 1) * each - 6, y + 150))
        out[key] = page
    for name, image, scale in (
        ("museum", original("museum-corridor"), 8), ("town", place("cobbleton", 29, 0, 25, 17), 7),
        ("land", place("tarmalon", 102, 34, 24, 16), 8), ("castle", place("castle-1", 29, 62, 25, 17), 7),
    ):
        out[f"upload-{name}"] = flat(enlarged(image, scale))
    return out


def cards(width: int, height: int) -> Image.Image:
    """Four creatures on their original cards."""
    page = Image.new("RGB", (width, height), PAPER)
    for n, ident in enumerate(("creature-12-scorpod", "creature-26-neural-cloud", "creature-18-blistopod", "creature-10-giant-mantray")):
        big = enlarged(original(ident), 8)
        x = (n % 2) * width // 2 + (width // 2 - big.width) // 2
        y = (n // 2) * height // 2 + (height // 2 - big.height) // 2
        page.paste(big, (x, y), big)
    return page


KEEPERS = ["food seller", "weapon seller", "magic seller", "healer", "fortune teller", "schoolmaster", "card dealer", "jailer"]

SHEETS = {
    "00-style": style,
    "01-hero": lambda: walking("hero", "hero"),
    "02-exhibits-first-visit": lambda: panels([
        Thing("Welcome", "exhibit-15-welcome", 0), Thing("Information: the caretaker", "exhibit-14-information", 0),
        Thing("Weaponry: the stone knife", "exhibit-01-weaponry"), Thing("Weaponry: the Staff of Sacrifice", "exhibit-01-weaponry-second"),
        Thing("Thornberry", "exhibit-02-thornberry", 0), Thing("A fountain", "exhibit-03-a-fountain", 0)], 2, 6),
    "03-guard": lambda: walking("guard", "guard"),
    "04-people": lambda: grid(
        [Thing(k, "merchant", ground=0) for k in KEEPERS]
        + [Thing("Casandra", "casandra-figure", ground=12), Thing("sick nobleman", "sick-nobleman", ground=12),
           Thing("wizard of potions", "potion-wizard", ground=12), Thing("the Warlord", "warlord", 0)], 4, 1536, 1152),
    "05-creatures-road": lambda: creatures("creature-00-pixie", "creature-01-strider", "creature-02-farmer", "creature-03-eaton-warrior",
                                           "creature-04-bandit", "creature-05-shadow-wisp", "creature-06-huggyn", "creature-11-wind-stalker"),
    "06-creatures-grass-and-forest": lambda: creatures("creature-12-scorpod", "creature-13-bone-dweller", "creature-14-practon-piercer", "creature-15-carrion-mangler",
                                                       "creature-16-ventro-flailer", "creature-17-stinging-rakish", "creature-18-blistopod", "creature-19-pit-striker"),
    "07-creatures-swamp-and-desert": lambda: creatures("creature-20-slash-nettle", "creature-21-venom-floater", "creature-22-pulp-crawler", "creature-23-thrust-creeper",
                                                       "creature-24-slime-weird", "creature-25-scrabbler", "creature-26-neural-cloud", "creature-27-churler"),
    "08-creatures-sea-and-mountains": lambda: creatures("creature-07-sprayfish", "creature-08-wave-skimmer", "creature-09-sea-swallow", "creature-10-giant-mantray",
                                                        "creature-28-rock-beetle", "creature-29-mammoth-screecher", "creature-30-mime-ghoul", "creature-31-maston-leaper"),
    "09-raft-and-pegasus": lambda: grid(
        [Thing(f"raft, sail {n}", "raft-sailing", f) for n, f in (("slack", 3), ("filling", 4), ("full", 5))]
        + [Thing(f"raft waiting, flag {n + 1}", "raft-empty", n) for n in range(3)]
        + [Thing(f"Pegasus, wings {n}", "pegasus-flying", f) for n, f in (("up", 3), ("level", 4), ("down", 5))], 3, 1536, 1152),
    "10-dungeon-upper": lambda: dungeon(0, 5),
    "11-dungeon-lower": lambda: dungeon(6, 11),
    "12-exhibits-with-coins": lambda: panels([
        Thing("Herb of life", "exhibit-04-herb-of-life"), Thing("Pirate treasure", "exhibit-05-pirate-treasure"),
        Thing("Native currency", "exhibit-06-native-currency"), Thing("Stones of Wisdom", "exhibit-07-stones-of-wisdom"),
        Thing("A tapestry", "exhibit-08-a-tapestry"), Thing("The test", "exhibit-09-the-test")], 2, 6),
    "13-exhibits-inner-museum": lambda: panels([
        Thing("Lost displays", "exhibit-10-lost-displays"), Thing("The guardian", "exhibit-11-the-guardian", 0),
        Thing("Four jewels", "exhibit-12-four-jewels"), Thing("Pegasus", "exhibit-13-pegasus"),
        Thing("Ancient artifact, empty", "exhibit-00-ancient-artifact"), Thing("Ancient artifact, at the end", "exhibit-00-ancient-artifact-second", 0)], 2, 6),
    "14-castle-curiosities": lambda: grid([
        Thing("stuffed head, dark", "stuffed-head-dark", ground=12), Thing("stuffed head, yellow", "stuffed-head-yellow", ground=12),
        Thing("stuffed head, pale", "stuffed-head-pale", ground=12), Thing("stuffed head, green", "stuffed-head-green", ground=12),
        Thing("stuffed head, white", "stuffed-head-horned", ground=12), Thing("the great pale head", "wall-thing-pale", ground=12),
        Thing("strange plant", "strange-plant"), Thing("Compendium on its stand", "compendium", ground=12)], 4, 1536, 1024, fill=(0.7, 0.6), each=True),
    "15-games": lambda: grid([
        Thing("card: hidden", "card-hidden"), Thing("card: ace", "card-01"), Thing("card: ten", "card-10"),
        Thing("stone: hidden", "die", 0, ground=0), Thing("stone: five", "die", 5, ground=0),
        Thing("bumper right", "flip-flop-bumper", 0, ground=11, crop=(4, 0, 18, 8)), Thing("bumper left", "flip-flop-bumper", 1, ground=11, crop=(4, 0, 18, 8)),
        Thing("ball", "flip-flop-ball"),
        Thing("bucket, white", "flip-flop-board", crop=(72, 131, 92, 144)), Thing("bucket, red", "flip-flop-board", crop=(92, 131, 112, 144))], 5, 1920, 1024, fill=(0.62, 0.55), each=True),
    "16-stadium": lambda: grid(
        [Thing(f"shield, {way}", "stadium-figure-armor", f, ground=0, trim=True) for f, way in enumerate(("from behind", "facing right", "facing us", "facing left"))]
        + [Thing(f"bow, {way}", "stadium-figure-weapon", f, ground=0, trim=True) for f, way in enumerate(("from behind", "facing right", "facing us", "facing left"))]
        + [Thing("firebolt, to the right, 1", "stadium-moving-things", 14), Thing("firebolt, to the right, 2", "stadium-moving-things", 16),
           Thing("firebolt, towards us, 1", "stadium-moving-things", 2), Thing("firebolt, towards us, 2", "stadium-moving-things", 3)], 4, 1536, 1152, fill=(0.6, 0.6)),
    "17-title-and-ending": lambda: panels([
        Thing("Title: the museum", "title"), Thing("Ending: the book", "ending-1-the-book"), Thing("Ending: burning town", "ending-2-burning-town"),
        Thing("Ending: the peasant", "ending-3-the-peasant"), Thing("Ending: the test again", "ending-4-dungeon-door"),
        Thing("Ending: the Warlord", "ending-5-warlord-with-scroll")], 2, 3),
}


def saved(image: Image.Image) -> Image.Image:
    """Few colours are kept in a palette of their own, exactly; many (packet 00) as they are."""
    colours = image.getcolors(256)
    if not colours:
        return image
    table = sorted(c for _, c in colours)
    out = Image.new("P", image.size)
    out.putpalette([v for c in table for v in c])
    dots = image.tobytes()
    lookup = {bytes(c): n for n, c in enumerate(table)}
    out.frombytes(bytes(lookup[dots[i:i + 3]] for i in range(0, len(dots), 3)))
    return out


def main() -> int:
    check = "--check" in sys.argv
    wanted = [a for a in sys.argv[1:] if a != "--check"]
    wrong = 0
    for name, make in SHEETS.items():
        if wanted and not any(name.startswith(w) for w in wanted):
            continue
        folder = PACKETS / name
        folder.mkdir(parents=True, exist_ok=True)
        made = make()
        for key, image in made.items():
            path = folder / f"{key}.png"
            if check:
                there = path.exists() and Image.open(path).convert("RGB")
                if not there or there.size != image.size or (len(image.getcolors(1 << 24)) <= 256 and ImageChops.difference(there, image).getbbox()):
                    print(f"{name}/{key}.png is not what this script makes")
                    wrong += 1
            else:
                saved(image).save(path, optimize=True)
        print(f"{name}: " + ", ".join(f"{k} {i.width}x{i.height}" for k, i in made.items()), flush=True)
    return 1 if wrong else 0


if __name__ == "__main__":
    sys.exit(main())
