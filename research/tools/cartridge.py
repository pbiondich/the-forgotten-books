"""Read the Saxxon EasyFlash image without losing its original file boundaries."""

from __future__ import annotations

from dataclasses import asdict, dataclass
from hashlib import sha256
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
CARTRIDGE = Path("/Users/paul/Downloads/Legacy+Legend-Saxxon.crt")
EXTRACTED = ROOT / "extraction"


@dataclass(frozen=True)
class Chip:
    index: int
    bank: int
    address: int
    payload: bytes


@dataclass(frozen=True)
class GameFile:
    game: str
    index: int
    file_id: str
    bank: int
    offset: int
    load_address: int
    size: int
    data: bytes

    @property
    def source_offset(self) -> int:
        return self.bank * 0x4000 + self.offset - 0x8000


def read_chips(path: Path = CARTRIDGE) -> list[Chip]:
    image = path.read_bytes()
    if image[:16] != b"C64 CARTRIDGE   ":
        raise ValueError("Not a C64 CRT image")
    header_size = int.from_bytes(image[16:20], "big")
    cartridge_type = int.from_bytes(image[22:24], "big")
    if cartridge_type != 32:
        raise ValueError(f"Expected EasyFlash type 32, got {cartridge_type}")
    chips: list[Chip] = []
    cursor = header_size
    while cursor + 16 <= len(image):
        if image[cursor : cursor + 4] != b"CHIP":
            raise ValueError(f"Invalid CHIP packet at {cursor:#x}")
        packet_size = int.from_bytes(image[cursor + 4 : cursor + 8], "big")
        bank = int.from_bytes(image[cursor + 10 : cursor + 12], "big")
        address = int.from_bytes(image[cursor + 12 : cursor + 14], "big")
        size = int.from_bytes(image[cursor + 14 : cursor + 16], "big")
        payload = image[cursor + 16 : cursor + packet_size]
        if size != 8192 or len(payload) != size or address not in (0x8000, 0xA000):
            raise ValueError(f"Unexpected CHIP geometry at {cursor:#x}")
        chips.append(Chip(len(chips), bank, address, payload))
        cursor += packet_size
    if cursor != len(image) or len(chips) != 128:
        raise ValueError(f"Expected exactly 128 CHIP packets, got {len(chips)}")
    if {(chip.bank, chip.address) for chip in chips} != {
        (bank, address) for bank in range(64) for address in (0x8000, 0xA000)
    }:
        raise ValueError("CHIP bank map is incomplete or duplicated")
    return chips


def cartridge_bytes(chips: list[Chip]) -> bytes:
    return b"".join(chip.payload for chip in chips)


def chip_for(chips: list[Chip], bank: int, address: int) -> bytes:
    return next(chip.payload for chip in chips if chip.bank == bank and chip.address == address)


def game_files(chips: list[Chip]) -> list[GameFile]:
    files: list[GameFile] = []
    for game, directory_bank in (("legacy", 1), ("blacksilver", 2)):
        directory = chip_for(chips, directory_bank, 0xA000)
        for index in range(256):
            file_id_bytes = bytes(
                directory[base + index] for base in (0x1600, 0x1700, 0x1800)
            )
            if index and file_id_bytes in (b"\0\0\0", b"\xff\xff\xff"):
                break
            if any(byte < 0x20 or byte > 0x7E for byte in file_id_bytes):
                raise ValueError(f"Invalid filename {file_id_bytes!r} in {game}")
            bank = directory[0x1F00 + index]
            offset = directory[0x1D00 + index] | directory[0x1E00 + index] << 8
            load_address = directory[0x1900 + index] | directory[0x1A00 + index] << 8
            negative_size = directory[0x1B00 + index] | directory[0x1C00 + index] << 8
            size = -negative_size & 0xFFFF
            if not size or not 0x8000 <= offset < 0xC000 or bank >= 64:
                raise ValueError(f"Invalid geometry for {game}/{file_id_bytes!r}")
            start = bank * 0x4000 + offset - 0x8000
            end = start + size
            data = cartridge_bytes(chips)[start:end]
            if len(data) != size:
                raise ValueError(f"Truncated file {game}/{file_id_bytes!r}")
            files.append(
                GameFile(
                    game,
                    index,
                    file_id_bytes.decode("ascii"),
                    bank,
                    offset,
                    load_address,
                    size,
                    data,
                )
            )
    return files


def public_record(file: GameFile, extracted_name: str | None = None) -> dict[str, object]:
    return {
        "game": file.game,
        "index": file.index,
        "file_id": file.file_id,
        "bank": file.bank,
        "mapped_offset": f"{file.offset:04X}",
        "source_offset": f"{file.source_offset:06X}",
        "load_address": f"{file.load_address:04X}",
        "size": file.size,
        "sha256": sha256(file.data).hexdigest(),
        "extracted_file": extracted_name,
        "classification": "unclassified",
        "original_or_patch": "unreviewed",
    }


def export_inventory() -> None:
    chips = read_chips()
    files = game_files(chips)
    if [sum(file.game == game for file in files) for game in ("legacy", "blacksilver")] != [123, 233]:
        raise ValueError("File counts changed from the verified cartridge inventory")
    output = EXTRACTED / "files"
    output.mkdir(parents=True, exist_ok=True)
    records = []
    for file in files:
        relative = f"{file.game}/{file.index:03d}_{file.file_id}_{file.load_address:04X}.bin"
        destination = output / relative
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes(file.data)
        records.append(public_record(file, relative))
    EXTRACTED.mkdir(exist_ok=True)
    (EXTRACTED / "inventory.json").write_text(
        json.dumps(
            {
                "source": str(CARTRIDGE),
                "source_sha256": sha256(CARTRIDGE.read_bytes()).hexdigest(),
                "chip_count": len(chips),
                "file_count": len(files),
                "files": records,
            },
            indent=2,
        )
        + "\n"
    )
    print(f"Verified and extracted {len(files)} original cartridge files")


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--summary":
        for game in ("legacy", "blacksilver"):
            print(game)
            for file in game_files(read_chips()):
                if file.game == game:
                    print(file.file_id, f"load={file.load_address:04X}", f"size={file.size}")
    else:
        export_inventory()
