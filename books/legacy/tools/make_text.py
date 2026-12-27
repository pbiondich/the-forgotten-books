"""Every sentence the BASIC programs and the machine code can put on the screen, keyed by where it is said.

Writes data/text/programs.json, data/text/machine.json and data/text/names.json. The wording is the original's,
spelling mistakes included; a copy edit goes beside these files, never into them.
"""
from __future__ import annotations

import json
import re

from lib.basic import print_pieces, programs, split_if, statements, to_codes
from lib.image import decode
from lib.research import DATA, load_address, original, write_json
from lib.words import Line

PROGRAMS = {  # file id: (short name, what it is), in the order a player meets them
    "104": ("front", "title menu, instructions, colour test, new character"),
    "116": ("opening", "start of a game: the story of the bracelet and the scroll"),
    "13A": ("museum", "the museum"),
    "14E": ("overworld", "outdoors"),
    "154": ("town", "the twelve towns"),
    "174": ("guardians", "the Guardians of the Scroll, behind a healer"),
    "122": ("castle", "castle and fortress"),
    "12E": ("castle-people", "the potion wizard, the sick nobleman, Casandra"),
    "118": ("dungeon", "the three dungeons"),
    "172": ("training", "armour and weapon training"),
    "16D": ("blackjack", "Blackjack"),
    "16F": ("flip-flop", "Flip-Flop"),
    "177": ("stones", "Stones of Wisdom"),
    "134": ("stones-help", "Stones of Wisdom: instructions"),
    "131": ("ending", "the ending and the credits"),
    "117": ("demo", "SCENES FROM LEGACY: plays itself"),
    "153": ("save", "saving outdoors"),
    "17E": ("save", "saving in a dungeon; the same listing as 153"),
}

NOTES = {  # key prefix: remark
    "13A:4163": ("exhibit_unused_message", "also said for exhibit 1 when EX%(1)=1"),
    "14E:3450": ("pegasus_outbound_landing_message", "also said at the end of the flight out (3010)"),
    "104:7815": (None, "the original's own misprint (DICK)")}

LONE = {"STR$", "INT", "LEN", "ABS", "VAL", "PEEK", "ASC", "RND"}


def is_number(expression: str) -> bool:
    if expression.startswith(("LEFT$", "MID$", "RIGHT$", "CHR$", "STR$")):
        return False
    return not re.match(r"[A-Z][A-Z0-9]*\$", expression)


def use_of(file_id: str, line: int) -> str:
    if file_id == "104":
        return "colour test" if 5000 <= line < 6000 else "instructions" if 3000 <= line < 4000 else "demo" if 4000 <= line < 5000 else \
            "disk" if line in range(6450, 6990) or 7000 <= line else "front"
    return {"116": "opening", "117": "demo", "131": "ending", "134": "instructions", "153": "disk", "17E": "disk"}.get(file_id, "play")


def printed(body: str) -> tuple[Line, bool]:
    line, open_end = Line(), False
    pieces = print_pieces(body)
    for kind, piece in pieces:
        open_end = kind == ";"
        if kind == "text":
            line.put(to_codes(piece))
        elif kind == ",":
            line.gap("tab", "10")
        elif kind == "expr":
            gap = re.fullmatch(r"(SPC|TAB)\((.*)\)", piece)
            code = re.fullmatch(r"CHR\$\((\d+)\)", piece)
            if gap:
                line.gap(gap[1].lower(), gap[2])
                open_end = True
            elif code:
                line.put([int(code[1])])
            elif '"' in piece and "+" in piece:                      # B$(5)+" SIXES": words joined to a value
                for part_kind, part in print_pieces(piece.replace("+", ";")):
                    if part_kind == "text":
                        line.put(to_codes(part))
                    elif part_kind == "expr":
                        line.value(part, is_number(part))
            else:
                line.value(piece, is_number(piece))
    return line, open_end


DRAWN = {("177", 24040)}                                             # letters printed in reverse as pieces of the table's picture


def worth_saying(line: Line) -> bool:
    words = re.sub(r"\{[^}]*\}", "", line.plain())
    return bool(re.search(r"[A-Z]", words)) or bool(re.search(r"\{", line.plain()) and re.search(r"\S", words))


def data_items(body: str) -> list[tuple[str, bool]]:
    """The items of a DATA line: (text, was it quoted)."""
    out, i = [], 0
    while i <= len(body):
        while i < len(body) and body[i] == " ":
            i += 1
        if i < len(body) and body[i] == '"':
            end = body.find('"', i + 1)
            end = len(body) if end < 0 else end
            out.append((body[i + 1:end], True))
            i = body.find(",", end)
            if i < 0:
                break
            i += 1
        else:
            end = body.find(",", i)
            if end < 0:
                out.append((body[i:], False))
                break
            out.append((body[i:end], False))
            i = end + 1
    return out


