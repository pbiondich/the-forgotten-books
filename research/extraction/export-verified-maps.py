#!/usr/bin/env python3
"""Export byte-proven C64 map matrices without applying XMF conversions."""
from pathlib import Path
import hashlib
import json

ROOT = Path(__file__).resolve().parents[1]
EXTRACTION = ROOT / "extraction"
OUT = EXTRACTION / "maps"
INVENTORY = json.loads((EXTRACTION / "inventory.json").read_text())
FILES = {(f["game"], f["file_id"]): f for f in INVENTORY["files"]}

LEGACY_TOWNS = ["156", "158", "15A", "15C", "15E", "160", "162", "164", "166", "168", "16A", "16C"]
BLACKSILVER_TOWNS = ["121", "124"] + [f"{n:X}" for n in range(0x316, 0x335, 2)]
BLACKSILVER_TEMPLES = ["405", "406", "407"]
BLACKSILVER_LARGE = ["127", "21A", "21D", "220", "223", "226"]
BLACKSILVER_REGIONS = ["133", "307", "30D", "11D", "417"]

# Town names: cartridge name tables give the order, XMF best-match gives the same assignment.
# Legacy file 112 stores the twelve names in reverse order of VC; town map = request 86+2*VC.
LEGACY_TOWN_NAMES = [
    "Isle City", "Cobbleton", "Alanville", "Grand Ledge", "Big Rapids", "Thornberry",
    "Mazelton", "Thompson Crossing", "Merchant Square", "Laingsburg", "Holy Point", "Eagle Hollow",
]
# Blacksilver files 30A/310 store the sixteen names in VC order; town map = request 322+2*VC.
BLACKSILVER_TOWN_NAMES = [
    "Riverbend", "Appia", "Iron Forge", "Clissold Creek", "Tumanis", "Glen Lake", "Crystal Summit",
    "Ridgeport", "Beaverton", "Bad Axe", "Ironwood", "Murkwater", "Ratville", "Thorton Hollow",
    "Beggar's Cove", "Lost Crag",
]

LEGACY_NAMES = {
    **{f"{0x156 + 2 * vc:X}": name for vc, name in enumerate(LEGACY_TOWN_NAMES)},
    "124": "Isle City Castle Ground",
    "126": "Isle City Castle Upper",
    "128": "Fortress Ground",
    "12A": "Fortress Upper",
}
BLACKSILVER_NAMES = {
    **{f"{0x316 + 2 * vc:X}": name for vc, name in enumerate(BLACKSILVER_TOWN_NAMES)},
    "121": "Ridgeport (demo side-1 copy of 324)",
    "124": "Ironwood (demo side-1 copy of 32A)",
    "405": "Eagle Temple",
    "406": "Hawk Temple",
    "407": "Owl Temple",
    "21A": "Castle",
    "21D": "Citadel 1",
    "223": "Citadel 2",
    "127": "Citadel 2",
    "220": "Labyrinth 1",
    "226": "Labyrinth 2",
    "133": "Thalen1 Overworld Earlier Revision",
    "307": "Thalen1 Overworld",
    "30D": "Maelbane2 Overworld",
    "11D": "Galactic Archives Graphics Resource 11D (demo side-1 copy)",
    "417": "Galactic Archives Graphics Resource 417",
}


# Legacy outdoor maps. The renderer (file 10D, 2CC9..2CF2 and 2D56..2D84) addresses a fixed
# 64x64 macro-tile window at E000..EFFF. BASIC loads decimal file 79+ST%(12) (cartridge ID
# 14F/150/151) at E000; the two short files are preceded by SYS49248,E000,F000,0 (zero fill).
LEGACY_OVERWORLD_BASE = 0xE000
LEGACY_OVERWORLD_STRIDE = 64
LEGACY_OVERWORLD_ROWS = 64
LEGACY_OVERWORLD = {
    "14F": {
        "name": "Tarmalon Overworld",
        "decimal_request": 79,
        "world_state": 0,
        "xmf": "Tarmalon.xmf",
        "loaders": [
            "116 (intro) 4040: SYS49248,E000,F000,0:SYS49272,2:N= 79+ST%(12):SYS49185,N,$E000",
            "14E (OUTDRV) 28003/29000: ST%(12)=0:S=0 ... SYS49272,2:SYS49185,79+S,$E000",
        ],
    },
    "150": {
        "name": "Three Sisters Overworld",
        "decimal_request": 80,
        "world_state": 1,
        "xmf": "ThreeSisters.xmf",
        "loaders": [
            "13A (MUSDRV) 4422/4423: XP=164:YP=98:ST%(12)=1 / SYS49248,E000,F000,0:SYS49272,2:SYS49185,80,$E000",
            "116 (intro) 4040: SYS49248,E000,F000,0:SYS49272,2:N= 79+ST%(12):SYS49185,N,$E000",
        ],
    },
    "151": {
        "name": "Flight Overworld",
        "decimal_request": 81,
        "world_state": 2,
        "xmf": "Flight.xmf",
        "loaders": [
            "14E (OUTDRV) 30470/29000: ST%(12)=2:SYS49248,E000,F000,0:S=2:GOSUB29000 -> SYS49272,2:SYS49185,79+S,$E000",
            "116 (intro) 4040: SYS49248,E000,F000,0:SYS49272,2:N= 79+ST%(12):SYS49185,N,$E000",
        ],
    },
}
LEGACY_EXPANSION_TABLE = "10B"


