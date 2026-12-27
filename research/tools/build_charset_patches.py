"""Bind memory-to-memory copies in BASIC that patch the live character set to their source files.

Both games keep the active multicolour character set in a 1730-byte buffer at $0A00..$10C1 (216 glyphs
of 8 bytes from $0A00, then two colour bytes). Scene programs load extra files elsewhere and copy
pieces of them into that buffer with SYS49245,from,to,dest (copy [from,to) to dest) or exchange them
with SYS49278. This tool lists every such statement and resolves the source range to the file that the
same program loads over it. Writes extraction/charset-patches.json.
"""
from __future__ import annotations

import json
import re

from build_file_request_map import EXTRACTION, programs

BUFFER_START, BUFFER_END = 0x0A00, 0x10C2
CALLS = {"49245": "copy", "49278": "exchange"}


def main():
    inventory = json.loads((EXTRACTION / "inventory.json").read_text())["files"]
    request_map = json.loads((EXTRACTION / "file-request-map.json").read_text())["games"]
    unbound = {(u["game"], u["file_id"]) for u in json.loads((EXTRACTION / "media-binding.json").read_text())["layout_unresolved_sources"]}
    report = {"schema_version": 1, "buffer": "0A00..10C1: glyph n at 0A00 + 8*n (n 0..215), colour bytes at 10C0, 10C1",
              "method": __doc__.strip().split("\n", 2)[2].strip(), "games": {}}
    for game in ("legacy", "blacksilver"):
        sizes = {f["file_id"]: (int(f["load_address"], 16), f["size"]) for f in inventory if f["game"] == game}
        basic = {f["file_id"] for f in inventory if f["game"] == game and f["classification"] == "basic-program"}
        loads = {}                                     # program -> [(start, end, file_id)]
        for request in request_map[game]["requests"]:
            for fid in request["resolved_ids"]:
                if fid in basic:                      # a LOADed program replaces the caller; it is not patch data
                    continue
                start = int(request["explicit_load_address"], 16) if request["explicit_load_address"] else sizes[fid][0]
                loads.setdefault(request["program"], []).append((start, start + sizes[fid][1], fid))
        patches = []
        for program, lines in programs(game):
            for number, source in lines:
                for call, a, b, c in re.findall(r"SYS(49245|49278),([0-9A-F]{4}),([0-9A-F]{4}),([0-9A-F]{4})", source):
                    start, end, dest = int(a, 16), int(b, 16), int(c, 16)
                    length = end - start
                    into = BUFFER_START <= dest < BUFFER_END
                    out_of = BUFFER_START <= start < BUFFER_END
                    if not (into or out_of) or length <= 0:
                        continue
                    other = (start, end) if into else (dest, dest + length)
                    sources = sorted({fid for s, e, fid in loads.get(program, []) if s <= other[0] and other[1] <= e})
                    buffer_at = dest if into else start
                    patches.append({
                        "program": program, "line": number, "operation": CALLS[call],
                        "direction": "into buffer" if into else "out of buffer",
                        "buffer_range": f"{buffer_at:04X}..{buffer_at + length - 1:04X}",
                        "glyphs": [(buffer_at - BUFFER_START) // 8, (buffer_at + length - 1 - BUFFER_START) // 8],
                        "glyph_aligned": (buffer_at - BUFFER_START) % 8 == 0,
                        "other_range": f"{other[0]:04X}..{other[1] - 1:04X}",
                        "other_range_files_loaded_by_this_program": sources,
                    })
        # Only a single candidate file counts as a binding; the demo loads several files over the same range.
        bound = sorted({p["other_range_files_loaded_by_this_program"][0] for p in patches
                        if len(p["other_range_files_loaded_by_this_program"]) == 1
                        and (game, p["other_range_files_loaded_by_this_program"][0]) in unbound})
        report["games"][game] = {"statements": len(patches),
                                 "with_source_file": sum(bool(p["other_range_files_loaded_by_this_program"]) for p in patches),
                                 "previously_unbound_sources_now_bound": bound, "patches": patches}
        print(game, "statements", len(patches), "with a source file", report["games"][game]["with_source_file"], "newly bound", bound)
    (EXTRACTION / "charset-patches.json").write_text(json.dumps(report, indent=1) + "\n")


if __name__ == "__main__":
    main()
