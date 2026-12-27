"""Build the authoritative Legacy of the Ancients BASIC extraction report.

This utility performs extraction only.  Every recovered BASIC source line is
preserved verbatim and accompanied by machine-readable gameplay indexes.
"""
from __future__ import annotations

from collections import defaultdict
from hashlib import sha256
from pathlib import Path
import json
import re
import sys
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
from cartridge import game_files, read_chips  # noqa: E402

BASIC = Path("/Users/paul/Downloads/Legacy+Legend-Saxxon_extracted/basic_source")
MANIFEST = BASIC / "basic_manifest.json"
REFERENCE = ROOT / ".reference" / "Xle"
GAME_XML = REFERENCE / "LegacyOfTheAncients" / "Content" / "Game.xml"
OUT = ROOT / "extraction" / "legacy-basic-analysis.json"

PROGRAMS = {
    "program_002": ("Attract/demo sequence", ["demo", "presentation"], "Scripted museum, overworld, dungeon, town, castle and gambling scenes. Demo DATA drives movement, text, sounds and effects; exits to title file 4."),
    "program_005": ("Guardians of the Scroll dialogue", ["quest", "guardians", "compendium", "ruby-coin"], "Secret-society quest stages: gives Ruby Coin for Four Jewels dungeon, later locates Compendium in fortress, and acknowledges final recovery."),
    "program_007": ("Castle and Warlord Fortress driver", ["castle", "fortress", "combat", "warlord", "compendium", "traps", "chests"], "Two-level castle/fortress movement and combat, guards, Warlord, chests, keys, magic ice, invisibility, healing, Compendium theft/recovery and fortress destruction."),
    "program_009": ("Town driver", ["town", "shops", "combat", "bank", "loans", "robbery", "mail", "gambling", "training", "fortune"], "All town services and encounters: food, weapons, armor, general supplies, herbs, raft, bank, lender, buy-back haggling, casino/training routing, mail delivery, fortunes, jail, mint, guards and robberies."),
    "program_010": ("Overworld driver", ["overworld", "combat", "encounters", "terrain", "travel", "death", "resurrection", "pegasus", "barter"], "Terrain/raft travel, food/time costs, routing to towns/castle/museum/dungeons, monster groups, combat, food/gold/equipment drops, barter, sickness, Compendium bandit ambush, death/resurrection and Pegasus flight."),
    "program_014": ("Stones of Wisdom", ["minigame", "dice", "ai", "intelligence-training"], "Five-dice bidding/challenge game with probabilistic dealer AI, adaptive threshold, dice attrition, intelligence changes and 50-gold matches."),
    "program_019": ("Title, instructions and character manager", ["title", "instructions", "character-creation", "save-game", "demo"], "Title menus, keyboard/joystick instructions, color test, new/restart/erase character flows, name validation and demo launch."),
    "program_021": ("Flip-Flop gambling game", ["gambling", "flip-flop", "economy"], "Timed bucket/color betting, machine-controlled ball/bumpers, adaptive payoff speed, practice mode, winnings/losses and house-close threshold."),
    "program_022": ("New-game introduction and context router", ["intro", "routing", "save-game", "character-restore"], "Corpse/armband/Compendium opening story; restores packed museum/coin state and routes to overworld, dungeon or museum."),
    "program_023": ("Galactic Museum driver", ["museum", "exhibits", "caretaker", "progression", "quests", "teleport"], "All sixteen exhibits, coin insertion, caretaker offers/promotions, Crown/Scepter/Tulip quests, equipment/gold rewards, Four Jewels, Pegasus, town/dungeon transport and museum exit."),
    "program_027": ("Dungeon exploration driver", ["dungeon", "combat", "traps", "treasure", "spells", "monster-specials", "quest-items"], "Dungeon movement, hidden traps/monsters, climbing, chests/boxes, weapon/armor/coin loot, compass, Crown/Jewels, combat, monster special attacks, spell use, save/exit and completion rewards."),
    "program_030": ("Blackjack", ["gambling", "cards", "economy"], "Original Legacy Blackjack rules including randomized draw correction, natural/five-card wins, dealer logic, bets, bank-break and broke-player gift."),
    "program_031": ("Stadium endurance/dexterity training", ["minigame", "endurance-training", "dexterity-training"], "Machine-controlled firebolt training; BASIC computes session score and directly raises or lowers endurance/agility and their stored training ratings."),
    "program_032": ("Victory museum exhibit and credits", ["ending", "celebration", "story"], "DATA-driven personalized ending recounting Crown/Scepter, Tulip, Knight's Test, Four Jewels, Pegasus and Warlord victory; artwork/music/credits."),
    "program_037": ("Stones of Wisdom instructions/tutorial", ["minigame", "instructions", "dice"], "Interactive scripted dice tutorial; shares routines with Stones of Wisdom through BASIC memory-base switching."),
    "program_040": ("Castle NPC dialogue", ["castle", "arovyn", "casandra", "wizard", "attributes"], "Arovyn quest-mark dialogue, potion seller's one-time attribute boost, and Casandra's one-time gold/charisma choice plus Tulip hint."),
    "program_044": ("Save/restore state handoff", ["save-game", "character-restore", "packed-state"], "Restores packed overworld markers and three museum coins, resumes saved context, and preserves dungeon direction."),
    "program_045": ("Save/restore state handoff duplicate", ["save-game", "character-restore", "packed-state"], "Byte-for-byte BASIC duplicate of program_044 at another cartridge file/load stub."),
}

