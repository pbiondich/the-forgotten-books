"""File 112 is a photograph of BASIC's memory with a new character in it: every variable, array and string.

Layout (interface-ledger/legacy_8000-9FFF_and_variables.json, $9000): the file loads at $9000, simple variables
first, then arrays; the pointers that BASIC would keep at $2D..$39 are at $9800. Names carry their type in the top bits.
"""
from __future__ import annotations

import struct

from .research import original

BASE = 0x9000


def _float(b: bytes):
    if b[0] == 0:
        return 0
    mantissa = (b[1] | 0x80) << 24 | b[2] << 16 | b[3] << 8 | b[4]
    value = mantissa / 2 ** 32 * 2 ** (b[0] - 128) * (-1 if b[1] & 0x80 else 1)
    return int(value) if value == int(value) else value


def _name(a: int, b: int):
    kind = {(0, 0): "", (1, 1): "%", (0, 1): "$"}[(a >> 7, b >> 7)]
    return chr(a & 127) + (chr(b & 127) if b & 127 else "") + kind, kind


def decode():
    data = original("112")
    word = lambda a: data[a - BASE] | data[a - BASE + 1] << 8
    variables_start, arrays_start, arrays_end = word(0x9800), word(0x9802), word(0x9804)
    assert variables_start == BASE

    def text(length, pointer):
        if not length:
            return ""
        if not BASE <= pointer <= BASE + len(data) - length:
            return None                                              # points into a program that is not in the photograph
        return data[pointer - BASE:pointer - BASE + length].decode("ascii")

    scalars, arrays = {}, {}
    a = variables_start
    while a < arrays_start:
        name, kind = _name(data[a - BASE], data[a - BASE + 1])
        b = data[a - BASE + 2:a - BASE + 7]
        scalars[name] = _float(b) if kind == "" else struct.unpack(">h", b[:2])[0] if kind == "%" else text(b[0], b[1] | b[2] << 8)
        a += 7
    while a < arrays_end:
        name, kind = _name(data[a - BASE], data[a - BASE + 1])
        length, rank = word(a + 2), data[a - BASE + 4]
        dims = [data[a - BASE + 5 + 2 * i] << 8 | data[a - BASE + 6 + 2 * i] for i in range(rank)][::-1]
        p, size, values = a + 5 + 2 * rank, {"": 5, "%": 2, "$": 3}[kind], []
        while p < a + length:
            b = data[p - BASE:p - BASE + size]
            values.append(_float(b) if kind == "" else struct.unpack(">h", b)[0] if kind == "%" else text(b[0], b[1] | b[2] << 8))
            p += size
        arrays[name] = {"dimensions": dims, "values": values}
        a += length
    return scalars, arrays
