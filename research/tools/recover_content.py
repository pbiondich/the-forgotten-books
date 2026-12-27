"""Classify original files and compare secondary Xle content against cartridge bytes."""

from __future__ import annotations

from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import sys
import xml.etree.ElementTree as ET

from cartridge import EXTRACTED, ROOT, game_files, public_record, read_chips

REFERENCE = ROOT / ".reference" / "Xle"
BASIC_SOURCE = Path("/Users/paul/Downloads/Legacy+Legend-Saxxon_extracted/basic_source")


def original_basic_files() -> dict[str, object]:
    result: dict[str, object] = {}
    for path in BASIC_SOURCE.glob("program_*.txt"):
        if path.name == "basic_manifest.json":
            continue
        lines = path.read_text().splitlines()
        # BASIC extraction offsets use the same contiguous cartridge address
        # space as cartridge.GameFile.source_offset.
        offset = int(lines[0].split("=")[1], 16)
        load_address = int(lines[1].split("=")[1], 16)
        result[f"{offset:06X}"] = {
            "offset": offset,
            "load_address": load_address,
            "source": str(path),
            "line_count": int(lines[2].split("=")[1]),
        }
    return result


def find_basic_parent(file: object, raw: bytes, basic_files: dict[str, object]) -> dict[str, object] | None:
    for candidate in basic_files.values():
        if candidate["load_address"] != file.load_address:
            continue
        start = candidate["offset"]
        if file.source_offset != start + 2:
            continue
        cursor = start + 2
        address = raw[start] | raw[start + 1] << 8
        if address != file.load_address:
            continue
        while cursor + 4 <= len(raw):
            if raw[cursor : cursor + 2] == b"\0\0":
                end = cursor
                if file.source_offset == start + 2 and file.size in (end - start, end + 2 - start):
                    return candidate
                return None
            next_address = raw[cursor] | raw[cursor + 1] << 8
            if next_address == 0:
                return None
            delta = next_address - address
            if delta < 5 or cursor + delta > len(raw):
                return None
            cursor += delta
            address = next_address
    return None


def classify(files: list[object], raw: bytes) -> list[dict[str, object]]:
    records = []
    basic_files = original_basic_files()
    for file in files:
        record = public_record(file, f"{file.game}/{file.index:03d}_{file.file_id}_{file.load_address:04X}.bin")
        parent = find_basic_parent(file, raw, basic_files)
        if parent:
            record["classification"] = "basic-program"
            record["basic_source"] = parent["source"]
            record["basic_line_count"] = parent["line_count"]
            record["basic_offset"] = f"{parent['offset']:06X}"
        elif file.file_id.startswith("L."):
            record["classification"] = "easyflash-loader"
            record["original_or_patch"] = "saxxon-patch"
        elif file.game == "legacy" and file.file_id == "EFF":
            record["classification"] = "fortune-and-exhibit-dialogue"
        elif file.game == "legacy" and file.file_id == "112":
            record["classification"] = "item-monster-equipment-name-tables"
        elif file.file_id in ("FF0", "FF2", "FF3"):
            record["classification"] = "memory-initialization"
        elif file.load_address in (0x0A00, 0xA000) and file.size == 1730:
            record["classification"] = "graphics-data"
        elif (file.game, file.file_id) in (("legacy", "10D"), ("blacksilver", "10D")):
            record["classification"] = "dungeon-api"
        else:
            record["classification"] = "data-or-machine-code"
        records.append(record)
    (EXTRACTED / "inventory.json").write_text(
        json.dumps(
            {
                "source": "/Users/paul/Downloads/Legacy+Legend-Saxxon.crt",
                "source_sha256": sha256(Path("/Users/paul/Downloads/Legacy+Legend-Saxxon.crt").read_bytes()).hexdigest(),
                "chip_count": 128,
                "file_count": len(files),
                "classification_counts": dict(Counter(record["classification"] for record in records)),
                "files": records,
            },
            indent=2,
        )
        + "\n"
    )
    return records


def compare_maps(raw: bytes) -> list[dict[str, object]]:
    comparisons = []
    for game, project in (("legacy", "LegacyOfTheAncients"), ("blacksilver", "LegendOfBlacksilver")):
        game_xml = ET.parse(REFERENCE / project / "Content" / "Game.xml").getroot()
        for entry in game_xml.findall(".//Map"):
            path = REFERENCE / project / "Content" / "Maps" / entry.attrib["File"]
            document = ET.parse(path).getroot()
            values = [] if document.find("MapData") is None else [
                int(value.strip())
                for value in document.findtext("MapData", "").split(",")
                if value.strip()
            ]
            byte_data = bytes(values) if all(value <= 255 for value in values) else b"".join(value.to_bytes(2, "little") for value in values)
            low_data = bytes(value & 255 for value in values)
            record = {
                "game": game,
                "map_id": entry.attrib["ID"],
                "name": entry.attrib["Name"],
                "file": entry.attrib["File"],
                "width": int(document.findtext("Width", "0")),
                "height": int(document.findtext("Height", "0")),
                "tile_count": len(values),
                "max_tile_value": max(values, default=0),
                "events": [event.attrib["type"] for event in document.findall("./Events/Item")],
                "byte_match_offset": f"{raw.find(byte_data):06X}" if byte_data and raw.find(byte_data) >= 0 else None,
                "low_byte_match_offset": f"{raw.find(low_data):06X}" if low_data and raw.find(low_data) >= 0 else None,
                "tile_value_frequencies": dict(Counter(values)),
            }
            comparisons.append(record)
    (EXTRACTED / "xle-map-comparison.json").write_text(json.dumps(comparisons, indent=2) + "\n")
    return comparisons


def main() -> None:
    chips = read_chips()
    raw = b"".join(chip.payload for chip in chips)
    files = game_files(chips)
    records = classify(files, raw)
    maps = compare_maps(raw)
    print("Classified:", dict(Counter(record["classification"] for record in records)))
    print("Maps:", len(maps), "exact:", sum(record["byte_match_offset"] is not None for record in maps), "low-byte:", sum(record["low_byte_match_offset"] is not None for record in maps))


if __name__ == "__main__":
    main()
