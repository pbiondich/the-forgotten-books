"""The programs themselves, and what the machine code they call does, so that nobody has to open research/ to settle a rule.

Writes data/listings/*.bas and data/routines.json. The listings are word for word the research's; the routines are its ledger
of every SYS, PEEK and POKE, cut down to what a rebuilt game wants to know, with its marks of confidence and open questions.
"""
from __future__ import annotations

from lib.basic import programs, statements
from lib.research import DATA, research_json, write_json
from make_text import PROGRAMS

LEDGERS = ("legacy_1000-2BFF", "legacy_low_2C00_misc", "legacy_5000-7FFF", "legacy_8000-9FFF_and_variables")
RESIDENT = {  # the shared routines at $C000: read here from the way the programs use them; the ledger does not list them
    49185: ("load a file", "file number less 1 of the original's order; second number = where to"), 49188: ("start text n, or with 255 give its next letter in cell 255", "text/messages.json"),
    49191: ("show the menu of commands", ""), 49194: ("wait for a command or a move", "sets MC (move 1 to 4, or 0) and CM; the number is the look of the menu"), 49197: ("wait n beats, or for a key", "n, how"),
    49200: ("choose one of several lines", "first word (CH$ number, or 100 and more for numbers), how many, columns, which is marked first; sets CH"), 49203: ("choose from your things", "1 weapon, 2 armour, 3 item, 4 magic; sets WN and WT, AN and AT, IT or MT"),
    49206: ("print the status line H.P., FOOD, GOLD", "how it is coloured"), 49209: ("the inventory, two pages", ""), 49221: ("make a text window", "top, bottom, left, right"), 49230: ("divide the screen into colours", ""), 49239: ("wait for a direction", "sets MC"),
    49242: ("change the colour of the picture", "used for flashing"), 49245: ("copy memory", ""), 49248: ("fill memory", ""), 49257: ("type a number", "the most it may be; sets S0"), 49260: ("bring the menu back after a change of things", ""),
    49263: ("put the cursor", "column, row"), 49269: ("find a code in the map", "sets S0 to its place, -1 when there is none"), 49275: ("replace a code all over the map", "from, to, old, new"), 49278: ("swap or copy picture memory", ""), 49290: ("flash one number of the status line", "times, which"),
    49293: ("choose, in the middle of the screen", "as 49200"), 49296: ("speak slowly", "beats between two letters; 0 = at once")}


def clean(value):
    if isinstance(value, str):
        return value.replace("116:3530, 17E:3530 and 13A:4431", "116:3530 and 13A:4431")     # 17E has no such line
    if isinstance(value, dict):
        return {str(k): clean(v) for k, v in value.items()}
    return value


def main():
    out = DATA / "listings"
    out.mkdir(parents=True, exist_ok=True)
    for file_id, (name, _) in PROGRAMS.items():
        if file_id == "17E":
            continue
        (out / f"{file_id}-{name}.bas").write_text("".join(f"{n} {source}\n" for n, source in programs()[file_id].items()))
    rows, seen = [], set()
    for ledger in LEDGERS:
        for e in research_json(f"interface-ledger/{ledger}.json")["entries"]:
            if e["role"] == "loader_or_setup" and e["address"] != 20480:
                continue
            if (e["kind"], e["address"]) in seen:
                continue
            seen.add((e["kind"], e["address"]))
            row = {"call": f"{e['kind']} {e['address']}", "does": e["summary"]}
            for key, name in (("arguments", "takes"), ("returns", "gives"), ("rule", "rule"), ("parameters_by_SB", "bySB"), ("timing", "timing"), ("state_effects", "changes"), ("notes", "notes"), ("verification", "checked")):
                if e.get(key) not in (None, [], "", "none", "nothing"):
                    row[name] = clean(e[key])
            row |= {"onlyLooks": True} if e["role"] == "presentation_only" else {}
            row["how"] = e["confidence"]
            questions = [q for q in e.get("open_questions") or [] if q]
            if questions:
                row["open"] = questions
            rows.append(row)
    order = {"SYS": 0, "PEEK": 1, "POKE": 2}
    rows.sort(key=lambda r: (order[r["call"].split()[0]], int(r["call"].split()[1])))
    used = set()
    for listing in programs().values():
        for source in listing.values():
            for s in statements(source):
                for number in RESIDENT:
                    if str(number) in s:
                        used.add(number)
    assert used >= set(RESIDENT) - {49188}, set(RESIDENT) - used
    write_json("routines.json", {
        "what": "What the machine code behind the listings does. The words are the research's (interface-ledger); addresses are for finding the calls in the listings.",
        "fields": {"takes": "arguments, in order", "gives": "what BASIC gets back", "onlyLooks": "it changes the picture, not the game", "how": "emulated: the research ran the original code; read_from_code; inferred", "open": "questions the research left"},
        "corrections": [
            {"call": "POKE 47360", "says": "removes a barrier after the caretaker's news", "but": "the cells are the healer's figure in towns 4, 9 and 10: the healer goes, and his service cells with him (OPEN.md)"},
            {"call": "SYS 6190", "says": "fortress 133", "but": "104+29*(V%=2) with -1 for true is 75; the sea"}],
        "routines": rows,
        "shared": {"what": "the routines at 49152 and up, from the way the programs use them; not in the research's ledger", "how": "inferred", "routines": [{"call": f"SYS {n}", "does": d, **({"takes": t} if t else {})} for n, (d, t) in RESIDENT.items()]}})
    return len(rows), len(PROGRAMS) - 1


if __name__ == "__main__":
    print(main())