MECHANICS = {
    "program_005": ["ST%(18)=1: Guardians give PI%(22)=1 Ruby Coin and advance ST%(18)=2.", "With four Guard Jewels (PI%(14)=4) at stage2, locate Compendium and advance ST%(18)=3; other stages return to town file84."],
    "program_007": [
        "Melee hit RND<(AG+13)*(99+WT*11)/7500/V5; spell hit RND<sqrt(SM)*.17. Melee damage=ZT*(WT/2+1)/7, randomized from 1x to3x; spells S%=(CH-7.5)*(28+RND*28), divided by5 in fortress.",
        "Guard damage=V1^1.8*V6*(300+RND*600)/(AT+8*(AT>0)+2)/EN^.9+2; dodge RND<AG/99. Fortress V5=AG/26,V6=3.5; castle V5=V6=1.",
        "Warlord periodic damage=INT(80+RND*99). Compendium periodic damage=INT(VD/2+RND(0)*VD/2), starts VD=140; herb use halves VD once and Magic Ice can stop it. Herbs heal min(maxHP,HP+maxHP/2).",
        "Compendium pickup sets PI%(15)=1 and V1%=420 Warlord HP. Death in fortress removes Compendium. Escape with Compendium sets ST%(18)=4 and plays fortress destruction; escape without it reports forgotten scroll.",
        "Gas traps cause V2+RND*50 damage. Plant gives 3..5 Magic Seeds. Armor box grants PW%(7)=12/PQ%(7)=2 and equips AT=12. Chest contents use CC% table; 15% chance of museum coin when CC%>99.",
        "Surprise fortress guard grants PW%(0)=7 Broadaxe and opens cell route. Killing Warlord starts five-minute self-destruct state S0%=3000.",
    ],
    "program_009": [
        "Food price=INT(13-KA/7)/10 per day, maximum5000; robbery gets30+INT(RND*30) days. Mail delivery pays95+INT(RND*3)*15; new destination is a different random town among 12.",
        "Weapon stock S=min(44,10+TQ/600); armor S=min(24,6+TQ/1133), supplied by SYS6217/6220. Weapon value=(ID^1.05+quality/2.8+2)^2.1*4-10; armor=(ID^1.02+quality/3.5-6)^3.2.",
        "Direct used-equipment sale offer=INT(base*KA^.7/11), capped base, then80%. Buy-back negotiation at7250-7580 has randomized offers/counteroffers and final-offer behavior.",
        "General prices before town multiplier: Magic Flame25, Firebolt50, Befuddle120, Psycho Strength150, Kill Flash300, Seek10+LV*30. Carry cap100 except Kill Flash20.",
        "Healer full cure=INT((maxHP-HP)/2*V0+.9); herbs=INT(maxHP/3*V0)+30, maximum40. Healer visits advance herb readiness EX%(4), then sell herbs.",
        "Bank interest=INT(BU+BU*(INT(TM)-ST%(36))/999), then timestamp ST%(36)=TM. Lender maximum=LV*200; debt=1.5*principal, dueTM+120. Partial payment reduces debt80% of payment; overdue minimum=INT(debt*.3)+1 with cash adjustments and 14-day extension.",
        "Raft price=INT(V0*1200/15^.6), subject to town/story gates; otherwise Climbing Gear costsINT(30*V0). Fortune price=5+INT(sqrt(GD)/9), fortune index ST%(8) cycles1..36; text comes through SYS49188.",
        "Mint theft adds ST%(0) gold then ST%(0)*=.8; later attempts report empty. Bank robbery pays150+INT(RND*10)*10 once. Museum-coin seller price=(50+RND*LV*20)/(1-(price>GD)).",
        "Guard melee hit RND<(AG+16)*(99+WT*8)/7000/VD; damage=(1+ZT*(WT/2+1)/4)/2+RND*damage. Spell hit RND<sqrt(SM)*.15 and damage=(CH-7.5)*(22+RND*22).",
        "Guard attack damage=VB*(120+RND*250)/(AT+8*(AT>0)+3)^.8/EN^.8+3; dodge RND<AG/80. Jail release takes half gold above149, all gold, or highest equipment; if none creates100 debt dueTM+120.",
    ],
    "program_010": [
        "Travel calls SYS11264 then SYS11273: food/time cost=TN/20 each and TQ+1. Dungeon steps separately use food/time. TQ and TM capped25000.",
        "Encounter group V0%=RND^(3.2*RND+.83)*min(7,TQ/2500+1)+1. Terrain controls encounter probability/table; monster V8=MAS% low byte, V9=MAS%/256, HP=(MWH% low byte)*(.35+RND/4)*(2+ST%(12)).",
        "Group attack hit chance S3=min(.75,V9/(AG+10)/2); each hit adds V8*1.7*(RND+.4)/EN/(V6+2)*(2+ST%(12)), rounded up. Unconsciousness can restore HP60+RND*50 but remove food/gold/weapon.",
        "Melee hit S=AG^.8/V9*(18+V7)/11; normal damage=ZT*(V7/6+.5)/(1+2RND). Non-vulnerable fallback=RND*4+V7/1.3+1; vulnerable weapon damage=ZT+RND*20.",
        "Monster gold=(RND*.6+.7)*initialGroup*(MFG% low byte). Flesh food=(RND*.6+.7)*(foodByte AND63) per original group member; toxic food can later cause sickness. 1% museum-coin and4% weapon-drop chances remain explicit.",
        "Barter potion heals30+RND*40 at price=healing/3*(2+RND); food25+RND*30 at price=food/2*(1.5+RND); equipment prices and stock are randomized at4700-4724.",
        "Death: FO=38+RND*20, HP=maxHP, GD=20+RND*20; weapons cleared, herbs/climbing gear/mail/seeds removed, probabilistic armor loss, museum coins24..29 cleared and quest items returned to CC% markers. Respawn random even coordinates74..178 until suitable grass, excluding museum environs.",
        "Compendium carrier after TQ>500 can be ambushed at6% or LV>2 (LV<7): loses PI%(15), ST%(22)=-3000, seven randomized hits, then quest continues.",
        "Seek spell returns to museum only outside/on land, clears raft/encounter and sets XP179,YP104. Pegasus routes to museum and sets ST%(12)=3.",
    ],
    "program_014": ["Each match costs50. Both sides start five dice; loser loses one die. Dealer uses exact probability table DATA17..83, adaptive ST%(33) threshold clamped40..67, randomized legal raises and challenge logic at7501-8230.", "Match result adjusts SM by0..3 depending on current intelligence and win/loss; all dealer rolls, bid calculations and challenge conditions are preserved in source."],
    "program_021": ["Bet cap500. Bucket multipliers1,1,2,2,5,5; correct color addsINT(winnings*.5). Practice mode disables monetary settlement.", "ST%(14)/ST%(15) tracks win/loss ratio and changes ball speed/payout difficulty state ST%(16) from1..8. House closes when net winnings exceed min(2500,800+INT(TM/500)*500).", "Ball/bumper physics and final bucket S1 are machine-code SYS20480..20498; BASIC selection, timing, multipliers and settlement are complete."],
    "program_023": [
        "Exhibits0..15 map to artifact, weaponry, Thornberry, fountain, herb, pirate treasure, native currency, Stones, tapestry, knight test, lost displays, guardian, Four Jewels, Pegasus, information and welcome.",
        "Weaponry grants weapon ID0/1 with quality0/1/2 according to visit. Native Currency gives max(500,INT(350*(1+LV)*(1+RND))) gold. Herb exhibit consumes Tulip PI%(10), grantsKA+10 and closes exhibit.",
        "Caretaker levels use LV=S; maxHP starts200 and adds cumulative100 per level, plus100 beyond level5. Exact quest/offer decision tree V7 at4203-4271 and4450-4475 is preserved.",
        "Caretaker offers include Iron Key, Crown/Scepter rewards, Tulip secret-passage bit, Four Jewels permission, Knight's Test and level rewards. Final exhibit path sets PI%(15)=0,HP=3000 andGD>=50000.",
        "Fountain sets ST%(11) bit8. Thornberry transports to XP82,YP120; Pirate's Lair to XP164,YP98/ST%(12)=1; Four Jewels to dungeon V2=3; Armak to V2=2; Pegasus sets ST%(9)=1,ST%(12)=3 andFO>=150.",
        "Museum coin insertion decrements the matching PI%(17..23). Exhibit revisit/reread behavior and EX% visit counters are fully preserved.",
    ],
    "program_027": [
        "Dungeon step costsFO.05,TM.05,TQ+1. Trap damage=(RND*50+10)*V2^1.6*(1-.6*(TC=10)); hidden holes also change level.",
        "Monster hit avoidance RND*70<=AG; damage=(RND+.5)*V0%, with V0%=10*(V2-(V2=3))/(armorVC+3)*(V5+6). Spawns HP=(monsterType+15+15RND)*2.4*V2.",
        "Melee hit RND*70<AG+30; damage=(RND+.5)/45*(ZT+30)*(VD+4)*(1.5-(PsychoStrengthVE>0)). Spell hit requires RND*45<=SM+15 and RND>=.05; damage=(1/distance+.3)*45*(1+RND)*(1-(MT=25)).",
        "Chest gold=(V5+V2*10)*20*RND+60; 3% booby trap on deeper levels. Equipment IDs useTQ, dungeon and level at4560-4564; museum coin chance is16% branch with30% subchance.",
        "Boxes heal(.5+RND)*LV*50+20 or grant Compass. Four Jewels dungeon gives PI%(14) until4; Armak special chests give Sapphire Coin/Crown; completion returns quest items on death if unfinished.",
        "Exit sets ST%(11) quest bits: Pirate Crown/Scepter16, Armak256, Four Jewels2048. Strength rises to15+10*V2-5*(V2>1) if below threshold.",
        "Specials: Knuckles 3% weapon break; Dangler3% armor loss; Giant Slug6% endurance drain whenST%(20)>=3; Befuddle can backfire7% whenHP>=250; Psycho Strength lasts20+RND*10; Kill Flash clears monsters.",
    ],
    "program_030": ["Bets cap500, net bank-break2000. Natural pays2x, normal/five-card/dealer-bust pays1x; dealer stops17+. Draw rerolls at950-987 are Legacy-specific and preserved.", "If GD=0 and started with>9, grants5 gold; returns town file84."],
    "program_031": ["Each session costs50. Machine SYS28755 returns hits PEEK32322; BASIC score S8 derives level/wave completed, adjusted by milestones. Score greater/equal/less than ST%(20+SF) raises/leaves/lowers endurance(SF0) or agility(SF1) by exact delta."],
    "program_040": ["Potion costs2500 once: ifAG<=EN setsAG36 andEN+5, otherwise EN36 andAG+5; ST%(23)=1.", "Casandra once offers GD+5000 orKA+15 and setsST%(24)=1; if Tulip/quest bit absent, reveals secret-passage hint.", "Arovyn requiresZT>25, setsST%(18)=1 and gives Guardian mark dialogue."],
    "program_044": ["Restores packed ST%(25..29) via SYS11309 and three coins through SYS5955/5952 into ST%(30); SYS49281 performs banked restore.", "ST%(34)=0 resumes outside ST%(9)=V0; otherwise negates dungeon V2 on restore/save transitions."],
    "program_045": ["Identical BASIC state/save handoff to program_044; retained as separate original cartridge file."],
}

