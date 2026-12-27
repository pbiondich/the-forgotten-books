"""The tables: creatures, terrain, equipment, items, houses in town, levels, commands, chests, gaming, training and the formulas.

Writes data/tables/*.json. Numbers are taken from the original files where a file holds them (start image 112, stadium 173, the
DATA of 118 and 177, the town files by way of data/maps); the rest is read off the listings, and every entry names its line.
In BASIC a true comparison is -1; every formula here is written out with that already worked in.
"""
from __future__ import annotations

import json
from decimal import Decimal, getcontext

from lib.basic import programs, statements
from lib.image import decode
from lib.research import DATA, load_address, original, slug, write_json

getcontext().prec = 40
SCALARS, ARRAYS = decode()
values = lambda name: ARRAYS[name]["values"]


def data_items(file_id, first, last):
    out = []
    for n, source in programs()[file_id].items():
        for s in statements(source):
            if first <= n <= last and s.startswith("DATA"):
                out += s[4:].split(",")
    return out


# ---------------------------------------------------------------- creatures

TERRAIN = ["mixed terrain", "grasslands", "forest", "swamp", "desert", "mountain foothills", "mountains", "water"]
RANGES = {0: (4, 3), 1: (6, 11), 2: (4, 17), 3: (4, 21), 4: (3, 25), 5: (4, 28), 6: (4, 28), 7: (4, 7)}     # 14E:1604 -> 1460..1466: (how many, from)


def creatures():
    names, a, b, c = values("MN$"), values("MA%"), values("MW%"), values("MF%")
    weapons, out = values("WA$"), []
    for n, name in enumerate(names):
        food, weak = c[n] >> 8, b[n] >> 8
        homes = [TERRAIN[t] for t, (count, first) in RANGES.items() if first <= n < first + count]
        entry = {"number": n, "name": name, "picture": f"creature-{n:02d}-{slug(name)}", "attack": a[n] & 255, "nimbleness": a[n] >> 8, "hitPoints": b[n] & 255,
                 "dreads": None if weak == 99 else {"weapon": weak, "name": weapons[weak]}, "gold": c[n] & 255, "food": food & 63, "meat": None if food == 0 else "makes you ill" if food > 63 else "good",
                 "livesIn": homes, "anywhere": "as a friend or a foe" if 3 <= n <= 6 else "only as a friend" if n < 3 else None}
        out.append(entry)
    write_json("tables/creatures.json", {
        "what": "The 32 outdoor creatures, in the original's order.",
        "fields": {"attack": "V8 = MA%(n) AND 255", "nimbleness": "V9 = MA%(n)/256 (the fraction is dropped here; the game keeps it, see 'raw'): how well it hits, dodges and holds you", "hitPoints": "MW%(n) AND 255; one creature has this *(.35+RND/4)*(2+ST%(12))",
                   "dreads": "V4 = MW%(n)/256, a weapon; 99 = none. With it you always hit and do ZT+RND*20; with any other weapon only RND*4+V7/1.3+1 (14E:8040-8041)",
                   "gold": "MF%(n) AND 255, for each creature, times .7 to 1.3", "food": "MF%(n)/256 AND 63 days for each creature, times .7 to 1.3; 64 more in the number means the meat makes you ill more often (14E:8140: 3 in 100 a step instead of 1 in 200)",
                   "livesIn": "chosen by the ground you stand on (14E:1604)", "anywhere": "numbers 0 to 6 come on any ground with the chance 'common' of tables/terrain.json; 0 to 2 only as friends (14E:1602-1606)"},
        "names": "attack, nimbleness and dreads are our words; the original has no names for them",
        "source": "file 112, arrays MN$, MA%, MW%, MF%; read at 14E:1610-1620, 8105-8210",
        "creatures": out, "raw": {"MA%": a, "MW%": b, "MF%": c}})
    return len(out)


SPECIAL = {
    2: "after each of its blows the colours of the figure change (118:6061, 6250)", 3: "its colour flickers when it comes (118:6240)",
    5: "3 in 100 attacks: breaks the weapon you hold, if you hold one and slot 1 is filled (118:6210)", 6: "6 in 100 attacks, while ST%(20) is 3 or more: takes 1 to 3 points of endurance, from EN and ST%(20), instead of hitting (118:6230)",
    10: "3 in 100 attacks: eats the armour you wear, if you wear some and slot 6 is filled (118:6220)"}


def dungeon_creatures():
    names = data_items("118", 32000, 32001)
    assert len(names) == 12
    write_json("tables/dungeon-creatures.json", {
        "what": "The twelve creatures of the dungeons, in the order of the DATA at 118:32000. They have no numbers of their own: hit points and blows come from the dungeon and the level.",
        "source": "118:32000-32001, 118:6500-6530, 118:6029",
        "hitPoints": {"formula": "INT((n + 15 + 15*RND) * 2.4 * V2)", "at": "118:6530", "n": "the creature's number", "V2": "the dungeon, 1 to 3"},
        "blow": {"formula": "INT((RND+.5) * V0%), V0% = INT(10*d/(VC+3)*(V5+6)); d is 1, 2, 4 in dungeon 1, 2, 3; VC is 1 bare, else armour type - 7 + quality/3.5", "at": "118:2050-2053, 6050", "hits": "when RND*70 > AG"},
        "creatures": [{"number": n, "name": name, "picture": f"dungeon-creature-{n:02d}-{slug(name)}", "levels": [1, 4] if n < 6 else [5, 8], "special": SPECIAL.get(n)} for n, name in enumerate(names)]})
    return len(names)


# ---------------------------------------------------------------- the open country

