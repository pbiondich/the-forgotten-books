"""The new character: every variable, array and string of the original's start image (file 112), each with its meaning.

Writes data/start.json. The values are the file's; where a number is written and read comes from the research's own index
(state-index-usage.json); the meanings are read off the listings.
"""
from __future__ import annotations

from lib.image import decode
from lib.research import original, research_json, write_json

KEEP = {  # what a save must carry
    "HP": "hit points", "FO": "food, in days", "GD": "gold", "BU": "gold in the bank", "LV": "level, 1 to 10",
    "AG": "dexterity (how well you hit and dodge)", "ZT": "strength", "KA": "charm (prices)", "EN": "endurance (how much a blow hurts)", "SM": "intelligence (magic)",
    "TM": "time, in days", "TQ": "turns; the world grows richer and more dangerous with it", "XP": "place outdoors, x (map cell + 64)", "YP": "place outdoors, y",
    "WN": "slot of the weapon in hand, 99 none", "WT": "its kind, 0 bare hands", "AN": "slot of the armour worn, 99 none", "AT": "its kind, 0 none", "IT": "item in hand (READY)", "MT": "magic last chosen, as an item number",
    "CM": "the last command, repeated by the button; 11 = PASS", "DL": "game speed 1 to 5 as the player sees it", "NA$": "the character's name; STARTUP until one is typed (104:6400)"}
WORK = {
    "AF": "outdoors: 0 alone, 1 to 4 something comes from that side, 10 or 11 creatures here, 12 friends; in towns and castle: 1 = alarm", "MC": "the step or turn just made: 1 north or forward, 2 east or right, 3 south or back, 4 west or left; 0 = a command",
    "CH": "the answer to the last choice", "TC": "ground or cell you stand on", "TN": "ground or cell you are about to step on", "X": "place in a town, castle, dungeon or the museum", "Y": "the same, y",
    "VF": "how many attack you; in a dungeon the gold after which its chests are empty. -99 at the start", "Q1": "address of the sound call SYSQ1", "Q2": "address of SYSQ2; the fortune teller and the towns use it for other things (154:4020)", "Q3": "address of SYSQ3",
    "S2": "scratch; 40 is a leftover", "I": "loop counter; 35 is a leftover", "J": "loop counter; a leftover", "N": "loop counter; a leftover", "Q": "loop counter", "D": "not used by any program", "A$": "scratch; its pointer leads out of the image, so its text is unknown", "B$": "scratch",
    "VC": "number of the town you are in, 0 to 11; in a dungeon the strength of your armour", "V%": "0 town, 1 castle, 2 fortress; outdoors the kind of creature", "LV": KEEP["LV"]}

ST = {
    0: ("gold in the mint", "ROB takes it all, .8 of it is there the next time"), 1: ("place in the museum", "x + 32*y + 1024*facing; facing 0 north, 1 east, 2 south, 3 west. 3107 = 3,1 facing west; 40 = 8,1 at a door after a death"),
    2: ("exhibits whose picture opens as soon as you read the plaque", "bit n-1 for exhibit n; 31058 = 2, 5, 7, 9, 12, 13, 14, 15; nothing ever changes it"),
    3: ("the caretaker's offer", "1 accepted, 2 the news about the crown given, 4 the news about the sceptor given"), 4: ("how much he has told of the stolen scroll", "0 to 3, one each 1500 turns"),
    5: ("debt to the lender", ""), 6: ("day it is due", "-1 none"), 7: ("town your letter is for", "-1 none"), 8: ("the fortune teller's next line", "1 to 36, then 1 again"), 9: ("on a raft", "1 yes; written when you save outdoors, and for the flight"),
    10: ("stage of the ladder of deeds", "0 to 7; tables/levels.json"), 11: ("deeds", "bit n-1: exhibit n read or used; 16, 256, 2048 by finishing dungeon 1, 2, 3; 8192 the caretaker met"),
    12: ("which land you are in", "0 the main land, 1 the Three Sisters, 2 the far land, 3 on the way there"), 13: ("rafts bought and not lost", "the shops of towns 0 to 10 sell none above 3; -1 when a SEEK SPELL leaves one behind"),
    14: ("Flip-Flop: won, in ninths", ""), 15: ("Flip-Flop: lost, in ninths", ""), 16: ("Flip-Flop: the house's level", "1 to 8"), 17: ("gas room of the fortress that caught you", "8 or 9; only that one works after"),
    18: ("the Guardians", "0 nothing, 1 marked by the nobleman, 2 ruby coin given, 3 told where the scroll is, 4 the fortress is gone"), 19: ("full hit points", ""), 20: ("training: endurance won", "the Dangler takes from it"), 21: ("training: dexterity won", ""),
    22: ("when the caretaker last told of the scroll", "TQ; 32000 = not before the scroll is stolen, which sets -3000"), 23: ("the potion wizard has helped", ""), 24: ("Casandra has helped", ""), 25: ("raft on the islands or the far land", "x*256+y-32767, 32767 none"),
    26: ("raft on the main land", "the same"), 27: ("raft on the main land", ""), 28: ("raft on the main land", ""), 29: ("raft on the main land", ""), 30: ("the coins on offer, while saved", "1024, 32 and 1 times the three"),
    31: ("town that remembers you", "-1 none; -9 after a death"), 32: ("written -99 at the start and at a death, never read", ""), 33: ("the Stones dealer's patience", "set to 50 at every start"), 34: ("which program you came from", "0 outdoors, 1 town, 2 castle, 3 museum, 4 dungeon, 9 start, 10 Guardians, -1 death; how the screen is brought up"),
    35: ("towns where the caretaker's bad news has come true", "bits 2^4, 2^9, 2^10"), 36: ("day of the last bank visit", "interest"), 37: ("a dungeon has been entered", "")}
