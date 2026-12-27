"""Where the recovered original is, and how to read it. Nothing outside this folder reads research/."""
from __future__ import annotations

import json
import os
import re
from pathlib import Path

BOOK = Path(__file__).resolve().parents[2]
ROOT = BOOK.parents[1]
RESEARCH = ROOT / "research"
EXTRACTION = RESEARCH / "extraction"
DATA = Path(os.environ.get("LEGACY_DATA") or BOOK / "data")           # build.py --check writes to a folder of its own

_inventory = {f["file_id"]: f for f in json.loads((EXTRACTION / "inventory.json").read_text())["files"] if f["game"] == "legacy"}


def original(file_id: str) -> bytes:
    """The bytes of one of the 123 original files."""
    return (EXTRACTION / "files" / _inventory[file_id]["extracted_file"]).read_bytes()


def load_address(file_id: str) -> int:
    return int(_inventory[file_id]["load_address"], 16)


def path_of(file_id: str) -> str:
    return "research/extraction/files/" + _inventory[file_id]["extracted_file"]


def research_json(name: str):
    return json.loads((EXTRACTION / name).read_text())


# ---------------------------------------------------------------- writing

WIDTH = 118


def _inline(value) -> str:
    return json.dumps(value, ensure_ascii=False)


def _pretty(value, indent: int, room: int) -> str:
    line = _inline(value)
    if len(line) <= room or not isinstance(value, (dict, list)) or not value:
        return line
    pad = " " * (indent + 1)
    if isinstance(value, dict):
        body = [f"{pad}{_inline(k)}: {_pretty(v, indent + 1, WIDTH - indent - len(_inline(k)) - 4)}" for k, v in value.items()]
        return "{\n" + ",\n".join(body) + "\n" + " " * indent + "}"
    if all(isinstance(v, (int, float)) for v in value):            # long rows of numbers: wrap, do not stack
        lines, current = [], pad
        for i, v in enumerate(value):
            piece = _inline(v) + ("," if i < len(value) - 1 else "")
            if len(current) + len(piece) > WIDTH:
                lines.append(current.rstrip())
                current = pad
            current += piece + " "
        lines.append(current.rstrip())
        return "[\n" + "\n".join(lines) + "\n" + " " * indent + "]"
    if all(isinstance(v, list) and len(_inline(v)) < 14 for v in value):   # lists of points: several on a line
        lines, current = [], pad
        for i, v in enumerate(value):
            piece = _inline(v) + ("," if i < len(value) - 1 else "")
            if len(current) + len(piece) > WIDTH:
                lines.append(current.rstrip())
                current = pad
            current += piece + " "
        lines.append(current.rstrip())
        return "[\n" + "\n".join(lines) + "\n" + " " * indent + "]"
    body = [f"{pad}{_pretty(v, indent + 1, WIDTH - indent - 2)}" for v in value]
    return "[\n" + ",\n".join(body) + "\n" + " " * indent + "]"


def write_json(name: str, value) -> None:
    """Stable, readable JSON: short things on one line, long things opened up, order as given."""
    target = DATA / name
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(_pretty(value, 0, WIDTH) + "\n")


def slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower().replace("'", "")).strip("-")


# ---------------------------------------------------------------- grids

def rows_of(data: bytes, width: int) -> list[bytes]:
    return [bytes(data[i:i + width]) for i in range(0, len(data), width)]


def hex_rows(rows) -> list[str]:
    """A grid as text: two hex digits a cell, one string a row."""
    return [bytes(row).hex() for row in rows]