STATE = {
    "HP": "Hit points", "FO": "Food days", "GD": "Carried gold", "BU": "Bank gold", "LV": "Caretaker level", "ZT": "Strength", "AG": "Agility/dexterity", "KA": "Charisma/charm", "EN": "Endurance", "SM": "Intelligence", "TM": "World time", "TQ": "Travel/action quotient", "WN": "Equipped weapon slot (99 none)", "WT": "Equipped weapon ID", "AN": "Equipped armor slot (99 none)", "AT": "Equipped armor ID", "XP": "Overworld X", "YP": "Overworld Y", "X": "Local/dungeon X", "Y": "Local/dungeon Y", "V2": "Dungeon ID in dungeon driver: 1 Pirate,2 Armak,3 Four Jewels; context-dependent elsewhere", "V5": "Dungeon level in dungeon driver; context-dependent elsewhere",
    "PI%": "Persistent item quantities; IDs in secondary_catalogs.items", "PW%": "Equipment IDs: slots0..4 weapons,5..7 armor", "PQ%": "Equipment qualities0..4", "CC%": "Persistent chest/marker values (machine-initialized)", "EX%": "Persistent museum/town exhibit and readiness counters", "AH%": "Combat, shop, NPC, monster and minigame numeric workspace", "MAS%": "Packed outside-monster attack/defense table", "MWH%": "Packed outside-monster HP/vulnerability table", "MFG%": "Packed outside-monster gold/food table", "ST%": "Persistent global story/status array",
    "ST%(0)": "Town mint gold reserve", "ST%(1)": "Museum packed X/Y/direction return position", "ST%(2)": "Museum exhibit usage bitflags", "ST%(3)": "Caretaker Crown/Scepter quest bitflags", "ST%(4)": "Caretaker timed reward counter", "ST%(5)": "Lender debt", "ST%(6)": "Lender due date", "ST%(7)": "Mail destination town; -1 none", "ST%(8)": "Next fortune index1..36", "ST%(9)": "Overworld raft/Pegasus mode", "ST%(10)": "Museum privilege/coin progress count", "ST%(11)": "Quest and secret-passage bitflags (Crown16, Armak256, FourJewels2048, Tulip8)", "ST%(12)": "Overworld/museum/Pegasus travel context", "ST%(13)": "Raft/travel marker", "ST%(14)": "Flip-Flop winnings accumulator", "ST%(15)": "Flip-Flop losses accumulator", "ST%(16)": "Flip-Flop difficulty/payoff state", "ST%(17)": "Castle gas-trap door state", "ST%(18)": "Main Compendium/Guardian story stage", "ST%(19)": "Maximum HP", "ST%(20)": "Endurance training rating", "ST%(21)": "Dexterity training rating", "ST%(22)": "Caretaker cooldown / Compendium ambush timestamp", "ST%(23)": "Wizard potion purchased", "ST%(24)": "Casandra reward claimed", "ST%(25)": "Packed museum/overworld marker", "ST%(26)": "Packed overworld marker", "ST%(27)": "Packed overworld marker", "ST%(28)": "Packed overworld marker", "ST%(29)": "Packed overworld marker", "ST%(30)": "Three packed museum-coin selections", "ST%(31)": "Town hostility/last jail town", "ST%(32)": "Persistent state (exact semantics unresolved in BASIC review)", "ST%(33)": "Stones of Wisdom dealer challenge threshold", "ST%(34)": "Driver/context handoff: title0,town1,fortress2,museum3,dungeon4,demo9,ending10", "ST%(35)": "Town/caretaker visited bitflags", "ST%(36)": "Bank interest timestamp", "ST%(37)": "Dungeon visited flag",
}

