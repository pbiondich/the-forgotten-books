"""The sounds: which moment of the game asks for which original effect, and the effects themselves as SID files.

Writes data/sounds.json and data/sounds/*.sid. The first three SID files are the research's own (already checked there
against the original driver); legacy_sfx_3.sid holds the calls the research had left open because their arguments are
variables. Their possible values are read off the listing here (RANGES), and they are traced by running the original
sound program (files 10A, 107, 114, 11B) in the same way as the others.
"""
from __future__ import annotations

import json
import re
import shutil
import sys

from lib.basic import programs, statements
from lib.research import DATA, EXTRACTION, RESEARCH, research_json, write_json

sys.path.insert(0, str(RESEARCH / "tools"))
import trace_sfx as T                                                # noqa: E402
from build_sfx_contexts import memory_for                            # noqa: E402
from export_sid_files import PREROLL, encode, psid, verify           # noqa: E402

FIRST = {"104": "107", "118": "11B", "122": "11B", "117": "11B", "131": "114-107"}   # effect table in memory while a program runs; 114 for the rest

# name, what it is used for. The names are this book's, from the use; the original has only numbers.
ONE = {
    1: ("silence", "turns the sound off"), 2: ("hush", "ends what is sounding; heard as a short tick at most"), 6: ("into-the-dungeon", "arriving in a dungeon"),
    10: ("alarm", "the town or castle is after you; goes on until something else sounds"), 11: ("hit", "your blow lands"), 12: ("hurt", "a blow lands on you"),
    13: ("miss", "your blow misses"), 14: ("they-miss", "their blow misses"), 15: ("kill", "an enemy dies"), 16: ("force-field", "a display case throws you back"),
    17: ("warlord-step", "one step of the Warlord"), 18: ("drain", "the Dangler drains endurance"), 19: ("museum-step", "a step or a turn in the museum"),
    20: ("stone-door", "a heavy door or wall falls shut or opens"), 21: ("offer", "someone has something for you; also a tie at Blackjack"), 23: ("lid", "a chest or box opens"),
    24: ("creature", "a creature shows itself"), 25: ("coins", "gold changes hands"), 26: ("no-deal", "refused, or not enough gold"), 27: ("wrong", "a key or a step that does nothing"),
    28: ("good", "something good: healed, won, a level gained"), 29: ("bad", "something bad: lost, a debt"), 30: ("blocked", "a way or a door holds"),
    31: ("flame", "magic flame flies"), 32: ("bolt", "firebolt flies"), 33: ("flame-fizzles", "magic flame fails"), 34: ("bolt-fizzles", "firebolt fails"),
    35: ("doom", "jail, a trap, death"), 36: ("triumph", "a great find"), 37: ("fortress-explodes", "the fortress blows up behind you"), 38: ("dungeon-step", "a step in the dungeon"),
    39: ("wonder", "a gift, a cure, magic at work"), 255: ("nothing", "the original program writes nothing to the sound chip for 255; what the call is for is not known")}
TWO = {3: ("swell", "noise that swells and falls and goes on: surf outdoors (1 to 3), the alarm of the fortress (5 and up)"), 5: ("torch", "a torch; the first number is the cell code AND 7, 3 beside the torch"),
       9: ("display-hum", "the force field of a display case; the first number is 0 far off to 3 at the case"),
       31: ("flame", "magic flame flies; a larger first number is a longer flight"), 32: ("bolt", "firebolt flies; a larger first number is a longer flight"),
       33: ("flame-fizzles", "magic flame fails"), 34: ("bolt-fizzles", "firebolt fails")}
TONES = {
    "240,20,1,3": "menu-chosen", "240,10,1,3": "menu-move", "240,15,2,3": "letter-typed", "240,30,2,8": "erase-asked", "250,25,17,20": "press-to-go-on",
    "240,10,1,7": "look", "240,30,1,7": "look-found", "141,2,2,10": "swept-along", "47,170,1,200": "gas-hiss", "47,10,1,255": "gas-asleep", "17,255,1,255": "sonic-magic",
    "249,5,2,7": "key-turns", "255,220,2,255": "guard-jewel", "99,15,1,4": "card", "48,18,1,3": "door-opens", "48,12,1,3": "door-shuts", "243,20,4,1": "alert-letter", "243,8,4,1": "alert-letter-low",
    "201,25,2,5": "ending-knock", "202,25,2,5": "ending-knock-high", "240,1,3,13": "demo-key", "240,3,2,3": "demo-figure"}

