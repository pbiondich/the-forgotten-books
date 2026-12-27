"""Makes the sheets in sources/art/packets/ from the original's own pictures. Nothing is drawn here.

    python3 books/legacy/tools/make_art_packets.py            writes every sheet
    python3 books/legacy/tools/make_art_packets.py 05 12      writes only those packets
    python3 books/legacy/tools/make_art_packets.py --check    makes them in memory and compares, dot for dot

Every packet gets
    sheet.png     to read: each object with its number and name, creatures on their original dark cards
    upload*.png   to send to the image model: the same objects, no words, on one flat colour; paintings one by one
Packet 00 also gets the three references that go along: style-figures, style-painting, style-place.
packets/layouts.json says how every returned sheet is laid out, for art_intake.py.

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
GREEN = (0, 255, 0)              # the ground under purple things, which a magenta ground would eat
NIGHT = (18, 15, 20)             # stands in eyes and mouths that were holes in the original's sprites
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


def without_pinholes(image: Image.Image, most: int) -> Image.Image:
    """Small enclosed gaps (pupils, a mouth) are filled with near-black; in the original the dark corridor showed there."""
    image = image.copy()
    width, height = image.size
    dots = image.load()
    seen = set()
    for start in ((x, y) for y in range(height) for x in range(width)):
        if start in seen or dots[start][3]:
            continue
        gap, todo, outside = [], [start], False
        seen.add(start)
        while todo:
            x, y = todo.pop()
            gap.append((x, y))
            for to in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if not (0 <= to[0] < width and 0 <= to[1] < height):
                    outside = True
                elif to not in seen and not dots[to][3]:
                    seen.add(to)
                    todo.append(to)
        if not outside and len(gap) <= most:
            for at in gap:
                dots[at] = NIGHT + (255,)
    return image


def with_hollow(image: Image.Image, card: Image.Image, top: int) -> Image.Image:
    """Below a line, everything between the outermost dots of a row stays as it was on the card."""
    image = image.copy()
    for y in range(top, image.height):
        row = [x for x in range(image.width) if image.getpixel((x, y))[3]]
        for x in range(row[0], row[-1]) if row else ():
            image.putpixel((x, y), card.getpixel((x, y)))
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
        if ident == "creature-18-blistopod":                              # its hood is a dark hollow, open at one side
            self.send = with_hollow(self.send, self.read, self.read.height // 2)
        if ident.startswith("dungeon-creature-"):
            self.send = without_pinholes(self.send, 4 if "snapper" in ident else 18)
        if trim:                                                       # no more floor than one dot round the thing
            left, top, right, bottom = self.send.getchannel("A").getbbox()
            box = max(0, left - 1), max(0, top - 1), min(self.send.width, right + 1), min(self.send.height, bottom + 1)
            self.read, self.send = self.read.crop(box), self.send.crop(box)


def grid(things: list[Thing], columns: int, width: int, height: int, fill=(0.74, 0.8), each: bool = False, ground=MAGENTA):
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

    send = Image.new("RGB", (width, height), ground)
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
    """A packet of paintings: a sheet to read, and each one large, to be sent by itself."""
    wide, high = max(t.read.width for t in things) * scale, max(t.read.height for t in things) * scale
    rows = -(-len(things) // columns)
    size = 2
    room = wide // (8 * size)
    band = 8 * size * max(len(wrapped(f"{i + 1} {t.label}", room)) for i, t in enumerate(things)) + 34
    read = Image.new("RGB", (columns * (wide + gap) + gap, rows * (high + band + gap) + gap), PAPER)
    out = {"sheet": read}
    for i, thing in enumerate(things):
        x = gap + (i % columns) * (wide + gap)
        big = enlarged(thing.read, min(wide // thing.read.width, high // thing.read.height)).convert("RGBA")
        solid = Image.new("RGB", big.size)
        solid.paste(big, (0, 0), big)
        off = (wide - big.width) // 2, (high - big.height) // 2
        top = gap + (i // columns) * (high + band + gap)
        read.paste(solid, (x + off[0], top + off[1]))
        label(read, wrapped(f"{i + 1} {thing.label}", room), x - 2, top + high, wide + 5, band, size)
        alone = enlarged(thing.read, min(single, 1600 // thing.read.width))
        page = Image.new("RGB", alone.size)
        page.paste(alone, (0, 0), alone)
        out[f"upload-{i + 1:02}"] = page
    return out


# ---- the packets ----------------------------------------------------------------------------------------------------

# The sixteen colours of the machine as they are painted in this book. They must never be duller than the machine's.
PAINT = [(18, 15, 20), (250, 246, 236), (150, 18, 16), (138, 240, 226), (190, 62, 196), (6, 190, 86), (22, 34, 168), (246, 214, 78),
         (222, 112, 48), (120, 70, 12), (240, 100, 92), (46, 44, 54), (120, 118, 124), (150, 240, 84), (10, 132, 240), (188, 188, 188)]
STRIP = [2, 8, 7, 1, 3, 4, 6, 14, 5, 13, 9, 10, 12, 11]
FULL = (1536, 1024)
LAYOUTS: dict[str, dict] = {}


def returned(name: str, cells: list, columns: int, ground=MAGENTA, dots: int = 96, also=None) -> None:
    """How the sheet that comes back under this name is to be cut. None is a cell that is not wanted."""
    LAYOUTS[name] = {"kind": "figures", "columns": columns, "rows": -(-len(cells) // columns), "ground": "#%02X%02X%02X" % ground, "dots": dots, "cells": cells}
    if also:
        LAYOUTS[name]["mirrored"] = also


def paintings(prefix: str, names: list[str], things: list[Thing], scale: int = 6):
    for n, name in enumerate(names):
        LAYOUTS[f"{prefix}-{n + 1}-{name}"] = {"kind": "painting"}
    return panels(things, 2, scale)


def standing(who: str) -> list[Thing]:
    """Side, front, back. The original has one shape for coming and going."""
    return [Thing("from the side", who, 10), Thing("from the front", who, 0), Thing("from behind", who, 0)]


def walk(prefix: str, who: str) -> None:
    """Four pictures: standing, and three edits of it. Mirroring gives the other step of front and back, as in the original."""
    returned(f"{prefix}-1-standing", [f"{who}-side-standing", f"{who}-front-standing", f"{who}-back-standing"], 3)
    returned(f"{prefix}-2-near-leg", [f"{who}-side-near-leg", f"{who}-front-step", f"{who}-back-step"], 3,
             also={f"{who}-front-step": f"{who}-front-step-2", f"{who}-back-step": f"{who}-back-step-2"})
    returned(f"{prefix}-3-far-leg", [f"{who}-side-far-leg", None, None], 3)
    returned(f"{prefix}-4-passing", [f"{who}-side-passing", None, None], 3)


def steps_to_read(who: str) -> Image.Image:
    """All the shapes the original has, for the person who judges the returns."""
    names = ["standing", "step 1", "step 2", "step 3"]
    return grid([Thing(f"side, {n}", who, f) for n, f in zip(names, (10, 6, 7, 8))] + [Thing(f"front and back, {n}", who, f) for n, f in zip(names, (0, 1, 0, 2))],
                4, 1536, 768)["sheet"]


def walker(prefix: str, who: str):
    walk(prefix, who)
    return {"sheet": steps_to_read(who), "upload": grid(standing(who), 3, *FULL, fill=(0.8, 0.72))["upload"]}


KEEPERS = ["food seller", "weapon seller", "magic seller", "healer", "fortune teller", "schoolmaster", "card dealer", "jailer"]


def people():
    story = [Thing("Casandra", "casandra-figure", ground=12), Thing("sick nobleman", "sick-nobleman", ground=12),
             Thing("wizard of potions", "potion-wizard", ground=12), Thing("the Warlord", "warlord", 0)]
    keeper = Thing("the keeper", "merchant", ground=0)
    returned("04-1-keeper", ["keeper"], 1)
    returned("04-2-keepers", ["keeper-" + k.replace(" ", "-") for k in KEEPERS], 4)
    returned("04-3-people", ["casandra", "sick-nobleman", "potion-wizard", "warlord"], 2)
    return {"sheet": grid([keeper] + story, 5, 1920, 420)["sheet"],
            "upload-1-keeper": grid([keeper], 1, *FULL, fill=(0.7, 0.72))["upload"], "upload-3-people": grid(story, 2, *FULL)["upload"]}


def creatures(name: str, *idents: str):
    returned(name, list(idents), 4)
    return grid([Thing(ART[i]["name"], i) for i in idents], 4, *FULL)


def dungeon(name: str, *numbers: int):
    idents = [next(i for i in ART if i.startswith(f"dungeon-creature-{n:02}-")) for n in numbers]
    cells = idents + [None] * (-len(idents) % 3)
    returned(name, cells, 3, dots=140)
    return grid([Thing(ART[i]["name"], i, 0) for i in idents], 3, *FULL, fill=(0.8, 0.84))


def raft_and_pegasus():
    names = [f"raft-sail-{n}" for n in ("slack", "filling", "full")] + [f"raft-waiting-{n}" for n in (1, 2, 3)] + [f"pegasus-wings-{n}" for n in ("up", "level", "down")]
    returned("09-raft-and-pegasus", names, 3)
    return grid(
        [Thing(f"raft, sail {n}", "raft-sailing", f) for n, f in (("slack", 3), ("filling", 4), ("full", 5))]
        + [Thing(f"raft waiting, flag {n + 1}", "raft-empty", n) for n in range(3)]
        + [Thing(f"Pegasus, wings {n}", "pegasus-flying", f) for n, f in (("up", 3), ("level", 4), ("down", 5))], 3, *FULL)


def curiosities():
    idents = ["stuffed-head-dark", "stuffed-head-yellow", "stuffed-head-pale", "stuffed-head-green", "stuffed-head-horned", "wall-thing-pale", "strange-plant", "compendium"]
    names = ["stuffed head, dark", "stuffed head, yellow", "stuffed head, pale", "stuffed head, green", "stuffed head, white", "the great pale head", "strange plant", "Compendium on its stand"]
    returned("14-castle-curiosities", idents, 4)
    return grid([Thing(n, i, ground=None if i == "strange-plant" else 12) for n, i in zip(names, idents)], 4, *FULL, fill=(0.7, 0.6), each=True)


def games():
    """The figures on cards, the spots on stones and the letters are set by the game, so no model is asked for them."""
    returned("15-games", ["card-blank", "stone-blank", "ball", "bumper-left", "bucket-white", "bucket-red"], 3)
    return grid([
        Thing("card, blank", "card-hidden"), Thing("stone, blank", "die", 0, ground=0), Thing("ball", "flip-flop-ball"),
        Thing("bumper left", "flip-flop-bumper", 1, ground=11, crop=(4, 0, 18, 8)),
        Thing("bucket, white", "flip-flop-board", crop=(72, 131, 92, 144)), Thing("bucket, red", "flip-flop-board", crop=(92, 131, 112, 144))], 3, *FULL, fill=(0.6, 0.6), each=True)


def stadium():
    """Facing left is facing right mirrored, in the original as well."""
    ways = (("facing right", 1), ("facing us", 2), ("from behind", 0))
    returned("16-1-shield", ["trainee-shield-side", "trainee-shield-front", "trainee-shield-back"], 3)
    returned("16-2-bow", ["trainee-bow-side", "trainee-bow-front", "trainee-bow-back"], 3)
    returned("16-3-firebolts", ["firebolt-side-1", "firebolt-side-2", "firebolt-front-1", "firebolt-front-2"], 2)
    shield = [Thing(f"shield, {w}", "stadium-figure-armor", f, ground=0, trim=True) for w, f in ways]
    bow = [Thing(f"bow, {w}", "stadium-figure-weapon", f, ground=0, trim=True) for w, f in ways]
    bolts = [Thing("firebolt to the right, 1", "stadium-moving-things", 14), Thing("firebolt to the right, 2", "stadium-moving-things", 16),
             Thing("firebolt towards us, 1", "stadium-moving-things", 2), Thing("firebolt towards us, 2", "stadium-moving-things", 3)]
    size = dict(fill=(0.6, 0.5))
    return {"sheet": grid(shield + bow + bolts, 5, 1920, 768, **size)["sheet"], "upload-1-shield": grid(shield, 3, *FULL, **size)["upload"],
            "upload-2-bow": grid(bow, 3, *FULL, **size)["upload"], "upload-3-firebolts": grid(bolts, 2, *FULL, **size)["upload"]}


def purple():
    returned("18-purple-things", ["dungeon-creature-10-giant-slug", "bumper-right"], 2, ground=GREEN, dots=140)
    return grid([Thing("Giant Slug", "dungeon-creature-10-giant-slug", 0), Thing("bumper right", "flip-flop-bumper", 0, ground=11, crop=(4, 0, 18, 8))], 2, *FULL,
                fill=(0.8, 0.8), each=True, ground=GREEN)


def compendium():
    """One reference for the one thing that is in four packets. It is looked at and never cut."""
    LAYOUTS["19-compendium"] = {"kind": "reference"}
    things = [Thing("in the fortress", "compendium"), Thing("in the museum, at the end", "exhibit-00-ancient-artifact-second", 0, crop=(36, 16, 84, 34)),
              Thing("in the ending", "ending-1-the-book")]
    page = Image.new("RGB", (1536, 512), NIGHT)
    for n, thing in enumerate(things):
        big = enlarged(thing.read, max(1, int(min(470 / thing.read.width, 470 / thing.read.height))))
        page.paste(big, (512 * n + (512 - big.width) // 2, (512 - big.height) // 2), big)
    read = Image.new("RGB", (1536, 560), PAPER)
    read.paste(page, (0, 0))
    for n, thing in enumerate(things):
        label(read, [thing.label], 512 * n, 514, 512, 44, 2)
    return {"sheet": read, "upload": page}


def title_without_words() -> Thing:
    """The front of the museum with an empty sky, so that no model paints letters."""
    thing = Thing("Title: the museum", "title")
    thing.read = thing.read.copy()
    ImageDraw.Draw(thing.read).rectangle((4, 2, 315, 71), fill=RGB[3] + (255,))
    return thing


# ---- packet 00 ------------------------------------------------------------------------------------------------------

def flat(image: Image.Image) -> Image.Image:
    page = Image.new("RGB", image.size, RGB[0])
    page.paste(image, (0, 0), image)
    return page


def under(image: Image.Image) -> Image.Image:
    """A picture with the colour strip below it: the machine's colours above, the paint for this book below."""
    page = Image.new("RGB", (image.width, image.height + 150), NIGHT)
    page.paste(image, (0, 0))
    each = image.width / len(STRIP)
    for n, number in enumerate(STRIP):
        left, right = round(n * each) + 3, round((n + 1) * each) - 4
        page.paste(RGB[number], (left, image.height + 10, right, image.height + 50))
        page.paste(PAINT[number], (left, image.height + 56, right, image.height + 142))
    return page


