"""What a map code means: which tile is drawn for it, what stops whom, what happens on it. Writes data/maps/meanings.json.

The step rules are the ledger's (interface-ledger/legacy_1000-2BFF.json, SYS 6157, 6166, 6199, 6202, 6208, 6211), which ran the
original code; the drawing table is worked out by the same functions that draw the pictures; the rest is read off the listings.
"""
from __future__ import annotations

import json
from collections import Counter

from lib.darkroom import castle_picture, fortress_picture, town_picture
from lib.image import decode
from lib.research import DATA, write_json

READ, RUN, GUESS = "read", "run", "inferred"


def one(codes, what, at=None, how=READ, **more):
    return {"codes": codes, "what": what, **more, **({"at": at} if at else {}), "how": how}


TOWN = {
    "draw": [town_picture(c) for c in range(256)],
    "drawNote": "10F $2259: every code from 192 up is drawn as tile 0, so services and exits cannot be seen as such",
    "stopsYou": [[45, 191]], "stopsOthers": [[45, 191]], "stopsBlows": [[45, 177]], "merchant": [[178, 191]],
    "codes": [
        one([[32, 39]], "indoor floor beside a door: stepping on it opens the house (its roof is exchanged for its inside)", "154:900-905, SYS 6199 S1=1", RUN, S1=1),
        one([[40, 44]], "outdoor ground beside a door: stepping on it closes the house again", "154:900-905, SYS 6199 S1=2", RUN, S1=2),
        one([[45, 177]], "solid: walls, roofs, trees, furniture", "SYS 6199", RUN),
        one([[154, 155]], "jail bars: solid; a blow on them says THE JAIL BARS HOLD; opened (0) when you pay your way out", "154:2050, 154:8970"),
        one([[178, 182]], "a merchant or healer behind the counter: solid; a blow on him kills him and his cells become floor", "SYS 6166 S0=253, 154:2040-2150", RUN),
        one([[200, 200]], "service: weapons", "154:4120", service="weapons"), one([[201, 201]], "service: armour", "154:4120", service="armor"),
        one([[202, 202]], "service: rafts and climbing gear", "154:4030", service="travel"), one([[203, 203]], "service: food; also the mail", "154:4120", service="food"),
        one([[204, 204]], "service: buys used weapons and armour", "154:4120", service="buyback"), one([[205, 205]], "service: magic", "154:4120", service="magic"),
        one([[206, 206]], "service: healer; behind some of them the Guardians of the Scroll", "154:4120", service="healer"), one([[207, 207]], "service: bank", "154:4120", service="bank"),
        one([[208, 208]], "service: Friendly Lending Association", "154:4120", service="lender"),
        one([[210, 210]], "the mint: nobody answers, ROB takes its gold", "154:4010, 154:12200", service="mint"),
        one([[211, 211]], "the jail: where the guards put you. The game looks for this code when the town loads and keeps the place", "154:25060, 154:8820", service="jail place"),
        one([[212, 212]], "service: fortune teller", "154:4040", service="fortune"), one([[213, 213]], "service: training school (armour; weapons in towns 2 and 9)", "154:4050, 154:5800", service="training"),
        one([[214, 214]], "service: Blackjack", "154:4020", service="blackjack"), one([[215, 215]], "inside the jail: SPEAK to be let out for a price", "154:4060, 154:8900", service="jailer"),
        one([[216, 216]], "service: Flip-Flop", "154:4020", service="flip-flop"), one([[218, 218]], "way out of town: any step onto it leaves", "SYS 6199 S0=3, 154:1720", RUN, exit=True),
        one([[219, 219]], "stands left of the healer's figure in towns 4, 9 and 10. When the caretaker's bad news has come true (ST%(35) has the town's bit) the game clears the three cells after it, twice, and turns the healer's service cells 206 into floor: the healer is gone",
            "154:25080, 154:970", note="the research calls these cells a barrier that is taken away; the picture shows the healer")],
    "sale": "standing on a service cell: SPEAK buys, ROB takes. The highest code under your four cells counts (SYS 6202)."}

