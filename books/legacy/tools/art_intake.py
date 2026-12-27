"""Takes finished art in.

    python3 books/legacy/tools/art_intake.py            looks at the paintings in sources/art/returns/
    python3 books/legacy/tools/art_intake.py --adopt    takes every finished sheet of sprites/out_1x into the game:
                                                        web/art/figures.png, and web/art/figures.json to find them by
    python3 books/legacy/tools/art_intake.py --adopt --check    only compares

Everything drawn in pixels comes from the sprite pipeline (sprites/ at the top of the repository) and is taken dot for
dot. What is on a sheet follows from its name and its manifest:

    <character>.png             <id>-side-standing, -front-standing, -back-standing
    <character>__step_near.png  <id>-side-near-leg, <id>-front-step, <id>-back-step, and the last two mirrored as -step-2
    <character>__step_pass.png  <id>-side-passing            <character>__step_far.png  <id>-side-far-leg
    <creature or thing>.png     <id>

Needs Python 3.10 or later and Pillow.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageOps

BOOK = Path(__file__).resolve().parent.parent
PACKETS = BOOK / "sources" / "art" / "packets"
RETURNS = BOOK / "sources" / "art" / "returns"
SPRITES = BOOK.parent.parent / "sprites"
GROUND = (255, 0, 255)
CELL = 96          # a square of web/art/figures.png
COLUMNS = 16
FLOOR = 133        # the row below the feet on a native sheet: (799 + 1 - 2) / 6

VIEWS = ("side", "front", "back")
STEPS = {"step_near": {"side": "side-near-leg", "front": "front-step", "back": "back-step"}, "step_pass": {"side": "side-passing"}, "step_far": {"side": "side-far-leg"}}


def figure(sheet: Image.Image, left: int, right: int) -> tuple[Image.Image, int] | None:
    """What stands between two columns, see-through round it, and the row below it."""
    band = sheet.crop((left, 0, right, sheet.height))
    solid = ImageChops.difference(band, Image.new("RGB", band.size, GROUND)).split()
    solid = ImageChops.lighter(ImageChops.lighter(solid[0], solid[1]), solid[2]).point(lambda v: 255 if v else 0)
    box = solid.getbbox()
    if not box:
        return None
    piece = band.crop(box).convert("RGBA")
    piece.putalpha(solid.crop(box))
    return piece, box[3]


def manifest(kind: str) -> list[dict]:
    return json.loads((SPRITES / "manifests" / f"{kind}.json").read_text("utf8"))


def adopted() -> tuple[Image.Image, dict]:
    people = {"hero"} | {e["id"] for e in manifest("characters")}
    single = {e["id"]: e | {"kind": kind} for kind in ("creatures", "things") for e in manifest(kind)}
    taken: dict[str, tuple[Image.Image, dict]] = {}
    for path in sorted((SPRITES / "out_1x").glob("*.png")):
        sheet = Image.open(path).convert("RGB")
        who, _, step = path.stem.partition("__")
        dashed = who.replace("_", "-")
        if sheet.size != (256, 170):
            print(f"{path.name}: left out, a native sheet is 256 x 170")
        elif who in people and (not step or step in STEPS):
            names = STEPS[step] if step else {view: f"{view}-standing" for view in VIEWS}
            for n, view in enumerate(VIEWS):
                got = figure(sheet, n * 256 // 3, (n + 1) * 256 // 3) if view in names else None
                if view in names and (not got or got[1] != FLOOR):
                    print(f"{path.name}: the {view} view is left out, " + ("it is empty" if not got else f"its feet end at row {got[1]} and not {FLOOR}"))
                elif got:
                    note = {"kind": "character" if not step else "step", "anchor": "floor", "from": path.name}
                    taken[f"{dashed}-{names[view]}"] = got[0], note
                    if step == "step_near" and view != "side":            # the other step, mirrored as in the original
                        taken[f"{dashed}-{names[view]}-2"] = ImageOps.mirror(got[0]), note | {"mirrored": True}
        elif who in single and not step:
            entry, got = single[who], figure(sheet, 0, 256)
            anchor = "centre" if entry.get("anchor") == "centre" else "floor"
            if not got or anchor == "floor" and got[1] != FLOOR:
                print(f"{path.name}: left out, " + ("it is empty" if not got else f"it stands on row {got[1]} and not {FLOOR}"))
                continue
            taken[dashed] = got[0], {"kind": entry["kind"].rstrip("s"), "anchor": anchor, "from": path.name, "original": entry.get("original")}
        else:
            print(f"{path.name}: left out, no manifest has an entry of this name")
    for name in [n for n, (piece, _) in taken.items() if max(piece.size) > CELL]:
        print(f"{name}: left out, {taken[name][0].size} does not fit a square of {CELL}")
        del taken[name]
    page = Image.new("RGBA", (CELL * min(COLUMNS, max(1, len(taken))), CELL * max(1, -(-len(taken) // COLUMNS))))
    index = {"what": "Every finished figure of The Book of the Ancients. Written by tools/art_intake.py --adopt from sprites/out_1x; never edit by hand.",
             "picture": "figures.png", "cell": CELL, "columns": COLUMNS,
             "place": "in the middle of its square; anchor floor: feet on the last row, anchor centre: in the middle of the height too", "figures": {}}
    for n, (name, (piece, note)) in enumerate(taken.items()):
        x, y = n % COLUMNS * CELL, n // COLUMNS * CELL
        page.paste(piece, (x + (CELL - piece.width) // 2, y + (CELL - piece.height if note["anchor"] == "floor" else (CELL - piece.height) // 2)), piece)
        index["figures"][name] = {"square": n, "width": piece.width, "height": piece.height} | note
    return page, index


def adopt(check: bool) -> int:
    page, index = adopted()
    text, folder = json.dumps(index, indent=1) + "\n", BOOK / "web" / "art"
    if check:
        there = Image.open(folder / "figures.png").convert("RGBA")
        same = there.size == page.size and there.tobytes() == page.tobytes() and (folder / "figures.json").read_text("utf8") == text
        print("web/art/figures is " + ("as sprites/out_1x makes it" if same else "not what --adopt writes"))
        return int(not same)
    page.save(folder / "figures.png", optimize=True)
    (folder / "figures.json").write_text(text, "utf8")
    print(f"{len(index['figures'])} figures in web/art/figures.png")
    return 0


def look() -> int:
    known, wrong = json.loads((PACKETS / "layouts.json").read_text("utf8")), 0
    for path in sorted(f for f in RETURNS.iterdir() if f.suffix in (".png", ".jpg", ".jpeg", ".webp")):
        name = path.stem if path.stem in known else re.sub(r"-[a-z]$", "", path.stem)
        size = Image.open(path).size
        if name not in known:
            if path.stem != "01-1-standing":                             # the hero, who is the pipeline's master now
                print(f"{path.name}: no packet asks for a file of this name")
                wrong += 1
        elif size[0] <= size[1] or size[0] < 1200:
            print(f"{path.name}: it is {size[0]} x {size[1]}: ask for a landscape picture, 1536 x 1024 or larger")
            wrong += 1
        else:
            print(f"{path.name}: {known[name]['kind']}, {size[0]} x {size[1]}. good")
    return int(wrong > 0)


if __name__ == "__main__":
    sys.exit(adopt("--check" in sys.argv) if "--adopt" in sys.argv else look())
