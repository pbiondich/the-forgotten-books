"""Develops the original pictures: a Commodore 64's picture chip in Python, and the original drawing code run on
research/tools/mos6502.py. Pictures are grids of colour numbers 0..15; CLEAR is "nothing drawn here".

How the game keeps its tiles (read from the drawing code, 10F $21FA..$2314 and 10D $2D56..$2D84): a tile file loads
at $0A00 and holds 192 shapes of 8 bytes, then one colour byte for each of them at +$600 ($1000), then two background
colours at +$6C0. Tile n is drawn as screen code n+64. A colour byte of 8 or more means double-wide pixels in four
colours (black, the two backgrounds, colour AND 7); below 8 it means fine pixels in one colour on black.
"""
from __future__ import annotations

import struct
import sys
import zlib
import random
from pathlib import Path

from .research import RESEARCH, load_address, original

sys.path.insert(0, str(RESEARCH / "tools"))
sys.dont_write_bytecode = True
from mos6502 import CPU, Halt  # noqa: E402  (the research's own processor)

CLEAR = 16
# The research's palette (tools/export_overworld_sprites.py), kept so that both sets of pictures match.
PALETTE = [(0, 0, 0), (255, 255, 255), (136, 0, 0), (170, 255, 238), (204, 68, 204), (0, 204, 85), (0, 0, 170), (238, 238, 119),
           (221, 136, 85), (102, 68, 0), (255, 119, 119), (51, 51, 51), (119, 119, 119), (170, 255, 102), (0, 136, 255), (187, 187, 187)]
COLOUR_NAMES = ["black", "white", "red", "cyan", "purple", "green", "blue", "yellow", "orange", "brown", "light red", "dark grey",
                "grey", "light green", "light blue", "light grey"]


# ---------------------------------------------------------------- pictures as grids

def blank(width, height, colour=CLEAR):
    return [[colour] * width for _ in range(height)]


def paste(target, picture, x, y):
    for j, row in enumerate(picture):
        for i, colour in enumerate(row):
            if colour != CLEAR and 0 <= y + j < len(target) and 0 <= x + i < len(target[0]):
                target[y + j][x + i] = colour
    return target


def crop(picture, x, y, width, height):
    return [row[x:x + width] for row in picture[y:y + height]]


def enlarge(picture, scale):
    out = []
    for row in picture:
        wide = [c for c in row for _ in range(scale)]
        out += [wide] * scale
    return out


def side_by_side(pictures, gap=2):
    height = max(len(p) for p in pictures)
    width = sum(len(p[0]) for p in pictures) + gap * (len(pictures) - 1)
    out, x = blank(width, height), 0
    for p in pictures:
        paste(out, p, x, 0)
        x += len(p[0]) + gap
    return out


def bounds(picture):
    cells = [(x, y) for y, row in enumerate(picture) for x, c in enumerate(row) if c != CLEAR]
    xs, ys = [c[0] for c in cells], [c[1] for c in cells]
    return min(xs), min(ys), max(xs) - min(xs) + 1, max(ys) - min(ys) + 1


def colours_of(picture):
    return sorted({c for row in picture for c in row if c != CLEAR})


def write_png(path: Path, picture) -> None:
    """An indexed picture: palette entry n is Commodore colour n, entry 16 is see-through. Written by hand so that
    the same picture always gives the same file, whatever library is installed."""
    width, height = len(picture[0]), len(picture)
    bits = 8 if len(colours_of(picture)) > 0 else 8
    rows = b"".join(b"\0" + bytes(row) for row in picture)

    def chunk(kind, body):
        return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body) & 0xFFFFFFFF)

    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, bits, 3, 0, 0, 0))
                     + chunk(b"PLTE", b"".join(bytes(c) for c in PALETTE) + b"\0\0\0") + chunk(b"tRNS", b"\xff" * 16 + b"\0")
                     + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b""))


# ---------------------------------------------------------------- tiles

def glyph(shape: bytes, colour: int, background=0, first=0, second=0):
    out = []
    for byte in shape:
        if colour & 8:
            pairs = [(background, first, second, colour & 7)[byte >> shift & 3] for shift in (6, 4, 2, 0)]
            out.append([c for c in pairs for _ in (0, 1)])
        else:
            out.append([colour if byte >> (7 - i) & 1 else background for i in range(8)])
    return out