ITEMS = decode()[1]["IT$"]["values"]
KEYS = {n: ITEMS[n] for n in (4, 5, 6, 7)} | {8: "the password GUARDIANS: SPEAK, once exhibit 11 has been seen (EX%(11)<>0). Item 8 is MAGIC SEEDS, but USE of the seeds never tries a door"}

CASTLE = {
    "draw": [castle_picture(c) for c in range(256)],
    "drawNote": "10F $2261-$22A8: codes from 192 up are drawn as one of the floors 1 to 13; 245 to 249 as the walls 40 and 143 to 146",
    "stopsYou": [[32, 191]], "stopsOthers": [[32, 192]], "stopsBlows": [[32, 191]],
    "codes": [
        one([[0, 31]], "floor", "SYS 6199", RUN),
        one([[8, 8], [10, 12]], "floor that XAMINE calls pulsing: THE FLOOR PULSES AROUND YOU", "122:6040"),
        one([[19, 21]], "ice over water: walkable", "122:6000, 122:20290"), one([[23, 25]], "gas: walkable; every turn costs V2+RND*50 hit points", "122:3800"),
        one([[32, 191]], "solid", "SYS 6199", RUN),
        one([[153, 158]], "a closed chest, 3 wide and 2 high; becomes 159 to 164 when it is opened", "SYS 6211", RUN),
        one([[165, 171]], "a door: solid; a blow says HIT DOOR. IT HOLDS; the right key turns it into floor", "122:2450, SYS 6208", RUN),
        one([[192, 192]], "in front of a door for key 4; stops guards", "SYS 6208", RUN, door={"item": 4, "becomes": 2}),
        one([[193, 193]], "in front of a door for key 7", "SYS 6208", RUN, door={"item": 7, "becomes": 2}),
        one([[194, 194], [242, 242], [229, 229], [232, 233]], "beside a fountain; MAGIC ICE freezes it", "122:6060, 122:20200", water=True),
        one([[195, 199], [205, 209], [212, 216], [219, 223], [237, 241]], "around a chest: the first of the five is too far to open it, the others are below, right, above and left of it (search corners x-1,y+2; x-3,y-1; x-1,y-2; x+1,y-1 of you)", "SYS 6211, 122:6290", RUN, chest=True),
        one([[200, 200]], "GAS TRAP", "122:1700", S0=7), one([[201, 201]], "A STUFFED HEAD GAPES AT YOU", "122:6120"),
        one([[202, 202]], "stepping on it lays bare the dark room x 2..16, y 13..26", "122:1900", S0=6),
        one([[203, 203]], "in front of the Wizard of Arovyn's door, which only the password opens", "122:4050", RUN, door={"item": 8, "becomes": 3}),
        one([[204, 204]], "the sick nobleman: SPEAK", "122:4010, 12E:280", person="sick nobleman"),
        one([[210, 210]], "the Wizard of Potions, YOU SEE AN OLD MAN: SPEAK", "122:4010, 12E:180", person="potion wizard"),
        one([[211, 211]], "Casandra the Temptress: SPEAK", "122:4010, 12E:330", person="Casandra"),
        one([[217, 217]], "stepping on it opens the hidden way: floor laid at x 2..16, y 13..26 and x 7..10, y 6..20", "122:1900-1910", S0=5),
        one([[218, 218]], "in front of a door for key 7", "SYS 6208", RUN, door={"item": 7, "becomes": 6}),
        one([[224, 224]], "a strange plant: TAKE its seeds", "122:6400, 122:7100"),
        one([[227, 227]], "stairs to the other level", "122:1620-1690", S0=4), one([[228, 228]], "A RIVER RACES BY; MAGIC ICE freezes it", "122:6050, 122:20210", water=True),
        one([[230, 230]], "in front of a door for key 5", "SYS 6208", RUN, door={"item": 5, "becomes": 2}),
        one([[231, 231]], "in front of a door for key 6", "SYS 6208", RUN, door={"item": 6, "becomes": 3}),
        one([[234, 234]], "YOU'RE IN A HIDDEN CORRIDOR", "122:6030"),
        one([[245, 249]], "a secret way: looks like the wall around it, but you can walk through", "10F $2269, SYS 6199", RUN)],
    "doorsAndKeys": {str(k): v for k, v in KEYS.items()},
    "underfoot": "the highest code under your four cells counts (SYS 6202); stepping on a trigger takes the first found of bottom right, bottom left, top right, top left (SYS 6199)"}