SYS_ALIASES = {
    "Q1": 50950, "Q2": 50944, "Q3": 50992,
    "VA": 49185, "V6": 49272, "Q": 49263, "S": 49245,
}

SYS_NAMES = {
    4864: "title input wait", 4867: "title animation wait", 5952: "museum-coin selection clear", 5955: "museum-coin random selection", 5891: "screen/map setup", 6154: "map sprite setup", 6157: "map movement attempt", 6160: "player sprite redraw", 6166: "directional attack/target inspect", 6169: "map enemy remove", 6172: "town/castle sprite visibility", 6175: "map state setup", 6184: "map redraw", 6187: "player alarm/display state", 6190: "map viewport setup", 6193: "town merchant removal", 6199: "map direction preview", 6202: "local tile inspect", 6205: "NPC inspect", 6208: "key/door interaction", 6211: "chest inspect/open", 6214: "map object clear", 6217: "shop stock begin", 6220: "shop stock next", 6223: "map/town initialization",
    11264: "overworld movement/terrain attempt", 11270: "overworld marker set", 11273: "overworld movement finalize", 11276: "overworld marker clear", 11279: "raft embark", 11285: "weather/water effect", 11291: "travel display mode", 11294: "adjacent town inspect", 11297: "outside monster display", 11300: "outside encounter clear", 11303: "terrain/coordinate inspect", 11306: "outside state cleanup", 11309: "packed overworld marker get",
    20480: "Flip-Flop machine UI", 20483: "Flip-Flop speed/state", 20486: "Flip-Flop screen state", 20489: "Flip-Flop bumper/ball state", 20492: "Flip-Flop animation state", 20495: "Flip-Flop ball drop/result", 20498: "Flip-Flop selection settle",
    27776: "dungeon render", 27779: "dungeon object inspect/render", 27782: "dungeon view variant", 27785: "dungeon monster inspect", 27788: "dungeon monster create", 27791: "dungeon monster remove", 27794: "dungeon state setup",
    28672: "training graphics initialize", 28752: "stadium setup", 28755: "stadium training round",
    30048: "museum render", 30051: "museum render finalize", 30054: "museum exhibit visual", 30057: "museum display update", 30062: "museum state data",
    980: "input queue / keyboard-controller service", 32768: "title graphics", 33024: "museum map base",
    49185: "cartridge file/resource loader", 49188: "banked text/data stream", 49191: "input/menu initialization", 49194: "command/input dispatch", 49197: "timed input/wait", 49200: "menu/yes-no selection", 49203: "equipment/item selection", 49206: "delay/timing", 49209: "character/status display", 49212: "screen state", 49218: "disk operation", 49221: "text window setup", 49224: "text output state", 49230: "text window/clear", 49239: "direction input", 49242: "color flash/effect", 49245: "memory copy", 49248: "memory fill", 49257: "numeric input", 49260: "inventory/equipment redraw", 49263: "cursor positioning", 49266: "keyboard input", 49269: "memory search", 49272: "bank/device selection", 49275: "banked graphics copy", 49278: "banked graphics copy", 49281: "banked save/restore transfer", 49284: "character disk operation", 49287: "memory/save setup", 49290: "sound effect", 49293: "menu/yes-no selection variant", 49296: "display/sound effect", 49330: "screen/map setup", 49333: "screen/text cleanup", 49336: "window/color setup",
    50944: "Q2 sound/effect entry", 50947: "Q3 alternate sound/effect entry", 50950: "Q1 sound/effect entry", 50992: "Q3 sound/effect entry",
}


