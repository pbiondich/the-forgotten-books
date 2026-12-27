"""Every place in the game as a grid, with what the program knows about it. Writes data/maps/."""
from __future__ import annotations

from lib.research import hex_rows, original, path_of, research_json, rows_of, slug, write_json
from lib.image import decode

# ---------------------------------------------------------------- the open country

OVERWORLDS = [
    {"id": "tarmalon", "file": "14F", "state": 0, "name": "Tarmalon", "named": "research label (Xle), the game never prints a title",
     "what": "The main land. ST%(12)=0."},
    {"id": "three-sisters", "file": "150", "state": 1, "name": "Three Sisters", "named": "exhibit 5 calls the islands THREE SISTERS",
     "what": "The islands reached through exhibit 5, with Eagle Hollow and the Pirate's Lair. ST%(12)=1."},
    {"id": "flight", "file": "151", "state": 2, "name": "Across the sea", "named": "research label (Flight); the game never prints a name",
     "what": "The far land with the fortress, reached on Pegasus (exhibit 13). ST%(12)=3 on the way out, 2 once landed."},
]
# $32F4 in file 10D: where each town stands (interface-ledger/legacy_low_2C00_misc.json, SYS 11294), by town number.
TOWN_AT = [[180, 122], [168, 174], [132, 142], [116, 170], [70, 172], [82, 120], [74, 96], [106, 72], [128, 106], [138, 86], [178, 70], [174, 68]]
PLACE_CLASS = {0x9F: 8, 0xA3: 9, 0xA7: 10, 0xAB: 11, 0xAF: 12, 0xB3: 13}


def expansion():
    table = original("10B")
    return [list(table[i:i + 4]) for i in range(0, len(table), 4)]


def expand(macro_rows):
    table, out = expansion(), []
    for row in macro_rows:
        top, bottom = [], []
        for macro in row:
            a, b, c, d = table[macro]
            top += [a, b]
            bottom += [c, d]
        out += [top, bottom]
    return out


def terrain_class(tiles, x, y):
    """The class of the ground when someone's top-left cell is (x, y), 64..191. SYS 11264, walking (ledger 'walking_S0')."""
    cell = lambda cx, cy: tiles[cy - 64][cx - 64] if 64 <= cx <= 191 and 64 <= cy <= 191 else 0x25
    four = [cell(x, y), cell(x + 1, y), cell(x, y + 1), cell(x + 1, y + 1)]
    if four[0] in PLACE_CLASS:
        return PLACE_CLASS[four[0]]
    count = lambda low, high: sum(low <= c <= high for c in four)
    kind = 0
    for number, hit in ((1, count(0x5F, 0x5F) >= 2), (2, count(0x5D, 0x5E) >= 2), (3, count(0x93, 0x9E) >= 2),
                        (4, count(0x78, 0x89) >= 2), (5, count(0x68, 0x77) >= 1), (6, count(0x66, 0x67) >= 1),
                        (7, count(0x25, 0x34) >= 1 or count(0x25, 0x3C) >= 2)):
        if hit:
            kind = number                                            # a later match replaces an earlier one
    return kind