def terrain():
    chance = {0: (.67, .25, .5), 1: (.51, .22, .4), 2: (.67, .25, .5), 3: (.9, .35, .55), 4: (1.25, .4, .6), 5: (.9, .35, .55), 6: (1.25, .4, .6), 7: (.4, None, None)}
    cost = {0: 10, 1: 5, 2: 5, 3: 10, 4: 10, 5: 10, 6: 15, 7: 2}
    said = {0: ("AVERAGE", "MEDIUM"), 1: ("EASY", "LOW"), 2: ("EASY", "LOW"), 3: ("AVERAGE", "MEDIUM"), 4: ("SLOW", "HIGH"), 5: ("AVERAGE", "MEDIUM"), 6: ("SLOW", "HIGH"), 7: ("EASY", "LOW")}
    names = values("MN$")
    classes = []
    for t in range(8):
        meet, common, friend = chance[t]
        count, first = RANGES[t]
        classes.append({"class": t, "name": TERRAIN[t], "step": cost[t], "says": {"TRAVEL": said[t][0], "FOOD USE": said[t][1]}, "meet": meet, "common": common, "friendly": friend,
                        "creatures": [{"number": n, "name": names[n]} for n in range(first, first + count)]})
    places = [{"class": c, "name": n, "enter": e} for c, n, e in (
        (8, "a town", "program 154; the town is found by its place (SYS 11294)"), (9, "the castle", "program 122, V%=1"), (10, "the museum", "program 13A; you arrive with a rested world: places of rafts are cleared (14E:1202)"),
        (11, "a dungeon", "program 118, dungeon 1"), (12, "the fortress", "program 122, V%=2 when ST%(12)=2. After it blew up (ST%(18)>3): ONLY RUBBLE IS LEFT"), (13, "the museum, from the far land or the islands", "program 13A by the end of the flight; from the far land Pegasus takes you (14E:3111)"))]
    write_json("tables/terrain.json", {
        "what": "The classes of ground outdoors. data/maps/*.json gives the class of every position in 'terrain'; maps/meanings.json has the rule behind it.",
        "fields": {"step": "SYS 11273: a step costs step/20 days of food and of time (14E:1050); food falls and TM rises by it, TQ by 1", "meet": "a step brings creatures when RND*(LV+8) <= meet (14E:1302)",
                   "common": "then with this chance one of 3 to 6 comes instead of the ground's own", "friendly": "and such a common one is a friend with this chance; half the friends are 0 to 2 (14E:1602-1606)", "says": "XAMINE, 14E:6000-6022; the words do not always agree with the numbers"},
        "source": "14E:1302, 1450-1466, 1602-1606, 6000-6022; SYS 11273 as run by the research (interface-ledger/legacy_low_2C00_misc.json)",
        "classes": classes, "places": places,
        "mountainsByTheSea": "a mountain step costs 2 instead of 15 when 2 or more cells in the 4x4 block x-1..x+2, y-1..y+2 and 4 or more in the 8x8 block x-3..x+4, y-3..y+4 are water (code below 48). Whether that was meant is not known",
        "stepAnswers": {"what": "S1 of SYS 11264, tried before each step", "0": "go", "1": "blocked: water on foot without a raft beside you, land on a raft, mountains without CLIMBING GEAR in hand", "2": "onto a raft that lies exactly there", "3": "a place, classes 8 to 13",
                        "4": "raft: back in calm water", "5": "raft: into the storm", "6": "raft: still in the storm", "7": "raft: back from the outermost water", "8": "raft: outermost water; eight such steps sink it (14E:1084)"},
        "raftWater": {"mainLand": {"calm": "40 < x <= 215 and 40 < y <= 215", "storm": "32 < x <= 223 and 32 < y <= 223", "else": "outermost"},
                      "otherMaps": {"calm": "50 < x <= 205 and 50 < y <= 130", "storm": "L < x <= 255-L and L < y <= 180-L, L = 43 when x <= 50 or y <= 50, else 42 (an accident in the machine code)", "else": "outermost"}},
        "rafts": {"slots": 5, "say": "SYS 11270 adds, 11276 empties, 11279 takes, 11309 reads. A new raft takes the highest empty slot; when all are full slot 0 is written over. Kept in ST%(25..29) when you save or go to another map (x*256+y-32767, 32767 = none)",
                  "bought": "154:5200-5240"}})
    return len(classes)


# ---------------------------------------------------------------- weapons, armour, prices

def retail(kind, quality):
    d = Decimal
    if kind <= 8:
        x = (d(kind) ** d("1.05") if kind else d(0)) + d(quality) / d("2.8") + 2
        return x ** d("2.1") * 4 - 10
    return (d(kind) ** d("1.02") + d(quality) / d("3.5") - 6) ** d("3.2")


def equipment():
    names, qualities, closest = values("WA$"), values("QU$"), Decimal(1)
    kinds = []
    for n, name in enumerate(names):
        prices = [retail(n, q) for q in range(5)]
        closest = min([closest] + [abs(p - p.to_integral_value()) for p in prices])
        entry = {"number": n, "name": name, "kind": "weapon" if n < 9 else "armour", "price": [int(p) for p in prices] if n else None}
        if n in (6, 8):
            entry["shoots"] = True
        if n in (9, 13) or n == 1:
            entry["note"] = {1: "never thinned out of a shop's list", 9: "worn at the start; never thinned out of a shop's list", 13: "the best armour in the shops"}[n]
        kinds.append(entry)
    assert closest > Decimal("0.001"), closest                       # no price sits so near a whole number that BASIC's rounding could differ
    write_json("tables/equipment.json", {
        "what": "Weapons 0 to 8 and armour 9 to 13, one list as in WA$; five qualities.",
        "qualities": [{"number": q, "name": n} for q, n in enumerate(qualities)],
        "price": {"formula": "weapons INT((n^1.05 + q/2.8 + 2)^2.1*4 - 10); armour INT((n^1.02 + q/3.5 - 6)^3.2)", "at": "154:4795", "note": "the price row is by quality 0 to 4. No town changes these prices; only food, magic, rafts and healing are dearer or cheaper by town, and food not even that"},
        "slots": {"PW%/PQ%": "eight places, kind and quality. 0 to 4 weapons, 5 to 7 armour (154:4580, 4680)", "4": "a weapon bought or found on the road, in a dungeon chest or from exhibit 1", "7": "armour bought on the road or found in a dungeon chest; the guard armour of the fortress", "WN, WT": "slot and kind in hand; WN=99: bare hands", "AN, AT": "slot and kind worn; AN=99: none", "5 at the start": "STUDDED HIDE, SHODDY"},
        "strength": {"outdoors": "weapon V7 = kind + quality/2.8, armour V6 = kind - 9 + quality/3.5, 0 without (14E:2050-2052)", "dungeon": "weapon VD = kind + 1 + quality/2.8, armour VC = kind - 7 + quality/3.5, 1 without (118:2050-2052)", "town and castle": "the kind alone counts: quality does nothing there (154:2500, 2555, 3030; 122:2502, 2550, 3200)"},
        "shoots": "BOW & ARROW and COMPOUND BOW reach nine cells in town and castle and any distance ahead in a dungeon; in the fortress the arrow drops (122:2415)",
        "shopStock": {"list": "maps/towns/*.json 'stock': which qualities of each kind the town ever has", "thinned": "on every arrival each quality of kinds 2 to 8 and 10 to 13 is struck out with a chance of 65 in 256 (SYS 6223)",
                      "bestShown": {"weapons": "S = min(44, 10 + TQ/600); up to kind INT(S/5), and of that kind up to quality S-5*INT(S/5)", "armour": "S = min(24, 6 + TQ/1133); up to kind 9+INT(S/5), quality likewise"}, "shown": "best first, at most nine (154:4700-4750)", "source": "154:4570-4720, SYS 6217, 6220, 6223"},
        "sellBack": {"best": "S8 = min(price, INT(price*KA^.7/11))", "inTheShopItself": "INT(S8*.8), take it or leave it (154:4797, 6450)", "atABuyBackShop": "bargaining from about 6/14 to 7/14 of S8 upwards; 154:7000-7650, see formulas.json"},
        "kinds": kinds, "source": "file 112 WA$, QU$; 154:4795"})
    return len(kinds)


# ---------------------------------------------------------------- possessions

