"""Aggregate every BASIC use of the persistent arrays, per array index.

Mechanical only: no meanings are assigned. For each literal index it lists the statements that
write it and read it, plus the literal AND/OR masks and literal comparison values that appear
next to the reference. References with a computed index are listed separately.
Reads the two *-basic-analysis.json files; writes extraction/state-index-usage.json.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

from build_file_request_map import EXTRACTION, programs, split_statements

ARRAYS = {
    "legacy": ["ST%", "EX%", "PI%", "PW%", "PQ%", "PA%", "PR%"],
    "blacksilver": ["ST%", "PI%", "PW%", "PQ%", "PM%", "MQ%", "AH%"],
}


def references(statement, array):
    """Yield (index_text, end_position) for each array(...) reference, honouring nested parentheses."""
    # No look-behind: detokenised keywords abut names (IFST%(12)>1, ORPI%(15)).
    for match in re.finditer(re.escape(array) + r"\(", statement):
        depth, position = 1, match.end()
        while position < len(statement) and depth:
            depth += {"(": 1, ")": -1}.get(statement[position], 0)
            position += 1
        if depth == 0:
            yield statement[match.end():position - 1], match.start(), position


def main():
    report = {
        "schema_version": 1,
        "method": "Regex scan of every recovered BASIC statement (text inside string literals excluded). A reference is a write when it is the assignment target of its statement or a READ/FOR target; otherwise a read. Masks are literal operands of AND/OR in the same statement; compared values are literals immediately following the reference after =, <, >, <=, >=, <>.",
        "limits": "Machine code that touches the arrays is not covered. Masks are collected per statement, so a statement mentioning two arrays attributes its masks to both. No meanings are inferred.",
        "games": {},
    }
    for game, arrays in ARRAYS.items():
        game_out = {array: {"indices": {}, "computed_index_references": []} for array in arrays}
        for program, lines in programs(game):
            for number, source in lines:
                for statement in split_statements(source):
                    bare = re.sub(r'"[^"]*"?', '""', statement).strip()
                    if "THEN" in bare:
                        condition, _, action = bare.rpartition("THEN")
                    else:
                        condition, action = "", bare
                    for array in arrays:
                        for part, is_action in ((condition, False), (action, True)):
                            for index, start, end in references(part, array):
                                where = f"{program}:{number}"
                                if not re.fullmatch(r"\d+", index):
                                    game_out[array]["computed_index_references"].append(
                                        {"at": where, "index": index, "statement": statement.strip()})
                                    continue
                                slot = game_out[array]["indices"].setdefault(
                                    index, {"writes": [], "reads": [], "masks": set(), "compared_values": set()})
                                target = is_action and (
                                    (start == 0 and part[end:end + 1] == "=")
                                    or re.match(r"(READ|FOR)\s*$", part[:start]) is not None)
                                slot["writes" if target else "reads"].append({"at": where, "statement": statement.strip()})
                                slot["masks"].update(int(m) for m in re.findall(r"(?:AND|OR)\s*(\d+)", part))
                                compared = re.match(r"\s*(?:<=|>=|<>|=|<|>)\s*(-?\d+)", part[end:])
                                if compared and not target:
                                    slot["compared_values"].add(int(compared.group(1)))
        for array in arrays:
            indices = game_out[array]["indices"]
            game_out[array]["indices"] = {
                key: {**value, "masks": sorted(value["masks"]), "compared_values": sorted(value["compared_values"])}
                for key, value in sorted(indices.items(), key=lambda item: int(item[0]))
            }
        report["games"][game] = game_out
    (EXTRACTION / "state-index-usage.json").write_text(json.dumps(report, indent=2) + "\n")
    for game, arrays in report["games"].items():
        print(game, {a: (len(v["indices"]), sum(len(i["writes"]) + len(i["reads"]) for i in v["indices"].values()),
                         len(v["computed_index_references"])) for a, v in arrays.items()})


if __name__ == "__main__":
    main()