RANGES = {  # calls with variables -> the values they can have, and why
    ("122:2505", "Q1,24+CH"): (["33", "34"], "CH is 9 (magic flame) or 10 (firebolt)"), ("154:2505", "Q1,24+CH"): (["33", "34"], "CH is 9 (magic flame) or 10 (firebolt)"),
    ("154:4380", "Q1,25-(S0<1)"): (["25", "26"], "26 when you take 0 days"), ("16F:3020", "Q1,28-11*(S5>4)"): (["28", "39"], "39 for buckets 5 and 6"),
    ("177:8052", "Q1,35-(I>0)"): (["35", "36"], "36 when intelligence rises"), ("122:1900", "Q1,35-4*(S0=5)"): (["35", "39"], "39 at place 5 (tile 217), 35 at place 6 (202)"),
    ("118:1110", "Q1,38+8*(TN>15)"): (["38", "30"], "30 when a wall or creature is in the way"), ("122:2550", "Q1,S"): (["11"], "S is set to 11 just before"),
    ("118:4583", "Q1,S"): (["28", "39"], "28 for a coin, 39 for the sapphire coin of the Pirate's Lair"), ("14E:1365", "Q1,S%"): (["12", "14"], "12 when at least one of them hits"),
    ("14E:7110", "Q1,S+9"): (["33", "34"], "S is 24 or 25"), ("13A:1110", "Q1,SF"): (["19", "30"], "19 a step, 30 a wall"),
    ("117:1080", "Q1,S%"): (["10", "11", "12", "13", "14", "15", "16", "25", "31", "32", "124"], "the number after 90 or 95 in the demo's DATA; the 124 in line 2100 is no effect the table has"),
    ("104:2120", "Q3,240,10-10*(S0<0),1,3"): (["240,10,1,3", "240,20,1,3"], "the higher one when a line is chosen"),
    ("131:205", "Q3,201-(S3>250),25,2,5"): (["202,25,2,5", "202,25,2,5", "202,25,2,5", "201,25,2,5", "201,25,2,5", "201,25,2,5", "202,25,2,5", "202,25,2,5"], "in this order; waits 935,935,407,108,108,108,435,435 between"),
    ("122:2990", "Q3,243,J,4,1"): (["243,20,4,1", "243,8,4,1"], "20 for SECURITY ALERT, 8 for the rest"),
    ("117:5900", "Q3,35,15+N/5,1,3"): (["35,15,1,3"], "35,15..21,1,3 while the demo deals cards; only the lowest is kept here"),
    ("117:1220", "Q3,48,12+6*V2,1,3"): (["48,18,1,3", "48,12,1,3"], "18 going in, 12 going out"), ("154:905", "Q3,48,12+6*V2,1,3"): (["48,18,1,3", "48,12,1,3"], "18 going in, 12 going out"),
    ("122:2467", "Q2,0,CH+24"): (["0,33", "0,34"], "CH is 9 or 10"), ("14E:7120", "Q2,1,S+7"): (["1,31", "1,32"], "S is 24 or 25"), ("154:2060", "Q2,6,22+CH"): (["6,31", "6,32"], "CH is 9 or 10"),
    ("122:1609", "Q2,S0%/125,3"): (["60,3", "80,3"], "60 at place 18, 80 at place 19 (BASIC cuts the fraction)"),
    ("122:460", "Q2,S0%/126,3"): (["100,3", "125,3"], "asked again whenever S0%/126 is whole; S0% climbs by 3 a step to 15800, so the number climbs by 1 every 42 steps up to 125. Two of them are kept here"),
    ("122:2555", "Q2,S2/3,S"): ([f"{p},{i}" for i in (31, 32) for p in range(4)], "S2 is the distance to the target, S is 31 or 32"),
    ("154:2570", "Q2,S2/3,S"): ([f"{p},{i}" for i in (31, 32) for p in range(4)], "S2 is the distance to the target; with a weapon S is 11 and the call is Q2,x,11"),
    ("117:1283", "Q2,TC/16-1,9"): ([f"{p},9" for p in range(4)], "cell code 16..79"), ("13A:1200", "Q2,TC/16-1,9"): ([f"{p},9" for p in range(4)], "cell code 16..68"),
    ("118:8040", "Q2,VB-1,32+(MT=24)"): ([f"{p},{i}" for i in (31, 32) for p in range(5)], "VB is the distance 1..5"), ("118:8050", "Q2,VB-1,34+(MT=24)"): (["0,33", "0,34"], "the first number does not change these"),
    ("13A:1201", "Q2,TCAND7,5"): ([f"{p},5" for p in range(1, 5)], "cell code 1..4"), ("117:1282", "Q2,TCAND3,5"): ([f"{p},5" for p in range(4)], "cell code 1..4")}

