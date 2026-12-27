"""Takes in a sheet that an image model sent back: keys out the ground, cuts the cells and says what is wrong with it.

    python3 books/legacy/tools/art_intake.py                          looks at everything in sources/art/returns/
    python3 books/legacy/tools/art_intake.py 05-creatures-road.png -o /tmp/cut    also writes every cell as a PNG
    python3 books/legacy/tools/art_intake.py any.png --grid 4x3       a sheet that is in no packet
    python3 books/legacy/tools/art_intake.py --adopt                  takes sprites/out_1x and the good returns into the game: web/art/figures.png and .json
    python3 books/legacy/tools/art_intake.py --prove [--small]        cuts stand-ins for every packet, before anything is asked for

The name of the file says which packet it is; packets/layouts.json says how that packet is laid out. A second version
has a letter at the end (01-1-standing-b.png). Nothing is written without -o or --adopt.

A sheet made by editing one of ours has pixels that are exact square blocks. Their size and place are found, and each
block becomes one dot: taken, never smoothed, never repainted. Only such sheets are adopted.

It reports: cells that are empty, figures that touch the edge of the sheet or their neighbour, figures that lost more
than a few per cent of their area to the key, and a ground that is not flat or not the one asked for.

The way of cutting is Landor's (books/landor/tools/intake.py): the ground is the commonest colour of the rim, what is
near it goes, so do its darker and paler fringes, and lumps found on a coarse grid are given to the cell their middle
is in. Different here: Pillow only, a green ground as well, and the loss is measured.

Needs Python 3.10 or later and Pillow.
"""
from __future__ import annotations

import io
import json
import re
import sys
from collections import deque
from dataclasses import dataclass, field
from pathlib import Path

from PIL import Image, ImageChops, ImageFilter, ImageOps

BOOK = Path(__file__).resolve().parent.parent
PACKETS = BOOK / "sources" / "art" / "packets"
RETURNS = BOOK / "sources" / "art" / "returns"
SPRITES = BOOK.parent.parent / "sprites"                                # Paul's pipeline: everyone who stands in three views

NEAR = 70          # a dot this close to the ground, in its worst channel, is ground
TINT = 90          # a dot this much more magenta (or green) than anything else is ground too
SURE = 34          # this close, it is ground beyond doubt
LOST = 4.0         # per cent of a figure that may go to the key before it is reported

CELL = 96          # a square of web/art/figures.png
FLOOR = 133        # the row below the feet on a sheet of sprites/out_1x: (799 + 1 - 2) / 6

yes = lambda least: lambda v: 255 if v >= least else 0


@dataclass
class Cut:
    ground: tuple[int, int, int]
    pieces: dict[int, Image.Image] = field(default_factory=dict)       # cell number, from 0: the figure, see-through round it
    at: dict[int, tuple[int, int]] = field(default_factory=dict)       # cell number: where on the sheet its upper left corner was
    lost: dict[int, float] = field(default_factory=dict)               # cell number: per cent
    said: list[str] = field(default_factory=list)


