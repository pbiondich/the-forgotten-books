"""Export the overworld encounter sprites exactly as the overworld API composes them.

Format proven by Legacy 10D $330C..$33A7 and Blacksilver 10D $2F1B..$2FB8 (same code, other addresses):
  file loaded at $86C0:  3 overlay frames of 64 bytes ($86C0..$877F), then 36-byte records from $8780
  record bytes 0..33     17 rows of 2 bytes, copied to bytes 1..2 of sprite rows 4..20 (16x17 hires shape)
  record byte 34         low nibble -> $D028 (sprite 1 colour), high nibble -> $D029 (sprite 2 colour)
  record byte 35         overlay frame number k: bytes 3..62 of $86C0+64*k are copied to sprite 2
  sprite 2 sits one pixel right and one pixel down of sprite 1; BASIC sets $D01C=0 (hires sprites)
Reads extraction/inventory.json and extraction/files; writes PNG sheets and JSON beside the media exports.
"""
from __future__ import annotations

import json
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EXTRACTION = ROOT / "extraction"
PALETTE = [(0, 0, 0), (255, 255, 255), (136, 0, 0), (170, 255, 238), (204, 68, 204), (0, 204, 85), (0, 0, 170),
           (238, 238, 119), (221, 136, 85), (102, 68, 0), (255, 119, 119), (51, 51, 51), (119, 119, 119),
           (170, 255, 102), (0, 136, 255), (187, 187, 187)]
BACKDROP = (64, 64, 64)
CELL_W, CELL_H, COLUMNS, SCALE = 26, 23, 8, 3


def write_png(path, width, height, rgb):
    def chunk(kind, body):
        return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body) & 0xFFFFFFFF)
    rows = b"".join(b"\0" + bytes(rgb[y * width * 3:(y + 1) * width * 3]) for y in range(height))
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
                     + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b""))


def sprite_bits(frame):
    """24x21 booleans from 63 sprite bytes."""
    return [[bool(frame[row * 3 + col // 8] >> (7 - col % 8) & 1) for col in range(24)] for row in range(21)]


def compose(data, record):
    shape = bytearray(63)
    for row in range(17):
        shape[(row + 4) * 3 + 1] = record[row * 2]
        shape[(row + 4) * 3 + 2] = record[row * 2 + 1]
    front, colour_front, colour_back, overlay = sprite_bits(shape), record[34] & 15, record[34] >> 4, record[35]
    back = None
    if overlay < 3:
        frame = bytearray(data[overlay * 64:overlay * 64 + 63])
        frame[0:3] = b"\0\0\0"                      # bytes 0..2 are not copied by the routine
        back = sprite_bits(frame)
    cell = [[BACKDROP] * CELL_W for _ in range(CELL_H)]
    if back:
        for y in range(21):
            for x in range(24):
                if back[y][x]:
                    cell[y + 1][x + 1] = PALETTE[colour_back]
    for y in range(21):
        for x in range(24):
            if front[y][x]:
                cell[y][x] = PALETTE[colour_front]     # sprite 1 has priority over sprite 2
    return cell


def export(game, entry):
    data = (EXTRACTION / "files" / entry["extracted_file"]).read_bytes()
    # Records fill $8780..$8BFF (32 x 36) in both games. The Blacksilver files continue with 1024 bytes at
    # $8C00..$8FFF that are identical on both continents and do not parse as records; they are not exported here.
    count = min(32, (len(data) - 192) // 36)
    spare = len(data) - 192 - count * 36
    rows = -(-count // COLUMNS)
    width, height = COLUMNS * CELL_W * SCALE, rows * CELL_H * SCALE
    rgb = bytearray(BACKDROP * (width * height))
    records = []
    for index in range(count):
        record = data[192 + index * 36:192 + index * 36 + 36]
        cell = compose(data, record)
        ox, oy = (index % COLUMNS) * CELL_W * SCALE, (index // COLUMNS) * CELL_H * SCALE
        for y in range(CELL_H * SCALE):
            for x in range(CELL_W * SCALE):
                position = ((oy + y) * width + ox + x) * 3
                rgb[position:position + 3] = bytes(cell[y // SCALE][x // SCALE])
        records.append({"index": index, "file_offset": 192 + index * 36, "sprite1_colour": record[34] & 15,
                        "sprite2_colour": record[34] >> 4, "overlay_frame": record[35],
                        "blank": not any(record[:34])})
    stem = EXTRACTION / "media" / game / f"{entry['file_id']}_overworld_encounter_sprites"
    write_png(stem.with_suffix(".png"), width, height, rgb)
    meta = {"game": game, "file_id": entry["file_id"], "source_file": f"extraction/files/{entry['extracted_file']}",
            "source_sha256": entry["sha256"], "runtime_load_address": "86C0", "overlay_frames": 3, "records": count,
            "trailing_bytes_not_sprite_records": spare, "sheet": f"{COLUMNS} columns, {CELL_W}x{CELL_H} cells at {SCALE}x, backdrop {BACKDROP} is not game colour",
            "record_layout": "34 bytes shape (17 rows x 2 bytes), 1 byte colours (low nibble sprite 1, high nibble sprite 2), 1 byte overlay frame",
            "placement": "second SYS argument 1/2/3/other selects one of four fixed positions; sprite 2 is at x+1, y+1",
            "entries": records}
    stem.with_suffix(".json").write_text(json.dumps(meta, indent=2) + "\n")
    return meta


def main():
    inventory = json.loads((EXTRACTION / "inventory.json").read_text())
    for entry in inventory["files"]:
        loaded_at_86c0 = entry["load_address"] == "86C0" or any(r.endswith("@86C0") for r in entry.get("basic_requesters", []))
        if loaded_at_86c0 and entry["size"] > 192:
            meta = export(entry["game"], entry)
            print(entry["game"], entry["file_id"], "records", meta["records"], "blank", sum(e["blank"] for e in meta["entries"]),
                  "overlay frames used", sorted({e["overlay_frame"] for e in meta["entries"]}))
        elif False:
            print("skipped (size does not fit 192+36n):", entry["game"], entry["file_id"], entry["size"])


if __name__ == "__main__":
    main()
