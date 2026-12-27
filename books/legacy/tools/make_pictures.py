"""The original's pictures, laid out for a game and for whoever draws the new ones. Writes data/pictures/.

Everything is at the original size, in whole pixels, as indexed PNGs whose palette entry n is Commodore colour n and
entry 16 is see-through. "large" is the same picture enlarged without smoothing.
"""
from __future__ import annotations

import json
from collections import Counter

import things
from lib import darkroom as d
from lib.basic import programs, run_print, to_codes
from lib.image import decode
from lib.research import DATA, load_address, original, slug, write_json

OUT = DATA / "pictures"
ART, SHEETS = [], []
scalars, arrays = decode()

TILE_SETS = {
    "town-brick": dict(file="110", scene="Cobbleton, Alanville, Grand Ledge, Thornberry, Mazelton, Laingsburg, Holy Point", source="154:960, SYS 6172,0"),
    "town-stone": dict(file="111", scene="Isle City, Big Rapids, Thompson Crossing, Merchant Square, Eagle Hollow", source="154:960, SYS 6172,1"),
    "castle": dict(file="12C", scene="the castle, both levels", source="122:25180"),
    "fortress": dict(file="12D", scene="the fortress, both levels", source="122:25180"),
    "overworld": dict(file="115", first=9, second=5, scene="the open country", source="116:3000, 14E:30450; background colours from 14E:30500"),
    "dungeon": dict(file="11F", first=11, second=6, scene="the three dungeons (in dungeon 2 the second background is 9, brown)", source="118:30021; colours 118:30500"),
    "museum": dict(file="13C", first=11, second=8, scene="the museum", source="13A:30073; colours 13A:30500"),
}
SETS = {k: d.TileSet(v["file"], v.get("first"), v.get("second")) for k, v in TILE_SETS.items()}
PICTURE_OF = {"town": d.town_picture, "castle": d.castle_picture, "fortress": d.fortress_picture, "overworld": lambda c: c}


# ---------------------------------------------------------------- the index

def colours(picture):
    return [{"number": c, "name": d.COLOUR_NAMES[c]} for c in d.colours_of(picture)]


def scale_for(width, height):
    longest = max(width, height)
    return 16 if longest <= 64 else 12 if longest <= 96 else 8 if longest <= 200 else 6 if longest <= 260 else 4


def art(group, id, name, how, picture, *, what="", where="", frames=None, frame_names=None, sheet=None, pixels=None, unsure=None, scale=None, **more):
    """One art object: its entry, and its enlarged crop (frames side by side)."""
    shown = d.side_by_side(frames) if frames else picture
    first = frames[0] if frames else picture
    width, height = len(first[0]), len(first)
    scale = scale or scale_for(len(shown[0]), height)
    large = f"large/{group}/{id}.png"
    d.write_png(OUT / large, d.enlarge(shown, scale))
    entry = {"id": id, "group": group, "name": name, "namedBy": how}
    if what:
        entry["what"] = what
    if where:
        entry["where"] = where
    entry |= {"width": width, "height": height}
    if frames:
        entry |= {"frames": len(frames), "frameNames": frame_names}
    entry["colours"] = colours(shown)
    if pixels:
        entry["pixels"] = pixels
    if sheet:
        entry["sheet"] = sheet
    entry["large"] = {"file": large, "scale": scale}
    if unsure:
        entry["unsure"] = unsure
    entry |= more
    ART.append(entry)
    return entry