def rim_colour(image: Image.Image) -> tuple[tuple[int, int, int], float]:
    """The middle colour of the outermost dots, and how far they stray from it."""
    w, h = image.size
    dots = []
    for box in ((0, 0, w, 6), (0, h - 6, w, h), (0, 0, 6, h), (w - 6, 0, w, h)):
        raw = image.crop(box).tobytes()
        dots += list(zip(raw[0::9], raw[1::9], raw[2::9]))
    middle = tuple(sorted(d[c] for d in dots)[len(dots) // 2] for c in range(3))
    return middle, sum(max(abs(a - b) for a, b in zip(d, middle)) for d in dots) / len(dots)


def key(image: Image.Image, ground: tuple[int, int, int]) -> tuple[Image.Image, Image.Image]:
    """Two masks: what is kept, and what went although it is not surely ground."""
    channels = image.split()
    far = [ImageChops.difference(c, Image.new("L", c.size, g)) for c, g in zip(channels, ground)]
    worst = ImageChops.lighter(ImageChops.lighter(far[0], far[1]), far[2])
    solid = worst.point(yes(NEAR))
    sure = worst.point(lambda v: 255 if v <= SURE else 0)
    high = [c for c, g in zip(channels, ground) if g > 128]
    low = [c for c, g in zip(channels, ground) if g <= 128]
    if high and low:                                                   # how much of the ground's own tint a dot has
        least, most = high[0], low[0]
        for c in high[1:]:
            least = ImageChops.darker(least, c)
        for c in low[1:]:
            most = ImageChops.lighter(most, c)
        tint = ImageChops.subtract(least, most)
        solid = ImageChops.multiply(solid, tint.point(lambda v: 255 if v <= TINT else 0))
        reach = 2 * max(1, image.width // 700) + 1                     # the outline drinks a little of the ground beside it
        beside = ImageOps.invert(solid).filter(ImageFilter.MaxFilter(reach))
        stained = ImageChops.multiply(beside, tint.point(yes(42)))
        solid = ImageChops.subtract(solid, stained)
    reach = 2 * max(2, image.width // 300) + 1
    fringe = sure.filter(ImageFilter.MaxFilter(reach))
    doubtful = ImageChops.subtract(ImageOps.invert(solid), fringe)
    return solid, doubtful


@dataclass
class Blocks:
    size: int                          # 1 when the pixels are not exact blocks
    image: Image.Image                 # one dot for each whole block


def in_blocks(image: Image.Image) -> Blocks:
    """Finds the grid of a sheet drawn in square blocks, wherever it begins, and takes the middle dot of each block."""
    image = image.convert("RGB")
    w, h = image.size

    def edges(across: bool) -> dict[int, int]:
        moved = ImageChops.offset(image, 1, 0) if across else ImageChops.offset(image, 0, 1)
        differs = ImageChops.difference(image, moved).split()
        differs = ImageChops.lighter(ImageChops.lighter(differs[0], differs[1]), differs[2]).point(yes(1))
        many = {n: area(differs.crop((n, 0, n + 1, h) if across else (0, n, w, n + 1))) for n in range(1, w if across else h)}
        return {n: c for n, c in many.items() if c}

    both = edges(True), edges(False)
    if not all(both):
        return Blocks(1, image)
    for size in range(16, 1, -1):
        phase = []
        for found in both:
            at = [sum(c for n, c in found.items() if n % size == p) for p in range(size)]
            best = max(range(size), key=at.__getitem__)
            if at[best] >= 0.995 * sum(at):                            # a stray dot is forgiven, a smear is not
                phase.append(best)
        if len(phase) == 2:
            x, y = phase
            across, down = (w - x) // size, (h - y) // size
            return Blocks(size, image.crop((x, y, x + across * size, y + down * size)).resize((across, down), Image.Resampling.NEAREST))
    return Blocks(1, image)


def lumps(solid: Image.Image, step: int) -> list[list[tuple[int, int]]]:
    """Connected lumps on a coarse grid, as lists of its squares."""
    w, h = solid.width // step, solid.height // step
    small = solid.crop((0, 0, w * step, h * step)).resize((w, h), Image.Resampling.BOX).tobytes()
    seen = bytearray(w * h)
    found = []
    for start in range(w * h):
        if seen[start] or small[start] < 77:
            continue
        seen[start] = 1
        todo, lump = deque([start]), []
        while todo:
            at = todo.popleft()
            x, y = at % w, at // w
            lump.append((x, y))
            for Y in range(max(0, y - 1), min(h, y + 2)):
                for X in range(max(0, x - 1), min(w, x + 2)):
                    to = Y * w + X
                    if not seen[to] and small[to] >= 77:
                        seen[to] = 1
                        todo.append(to)
        if len(lump) > 6:
            found.append(lump)
    return found


def box_of(lump) -> tuple[int, int, int, int]:
    xs, ys = [p[0] for p in lump], [p[1] for p in lump]
    return min(xs), min(ys), max(xs) + 1, max(ys) + 1


def area(mask: Image.Image) -> int:
    return mask.histogram()[255]


def cut(image: Image.Image, columns: int, rows: int, cells: list | None = None, asked: tuple[int, int, int] | None = None, exact: bool = False) -> Cut:
    """With exact=True the picture is in single dots: only true ground is taken away, and no edge is touched."""
    names = cells or [str(n + 1) for n in range(columns * rows)]
    image = image.convert("RGB")
    ground, stray = rim_colour(image)
    out = Cut(ground)
    if stray > 40:
        out.said.append("the ground is not one flat colour: ask for flat magenta and no scenery")
    if asked and max(abs(a - b) for a, b in zip(ground, asked)) > 100:
        out.said.append(f"the ground is {ground}, not the {asked} that was asked for")
    solid, doubtful = key(image, ground)
    if exact:
        far = [ImageChops.difference(c, Image.new("L", c.size, g)) for c, g in zip(image.split(), ground)]
        solid = ImageChops.lighter(ImageChops.lighter(far[0], far[1]), far[2]).point(yes(SURE + 1))
    w, h = image.size
    step = 1 if exact else max(2, w // 384)
    found = lumps(solid, step)
    big = max((len(l) for l in found), default=0) * 0.12
    heads = [l for l in found if len(l) > big]
    middle = lambda l: ((box_of(l)[0] + box_of(l)[2]) / 2 * step, (box_of(l)[1] + box_of(l)[3]) / 2 * step)
    mine: dict[int, list] = {}
    for lump in found:                                                 # loose bits go with the nearest large lump
        x, y = middle(lump)
        if len(lump) <= big:
            x, y = min((middle(l) for l in heads), key=lambda m: (m[0] - x) ** 2 + (m[1] - y) ** 2)
        mine.setdefault(min(rows - 1, int(y / h * rows)) * columns + min(columns - 1, int(x / w * columns)), []).append(lump)
    for n, name in enumerate(names):
        if name is None:
            continue
        if n not in mine:
            out.said.append(f"cell {n + 1} ({name}) is empty")
            continue
        stencil = Image.new("L", (w // step + 1, h // step + 1))
        for lump in mine[n]:
            for at in lump:
                stencil.putpixel(at, 255)
        stencil = stencil.filter(ImageFilter.MaxFilter(3)).resize((stencil.width * step, stencil.height * step), Image.Resampling.NEAREST).crop((0, 0, w, h))
        mask = ImageChops.multiply(solid, stencil)
        x0, y0, x1, y1 = mask.getbbox()
        piece = image.crop((x0, y0, x1, y1)).convert("RGBA")
        piece.putalpha(mask.crop((x0, y0, x1, y1)))
        out.pieces[n], out.at[n] = piece, (x0, y0)
        rim = 1 if exact else 3
        if x0 < rim or y0 < rim or x1 > w - rim or y1 > h - rim:
            out.said.append(f"cell {n + 1} ({name}) touches the edge of the sheet")
        widest = max(box_of(l)[2] - box_of(l)[0] for l in mine[n]) * step
        tallest = max(box_of(l)[3] - box_of(l)[1] for l in mine[n]) * step
        if (columns > 1 and widest > 1.35 * w / columns) or (rows > 1 and tallest > 1.35 * h / rows):
            out.said.append(f"cell {n + 1} ({name}) is joined to its neighbour")
        cell = (n % columns * w // columns, n // columns * h // rows, (n % columns + 1) * w // columns, (n // columns + 1) * h // rows)
        gone = area(doubtful.crop(cell).point(yes(255)))
        out.lost[n] = 100 * gone / (gone + area(mask))
        if out.lost[n] > LOST:
            out.said.append(f"cell {n + 1} ({name}) lost {out.lost[n]:.0f} per cent of itself to the key: ask for this one on another ground")
    return out


def layouts() -> dict:
    return json.loads((PACKETS / "layouts.json").read_text("utf8"))


def rgb(text: str) -> tuple[int, int, int]:
    return tuple(int(text[i:i + 2], 16) for i in (1, 3, 5))


def layout_of(path: Path, known: dict) -> tuple[str, dict] | None:
    name = path.stem if path.stem in known else re.sub(r"-[a-z]$", "", path.stem)
    return (name, known[name]) if name in known else None


def look(path: Path, out: Path | None, grid: str | None) -> int:
    image = Image.open(path)
    if grid:
        columns, rows = map(int, grid.split("x"))
        layout, name = {"kind": "figures", "columns": columns, "rows": rows, "cells": [f"{n + 1:02}" for n in range(columns * rows)]}, path.stem
    else:
        found = layout_of(path, layouts())
        if not found:
            print(f"{path.name}: no packet asks for a file of this name")
            return 1
        name, layout = found
    if layout["kind"] != "figures":
        said = [] if image.width > image.height and image.width >= 1200 else [f"it is {image.width} x {image.height}: ask for a landscape picture, 1536 x 1024 or larger"]
        print(f"{path.name}: {layout['kind']}, {image.width} x {image.height}. " + ("; ".join(said) or "good"))
        return bool(said)
    blocks = in_blocks(image)
    result = cut(blocks.image, layout["columns"], layout["rows"], layout["cells"], rgb(layout["ground"]) if "ground" in layout else None, exact=blocks.size > 1)
    grain = f"exact blocks of {blocks.size}" if blocks.size > 1 else "pixels not in exact blocks: ask for a PNG that is not smoothed"
    print(f"{path.name}: {len(result.pieces)} of {sum(c is not None for c in layout['cells'])} figures, ground {result.ground}, {grain}. " + ("; ".join(result.said) or "good"))
    if out:
        folder = out / name
        folder.mkdir(parents=True, exist_ok=True)
        for n, piece in result.pieces.items():
            cell = layout["cells"][n]
            piece.save(folder / f"{cell}.png", optimize=True)
            if cell in layout.get("mirrored", {}):
                ImageOps.mirror(piece).save(folder / f"{layout['mirrored'][cell]}.png", optimize=True)
    return bool(result.said)


# ---- into the game --------------------------------------------------------------------------------------------------

def adopted() -> tuple[Image.Image, dict]:
    """The three views of everybody in sprites/out_1x, then every figure of every good return; one to a square, feet on the last row."""
    known, pieces = layouts(), {}
    for path in sorted((SPRITES / "out_1x").glob("*.png")):
        result = cut(Image.open(path), 3, 1, ["side", "front", "back"], (255, 0, 255), exact=True)
        source = "sprites/out_1x/" + path.name
        floor = {at[1] + result.pieces[n].height for n, at in result.at.items()}
        if result.said or floor != {FLOOR} or Image.open(path).size != (256, 170):
            print(f"{path.name}: left out: " + ("; ".join(result.said) or f"not on the master's anchors, feet end at {sorted(floor)} and not {FLOOR}"))
            continue
        for n, view in enumerate(("side", "front", "back")):
            pieces[f"{path.stem.replace('_', '-')}-{view}-standing"] = (result.pieces[n], source)
    for path in sorted(f for f in RETURNS.iterdir() if f.suffix == ".png"):
        found = layout_of(path, known)
        if not found or found[1]["kind"] != "figures":
            continue
        name, layout = found
        blocks = in_blocks(Image.open(path))
        if blocks.size == 1:
            print(f"{path.name}: not in exact blocks, left out")
            continue
        result = cut(blocks.image, layout["columns"], layout["rows"], layout["cells"], rgb(layout["ground"]), exact=True)
        if result.said:
            print(f"{path.name}: left out: " + "; ".join(result.said))
            continue
        for n, piece in result.pieces.items():
            cell = layout["cells"][n]
            pieces[cell] = (piece, path.name)
            if cell in layout.get("mirrored", {}):
                pieces[layout["mirrored"][cell]] = (ImageOps.mirror(piece), path.name)
    for cell, (piece, source) in list(pieces.items()):
        if max(piece.size) > CELL:
            print(f"{source}: {cell} is {piece.width} x {piece.height} dots and does not fit a square of {CELL}, left out")
            del pieces[cell]
    columns = 16
    sheet = Image.new("RGBA", (CELL * min(columns, max(1, len(pieces))), CELL * max(1, -(-len(pieces) // columns))))
    index = {"what": "The finished figures of The Book of the Ancients. Written by tools/art_intake.py --adopt from sprites/out_1x and sources/art/returns; never edit by hand.",
             "picture": "figures.png", "cell": CELL, "columns": columns, "place": "middle of the square, feet on its last row", "figures": {}}
    for n, (cell, (piece, source)) in enumerate(pieces.items()):
        x, y = n % columns * CELL, n // columns * CELL
        sheet.paste(piece, (x + (CELL - piece.width) // 2, y + CELL - piece.height))
        index["figures"][cell] = {"square": n, "width": piece.width, "height": piece.height, "from": source}
    clear = Image.new("RGBA", sheet.size)                              # no colour hidden under the see-through dots
    clear.paste(sheet, (0, 0), sheet.getchannel("A").point(yes(128)))
    return clear, index


def adopt(check: bool) -> int:
    sheet, index = adopted()
    text, folder = json.dumps(index, indent=1) + "\n", BOOK / "web" / "art"
    if check:
        there = Image.open(folder / "figures.png").convert("RGBA")
        same = there.size == sheet.size and there.tobytes() == sheet.tobytes() and (folder / "figures.json").read_text("utf8") == text
        print("web/art/figures is " + ("as the returns make it" if same else "not what --adopt writes"))
        return int(not same)
    sheet.save(folder / "figures.png", optimize=True)
    (folder / "figures.json").write_text(text, "utf8")
    print(f"{len(index['figures'])} figures in web/art/figures.png")
    return 0


# ---- the proof: every packet can be cut -----------------------------------------------------------------------------

# The grounds that came back when Landor asked for #FF00FF, and a guess at what comes back for green.
CAME_BACK = {(255, 0, 255): [(255, 0, 255), (219, 3, 176)], (0, 255, 0): [(0, 255, 0), (32, 206, 58)]}


def stand_in(sheet: Image.Image, asked, came, small: bool) -> tuple[Image.Image, Image.Image]:
    """An upload sheet repainted in this book's colours, on the ground a model really returns, and squeezed as JPEG. With it, the truth."""
    from make_art_packets import PAINT, RGB
    if small:
        sheet = sheet.resize((sheet.width // 2, sheet.height // 2), Image.Resampling.NEAREST)
    many = sheet.getcolors(256) is None                                # a finished figure keeps its own colours; only the ground is changed
    if many:
        far = ImageChops.difference(sheet, Image.new("RGB", sheet.size, asked)).split()
        page = sheet.copy()
        page.paste(came, (0, 0), ImageChops.lighter(ImageChops.lighter(far[0], far[1]), far[2]).point(lambda v: 0 if v else 255))
    table = {c: PAINT[n] for n, c in enumerate(RGB)} | {asked: came}
    if not many:
        colours = [c for _, c in sheet.getcolors(256)]
        flat = sheet.quantize(len(colours), dither=Image.Dither.NONE)
        raw = flat.getpalette()[: 3 * len(colours)]
        flat.putpalette([v for i in range(0, len(raw), 3) for v in table.get(tuple(raw[i:i + 3]), tuple(raw[i:i + 3]))])
        page = flat.convert("RGB")
    difference = ImageChops.difference(page, Image.new("RGB", page.size, came)).split()
    truth = ImageChops.lighter(ImageChops.lighter(difference[0], difference[1]), difference[2]).point(yes(1))
    squeezed = io.BytesIO()
    page.save(squeezed, "JPEG", quality=88)
    return Image.open(squeezed).convert("RGB"), truth


def uploads(name: str) -> str:
    """Which sheet stands in for a return: the original's pictures in its places, or for an edit the picture it is an edit of."""
    packet = next(p.name for p in sorted(PACKETS.iterdir()) if p.is_dir() and p.name[:2] == name[:2])
    folder = PACKETS / packet
    keys = [name[3:], name[3:4]]                                       # start-3-people for 04-3-people, start-1 for 05-1-creatures
    tried = [folder / f"{kind}-{k}.png" for kind in ("originals", "upload", "start") for k in keys] + [folder / "upload.png"]
    return str(next(f for f in tried if f.exists()))


def prove(small: bool) -> int:
    from make_art_packets import GREEN, MAGENTA
    wrong = 0
    for name, layout in layouts().items():
        if layout["kind"] != "figures":
            continue
        asked = rgb(layout["ground"])
        sheet = Image.open(uploads(name)).convert("RGB")
        for came in CAME_BACK[asked]:
            page, truth = stand_in(sheet, asked, came, small)
            result = cut(page, layout["columns"], layout["rows"], layout["cells"], asked)
            body = truth.filter(ImageFilter.MinFilter(3 if small else 5))         # without the outermost dots, which JPEG smears
            kept, added = {}, {}
            for n, piece in result.pieces.items():
                w, h = page.width // layout["columns"], page.height // layout["rows"]
                x, y = n % layout["columns"] * w, n // layout["columns"] * h
                mask = Image.new("L", page.size)
                mask.paste(piece.getchannel("A"), result.at[n])
                kept[n] = 100 * area(ImageChops.multiply(mask, body)) / max(1, area(body.crop((x, y, x + w, y + h))))
                added[n] = 100 * area(ImageChops.subtract(mask, truth)) / max(1, area(truth.crop((x, y, x + w, y + h))))
            twice = 2 if small else 1                                    # at half size, edges are twice the share of a figure
            bad = result.said or min(kept.values()) < 100 - twice or max(added.values()) > LOST * twice
            wrong += bool(bad)
            print(f"{'FAIL' if bad else 'ok  '} {name} on {came}: {len(result.pieces)} cut, at least {min(kept.values()):.1f} per cent of each kept" + "".join("\n     " + s for s in result.said))
    # a starting sheet must come out of its blocks dot for dot, wherever on the picture the blocks begin
    for path in sorted(PACKETS.glob("*/start-*.png")):
        sheet = Image.open(path).convert("RGB")
        moved = Image.new("RGB", sheet.size, sheet.getpixel((0, 0)))
        moved.paste(sheet, (3, 2))
        a, b = in_blocks(sheet), in_blocks(moved)
        figures = [i.crop(ImageChops.difference(i, Image.new("RGB", i.size, i.getpixel((0, 0)))).getbbox()).tobytes() for i in (a.image, b.image)]
        good = a.size == b.size and a.size in (4, 5, 6) and figures[0] == figures[1]
        wrong += not good
        print(f"{'ok  ' if good else 'FAIL'} {path.parent.name}/{path.name}: blocks of {a.size}, found again when moved")
    # and the fault must be seen when it is there: the purple things on the ground they must not stand on
    sheet = Image.open(uploads("18-1-slug")).convert("RGB")
    green = Image.new("RGB", sheet.size, GREEN)
    ground = ImageChops.difference(sheet, green).convert("L").point(lambda v: 255 if v == 0 else 0)
    sheet.paste(MAGENTA, (0, 0), ground)
    page, _ = stand_in(sheet, MAGENTA, CAME_BACK[MAGENTA][1], small)
    seen = [s for s in cut(page, 1, 1).said if "lost" in s or "empty" in s]
    print(f"{'ok  ' if seen else 'FAIL'} the slug on magenta is reported: " + ("; ".join(seen) or "nothing seen"))
    return int(wrong > 0 or not seen)


def main() -> int:
    args = sys.argv[1:]
    if "--prove" in args:
        return prove("--small" in args)
    if "--adopt" in args:
        return adopt("--check" in args)
    take = lambda flag: args.pop(args.index(flag) + 1) if flag in args else None
    out, grid = take("-o"), take("--grid")
    files = [Path(a) for a in args if not a.startswith("-")]
    files = [f if f.exists() else RETURNS / f.name for f in files] or sorted(f for f in RETURNS.iterdir() if f.suffix in (".png", ".jpg", ".jpeg", ".webp"))
    if not files:
        print("nothing in sources/art/returns/ yet")
    return max([look(f, Path(out) if out else None, grid) for f in files], default=0)


if __name__ == "__main__":
    sys.exit(main())
