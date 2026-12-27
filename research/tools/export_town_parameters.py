"""Decode the town parameter data that travels with each town map, for both games.

Trailing block (288 bytes after the 3200-byte matrix; Legacy at $8E80 when the town is loaded at $8200):
  +0,+1        entry X, Y                         TOWNDRV 25060: X=PEEK(36480):Y=PEEK(36481)
  +2..+33      actor X[32], $FF = unused          10F $1B88 copies to $178A.. after filling 64 slots with $FF
  +34..+65     actor Y[32]                        ... and to $17CA..; BASIC then sets AH%(n)=VE for each
  +66..        per-type byte table at $8EC2,X     14 bytes in Legacy (stock quality masks; byte 0 goes to SYS6190)
  +80..+83     VE, VD*99, VB*99, V0*99            TOWNDRV 25320 (Blacksilver 313 line 25350 reads them at +86)
  +84          ',' then ten comma-separated names read into B$(0..9) through the DATA pointer (POKE65,212:POKE66,142)
Overlay file (Legacy request 85+2*VC at $B900, Blacksilver 321+2*VC at $A300), decoded from 10F $23FA..$24B6:
  4-byte records  x, y, offset (little endian) until a record whose x has bit 7 set
  a record is active when |x - px| < 4 and |y - py| < 4
  block at offset: map X, map Y, width, then rows of <width> bytes that are SWAPPED with the map rows
  (stride 80) until a byte $FF. $FE instead means another rectangle (x, y, width, rows) follows in the same block.
  The swap is its own inverse, so the same call hides and shows an interior. When the routine is called with a
  non-zero argument it then stores $FF over the block's first row byte, which makes the swap one-shot.
Blacksilver is parsed with the same layout (table 20 bytes, parameters at +86, names from +90); only the
parameter offsets are confirmed by its BASIC, the rest by the parse succeeding on every file.
Writes extraction/town-parameters.json.
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EXTRACTION = ROOT / "extraction"
LAYOUT = {"legacy": {"table": (66, 80), "params": 80, "names": 84, "overlay_id": lambda town: f"{int(town, 16) - 1:X}"},
          # demo copies 121/124 are requested as 26+VC with their parameter file as 27+VC (122/125)
          "blacksilver": {"table": (66, 86), "params": 86, "names": 90,
                          "overlay_id": lambda town: f"{int(town, 16) + (1 if town in ('121', '124') else -1):X}"}}


def parse_overlay(data):
    records, position, first_block = [], 0, len(data)
    # The scan at $2405 only stops on a byte with bit 7 set; in every file the list is followed directly by the
    # first block, so the list is taken to end where the lowest block offset begins.
    while position + 4 <= first_block and data[position] < 0x80:
        offset = data[position + 2] | data[position + 3] << 8
        records.append({"x": data[position], "y": data[position + 1], "block_offset": offset})
        first_block = min(first_block, offset)
        position += 4
    blocks, problems = {}, []
    if position != first_block:
        problems.append(f"trigger list ends at {position}, first block at {first_block}")
    for offset in sorted({r["block_offset"] for r in records}):
        rectangles, cursor, closed = [], offset, False
        while cursor + 3 <= len(data) and not closed:
            x, y, width = data[cursor:cursor + 3]
            cursor, rows, marker = cursor + 3, [], None
            while cursor < len(data) and width:
                row = data[cursor:cursor + width]
                hit = next((i for i, b in enumerate(row) if b in (0xFF, 0xFE)), None)
                if hit is not None:
                    marker, cursor = row[hit], cursor + hit + 1
                    if hit:
                        problems.append(f"block {offset}: marker inside a row")
                    break
                rows.append(row.hex())
                cursor += width
            rectangles.append({"map_x": x, "map_y": y, "width": width, "rows": rows})
            if x + width > 80 or y + len(rows) > 40:
                problems.append(f"block {offset}: rectangle leaves the 80x40 map")
            if marker == 0xFE:
                continue                      # $24DE: step past the marker, another rectangle header follows
            closed = marker == 0xFF
            break
        if not closed:
            problems.append(f"block {offset}: no $FF terminator")
        blocks[str(offset)] = {"rectangles": rectangles}
    return {"triggers": records, "blocks": blocks, "problems": problems}


def main():
    inventory = {(f["game"], f["file_id"]): f for f in json.loads((EXTRACTION / "inventory.json").read_text())["files"]}
    towns = [m for m in json.loads((EXTRACTION / "map-recovery.json").read_text())["maps"] if m["category"] == "town"]
    report = {"schema_version": 1, "layout": __doc__.strip().split("\n", 2)[2], "towns": []}
    for town in towns:
        game, layout = town["game"], LAYOUT[town["game"]]
        tail = (ROOT / town["source_file"]).read_bytes()[3200:]
        xs, ys = [v for v in tail[2:34] if v != 0xFF], [v for v in tail[34:66] if v != 0xFF]
        text = tail[layout["names"]:].split(b"\xff")[0]
        names = text.decode("latin1").split(",")
        checks = {"actor_lists_same_length": len(xs) == len(ys),
                  "actors_inside_80x40": all(x < 80 for x in xs) and all(y < 40 for y in ys),
                  "names_start_with_comma": text[:1] == b",",
                  "padding_is_FF": set(tail[layout["names"] + len(text):]) <= {0xFF}}
        entry = {"game": game, "file_id": town["file_id"], "name": town["name"],
                 "trailing_length": len(tail), "entry": [tail[0], tail[1]], "actors": [[x, y] for x, y in zip(xs, ys)],
                 "type_table_hex": tail[layout["table"][0]:layout["table"][1]].hex(),
                 "VE_actor_hit_points": tail[layout["params"]],
                 "VD_times_99": tail[layout["params"] + 1], "VB_times_99": tail[layout["params"] + 2],
                 "V0_times_99": tail[layout["params"] + 3], "names": names[1:], "checks": checks}
        overlay = inventory.get((game, layout["overlay_id"](town["file_id"])))
        if overlay:
            parsed = parse_overlay((EXTRACTION / "files" / overlay["extracted_file"]).read_bytes())
            entry["overlay_file"] = {"file_id": overlay["file_id"], "source_file": f"extraction/files/{overlay['extracted_file']}",
                                     "size": overlay["size"], **parsed}
        report["towns"].append(entry)
    (EXTRACTION / "town-parameters.json").write_text(json.dumps(report, indent=1) + "\n")
    for game in ("legacy", "blacksilver"):
        rows = [t for t in report["towns"] if t["game"] == game]
        print(game, "towns", len(rows), "all checks pass:", all(all(t["checks"].values()) for t in rows),
              "| overlays parsed:", sum("overlay_file" in t for t in rows),
              "with problems:", [(t["file_id"], t["overlay_file"]["problems"][:1]) for t in rows if t.get("overlay_file", {}).get("problems")],
              "| triggers", sum(len(t["overlay_file"]["triggers"]) for t in rows if "overlay_file" in t),
              "blocks", sum(len(t["overlay_file"]["blocks"]) for t in rows if "overlay_file" in t),
              "| multi-rectangle blocks", sum(len(b["rectangles"]) > 1 for t in rows if "overlay_file" in t for b in t["overlay_file"]["blocks"].values()),
              "| trailing lengths", sorted({t["trailing_length"] for t in rows}))
        bad = [(t["file_id"], [k for k, v in t["checks"].items() if not v]) for t in rows if not all(t["checks"].values())]
        if bad: print("  failed:", bad)


if __name__ == "__main__":
    main()