def unescape(s: str) -> str:
    return s.replace("\\x", "\\u00").encode().decode("unicode_escape", errors="replace")


def strip_strings(s: str) -> str:
    return re.sub(r'"(?:[^"\\]|\\.)*"', '""', s)


def expressions(text: str, keyword: str) -> list[str]:
    found = []
    for match in re.finditer(keyword, text, re.I):
        start = max(text.rfind(":", 0, match.start()), text.rfind("\n", 0, match.start())) + 1
        ends = [x for x in (text.find(":", match.end()), text.find("\n", match.end())) if x >= 0]
        end = min(ends or [len(text)])
        found.append(text[start:end].strip())
    return found


def parse_data(line: str):
    match = re.search(r"\bDATA(.*)$", line, re.I)
    if not match:
        return None
    values, current, quoted = [], "", False
    for char in match.group(1):
        if char == '"':
            quoted = not quoted
            current += char
        elif char == ',' and not quoted:
            values.append(current.strip())
            current = ""
        else:
            current += char
    values.append(current.strip())
    return [unescape(v[1:-1]) if len(v) >= 2 and v[0] == '"' and v[-1] == '"' else v for v in values]


def line_number(line: str):
    match = re.match(r"\s*(\d+)", line)
    return int(match.group(1)) if match else None