def sheet(name, cells, columns, width, height, what, **more):
    """Lay pictures out in a grid; returns where each one is."""
    rows = -(-len(cells) // columns)
    page = d.blank(columns * width, rows * height)
    spots = []
    for i, cell in enumerate(cells):
        x, y = i % columns * width, i // columns * height
        if cell is not None:
            d.paste(page, cell, x, y)
        spots.append({"file": f"sheets/{name}.png", "x": x, "y": y, "width": width, "height": height})
    d.write_png(OUT / f"sheets/{name}.png", page)
    SHEETS.append({"file": f"sheets/{name}.png", "what": what, "columns": columns, "cell": [width, height], "cells": len(cells), **more})
    return spots


# ---------------------------------------------------------------- places and the tiles they are made of

def places():
    """Every map as one picture, and which tiles it uses."""
    maps, used = {}, {k: Counter() for k in SETS}
    where = {k: {} for k in SETS}
    listing = []
    for entry in json.loads((DATA / "maps/index.json").read_text())["maps"]:
        if entry["kind"] in ("dungeon", "museum"):
            continue
        value = json.loads((DATA / entry["path"]).read_text())
        rows = [list(bytes.fromhex(r)) for r in value["rows"]]
        views = {"outside": rows}
        if "buildings" in value:
            inside = [r[:] for r in rows]
            for building in value["buildings"]:
                for part in building["parts"]:
                    for j, row in enumerate(part["rows"]):
                        for i, code in enumerate(bytes.fromhex(row)):
                            inside[part["y"] + j][part["x"] + i] = code
            views["inside"] = inside
        picture_of, tiles = PICTURE_OF[value["meaning"]], SETS[value["tileSet"]]
        for view, grid in views.items():
            picture = tiles.draw(grid, picture_of)
            name = f"places/{entry['id'].split('/')[-1]}{'-open' if view == 'inside' else ''}.png"
            d.write_png(OUT / name, picture)
            maps[entry["id"], view] = picture, grid, picture_of
            listing.append({"map": entry["id"], "view": view if "buildings" in value else "whole", "file": name, "width": len(picture[0]), "height": len(picture)})
            for row in grid:
                for code in row:
                    n = picture_of(code)
                    used[value["tileSet"]][n] += 1
                    where[value["tileSet"]].setdefault(n, []) if n not in where[value["tileSet"]] else None
                    if entry["id"] not in where[value["tileSet"]][n]:
                        where[value["tileSet"]][n].append(entry["id"])
    return maps, used, where, listing


SERVICE = {200: "weapons", 201: "armor", 202: "travel", 203: "food", 204: "buy-back", 205: "magic", 206: "healer", 207: "bank", 208: "lender",
           210: "mint", 211: "jail", 212: "fortune teller", 213: "training", 214: "blackjack", 215: "jail", 216: "flip-flop"}


def map_things(maps):
    parts = {k: {} for k in SETS}
    for group, view, listed in (("town-outside", "outside", things.OUTSIDE), ("town-inside", "inside", things.INSIDE),
                                ("castle-and-fortress", "outside", things.KEEPS), ("land", "outside", things.LAND)):
        for id, place, x, y, w, h, name, how, note in listed:
            picture, grid, picture_of = maps[place, view]
            value = json.loads((DATA / f"maps/{place}.json").read_text())
            off = value.get("origin", {"x": 0, "y": 0})
            gx, gy = x - off["x"], y - off["y"]
            cut = d.crop(picture, gx * 8, gy * 8, w * 8, h * 8)
            codes = sorted({picture_of(grid[gy + j][gx + i]) for j in range(h) for i in range(w)})
            for n in codes:
                parts[value["tileSet"]].setdefault(n, []).append(id)
            more = {"cutFrom": {"map": place, "view": view, "x": x, "y": y, "width": w, "height": h}, "tileSet": value["tileSet"], "tiles": codes}
            if group == "town-outside" and id.startswith(("building", "keep", "church", "farmhouse", "gatehouse", "mansion", "cottage", "bridge-house")):
                inside = maps[place, "inside"][1]
                sold = sorted({SERVICE[inside[gy + j][gx + i]] for j in range(h) for i in range(w) if inside[gy + j][gx + i] in SERVICE})
                more["inside"] = sold or "nothing sold"
            art(group, id, name, {"game": "the game", "eye": "eye", "?": "nobody"}[how], cut, where=value["name"], what=note if how != "?" else "",
                unsure=note if how == "?" else None, pixels="double-wide", **more)
    # an open chest is made by the program, never drawn in a map
    chest = [[159, 160, 161], [164, 163, 162]]
    art("castle-and-fortress", "chest-open", "Treasure chest, open", "the game", SETS["castle"].draw(chest), where="the castle, once a chest has been opened",
        what="tiles 159..164 (SYS 6214)", pixels="double-wide", tileSet="castle", tiles=[159, 160, 161, 162, 163, 164])
    for n in range(159, 165):
        parts["castle"].setdefault(n, []).append("chest-open")
    empty = [[164, 165], [166, 167]]
    art("castle-and-fortress", "scroll-stand-empty", "The stand without the Compendium", "the game", SETS["fortress"].draw(empty), where="the fortress, after 122:7220 or 122:5200",
        what="tiles 164..167", pixels="double-wide", tileSet="fortress", tiles=[164, 165, 166, 167])
    box = [[148, 149], [150, 151]]
    art("castle-and-fortress", "armour-box-open", "The armour box, open", "the game", SETS["fortress"].draw(box), where="fortress, first level, after 122:11310",
        what="tiles 148..151", pixels="double-wide", tileSet="fortress", tiles=[148, 149, 150, 151])
    for a, b, id in ((164, 168, "scroll-stand-empty"), (148, 152, "armour-box-open")):
        for n in range(a, b):
            parts["fortress"].setdefault(n, []).append(id)
    return parts


PROGRAM_TILES = {  # tiles the program puts into a map, or animates, that no map file holds
    "castle": {**{n: "ice laid by MAGIC ICE (122:20290)" for n in (19, 20, 21)}, **{n: "gas (122:1710)" for n in (23, 24, 25)}},
    "fortress": {**{n: "ice laid by MAGIC ICE (122:20290)" for n in (19, 20, 21)}, **{n: "gas (122:1940)" for n in (23, 24, 25)},
                 107: "gate that slams shut (122:1990)", 108: "gate that slams shut (122:1990)", 75: "sea outside the map's edge (SYS 6190)"},
    "overworld": {n: "sparkle of the water: the picture chip's interrupt moves sea cells through tiles 37..52 (10D $313C)" for n in range(37, 53)},
}
# the open country by tile number: the program's classes (SYS 11264) where it has one, and what the shapes between them join
GROUND = [(0x25, 0x34, "sea"), (0x35, 0x3C, "sea touching land"), (0x3D, 0x5C, "shore"), (0x5D, 0x5E, "forest"), (0x5F, 0x5F, "grass"),
          (0x60, 0x65, "edge of forest and grass"), (0x66, 0x67, "mountains"), (0x68, 0x77, "edge of the mountains (foothills)"), (0x78, 0x79, "desert"),
          (0x7A, 0x89, "edge of the desert"), (0x8A, 0x91, "mountains meeting desert"), (0x92, 0x92, "grass with a red speck"), (0x93, 0x94, "swamp"),
          (0x95, 0x9E, "edge of the swamp"), (0x9F, 0xA2, "town"), (0xA3, 0xA6, "castle"), (0xA7, 0xAA, "museum"), (0xAB, 0xAE, "dungeon mouth"),
          (0xAF, 0xB2, "fortress"), (0xB3, 0xB6, "way back to the museum")]
OUTSIDE_TILES = {"castle": (104, 191, 71), "fortress": (75, 104)}


def tile_entries(used, where, parts):
    report = {"what": "Every tile of every tile set. A set is a file of 192 shapes with a colour each; map code n is drawn as tile n unless maps/meanings.json says otherwise.",
              "sets": {}}
    for name, tiles in SETS.items():
        info = TILE_SETS[name]
        cells = [tiles.tile(n) for n in range(192)]
        sheet("tiles-" + name, cells, 16, 8, 8, f"the 192 tiles of {name}, tile n at column n%16, row n//16", tileSet=name)
        entries, idle = [], []
        for n in range(192):
            picture, count = tiles.tile(n), used[name][n]
            by_program = PROGRAM_TILES.get(name, {}).get(n)
            on_edge = n in OUTSIDE_TILES.get(name, ())
            if name in ("dungeon", "museum") or not (count or by_program or n in parts[name] or on_edge):
                idle.append(n)
                continue
            large = f"large/tiles-{name}/{n:03d}.png"
            d.write_png(OUT / large, d.enlarge(picture, 16))
            entry = {"tile": n, "cells": count, "maps": where[name].get(n, []), "colours": colours(picture),
                     "pixels": "double-wide" if tiles.colours[n] & 8 else "fine", "large": large}
            if parts[name].get(n):
                entry["partOf"] = parts[name][n]
            if name == "overworld":
                entry["ground"] = next(word for low, high, word in GROUND if low <= n <= high)
            if by_program:
                entry["madeBy"] = by_program
            if on_edge and not count:
                entry["madeBy"] = "drawn outside the map's edge (SYS 6190)"
            if not parts[name].get(n) and not by_program and not on_edge and "ground" not in entry:
                entry["unsure"] = "not named: it is in no art object of index.json"
            entries.append(entry)
        note = {"dungeon": "pieces of the corridor in perspective; the drawing code (file 119) puts them together. See the views in index.json.",
                "museum": "pieces of the museum corridor in perspective; the drawing code (file 13B) puts them together. See the views in index.json."}.get(name)
        report["sets"][name] = {"file": info["file"], "sheet": f"sheets/tiles-{name}.png", "scene": info["scene"], "loadedBy": info["source"],
                                "backgroundColours": [0, tiles.first, tiles.second], "backgroundColoursInFile": list(tiles.in_file),
                                "colourOfTile": tiles.colours, **({"note": note} if note else {}), "tiles": entries,
                                "notInAnyMap": idle}
    return report


# ---------------------------------------------------------------- tiles that move

def moving_tiles():
    """File 123 rewrites a few tiles while you walk the castle and the fortress. Run it and keep every shape it makes."""
    names = {("castle", 116): "Water of river and fountains", ("castle", 23): "Gas cloud", ("castle", 8): "Pulsing floor",
             ("castle", 10): "Running floor, first tile", ("castle", 11): "Running floor, second tile", ("castle", 12): "Running floor, third tile",
             ("fortress", 116): "Foul water", ("fortress", 23): "Gas cloud", ("fortress", 26): "Moving tunnel floor"}
    note = {("castle", 8): "THE FLOOR PULSES AROUND YOU (tiles 8, 10..12; 122:6040)", ("castle", 10): "tiles 10, 11, 12 run together; THE FLOOR PULSES AROUND YOU"}
    for setname, file_id, entry in (("castle", "12C", 0xBA00), ("fortress", "12D", 0xBA03)):
        machine = d.Machine(file_id, ("123", 0xBA00))
        seen = {n: [] for s, n in names if s == setname}
        pool = {116: range(116, 121), 23: range(23, 26)}
        for _ in range(1500):
            for n in seen:
                for m in pool.get(n, [n]):
                    shape = bytes(machine.m[0x0A00 + 8 * m:0x0A08 + 8 * m])
                    if shape not in seen[n] and shape not in ([SETS[setname].shapes[8 * m:8 * m + 8]] if n in pool else []):
                        seen[n].append(shape)
            machine.call(entry)
        for n, shapes in seen.items():
            tiles = SETS[setname]
            frames = [d.glyph(s, tiles.colours[n], 0, tiles.first, tiles.second) for s in (shapes if n not in (8, 10, 11, 12, 26) else shapes)]
            shared = n in pool
            art("moving-tiles", f"{setname}-tile-{n}", names[setname, n], "the game" if (setname, n) in note or n in (116, 23, 26) else "eye", None, frames=frames,
                frame_names=[f"shape {i + 1}" for i in range(len(frames))], what=note.get((setname, n), ""), where="the " + setname, pixels="double-wide",
                tileSet=setname, tiles=list(pool.get(n, [n])),
                order="any shape at random, for one of the tiles at a time" if shared else "in this order, over and over", madeBy="file 123, run by the interrupt")
    # the sea: cells wander through tiles 37..52
    tiles = SETS["overworld"]
    art("moving-tiles", "overworld-sea", "Glints on the sea", "eye", None, frames=[tiles.tile(n) for n in range(37, 53)], frame_names=[f"tile {n}" for n in range(37, 53)],
        what="a cell of sea is given tile 41..52 at random and then steps down to 37", where="the open country", pixels="double-wide", tileSet="overworld",
        tiles=list(range(37, 53)), order="downward, one step every few frames (SYS 11285 sets how many and how fast)", madeBy="10D $313C")


# ---------------------------------------------------------------- people, rafts, Pegasus

def figure(data, n, colour):
    rows = []
    for y in range(14):
        word = data[n * 28 + 2 * y] << 8 | data[n * 28 + 2 * y + 1]
        rows.append([colour if word >> (15 - x) & 1 else d.CLEAR for x in range(16)])
    return rows


def people():
    base = original("10C")
    flying = bytearray(base)
    at = load_address("132") - load_address("10C")
    flying[at:at + len(original("132"))] = original("132")
    walk = ["standing or walking north or south", "walking north or south, second step", "walking north or south, third step",
            "walking west 1", "walking west 2", "walking west 3", "walking east 1", "walking east 2", "walking east 3", "standing, facing west", "standing, facing east"]
    order = {"northAndSouth": [0, 1, 0, 2], "west": [3, 4, 5], "east": [6, 7, 8], "standing": {"northOrSouth": 0, "west": 9, "east": 10}}
    spots = sheet("figures", [figure(base, n, 1) for n in range(20)], 10, 16, 14, "file 10C: people (0..10), a raft under sail west (11..13) and east (14..16), a raft at rest (17..19)")
    sheet("figures-pegasus", [figure(flying, n, 1) for n in range(20)], 10, 16, 14, "the same with file 132 loaded over it: Pegasus west (11..13), east (14..16)")
    cast = [
        ("hero", "The hero", 1, "every place seen from above", "SYS 5891 second argument: 1 (14E:30455, 154:920, 122:320)"),
        ("hero-invisible", "The hero after eating magic seeds", 11, "castle", "V3=11 (122:20302)"),
        ("hero-guard-armour", "The hero in yellow guard armour", 7, "fortress", "V3=7 (122:7025)"),
        ("guard", "Guard", 7, "towns, castle and fortress", "SYS 5891 third argument: 7 (154:920, 122:320)"),
        ("warlord", "The Warlord", 13, "fortress", "SYS 5891,6235,V3,13 (122:7900). He uses the same figure as everyone"),
    ]
    for id, name, colour, where, what in cast:
        art("people", id, name, "the game", None, frames=[figure(base, n, colour) for n in range(11)], frame_names=walk, what=what, where=where, pixels="fine",
            sheet=spots[0] | {"note": "frames 0..10 of the sheet, recoloured"}, order=order)
    art("people", "raft-sailing", "Raft with the hero aboard, under sail", "the game", None, frames=[figure(base, n, 1) for n in range(11, 17)],
        frame_names=["west 1", "west 2", "west 3", "east 1", "east 2", "east 3"], where="the sea", pixels="fine", sheet=spots[11], order={"west": [11, 12, 13, 12], "east": [14, 15, 16, 15]},
        what="facing codes 4 and 5 (10D $2FF8)")
    art("people", "raft-empty", "Raft waiting, with a flag", "the game", None, frames=[figure(base, n, 1) for n in range(17, 20)], frame_names=["1", "2", "3"],
        where="the sea's edge", pixels="fine", sheet=spots[17], what="copied to sprite $34C0 in turn (10D $31C2)", order="1, 2, 3, over and over")
    art("people", "pegasus-flying", "Pegasus with the hero, flying", "the game", None, frames=[figure(flying, n, 1) for n in range(11, 17)],
        frame_names=["west 1", "west 2", "west 3", "east 1", "east 2", "east 3"], where="the flight across the sea (14E:3000, 3100)", pixels="fine",
        sheet={"file": "sheets/figures-pegasus.png", "x": 16, "y": 14, "width": 16, "height": 14}, what="file 132 takes the place of the raft (14E:30470)",
        order={"west": [11, 12, 13, 12], "east": [14, 15, 16, 15]})


def creatures():
    data, names = original("179"), arrays["MN$"]["values"]
    cells = []
    for n in range(32):
        record = data[192 + n * 36:192 + n * 36 + 36]
        shape = bytearray(63)
        for row in range(17):
            shape[(row + 4) * 3 + 1:(row + 4) * 3 + 3] = record[row * 2:row * 2 + 2]
        back = bytearray(data[record[35] * 64:record[35] * 64 + 63])
        back[0:3] = b"\0\0\0"                                        # the routine leaves the first row alone
        cell = d.blank(26, 23)
        d.paste(cell, d.sprite(back, record[34] >> 4), 1, 1)
        d.paste(cell, d.sprite(shape, record[34] & 15), 0, 0)
        cells.append((cell, record))
    spots = sheet("creatures", [c for c, _ in cells], 8, 26, 23, "file 179: the 32 creatures of the open country, creature n at column n%8, row n//8")
    where = {}
    for place, start, count in (("mixed terrain", 3, 4), ("grasslands", 11, 6), ("forest", 17, 4), ("swamp", 21, 4), ("desert", 25, 3), ("foothills and mountains", 28, 4), ("the sea", 7, 4)):
        for n in range(start, start + count):
            where.setdefault(n, []).append(place)
    for n in range(32):
        cell, record = cells[n]
        x, y, w, h = d.bounds(cell)
        lands = where.get(n, [])
        if n < 7:
            lands = (["any land, now and then"] if n >= 3 else ["any land, only as a friendly stranger"]) + lands
        art("creatures", f"creature-{n:02d}-{slug(names[n])}", names[n], "the game", d.crop(cell, x, y, w, h), where="; ".join(lands), pixels="fine", sheet=spots[n],
            what="creature %d of tables/creatures.json" % n, card={"colour": record[34] >> 4, "shape": record[35], "note": "the patch behind the figure is a second sprite in one colour"})


def dungeon_creatures():
    names = programs()["118"][32000][4:].split(",") + programs()["118"][32001][4:].split(",")
    cells = []
    for kind in range(12):
        shots = []
        for distance in (1, 2, 3, 4, 5):
            machine = dungeon_machine(1, "120" if kind < 6 else "121")
            machine.call(0x6C8C, 2 + distance, 1, kind % 6)
            machine.call(0x6C80, 1, 2, 1, 1)
            shot = machine.screen(show=("sprites",))
            if d.colours_of(shot):
                shots.append(shot)
        cuts = [d.crop(s, *d.bounds(s)) for s in shots]
        cells.append(cuts)
    width, height = max(len(c[0]) for cs in cells for c in cs), max(len(c) for cs in cells for c in cs)
    deep = max(len(cs) for cs in cells)
    spots = sheet("dungeon-creatures", [cs[i] if i < len(cs) else None for cs in cells for i in range(deep)], deep, width, height,
                  "files 120 and 121, drawn by the original's own code (119): creature n in row n, from one step away on the left to the farthest on the right")
    for kind in range(12):
        art("dungeon-creatures", f"dungeon-creature-{kind:02d}-{slug(names[kind])}", names[kind], "the game", None, frames=cells[kind],
            frame_names=[f"{i + 1} step{'s' if i else ''} away" for i in range(len(cells[kind]))], where="dungeon levels " + ("1 to 4" if kind < 6 else "5 to 8"),
            pixels="double-wide", sheet=spots[kind * deep], what="kind %d of tables/dungeon-creatures.json; made of up to eight sprites" % kind)


# ---------------------------------------------------------------- views: dungeon and museum

VIEW = (128, 8, 184, 136)


def dungeon_machine(number=1, monsters="120"):
    machine = d.Machine("11A", "119", "11F", {1: "11C", 2: "11D", 3: "11E"}[number], (monsters, 0x74EE))
    machine.m[0x2200 + len(original("11C")):0x2A00] = b"\xff" * (0x2A00 - 0x2200 - len(original("11C")))
    machine.m[0xD021:0xD024] = bytes([0, 11, 9 if number == 2 else 6])
    machine.m[0xD015] = machine.m[0xD01C] = 255
    machine.call(0x6C92)
    return machine


def views():
    dungeon = "dungeon-views"
    for id, name, args in (("corridor", "Corridor", (1, 2, 1, 1)), ("corridor-brown", "Corridor in the catacombs of Armak", None)):
        if args:
            machine = dungeon_machine(1)
            machine.call(0x6C80, *args)
        else:
            machine = dungeon_machine(2)
            level, x, y, face = longest_corridor(machine)
            machine.call(0x6C80, level, x, y, face)
        art(dungeon, id, name, "eye", d.crop(machine.screen(show=("characters",)), *VIEW), where="dungeons 1 and 3" if args else "dungeon 2", pixels="double-wide",
            what="the original's own view, 23 by 17 characters", scale=6)
    machine = dungeon_machine(1)
    machine.call(0x6C80, 1, 0, 3, 0)
    names = {9: "Poison gas vent", 10: "Floor hole", 11: "Slime splotch", 12: "Trip wire", 13: "Ceiling hole", 14: "Treasure chest", 15: "Box"}
    for code, name in names.items():
        frames, labels = [], []
        for distance in (0, 1, 2, 3):
            pictures = []
            for cell in (0, code):
                machine = dungeon_machine(1)
                machine.m[0x2200 + 16 + 2 + distance] = cell
                machine.call(0x6C80, 1, 2, 1, 1)
                pictures.append(d.crop(machine.screen(show=("characters",)), *VIEW))
            empty, full = pictures
            only = [[b if a != b else d.CLEAR for a, b in zip(r, s)] for r, s in zip(empty, full)]
            if d.colours_of(only):
                x, y, w, h = d.bounds(only)
                frames.append(d.crop(full, x, y, w, h))
                labels.append("underfoot" if distance == 0 else f"{distance} step{'s' if distance > 1 else ''} away")
        art("dungeon-things", f"dungeon-{slug(name)}", name, "the game", None, frames=frames, frame_names=labels, where="dungeons", pixels="double-wide",
            what=f"cell code {code} (118:4102-4108). Cut from the view by comparing it with an empty corridor, so the corridor shows round it")
    machine = dungeon_machine(1)
    for i, (cell, code) in enumerate(((3, 14), (4, 9), (5, 15))):
        machine.m[0x2200 + 16 + cell] = code
    machine.call(0x6C8C, 5, 1, 3)
    machine.call(0x6C80, 1, 2, 1, 1)
    art(dungeon, "corridor-with-things", "Corridor with a chest, a vent and a creature", "eye", d.crop(machine.screen(), *VIEW), where="dungeons 1 and 3", pixels="double-wide",
        what="an arrangement made for this picture, drawn by the original's code", scale=6)

    # the museum
    spots = [("museum-corridor", "Museum corridor with torches and a display case at the side", 7, 5, 3), ("museum-case-ahead", "Display case straight ahead", 8, 3, 2),
             ("museum-case-far", "Display case at the end of a corridor", 6, 14, 2), ("museum-long-corridor", "Long corridor", 20, 1, 1),
             ("museum-door", "A door without a knob, the way outside", 12, 28, 0), ("museum-door-side", "The same kind of door, seen at the side", 8, 1, 1),
             ("museum-blank-wall", "Museum wall straight ahead", 11, 26, 2)]
    for id, name, x, y, face in spots:
        machine = museum_machine()
        machine.call(0x7560, x, y, face)
        for _ in range(6):
            machine.call(0x7563)
        art("museum-views", id, name, "the game" if id == "museum-door" else "eye", d.crop(machine.screen(), *VIEW), where=f"museum, standing at {x},{y} facing {['north', 'east', 'south', 'west'][face]}",
            pixels="double-wide", what="the original's own view", scale=6)
    flames = []
    for tick in range(0, 48):
        machine = museum_machine() if tick == 0 else machine
        if tick == 0:
            machine.call(0x7560, 7, 5, 3)
        machine.call(0x7563)
        shot = machine.screen(show=("sprites",))
        if d.colours_of(shot):
            cut = d.crop(shot, *d.bounds(shot))
            if cut not in flames:
                flames.append(cut)
    art("museum-things", "torch-near", "Torch on the wall, near", "the game", None, frames=flames[:8], frame_names=[f"flame {i + 1}" for i in range(len(flames[:8]))], where="museum",
        pixels="double-wide", what="A TORCH CRACKLES NEARBY (13A:4070). Two sprites, the flame moved by the interrupt; more shapes exist when the torch is farther off")


def museum_machine():
    machine = d.Machine("13B", "13C")
    m = machine.m
    m[0xD021:0xD024] = bytes([0, 11, 8])
    m[0xD015] = m[0xD01C] = 255
    m[0xD025], m[0xD026] = 11, 7
    for i in (0, 2, 4, 6):
        m[0xD027 + i], m[0xD028 + i] = 1, 14
    m[0x07F8:0x0800] = bytes(range(208, 216))
    m[0x756E], m[0x7570], m[0x756C], m[0x756D] = 3, 2, 1, 1
    return machine


def longest_corridor(machine):
    best = (0, 1, 1, 1, 1)
    step = [(0, -1), (1, 0), (0, 1), (-1, 0)]
    for level in range(8):
        cell = lambda x, y: machine.m[0x2200 + level * 256 + (y & 15) * 16 + (x & 15)]
        for y in range(16):
            for x in range(16):
                for face, (dx, dy) in enumerate(step):
                    run = 0
                    while run < 8 and cell(x + dx * run, y + dy * run) == 0:
                        run += 1
                    if run > best[0]:
                        best = (run, level + 1, x, y, face)
    return best[1:]


# ---------------------------------------------------------------- full pictures

def exhibit_memory(*files):
    m = bytearray(65536)
    m[0x0800:0x0A00] = original("108")
    m[0x0A00:0x0A00 + len(original("13C"))] = original("13C")
    m[0x0AD0:0x0C01] = bytes(0x0C01 - 0x0AD0)                        # 13A:4705
    for file_id in files:
        at = load_address(file_id)
        m[at:at + len(original(file_id))] = original(file_id)
    return m


def exhibit_picture(m):
    out = d.blank(120, 64)
    for i in range(120):
        code = m[0x0D98 + i]
        d.paste(out, d.glyph(m[0x0800 + 8 * code:0x0808 + 8 * code], m[0x0DB5 + code] & 15, 0, 11, 8), i % 15 * 8, i // 15 * 8)
    return out


def exhibits():
    titles = [t[3:].decode("ascii") for t in original("13B")[0x1F59:0x2100].split(b"\0")[:16]]
    shows = [(0, 1, ["13D"], "the pedestal, with nothing on it"), (0, 2, ["13D", "175"], "the pedestal with the Compendium and the four guard jewels, once EX%(0)>0"),
             (1, 1, ["13E"], "the stone knife, first visit"), (1, 2, ["13F"], "the staff of sacrifice, second visit")]
    shows += [(n, 1, [f"{0x13E + n:X}"], "") for n in range(2, 16)]
    cells, entries = [], []
    for number, visit, files, note in shows:
        m = exhibit_memory(*files)
        assert int(files[0], 16) == 0x13D + number + (number > 1) + (number == 1 and visit == 2)          # 13A:4710
        frames = [exhibit_picture(m)]
        if m[0x0AD7]:                                                # the frame swap of 13B $75CD
            phase, half = 0, []
            for _ in range(6):
                phase ^= 0x60
                m[0x0B98:0x0BF8], m[0x0AD8 + phase:0x0B38 + phase] = bytes(m[0x0AD8 + phase:0x0B38 + phase]), bytes(m[0x0B98:0x0BF8])
                p = exhibit_picture(m)
                if p not in frames:
                    frames.append(p)
        id = f"exhibit-{number:02d}-{slug(titles[number])}" + ("-second" if visit == 2 else "")
        entries.append((id, number, visit, files, note, frames, m[0x0AD7]))
        cells.append(frames[0])
    spots = sheet("exhibits", cells, 6, 120, 64, "the pictures behind the museum's glass, 15 by 8 characters each")
    for (id, number, visit, files, note, frames, speed), spot in zip(entries, spots):
        many = len(frames) > 1
        art("exhibits", id, titles[number] + (", second picture" if visit == 2 else ""), "the game", None if many else frames[0], frames=frames if many else None,
            frame_names=[f"frame {i + 1}" for i in range(len(frames))] if many else None, where=f"museum, exhibit {number}", what=note, pixels="double-wide",
            sheet=spot, files=files, exhibit=number, **({"frameEvery": f"{speed} sixtieths of a second"} if many else {}), scale=8)


def ending():
    """131:220-234 copies five pictures into the same frame."""
    moves = [("the-book", 0x57D0, 0x59A0, 0x0C98, 1, "The open Compendium"), ("burning-town", 0x59A7, 0x5D38, 0x0AD7, 2, "A town burning in a valley"),
             ("the-peasant", 0x5568, 0x57D0, 0x0C00, 3, "A figure against the rising sun"), ("dungeon-door", 0x8100, 0x8320, 0x0C48, 4, "The dungeon door of exhibit 9"),
             ("warlord-with-scroll", 0x5D38, 0x6000, 0x0BA0, 5, "A dark figure with the scroll and the hero with his sword raised")]
    cells = []
    for id, start, end, to, number, name in moves:
        m = exhibit_memory("133")
        door = original("147")
        m[0x8100:0x8100 + len(door)] = door                          # 13A:4455
        m[to:to + end - start + 1] = m[start:end + 1]
        cells.append((id, number, name, exhibit_picture(m)))
    spots = sheet("ending", [c[3] for c in cells], 5, 120, 64, "file 133 (and exhibit 9 again): the pictures of the ending")
    for (id, number, name, picture), spot in zip(cells, spots):
        art("ending", f"ending-{number}-{id}", name, "eye", picture, where=f"the ending, picture {number} (131:220-234)", pixels="double-wide", sheet=spot, scale=8,
            what="shown with the words named in text/programs.json, 131:1000 on")


def title():
    machine = d.Machine()
    m, data = machine.m, original("113")
    m[0x6A00:0x6A00 + len(data)] = data
    for start, end, to in ((0x7940, 0x7C0C, 0x1300), (0x7550, 0x7938, 0x8000), (0x70C0, 0x7548, 0xB900), (0xB900, 0xBD88, 0x7200)):  # 104:510-520
        machine.copy(start, end, to)
    machine.call(0x1300)
    # the interrupt at $1516 changes the character set and two colours three times down the screen
    band = lambda y: (0x7000, [0, 1, 1]) if y < 3 else (0x7000, [0, 2, 7]) if y < 72 else (0x6800, [0, 1, 12]) if y < 186 else (0x6800, [0, 1, 13])
    look = dict(screen=0x7C00, bank=0x4000, characters_at=lambda y: band(y)[0], backgrounds_at=lambda y: band(y)[1])
    art("full-pictures", "title", "The title picture: the museum", "the game", machine.screen(**look), where="when the program starts (104:500-540, file 113)", pixels="double-wide", scale=8,
        what="LEGACY OF THE ANCIENTS over the front of the museum, with four waving flags")
    flags = [d.sprite(m[0x7A00 + 64 * n:0x7A3F + 64 * n], 2) for n in range(8)]
    art("full-pictures", "title-flag", "The waving flag of the title", "the game", None, frames=[d.crop(f, 0, 0, 16, 21) for f in flags], frame_names=[f"{n + 1}" for n in range(8)],
        where="title picture", what="eight shapes, one every four sixtieths of a second; of the four flags the outer two are red and the inner two blue, each a different step ahead", pixels="fine")


def games():
    source = programs()
    # Flip-Flop
    machine = d.Machine()
    machine.load("170", 0x6000)
    machine.load("171")
    machine.copy(0x6000, 0x62E8, 0x0A00)
    machine.copy(0x62E8, 0x6344, 0x1000)
    machine.m[0xD021:0xD024] = bytes([0, 1, 11])
    for i in range(1000):
        machine.m[0x0400 + i], machine.m[0xD800 + i] = 32, 1
    machine.call(0x5000)
    machine.call(0x5012)
    board = machine.screen()
    art("gaming-houses", "flip-flop-board", "The Flip-Flop board", "the game", d.crop(board, 0, 0, 320, 160), where="Flip-Flop parlours (16F, files 170 and 171)", pixels="double-wide", scale=4,
        what="32 bumpers in rows of 1,2,3,4,5,6,5,6, all pointing right as at the start; the ball waits above")
    # ask the program itself to flip bumpers, and photograph both states
    machine.call(0x5000)
    first = machine.screen(show=("characters",))
    spot = (machine.m[0x5112] | machine.m[0x5113] << 8) - 0x0400
    x, y = spot % 40 * 8, spot // 40 * 8
    machine.m[0x0314:0x0316] = bytes([0x31, 0xEA])                  # the interrupt goes on to the system's own
    machine.call(0x5003, 0)
    for _ in range(400):
        machine.call(0x5152)
        if machine.m[0x0400 + spot] & 1 == 0:
            break
    machine.call(0x5325, 200)                                        # slow the flipping down, so that its white flash ends
    machine.call(0x5152)
    second = machine.screen(show=("characters",))
    art("gaming-houses", "flip-flop-bumper", "Bumper", "the game", None, frames=[d.crop(first, x - 8, y, 24, 8), d.crop(second, x - 8, y, 24, 8)],
        frame_names=["purple: sends the ball right", "green: sends it left"], where="Flip-Flop", pixels="double-wide", what="16F:10100-10110")
    machine.call(0x5012)
    ball = d.sprite(machine.m[0x3400:0x343F], 7)
    x, y, w, h = d.bounds(ball)
    art("gaming-houses", "flip-flop-ball", "Ball", "the game", d.crop(ball, x, y, w, h), where="Flip-Flop", pixels="fine", what="drawn by 171 $5350")

    # Blackjack: the cards are printed characters
    machine = d.Machine("16E")
    machine.m[0xD021:0xD024] = bytes([0, 14, 1])
    face_down = [c for n in range(96, 109, 4) for c in (n, n + 1, n + 2, n + 3, 157, 157, 157, 157, 17)]  # 16D:120
    cards = []
    for value in range(1, 12):
        for i in range(1000):
            machine.m[0x0400 + i] = 32
        machine.print([150], at=(2, 2))
        machine.print(face_down)
        if value < 11:
            n = (value + (8 if value > 4 else 0)) * 4                # 16D:1030
            machine.print([145, 145, 145, 29, 108 + n, 109 + n, 157, 157, 17, 110 + n, 111 + n])
        cards.append(d.crop(machine.screen(), 16, 16, 32, 32))
    spots = sheet("cards", cards, 11, 32, 32, "file 16E: ace, 2 to 10, and the blank card shown for the dealer's hidden one. There are no jacks, queens or kings: every card above ten counts and shows as ten")
    for value, (card, spot) in enumerate(zip(cards, spots), 1):
        art("gaming-houses", f"card-{value:02d}" if value < 11 else "card-hidden", "Ace" if value == 1 else f"Card {value}" if value < 11 else "The dealer's hidden card", "the game", card,
            where="Blackjack (16D)", pixels="double-wide", sheet=spot)

    # Stones of Wisdom: title strip and dice
    machine = d.Machine("178")
    machine.m[0xD021:0xD024] = bytes([0, 8, 6])
    machine.left = 2                                                 # SYS49221,19,23,2,38 (177:9020)
    lines = source["177"]
    machine.print([], at=(4, 1))
    run_print(machine, lines[24010].split("SYS49263,4,1:")[1])
    machine_home = lines[24040]
    run_home(machine, machine_home)
    for _ in range(2):
        run_print(machine, lines[24070].split("TO1:")[1])
    run_print(machine, lines[24080])
    art("gaming-houses", "stones-of-wisdom-title", "The title strip of Stones of Wisdom", "the game", d.crop(machine.screen(), 0, 0, 320, 40), where="Stones of Wisdom (177, file 178)", pixels="double-wide", scale=4)
    dice = []
    for pips in range(7):
        machine.print([], at=(4, 14))
        run_print(machine, lines[400].split("Q,N:")[1])
        machine.print(to_codes(r"\x9B\x91\x91\x91\x9D\x9D\x9D"))
        if pips:
            run_print(machine, lines[440 + pips])
        dice.append(d.crop(machine.screen(), 32, 112, 40, 32))
    spots = sheet("dice", dice, 7, 40, 32, "file 178: the dice of Stones of Wisdom, blank (hidden) and 1 to 6")
    art("gaming-houses", "die", "Die", "the game", None, frames=dice, frame_names=["hidden"] + [str(n) for n in range(1, 7)], where="Stones of Wisdom", pixels="double-wide", sheet=spots[0])

    stadium()


def run_home(machine, source):
    """177:24040 sends the cursor home half way; home is the corner of the screen, not of the window."""
    before, after = source.split('PRINT"\\x13')
    run_print(machine, before.rstrip(":"))
    machine.print([], at=(0, 0))
    run_print(machine, 'PRINT"' + after)


def stadium():
    class Ready(Exception):
        pass

    def ready(cpu):
        raise Ready

    def play(mode, frames):
        machine = d.Machine("173", "176")
        machine.copy(0x6500, 0x6830, 0x0D60)                         # 172:123
        machine.call(0x7050)
        machine.cpu.hooks[0x79A5] = machine.cpu.hooks[0xC0AF]
        machine.cpu.hooks[0x71BD] = ready
        machine.arguments = [20, 4, 2, 0, mode]
        try:
            machine.cpu.call(0x7053, 20_000_000)
        except Ready:
            pass
        machine.cpu.hooks[0x79AC] = lambda cpu: None
        machine.cpu.sp = 0xF0
        for _ in range(frames):
            machine.call(0x721F)
        return machine

    for mode, id, name in ((0, "stadium-armor", "The stadium, armor training"), (1, "stadium-weapon", "The stadium, weapon training")):
        machine = play(mode, 180)
        art("training", id, name, "the game", machine.screen(), where="training schools (172, files 173 and 176)", pixels="double-wide", scale=4,
            what="the original's own game, three seconds in: firebolts fly at the figure in the middle from four doors")
    machine = play(1, 0)
    m = machine.m
    # 18 sprites unpacked at $6500 (173 $7CF9); the last byte of each is its colour
    frames = [(n, d.sprite(m[0x6500 + 64 * n:0x653F + 64 * n], m[0x653F + 64 * n] & 15, (8, 7))) for n in range(18)]
    cells = [f for _, f in frames]
    spots = sheet("stadium", cells, 9, 24, 21, "file 176 unpacked: the moving things of the stadium, number n at column n%9, row n//9")
    group = {}
    for n, f in frames:
        if d.colours_of(f):
            group[n] = d.crop(f, *d.bounds(f))
    art("training", "stadium-moving-things", "Firebolts and arrows, every shape in the file", "eye", None, frames=list(group.values()), frame_names=[f"shape {n}" for n in group], where="training schools",
        pixels="double-wide", sheet=spots[0], what="firebolts from each side in several shapes, and the arrows of weapon training",
        unsure="which shape follows which was not traced; watch stadium-armor and stadium-weapon")
    # the figure in the middle is six characters
    for mode, id, name in ((0, "stadium-figure-armor", "The figure with a shield"), (1, "stadium-figure-weapon", "The figure with a bow")):
        frames = []
        for face in range(4):
            machine = play(mode, 0)
            machine.m[0x7E37] = face
            machine.call(0x7831)
            shot = machine.screen(show=("characters",))
            at = 0x05CB - 0x0400
            frames.append(d.crop(shot, at % 40 * 8 - 8, at // 40 * 8, 32, 24))
        art("training", id, name, "eye", None, frames=frames, frame_names=["up", "right", "down", "left"], where="the middle of the stadium", pixels="double-wide",
            what="characters, not a sprite (173 $7831)")


# ---------------------------------------------------------------- letters

def letters():
    game, front = original("108"), original("105")
    cells = [d.glyph(game[8 * n:8 * n + 8], 1, d.CLEAR) for n in range(64)]
    sheet("letters", cells, 16, 8, 8, "file 108: the game's letters, screen code n at column n%16, row n//16: @ A..Z [ pound ] arrows, then space ! \" # $ % & ' ( ) * + , - . / 0..9 : ; < = > ?", original="108")
    cells = [d.glyph(front[8 * n:8 * n + 8], 1, d.CLEAR) for n in range(len(front) // 8)]
    sheet("letters-front-end", cells, 16, 8, 8, "file 105, loaded at $0C08: the letters of the opening menus in reverse, and the pieces of the words LEGACY OF THE ANCIENTS above them", original="105")
    art("letters", "letters", "The game's letters", "the game", d.side_by_side([d.crop([sum((d.glyph(game[8 * (r * 16 + c):8 * (r * 16 + c) + 8], 1, 0)[y] for c in range(16)), []) for r in range(4) for y in range(8)], 0, 0, 128, 32)]),
        where="everywhere", pixels="fine", what="64 shapes; the original has capital letters only", sheet={"file": "sheets/letters.png", "x": 0, "y": 0, "width": 128, "height": 32}, scale=8)


def main():
    if OUT.exists():
        for old in sorted(OUT.rglob("*.png")):
            old.unlink()
    ART.clear()
    SHEETS.clear()
    title()
    people()
    creatures()
    dungeon_creatures()
    maps, used, where, listing = places()
    parts = map_things(maps)
    moving_tiles()
    views()
    exhibits()
    ending()
    games()
    letters()
    write_json("pictures/tiles.json", tile_entries(used, where, parts))
    ids = [a["id"] for a in ART]
    assert len(ids) == len(set(ids)), [i for i in ids if ids.count(i) > 1]
    write_json("pictures/index.json", {
        "what": "Every art object of the original, one entry each. Paths are relative to data/pictures.",
        "namedBy": {"the game": "the program or its words say what it is", "eye": "named from the picture and where it stands", "nobody": "we cannot say what it is; 'unsure' says what can be seen"},
        "pixels": {"fine": "square pixels, one colour on the background", "double-wide": "pixels two wide and one high, four colours to a cell, as the machine draws them (some cells are fine)"},
        "palette": [{"number": i, "name": n, "rgb": "#%02x%02x%02x" % c} for i, (n, c) in enumerate(zip(d.COLOUR_NAMES, d.PALETTE))],
        "paletteNote": "The machine has 16 colours by number. The RGB values are the research's choice of a display; the numbers are the original.",
        "sheets": SHEETS, "places": listing, "art": ART})
    return len(ART)


if __name__ == "__main__":
    print(main(), "art objects")
