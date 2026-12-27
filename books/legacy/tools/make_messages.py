"""The long texts: the fortune teller's lines and everything the museum and its caretaker say. Writes data/text/messages.json.

One store on the cartridge (file EFF), read record by record with SYS49188. The disk release carries the same records;
Paul chose the disk's wording for the one that differs (research/extraction/legacy-rule-decisions.json, fortune_text).
"""
from __future__ import annotations

from lib.research import EXTRACTION, original, write_json
from lib.words import Line

PAUSE, QUOTE, LINE, PAGE, STOP, WAIT = 0xC2, 0xCA, 0xD6, 0xD8, 0xCE, 0xDA  # 13A:4902-4914
FORTUNES = 37
CARETAKER, CASE, BRACELET = "the caretaker", "the museum's display", "the dead agent's voice in the bracelet"

SAID = {  # record: (where, who, when)
    37: ("13A:4350", CASE, "exhibit 1, first visit"), 38: ("13A:4350", CASE, "exhibit 1, second visit"),
    39: ("13A:4400", CASE, "exhibit 2"), 40: ("13A:4402", CASE, "exhibit 2, after agreeing to go to THORNBERRY"),
    41: ("13A:4420", CASE, "exhibit 5"), 42: ("13A:4422", CASE, "exhibit 5, after agreeing to go to THE PIRATE'S LAIR"),
    43: ("13A:4440", CASE, "exhibit 4"), 44: ("13A:4482", CASE, "exhibit 3, while you do not carry the tulip"), 45: ("13A:4492", CASE, "exhibit 3, after agreeing to search"),
    46: ("13A:4495", CASE, "exhibit 3, when you bring the tulip"), 47: ("13A:4500", CASE, "exhibit 6"), 48: ("13A:4520", CASE, "exhibit 7"),
    49: ("13A:4540", CASE, "exhibit 8"), 50: ("13A:4560", CASE, "exhibit 9"), 51: ("13A:4580", CASE, "exhibit 10"), 52: ("13A:4600", CASE, "exhibit 11"),
    53: ("13A:4620", CASE, "exhibit 12"), 54: ("13A:4641", CASE, "exhibit 13"), 55: ("13A:4641", CASE, "exhibit 13, after ten flashes of the screen"),
    56: ("13A:4665", CASE, "exhibit 15"), 57: ("13A:1120", BRACELET, "stepping on the cell 126 at (12,13)"),
    58: ("13A:4450", CARETAKER, "the first time you ask at exhibit 14 (until ST%(11) has 8192)"),
    59: ("13A:4266", CARETAKER, "V7=59: LV 3 or more, no magic ice, offer not yet accepted; then DO YOU ACCEPT (13A:4467)"),
    60: ("13A:4268", CARETAKER, "V7=60: you have the sceptor but not the crown"), 61: ("13A:4268, 13A:4469", CARETAKER, "V7=61: you have the crown but not the sceptor"),
    62: ("13A:4251", CARETAKER, "V7=62: you have both; he gives the magic ice (13A:4465)"),
    63: ("13A:4256", CARETAKER, "V7=63 at LV 4; sets ST%(35) for town 4"), 64: ("13A:4256", CARETAKER, "V7=64 at LV 5; sets ST%(35) for town 9"),
    65: ("13A:4256", CARETAKER, "V7=65 at LV 7 without the Compendium; sets ST%(35) for town 10"),
    66: ("13A:4270", CARETAKER, "V7=66+ST%(4), first: 1500 turns after ST%(22)"), 67: ("13A:4270", CARETAKER, "V7=67, second"), 68: ("13A:4270", CARETAKER, "V7=68, third"),
    69: ("13A:4456", CARETAKER, "nothing else to say, LV 7 or less"), 70: ("13A:4469", CARETAKER, "when you accept his offer"),
    71: ("13A:4454", CARETAKER, "EX%(0)=2: the ending begins"), 72: ("13A:4455", CARETAKER, "just before the ending"), 73: ("13A:4330", CASE, "exhibit 0"),
    74: ("13A:4460", CARETAKER, "you bring the Compendium back: V7=8"), 75: ("13A:4460, 13A:4456", CARETAKER, "after LV becomes 10, and as his ordinary answer from then on"),
}


def records(data: bytes) -> list[bytes]:
    out, i = [], 0
    while len(out) < FORTUNES:
        end = data.index(13, i)
        out.append(data[i:end])
        i = end + 1
    while i < len(data):
        end = i
        while end < len(data) and data[end] not in (STOP, WAIT):
            end += 2 if data[end] == PAUSE else 1
        out.append(data[i:end + 1])
        i = end + 1
    return out


def long_text(record: bytes):
    """-> plain pages, the same with marks, how it ends"""
    pages, i, ends = [Line()], 0, None
    while i < len(record):
        c, page = record[i], pages[-1]
        if c == PAUSE:
            page.marked += f"<pause {record[i + 1]}>"
            i += 1
        elif c == QUOTE:
            page.put([34])
        elif c == LINE:
            page.newline()
        elif c == PAGE:
            pages.append(Line())
        elif c in (STOP, WAIT):
            ends = "wait" if c == WAIT else "run on"
        else:
            page.put([c])
        i += 1
    return [p.plain() for p in pages], [p.marked for p in pages], ends


def main():
    cartridge = records(original("EFF"))
    disk = records((EXTRACTION / "original-disk/legacy/messages_134-136_decoded.bin").read_bytes())
    in_disk = set(disk)
    out = []
    for n, record in enumerate(cartridge):
        if n < FORTUNES:
            text = record.decode("ascii")
            entry = {"key": f"fortune:{n}", "record": n, "saidAt": "154:8530", "who": "the fortune teller",
                     "when": f"ST%(8)={n + 1}" if n < 36 else "never: ST%(8) turns from 36 back to 1 (154:8570)", "text": text.replace("*", "\n")}
            if record not in in_disk:
                chosen = disk[n].decode("ascii")
                entry |= {"text": chosen.replace("*", "\n"), "decision": "fortune_text", "cartridgeText": text.replace("*", "\n")}
        elif len(record) > 1 or n in SAID:
            pages, marked, ends = long_text(record)
            where = SAID.get(n)
            entry = {"key": f"message:{n}", "record": n, "saidAt": where[0] if where else None, "who": where[1] if where else None, "when": where[2] if where else "no line of the program asks for it",
                     "pages": pages, "marked": marked, "ends": ends}
            if n == 76:
                entry["note"] = "a leftover piece of record 74 at the end of the store; not a text of the game"
        else:
            continue
        out.append(entry)
    left_out = [n for n in range(len(cartridge)) if n not in {e["record"] for e in out}]
    write_json("text/messages.json", {
        "what": "The two stores of long text. SYS49188,record starts one; the program then reads it a character at a time.",
        "marks": {"<cyan> <white> ...": "colour from here on", "<pause n>": "wait n*(2*game speed+2) turns of an empty loop (13A:4913)", "ends": "wait = PRESS TO CONT, run on = straight on"},
        "source": "file EFF; the disk's records in original-disk/legacy/messages_134-136_decoded.bin are the same but for record 20", "recordsWithoutText": left_out,
        "messages": out})
    return len(out)


if __name__ == "__main__":
    print(main(), "messages")
