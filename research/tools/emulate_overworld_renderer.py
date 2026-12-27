"""Run the Legacy overworld renderer (10D $2C36) in the 6502 core and report what it draws at the map edges.

Memory: 109 (multiply at $0346), 10D at $2C00, a marker expansion table at $A000 and marker tiles:
tile 1 fills the matrix $E000..$EFFF, tile 2 fills all other RAM from $D000 up. The renderer writes
character = table byte + $40 into the 23x17 buffer at $1300, so $41 = matrix byte, $42 = byte from
outside the matrix, $65 = the void tile ($25). The ideal picture shows cell (c, r) as matrix iff
0 <= XP-75+c < 128 and 0 <= YP-71+r < 128 (the routine works from XP+1 and YP+1: STX / INX / TXA). Writes extraction/overworld-renderer-emulation.json.
"""
from __future__ import annotations

import json
from pathlib import Path

from mos6502 import CPU

ROOT = Path(__file__).resolve().parents[1]
EXTRACTION = ROOT / "extraction"
COLS, ROWS, BUFFER = 23, 17, 0x1300


def base_memory():
    inventory = {f["file_id"]: f for f in json.loads((EXTRACTION / "inventory.json").read_text())["files"] if f["game"] == "legacy"}
    memory = bytearray(65536)
    for fid, address in (("109", 0x033C), ("10D", 0x2C00)):
        data = (EXTRACTION / "files" / inventory[fid]["extracted_file"]).read_bytes()
        memory[address:address + len(data)] = data
    memory[0xD000:0x10000] = bytes([2]) * 0x3000
    memory[0xE000:0xF000] = bytes([1]) * 0x1000
    memory[0xA000:0xA400] = bytes(0x400)
    memory[0xA004:0xA008] = bytes([1, 1, 1, 1])
    memory[0xA008:0xA00C] = bytes([2, 2, 2, 2])
    return memory


def render(pristine, xp, yp):
    memory, args, fetched = bytearray(pristine), [xp, yp], []

    def on_read(cpu, addr):
        if addr >= 0xD000 and cpu.pc == 0x2DB1:          # LDA ($F7),Y at $2DAF has just been decoded
            fetched.append(addr)
        return None

    cpu = CPU(memory, on_read, None, {0xC0AF: lambda c: setattr(c, "x", args.pop(0))})
    cpu.pc = 0x2C36
    while cpu.pc != 0x2E49:                               # the row loop leaves through JMP $2E49
        cpu.step()
    cells = [[memory[BUFFER + r * COLS + c] for c in range(COLS)] for r in range(ROWS)]
    return cells, fetched


def main():
    pristine = base_memory()
    frames = [(xp, 128) for xp in range(256)] + [(128, yp) for yp in range(256)] + \
             [(xp, yp) for xp in (74, 75, 76, 77, 203, 204, 205) for yp in (70, 71, 72, 73, 199, 200, 201)]
    deviations, outside_reads, bad_chars = [], set(), 0
    for xp, yp in frames:
        cells, fetched = render(pristine, xp, yp)
        for r in range(ROWS):
            for c in range(COLS):
                ideal = 0 <= xp - 75 + c < 128 and 0 <= yp - 71 + r < 128
                char = cells[r][c]
                if char not in (0x41, 0x42, 0x65):
                    bad_chars += 1
                if (char == 0x41) != ideal or char == 0x42:
                    deviations.append({"xp": xp, "yp": yp, "column": c, "row": r,
                                       "drawn": {0x41: "matrix byte", 0x42: "byte outside the matrix", 0x65: "void"}.get(char, hex(char)),
                                       "ideal": "matrix" if ideal else "void"})
                    if char == 0x42:
                        outside_reads.update(a for a in fetched if not 0xE000 <= a < 0xF000)
    by_frame = {}
    for d in deviations:
        by_frame.setdefault(f"XP={d['xp']},YP={d['yp']}", []).append(d)
    summary = sorted({(d["xp"] if d["column"] == 0 and d["drawn"] != "byte outside the matrix" else None,
                       d["yp"] if d["row"] == 0 and d["drawn"] == "byte outside the matrix" else None,
                       d["drawn"], d["ideal"]) for d in deviations}, key=str)
    report = {
        "schema_version": 1,
        "routine": "Legacy 10D $2C36..$2CC6 executed in tools/mos6502.py",
        "frames_run": len(frames),
        "frame_selection": "XP 0..255 at YP=128, YP 0..255 at XP=128, and a 7x7 grid around both corners",
        "unexpected_buffer_characters": bad_chars,
        "frames_with_deviation": len(by_frame),
        "deviating_cells": len(deviations),
        "deviation_kinds": [{"xp": a, "yp": b, "drawn": c, "ideal": d} for a, b, c, d in summary],
        "addresses_outside_matrix_fetched_in_those_frames": [f"{min(outside_reads):04X}", f"{max(outside_reads):04X}"] if outside_reads else [],
        "result": "No deviation means every one of the 23x17 cells shows exactly the matrix byte for display tile (XP-75+c, YP-71+r) or the void tile; no byte outside $E000..$EFFF is ever drawn and no row wraps.",
        "limits": "561 frames, not all 65536 XP/YP pairs; column and row logic are independent in the code, so the two full sweeps cover each axis completely.",
        "deviations_by_frame": by_frame,
    }
    (EXTRACTION / "overworld-renderer-emulation.json").write_text(json.dumps(report, indent=1) + "\n")
    print({k: v for k, v in report.items() if k not in ("deviations_by_frame",)})
    for key in list(by_frame)[:3]:
        print(key, [(d["column"], d["row"], d["drawn"]) for d in by_frame[key]][:6], len(by_frame[key]))


if __name__ == "__main__":
    main()