def lines_of(file_id: str, listing: dict[int, str]) -> list[dict]:
    out = []
    for number, source in listing.items():
        if (file_id, number) in DRAWN:
            continue
        found, condition, count = [], [], 0
        for statement in statements(source):
            test, rest = split_if(statement)
            while test is not None:
                condition = condition + [test]
                test, rest = split_if(rest)
            rest = rest.strip()
            if rest.startswith("REM"):
                break
            when = " and ".join(condition)
            if rest.startswith("PRINT") and not rest.startswith("PRINT#"):
                line, open_end = printed(rest[5:])
                previous = found[-1] if found else None
                if previous and previous["_ends"] == count and previous["when"] == when and "_line" in previous:   # PRINT:PRINT is one saying
                    joined = previous["_line"]
                    if not previous["_open"]:
                        joined.newline()
                    joined.marked += line.marked
                    joined.rows[-1] += line.rows[0]
                    joined.rows += line.rows[1:]
                    joined.x = len(joined.rows[-1])
                    previous.update(source=previous["source"] + ":" + rest, _open=open_end, _ends=count + 1)
                else:
                    found.append({"kind": "print", "when": when, "source": rest, "_line": line, "_open": open_end, "_ends": count + 1})
            elif rest.startswith("DATA"):
                for item, quoted in data_items(rest[4:]):
                    if re.search(r"[A-Z]", item):
                        line = Line()
                        line.put(to_codes(item))
                        found.append({"kind": "data", "when": "", "source": item, "_line": line, "_open": False, "_ends": -9})
            else:
                m = re.match(r"(?:LET)?([A-Z][A-Z0-9]*\$(?:\([^=]*\))?)=(.*)$", rest)
                if m and '"' in m[2]:
                    line, _ = printed(m[2].replace("+", ";"))
                    if re.search(r"[A-Z]", re.sub(r"\{[^}]*\}", "", line.plain())):
                        found.append({"kind": "string", "when": when, "into": m[1], "source": rest, "_line": line, "_open": False, "_ends": -9})
            count += 1
        kept = [f for f in found if worth_saying(f["_line"])]
        for i, f in enumerate(kept, 1):
            key = f"{file_id}:{number}" + (f".{i}" if len(kept) > 1 else "")
            entry = {"key": key, "kind": f["kind"], "use": use_of(file_id, number)}
            if f["when"]:
                entry["when"] = f["when"]
            if f["kind"] == "string":
                entry["into"] = f["into"]
            entry["text"] = f["_line"].plain()
            if f["_open"] and f["_line"].rows[-1][-1:] == [" "]:     # the next print goes on after these spaces
                entry["text"] += re.search(r" *$", "".join(f["_line"].rows[-1]))[0]
            if f["_line"].marked != entry["text"]:
                entry["marked"] = f["_line"].marked
            if f["kind"] == "print" and f["_open"]:
                entry["runsOn"] = True
            for prefix, (decision, note) in NOTES.items():
                if key.split(".")[0] == prefix:
                    entry |= ({"decision": decision} if decision else {}) | {"note": note}
            entry["source"] = f["source"]
            entry["_line"] = number
            out.append(entry)
    return out


def passages(entries: list[dict], listing: dict[int, str]) -> None:
    """A paragraph is often one PRINT a line. Give such runs of lines the key of their first line."""
    numbers = list(listing)
    only_print = {n for n in numbers if all(s.strip().startswith(("PRINT", "GOSUB", "SYSQ")) for s in statements(listing[n]))}
    runs, current = [], []
    for n in numbers:
        if n in only_print and any(e["_line"] == n for e in entries):
            current.append(n)
        else:
            runs.append(current)
            current = []
    for run in runs + [current]:
        if len(run) > 1:
            first = next(e["key"] for e in entries if e["_line"] == run[0])
            for e in entries:
                if e["_line"] in run:
                    e["passage"] = first