EVENTS = """
104:190|front|the menu comes back after a game that did not begin (PEEK(679)=97 and PEEK(680)=132): silence, then the creature sound
104:230|front|menu line chosen, first menu
104:250|front|menu line chosen, second menu
104:530|front|the title picture: the theme, asked for again when it ends
104:2060|front|a key that is no menu line
104:2120|front|the menu mark moves, or a line is chosen
104:2200|front|the first key in the menu stops the theme
104:3990|front|going on to the next page
104:6150|front|name: more than 14 letters
104:6160|front|name: a key that is no letter
104:6210|front|name: each letter
104:6410|front|the adventure begins
104:6610|front|name: already taken
104:6980|front|disk trouble
104:8060|front|erasing a character: are you sure
104:9100|front|disk trouble
116:4610|opening|PRESS KEY/BUTTON TO CONTINUE appears
117:90|demo|the demo starts
117:1052|demo|end of a scene
117:1060|demo|a raft on the water
117:1072|demo|a dungeon creature appears
117:1080|demo|a fight
117:1082|demo|a chest opens
117:1092|demo|a museum display opens
117:1220|demo|into or out of a house
117:1273|demo|a dungeon step
117:1281|demo|a museum step where nothing sounds
117:1282|demo|a torch
117:1283|demo|a display case
117:1285|demo|a museum step
117:1310|demo|a key turns
117:1311|demo|a castle chest opens
117:1710|demo|the demo ends
117:3210|demo|the figure turns about
117:4012|demo|DEXTERITY +5
117:4200|demo|an outdoor creature appears
117:4300|demo|an outdoor creature dies
117:5140|demo|the cards are dealt
117:5900|demo|a card
117:8020|demo|arriving in a dungeon
118:400|dungeon|befuddled: you cannot act
118:1110|dungeon|a step or a turn; blocked
118:1140|dungeon|a hidden trap springs
118:3120|dungeon|out of a finished dungeon: STRENGTH rises
118:4000|dungeon|LOOK (XAMINE)
118:4010|dungeon|LOOK finds hidden things
118:4510|dungeon|chest or box opens
118:4524|dungeon|the chest is booby trapped
118:4583|dungeon|a coin in a chest
118:4598|dungeon|the jewelled crown, or a guard jewel
118:4605|dungeon|a compass
118:4620|dungeon|a box heals
118:5006|dungeon|healing herbs
118:6040|dungeon|a creature misses you
118:6055|dungeon|a creature hits you
118:6231|dungeon|ENDURANCE DRAIN
118:7025|dungeon|you miss
118:7030|dungeon|you hit
118:7080|dungeon|a creature dies
118:8040|dungeon|magic flame or firebolt flies
118:8050|dungeon|it fizzles
118:8155|dungeon|befuddle spell backfires
118:8210|dungeon|psycho strength
118:8250|dungeon|kill flash
118:30006|dungeon|arriving
122:40|castle|a key find, a password, an item from a chest
122:460|castle|the fortress alarm, one number higher every 42 steps
122:1600|castle|MOVE NOWHERE
122:1603|castle|the private door opens (place 17)
122:1609|castle|the fortress alarm, at its two places: border yellow (18, tile 200), then red (19, tile 201)
122:1700|castle|GAS TRAP
122:1800|castle|going outside
122:1860|castle|leaving: silence
122:1880|castle|THE FORTRESS EXPLODES BEHIND YOU
122:1900|castle|a hidden passage shows (place 5) or a trap (place 6)
122:1905|castle|after it
122:1940|castle|DOORS SLAM SHUT
122:1950|castle|GAS FILLS THE ROOM
122:1955|castle|YOU FALL ASLEEP
122:2030|castle|each step of the ride through the tunnel, and the push of place 11
122:2210|castle|THE GUARDS EYE YOU WARILY
122:2340|castle|arriving on fortress level 2: the wall shuts behind you
122:2415|castle|YOUR ARROW DROPS
122:2467|castle|magic hits nothing
122:2480|castle|the door holds
122:2505|castle|magic fizzles
122:2520|castle|you miss
122:2550|castle|you hit
122:2555|castle|magic flies and hits
122:2580|castle|magic killed someone: hush, and the alarm on when V0=1
122:2585|castle|a guard dies
122:2910|castle|WARLORD KILLED: five times good, then triumph
122:2980|castle|SELF-DESTRUCTION IN 5 MINUTES: the alarm starts again
122:2990|castle|SECURITY ALERT, a sound for each letter
122:3020|castle|a guard misses
122:3210|castle|you are hurt
122:4510|castle|you kill the jailer
122:4540|castle|the rod unlocks the cell
122:4560|castle|his bow
122:5020|castle|SONIC MAGIC
122:5060|castle|the Warlord walks in
122:5210|castle|the Warlord walks out
122:5220|castle|the Warlord is gone, you are free to act again; the alarm, low
122:5510|castle|the Compendium's attack begins
122:5550|castle|the Compendium strikes
122:5701|castle|the Warlord strikes
122:7210|castle|you grab the Compendium
122:7250|castle|the wall opens and the Warlord comes
122:11065|castle|a chest opens
122:11105|castle|gold in a chest
122:11320|castle|the armour box opens
122:20120|castle|a key unlocks a door
122:20410|castle|healing herbs
122:20520|castle|a guard jewel stops the Compendium
12E:150|castle-people|the potion wizard and Casandra appear
12E:170|castle-people|Casandra's gift
12E:420|castle-people|GOLD +5,000 or CHARM +15
131:120|ending|AGAINST ALL ODDS: the theme with its introduction
131:205|ending|the knocks at the fourth picture
131:206|ending|the theme again, without the introduction
13A:1030|museum|a turn
13A:1110|museum|a step, or a wall
13A:1200|museum|the hum of a display case nearby
13A:1201|museum|a torch nearby
13A:1202|museum|neither
13A:4442|museum|exhibit 4: the fruit
13A:4454|museum|the Galactic Medal of Honor
13A:4460|museum|the Compendium comes home
13A:4495|museum|the tulip comes home
13A:4502|museum|gold from an exhibit
13A:4720|museum|an exhibit's picture opens
13A:5006|museum|healing herbs
13A:5110|museum|the museum door does not budge
13A:5220|museum|the force field stops you
13A:8002|museum|leaving through an exhibit or a door
13A:9002|museum|a new level
13A:30083|museum|THE CARETAKER WANTS TO SEE YOU
14E:409|overworld|you died
14E:413|overworld|after it
14E:431|overworld|the museum brings you back to life
14E:1003|overworld|you cannot get away
14E:1072|overworld|water, mountains or storm stop you
14E:1077|overworld|onto the raft: calm water
14E:1080|overworld|out of the storm: calm water
14E:1081|overworld|into the storm: rough water
14E:1200|overworld|a place to enter
14E:1220|overworld|going in
14E:1312|overworld|an unknown creature approaches
14E:1329|overworld|it is here
14E:1365|overworld|the creatures attack: hurt, or all miss
14E:1912|overworld|off the raft
14E:3010|overworld|Pegasus lands
14E:3299|overworld|Pegasus lands
14E:3400|overworld|Pegasus over rough water
14E:3401|overworld|Pegasus over calm water
14E:4500|overworld|a trader's bargain
14E:4501|overworld|no bargain
14E:5006|overworld|healing herbs
14E:7110|overworld|magic fizzles
14E:7120|overworld|magic flies
14E:7210|overworld|SEEK SPELL
14E:8030|overworld|you miss
14E:8041|overworld|you hit
14E:8060|overworld|a creature dies
14E:8401|overworld|a coin on a dead creature
14E:12000|overworld|AMBUSHED BY BANDITS
14E:12010|overworld|seven blows
14E:12030|overworld|in the dark
14E:30455|overworld|arriving on a raft
153:430|save|the game is saved
154:21|town|a healer's hint after his work (GOTO 21)
154:100|town|arriving
154:905|town|into or out of a house
154:950|town|the alarm goes up
154:1720|town|MOVE NOWHERE
154:1790|town|leaving
154:2050|town|the jail bars hold
154:2060|town|magic hits nothing
154:2150|town|a merchant is killed
154:2505|town|magic fizzles
154:2510|town|you miss
154:2550|town|the first blow raises the alarm
154:2570|town|you hit; magic flies
154:2580|town|a guard dies
154:3020|town|a guard misses
154:3040|town|a guard hits
154:4302|town|a letter delivered
154:4380|town|food bought
154:5060|town|the bank
154:5356|town|READY FOR HERBS
154:5400|town|cured
154:6130|town|short of gold
154:6312|town|nothing purchased
154:6401|town|purchased
154:6480|town|too many
154:7600|town|IT'S A DEAL
154:7840|town|no transaction
154:8095|town|loan repaid
154:8110|town|part of the loan repaid
154:8130|town|enough of the loan repaid
154:8140|town|BETTER PAY UP
154:8260|town|YOU'LL OWE
154:8800|town|guards overwhelm you
154:8850|town|you wake in jail
154:9020|town|someone offers a museum coin
154:9050|town|you buy it
154:12210|town|the mint
154:20020|town|healing herbs
154:25120|town|the lender's message as you arrive
16D:590|blackjack|the dealer wins
16D:595|blackjack|five cards
16D:600|blackjack|a tie
16D:610|blackjack|the dealer busts
16D:620|blackjack|you are over 21
16D:630|blackjack|natural Blackjack
16D:640|blackjack|you win
16D:814|blackjack|the dealer has Blackjack
16D:1000|blackjack|a card
16F:2350|flip-flop|you lose
16F:3020|flip-flop|you win
16F:3205|flip-flop|after a practice try
172:170|training|the school's name
172:2100|training|no change
172:2200|training|decrease
172:2300|training|increase
172:2340|training|after it
172:2960|training|leaving
172:5000|training|a new wave begins: silence, then the drone below
172:5210|training|a wave is done: silence, then two low notes
172:9000|training|the briefing
174:240|guardians|CONGRATULATIONS
174:300|guardians|WELCOME TO OUR SECRET SOCIETY
174:500|guardians|WE HAVE LOCATED THE COMPENDIUM
177:8030|stones|you lost a round
177:8035|stones|you won a round
177:8052|stones|the match is over
177:9065|stones|the game begins
"""

