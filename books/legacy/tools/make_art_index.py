"""Keeps the descriptions of the original's art complete, and lists them for programs.

    python3 books/legacy/tools/make_art_index.py            refreshes the facts and writes index.json
    python3 books/legacy/tools/make_art_index.py --check    changes nothing; fails when anything is missing or out of date

The texts in sources/art/descriptions/*.md are written by hand. This script only fills the lines between
<!-- facts --> and <!-- /facts --> (size, colours, frames, the enlarged picture), which come from
data/pictures/index.json, and writes descriptions/index.json: id, group, name, what the thing becomes, file, anchor.

Needs Python 3.10 or later and nothing else.
"""
from __future__ import annotations

import json
import os
import re
import sys
from pathlib import Path

BOOK = Path(__file__).resolve().parent.parent
PICTURES = BOOK / "data" / "pictures"
HERE = BOOK / "sources" / "art" / "descriptions"
KINDS = {
    "a flat figure": "figure",
    "a material of the 3D world": "material",
    "a solid model": "model",
    "an interface picture": "interface",
    "a painting": "painting",
}
PARTS = ["Where", "The original", "In the story", "The homage", "Invented"]
ENTRY = re.compile(r"^### (\S+)\n(.*?)(?=^#{1,3} |\Z)", re.M | re.S)
FACTS = re.compile(r"<!-- facts -->.*?<!-- /facts -->", re.S)


def facts(art: dict) -> str:
    colours = ", ".join(f"{c['name']} ({c['number']})" for c in art["colours"])
    line = f"{art['width']} x {art['height']} dots"
    if art.get("frames"):
        line += f", {art['frames']} pictures"
    if art["pixels"] == "double-wide":
        line += ", dots two wide"
    if art.get("card"):
        line += f"; the card behind it is colour {art['card']['colour']}"
    if art.get("cutFrom"):
        c = art["cutFrom"]
        inside = " with the roofs off" if c.get("view") == "inside" else ""
        line += f"; cut from `{c['map']}`{inside} at {c['x']},{c['y']}"
    picture = os.path.relpath(PICTURES / art["large"]["file"], HERE)
    return f"<!-- facts -->\n*{line}. Colours: {colours}.* [The original, enlarged]({picture})\n<!-- /facts -->"


def main() -> int:
    check = "--check" in sys.argv
    art = {a["id"]: a for a in json.loads((PICTURES / "index.json").read_text("utf8"))["art"]}
    wrong: list[str] = []
    found: dict[str, dict] = {}

    for path in sorted(HERE.glob("[0-9]*.md")):
        text = path.read_text("utf8")

        def entry(match: re.Match) -> str:
            ident, body = match.group(1), match.group(2)
            where = f"{path.name}: {ident}"
            if ident not in art:
                wrong.append(f"{where}: no such picture in the data")
                return match.group(0)
            if ident in found:
                wrong.append(f"{where}: described twice, also in {found[ident]['file']}")
            head = re.search(r"^\*\*(.+?)\.\*\* Becomes (.+?)\.$", body, re.M)
            if not head or head.group(2) not in KINDS:
                wrong.append(f"{where}: does not say what it becomes")
                return match.group(0)
            for part in PARTS:
                said = re.search(rf"^\*\*{part}\.\*\* (.+)$", body, re.M)
                if not said or (part in ("The original", "The homage") and len(said.group(1)) < 40):
                    wrong.append(f"{where}: nothing under “{part}”")
            found[ident] = {
                "id": ident, "group": art[ident]["group"], "name": head.group(1), "kind": KINDS[head.group(2)],
                "file": path.name, "anchor": ident.lower(),
            }
            fresh = FACTS.sub(lambda _: facts(art[ident]), body)
            if "<!-- facts -->" not in body:
                wrong.append(f"{where}: no place for the facts")
            return f"### {ident}\n{fresh}"

        fresh = ENTRY.sub(entry, text)
        if fresh != text:
            if check:
                wrong.append(f"{path.name}: the facts are out of date; run make_art_index.py")
            else:
                path.write_text(fresh, "utf8")

    wrong += [f"{i}: not described" for i in art if i not in found]
    index = {
        "what": "Every piece of the original's art and where it is described. Written by tools/make_art_index.py; do not edit.",
        "kinds": {v: k for k, v in KINDS.items()},
        "art": [found[i] for i in art if i in found],
    }
    text = json.dumps(index, ensure_ascii=False, indent=1) + "\n"
    target = HERE / "index.json"
    if check:
        if not target.exists() or target.read_text("utf8") != text:
            wrong.append("index.json is out of date; run make_art_index.py")
    elif not wrong:
        target.write_text(text, "utf8")

    for line in wrong:
        print(line)
    print(f"{len(found)} of {len(art)} pieces described" + (f", {len(wrong)} things wrong" if wrong else ""))
    return 1 if wrong else 0


if __name__ == "__main__":
    sys.exit(main())
