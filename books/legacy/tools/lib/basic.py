"""Reads the recovered BASIC listings: lines into statements, PRINTs into pieces. It does not run programs."""
from __future__ import annotations

import re

from .research import research_json

_analysis = None


def programs():
    """{file id: {line number: source text}}. Characters outside ASCII are written \\xNN in the listing."""
    global _analysis
    if _analysis is None:
        _analysis = {p["original_cartridge_id"]: {l["line"]: l["source"] for l in p["complete_basic_source"]}
                     for p in research_json("legacy-basic-analysis.json")["programs"]}
    return _analysis


def to_codes(text: str) -> list[int]:
    """The listing's text as the machine's character codes."""
    out, i = [], 0
    while i < len(text):
        if text[i] == "\\" and re.match(r"\\x[0-9A-F]{2}", text[i:i + 4]):
            out.append(int(text[i + 2:i + 4], 16))
            i += 4
        else:
            out.append(ord(text[i]))
            i += 1
    return out


def statements(source: str) -> list[str]:
    """Split a line at its colons, leaving strings and REMs whole."""
    out, current, quoted = [], "", False
    for i, c in enumerate(source):
        if c == '"':
            quoted = not quoted
        if c == ":" and not quoted and not current.lstrip().startswith("REM"):
            out.append(current)
            current = ""
        else:
            current += c
    return out + [current]


def split_if(statement: str) -> tuple[str | None, str]:
    """'IFxTHENy' -> (x, y); anything else -> (None, statement). A bare line number after THEN counts as GOTO."""
    s = statement.strip()
    if not s.startswith("IF"):
        return None, s
    quoted = False
    for i in range(2, len(s)):
        if s[i] == '"':
            quoted = not quoted
        if not quoted and s.startswith("THEN", i):
            return s[2:i], s[i + 4:]
        if not quoted and s.startswith("GOTO", i):
            return s[2:i], s[i:]
    return None, s


FUNCTIONS = ("LEFT$", "MID$", "RIGHT$", "CHR$", "STR$", "INT", "ABS", "RND", "PEEK", "LEN", "SPC", "TAB", "ASC", "VAL")


def print_pieces(body: str):
    """The body of a PRINT as ('text', source), ('expr', source), (';', ''), (',', '') in order."""
    out, i = [], 0
    while i < len(body):
        c = body[i]
        if c == '"':
            end = body.find('"', i + 1)
            end = len(body) if end < 0 else end
            out.append(("text", body[i + 1:end]))
            i = end + 1
        elif c in ";,":
            out.append((c, ""))
            i += 1
        elif c == " ":
            i += 1
        else:                                                        # an expression runs to the next ; or , or quote outside brackets,
            depth, j, quoted = 0, i, False                           # and a new one starts where two are written side by side
            while j < len(body):
                d = body[j]
                if d == '"':
                    if depth == 0 and not quoted and not (j > i and body[j - 1] in "+"):
                        break
                    quoted = not quoted
                elif not quoted:
                    if d == "(":
                        depth += 1
                    elif d == ")":
                        depth -= 1
                        if depth == 0 and j + 1 < len(body) and (body[j + 1].isalnum()):
                            j += 1
                            break
                    elif depth == 0 and d in ";,":
                        break
                    elif depth == 0 and d == "$" and j + 1 < len(body) and body[j + 1].isalnum():
                        j += 1
                        break
                    elif depth == 0 and d == " ":
                        break
                j += 1
            out.append(("expr", body[i:j]))
            i = j
    return out


def run_print(machine, source: str, values=None):
    """Perform the PRINT statements of one line on a darkroom.Machine. Only SPC(number), CHR$(number) and named values."""
    values = values or {}
    for statement in statements(source):
        _, s = split_if(statement)
        if not s.startswith("PRINT"):
            continue
        ends_open = False
        for kind, piece in print_pieces(s[5:]):
            ends_open = kind == ";"
            if kind == "text":
                machine.print(to_codes(piece))
            elif kind == "expr":
                m = re.fullmatch(r"(SPC|CHR\$)\((\d+)\)", piece)
                if m and m[1] == "SPC":
                    machine.print([29] * int(m[2]))
                elif m:
                    machine.print([int(m[2])])
                else:
                    machine.print(values[piece])
                ends_open = bool(m and m[1] == "SPC")
        if not ends_open:
            machine.put(13)