FORTRESS = {
    "draw": [fortress_picture(c) for c in range(256)],
    "drawNote": "10F $22AA-$22CA: codes from 192 up are drawn as floor 5, 26, 12, 0 or 13; 245 to 249 as the walls 40 and 143 to 146; 255 as wall 40",
    "stopsYou": [[32, 191]], "stopsOthers": [[32, 192]], "stopsBlows": [[32, 191]],
    "codes": [
        one([[0, 31]], "floor", "SYS 6199", RUN), one([[19, 21]], "ice over water: walkable", "122:6000, 122:20290"),
        one([[23, 25]], "gas: walkable; every turn costs V2+RND*50 hit points", "122:3800"), one([[32, 191]], "solid", "SYS 6199", RUN),
        one([[79, 80]], "a door of the fortress: solid; a blow says HIT DOOR. IT HOLDS", "122:2450"),
        one([[160, 163]], "the Compendium on its stand: solid; a blow at it says COMPENDIUM MISSED; becomes 164 to 167 once it is taken", "122:2465, 122:7220"),
        one([[192, 192]], "floor that guards will not step on; you can", "SYS 6157, 6199", RUN),
        one([[193, 193]], "THE GUARDS EYE YOU WARILY, once, while the alarm is off and ten or more guards live", "122:2200", S0=12),
        one([[194, 194], [209, 209]], "FOUL WATER BUBBLES; MAGIC ICE freezes it", "122:6730, 122:20205", water=True),
        one([[195, 195]], "the box with the yellow guard armour: OPEN, then TAKE", "122:7010, 122:11300"),
        one([[196, 196]], "the picture beyond the edge of the map becomes tile 104", "122:2360", S0=14), one([[197, 197]], "the picture beyond the edge of the map becomes tile 75", "122:2360", S0=15),
        one([[198, 198]], "AN ORNATE OFFICE. THE TABLE IS BARE", "122:6770"), one([[199, 199]], "one way only: the way behind you is walled up (x 11..14, y 72)", "122:1603", S0=17),
        one([[200, 200]], "alarm: the border turns yellow and the swell begins", "122:1607", S0=18), one([[201, 201]], "the louder alarm: the border turns red", "122:1608", S0=19),
        one([[202, 202]], "you are swept through the tunnel to the first hall", "122:2000", S0=10), one([[203, 203]], "it pushes you one step east", "122:2100", S0=11),
        one([[204, 204]], "gas room, west: the doors slam, you fall asleep, lose all weapons and armour, and wake in jail", "122:1920-1970", S0=8),
        one([[205, 205]], "gas room, east: the same", "122:1920-1970", S0=9), one([[208, 208]], "in jail, within the guard's hearing: SPEAK calls him", "122:4400, 122:6790"),
        one([[210, 210]], "in jail, the guard has come: SPEAK gets SHUT YER TRAP. The map never holds it; 208 becomes 210", "122:4040, 122:4420"),
        one([[211, 211]], "A GRATE BLOCKS THE WAY", "122:6720"), one([[221, 221]], "the Warlord appears", "122:5000", S0=16),
        one([[222, 222]], "near the scroll stand: a GUARD JEWEL weakens the Compendium", "122:20500"), one([[223, 223]], "at the scroll stand: a GUARD JEWEL stops the Compendium, TAKE takes it", "122:7030, 122:20510-20520"),
        one([[224, 224]], "sees the scroll stand", "122:6760"), one([[225, 225]], "MAGIC ICE here freezes the floor at x 12..14, y 33..35 and wakes the Compendium", "122:20202, 122:5510"),
        one([[245, 249]], "a secret way: looks like rock or wall, but you can walk through", "10F $2269, SYS 6199", RUN),
        one([[255, 255]], "the way down to the second level; looks like wall 40", "122:2300", S0=13)],
    "underfoot": CASTLE["underfoot"],
    "note": "no code of the fortress is a door that a key opens: the key routine answers there too, but finds no door cells (ledger, SYS 6208)"}