def overworlds(town_names):
    index = []
    for world in OVERWORLDS:
        raw = original(world["file"])
        macro = rows_of(raw + bytes(4096 - len(raw)), 64)            # BASIC zero-fills $E000..$EFFF before loading a short file
        tiles = expand(macro)
        places = []
        for y in range(128):
            for x in range(128):
                kind = PLACE_CLASS.get(tiles[y][x])
                if kind is None:
                    continue
                at = [x + 64, y + 64]
                place = {"x": at[0], "y": at[1], "class": kind}
                if kind == 8:
                    number = TOWN_AT.index(at)
                    place |= {"goes": "town", "town": number, "map": "towns/" + slug(town_names[number])}
                elif kind in (9, 12):
                    place |= {"goes": "fortress" if world["state"] == 2 else "castle", "map": "fortress-1" if world["state"] == 2 else "castle-1"}
                elif kind == 11:
                    place |= {"goes": "dungeon", "map": "dungeon-1"}
                else:
                    place |= {"goes": "museum", "map": "museum"}
                places.append(place)
        value = {
            "id": world["id"], "kind": "overworld", "name": world["name"], "nameFrom": world["named"], "what": world["what"],
            "file": world["file"], "worldState": world["state"], "tileSet": "overworld", "meaning": "overworld",
            "origin": {"x": 64, "y": 64, "why": "the game's XP and YP are the cell plus 64: rows[YP-64][XP-64] is the top-left cell under the player"},
            "outsideTile": 0x25, "width": 128, "height": 128, "places": places,
            "macroSource": {"width": 64, "height": 64, "rowsFromFile": -(-len(raw) // 64), "bytesFromFile": len(raw), "filledWithMacro": 0},
            "macro": hex_rows(macro),
            "rows": hex_rows(tiles),
            "terrain": ["".join("%x" % terrain_class(tiles, x, y) for x in range(64, 192)) for y in range(64, 192)],
        }
        write_json(f"maps/{world['id']}.json", value)
        index.append({"id": world["id"], "kind": "overworld", "name": world["name"], "path": f"maps/{world['id']}.json", "tileSet": "overworld"})
    return index


# ---------------------------------------------------------------- towns

SHOPS = ["food", "weapons", "armor", "magic", "travel", "healer", "buyback", "fortune", "training", "casino"]
CHARSET_111 = {0, 4, 7, 8, 11}                                        # 154:960  S=-(VC=0ORVC=4ORVC=7ORVC=8ORVC=11)


def towns(town_names):
    parameters = {t["file_id"]: t for t in research_json("town-parameters.json")["towns"] if t["game"] == "legacy"}
    index = []
    for number, name in enumerate(town_names):
        file_id, inside_id = f"{0x156 + 2 * number:X}", f"{0x155 + 2 * number:X}"
        raw, known = original(file_id), parameters[file_id]
        rows, tail = rows_of(raw[:3200], 80), raw[3200:]
        xs, ys = tail[2:34], tail[34:66]
        people = [None if y == 255 or x == 255 else [x, y] for x, y in zip(xs, ys)]
        while people and people[-1] is None:
            people.pop()
        counted = sum(y < 128 for y in ys)                           # SYS 6154: the count is also the limit of every later loop
        overlay = known["overlay_file"]
        assert overlay["file_id"] == inside_id and not overlay["problems"]
        offsets = sorted(int(k) for k in overlay["blocks"])
        buildings = [{"parts": [{"x": r["map_x"], "y": r["map_y"], "width": r["width"], "rows": r["rows"]} for r in overlay["blocks"][str(o)]["rectangles"]]}
                     for o in offsets]
        stock = {}
        for kind in list(range(1, 9)) + list(range(9, 14)):
            bits = tail[66 + kind]
            stock[str(kind)] = {"byte": bits, "qualities": [q for q in range(5) if bits >> q & 1]}
        names = known["names"]
        value = {
            "id": "towns/" + slug(name), "kind": "town", "number": number, "name": name, "file": file_id, "insideFile": inside_id,
            "tileSet": "town-stone" if number in CHARSET_111 else "town-brick", "meaning": "town", "width": 80, "height": 40,
            "entry": {"x": tail[0], "y": tail[1]}, "outsideTile": tail[66],
            "shops": {k: names[i] or None for i, k in enumerate(SHOPS)},
            "parameters": {"guardHitPoints": tail[80], "guardDefenceTimes99": tail[81], "guardAttackTimes99": tail[82], "priceTimes99": tail[83]},
            "stock": stock,
            "people": people, "activePeople": counted,
            "doors": [{"x": d["x"], "y": d["y"], "building": offsets.index(d["block_offset"])} for d in overlay["triggers"]],
            "buildings": buildings,
            "rows": hex_rows(rows),
        }
        if counted < len(people):
            value["peopleNote"] = f"the program counts {counted} people and then only looks at entries 0..{counted - 1}, so entries {counted}..{len(people) - 1} never appear"
        write_json(f"maps/towns/{slug(name)}.json", value)
        index.append({"id": f"towns/{slug(name)}", "kind": "town", "number": number, "name": name, "path": f"maps/towns/{slug(name)}.json", "tileSet": value["tileSet"]})
    return index


# ---------------------------------------------------------------- castle and fortress

CHEST_TABLE_FILE = "legacy_1000-2BFF.json"
KEEPS = [
    {"id": "castle-1", "kind": "castle", "level": 1, "file": "124", "people": "125", "width": 90, "height": 91, "outsideTile": 104,
     "name": "Kelfor Castle, ground level", "arrive": [{"from": "outside", "x": 39, "y": 87}, {"from": "castle-2", "x": 45, "y": 4}], "chests": [0, 28]},
    {"id": "castle-2", "kind": "castle", "level": 2, "file": "126", "people": "127", "width": 90, "height": 91, "outsideTile": 191,
     "name": "Kelfor Castle, private level", "arrive": [{"from": "castle-1", "x": 37, "y": 6}], "chests": [29, 41]},
    {"id": "fortress-1", "kind": "fortress", "level": 1, "file": "128", "people": "129", "width": 112, "height": 73, "outsideTile": 75,
     "name": "The Warlord's fortress, first level", "arrive": [{"from": "outside", "x": 4, "y": 34}], "chests": None},
    {"id": "fortress-2", "kind": "fortress", "level": 2, "file": "12A", "people": "12B", "width": 112, "height": 73, "outsideTile": 75,
     "name": "The Warlord's fortress, second level", "arrive": [{"from": "fortress-1", "x": 11, "y": 7}], "chests": None},
]
# What the program does to the map while you are there. Read from 122 (BASIC) and the ledger; rectangles are inclusive.
CHANGES = {
    "castle-1": [
        {"when": "tile 194, 228 or 229 underfoot and MAGIC ICE used", "source": "122:20200-20290", "random": True,
         "fills": [{"under": 228, "x": [41, 48], "y": [8, 11]}, {"under": 229, "x": [42, 47], "y": [28, 31]}, {"under": 194, "x": [35, 45], "y": [65, 69]}],
         "with": "19 + INT(RND*3) in every cell: ice, walkable. The rectangles are the ones line 20210-20230 names for the tile underfoot."},
        {"when": "a chest is opened (SYS 6211), or was opened on an earlier visit (SYS 6214)", "source": "122:11020, 122:380", "tiles": "closed 153..158 become 159..164"},
        {"when": "a door is unlocked (SYS 6208)", "source": "122:20100", "tiles": "every tile 165..171 in columns X-1..X+4, rows Y-1..Y+3 becomes the floor tile of that door (see keys)"},
    ],
    "castle-2": [
        {"when": "tile 217 (S0=5) or 202 (S0=6) stepped on", "source": "122:1900-1905", "fills": [{"x": [2, 16], "y": [13, 26]}], "with": 6, "walkable": True},
        {"when": "tile 217 (S0=5) stepped on, after the fill above", "source": "122:1910", "fills": [{"x": [7, 10], "y": [6, 20]}], "with": 2, "walkable": True},
        {"when": "tile 200 (S0=7) stepped on: GAS TRAP", "source": "122:1700-1730", "random": True, "fills": [{"x": [11, 23], "y": [79, 89]}],
         "with": "23 + INT(RND*3): gas, walkable, hurts", "alsoCells": {"cells": [[57, 32], [58, 32], [59, 32]], "with": 165},
         "note": "line 1730 POKEs 31609..31611, which is this spot in the great hall and not a way out of the gas room at (24,83..85). The ledger assumed an exit; the picture says otherwise. Probably a slip in the original; see OPEN.md.",
         "sets": "V2=ST%(19)/4, AF=1"},
        {"when": "tile 242, 232 or 233 underfoot and MAGIC ICE used", "source": "122:20240-20260", "random": True,
         "fills": [{"under": 242, "x": [51, 56], "y": [5, 8]}, {"under": 232, "x": [85, 88], "y": [20, 32]}, {"under": 233, "x": [28, 31], "y": [20, 33]}], "with": "19 + INT(RND*3): ice, walkable"},
    ],
    "fortress-1": [
        {"when": "tile 204 (S0=8) or 205 (S0=9) stepped on, unless ST%(17) already holds the other room", "source": "122:1920-1990", "random": True,
         "gates": [{"under": 204, "x": [39, 41], "y": [22, 27]}, {"under": 205, "x": [44, 46], "y": [22, 27]}],
         "with": "107,108,107 across rows 22 and 27 (blocked); then rows 23..26 of the first room become 23 + INT(RND*3) (gas); on waking rows 22..27 of both rooms become 12",
         "note": "122:1930 reads S=39-5*(S0=9), and a true comparison is -1, so the second room starts at column 44. The gas of line 1940 is laid with S unchanged, so it lies in the room you are in."},
        {"when": "SPEAK on tile 208: the guard comes", "source": "122:4400-4450", "cells": [[25, 50], [26, 50], [27, 50]], "with": "0 while he is there, 79 afterwards; the cell floor x 25..29, y 45..49 changes from 208 to 210"},
        {"when": "the guard is killed (blow meets creature 18)", "source": "122:4500-4580", "cells": [[25, 50], [26, 50], [27, 50]], "with": "0 for good; the cell floor x 25..29, y 45..49 becomes 0"},
        {"when": "the armour box is opened", "source": "122:11310", "cells": [[28, 22], [29, 22], [28, 23], [29, 23]], "with": [148, 149, 150, 151]},
        {"when": "tile 221 (S0=16) stepped on: the Warlord", "source": "122:5000-5220",
         "cells": [[94, 48]], "with": 224, "alsoCells": {"cells": [[99, 47], [100, 47], [99, 48], [100, 48]], "with": [164, 165, 166, 167]},
         "fills": [{"x": [71, 81], "y": [40, 50]}], "fillWith": "40 + INT(RND*4): rock, blocked"},
        {"when": "tile 194 or 209 underfoot and MAGIC ICE used", "source": "122:20205-20206", "random": True, "fills": [{"x": [44, 54], "y": [42, 48]}, {"x": [38, 48], "y": [49, 54]}], "with": "19 + INT(RND*3): ice, walkable"},
        {"when": "tile 255 (S0=13) stepped on: down to the second level", "source": "122:2300-2340", "goes": "fortress-2"},
    ],
    "fortress-2": [
        {"when": "on arrival", "source": "122:2340", "cells": [[10, 7], [10, 8]], "with": [54, 55], "note": "closes the way back"},
        {"when": "tile 199 (S0=17) stepped on", "source": "122:1603", "cells": [[11, 72], [12, 72], [13, 72], [14, 72]], "with": 54, "alsoCells": {"cells": [[11, 70], [12, 70], [13, 70], [14, 70]], "with": 0}, "note": "one-way: the opening shuts behind you"},
        {"when": "tile 225 underfoot and MAGIC ICE used", "source": "122:20202", "random": True, "fills": [{"x": [12, 14], "y": [33, 35]}], "with": "19 + INT(RND*3): ice, walkable; then the compendium's attack begins (122:5500)"},
        {"when": "the compendium is taken", "source": "122:7200-7250", "cells": [[12, 42], [13, 42], [12, 43], [13, 43]], "with": [164, 165, 166, 167],
         "alsoCells": {"cells": [[12, 36], [13, 36], [14, 36]], "with": 40}},
    ],
}


def keeps():
    entries = research_json("interface-ledger/" + CHEST_TABLE_FILE)["entries"]
    chest_table = next(e for e in entries if e.get("address") == 6211)["chest_table_number_x_y"]
    contents = decode()[1]["CC%"]["values"]
    items = decode()[1]["IT$"]["values"]
    index = []
    for keep in KEEPS:
        raw, crowd = original(keep["file"]), original(keep["people"])
        size = keep["width"] * keep["height"]
        xs, ys = crowd[64:128], crowd[128:192]
        people = [None if x == 255 or y == 255 else [x, y] for x, y in zip(xs, ys)]
        while people and people[-1] is None:
            people.pop()
        counted = sum(y < 128 for y in ys)
        value = {
            "id": keep["id"], "kind": keep["kind"], "level": keep["level"], "name": keep["name"],
            "nameFrom": "KELFOR CASTLE is what exhibit 11 calls it; the level words are ours" if keep["kind"] == "castle" else "ours; the game says THE FORTRESS",
            "file": keep["file"], "peopleFile": keep["people"], "tileSet": keep["kind"], "meaning": keep["kind"],
            "width": keep["width"], "height": keep["height"], "outsideTile": keep["outsideTile"],
            "arrive": keep["arrive"],
        }
        if keep["chests"]:
            first, last = keep["chests"]
            value["chests"] = [
                {"number": n, "x": x, "y": y, "holds": contents[n], **({"item": items[contents[n]]} if contents[n] <= 25 else {"gold": contents[n]})}
                for n, x, y in chest_table if first <= n <= last]
        value |= {"people": people, "activePeople": counted, "changes": CHANGES[keep["id"]], "trailingBytes": raw[size:].hex(), "rows": hex_rows(rows_of(raw[:size], keep["width"]))}
        if counted < len(people):
            value["peopleNote"] = f"the program counts {counted} people and then only looks at entries 0..{counted - 1}, so entries {counted}..{len(people) - 1} never appear"
        write_json(f"maps/{keep['id']}.json", value)
        index.append({"id": keep["id"], "kind": keep["kind"], "level": keep["level"], "name": keep["name"], "path": f"maps/{keep['id']}.json", "tileSet": keep["kind"]})
    return index


# ---------------------------------------------------------------- dungeons

DUNGEONS = [
    {"id": "dungeon-1", "number": 1, "file": "11C", "name": "The Pirate's Lair", "nameFrom": "exhibit 5", "tint": {"53282": 11, "53283": 6},
     "reached": "from the islands (three-sisters, 72,70), 14E:6105", "startLevel": 1, "out": "climb above level 1: back outside (118:3400)",
     "prize": {"needs": "PI%(20) sapphire coin and PI%(16) crown", "sets": "ST%(11) OR 16", "source": "118:3250"}},
    {"id": "dungeon-2", "number": 2, "file": "11D", "name": "The catacombs of Armak", "nameFrom": "exhibit 9 (THE UNDERGROUND CATACOMBS OF ARMAK; the case says THE TEST)", "tint": {"53282": 11, "53283": 9},
     "reached": "exhibit 9, 13A:4560", "startLevel": 8, "out": "climb above level 1: back in the museum (118:3300)",
     "prize": {"needs": "getting out alive", "sets": "ST%(11) OR 256", "source": "118:3260"}},
    {"id": "dungeon-3", "number": 3, "file": "11E", "name": "The four jewel dungeon", "nameFrom": "13A:4621", "tint": {"53282": 11, "53283": 6},
     "reached": "exhibit 12, 13A:4620", "startLevel": 1, "out": "climb above level 1: back in the museum (118:3300)",
     "prize": {"needs": "PI%(14)>3 guard jewels", "sets": "ST%(11) OR 2048", "source": "118:3270"}},
]


TREASURE = {  # chests on level 8 that do not follow the ordinary chest rule, 118:4590-4598
    1: [{"level": 8, "x": 9, "y": 8, "gives": "PI%(20) SAPPHIRE COIN", "source": "118:4591"},
        {"level": 8, "x": 11, "y": 8, "gives": "PI%(16) CROWN, unless PI%(16)>0 or PI%(12)>0", "source": "118:4592-4593"}],
    2: [],
    3: [{"level": 8, "x": None, "y": None, "gives": "one guard jewel (PI%(14)+1) from every chest on level 8 until you have four", "source": "118:4596-4597"}],
}


def dungeons():
    index = []
    for d in DUNGEONS:
        raw = original(d["file"])
        cells = raw + b"\xff" * (2048 - len(raw))                    # 118:30004 fills $2600..$2A00 with 255 before loading
        levels = [{"level": n + 1, "rows": hex_rows(rows_of(cells[n * 256:n * 256 + 256], 16))} for n in range(8)]
        value = {
            "id": d["id"], "kind": "dungeon", "number": d["number"], "name": d["name"], "nameFrom": d["nameFrom"], "file": d["file"],
            "tileSet": "dungeon", "meaning": "dungeon", "width": 16, "height": 16, "wraps": "coordinates are ANDed with 15",
            "start": {"level": d["startLevel"], "x": 0, "y": 1, "facing": 1, "source": "118:30000"},
            "reached": d["reached"], "out": d["out"], "prize": d["prize"], "backgroundColours": d["tint"],
            "bytesFromFile": len(raw), "filledWith": 255,
            "treasure": TREASURE[d["number"]],
            "levels": levels,
        }
        write_json(f"maps/{d['id']}.json", value)
        index.append({"id": d["id"], "kind": "dungeon", "number": d["number"], "name": d["name"], "path": f"maps/{d['id']}.json", "tileSet": "dungeon"})
    return index


# ---------------------------------------------------------------- the museum

EXHIBIT_DOES = [  # one line for each exhibit; the words themselves are in text/messages.json
    "the caretaker's last call: once EX%(0)=2 it takes you to the ending (13A:4454)", "a knife, and on the second visit the bladed staff, into weapon slot 4 (13A:4350)",
    "gold, then the town of Thornberry itself (13A:4400)", "the search for the tulip: gold now, charm when it is brought back (13A:4480)",
    "the fruit, after which herbs work (13A:4440)", "takes you to the Three Sisters at 164,98 (13A:4420)", "gold (13A:4500)", "a game of Stones of Wisdom (13A:4520)",
    "words only: the tapestry map (13A:4540)", "dungeon 2, starting at level 8 (13A:4560)", "opens the inner section of the museum for good (13A:4580)",
    "words only: the password (13A:4600), and the case closes", "dungeon 3 (13A:4620)", "Pegasus: the flight across the sea (13A:4640)",
    "the caretaker speaks (13A:4450)", "the welcome; opens the wall at (3,10) (13A:4660)",
]


def museum():
    raw = original("13B")
    cells = raw[0x2100:0x2100 + 768]
    rows = rows_of(cells, 24)
    titles_from = raw[0x1F59:0x2100].split(b"\0")
    exhibits = []
    items = decode()[1]["IT$"]["values"]
    for number, what in enumerate(EXHIBIT_DOES):
        spots = [[x, y] for y in range(32) for x in range(24) if rows[y][x] == 224 + number]
        assert len(spots) == 1
        # 13A:4120  V1=17-(V2>3)-(V2>6)-(V2>8)-(V2>10)-(V2>11)-(V2>12), and a true comparison is -1
        coin = 17 + sum(number > n for n in (3, 6, 8, 10, 11, 12)) if 1 <= number <= 13 else None
        exhibits.append({"number": number, "cell": 224 + number, "at": spots[0], "case": titles_from[number][3:].decode("ascii"),
                         "coin": coin, "coinName": coin and items[coin], "does": what})
    value = {
        "id": "museum", "kind": "museum", "name": "The Galactic Museum", "nameFrom": "117 DATA 2000", "file": "13B", "tileSet": "museum", "meaning": "museum",
        "width": 24, "height": 32, "wraps": "x=24 becomes 0; y is ANDed with 31",
        "start": {"from": "ST%(1)", "packed": 3107, "x": 3107 & 31, "y": 3107 // 32 & 31, "facing": 3107 // 1024, "source": "13A:30000-30003, new game value from file 112"},
        "doorsOutside": {"cell": 115, "at": [[x, y] for y in range(32) for x in range(24) if rows[y][x] == 115],
                         "door": 129,
                         "note": "the spot before a door (the wall cell 129 beside it). USE the gold armband there to go out (13A:5025-5050). Arriving on such a spot turns you round (13A:30040)"},
        "exhibits": exhibits,
        "changes": [
            {"when": "on entry, while EX%(15)<2", "source": "13A:30030", "cells": [[3, 10], [4, 1], [12, 13]], "with": [128, 128, 126]},
            {"when": "exhibit 15 used", "source": "13A:4665", "cells": [[3, 10]], "with": 49},
            {"when": "stepping on 126", "source": "13A:1110-1130", "cells": [[4, 1], [12, 13]], "with": [2, 32], "says": "message 57", "sets": "EX%(15)+1"},
            {"when": "exhibit 10 used, and on entry once EX%(10)>0", "source": "13A:4590", "cells": [[3, 15], [4, 15], [5, 15], [6, 15], [7, 15], [8, 15], [9, 15], [6, 16]], "with": [2, 2, 2, 2, 2, 2, 2, 3],
             "note": "(6,16) is the case itself, so this opens the way south through it"},
            {"when": "on entry with LV>5 and PI%(15)=1", "source": "13A:30031", "sets": "EX%(13)=-2 (Pegasus closed)"},
        ],
        "rows": hex_rows(rows),
    }
    write_json("maps/museum.json", value)
    return [{"id": "museum", "kind": "museum", "name": value["name"], "path": "maps/museum.json", "tileSet": "museum"}]


def main():
    town_names = decode()[1]["TW$"]["values"]
    index = overworlds(town_names) + towns(town_names) + keeps() + dungeons() + museum()
    write_json("maps/expansion.json", {
        "what": "File 10B. An overworld map is 64x64 macro tiles; macro tile n becomes these four cells: top left, top right, bottom left, bottom right.",
        "file": "10B", "macros": expansion()})
    write_json("maps/index.json", {"what": "Every map, in the order the game numbers them.", "maps": index})
    return len(index)


if __name__ == "__main__":
    print(main(), "maps")