ITEMS = {
    1: ("USE it in front of a museum door and you are outside; elsewhere in the museum it HUMS SOFTLY", "carried from the start", "13A:5025-5050"),
    2: ("hold it (READY) and you can cross mountains", "travel shops, 30*V0; your first dungeon through the museum gives one if you have none", "14E:1012, 154:5270, 13A:8013"),
    3: ("EAT: gives back half your full hit points", "healers, once exhibit 4 has been visited; at most 40", "154:5380-5395, 14E:5005"),
    4: ("opens the castle doors at code 192", "the caretaker, when you accept his offer", "13A:4469, 122:20100"), 5: ("opens the castle door at code 230", "chests 37 and 40, both on castle level 2", "122:11105"),
    6: ("opens the castle door at code 231", "the second chest that would hold a COPPER KEY gives it instead", "122:11110"), 7: ("opens the castle doors at codes 193 and 218", "chest 0, castle ground level", "122:11105"),
    8: ("EAT in the castle: you are invisible to guards until you fight or open a chest; nothing in the fortress", "the strange plant: 3 to 5 at once, when you have none, once a visit", "122:7100, 122:20300"),
    9: ("bring it to the town it is for", "a food shop asks you; pays 95, 110 or 125", "154:4301, 4390"), 10: ("bring it back to exhibit 3: charm +10", "chest 28, castle ground level", "13A:4495"),
    11: ("shows the directions in a dungeon; READ it outdoors: WORKING", "a box from level 2 of a dungeon down, 4 in 10", "118:4600, 118:1100"), 12: ("THROW on water in castle or fortress: ice to walk on; it is not used up", "the caretaker, for crown and sceptor", "13A:4465, 122:20200"),
    13: ("bring it to the caretaker with the crown", "chest 4, castle ground level", "13A:4251"), 14: ("four are wanted; in the fortress each use near the stand weakens the Compendium, at the stand it stops it. Not used up", "the bottom of dungeon 3", "118:4597, 122:20500"),
    15: ("you have it at the start and lose it to bandits outdoors; the Warlord's stand has it again; bring it to exhibit 14", "start; the fortress", "14E:12000, 122:7210, 13A:4459"),
    16: ("bring it to the caretaker with the sceptor", "the bottom of dungeon 1", "118:4593"),
    17: ("opens exhibits 1, 2, 3", "two at the start; on offer from people and in chests", "13A:4120"), 18: ("opens exhibits 4, 5, 6", "on offer, in chests", "13A:4120"), 19: ("opens exhibits 7, 8", "on offer, in chests", "13A:4120"),
    20: ("opens exhibits 9, 10", "the bottom of dungeon 1; on offer, in chests", "13A:4120, 118:4591"), 21: ("opens exhibit 11", "chest 41, castle level 2; once you carry one, sometimes on offer too", "13A:4120"), 22: ("opens exhibit 12", "the Guardians, in town 11; later on offer too", "13A:4120, 174:392"), 23: ("opens exhibit 13", "on offer, in chests", "13A:4120"),
    24: ("magic, thrown", "magic shops, 25*V0", "154:4910"), 25: ("magic, stronger: twice the harm in a dungeon", "magic shops, 50*V0", "154:4910"), 26: ("dungeons: creatures stand still for 25 to 34 turns; may backfire", "magic shops, 120*V0", "118:8150"),
    27: ("dungeons: your blows do 2.5 instead of 1.5 for 20 to 29 blows", "magic shops, 150*V0", "118:8200, 118:7030"), 28: ("dungeons: every creature on the level dies", "magic shops, 300*V0; at most 20", "118:8250"), 29: ("outdoors on the main land: takes you to the museum (179,104)", "magic shops, (10+30*LV)*V0", "14E:7200")}


def items():
    names, verbs, start = values("IT$"), values("OP$"), values("PI%")
    out = []
    for n, name in enumerate(names):
        if n == 0:
            out.append({"number": 0, "name": name, "does": "nothing in hand"})
            continue
        does, where, at = ITEMS[n]
        out.append({"number": n, "name": name, "verb": verbs[n] if n < len(verbs) else None, "start": start[n], "does": does, "from": where, "at": at})
    write_json("tables/items.json", {
        "what": "Possessions, PI%(number) = how many. HOLD chooses one (IT), USE prints verb and name and does it.",
        "verb": "OP$(n), only for items you can hold in the hand; 16 (CROWN) is the last", "names": "sceptor is the original's spelling", "source": "file 112 IT$, OP$, PI%; lines as given", "items": out,
        "lostAtDeath": "14E:411-424: all weapons in slots 0 to 4, climbing gear, herbs, mail, seeds, items 24 to 29; armour in slot 5, 6, 7 with chance .5, .8, 1 (RND*10 < 3*slot-10); tulip and sceptor go back into their castle chests; gold and food become 20 to 39 and 38 to 57"})
    return len(out)


# ---------------------------------------------------------------- towns

def towns():
    v0 = lambda t: t["parameters"]["priceTimes99"] / 99
    sheet = [json.loads(f.read_text()) for f in (DATA / "maps/towns").glob("*.json")]
    sheet.sort(key=lambda t: t["number"])
    places = {p["town"]: (m, p["x"], p["y"]) for m in ("tarmalon", "three-sisters", "flight") for p in json.loads((DATA / f"maps/{m}.json").read_text())["places"] if "town" in p}
    codes = {200: "weapons", 201: "armor", 202: "travel", 203: "food", 204: "buyback", 205: "magic", 206: "healer", 207: "bank", 208: "lender", 210: "mint", 212: "fortune", 213: "training", 214: "blackjack", 215: "jail", 216: "flip-flop"}
    rows = []
    for t in sheet:
        found = set()
        for house in t["buildings"]:
            for part in house["parts"]:
                for row in part["rows"]:
                    found |= set(bytes.fromhex(row)) & set(codes)
        world, x, y = places[t["number"]]
        rows.append({"number": t["number"], "name": t["name"], "map": "towns/" + t["id"].split("/")[-1], "world": world, "x": x, "y": y, "houses": [codes[c] for c in sorted(found)],
                     "prices": {"raft": int(v0(t) * 1200 / 15 ** .6), "climbing gear": int(30 * v0(t)), **{n: int(p * v0(t)) for n, p in (("magic flame", 25), ("firebolt", 50), ("befuddle spell", 120), ("psycho strength", 150), ("kill flash", 300))},
                                "seek spell": {"perLevel": "INT((10+30*LV)*V0)"}},
                     "V0": f"{t['parameters']['priceTimes99']}/99"})
    write_json("tables/towns.json", {"what": "The twelve towns: where they lie, which houses they really have (by the service cells inside), and their prices.", "note": "a price is listed for every town, also where no house sells the thing", "source": "maps/towns/*.json, 154:4910-4915, 5205, 5270, 14E:6102", "towns": rows})
    return rows