MACHINE = {  # file: [(address of the text or of its row, how it starts, where it is shown)]; "rc" = row and column bytes first
    "101": [(0xA451, "rc", "inventory, page 1"), (0xA4A2, "rc", "inventory, page 2"), (0xA626, "", "inventory"), (0xA63C, "rc", "inventory"), (0xA648, "rc", "inventory"),
            (0xA654, "rc", "inventory"), (0xA660, "rc", "inventory"), (0xA66B, "rc", "inventory"), (0xA673, "rc", "inventory"), (0xA67F, "rc", "inventory"), (0xA68E, "rc", "inventory"),
            (0xAC1D, "rc", "message window, choosing a command"), (0xAD49, "rc", "message window, waiting for a command"), (0xAE79, "rc", "title over a choice"),
            (0xAE84, "rc", "choosing a weapon"), (0xAE93, "rc", "choosing armour"), (0xAEA1, "rc", "choosing an item to hold"), (0xAEAE, "rc", "choosing magic"),
            (0xB00E, "rc", "the choice is empty"), (0xB132, "", "in a list, for no item"), (0xB28E, "", "status line"), (0xB29D, "", "status line"), (0xB2AD, "", "status line"),
            (0xB4C2, "rc", "entering a number"), (0xB517, "rc", "entering a number with the joystick")],
    "13B": [(0x7F59, "mc", f"title over exhibit {n}'s view") for n in range(16)],
    "171": [(0x52DA, "rc", "Flip-Flop, left of the board"), (0x52E5, "rc", "Flip-Flop, left of the board"), (0x52EE, "rc", "Flip-Flop, left of the board"), (0x52FA, "rc", "Flip-Flop, left of the board")]}


def machine_text() -> list[dict]:
    out = []
    for file_id, places in MACHINE.items():
        data, base, follow = original(file_id), load_address(file_id), 0
        for address, head, where in places:
            address = follow or address                              # exhibit titles follow one another
            at = address - base
            entry = {"key": f"{file_id}:{address:04X}", "where": where}
            if head == "rc":
                entry["row"], entry["column"] = data[at], data[at + 1]
                at += 2
            elif head == "mc":
                entry["row"], entry["column"] = data[at], data[at + 1]
                at += 2
            end = data.index(0, at)
            line = Line()
            line.put(data[at:end])
            entry["text"] = line.plain()
            if line.marked != entry["text"]:
                entry["marked"] = line.marked
            out.append(entry)
            follow = base + end + 1 if head == "mc" else 0
    return out


def names() -> list[dict]:
    _, arrays = decode()
    what = {"WA$": "weapons (0..8) and armour (9..13)", "QU$": "quality of a weapon or armour, best last", "IT$": "possessions, by item number", "OP$": "what USE prints before the item's name",
            "TW$": "towns", "MN$": "outdoor creatures", "CM$": "commands", "D$": "directions", "CH$": "answers in a choice"}
    out = []
    for name, note in what.items():
        for i, value in enumerate(arrays[name]["values"]):
            if value:
                out.append({"key": f"112:{name}({i})", "list": name, "index": i, "text": value.strip() if name != "OP$" else value, "what": note})
                if value != out[-1]["text"]:
                    out[-1]["source"] = value
    for file in sorted((DATA / "maps/towns").glob("*.json"), key=lambda f: json.loads(f.read_text())["number"]):
        town = json.loads(file.read_text())
        for i, value in enumerate(town["shops"].values() if isinstance(town["shops"], dict) else town["shops"]):
            name = value["name"] if isinstance(value, dict) else value
            if name:
                out.append({"key": f"town-{town['number']}:B$({i})", "list": "B$", "index": i, "text": name, "what": f"sign of a house in {town['name']}"})
    return out


def main():
    all_entries, about = [], {}
    for file_id in PROGRAMS:
        listing = programs()[file_id]
        if file_id == "17E":                                         # word for word the same program as 153
            assert listing == programs()["153"]
            continue
        entries = lines_of(file_id, listing)
        passages(entries, listing)
        name, what = PROGRAMS[file_id]
        about[file_id] = {"name": name, "what": what, "texts": len(entries)}
        for e in entries:
            e.pop("_line")
        all_entries += entries
    write_json("text/programs.json", {
        "what": "Every text in the BASIC programs, in the order a player meets the programs. key = program file:line, with .n when a line says several things.",
        "fields": {"kind": "print: put on the screen here; string: kept in a variable (into) and printed elsewhere; data: read by the program",
                   "use": "play, opening, ending, instructions, front (title menu, new name), demo, colour test, disk (saving and character disk: a rebuilt game does this its own way)",
                   "when": "the IFs before it on the same line, in BASIC; conditions from earlier lines are not listed",
                   "text": "the words as the player reads them; {X} is where the value of X is printed", "marked": "the same with every colour, cursor step and clearing as <mark>",
                   "runsOn": "no new line after it: the next print goes on where this ends", "passage": "lines that are printed one after another as one paragraph share this",
                   "decision": "id in research/extraction/legacy-rule-decisions.json", "source": "the BASIC, character for character (\\xNN = one byte)"},
        "programs": about, "texts": all_entries})
    write_json("text/machine.json", {"what": "Texts inside the machine code. key = file:address. row and column are screen cells.", "texts": machine_text()})
    write_json("text/names.json", {"what": "Names from the start image (file 112) and the towns' own files. Lists the rules index by number.", "texts": names()})
    return len(all_entries)


if __name__ == "__main__":
    print(main(), "texts")
