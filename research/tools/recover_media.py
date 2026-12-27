"""Decode and inventory original C64 media without modifying shared recovery tools."""
from __future__ import annotations

from collections import Counter
from datetime import datetime, timezone
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import zlib

from cartridge import EXTRACTED, ROOT, game_files, read_chips

OUT = EXTRACTED / "media"
C64 = [
    (0, 0, 0), (255, 255, 255), (136, 0, 0), (170, 255, 238),
    (204, 68, 204), (0, 204, 85), (0, 0, 170), (238, 238, 119),
    (221, 136, 85), (102, 68, 0), (255, 119, 119), (51, 51, 51),
    (119, 119, 119), (170, 255, 102), (0, 136, 255), (187, 187, 187),
]


def png(path: Path, width: int, height: int, pixels: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    rows = b"".join(b"\0" + pixels[y * width * 3:(y + 1) * width * 3] for y in range(height))
    def chunk(kind: bytes, value: bytes) -> bytes:
        return len(value).to_bytes(4, "big") + kind + value + (zlib.crc32(kind + value) & 0xffffffff).to_bytes(4, "big")
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", width.to_bytes(4, "big") + height.to_bytes(4, "big") + b"\x08\x02\0\0\0") + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b""))


def raw_png(path: Path) -> tuple[int, int, bytes]:
    result = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True)
    header = path.read_bytes()[:33]
    return int.from_bytes(header[16:20], "big"), int.from_bytes(header[20:24], "big"), result.stdout


def mono_sheet(data: bytes, width_chars: int = 16, background: int = 0, foreground: int = 1) -> tuple[int, int, bytes]:
    count = len(data) // 8
    rows = (count + width_chars - 1) // width_chars
    width, height = width_chars * 8, rows * 8
    pixels = bytearray(C64[background] * width * height)
    for char in range(count):
        for y in range(8):
            value = data[char * 8 + y]
            for x in range(8):
                if value & (0x80 >> x):
                    px, py = (char % width_chars) * 8 + x, (char // width_chars) * 8 + y
                    pixels[(py * width + px) * 3:(py * width + px + 1) * 3] = bytes(C64[foreground])
    return width, height, bytes(pixels)


def multicolor_sheet(data: bytes, width_chars: int = 16, colors: tuple[int, int, int, int] = (0, 1, 2, 3)) -> tuple[int, int, bytes]:
    count = len(data) // 8
    rows = (count + width_chars - 1) // width_chars
    width, height = width_chars * 8, rows * 8
    pixels = bytearray(C64[colors[0]] * width * height)
    for char in range(count):
        for y in range(8):
            value = data[char * 8 + y]
            for pair in range(4):
                color = colors[(value >> ((3 - pair) * 2)) & 3]
                for dx in (0, 1):
                    px, py = (char % width_chars) * 8 + pair * 2 + dx, (char // width_chars) * 8 + y
                    pixels[(py * width + px) * 3:(py * width + px + 1) * 3] = bytes(C64[color])
    return width, height, bytes(pixels)


def hires_bitmap(data: bytes, screen: bytes, color: bytes | None = None, width_chars: int = 40, background: int = 0) -> tuple[int, int, bytes]:
    height_chars = len(screen) // width_chars
    width, height = width_chars * 8, height_chars * 8
    pixels = bytearray(width * height * 3)
    for cell in range(width_chars * height_chars):
        sc = screen[cell] if cell < len(screen) else 0x10
        co = color[cell] if color and cell < len(color) else 0
        for y in range(8):
            value = data[cell * 8 + y]
            for x in range(8):
                ci = (sc >> 4) if value & (0x80 >> x) else (sc & 15)
                px, py = (cell % width_chars) * 8 + x, (cell // width_chars) * 8 + y
                pixels[(py * width + px) * 3:(py * width + px + 1) * 3] = bytes(C64[ci])
    return width, height, bytes(pixels)


def multicolor_bitmap(data: bytes, screen: bytes, color: bytes, width_chars: int = 40, background: int = 0) -> tuple[int, int, bytes]:
    height_chars = len(screen) // width_chars
    width, height = width_chars * 8, height_chars * 8
    pixels = bytearray(width * height * 3)
    for cell in range(width_chars * height_chars):
        sc = screen[cell] if cell < len(screen) else 0
        co = color[cell] if cell < len(color) else 0
        for y in range(8):
            value = data[cell * 8 + y]
            for pair in range(4):
                ci = (background, sc >> 4, sc & 15, co & 15)[(value >> ((3 - pair) * 2)) & 3]
                for dx in (0, 1):
                    px, py = (cell % width_chars) * 8 + pair * 2 + dx, (cell // width_chars) * 8 + y
                    pixels[(py * width + px) * 3:(py * width + px + 1) * 3] = bytes(C64[ci])
    return width, height, bytes(pixels)


def main() -> None:
    OUT.mkdir(exist_ok=True)
    files = {(f.game, f.file_id): f for f in game_files(read_chips())}
    # Initial conservative exports. More layout-specific exports are added after routine analysis.
    for (game, fid), f in sorted(files.items()):
        if f.load_address in (0x0A00, 0xA000) and f.size == 1730:
            stem = f"{game}/{fid}_multicolor_charset"
            raw = f.data[:1728]
            raw_path = OUT / f"{stem}.bin"
            raw_path.parent.mkdir(parents=True, exist_ok=True)
            raw_path.write_bytes(raw)
            w, h, px = multicolor_sheet(raw, colors=(0, 1, 2, 3))
            png(OUT / f"{stem}.png", w, h, px)
        elif (game == "legacy" and fid == "115") or (game == "blacksilver" and fid in ("10A",)):
            raw = f.data[:2048] if len(f.data) >= 2048 else f.data + bytes(2048 - len(f.data))
            stem = f"{game}/{fid}_hires_charset"
            (OUT / f"{stem}.bin").parent.mkdir(parents=True, exist_ok=True)
            (OUT / f"{stem}.bin").write_bytes(raw)
            w, h, px = mono_sheet(raw)
            png(OUT / f"{stem}.png", w, h, px)
    print("Exported initial C64 character sets")


if __name__ == "__main__":
    main()
