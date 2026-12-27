"""Makes what sprites/ needs for creatures and things: the one-view masters, and the original's pictures. Nothing is drawn here.

    python3 books/legacy/tools/make_sprite_inputs.py            writes sprites/master/creature_*.png, thing_*.png and sprites/originals/
    python3 books/legacy/tools/make_sprite_inputs.py --check    makes them in memory and compares, dot for dot

A master is one finished figure of Landor's, each of its dots a 6 x 6 block, brought onto the grid by sprites/scripts/normalize_sprite.py
itself, so that it comes back from that script unchanged. An original is this book's picture of 1987, enlarged on the ground its entry asks for.

Needs Python 3.10 or later and Pillow.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

from PIL import Image, ImageChops

BOOK = Path(__file__).resolve().parent.parent
SPRITES = BOOK.parent.parent / "sprites"
LANDOR = BOOK.parent / "landor" / "web" / "art"
sys.path[:0] = [str(SPRITES / "scripts"), str(BOOK / "tools")]
import normalize_sprite as normalize                                    # noqa: E402
from make_art_packets import GREEN, MAGENTA, Thing, enlarged, saved     # noqa: E402

# Name of the master: Landor's sheet, the square on it, what it shows there.
MASTERS = {
    "creature_ant": ("new96", 80), "creature_ape": ("cast96", 37), "creature_baboon": ("new96", 58), "creature_beetle": ("new96", 66), "creature_bird": ("cast96", 26),
    "creature_bones": ("new96", 17), "creature_clubman": ("new96", 24), "creature_cloud": ("new96", 74), "creature_coil": ("new96", 79), "creature_crab": ("new96", 34),
    "creature_eagle": ("new96", 98), "creature_eye_monster": ("new96", 54), "creature_fish": ("new96", 28), "creature_flame": ("new96", 65), "creature_ghoul": ("cast96", 60),
    "creature_goblin": ("cast96", 68), "creature_golem": ("cast96", 40), "creature_grey_worm": ("cast96", 62), "creature_horned": ("new96", 19), "creature_horse": ("new96", 86),
    "creature_knight": ("new96", 26), "creature_lizard": ("new96", 42), "creature_lump": ("new96", 59), "creature_manta": ("cast96", 58), "creature_mound": ("new96", 63),
    "creature_mound_green": ("new96", 63), "creature_ogre": ("cast96", 56), "creature_ogre_bare": ("new96", 21), "creature_ribbon": ("cast96", 73), "creature_robed": ("new96", 18),
    "creature_shopkeeper": ("new96", 13), "creature_snake": ("new96", 77), "creature_star": ("new96", 69), "creature_tentacles": ("cast96", 24), "creature_toad": ("cast96", 20),
    "creature_vine": ("cast96", 22), "creature_worm": ("new96", 67),
    "thing_book": ("relics", 16), "thing_fire": ("relics", 15), "thing_goblet": ("relics", 18), "thing_key": ("relics", 2), "thing_key_crown": ("relics", 5),
    "thing_medallion": ("relics", 19), "thing_medallion_green": ("relics", 19), "thing_orb": ("relics", 20), "thing_scroll": ("relics", 21), "thing_ship": ("new96", 94), "thing_wand": ("relics", 14),
}

# How an original is lifted off its card or floor, where the packets' own way of doing it needs to be told.
SPECIAL = {
    "stuffed-head-dark": dict(ground=12), "stuffed-head-yellow": dict(ground=12), "stuffed-head-pale": dict(ground=12), "stuffed-head-green": dict(ground=12),
    "stuffed-head-horned": dict(ground=12), "wall-thing-pale": dict(ground=12), "compendium": dict(ground=12), "die": dict(ground=0),
    "compendium_open": dict(ident="ending-1-the-book"),                  # its best picture is a painting
    "bumper_left": dict(ground=11, crop=(4, 0, 18, 8)), "bumper_right": dict(ground=11, crop=(4, 0, 18, 8)),
    "bucket_white": dict(crop=(72, 131, 92, 144)), "bucket_red": dict(crop=(92, 131, 112, 144)),
}


def manifests() -> list[dict]:
    return [e for kind in ("creatures", "things") for e in json.loads((SPRITES / "manifests" / f"{kind}.json").read_text("utf8"))]


def master(name: str) -> Image.Image:
    sheet, n = MASTERS[name]
    page = Image.open(LANDOR / f"{sheet}.png").convert("RGBA")
    columns = page.width // 96
    figure = page.crop((96 * (n % columns), 96 * (n // columns), 96 * (n % columns) + 96, 96 * (n // columns) + 96))
    figure = enlarged(figure.crop(figure.getchannel("A").getbbox()), normalize.CELL)
    sheet = Image.new("RGB", (normalize.CANVAS_W, normalize.CANVAS_H), MAGENTA)
    sheet.paste(figure, (516, 200), figure)
    grid, _ = normalize.extract_clean_grid(sheet)
    normalize.normalize_outlines(grid)
    done = normalize.render_aligned(grid, "centre" if name.startswith("thing_") and name != "thing_ship" else "feet", views=1)[0]
    if name.endswith("_green"):
        ground = ImageChops.difference(done, Image.new("RGB", done.size, MAGENTA)).convert("L").point(lambda v: 0 if v else 255)
        done.paste(GREEN, (0, 0), ground)
    return done


def original(entry: dict) -> Image.Image | None:
    if not entry.get("original") or entry["id"] == "compendium_closed":    # the original shows it only open
        return None
    how = dict(SPECIAL.get(entry["id"]) or SPECIAL.get(entry["original"], {}))
    ident = how.pop("ident", entry["original"])
    figure = Thing("", ident, entry.get("original_frame"), **how).send
    scale = max(1, int(min(900 / figure.width, 640 / figure.height)))
    page = Image.new("RGB", (normalize.CANVAS_W, normalize.CANVAS_H), GREEN if entry.get("chroma_key") == "green" else MAGENTA)
    figure = enlarged(figure, scale)
    page.paste(figure, ((page.width - figure.width) // 2, (page.height - figure.height) // 2), figure)
    return page


def main() -> int:
    check, wrong = "--check" in sys.argv, 0
    entries = manifests()
    used = {e.get("master") or e.get("manner") for e in entries} - {None}
    for name in sorted(used ^ set(MASTERS)):
        print(f"{name}: " + ("no entry uses this master" if name in MASTERS else "an entry names it, and it is not made here"))
        wrong += name in MASTERS or not (SPRITES / "master" / f"{name}.png").exists()       # one adopted from out_6x is as good
    wanted = {SPRITES / "master" / f"{name}.png": master(name) for name in MASTERS}
    wanted |= {SPRITES / "originals" / f"{e['id']}.png": picture for e in entries if (picture := original(e))}
    for path, picture in wanted.items():
        if check:
            there = Image.open(path).convert("RGB") if path.exists() else None
            if there is None or there.tobytes() != picture.tobytes():
                print(f"{path.name} is not what this script makes")
                wrong += 1
        else:
            path.parent.mkdir(exist_ok=True)
            saved(picture).save(path, optimize=True)
    print(f"{len(MASTERS)} masters, {len(wanted) - len(MASTERS)} originals")
    return 1 if wrong else 0


if __name__ == "__main__":
    sys.exit(main())