def spec(game, ids, category, width, height, offset=0):
    return [(game, fid, category, width, height, offset) for fid in ids]


# Decimal dimensions are proven by BASIC row strides and exact byte counts.
SPECS = []
SPECS += spec("legacy", LEGACY_TOWNS, "town", 80, 40)
SPECS += spec("legacy", ["124", "126"], "castle", 90, 91)
SPECS += spec("legacy", ["128", "12A"], "fortress", 112, 73)
SPECS += spec("blacksilver", BLACKSILVER_TOWNS, "town", 80, 40)
SPECS += spec("blacksilver", BLACKSILVER_TEMPLES, "temple", 80, 40)
SPECS += spec("blacksilver", BLACKSILVER_LARGE, "castle-citadel-labyrinth", 106, 96)
SPECS += spec("blacksilver", ["133", "307", "30D"], "overworld-region", 95, 86)
SPECS += spec("blacksilver", ["11D", "417"], "overworld-resource", 96, 64, 4096)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def name_for(game, fid, category):
    if game == "legacy":
        return LEGACY_NAMES.get(fid, f"Legacy {category} {fid}")
    return BLACKSILVER_NAMES.get(fid, f"Blacksilver {category} {fid}")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.iterdir():
        if old.is_file() and old.suffix in (".bin", ".json"):
            old.unlink()

    maps = []
    for game, fid, category, width, height, offset in SPECS:
        source = FILES[(game, fid)]
        source_rel = f"extraction/files/{source['extracted_file']}"
        raw = (ROOT / source_rel).read_bytes()
        assert len(raw) == source["size"]
        assert sha(raw) == source["sha256"]
        size = width * height
        assert offset + size <= len(raw), (game, fid, offset, size, len(raw))
        matrix = raw[offset:offset + size]
        trailing = len(raw) - offset - size
        stem = f"{game}_{fid}_{category}"
        bin_rel = f"maps/{stem}.bin"
        meta_rel = f"maps/{stem}.json"
        (OUT / f"{stem}.bin").write_bytes(matrix)
        name = name_for(game, fid, category)
        record = {
            "game": game,
            "file_id": fid,
            "name": name,
            "name_status": "verified" if fid in (LEGACY_NAMES if game == "legacy" else BLACKSILVER_NAMES) else "file-id-only",
            "category": category,
            "width": width,
            "height": height,
            "tile_count": size,
            "tile_encoding": "one unsigned byte per tile, row-major, no tile-value conversion",
            "source_file": source_rel,
            "source_load_address": source["load_address"],
            "source_size": len(raw),
            "source_sha256": sha(raw),
            "map_offset": offset,
            "map_length": size,
            "trailing_bytes": trailing,
            "matrix_file": bin_rel,
            "matrix_sha256": sha(matrix),
            "transformation": "none; exact source-byte slice",
            "xmf_conversion_applied": False,
        }
        if game == "blacksilver" and fid in ("133", "307", "30D"):
            record["rendered_width"] = 190
            record["rendered_height"] = 172
            record["trailing_purpose"] = "22 zero padding bytes after the 95x86 macro-tile matrix"
            record["tile_transformation"] = "Each source byte selects four bytes at A000 + 4*tile, emitted as a 2x2 block; source row stride 95 and row limit 86"
        if game == "blacksilver" and fid in ("11D", "417"):
            record["name_status"] = "role from loader; payload layout unverified"
            record["loader_evidence"] = {
                "11D": "requested as 29 by the demo (program 11B line 9000: SYSVA,28:SYSVA,29), with 11C",
                "417": "requested as 423 by the Galactic Archives driver (program 415 line 30010: SYS49185,422:SYS49185,423), with 416",
            }[fid]
            record["category_note"] = "the 'overworld-resource' category and file name are historical; no overworld program requests this file"
            record["prefix"] = {"offset": 0, "length": 4096, "purpose": "two 2048-byte graphics/font buffers; 942 byte differences between them"}
            record["payload_geometry"] = "96x64 byte matrix at offset 4096; contents are graphics/lookup data, not a verified tile map"
            record["trailing_purpose"] = "none; 6144-byte payload exported verbatim for graphics analysis"
        if game == "legacy" and category == "town":
            record["trailing_purpose"] = "town warp destinations, roof overlays, and NPC spawn parameters; not fully decoded"
        elif game == "blacksilver" and category == "town":
            record["trailing_purpose"] = "town parameters loaded at A300; not fully decoded"
        elif game == "legacy" and category in ("castle", "fortress"):
            record["trailing_purpose"] = "delimiter/parameters; not map tiles"
        (OUT / f"{stem}.json").write_text(json.dumps(record, indent=2) + "\n")
        maps.append(record)

    window = LEGACY_OVERWORLD_STRIDE * LEGACY_OVERWORLD_ROWS
    table_source = FILES[("legacy", LEGACY_EXPANSION_TABLE)]
    table_rel = f"extraction/files/{table_source['extracted_file']}"
    table_raw = (ROOT / table_rel).read_bytes()
    assert sha(table_raw) == table_source["sha256"] and len(table_raw) % 4 == 0
    table_entries = len(table_raw) // 4
    for fid, info in LEGACY_OVERWORLD.items():
        source = FILES[("legacy", fid)]
        source_rel = f"extraction/files/{source['extracted_file']}"
        raw = (ROOT / source_rel).read_bytes()
        assert len(raw) == source["size"] and sha(raw) == source["sha256"]
        assert int(source["load_address"], 16) == 0x7000 and len(raw) <= window
        assert int(source["file_id"], 16) == 0x100 + info["decimal_request"]
        assert max(raw) < table_entries, (fid, max(raw), table_entries)
        fill = window - len(raw)
        matrix = raw + bytes(fill)
        populated_rows = -(-len(raw) // LEGACY_OVERWORLD_STRIDE)
        stem = f"legacy_{fid}_overworld"
        (OUT / f"{stem}.bin").write_bytes(matrix)
        record = {
            "game": "legacy",
            "file_id": fid,
            "name": info["name"],
            "name_status": f"xle-label; matrix identity verified against {info['xmf']}",
            "category": "overworld",
            "width": LEGACY_OVERWORLD_STRIDE,
            "height": LEGACY_OVERWORLD_ROWS,
            "tile_count": window,
            "tile_encoding": "one unsigned byte per macro tile, row-major, stride 64, no tile-value conversion",
            "source_file": source_rel,
            "source_load_address": source["load_address"],
            "source_size": len(raw),
            "source_sha256": sha(raw),
            "map_offset": 0,
            "map_length": len(raw),
            "trailing_bytes": 0,
            "matrix_file": f"maps/{stem}.bin",
            "matrix_sha256": sha(matrix),
            "transformation": (
                "none; exact source-byte slice" if fill == 0 else
                f"source bytes verbatim at offset 0, then {fill} zero bytes: BASIC zero-fills E000..EFFF "
                "(SYS49248,E000,F000,0) immediately before loading this short file at E000"
            ),
            "xmf_conversion_applied": False,
            "decimal_request": info["decimal_request"],
            "world_state": f"ST%(12)={info['world_state']}",
            "runtime_load_address": f"{LEGACY_OVERWORLD_BASE:04X}",
            "runtime_window": f"{LEGACY_OVERWORLD_BASE:04X}..{LEGACY_OVERWORLD_BASE + window - 1:04X}",
            "loader_lines": info["loaders"],
            "populated_rows": populated_rows,
            "zero_fill_bytes": fill,
            "rendered_width": 2 * LEGACY_OVERWORLD_STRIDE,
            "rendered_height": 2 * LEGACY_OVERWORLD_ROWS,
            "tile_transformation": (
                "Each source byte t selects four bytes at A000 + 4*t, emitted as a 2x2 block in the order "
                "top-left, top-right, bottom-left, bottom-right. The table is file 10B, loaded at A000 by "
                "boot program 104 line 25050 (SYSS,11,$A000)"
            ),
            "expansion_table_file": table_rel,
            "coordinate_origin": (
                "BASIC XP/YP are display-tile coordinates offset by 64. The SYS11303 map peek reads "
                "E000 + 64*((Y-64)>>1) + ((X-64)>>1) for even Y. The renderer works from XP+1 and YP+1 (STX/INX/TXA): "
                "its pointer is D6DA + 64*((YP+1)>>1) + ((XP+1)>>1), and screen cell (column c, row r) of the 23x17 "
                "viewport shows display tile (XP-75+c, YP-71+r), so the player's tile (XP-64, YP-64) is cell (11, 7)"
            ),
            "outside_window_tile": "display code 0x25 is substituted for every cell outside the 64x64 window",
        }
        (OUT / f"{stem}.json").write_text(json.dumps(record, indent=2) + "\n")
        maps.append(record)

    # Exact duplicates are retained as source instances and also indexed here.
    by_hash = {}
    for record in maps:
        by_hash.setdefault(record["matrix_sha256"], []).append(record["file_id"])
    duplicate_groups = [ids for ids in by_hash.values() if len(ids) > 1]
    revision_pairs = []
    for left, right, offset in [("133", "307", 0), ("11D", "417", 2048)]:
        a = next(m for m in maps if m["game"] == "blacksilver" and m["file_id"] == left)
        b = next(m for m in maps if m["game"] == "blacksilver" and m["file_id"] == right)
        ba = (OUT / Path(a["matrix_file"]).name).read_bytes()
        bb = (OUT / Path(b["matrix_file"]).name).read_bytes()
        differences = [i for i, (x, y) in enumerate(zip(ba, bb)) if x != y]
        revision_pairs.append({"earlier_file_id": left, "later_file_id": right, "different_map_bytes": len(differences), "difference_offsets": differences})

    report = {
        "schema_version": 1,
        "source_cartridge": INVENTORY["source"],
        "source_cartridge_sha256": INVENTORY["source_sha256"],
        "method": "Direct byte slicing after BASIC load-address/file-ID analysis and 6502 renderer disassembly. XMF files were not used as authoritative sources and no XMF tile conversion was applied.",
        "counts": {
            "exported_source_instances": len(maps),
            "recovered_map_instances": sum(m["category"] != "overworld-resource" for m in maps),
            "graphics_resource_payloads": sum(m["category"] == "overworld-resource" for m in maps),
            "legacy_source_instances": sum(m["game"] == "legacy" for m in maps),
            "blacksilver_source_instances": sum(m["game"] == "blacksilver" for m in maps),
            "legacy_map_instances": sum(m["game"] == "legacy" and m["category"] != "overworld-resource" for m in maps),
            "blacksilver_map_instances": sum(m["game"] == "blacksilver" and m["category"] != "overworld-resource" for m in maps),
            "unique_matrix_hashes": len(by_hash),
            "exact_duplicate_groups": len(duplicate_groups),
        },
        "tile_encoding": {
            "towns_temples_castles_fortresses_dungeons_regions": "uint8[row][column], row-major, stride equals width; exported bytes are verbatim",
            "legacy_overworld": "64x64 uint8 macro-tile matrix at E000..EFFF (files 14F/150/151 loaded at E000; short files zero-filled). The renderer's pointer D6DA + 64*((YP+1)>>1) + ((XP+1)>>1) is the same window seen through the coordinate bias: D6DA + 64*36 + 38 = E000. Each source byte indexes a four-byte entry at A000 + 4*tile (file 10B), emitted as a 2x2 block; expanded map 128x128 display tiles",
            "blacksilver_overworld_regions": "95x86 uint8 macro-tile matrix followed by 22 zero bytes; sliding 13x9 source window expanded through A000 + 4*tile to 26x18 display tiles; full rendered map 190x172",
            "blacksilver_font_graphics_resources": "11D/417: two 2048-byte graphics buffers followed by a 6144-byte payload at offset 4096 (96x64 byte geometry); payload is not a verified tile map",
        },
        "dimension_proofs": [
            {"game": "legacy", "category": "town", "calculation": "80 * 40 = 3200; town files begin at load address 7000 and contain 3200 floor bytes followed by parameters"},
            {"game": "legacy", "category": "castle", "calculation": "90 * 91 = 8190; BASIC VE=90 row stride; 8191-byte files leave one trailing byte"},
            {"game": "legacy", "category": "fortress", "calculation": "112 * 73 = 8176; BASIC VE=112 row stride; 8191-byte files leave 15 trailing bytes"},
            {"game": "legacy", "category": "overworld", "calculation": "64 * 64 = 4096; file 14F is exactly 4096 bytes. Renderer 2D56..2D77 shows a cell only when column+XP+1 is in [4C,CC) and row-counter+YP+1 is in [49,C9): 128x128 display tiles = macro columns 38..101 and rows 36..99 relative to D6DA, i.e. exactly E000..EFFF. Files 150 (1723 bytes, 27 rows) and 151 (702 bytes, 11 rows) occupy the top of the same zero-filled window"},
            {"game": "blacksilver", "category": "town/temple", "calculation": "80 * 40 = 3200; town files leave 288 parameter bytes, temple files contain exactly 3200"},
            {"game": "blacksilver", "category": "castle-citadel-labyrinth", "calculation": "106 * 96 = 10176; exact file size at load address 6400"},
            {"game": "blacksilver", "category": "overworld-region", "calculation": "95 * 86 = 8170; renderer uses row stride 0x5F and row limit 0x56; each 8192-byte file ends with 22 zero padding bytes"},
            {"game": "blacksilver", "category": "overworld-font-graphics-resource", "calculation": "10240 = 2048 + 2048 + 6144; map-shaped 128x64 interpretation at offset 2048 was rejected because the renderer proves 95x86 and the final 6144 bytes are graphics/lookup data"},
        ],
        "code_proofs": [
            {"file": "extraction/map-analysis/legacy_10D_2C00.asm.txt", "routine": "L2DAD and source-pointer setup", "evidence": "source pointer is D6DA + 64*(Y/2) + X/2; source byte is shifted left twice, then four bytes are copied from A000-based table into 2C32..2C35; callers place all four output tiles"},
            {"game": "legacy", "file": "extraction/files/legacy/016_10D_2C00.bin", "routine": "2D56..2D84 visibility test and 33B1..33EE map peek (SYS11303,X,Y)", "evidence": "2D56 replaces the tile with display code 25 unless column+XP+1 is in [4C,CC) and row+YP+1 is in [49,C9); with the D6DA base this bounds the matrix to E000..EFFF (D6DA + 64*36 + 38 = E000). The peek routine reads D7E0 + 32*Y + X/2, which is E000 for X=Y=64. No routine in 10D stores into the matrix"},
            {"game": "legacy", "file": "extraction/files/legacy/004_101_A403.bin", "routine": "A9EC (SYS49185,N[,$HHHH]) and A90F/C5E0/C607 (SYS49248 fill, SYS49245 copy)", "evidence": "A9EC parses a byte file number N and, when a comma follows, a four-digit hex load address stored in C3/C4 with secondary address 0; otherwise the file's own address is used. SYS49248,E000,F000,0 stores 0 into E000..EFFF"},
            {"game": "legacy", "file": "extraction/legacy-basic-analysis.json", "routine": "program 116 line 4040; program 14E (OUTDRV) lines 28003, 29000, 30470; program 13A (MUSDRV) line 4423; program 104 lines 25050, 25080", "evidence": "the outdoor matrix is file 79+ST%(12) loaded at E000 (cartridge IDs 14F, 150, 151 = 0x100 + decimal request, default load address 7000). Boot program 104 loads file 11 (ID 10B) at A000 as the 2x2 expansion table and file 13 (ID 10D) as the renderer. OUTDRV 30110 loads file 121 (ID 179) at 86C0, which is not map data"},
            {"game": "blacksilver", "file": "/Users/paul/Downloads/Legacy+Legend-Saxxon_extracted/basic_source/program_008_off_048000_load_3401.txt", "routine": "BASIC 31002..31015", "evidence": "Blacksilver overworld driver (file 303, load 3401): copies 4000..6000 to D000..F000 and selects resource 307 or 315 according to world state. This program is not Legacy's OUTDRV (Legacy 14E, load 3C01)"},
            {"file": "extraction/disassembly/blacksilver_10D_2900.asm.txt", "routine": "L29EB/L2A47/L2AAB", "evidence": "source row stride is 0x5F (95), row limit 0x56 (86), window 0x0D by 0x09; L2AAB doubles the source byte twice and copies four bytes from A000 + 4*tile into two output rows"},
            {"file": "/Users/paul/Downloads/Legacy+Legend-Saxxon_extracted/basic_source/program_007_off_04459A_load_3C01.txt", "routine": "BASIC 25810", "evidence": "VE=90 for castle and VE=112 for fortress; row POKE arithmetic is 28672 + row*VE + column"},
            {"file": "/Users/paul/Downloads/Legacy+Legend-Saxxon_extracted/basic_source/program_011_off_058000_load_3401.txt", "routine": "BASIC 25100", "evidence": "castle/citadel/labyrinth map file selected by VC and loaded at 6400; VC selects Castle, Citadel, Labyrinth"},
            {"file": "/Users/paul/Downloads/Legacy+Legend-Saxxon_extracted/basic_source/program_012_off_05C000_load_3401.txt", "routine": "BASIC 25300", "evidence": "temple file 404+VC loaded at 7E00; VC=1 Eagle, VC=2 Hawk, VC=3 Owl"},
        ],
        "maps": maps,
        "xmf_identity_checks": [
            {"file_id": "307", "xmf": "Thalen1.xmf", "result": "250/250 source byte values each map to exactly one 2x2 XMF block; verified identity"},
            {"file_id": "30D", "xmf": "Maelbane2.xmf", "result": "242/242 source byte values each map to exactly one 2x2 XMF block; verified identity"},
            {"file_id": "133", "xmf": "Thalen1.xmf", "result": "203/250 source byte values have deterministic 2x2 block mappings; 75 source bytes differ from 307, identifying an earlier Thalen revision"},
            {"game": "legacy", "file_id": "14F", "xmf": "Tarmalon.xmf", "result": "XMF is 128x128; 237/237 source byte values each map to exactly one 2x2 XMF block across all 4096 cells; verified identity"},
            {"game": "legacy", "file_id": "150", "xmf": "ThreeSisters.xmf", "result": "XMF is 128x54; 178/178 source byte values each map to exactly one 2x2 XMF block across 27 macro rows (1723 file bytes plus 5 zero-fill bytes); verified identity"},
            {"game": "legacy", "file_id": "151", "xmf": "Flight.xmf", "result": "XMF is 128x24; 106/106 source byte values each map to exactly one 2x2 XMF block across 12 macro rows (702 file bytes plus 66 zero-fill bytes); verified identity"},
            {"game": "legacy", "file_id": "10B", "xmf": "Tarmalon.xmf + ThreeSisters.xmf + Flight.xmf", "result": "249 four-byte entries; the three maps exercise 247 of them. The XMF 2x2 blocks agree with the table entries under one one-to-one Xle-tile to C64-display-code substitution (128 pairs, Xle 0 = code 25) for 245 entries; entries 1 and 248 hold codes 26 and B6 where Xle reuses tiles 0 and 212. No conflicts between the three maps"}
        ],
        "exact_duplicate_groups": duplicate_groups,
        "revision_comparisons": revision_pairs,
        "town_name_evidence": {
            "legacy": "File 112 holds the twelve town names back to back, last VC first (EAGLE HOLLOW ... ISLE CITY); TOWNDRV 25300 loads request 86+2*VC, so VC 0..11 = files 156..16C. Independently, each town matrix has one clear best match among the twelve 80x40 Xle town maps (202..633 differing cells against 1804..1956 for the runner-up) and the two orders agree for all twelve",
            "blacksilver": "Files 30A and 310 hold the sixteen town names in VC order (RIVERBEND ... LOST CRAG) followed by EAGLE, HAWK, OWL; the town driver (313 line 25300) loads request 322+2*VC, so VC 0..15 = files 316..334. Each town matrix has one clear best match among the Xle town maps (258..651 differing cells against 2108..2319) and the two orders agree for all sixteen. 121 and 124 are byte-identical side-1 copies requested by the demo (11B lines 3110..3140, VC=7 and 10)",
            "demo_copies": "Blacksilver 133 (request 51, demo line 6004 at 6000), 127 (request 39, demo line 3610 at 6400) and 11D (request 29) are likewise the demo's side-1 files; 133 differs from 307 in 75 bytes",
            "limits": "The Xle comparison is a best-match, not an identity: Xle town maps do not reproduce the C64 bytes one-to-one. Name spellings are the cartridge's",
        },
        "legacy_overworld_expansion_table": {
            "file_id": LEGACY_EXPANSION_TABLE,
            "source_file": table_rel,
            "source_sha256": sha(table_raw),
            "entries": table_entries,
            "entry_layout": "four display-tile codes per macro tile: top-left, top-right, bottom-left, bottom-right",
            "file_load_address": table_source["load_address"],
            "runtime_address": "A000 (RAM under BASIC ROM; renderer reads it with $01=$34)",
            "loader": "program 104 line 25050: SYSS,11,$A000 with S=49185",
            "note": "data table, not code; the existing 10B disassembly listings are not meaningful",
        },
        "resolved": [
            {
                "game": "legacy",
                "map": "Tarmalon overworld",
                "resolution": "Exported as maps/legacy_14F_overworld.bin: cartridge file 14F (decimal request 79), 4096 bytes, 64x64 macro tiles, loaded at E000. The companion outdoor maps selected by the same loader line, 150 (Three Sisters, ST%(12)=1) and 151 (Flight, ST%(12)=2), are exported as well",
                "superseded_claims": [
                    "The staging sequence 'SYS49185,304 / copy 4000..6000 to D000..F000 / 307 at 5568 / 315 at 6000' belongs to program_008 (load 3401), which is the Blacksilver overworld driver (Blacksilver file 303), not Legacy's OUTDRV (file 14E, load 3C01, program_010). Legacy OUTDRV has no lines 31002..31015",
                    "Decimal 304/307/315 were converted to hex 130/133/13B and looked up in the Legacy directory. Legacy IDs are 0x100 + decimal request, so Legacy 133 is request 51 (celebration data loaded by CELDRV line 105 and copied out of 5568..6000 by lines 230..234) and 13B is request 59 (MUSDRV line 30003, loaded at 6000); neither is overworld data. The 'request 304 -> absent ID 130 -> BCS A158 hang' path is never taken by Legacy",
                    "The matrix is not 128 rows of 64 at D6DA (8192 bytes, 256x256 expanded). The comparisons with 49 and C9 at 2D6D..2D75 bound display rows, giving 64 macro rows; the matrix is 64x64 at E000..EFFF (4096 bytes, 128x128 expanded). No bytes at 4000..56DA are involved",
                ],
                "retracted": "An earlier version of this record reported two renderer fenceposts (YP=71 showing DFC0..DFFF, XP=75 wrapping a row). That came from reading the parity and base from XP/YP instead of XP+1/YP+1. Running the routine itself (tools/emulate_overworld_renderer.py, 561 frames including both full axis sweeps) shows every cell is either the correct matrix byte or the void tile; nothing outside E000..EFFF is drawn. SYS11303 still adds 32 columns for odd Y, and its only BASIC caller passes even coordinates",
                "not_used": "Tarmalon.xmf was used only for the after-the-fact identity check; 133 and 13B were not concatenated or exported; no cartridge-wide scan was run",
                "not_checked": "The original-disk image (.reference/original-legacy GAME.D64) stores everything in one packed IFFL file, so the cartridge bytes were not compared against it. The cartridge loader's decimal-to-ID mapping was taken from the recovered directory and corroborated by load addresses and content (79/80/81 -> 14F/150/151 at 7000, 11 -> 10B, 83 -> 153), not re-traced in bank 1",
            },
        ],
        "unresolved": [
            {
                "scope": "Blacksilver 11D/417 payload layout",
                "status": "all town names and the loaders of 11D/417 are now established (see town_name_evidence and the two records); the internal layout of the 10240-byte Archives resource (two 2048-byte buffers plus 6144 bytes) is still not decoded",
            },
            {
                "scope": "Tile semantics and the castle/fortress trailers",
                "status": "town trailing blocks and the roof/interior swap files are decoded for both games in extraction/town-parameters.json (tools/export_town_parameters.py). Still undecoded: what each tile value means, the per-type table bytes beyond the Legacy stock masks, the one-byte and 15-byte castle/fortress trailers, and any warp table (none was found in the town data)",
            },
        ],
    }
    (EXTRACTION / "map-recovery.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report["counts"], indent=2))
    print("Wrote", EXTRACTION / "map-recovery.json")
    print("Duplicate groups:", duplicate_groups)
    print("Revision comparisons:", [{k: v for k, v in p.items() if k != "difference_offsets"} for p in revision_pairs])


if __name__ == "__main__":
    main()
