"""Bind every media export to the loader and role of its source file.

media-recovery.json was produced before the map matrices and the request map existed, so several
exports render tile matrices as bitmaps, data sheets or sprite frames. This tool does not delete or
re-render anything; it records, per export, what the source file is now known to be.
Reads media-recovery.json, inventory.json and map-recovery.json; writes extraction/media-binding.json.
"""
from __future__ import annotations

import collections
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EXTRACTION = ROOT / "extraction"
PIXEL_KINDS_INVALID_FOR_MAPS = {"sprites", "char_or_bitmap_data", "hires_bitmap", "hires_bitmap_2x", "multicolor_bitmap",
                                "multicolor_bitmap_2x", "hires_data_sheet", "multicolor_data_sheet"}


def main():
    media = json.loads((EXTRACTION / "media-recovery.json").read_text())
    inventory = {(f["game"], f["file_id"]): f for f in json.loads((EXTRACTION / "inventory.json").read_text())["files"]}
    maps = {(m["game"], m["file_id"]): m for m in json.loads((EXTRACTION / "map-recovery.json").read_text())["maps"]}
    map_hashes = {}
    for (game, fid), record in maps.items():
        source = (ROOT / record["source_file"]).read_bytes()
        map_hashes.setdefault(hashlib.sha256(source[:3200]).hexdigest(), (game, fid, record["name"]))
    bindings, tally = [], collections.Counter()
    for export in media["exports"]:
        match = re.match(r"(\w+)/([0-9A-Z.]+)_(.+)\.(png|bin|txt)$", export["path"])
        if not match:
            tally["not a per-file export"] += 1
            continue
        game, fid, kind, _ = match.groups()
        entry = inventory[(game, fid)]
        binding = {"export": export["path"], "kind": kind, "game": game, "file_id": fid,
                   "load_address": entry["load_address"], "size": entry["size"],
                   "basic_requesters": entry.get("basic_requesters", [])}
        if (game, fid) in maps and maps[(game, fid)]["category"] != "overworld-resource" and kind in PIXEL_KINDS_INVALID_FOR_MAPS:
            binding["status"] = "superseded: source is a tile matrix"
            binding["source_role"] = f"{maps[(game, fid)]['category']} map '{maps[(game, fid)]['name']}' ({maps[(game, fid)]['matrix_file']})"
        elif kind in PIXEL_KINDS_INVALID_FOR_MAPS and entry["size"] == 3200 and \
                hashlib.sha256((EXTRACTION / "files" / entry["extracted_file"]).read_bytes()).hexdigest() in map_hashes:
            twin = map_hashes[hashlib.sha256((EXTRACTION / "files" / entry["extracted_file"]).read_bytes()).hexdigest()]
            binding["status"] = "superseded: source is a tile matrix"
            binding["source_role"] = f"byte-identical to the 3200-byte matrix of {twin[0]} {twin[1]} '{twin[2]}'"
        elif kind in ("multicolor_charset", "hires_charset", "hires_font_5pages"):
            binding["status"] = "format decoded by media-recovery; loader recorded here"
        elif kind == "embedded_sprites":
            binding["status"] = "frames exported; sequencing lives in the minigame routines (minigame-machine-code-analysis.json)"
        elif kind.startswith("analysis") or kind.endswith("analysis.asm"):
            binding["status"] = "disassembly listing"
        else:
            binding["status"] = "layout unresolved"
        tally[binding["status"]] += 1
        bindings.append(binding)
    unresolved = sorted({(b["game"], b["file_id"]) for b in bindings if b["status"] == "layout unresolved"})
    report = {
        "schema_version": 1,
        "method": "Join of media-recovery.json exports with inventory.json (classification, BASIC requesters) and map-recovery.json. No pixels were re-rendered.",
        "summary": dict(tally),
        "superseded_sources": sorted({f"{b['game']}/{b['file_id']}" for b in bindings if b["status"].startswith("superseded")}),
        "layout_unresolved_sources": [
            {"game": g, "file_id": f, "load_address": inventory[(g, f)]["load_address"], "size": inventory[(g, f)]["size"],
             "basic_requesters": inventory[(g, f)].get("basic_requesters", [])} for g, f in unresolved],
        "consequences": [
            "The 'sprite_frames' group in media-recovery.json (64-byte frames in 3488/3200-byte blocks at 7E00/7000) is the town, temple and Legacy outdoor map matrices read as sprite data. Those sheets hold no sprites, so there are no animations to reconstruct from them.",
            "The three 'full_screen_bitmaps' are the Blacksilver overworld matrices 133/307/30D read as 8192-byte bitmaps.",
            "The 'char_or_bitmap_data' sheets are the castle, fortress, citadel and labyrinth matrices.",
            "Sprites that are proven so far: the overworld encounter sprites (tools/export_overworld_sprites.py) and the frames embedded in the minigame binaries.",
        ],
        "bindings": bindings,
    }
    (EXTRACTION / "media-binding.json").write_text(json.dumps(report, indent=2) + "\n")
    print(report["summary"])
    print("unresolved:", [(u["game"][0], u["file_id"], u["load_address"], u["size"], u["basic_requesters"][:2]) for u in report["layout_unresolved_sources"]])


if __name__ == "__main__":
    main()