class TileSet:
    def __init__(self, file_id, first=None, second=None, background=0):
        data = bytes(load_address(file_id) - 0x0A00) + original(file_id)
        assert len(data) == 0x6C2, file_id
        self.file, self.shapes, self.colours = file_id, data[:0x600], [c & 15 for c in data[0x600:0x6C0]]
        self.first = data[0x6C0] & 15 if first is None else first
        self.second = data[0x6C1] & 15 if second is None else second
        self.background = background
        self.in_file = (data[0x6C0] & 15, data[0x6C1] & 15)
        self._drawn = {}

    def tile(self, n):
        if n not in self._drawn:
            self._drawn[n] = glyph(self.shapes[8 * n:8 * n + 8], self.colours[n], self.background, self.first, self.second)
        return self._drawn[n]

    def draw(self, rows, picture_of=lambda code: code):
        out = blank(len(rows[0]) * 8, len(rows) * 8)
        for y, row in enumerate(rows):
            for x, code in enumerate(row):
                paste(out, self.tile(picture_of(code)), x * 8, y * 8)
        return out


# ---------------------------------------------------------------- which picture a map code gets

def town_picture(code):
    """10F $2259: in a town every code from 192 up is drawn as tile 0."""
    return code if code < 192 else 0


def _secret(code):                                                   # $2269: 245..250 show as wall 40, 143..146
    shown = code - 0x67
    return 40 if shown < 0x8F else shown


def castle_picture(code):
    """10F $2261..$22A8 for the castle (width 90)."""
    if code < 192:
        return code
    if 0xF5 <= code < 0xFA:
        return _secret(code)
    for limit, tile in ((0xF2, 7), (0xED, 13), (0xE6, 9), (0xE3, 8), (0xD9, 6), (0xD4, 4), (0xCB, 3), (0xCA, 1)):
        if code >= limit:
            return tile
    return 2


def fortress_picture(code):
    """10F $22AA..$22CA for the fortress (width 112)."""
    if code < 192:
        return code
    if code == 255:
        return 40
    if code >= 0xF5:
        return _secret(code)
    return 13 if code >= 0xDD else 0 if code >= 0xD0 else 12 if code >= 0xCC else 26 if code >= 0xCA else 5


# ---------------------------------------------------------------- the machine