OVERWORLD = {
    "draw": "every code is drawn as the tile of the same number",
    "grid": "an overworld map file has 'rows' (cells of 8x8 pixels, two hex digits each), 'terrain' (one hex digit for each position: the class of the four cells under you) and 'macro' (the original's own 64x64 squares)",
    "classes": "see tables/terrain.json", "how": RUN,
    "rule": {"order": "rules 1 to 7 are tried in this order and a later one wins; a place (8 to 13) wins over all", "at": "SYS 11264, $2C00",
             "1 grass": "2 or more of the four cells are 95", "2 forest": "2 or more in 93..94", "3 swamp": "2 or more in 147..158", "4 desert": "2 or more in 120..137", "5 foothills": "1 or more in 104..119",
             "6 mountains": "1 or more in 102..103", "7 water": "1 or more in 37..52, or 2 or more in 37..60", "0 mixed": "none of these",
             "8..13 places": "the top left cell is 159 town, 163 castle, 167 museum, 171 dungeon, 175 fortress, 179 museum",
             "on a raft": "only the two lower cells count: land when either is 85 or more, or both are 53 or more; else water"},
    "codes": [one([[159, 162]], "a town, four cells", "14E:6102", RUN, place=8), one([[163, 166]], "the castle", "14E:6103", RUN, place=9), one([[167, 170]], "the museum", "14E:6104", RUN, place=10),
              one([[171, 174]], "a dungeon", "14E:6105", RUN, place=11), one([[175, 178]], "the fortress", "14E:6103", RUN, place=12), one([[179, 182]], "the museum, seen from the far land", "14E:6104", RUN, place=13)]}

DUNGEON = {
    "draw": "in perspective by the machine code (file 119); there is no picture for each code. See the views in pictures/index.json",
    "stopsYou": [[16, 255]], "stopsOthers": [[16, 255]],
    "codes": [
        one([[0, 0]], "open", "118:1300", RUN), one([[1, 7]], "a hidden thing: 8 less than its number below; the maps have 1 to 5. Stepping on one springs it and shows it (all but 5); XAMINE shows it from up to four cells away", "118:1070-1160, 118:4210", READ),
        one([[5, 5]], "a hidden way up; no trap. XAMINE while you stand on it shows it (13)", "118:1070, 118:4005"),
        one([[9, 9]], "POISON GAS VENT", "118:4102", trap="hurts"), one([[10, 10]], "FLOOR HOLE: CLIMB down; hidden, you fall through, at 1.6 times the harm", "118:1150-1180, 118:3000", trap="falls", goes=1),
        one([[11, 11]], "SLIME SPLOTCH", "118:4104", trap="hurts"), one([[12, 12]], "TRIP WIRE", "118:4105", trap="hurts"), one([[13, 13]], "CEILING HOLE: CLIMB up", "118:4106, 118:3010", goes=-1),
        one([[14, 14]], "TREASURE CHEST: OPEN", "118:4107, 118:4500"), one([[15, 15]], "BOX: OPEN; usually heals", "118:4108, 118:4600"),
        one([[16, 254]], "a creature: number (code/16)-1, kept in the upper four bits while it stands there. Never in the map file", "SYS 27782", RUN), one([[255, 255]], "wall", "118:1080", RUN)],
    "afterClimbing": "the cell you arrive on becomes 16 when it was 13, else 13 (118:3080), so there is always a way back up"}