def resolve_load(target: str, files) -> dict | None:
    clean = target.strip().strip('"')
    if not clean.isdigit():
        return None
    number = int(clean)
    # BASIC LOAD selectors are original directory indices, not three-character IDs.
    candidates = [f for f in files if f.game == "legacy" and f.index == number]
    return {"file_number": number, "original_file_index": candidates[0].index, "original_file_id": candidates[0].file_id} if len(candidates) == 1 else {"file_number": number, "matches": len(candidates)}


def make_program(meta, raw_lines, original, files):
    lines = raw_lines[4:]
    key = meta["file"].split("_off_")[0]
    purpose, roles, detail = PROGRAMS[key]
    sys_calls, loads, datas, strings, rng, branches, formula_lines = [], [], [], [], [], [], []
    variables = defaultdict(list)
    for i, line in enumerate(lines, 1):
        num = line_number(line)
        for match in re.finditer(r"\bSYS\s*([^:]+)", line, re.I):
            arg = match.group(1).strip()
            first = arg.split(",")[0].strip()
            try:
                addr = int(first, 0)
            except ValueError:
                addr = SYS_ALIASES.get(first)
            sys_calls.append({"line": num, "source_index": i, "target": first, "address": addr, "hex": f"0x{addr:04X}" if addr is not None else None, "arguments": arg, "inferred_purpose": SYS_NAMES.get(addr, "unresolved machine-code entry"), "raw": line})
        for match in re.finditer(r"\bLOAD\s*(\"[^\"]*\"|[^:,]+)(?:\s*,\s*([^:]+))?", line, re.I):
            target = unescape(match.group(1))
            loads.append({"line": num, "target": target, "device_and_mode": match.group(2), "resolved_legacy_file": resolve_load(target, files), "raw": line})
        if re.search(r"\bDATA", line, re.I):
            datas.append({"line": num, "raw": line, "decoded": parse_data(line)})
        for match in re.finditer(r'"((?:[^"\\]|\\.)*)"', line):
            decoded = unescape(match.group(1))
            if decoded:
                strings.append({"line": num, "verbatim": match.group(1), "decoded": decoded})
        if re.search(r"\bRND\s*\(", line, re.I):
            rng.append({"line": num, "raw": line, "expressions": expressions(line, r"RND")})
        if re.search(r"\bIF|\bON\b.*\bGO(?:TO|SUB)\b", line, re.I):
            branches.append({"line": num, "raw": line})
        if re.search(r"\bRND\s*\(|\^|(?:HP|FO|GD|BU|ZT|AG|KA|EN|SM|TM|TQ|ST%\(|PI%\(|PW%\(|PQ%\(|CC%\(|EX%\().*[-+*/=]", line, re.I):
            formula_lines.append({"line": num, "raw": line})
        code = strip_strings(line)
        for match in re.finditer(r"\b[A-Z][A-Z0-9]*%?(?:\([^)]*\))?", code):
            var = match.group(0)
            if var in {"THEN", "GOTO", "GOSUB", "RETURN", "AND", "OR", "NOT", "FOR", "TO", "STEP", "NEXT", "IF", "ON", "READ", "DATA", "DIM", "PRINT", "INPUT", "GET", "POKE", "PEEK", "SYS", "LOAD", "RUN", "STOP", "END", "REM", "SPC", "TAB", "INT", "RND", "ABS", "SGN", "LEN", "LEFT$", "RIGHT$", "MID$", "STR$", "CHR$", "ASC", "FRE", "VAL"}:
                continue
            variables[var].append(num)
    varlist = [{"name": k, "lines": v, "persistent_meaning": STATE.get(k), "all_occurrences_preserved_in_source": True} for k, v in sorted(variables.items())]
    unresolved = [c for c in sys_calls if c["address"] not in SYS_NAMES]
    return {
        "source_filename": meta["file"], "program_key": key, "original_file_id": original.file_id,
        "original_file_index": original.index, "offset": f"0x{meta['offset']:06X}", "load_address": f"0x{meta['load_address']:04X}",
        "original_cartridge_size": original.size, "source_sha256": sha256(("\n".join(raw_lines) + "\n").encode()).hexdigest(),
        "line_count": meta["line_count"], "purpose": purpose, "gameplay_roles": roles, "purpose_detail": detail,
        "gameplay_mechanics": MECHANICS.get(key, []), "called_load_targets": loads, "sys_calls": sys_calls,
        "variables_and_arrays": varlist, "persistent_state_references": [v for v in varlist if v["persistent_meaning"]],
        "data_tables": datas, "string_literals": strings, "rng_calls_and_formulas": rng,
        "branching_conditions_and_quest_gates": branches, "formula_and_state_change_lines": formula_lines,
        "economy_formulas": [f for f in formula_lines if re.search(r"GD|BU|S0|S%|S8|ST%\(5\)|ST%\(6\)", f["raw"])],
        "machine_code_dependencies": {"resolved_entry_names": sorted({SYS_NAMES[c["address"]] for c in sys_calls if c["address"] in SYS_NAMES}), "unresolved_calls": unresolved, "note": "All SYS calls and exact arguments are preserved. Names are inferred from BASIC usage; binary semantics remain separate extraction work."},
        "source_lines": [{"number": line_number(line), "text": line} for line in lines],
    }