def family_figures() -> Image.Image:
    """Six of Landor's finished figures, cut out and set on the true magenta. His own sheets came back on other pinks."""
    from art_intake import cut
    page = Image.new("RGB", FULL, MAGENTA)
    picked = []
    for name, columns, cells in (("02-townsfolk", 3, (0, 1, 2)), ("31-creatures-realm-a", 4, (1, 2, 3))):
        pieces = cut(Image.open(LANDOR / "returns" / f"{name}.png"), columns, 2).pieces
        picked += [pieces[c] for c in cells]
    for n, piece in enumerate(picked):
        page.paste(piece, (512 * (n % 3) + (512 - piece.width) // 2, 512 * (n // 3) + 480 - piece.height), piece)
    return page


def style():
    out = {
        "style-figures": family_figures(),
        "style-painting": under(Image.open(SLEEVE).convert("RGB").crop((0, 268, 1408, 1408))),
        "style-place": under(enlarged(Image.open(LANDOR / "sheets" / "00-style.png").convert("RGB").crop((30, 84, 814, 606)), 2)),
    }
    for name, image, scale in (
        ("museum", original("museum-corridor"), 8), ("town", place("cobbleton", 26, 2, 45, 28), 4),
        ("land", place("tarmalon", 102, 34, 24, 16), 8), ("castle", place("castle-1", 15, 22, 36, 24), 5),
    ):
        out[f"upload-{name}"] = flat(enlarged(image, scale))
        LAYOUTS[f"00-{name}"] = {"kind": "place"}
    small = lambda image: image.resize((round(image.width * 400 / image.height), 400), Image.Resampling.LANCZOS)
    rows = [[("the family's figures", "style-figures"), ("this book's light", "style-painting"), ("the family's world", "style-place")],
            [("1987: the museum", "upload-museum"), ("1987: a town", "upload-town")], [("1987: the open land", "upload-land"), ("1987: the castle", "upload-castle")]]
    width = max(sum(small(out[key]).width + 24 for _, key in row) for row in rows) + 24
    page = Image.new("RGB", (width, 24 + 464 * len(rows)), PAPER)
    for n, row in enumerate(rows):
        x = 24
        for text, key in row:
            image, line = small(out[key]), words(text, 2)
            page.paste(image, (x, 24 + 464 * n))
            page.paste(line, (x, 24 + 464 * n + 412), line)
            x += image.width + 24
    return {"sheet": page} | out


SHEETS = {
    "00-style": style,
    "01-hero": lambda: walker("01", "hero"),
    "02-exhibits-first-visit": lambda: paintings("02", ["welcome", "caretaker", "stone-knife", "staff", "thornberry", "fountain"], [
        Thing("Welcome", "exhibit-15-welcome", 0), Thing("Information: the caretaker", "exhibit-14-information", 0),
        Thing("Weaponry: the stone knife", "exhibit-01-weaponry"), Thing("Weaponry: the Staff of Sacrifice", "exhibit-01-weaponry-second"),
        Thing("Thornberry", "exhibit-02-thornberry", 0), Thing("A fountain", "exhibit-03-a-fountain", 0)]),
    "03-guard": lambda: walker("03", "guard"),
    "04-people": people,
    "05-creatures-road": lambda: creatures(
        "05-creatures-road", "creature-00-pixie", "creature-01-strider", "creature-02-farmer", "creature-03-eaton-warrior",
        "creature-04-bandit", "creature-05-shadow-wisp", "creature-06-huggyn", "creature-11-wind-stalker"),
    "06-creatures-grass-and-forest": lambda: creatures(
        "06-creatures-grass-and-forest", "creature-12-scorpod", "creature-13-bone-dweller", "creature-14-practon-piercer", "creature-15-carrion-mangler",
        "creature-16-ventro-flailer", "creature-17-stinging-rakish", "creature-18-blistopod", "creature-19-pit-striker"),
    "07-creatures-swamp-and-desert": lambda: creatures(
        "07-creatures-swamp-and-desert", "creature-20-slash-nettle", "creature-21-venom-floater", "creature-22-pulp-crawler", "creature-23-thrust-creeper",
        "creature-24-slime-weird", "creature-25-scrabbler", "creature-26-neural-cloud", "creature-27-churler"),
    "08-creatures-sea-and-mountains": lambda: creatures(
        "08-creatures-sea-and-mountains", "creature-07-sprayfish", "creature-08-wave-skimmer", "creature-09-sea-swallow", "creature-10-giant-mantray",
        "creature-28-rock-beetle", "creature-29-mammoth-screecher", "creature-30-mime-ghoul", "creature-31-maston-leaper"),
    "09-raft-and-pegasus": raft_and_pegasus,
    "10-dungeon-upper": lambda: dungeon("10-dungeon-upper", 0, 1, 2, 3, 4, 5),
    "11-dungeon-lower": lambda: dungeon("11-dungeon-lower", 6, 7, 8, 9, 11),
    "12-exhibits-with-coins": lambda: paintings("12", ["herb", "pirate-cave", "currency", "scales", "tapestry", "test"], [
        Thing("Herb of life", "exhibit-04-herb-of-life"), Thing("Pirate treasure", "exhibit-05-pirate-treasure"),
        Thing("Native currency", "exhibit-06-native-currency"), Thing("Stones of Wisdom", "exhibit-07-stones-of-wisdom"),
        Thing("A tapestry", "exhibit-08-a-tapestry"), Thing("The test", "exhibit-09-the-test")]),
    "13-exhibits-inner-museum": lambda: paintings("13", ["lost-displays", "guardian", "four-jewels", "pegasus", "pedestal", "artifact"], [
        Thing("Lost displays", "exhibit-10-lost-displays"), Thing("The guardian", "exhibit-11-the-guardian", 0),
        Thing("Four jewels", "exhibit-12-four-jewels"), Thing("Pegasus", "exhibit-13-pegasus"),
        Thing("Ancient artifact, empty", "exhibit-00-ancient-artifact"), Thing("Ancient artifact, at the end", "exhibit-00-ancient-artifact-second", 0)]),
    "14-castle-curiosities": curiosities,
    "15-games": games,
    "16-stadium": stadium,
    "17-title-and-ending": lambda: paintings("17", ["title", "ending-book", "ending-burning", "ending-peasant", "ending-warlord"], [
        title_without_words(), Thing("Ending: the book", "ending-1-the-book"), Thing("Ending: burning town", "ending-2-burning-town"),
        Thing("Ending: the peasant", "ending-3-the-peasant"), Thing("Ending: the Warlord", "ending-5-warlord-with-scroll")], scale=3),
    "18-purple-things": purple,
    "19-compendium": compendium,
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


def strength(colour) -> float:
    return (max(colour) - min(colour)) / max(colour)


def main() -> int:
    for number in STRIP:
        assert strength(PAINT[number]) > 0.85 * strength(RGB[number]), f"the paint for colour {number} is duller than the machine's"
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
    if not wanted:
        path, text = PACKETS / "layouts.json", json.dumps(LAYOUTS, indent=1) + "\n"
        if not check:
            path.write_text(text, "utf8")
        elif not path.exists() or path.read_text("utf8") != text:
            print("layouts.json is not what this script writes")
            wrong += 1
    return 1 if wrong else 0


if __name__ == "__main__":
    sys.exit(main())