DIRECT = [  # sounds a program makes itself, without the sound program
    {"at": "16F:2200-2260", "book": "flip-flop", "event": "while you may still choose a bucket: one tick a pass, higher from the fourth pass and higher again from the seventh, when the border turns red", "how": "POKEs to voice 2: frequency high byte 10, 12, 16; waveform $21 on, 0 off"},
    {"at": "16F:400, 16F:410, 16F:3200", "book": "flip-flop", "event": "the volume comes up while the ball falls and goes down again", "how": "POKE 54296 (volume), 4 to 15 and back"},
    {"at": "171:SYS20492", "book": "flip-flop", "event": "the ball hits a bumper; SYS20492,1 turns it off and SYS20492,0 on", "how": "machine code: frequency high byte 2*(random 8..15), pulse wave (minigame-machine-code-analysis.json)", "status": "read from the code, not recorded"},
    {"at": "172:5020-5040", "book": "training", "event": "ten falling sweeps before each wave", "how": "voice 1, saw wave, frequency high byte from 45+2*level down to 9"},
    {"at": "172:5210-5230", "book": "training", "event": "two low notes after each wave", "how": "voice 1 high byte 6, voice 2 high byte 9, then 8"},
    {"at": "173", "book": "training", "event": "hits, blocks and arrows in the stadium", "how": "machine code", "status": "open: not traced or named by the research"},
    {"at": "13A, 14E, 154, 122 (SYS49296)", "book": "all", "event": "none: the talking pace of important speeches (SYS49296,n) is silent as far as the listing shows", "how": "sets a delay per letter", "status": "inferred"}]