EX = {0: "the great finale: -1 closed, 1 the Compendium is home, 2 seen, and the caretaker ends the game", 1: "weaponry; -2 once you have the knife, which closes it until you come again (then 1), -1 once you have the staff, which closes it for good", 2: "Thornberry", 3: "the fountain; -1 when the tulip is home", 4: "the herb; later the healers count in it, 99 or more once you have bought herbs",
      5: "pirate treasure", 6: "currency", 7: "Stones of Wisdom", 8: "tapestry", 9: "the test", 10: "the lost displays; above 0 the inner part of the museum is open", 11: "the guardian; the castle door hears the password when it is not 0; -1 after one reading", 12: "the four jewels", 13: "Pegasus; -2 (closed) from level 6 on while you have the Compendium",
      14: "the caretaker: -2 not in, 1 in; set at each arrival", 15: "welcome; the bracelet and it count here, at 2 the walls of the entrance hall are open (13A:30030)", 16: "no exhibit has this number"}
ARRAYS = {
    "PW%": "weapons (0 to 4) and armour (5 to 7) you carry: kind, 0 empty", "PQ%": "their quality, 0 to 4", "PI%": "possessions, how many of each item: tables/items.json", "CC%": "the castle's chests: tables/chests.json", "ST%": "the state of the world, one by one below", "EX%": "the exhibits, how often used; below 0 closed",
    "AH%": "scratch: hit points of whoever fights you, lists of a shop, dice", "MA%": "outdoor creatures: tables/creatures.json", "MW%": "outdoor creatures", "MF%": "outdoor creatures", "VL": "VL(facing,0) and VL(facing,1): the step x and y for facing 0 north, 1 east, 2 south, 3 west",
    "WA$": "names of weapons and armour", "QU$": "names of qualities", "IT$": "names of items; 9 is written over with the town's name and MAIL (154:4398)", "OP$": "verbs of USE", "TW$": "names of towns", "MN$": "names of outdoor creatures", "CM$": "names of commands", "D$": "names of directions", "CH$": "words of choices; 11 is changed to OTHER in a dungeon and back", "B$": "scratch: signs of a town's houses, dungeon creatures"}


def main():
    scalars, arrays = decode()
    usage = research_json("state-index-usage.json")["games"]["legacy"]

    def places(array, index):
        u = usage.get(array, {}).get("indices", {}).get(str(index))
        if not u:
            return {}
        return {k: sorted({x["at"] for x in u[f]}, key=lambda a: (a.split(":")[0], int(a.split(":")[1]))) for k, f in (("written", "writes"), ("read", "reads")) if u[f]}

    variables = []
    for name, value in scalars.items():
        kept = name in KEEP
        variables.append({"name": name, "value": value, "means": KEEP.get(name) or WORK.get(name) or "scratch, used for many things", "keep": kept})
    assert set(KEEP) <= set(scalars) and set(WORK) <= set(scalars), (set(KEEP) | set(WORK)) - set(scalars)
    assert set(ARRAYS) == set(arrays) and set(ST) == set(range(38)) and set(EX) == set(range(17))
    st = [{"index": i, "value": arrays["ST%"]["values"][i], "means": ST[i][0], **({"values": ST[i][1]} if ST[i][1] else {}), **places("ST%", i)} for i in range(38)]
    ex = [{"exhibit": i, "value": arrays["EX%"]["values"][i], "means": EX[i], **places("EX%", i)} for i in range(17)]
    name = original("112")
    offers = {"queue": [0, 0, 0], "where": "machine memory $1AF3-$1AF5, not BASIC; empty in the program file and at a new start (ST%(30)=0, 116:3600)", "means": "museum coins on offer, tables/levels.json"}
    write_json("start.json", {
        "what": "A new character, exactly as the original starts one, and what every variable is.",
        "fields": {"keep": "true: belongs in a saved game; false: working space, written before it is read or without lasting meaning", "written, read": "lines that write and read this place by its number; a line that picks the number by a variable is not listed"},
        "saves": "the original saves the whole of its variable memory. For a rebuilt game: the variables with keep, PW%, PQ%, PI%, CC%, ST%, EX%, the rafts (ST%(25..29)), the coins on offer, and which place you are in with X, Y, facing and level when you save in a dungeon (V2 the dungeon, V5 the level, V6 the facing)",
        "namedByThePlayer": {"most": 14, "letters": "codes 32 to 90: capitals, digits, space and signs", "at": "104:6020-6430"},
        "firstPlace": "the museum: after the opening story 116:4050 loads 13A (ST%(34)=3), which reads ST%(1): x 3, y 1, facing 3",
        "variables": variables, "arrays": [{"name": k, "size": arrays[k]["dimensions"], "means": ARRAYS[k], **({} if k in ("ST%", "EX%") else {"values": arrays[k]["values"]})} for k in ARRAYS],
        "ST%": st, "EX%": ex, "coinsOnOffer": offers, "source": f"file 112, {len(name)} bytes at $9000; interface-ledger/legacy_8000-9FFF_and_variables.json"})
    return len(variables), sum(v["keep"] for v in variables), len(arrays)


if __name__ == "__main__":
    print(main())
