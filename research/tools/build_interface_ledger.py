"""List every machine-code and memory interface the BASIC programs use, as the checklist for "do we know enough".

For each game: every SYS target, PEEK address and POKE address that appears in a BASIC program, with call
counts, the programs that use it, and the files whose load range covers the address.
  * SYS through a variable is resolved when the variable is only ever assigned numeric constants.
  * PEEK/POKE with a computed address is listed under its leading constant ("36096+X+Y*24" -> base 36096).
Classes assigned mechanically (everything else is "to_classify"):
  hardware        $D000..$DFFF (VIC, SID, colour memory, CIA): presentation, sound or input
  system          below $033C: zero page, stack and BASIC/KERNAL work cells; and KERNAL/BASIC ROM entry points
  screen_memory   $0400..$07FF (a PEEK here can still carry a rule; flagged, not cleared)
  resident_utility  the loader/copy/fill/interrupt jump table at $C000 and the sound entries at $C700
"noted_in_analysis" only says the address string occurs somewhere in the game's machine-code analysis file.
Readings: the per-entry analyses in extraction/interface-ledger/<game>_*.json (role, summary, arguments, returns,
state effects, evidence, confidence) are attached to their entries by kind and address; the detail stays in
those files. An entry is "still open" when it needs reading and no slice file covers it.
Writes extraction/interface-ledger.json.
"""
from __future__ import annotations

import collections
import json
import re
import sys

from build_file_request_map import EXTRACTION, programs


def classify(kind, address):
    if 0xD000 <= address <= 0xDFFF:
        return "hardware"
    if address < 0x033C or (kind == "SYS" and address >= 0xE000) or (kind == "SYS" and 0xA000 <= address < 0xC000):
        return "system"
    if 0x0400 <= address <= 0x07FF and kind != "SYS":
        return "screen_memory"
    if kind == "SYS" and 0xC000 <= address < 0xC800:
        return "resident_utility"
    return "to_classify"


def main():
    inventory = json.loads((EXTRACTION / "inventory.json").read_text())["files"]
    ledger = {"schema_version": 1, "method": __doc__.strip().split("\n", 2)[2].strip(), "games": {}}
    for game in sys.argv[1:] or ("legacy", "blacksilver"):
        source = dict(programs(game))
        analysis = (EXTRACTION / f"{game}-machine-code-analysis.json").read_text()
        files = [(int(f["load_address"], 16), f["size"], f["file_id"]) for f in inventory if f["game"] == game and f["classification"] != "basic-program"]
        constants = collections.defaultdict(set)
        dirty = set()
        for lines in source.values():
            for _, text in lines:
                for m in re.finditer(r"(?<![A-Z0-9])([A-Z][A-Z0-9]?%?)=([^:]*)", text):
                    (constants[m.group(1)].add(int(m.group(2))) if re.fullmatch(r"\d{3,5}", m.group(2)) else dirty.add(m.group(1)))
        names = {n: v for n, v in constants.items() if n not in dirty}
        entries = collections.defaultdict(lambda: {"count": 0, "programs": set(), "computed": 0})
        unresolved = collections.Counter()
        for program, lines in source.items():
            for _, text in lines:
                for kind, argument in re.findall(r"(SYS|PEEK\(|POKE)\s*([A-Z0-9%]+)", text):
                    kind = kind.rstrip("(")
                    after = text[text.find(kind + ("(" if kind == "PEEK" else "") + argument) + len(kind) + (1 if kind == "PEEK" else 0) + len(argument):][:1]
                    if argument.isdigit():
                        addresses = [int(argument)]
                    elif kind == "SYS" and argument in names:
                        addresses = sorted(names[argument])
                    else:
                        unresolved[(kind, argument)] += 1
                        continue
                    for address in addresses:
                        if address > 65535:
                            continue
                        entry = entries[(kind, address)]
                        entry["count"] += 1
                        entry["programs"].add(program)
                        entry["computed"] += after in "+-*"
        rows = []
        for (kind, address), entry in sorted(entries.items(), key=lambda kv: (kv[0][1], kv[0][0])):
            cover = sorted(fid for base, size, fid in files if base <= address < base + size)
            rows.append({"kind": kind, "address": address, "hex": f"${address:04X}", "uses": entry["count"], "programs": sorted(entry["programs"]),
                         "base_of_computed_address": entry["computed"] > 0, "files_covering_address": cover,
                         "class": classify(kind, address), "noted_in_analysis": f"${address:04X}" in analysis or str(address) in analysis})
        # per-entry readings written by the slice workers (extraction/interface-ledger/<game>_*.json)
        readings, variable_readings, slice_files = collections.defaultdict(list), [], []
        for path in sorted((EXTRACTION / "interface-ledger").glob(f"{game}_*.json")):
            part = json.loads(path.read_text())
            slice_files.append(path.name)
            for item in part.get("entries", []):
                readings[(item.get("kind"), item.get("address"))].append((path.name, item))
            variable_readings += [{"detail_file": path.name, **{k: v.get(k) for k in ("kind", "expression", "role", "confidence", "summary")}} for v in part.get("variable_targets", [])]
        for r in rows:
            found = readings.get((r["kind"], r["address"]), [])
            if found:
                r["readings"] = [{"detail_file": name, "file": item.get("file"), "role": item.get("role"), "confidence": str(item.get("confidence")).split()[0],
                                  "summary": item.get("summary")} for name, item in found]
        summary = collections.Counter((r["kind"], r["class"]) for r in rows)
        open_rows = [r for r in rows if r["class"] in ("to_classify", "screen_memory") and not r.get("readings")]
        read_rows = [r for r in rows if r.get("readings")]
        ledger["games"][game] = {
            "summary": {f"{k} {c}": n for (k, c), n in sorted(summary.items())},
            "slice_files": slice_files,
            "entries_read": len(read_rows),
            "entries_still_open": [f"{r['kind']} {r['hex']}" for r in open_rows],
            "roles_of_read_entries": dict(collections.Counter(x["role"] for r in read_rows for x in r["readings"])),
            "confidence_of_read_entries": dict(collections.Counter(x["confidence"] for r in read_rows for x in r["readings"])),
            "unknown_or_inferred": [f"{r['kind']} {r['hex']}: {x['role']}/{x['confidence']}" for r in read_rows for x in r["readings"] if x["role"] == "unknown" or x["confidence"] == "inferred"],
            "variable_target_readings": variable_readings,
            "variable_targets_not_resolved": [{"kind": k, "expression": a, "uses": n} for (k, a), n in unresolved.most_common()],
            "entries": rows}
        print(game, dict(ledger["games"][game]["summary"]))
        g = ledger["games"][game]
        print("   read:", g["entries_read"], "| still open:", len(open_rows), g["entries_still_open"][:12], "| roles:", g["roles_of_read_entries"],
              "| confidence:", g["confidence_of_read_entries"], "| variable targets read:", len(variable_readings), "of", len(unresolved))
    (EXTRACTION / "interface-ledger.json").write_text(json.dumps(ledger, indent=1) + "\n")


if __name__ == "__main__":
    main()