def calls_in(source: str):
    """The sound calls of one line: Q1,id  Q2,number,id  Q3,a,b,c,d, and SYS50950,id which is Q1 by its address."""
    for statement in statements(source):
        m = re.search(r"SYS(Q[123]|50950),(.*)$", statement)
        if m:
            yield ("Q1" if m[1] == "50950" else m[1]) + "," + m[2]


def concrete(site: str, call: str) -> tuple[list[str], str | None]:
    kind, arguments = call.split(",", 1)
    if re.fullmatch(r"[\d,]+", arguments):
        return [arguments], None
    return RANGES[(site, call)]


def songs_of(path) -> list[bool]:
    """For every song of an effect file: does a voice go on sounding after the last change? (gate left on)"""
    image = path.read_bytes()[0x7E:]
    count = int.from_bytes(path.read_bytes()[14:16], "big")
    out = []
    for n in range(count):
        at = int.from_bytes(image[78 + 2 * n:80 + 2 * n], "little") - 0x1000
        chip = {}
        while image[at] != 0xFF:
            pairs = image[at]
            for i in range(pairs):
                chip[image[at + 1 + 2 * i]] = image[at + 2 + 2 * i]
            at += 1 + 2 * pairs
        out.append(bool(chip.get(24, 15) & 15) and any(chip.get(7 * v + 4, 0) & 1 and chip.get(7 * v + 4, 0) & 0xF0 for v in range(3)))
    return out