def xml_catalog():
    root = ET.parse(GAME_XML).getroot()
    def attrs(path):
        out = []
        for element in root.findall(path):
            data = dict(element.attrib)
            texts = []
            for text in element.findall("Text"):
                texts.append({"id": text.attrib.get("ID"), "text": [x.strip() for x in (text.text or "").splitlines() if x.strip()]})
            if texts:
                data["text"] = texts
            out.append(data)
        return out
    return {
        "source": str(GAME_XML), "authority": "secondary cross-reference only; original BASIC and cartridge bytes take precedence",
        "maps": attrs("./Maps/Map"), "qualities": attrs("./Qualities/Quality"), "weapons": attrs("./Weapons/Weapon"), "armor": attrs("./Armor/Armor"),
        "items": attrs("./Items/Item"), "magic_spells": attrs("./MagicSpells/MagicSpell"), "outside_monsters": attrs("./OutsideMonsters/Monster"),
        "archive_exhibits": attrs("./Exhibits/Exhibit"), "dungeon_monsters": attrs("./DungeonMonsters/Monster"),
    }


def main():
    manifest = json.loads(MANIFEST.read_text())
    files = game_files(read_chips())
    by_offset = {f.source_offset: f for f in files}
    programs, unmatched = [], []
    for meta in manifest["programs"]:
        original = by_offset.get(meta["offset"] + 2)
        if original is None or original.game != "legacy":
            continue
        path = BASIC / meta["file"]
        raw = path.read_text().splitlines()
        if len(raw) - 4 != meta["line_count"]:
            raise ValueError(f"Source line count mismatch: {path}")
        programs.append(make_program(meta, raw, original, files))
    if len(programs) != 18:
        raise ValueError(f"Expected 18 Legacy BASIC programs, got {len(programs)}")
    result = {
        "schema_version": "1.0", "game": "Legacy of the Ancients", "source_authority": "Original Commodore 64 BASIC from EasyFlash cartridge",
        "source_manifest": str(MANIFEST), "secondary_reference": str(REFERENCE / "LegacyOfTheAncients"),
        "extraction_scope": {"basic_programs_in_manifest": 49, "legacy_basic_programs": len(programs), "legacy_source_lines_preserved": sum(p["line_count"] for p in programs), "all_legacy_lines_embedded_verbatim": True, "application_code_created": False},
        "methodology": ["Every manifest BASIC file was mapped to an original cartridge file using source_offset+2 and game ownership. All18 Legacy programs were read in full.", "Every Legacy source line, DATA value and string is embedded. LOAD/SYS/RND/branches/formulas/variables are indexed without summarizing source away.", "Legacy-specific mechanics were reviewed independently from Legend of Blacksilver; shared code is not assumed to share formulas.", "Xle C# and Game.xml are secondary; conflicts resolve in favor of BASIC.", "Machine-code-only behavior is explicitly unresolved rather than inferred as complete."],
        "persistent_state_dictionary": STATE,
        "program_purposes": {p["original_file_id"]: p["purpose"] for p in programs},
        "programs": programs, "unmatched_original_offsets": unmatched, "secondary_catalogs": xml_catalog(),
        "extraction_gaps": [
            {"severity": "high", "area": "Outside monster names and packed MAS%/MWH%/MFG% tables", "detail": "Overworld BASIC indexes 32 monsters and applies exact packed-stat formulas. Secondary Game.xml supplies names/stats for comparison, but original binary table initialization and values still require verification."},
            {"severity": "high", "area": "Dungeon maps, monster placement and rendering", "detail": "SYS27776..27794 and dungeon data files control map cells, line of sight, object/monster placement and display. BASIC traps/combat/loot are preserved; binary dungeon data semantics remain unresolved."},
            {"severity": "high", "area": "Overworld map/terrain and packed marker APIs", "detail": "SYS11264..11309 controls terrain, raft/weather, coordinate validity and packed markers. BASIC costs and branches are extracted; map bytes and machine-code return semantics need separate decoding."},
            {"severity": "high", "area": "Museum map and exhibit graphics", "detail": "SYS30048..30057 and museum map memory control rendering and collision. BASIC exhibit gates/actions are preserved, with Xle exhibit text included only as secondary reference."},
            {"severity": "medium", "area": "Fortune text and banked text streams", "detail": "Fortune retrieval cycles1..36 through SYS49188 and museum dialogue pages through the same API. Exact original text-resource mapping remains outside BASIC."},
            {"severity": "medium", "area": "Flip-Flop physics", "detail": "SYS20480..20498 controls ball/bumper animation and final bucket. Betting, timing, multipliers and adaptive difficulty are BASIC-complete; machine physics remains unresolved."},
            {"severity": "medium", "area": "Stadium training interaction", "detail": "SYS28755 controls firebolt rounds and PEEK32322 supplies hits. BASIC score-to-attribute changes are complete; real-time collision/input remains machine code."},
            {"severity": "medium", "area": "Shop stock and town/castle chest tables", "detail": "SYS6217/6220 and CC%/map data determine available equipment, merchant/chest identities and contents. Price/loot formulas are extracted; original data layout remains unresolved."},
            {"severity": "medium", "area": "Save format, patched save selector and deterministic RNG", "detail": "SYS49281/49284 and packed marker routines implement persistence; BASIC handoffs are preserved but raw save layout and C64 RNG reproduction require separate analysis. Dungeon LOAD126 exceeds the recovered Legacy directory (indices0..122), so its Saxxon loader/save handling remains unresolved."},
            {"severity": "medium", "area": "Low-level SYS routines", "detail": "Every call and argument is listed per program. Entry names are inferred from consistent BASIC usage, not complete disassembly; unresolved calls remain explicit."},
        ],
    }
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n")
    print(json.dumps({"output": str(OUT), "programs": len(programs), "lines": sum(p["line_count"] for p in programs), "ids": sorted(p["original_file_id"] for p in programs), "bytes": OUT.stat().st_size}, indent=2))


if __name__ == "__main__":
    main()