class Machine:
    """64 kilobytes, the resident program files, and just enough of the operating system to print and to pass arguments."""

    RESIDENT = ("108", "109", "10A", "10C", "10D", "10F", "101", "102")

    def __init__(self, *files):
        self.m = bytearray(65536)
        self.arguments, self.random, self.line = [], random.Random(1987), 0
        self.row = self.column = 0
        self.reverse = False
        self.top, self.bottom, self.left, self.right = 0, 24, 0, 39
        for file_id in self.RESIDENT:
            self.load(file_id)
        for item in files:
            self.load(*item) if isinstance(item, tuple) else self.load(item)
        for i in range(1000):
            self.m[0x0400 + i], self.m[0xD800 + i] = 32, 1
        self.m[646] = 1

        def argument(cpu):
            value = self.arguments.pop(0)
            cpu.x = cpu.a = value & 255
            cpu.y = value >> 8

        def character(cpu):
            self.put(cpu.a)

        def place(cpu):                                              # $E56C: take the cursor from $D3/$D6
            self.row, self.column = self.m[0xD6], self.m[0xD3]

        def nothing(cpu):
            pass

        def read(cpu, address):
            if address == 0xD012:
                self.line = (self.line + 1) % 256
                return self.line
            if address == 0xD011:
                return self.m[address] & 0x7F
            if address in (0xDC04, 0xD41B):
                return self.random.randrange(256)
            return None

        hooks = {0xC69A: argument, 0xC0AF: argument, 0xFFD2: character, 0xE56C: place}
        hooks |= {a: nothing for a in (0xFFF0, 0xC066, 0xC063, 0xC709, 0xC706, 0xC75F, 0xE9F0, 0xEA31, 0xFEBC)}
        self.cpu = CPU(self.m, on_read=read, hooks=hooks)

    def load(self, file_id, address=None):
        data, address = original(file_id), load_address(file_id) if address is None else address
        self.m[address:address + len(data)] = data

    def copy(self, start, end, to):
        """SYS49245,start,end,to"""
        self.m[to:to + end - start + 1] = self.m[start:end + 1]

    def call(self, address, *arguments, limit=20_000_000):
        self.arguments = list(arguments)
        return self.cpu.call(address, limit)

    # -- printing, as far as the game's pictures need it

    COLOURS = {5: 1, 28: 2, 30: 5, 31: 6, 129: 8, 144: 0, 149: 9, 150: 10, 151: 11, 152: 12, 153: 13, 154: 14, 155: 15, 156: 4, 158: 7, 159: 3}

    def put(self, c):
        if c in self.COLOURS:
            self.m[646] = self.COLOURS[c]
        elif c == 13:
            self.row, self.column, self.reverse = self.row + 1, self.left, False
        elif c == 17:
            self.row += 1
        elif c == 145:
            self.row -= 1
        elif c == 29:
            self.column += 1
        elif c == 157:
            self.column -= 1
        elif c == 18:
            self.reverse = True
        elif c == 146:
            self.reverse = False
        elif c == 19:
            self.row, self.column = self.top, self.left
        elif c >= 32 and c not in range(128, 160):
            code = c if c < 64 else c - 64 if c < 96 else c - 32 if c < 128 else c - 64 if c < 192 else 94 if c == 255 else c - 128
            at = self.row * 40 + self.column
            if 0 <= at < 1000:
                self.m[0x0400 + at], self.m[0xD800 + at] = code | (128 if self.reverse else 0), self.m[646]
            self.column += 1

    def print(self, *pieces, at=None):
        if at:
            self.row, self.column = at[1], at[0]                     # SYS49263,column,row
        for piece in pieces:
            for c in piece if isinstance(piece, (bytes, list)) else [ord(ch) for ch in piece]:
                self.put(c)

    # -- the picture

    def screen(self, text_rows=(), backgrounds=None, multicolour=True, characters=0x0800, show=("characters", "sprites"), screen=0x0400,
               bank=0, backgrounds_at=None, characters_at=None):
        m = self.m
        fixed = [m[0xD021 + i] & 15 for i in range(3)] if backgrounds is None else backgrounds
        out, front = blank(320, 200), blank(320, 200, False)
        if "characters" in show:
            for i in range(1000):
                code, colour, x, y = m[screen + i], m[0xD800 + i] & 15, i % 40 * 8, i // 40 * 8
                for line in range(8):
                    back = backgrounds_at(y + line) if backgrounds_at else fixed
                    shapes = characters_at(y + line) if characters_at else characters
                    many = multicolour and i // 40 not in text_rows and colour & 8
                    byte = m[shapes + 8 * code + line]
                    for p in range(8):
                        if many:
                            k = byte >> (6 - (p // 2) * 2) & 3
                            out[y + line][x + p], front[y + line][x + p] = (back[0], back[1], back[2], colour & 7)[k], k > 1
                        else:
                            k = byte >> (7 - p) & 1
                            out[y + line][x + p], front[y + line][x + p] = colour if k else back[0], bool(k)
        if "sprites" in show:
            for n in range(7, -1, -1):
                if m[0xD015] >> n & 1:
                    self._sprite(out, front, n, m[screen + 0x3F8 + n] * 64 + bank)
        return out

    def _sprite(self, out, front, n, at):
        m = self.m
        left, top = m[0xD000 + 2 * n] + (m[0xD010] >> n & 1) * 256 - 24, m[0xD001 + 2 * n] - 50
        if m[0xD000 + 2 * n] + (m[0xD010] >> n & 1) * 256 == 0:
            return
        wide, tall, many = m[0xD01D] >> n & 1, m[0xD017] >> n & 1, m[0xD01C] >> n & 1
        for y, row in enumerate(sprite(m[at:at + 63], m[0xD027 + n] & 15, (m[0xD025] & 15, m[0xD026] & 15) if many else None)):
            for x, colour in enumerate(row):
                if colour == CLEAR:
                    continue
                for yy in range(1 + tall):
                    for xx in range(1 + wide):
                        px, py = left + x * (1 + wide) + xx, top + y * (1 + tall) + yy
                        if 0 <= px < 320 and 0 <= py < 200 and not (m[0xD01B] >> n & 1 and front[py][px]):
                            out[py][px] = colour


def sprite(data, colour, shared=None):
    """24x21 from 63 bytes; with the two shared colours it is a double-wide sprite."""
    out = []
    for y in range(21):
        word = int.from_bytes(bytes(data[y * 3:y * 3 + 3]), "big")
        if shared:
            pairs = [(CLEAR, shared[0], colour, shared[1])[word >> shift & 3] for shift in range(22, -1, -2)]
            out.append([c for c in pairs for _ in (0, 1)])
        else:
            out.append([colour if word >> (23 - x) & 1 else CLEAR for x in range(24)])
    return out