def main():
    events = {}
    for line in EVENTS.strip().splitlines():
        site, book, text = line.split("|")
        assert site not in events, site
        events[site] = (book, text)
    asked, sites = {}, []
    for file_id, listing in programs().items():
        if file_id == "17E":
            continue
        for number, source in listing.items():
            site, seen = f"{file_id}:{number}", []
            for call in calls_in(source):
                values, why = concrete(site, call)
                kind = call[:2]
                for v in values:
                    if v != "124":
                        asked.setdefault((kind, v), []).append(site)
                if (call, why) not in seen:
                    seen.append((call, why))
            if seen:
                sites.append((site, seen))
    assert {s for s, _ in sites} == set(events), {s for s, _ in sites} ^ set(events)

    index = json.loads((EXTRACTION / "media/sid/sid_index.json").read_text())
    out = DATA / "sounds"
    out.mkdir(parents=True, exist_ok=True)
    recorded = {}
    for file in index["files"]:
        if file["game"] != "legacy":
            continue
        shutil.copyfile(EXTRACTION / "media/sid" / file["file"], out / file["file"])
        for s in file["subtunes"]:
            request = s["request"]
            m = re.search(r"\$C706,(\d+)$", request)
            a = re.search(r"arguments \[(.*)\]", request)
            key = ("Q1", m[1]) if m else ("Q3" if "tone" in request else "Q2", a[1].replace(" ", ""))
            recorded.setdefault(key, []).append({"file": file["file"], "subtune": s["subtune"], "ticks": s["ticks"], "ends": s["completed"], "tables": s["load_stacks"]})
    shutil.copyfile(EXTRACTION / "media/sid/legacy_music.sid", out / "legacy_music.sid")

    memory, songs = {}, []
    for (kind, arguments), where in sorted(asked.items()):
        if (kind, arguments) in recorded or arguments == "255":
            continue
        if kind == "Q1" and arguments in ("11", "12") and set(where) <= {"104:530", "131:120", "131:206"}:
            continue
        numbers = [int(n) for n in arguments.split(",")]
        table = FIRST.get(where[0].split(":")[0], "114")
        if table not in memory:
            memory[table] = memory_for("legacy", tuple(table.split("-")))
        pristine, tick = memory[table]
        T.ARG_FETCH, T.DELAY = T.locate(pristine)
        entry = {"Q1": 0xC706, "Q2": 0xC700, "Q3": 0xC730}[kind]
        result = T.trace(numbers[-1] if kind != "Q3" else 0, pristine, tick, entry=entry, arguments=numbers)
        stream, ticks = encode(result["ticks_with_writes"])
        songs.append({"name": f"{kind} {arguments}", "stream": bytes(PREROLL) + stream, "ticks": ticks, "source": result["ticks_with_writes"]})
        recorded[(kind, arguments)] = [{"file": "legacy_sfx_3.sid", "subtune": len(songs), "ticks": ticks, "ends": bool(result.get("completed")), "tables": [table]}]
    data, image, play = psid("Legacy sound effects 3", songs)
    verify(image, play, songs)
    (out / "legacy_sfx_3.sid").write_bytes(data)

    holding = {f"legacy_sfx_{n}.sid": songs_of(out / f"legacy_sfx_{n}.sid") for n in (1, 2, 3)}
    for tracks in recorded.values():
        for t in tracks:
            t["holds"] = holding[t["file"]][t["subtune"] - 1]

    sounds, seen_names = [], {}
    order = {"Q1": 0, "Q2": 1, "Q3": 2}
    for kind, arguments in sorted(asked, key=lambda k: (order[k[0]], [int(n) for n in k[1].split(",")][::-1])):
        numbers = [int(n) for n in arguments.split(",")]
        name, what = ONE[numbers[0]] if kind == "Q1" else (f"{TWO[numbers[1]][0]}-{numbers[0]}", TWO[numbers[1]][1]) if kind == "Q2" else (TONES.get(arguments) or "demo-card", "a plain tone: frequency and shape are the four numbers")
        assert name not in seen_names, name
        seen_names[name] = (kind, arguments)
        entry = {"name": name, "call": f"SYS{kind},{arguments}", "what": what}
        tracks = recorded.get((kind, arguments))
        if tracks:
            entry["sid"] = tracks
        else:
            entry["sid"] = None
        sounds.append(entry)
    by_call = {s["call"]: s["name"] for s in sounds}
    theme = research_json("media/audio-traces/legacy_music.json")["songs"]
    music = [{"name": "theme-with-introduction", "call": "SYS50950,11", "what": "the title and the start of the ending", "sid": [{"file": "legacy_music.sid", "subtune": 1, "ticks": theme["11"]["ticks_until_silent"], "ends": True, "tables": ["107"]}]},
             {"name": "theme", "call": "SYS50950,12", "what": "the ending, from the first knock on", "sid": [{"file": "legacy_music.sid", "subtune": 2, "ticks": theme["12"]["ticks_until_silent"], "ends": True, "tables": ["107"]}]}]
    rows = []
    for site, found in sites:
        book, text = events[site]
        for call, why in found:
            values, _ = concrete(site, call)
            if site in ("104:530", "131:120", "131:206") and call in ("Q1,11", "Q1,12"):
                names = ["theme-with-introduction" if call == "Q1,11" else "theme"]
            else:
                names = [by_call[f"SYS{call[:2]},{v}"] for v in values if v != "124"]
            row = {"at": site, "where": book, "event": text, "sound": names[0] if len(names) == 1 else names}
            if why:
                row |= {"call": f"SYS{call}", "chosen": why}
            rows.append(row)
    write_json("sounds.json", {
        "what": "events: every line of the programs that asks for a sound. sounds: each sound, by a name of our own, with the SID file and song number that plays the original.",
        "sid": {"play": "init with song number - 1, then once every 1/60 second", "leadIn": f"every effect starts with {PREROLL} empty ticks (half a second) to cut off", "chip": "MOS 6581, NTSC",
                "ticks": "length at 60 a second", "ends": "false: still sounding when the recording was stopped after 30 seconds; the game stops it with another sound",
                "holds": "true: the last change leaves a voice on, so it goes on until another sound (a hum, or a tone with a slow end)",
                "tables": "the effect table(s) in memory for which this is the sound; a sound with two entries differs between places"},
        "music": music, "sounds": sounds, "events": rows, "madeByTheProgram": DIRECT,
        "source": "research/extraction/media/sid, media/audio-traces; legacy_sfx_3.sid is made here from the original sound program"})
    return len(rows), len(sounds), len(songs)


if __name__ == "__main__":
    print(main())