SERVICES = [
    {"code": 203, "name": "food", "speak": "price a day INT(13-KA/7)/10; at most 5000 days", "rob": "30 to 59 days; each success adds RND to V6, and over 1 there are NO ITEMS WITHIN REACH", "at": "154:4300-4399",
     "mail": {"offered": "after buying, when you have no letter, had none on arrival, are not in town 11 and did not rob", "to": "town VC-1, VC or VC+1 but never VC itself, 0 to 10", "pays": "95 + 15*INT(RND*3) when you SPEAK at the food shop of the town", "at": "154:4301-4304, 4385-4398"}},
    {"code": 200, "name": "weapons", "speak": "buy or sell; see equipment.json", "rob": "slots 0 to 4: 3 in 10 fail (YOU COULDN'T GRAB THE); after two tries nothing is in reach", "at": "154:4500-4590, 4700-4890"},
    {"code": 201, "name": "armour", "speak": "buy or sell; see equipment.json", "rob": "slots 5 to 7, the same", "at": "154:4600-4680, 4700-4890"},
    {"code": 205, "name": "magic", "speak": "six spells times V0, at most 100 of each, 20 KILL FLASH", "rob": "THERE'S NOTHING TO REALLY CARRY HERE", "at": "154:4900-4990"},
    {"code": 202, "name": "travel", "speak": "a raft INT(V0*1200/15^.6), laid down outside the town, else CLIMBING GEAR INT(30*V0)", "rob": "nothing to carry",
     "raftWhen": "towns 0 to 10: while ST%(13) is 3 or less (town 2 sells one even then, and takes the oldest away); town 11: while no raft is about", "at": "154:5200-5290"},
    {"code": 206, "name": "healer", "speak": "WOUND CARE INT((most-HP)/2*V0+.9); HEALING HERBS INT(most/3*V0)+30 apiece, at most 40 in all, only after exhibit 4 (EX%(4)<>0). most = ST%(19)", "herbs": "after exhibit 4 every visit counts EX%(4) up; from 7 on he says YOU'RE READY FOR HERBS; a purchase sets it to 99. He sells them from the first visit on all the same", "guardians": {"what": "after the business, while ST%(18)>0", "1": "in town 11 the Guardians' program (174); elsewhere A DISTANT HEALER AWAITS YOU", "2": "with fewer than four jewels YOU'LL NEED TO GET ALL 4 JEWELS, else 174", "3": "with the four jewels FIND A WAY TO THE FORTRESS", "4": "with the four jewels 174: congratulations"}, "at": "154:5300-5490"},
    {"code": 207, "name": "bank", "speak": "interest first, then 1 deposit, 2 withdraw, 3 balance", "interest": {"follow": "N = min(BU, 5000); BU = INT(BU + N*(INT(TM)-ST%(36))/999)", "decision": "bank_interest_cap", "cartridge": "BU = INT(BU + BU*(INT(TM)-ST%(36))/999)"}, "rob": "150 to 240 gold in tens, once a visit; the alarm goes up", "at": "154:5000-5180"},
    {"code": 208, "name": "lender", "speak": "lends up to 200*LV; you owe 1.5 times that within 120 days. A payment short of the whole takes .8 of itself off the debt. Overdue: at least INT(.3*debt)+1 (all your gold, or all but 10 when you have more than 30, if that is less) and 14 more days",
     "rob": "150 to 240 gold in tens, once a visit, only when the alarm is up", "at": "154:8000-8270, 12050-12080"},
    {"code": 204, "name": "buy-back", "speak": "bargains for your used weapons and armour", "rob": "150 to 240 gold in tens, once a visit with the lender's, only when the alarm is up", "at": "154:7000-7850, 12050-12080"},
    {"code": 212, "name": "fortune", "speak": "5 + INT(SQR(GD)/9) gold; the next of 36 lines, three a visit", "at": "154:8500-8580"},
    {"code": 213, "name": "training", "speak": "50 gold; armour, or weapons in towns 2 and 9; see gaming.json", "at": "154:5800-5850"},
    {"code": 214, "name": "blackjack", "speak": "see gaming.json", "at": "154:5500-5540"}, {"code": 216, "name": "flip-flop", "speak": "see gaming.json", "at": "154:5500-5540"},
    {"code": 215, "name": "jail", "speak": "out for half your gold when you have 150 or more; else all of it, and then also the weapon or armour in your last filled slot (7 down to 0), after which nothing is in hand or worn; if there is none, 100 gold are borrowed in your name for 120 days", "at": "154:8900-8990"},
    {"code": 210, "name": "mint", "speak": "NOBODY ANSWERS", "rob": "ST%(0) gold; ST%(0) falls to .8 of it, for ever; once a visit; the alarm goes up", "at": "154:12200-12220"}]

TOWN_RULES = {
    "overdue": "towns 0, 1, 2, 5, 6, 7 and 10 turn you away while a loan is overdue (V0%), all but the lender, the buy-back shop, the bank, the jailer and the gaming houses (154:4020-4025, 25110)",
    "alarm": "AF=1: nobody talks to you, guards come. It goes up when a guard is attacked, when the bank or the mint is robbed, or when V8, which counts your steps after a killed merchant, passes 19 (154:440): it starts at 1 when one cell 178 was cleared away with him, at 18 when none was (154:2100-2110)",
    "robbing": "food, weapon, armour, lender and buy-back only while the alarm or V8 is running: else THE MERCHANT WON'T LET YOU ROB (154:6560)",
    "remembered": "leaving with the alarm up, dying there or being let out of its jail sets ST%(31)=VC, else it is -1; the town whose number is there greets you with the alarm: WE REMEMBER YOU - SLIME! (154:1730, 8980, 25100)",
    "leaving": {"follow": "LEAVE walks you out only when S0<>215 (not in jail), AF=0 and V8=0", "decision": "town_exit_theft_condition", "cartridge": "without the V8=0", "at": "154:1700"},
    "coins": "after business in a house, 4.5 in 100: a museum coin from the queue for INT(50+RND*LV*20) gold, half that if you have less (154:9000-9090)",
    "jail": "below 90 hit points with two or more guards on you, where the town has a jail (code 211): THE GUARDS OVERWHELM YOU (154:3000, 8800)"}


def services():
    write_json("tables/services.json", {"what": "What each house in town does, for SPEAK and for ROB. V0 is the town's price factor (tables/towns.json).", "services": SERVICES, "town": TOWN_RULES})
    return len(SERVICES)


# ---------------------------------------------------------------- levels, coins, commands, chests, start of places

def level_table():
    rows = []
    for level in range(1, 11):
        s, step = 200, 0
        for _ in range(level):
            s, step = s + step, step + 100
        rows.append({"level": level, "hitPoints": s - (100 if level > 5 else 0)})
    stages = [
        {"stage": 0, "done": "ST%(11) AND 3, or EX%(3)<>0", "means": "exhibit 1 or 2 read, or 3 visited", "coin": 17, "coinWhile": "exhibits 1 and 2 not both read, or 3 not visited, or you carry the tulip", "at": "13A:4210, 14E:1258"},
        {"stage": 1, "done": "ST%(11) AND 43 = 43, EX%(3)<>0, ST%(37)<>0", "means": "exhibits 1, 2, 4, 6 used, 3 visited, a dungeon entered", "coin": 18, "coinWhile": "exhibits 4, 5, 6 (56) not all done", "at": "13A:4212, 14E:1259"},
        {"stage": 2, "done": "ST%(11) AND 208 = 208", "means": "exhibits 7 and 8 done, the Pirate's Lair finished (16)", "coin": 19, "coinWhile": "192 not complete, or SM<28 with a chance of .65", "at": "13A:4214, 14E:1260"},
        {"stage": 3, "done": "ST%(11) AND 768 = 768, PI%(12)<>0", "means": "Armak finished (256), exhibit 10 read (512), the magic ice in hand", "coin": 20, "coinWhile": "768 not complete", "at": "13A:4216, 14E:1264"},
        {"stage": 4, "done": "ST%(18) >= 2", "means": "the Guardians have been met", "coin": 21, "coinWhile": "never as a needed coin", "at": "13A:4218, 14E:1268"},
        {"stage": 5, "done": "ST%(11) AND 2048", "means": "the Four Jewel Dungeon finished", "coin": 22, "coinWhile": "always, unless 2048 is there", "at": "13A:4220, 14E:1272"},
        {"stage": 6, "done": "PI%(15)<>0", "means": "you have the Compendium again", "coin": 23, "coinWhile": "4096 (exhibit 13 used) not there", "at": "13A:4222, 14E:1276"},
        {"stage": 7, "done": "never", "means": "the end of the ladder", "coin": 24, "coinWhile": "never", "at": "13A:4224, 14E:1268"}]
    write_json("tables/levels.json", {
        "what": "Levels, and the ladder of deeds behind them.",
        "levels": rows, "hitPointsAt": "13A:9003-9004: 200, and 100, 200, 300 ... more each level, and 100 less in all from level 6 (S+100*(LV>5), and true is -1). The new most is written at once; HP itself is not filled up",
        "stage": "ST%(10). In the museum, when the stage's deed is done it goes up by one. The level you have earned is ST%(10)+1, or ST%(10) while exhibits 1 and 2 are not both read or exhibit 3 not visited (13A:4203-4206). When that is above LV the caretaker wants to see you, and gives it",
        "lastLevel": "10, when the Compendium is brought home (13A:4460), with HP 3000 and at least 50000 gold given just before",
        "stages": stages,
        "coins": {"queue": "three places; the last one put in comes out first (SYS 5952 puts in, 5955 takes). Emptied and filled when you enter any place from outdoors (14E:1250-1257). First, from stage 0 up to your stage, each coin you carry none of and still need, by 'coinWhile'; the lowest comes out first. Then, if places are left, from your stage down, coins you carry or need no more, each with PI%*RND < .3 and RND < .4. Chests, creatures, travellers and merchants take from it",
                  "masks": "ST%(11): bit n-1 for exhibit n read or used; 16, 256 and 2048 (exhibits 5, 9 and 12) are set by finishing the dungeon behind them; 8192: the caretaker has been spoken to"},
        "clock": {"TQ": "turns: 1 a step outdoors and in a dungeon, .5 in the museum, .03 in a town. Governs groups, shop stock, prices of finds", "TM": "days: a step's cost/20 outdoors, .05 in a dungeon",
                  "heldBack": "entering a place outdoors keeps TQ within bounds for your level (14E:1210-1234): levels 1, 2 at most 5400; 3: 4200 to 10200; 4: 7800 to 11400, or 11400 to 13200 with a COPPER KEY; 5 at least 13200; none above", "most": "both stop at 25000 (14E:30100)"}})
    return len(rows)