MUSEUM = {
    "draw": "in perspective by the machine code (file 13B); see the views in pictures/index.json",
    "stopsYou": [[128, 255]],
    "codes": [
        one([[0, 127]], "floor", "13A:1075"), one([[1, 4]], "near a torch: its sound, 3 beside it. The lower four bits, 13A:4015: 3 is the torch XAMINE sees", "13A:1201, 13A:4015"),
        one([[16, 79]], "near a display case: its hum, the upper four bits 1 to 4, 4 in front of it", "13A:1200"), one([[64, 79]], "in front of a display case: face it and XAMINE to read the plaque", "13A:4000-4110"),
        one([[115, 115]], "in front of a door outside: USE the GOLD ARMBAND here", "13A:5025, 13A:30040"), one([[126, 126]], "the bracelet speaks, once", "13A:1120"),
        one([[128, 128]], "wall", "13A:1080"), one([[129, 129]], "A DOOR WITHOUT A KNOB; wall", "13A:4016"), one([[130, 130]], "wall; how it differs from 128 is not known", None, GUESS),
        one([[224, 239]], "display case: the exhibit is the code less 224", "13A:4100-4110", exhibit=True)]}


def used(kind):
    out = Counter()
    for file in sorted((DATA / "maps").rglob("*.json")):
        m = json.loads(file.read_text())
        if m.get("kind") != kind:
            continue
        for grid in ([m["rows"]] if "rows" in m else [level["rows"] for level in m["levels"]]):
            for row in grid:
                out.update(bytes.fromhex(row))
        for house in m.get("buildings", []):
            for part in house["parts"]:
                for row in part["rows"]:
                    out.update(bytes.fromhex(row))
    return out


def main():
    kinds = {"overworld": OVERWORLD, "town": TOWN, "castle": CASTLE, "fortress": FORTRESS, "dungeon": DUNGEON, "museum": MUSEUM}
    for kind, sheet in kinds.items():
        seen, known = used(kind), set()
        for entry in sheet["codes"]:
            for a, b in entry["codes"]:
                known |= set(range(a, b + 1))
        if kind == "overworld":
            known |= set(range(37, 183))
        floor = sheet.get("stopsYou", [[256, 256]])[0][0]
        sheet["withoutMeaning"] = sorted(c for c in seen if c not in known and not (kind == "town" and c < floor))
        sheet["meantButNotInAnyMap"] = sorted(c for c in known if c not in seen and c >= 192) if kind != "dungeon" else []
    write_json("maps/meanings.json", {
        "what": "Codes in the maps' rows, by kind of map. A map names its kind in 'meaning'.",
        "fields": {"draw": "draw[code] = the tile (pictures/tiles.json) that is drawn for it", "stopsYou": "code ranges you cannot walk on", "stopsOthers": "the same for creatures and guards", "stopsBlows": "stops blows, arrows and magic",
                   "codes": "ranges and what they are; a narrower range tells more than the wide one around it", "at": "program line or machine routine", "how": "run: the research ran the original code; read: read from the listing; inferred: a guess",
                   "S0": "the number the step routine gives (SYS 6199), by which 122:1600-1610 chooses what happens", "door": "item that opens it, and the floor the door cells become",
                   "withoutMeaning": "codes that are in the maps but have no meaning that we know", "meantButNotInAnyMap": "codes a program or picture table knows, but no map has"},
        "you": "you, guards and creatures cover two by two cells; x and y are the upper left one. In the dungeons and the museum you stand on one cell",
        "kinds": kinds})
    return {k: (v["withoutMeaning"], v["meantButNotInAnyMap"]) for k, v in kinds.items()}


if __name__ == "__main__":
    for kind, left in main().items():
        print(kind, *left)