KEYS = "ACDEFGHILMOPRSTUVWX"
MASKS = {"overworld": (191, 85, 96), "museum": (143, 31, 96), "dungeon": (223, 113, 96), "castle and fortress": (143, 119, 96), "town": (143, 221, 96)}
DISPATCH = {"overworld": ("14E", 500), "museum": ("13A", 404), "dungeon": ("118", 500), "town": ("154", 700), "castle and fortress": ("122", 700)}


def commands():
    names = values("CM$")
    allowed = {p: [n for n in range(19) if (m[n // 8] >> (7 - n % 8)) & 1] for p, m in MASKS.items()}
    write_json("tables/commands.json", {
        "what": "The commands: CM$(n), its key, and where it exists.",
        "commands": [{"number": n, "name": names[n], "key": KEYS[n], "in": [p for p, a in allowed.items() if n in a]} for n in range(19)],
        "note": "number 16 is the star in the original's list (key V): no place has it. END (save) exists only outdoors and in a dungeon, not in the museum, towns, castle or fortress",
        "moves": {"keys": {"@": "north or forward", ";": "east or turn right", "/": "south or back", ":": "west or turn left"}, "MC": "1 north, 2 east, 3 south, 4 west", "joystick": "the stick moves; the button repeats the last command, held down it chooses another"},
        "masks": {p: list(m) for p, m in MASKS.items()}, "source": "file 112 CM$; keys at file 101 $AB0D; masks poked at 14E:30000, 13A:30000, 118:30002, 122:230, 154:25050"})
    return allowed


def chests():
    names = values("IT$")
    write_json("tables/chests.json", {
        "what": "CC%(0..41), what the castle's chests hold: above 25 gold, else an item. Where they stand is in maps/castle-1.json and castle-2.json.",
        "holds": [{"number": n, "holds": v, **({"gold": v} if v > 25 else {"item": names[v]})} for n, v in enumerate(values("CC%"))],
        "rules": {"opened": "the number turns negative and stays so (122:11180); the alarm goes up", "coin": "a chest with 100 gold or more gives a coin from the queue instead, 15 in 100, once the queue has one (122:11100; RND(0) here reads the clock, not the series)", "second copper key": "becomes the brass key (122:11110)",
                  "after a death": "each emptied chest of 100 gold or more fills again with chance .5; the tulip goes back into 28 and the sceptor into 4 (14E:422-424)"},
        "source": "file 112 CC%"})
    return 42


def journeys():
    write_json("tables/journeys.json", {
        "what": "How you get from one place to another, and what is set on the way.",
        "from the museum": [
            {"by": "USE GOLD ARMBAND at a door (cell 115)", "to": "outdoors at 178,106", "at": "13A:5050, 8001-8010, 30003"},
            {"by": "exhibit 2", "to": "Thornberry, town 5; outdoors you are then at 82,120", "at": "13A:4400-4403"}, {"by": "exhibit 5", "to": "the Three Sisters at 164,98, ST%(12)=1", "at": "13A:4420-4424"},
            {"by": "exhibit 7", "to": "Stones of Wisdom", "at": "13A:4520"}, {"by": "exhibit 9", "to": "dungeon 2, Armak, at its lowest level, 8, at 0,1", "at": "13A:4560, 118:30000"}, {"by": "exhibit 12", "to": "dungeon 3, the Four Jewel Dungeon, level 1", "at": "13A:4620"},
            {"by": "exhibit 13", "to": "the flight on Pegasus, ST%(12)=3, then the far land at 175,76, ST%(12)=2; food at least 150", "at": "13A:4640-4647, 14E:3000-3010"}, {"by": "exhibit 14 when EX%(0)=2", "to": "the ending", "at": "13A:4453-4455"}],
        "dungeons": [{"number": 1, "leaves": "outdoors", "at": "118:3400"}, {"number": 2, "leaves": "the museum", "at": "118:3300"}, {"number": 3, "leaves": "the museum", "at": "118:3300"}],
        "dungeonStrength": {"at": "118:3110-3120", "what": "leaving a finished dungeon raises ZT to 25, 40 or 50 (dungeon 1, 2, 3) if it was less", "finished": "ST%(11) gets 16 (with the sapphire coin and the crown), 256 (always), 2048 (with four jewels)"},
        "after death": {"at": "14E:409-431, 118:420-435, 122:1810, 154:3060", "what": "in castle, town and dungeon you die outdoors all the same; the museum brings you back near a random place 74..176 by 74..176 of the main land on land (macro square 44 to 50), full hit points", "place": "XP and YP even, not within 133..138 by 134..138, the castle's island"},
        "flight": {"at": "14E:3000-3450", "legs": [{"x": [75, 97], "y": 72, "water": "calm"}, {"x": [98, 126], "y": 71, "water": "storm"}, {"x": [127, 152], "y": 60, "water": "storm"}, {"x": [98, 122], "y": 86, "water": "storm"}, {"x": [127, 172], "y": 76, "water": "calm"}],
                   "between": "after each leg but the last you hang on the spot for 15 to 39 beats, which cost food too", "costs": ".1 day of food a cell or beat", "back": "the same legs the other way, then the museum, when you board the raft on the far land: RETURN TO MUSEUM? (14E:1076-1078)",
                   "landing": {"follow": "PEGASUS SETS YOU DOWN is printed on landing", "decision": "pegasus_outbound_landing_message", "cartridge": "nothing is printed", "at": "14E:3010"}}})


# ---------------------------------------------------------------- gaming and training

# What the screen and the interrupts take away from the ball of Flip-Flop: so much longer it falls than its own instructions last. AN ESTIMATE, by the audit in
# research/audits/flip-flop-and-stones (6.7 in 100 for the screen, some 900 cycles for each interrupt). To be replaced by a measurement on an emulator of the whole machine:
# the sixtieths from the call of SYS 20495 to its return, times 17045, over "down" in "cycles", less 1. Then run `npm run data`; the port and the tests take the rest from the table.
MACHINE_LOAD = .137
TICK = 17045                                                                 # cycles between two interrupts of an American Commodore's clock


def ball_falls():
    """When the ball of Flip-Flop meets each row and is down, counted on the original's own code (file 171, $53A7), which waits in a loop between its steps.

    The board is one of bumpers that point right and left by turns. Which way the ball goes changes these times by less than one sixtieth. The first ball of a visit
    falls one sixtieth quicker: how long the first wait is, is left over from the ball before."""
    from lib.darkroom import CPU
    memory, code, base, marks = bytearray(65536), original("171"), load_address("171"), []
    memory[base:base + len(code)] = code
    for i in range(32):
        cell = memory[0x5112 + 2 * i] | memory[0x5113 + 2 * i] << 8
        memory[cell] = memory[cell + 1] = 0x59 - i % 2
    cpu = CPU(memory, hooks={0xC066: lambda c: marks.append(("told", c.cycles))})
    step, watched = cpu.step, {0x54ED: "read", 0x5550: "held", 0x558B: "free"}

    def look():
        if cpu.pc in watched:
            marks.append((watched[cpu.pc], cpu.cycles))
        step()
    cpu.step, balls = look, []
    for _ in range(2):
        marks.clear()
        began = cpu.cycles
        cpu.call(0x500F, 10_000_000)
        at = {name: [c - began for n, c in marks if n == name] for name in ("read", "held", "free", "told")}
        held = {b - a for a, b in zip(at["held"], at["free"])}
        assert len(at["read"]) == 9 and len(held) == 1 and len(at["told"]) == 2
        balls.append({"rows": at["read"][:8], "down": at["told"][1]})             # it looks at a ninth row, which there is not, and only falls on; and first it tells the colour, at the eighth
    first, later, held = balls[0], balls[1], held.pop()
    long = (1 + MACHINE_LOAD) / TICK                                              # sixtieths to a cycle, by the clock on the wall
    lost = held * long - 1                                                        # while a bumper flashes no interrupt is let through, and only one waits: the board stands still for the rest

    def table(ball):
        return {"ticks": {"rows": [int(c * long - i * lost) for i, c in enumerate(ball["rows"])], "down": int(ball["down"] * long - 8 * lost)},
                "sixtieths": {"rows": [round(c * long, 1) for c in ball["rows"]], "down": round(ball["down"] * long, 1)}}
    return {"what": "when the ball meets each of the eight rows, and when it is down. 'ticks' is how far the board's own count has come, which decides how many bumpers turn; 'sixtieths' is the time that goes by, for showing it. They differ because the board stands still while a bumper flashes",
            "exact": "cycles: counted on the original's code in file 171, $53A7 to $55A9, of any ball but the first of a visit", "estimated": "load: what the screen and the interrupts add. Ticks and sixtieths follow from both",
            "cycles": {**later, "held": held}, "tick": TICK, "load": MACHINE_LOAD, **table(later), "firstOfVisit": {"what": "one sixtieth quicker; the port lets it fall as the others", "cycles": first, **table(first)}}


def stadium_paths(stadium, base):
    """Where bolts and arrows start and how far they go in a step, in 256ths of a dot of the screen, by the way they come from or fly to: up, right, down, left."""
    def place(low, high=None):
        return [stadium[low - base + k] * 256 + (stadium[high - base + k] * 65536 if high else 0) for k in range(4)]

    def move(fraction, whole):
        return [stadium[fraction - base + k] + 256 * (stadium[whole - base + k] - 256 * (stadium[whole - base + k] > 127)) for k in range(4)]
    way = [stadium[0x7DF6 - base + k] for k in range(4)]                     # the arrows' steps stand in another order
    arrow_x, arrow_y = move(0x7DAC, 0x7DB0), move(0x7DB8, 0x7DBC)
    return {"boltX": place(0x7D74, 0x7D78), "boltY": place(0x7D80), "boltStepX": move(0x7D84, 0x7D88), "boltStepY": move(0x7D90, 0x7D94),
            "arrowX": place(0x7D9C, 0x7DA0), "arrowY": place(0x7DA8), "arrowStepX": [arrow_x[w] for w in way], "arrowStepY": [arrow_y[w] for w in way],
            "boltShapes": [[stadium[0x7DC0 - base + k], stadium[0x7DC4 - base + k]] for k in range(4)], "arrowShape": [stadium[0x7DC8 - base + k] for k in range(4)]}


def stadium_shapes():
    """The 22 moving pictures of the stadium, 24 by 21 dots, a byte to eight dots. File 176 has them packed ($7CF9): 128 and a number is one zero less than that, 129 the end."""
    data, out = original("176"), bytearray()
    i = 0x6033 - load_address("176")
    while data[i] != 0x81:
        if data[i] == 0x80:
            out += bytes(data[i + 1] - 1)
            i += 2
        else:
            out.append(data[i])
            i += 1
    assert len(out) == 22 * 64, len(out)
    return [bytes(out[k * 64:k * 64 + 63]).hex() for k in range(22)]


def gaming():
    odds = [int(v) for v in data_items("177", 9080, 10040)]
    assert len(odds) == 25
    stadium, base = original("173"), load_address("173")
    fields = ["chance", "mostMisses", "pause", "fireHeld", "betweenArrows", "arrowDivider", "pictureDivider", "rasterStep", "divider"]
    waves = [{"level": k, **dict(zip(fields, stadium[0x7EE2 - base + stadium[0x7E92 + k - base]:][:9]))} for k in range(8)]
    speeds = [(70, 1), (52, 1), (46, 2), (40, 2), (38, 2), (36, 3), (34, 3), (31, 3)]
    write_json("tables/gaming.json", {
        "what": "The games: Blackjack, Flip-Flop, Stones of Wisdom and the stadium of the training schools.",
        "decision": "truly random numbers everywhere (Paul; casino_random_source in legacy-rule-decisions.json). Ranges stay as in the code",
        "blackjack": {
            "at": "16D", "cards": "a fresh INT(RND*13+1), above 10 counts 10; there is no deck, and no suits. The ace is 11, or 1 when 11 would be too much", "bet": "up to your gold, at most 500; 0 ends", "table": {"you": "HIT or STAY", "dealer": "one card open; draws to 17 after you stay"},
            "order": "the dealer's first card lies face down, his second open; two aces are never dealt to him at once. Then your two",
            "wins": {"natural": "21 with two cards: twice the bet, even when the dealer has it too", "five cards": "five cards under 21: the bet. With exactly 21 the dealer still plays (16D:365 comes before 366)", "more than the dealer": "the bet", "dealer over 21": "the bet", "equal": "nothing changes", "over 21": "you lose the bet"},
            "dealerBlackjack": "21 with two cards: you lose at once, before you can draw, unless you have a natural",
            "leaning": [{"what": "half of the dealer's naturals are undone: his hidden card is drawn again", "at": "16D:320-340"}, {"what": "a dealer's card that would make 17 to 21 and beat you is drawn again with chance .3, unless it is an ace", "at": "16D:951"},
                        {"what": "the dealer's fifth card is a ten when he has less than 17", "at": "16D:950"}, {"what": "a card that puts you over 21 without an ace is drawn again with chance .35", "at": "16D:983-987"}],
            "closing": {"broke the bank": "more than 2000 won in one sitting: THE HOUSE IS CLOSED, and the alarm is up when you come back (AF=1)", "consolation": "with 10 gold or more at the start and none at the end you get 5"}},
        "flipFlop": {
            "at": "16F, file 171", "board": "32 bumpers in rows of 1, 2, 3, 4, 5, 6, 5, 6, each points left (green) or right (purple), all right at the start of a visit; after every 'interval'+1 sixtieths of a second one of them, at random, turns over, also while you bet and while the ball falls", "bet": "at most 500; also a colour, white or red", "practice": "free: interval 70, 100 passes of time",
            "pays": {"buckets": [1, 1, 2, 2, 5, 5], "colour": "half the winnings more, rounded down, when the colour fits as well"},
            "speed": {"ST%(16)": "the house's level 1 to 8", "up": "one level when ST%(14)/ST%(15) > 1.4 (winnings to losses, each /9), down when < .94; both start again at 99", "levels": [{"level": n + 1, "interval": i, "firstPass": s, "loop": 28 - n} for n, (i, s) in enumerate(speeds)], "at": "16F:120-148"},
            "time": "passes firstPass to 7, each a tick and 'loop' looks at the keys; then bucket 6 is taken for you. From pass 7 the border is red (16F:2220-2260)",
            "scramble": "before each ball the interval is 2 for a while, then back (16F:2180)",
            "ball": {"rule": ["bumpers are numbered 0 to 31 row by row; a bumper is 1 when it points right, 0 left, read at the moment the ball is there", "c = 0. Rows 1 to 6 begin at bumper 0, 1, 3, 6, 10, 15: y = bumper(begin + c), c = c + y", "row 7: y = 1 when c = 0, y = 0 when c = 6 (the walls), else y = bumper(20 + c); k = c + y - 1", "row 8: y = bumper(26 + k); place = 2*k + y",
                              "bucket = place 0 to 11 of 6,5,4,3,2,1,1,2,3,4,5,6; colour red when y = 1, white when 0"],
                     "times": ball_falls(), "odds": "with fair bumpers of 256: buckets 1 and 2 70 each, 3 and 4 42 each, 5 and 6 16 each; colours even",
                     "source": "interface-ledger/legacy_5000-7FFF.json, SYS 20495, checked there in all 256 cases (its times are wrong: see research/audits/flip-flop-and-stones/report.md); it corrects the bucket table of minigame-machine-code-analysis.json"},
            "closing": "winnings of 800 + 500 for every 500 days, at most 2500, in one sitting: THE HOUSE IS CLOSED, alarm up (16F:3210-3220)", "resets": "after 400 gold ahead the level is worked out again (16F:2000)"},
        "stones": {
            "at": "177", "costs": {"first": "the AMETHYST COIN of exhibit 7", "again": "50 gold a match"}, "dice": "five each, INT(RND*6+1)", "bid": "more dice, or as many of a higher value", "loses": "the challenger loses a die when there are at least as many as bid, else the bidder; whoever loses his last die loses the match",
            "intelligence": {"won": "+1 below 60, and +1 more below 30, and +1 more below 15", "lost": "-1 above 9, and -1 more above 39, and -1 more above 49", "at": "177:8050"},
            "odds": {"what": "chance in 100 that the dealer allows for k more dice of a value among u unknown ones: rows u = 1 to 5, columns k = 1 to 5; 100 when k <= 0, 0 when k > u", "table": [odds[i:i + 5] for i in range(0, 25, 5)], "at": "177:9080-10040, 8610-8630"},
            "dealer": {"patience": "ST%(33), set to 50 at every start, never under 40. When he has challenged you and was right, and it stands above 67, it goes back to 67; otherwise nothing holds it from above (177:8012, 8013). He challenges when the odds are below it. *1.2 when you challenge him rightly and your own last bid had been untrue, *.95 when his own challenge fails", "listing": "177:7501-7940, 8210-8230, 8410-8520: follow the listing itself; the research's prose is in minigame-machine-code-analysis.json"},
            "first": "you begin the first round; then whoever lost a die begins"},
        "training": {
            "at": "172, file 173", "costs": 50, "kinds": {"armour": "turn to face the bolt and it is stopped: raises ENDURANCE, ST%(20)", "weapons": "shoot the bolts: raises DEXTERITY, ST%(21), in Alanville and Laingsburg"},
            "waves": {"level": "SB from 1 to 7, three waves each", "bolts": "20, 30, 25 for waves 1, 2, 3; from level 3 on 25, 35, 40", "startLevel": "INT((r less the gifts)/3), at least 1, with r = the rating you have and gifts 1 above 0, 1 more above 4, 1 more above 8", "hits": "five end it", "at": "172:500-630"},
            "rating": {"formula": "S9 = 3*(SB-1) + SC - 1; rating = S9, +1 above 0, +1 more above 3, +1 more above 6", "effect": "the difference to your old rating is added to EN or AG, also when it is negative", "at": "172:2000-2340"},
            "engine": {"levels": waves, "paths": stadium_paths(stadium, base), "shapes": stadium_shapes(), "fields": {"chance": "of 256, that a waiting bolt starts at a step", "mostMisses": "after so many misses it starts anyway", "pause": "steps before the next, plus 0 to 31", "fireHeld": "looks at the button before it counts", "betweenArrows": "looks between two arrows", "divider": "screen beats for one step of the bolts", "rasterStep": "added to a counter of 262 lines each beat: the larger, the more beats", "arrowDivider": "beats a step of the arrows", "pictureDivider": "beats a picture of the bolts"},
                       "rules": "a bolt comes from one of four sides, never twice from the same, and is on you after 70 steps; six at most at once; two arrows at most, each flies 34 beats; an arrow and a bolt destroy each other only on the same line. Level 0 is practice: 10 bolts, ten hits",
                       "source": "file 173 $7E92, $7EE2; interface-ledger/legacy_5000-7FFF.json, SYS 28755"}}})
    return waves


# ---------------------------------------------------------------- formulas

F = lambda name, at, basic, reads, **more: {"name": name, "at": at, "basic": basic, "reads": reads, **more}
FORMULAS = {
    "outdoors": [
        F("creatures come", "14E:1301-1302", "IFRND(1)*(LV+8)>STHENRETURN", "after a step that was taken, when RND*(LV+8) <= meet (tables/terrain.json)"),
        F("bandits' ambush", "14E:1304, 12000-12040", "IFPI%(15)>0ANDTQ>500AND(RND(1)<.06ORLV>2)ANDLV<7", "when creatures come, you have the Compendium, TQ > 500 and LV < 7: always at level 3 or more, else 6 in 100. Takes the Compendium and seven blows of RND*HP/10 (HP/10 counts as 20 above 200 HP); ST%(22)=-3000"),
        F("how many", "14E:1305-1306", "S%=TQ/2500+1:IFS%>7THENS%=7: S=RND(1):V0%=S^(3.2*S+.83)*S%+1", "most = min(7, INT(TQ/2500+1)); r = RND; number = INT(r^(3.2*r+.83)*most + 1)"),
        F("near or far", "14E:1306-1313, 1324-1325", None, "half are on you at once; else they come from a side: UNKNOWN CREATURE APPROACHING. A step away from them avoids them with .65, sideways (and, failing that, away) with .3"),
        F("which", "14E:1602-1610", None, "see tables/terrain.json and creatures.json"),
        F("their hit points", "14E:1620", "AH%(I)=(MWH%(V%)AND255)*(.35+RND(1)/4)*(2+ST%(12))", "INT(hitPoints*(.35+RND/4)*(2+ST%(12))) each: ST%(12) is 0 on the main land, 1 on the islands, 2 on the far land"),
        F("their attack", "14E:1350-1366", None, "each hits with chance min(.75, nimbleness/(AG+10)/2); damage together = INT(.9999 + sum of attack*1.7*(RND+.4)/EN/(V6+2)*(2+ST%(12)))"),
        F("falling unconscious", "14E:1367-1380, 1500", None, "when HP <= V5 and not below 1. V5 is drawn anew after each time: 4 in 10 it is 18*(.7+RND), else -1000 (never). You wake with 60 to 110 HP; each with chance .5: half your food if over 50, all your gold, the weapon in your hand"),
        F("your blow hits", "14E:8010-8020", "S=AG^.8/V9*(18+V7)/11:IFWT=V4THENS=1: IFRND(1)<STHEN8040", "when RND < AG^.8/nimbleness*(18+V7)/11; always with the weapon it dreads", correction="the research's analysis has this the wrong way round"),
        F("your blow", "14E:8040-8041", None, "INT(ZT*(V7/6+.5)/(1+2*RND)); against a creature that dreads some other weapon INT(RND*4+V7/1.3+1); with the weapon it dreads INT(ZT+RND*20)"),
        F("magic outdoors", "14E:7100-7120", None, "fizzles when RND*45 > SM+20; else INT((s-22.5)*15*(RND+1)), s = 24 flame, 25 firebolt"),
        F("getting away", "14E:1001-1004", "IFRND(1)>V9*V0%^.3/AG/5ORRND(1)<.3ORAF=12ORV2>3", "when RND > nimbleness*number^.3/AG/5, or RND < .3, or they are friends, or after four tries"),
        F("after the fight", "14E:8100-8400", None, "food is offered when the creature has some, 6 in 10 times, 4 in 10 when you have more than 200 days"),
        F("spoils", "14E:8130, 8200-8210", None, "food: sum over the creatures of (.7+.6*RND)*food; 1 in 100 a museum coin; without a weapon in slot 4, 4 in 100 a weapon (found, no gold); else INT((.7+.6*RND)*number*gold)"),
        F("bad meat", "14E:1055-1063, 8140", None, "for ten steps after eating, once TQ >= 500: each step with chance .005, or .03 for meat that makes ill, costs INT(HP/3/(1+RND))"),
        F("friends sell", "14E:4020-4320", None, "a friend offers one of: a coin (2 in 10 when the queue has one) for 50+RND*LV*20; a potion of 30 to 69 HP for hp/3*(2 to 3) (3 in 10, or 5 in 10 below 100 HP); food 25 to 54 days for days/2*(1.5 to 2.5) (.45, but .25 below 50 days: the original turns it the wrong way); else a weapon or armour (below)"),
        F("a friend's weapon or armour", "14E:4200-4250, 4700-4724", None, "weapon when slot 4 is free, armour when 7 is (4 in 10 armour when both). s = 10+TQ/600 or 11+TQ/1133; k = INT(min(s/5, 8 or 4)*(.4+RND/1.3)), 1 to INT of that; quality INT(RND*min(4, s-5*k)); price INT(formula with q/4 in place of q/2.8 and q/3.5 * (.6+.4*RND))"),
        F("resurrection", "14E:411-431", None, "see items.json lostAtDeath and journeys.json; a debt becomes the bank balance if that is less")],
    "town": [
        F("your blow hits a guard", "154:2500", None, "RND < (AG+16)*(99+8*WT)/7000/VD, VD = guardDefenceTimes99/99; magic RND < .15*SQR(SM)"),
        F("your blow", "154:2555", None, "b = INT(1+ZT*(WT/2+1)/4); INT(b/2+RND*b). Magic: b = (1.5 flame, 2.5 firebolt)*(22+22*RND); INT(b/distance+1)", source="154:2840"),
        F("a guard's blow", "154:3020-3030", None, "misses when RND < AG/80; else INT(VB*(120+250*RND)/(A+3)^.8/EN^.8+3), VB = guardAttackTimes99/99, A = AT-8 with armour (1 to 5), 0 without", note="AT+8*(AT>0)"),
        F("guards' hit points", "154:25030", None, "guardHitPoints of the town, all alike"),
        F("buy-back bargaining", "154:7200-7480", None, "S8 = min(price, INT(price*KA^.7/11)); his first offer S5 = INT(S8*6/14 + RND*S8/14), the most he will pay S8. Follow the listing for the steps between")],
    "castle": [
        F("your blow hits a guard", "122:2502", None, "RND < (AG+13)*(99+11*WT)/7500/V5, V5 = 1 in the castle, AG/26 in the fortress; magic RND < .17*SQR(SM)"),
        F("your blow", "122:2550", None, "b = INT(ZT*(WT/2+1)/7); INT(b+2*RND*b). Magic: (1.5 or 2.5)*(28+28*RND)/distance, a fifth of it in the fortress", source="122:2840"),
        F("a guard's blow", "122:3020, 3200", None, "misses when RND < AG/99; else INT(V1^1.8*V6*(300+600*RND)/(A+2)/EN^.9+2); V1 = level 1 or 2, V6 = 1 castle, 3.5 fortress; A as in town"),
        F("guards' hit points", "122:380-381", None, "Q+RND: 30 on castle level 1, 50 on level 2 (V1=2 adds 20), 140 in the fortress. On the fortress's second level nobody is given new ones: each guard has what the one of his number on the first was left with", note="Q=30-110*(V%=2)-20*(V1=2); 122:2300-2340 does not go through 380, as 122:1660 does"),
        F("gas", "122:3800-3810", None, "each turn INT(V2+RND*50); V2 = ST%(19)/4 after the gas trap"),
        F("the Compendium attacks", "122:5500-5597, 20500-20540", None, "VD starts at 140; each turn INT(VD/2+RND*VD/2), and with 25 herbs or more INT(h/2+RND*h/2) of them, h = INT(herbs/9). A jewel at 222: VD*.95; at 223: ends it"),
        F("the Warlord attacks", "122:5700-5740", None, "each turn INT(80+99*RND); he has 420 hit points (122:7250)")],
    "dungeon": [
        F("a hidden trap", "118:1140-1181", "S%=(RND(1)*50+10)*V2^1.6*(1-.6*(TC=10))", "INT((10+50*RND)*V2^1.6), 1.6 times as much for a hole", note="the comparison is -1, so the hole hurts more, not less"),
        F("a creature appears", "118:6500-6530", None, "each turn without one beside you, 5.5 in 100, while fewer than 2+2*V2 are about: a random open cell 1..14 by 1..14, kind INT(RND*6), 6 more below level 4"),
        F("its attack", "118:6030-6055", None, "hits when RND*70 > AG; see dungeon-creatures.json"),
        F("your blow", "118:7020-7036", None, "hits when RND*70 < AG+30; INT((RND+.5)/45*(ZT+30)*(VD+4)*1.5), 2.5 for 1.5 under PSYCHO STRENGTH", correction="the research's analysis says psycho strength weakens; the comparison is -1, so 1.5-(VE>0) is 2.5"),
        F("magic", "118:8030-8050", None, "fizzles when RND*45 > SM+15, or 5 in 100; else INT((1/distance+.3)*45*(1+RND)), doubled for a firebolt"),
        F("befuddle", "118:8150-8160", None, "with 250 HP or more 7 in 100 backfire: you lose 5 to 9 turns. Else creatures stand still for V1/2+25 to 34 turns"),
        F("chest", "118:4515-4583", None, "from level 3 down 3 in 100 a trap: HP/4 (450 to 500 above 2000). Else 84 in 100 gold; else 3 in 10 a coin; else armour if slot 7 is free, a weapon if slot 4 is; else gold. Gold INT((V5+10*V2)*20*RND+60), until GD passes VF, set on arrival to GD+8000+9000*V2: then THE CHEST IS EMPTY"),
        F("box", "118:4600-4630", None, "from level 2 down without a compass 4 in 10 a compass; else INT((.5+RND)*LV*50+20) hit points")],
}


def formulas():
    write_json("tables/formulas.json", {
        "what": "The arithmetic of the rules, with BASIC's -1 for true worked in. It is a guide to the listings (data/listings), not a replacement: they decide.",
        "words": {"RND": "0 up to but not 1, new each time", "INT": "rounds down, also where the original only stored into a whole-number variable", "AG EN ZT KA SM": "dexterity, endurance, strength, charm, intelligence", "WT AT": "kind of weapon in hand, armour worn", "V6 V7": "tables/equipment.json, strength outdoors"}, **FORMULAS})
    return sum(len(v) for v in FORMULAS.values())


def main():
    return {"creatures": creatures(), "dungeon creatures": dungeon_creatures(), "terrain": terrain(), "equipment": equipment(), "items": items(), "towns": len(towns()), "services": services(), "levels": level_table(),
            "commands": len(commands()), "chests": chests(), "journeys": journeys(), "gaming": len(gaming()), "formulas": formulas()}


if __name__ == "__main__":
    print(main())
