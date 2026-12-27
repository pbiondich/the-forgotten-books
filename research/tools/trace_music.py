"""Trace the Blacksilver three-voice music exactly as the game starts it, and package it as a native SID file.

How the game plays it (boot program 103 lines 23..28, file 117 at $5000; celebration 22F line 4020 with
file 232 at $6000 uses the same sequence, and its driver file 231 is byte-identical to 116):
  start   SYS20483 -> $500F: LDX #$37 / LDY #$E0 / JSR $E027, JSR $E000, JSR $E00F,
          then JSR $E012 with (A,X) = (1,0), (2,1), (3,2), JSR $E015, LDA #$B3 / STA $06
  tick    SYS49330,2,20480 installs a raster interrupt at line 0 that calls $5000 -> JSR $E003
          once per video frame (the CIA timer interrupt is switched off)
  status  SYS20486 returns the byte at $E036; BASIC stops the music when it is non-zero or a key is pressed
This tool runs that sequence in tools/mos6502.py with the bank-switch helpers ($C0CA, $C0C7) stubbed,
records SID writes per tick, and writes
  extraction/media/audio-traces/blacksilver_music.json
  extraction/media/sid/blacksilver_title_music.sid   (driver + score + a start/play stub at $F400;
        PSID, NTSC, 6581, one call per frame; the stub is checked against the trace)
"""
from __future__ import annotations

import json
import struct
import sys
from pathlib import Path

from mos6502 import CPU, Halt

ROOT = Path(__file__).resolve().parents[1]
EXTRACTION = ROOT / "extraction"
MAX_TICKS = int(sys.argv[1]) if len(sys.argv) > 1 else 9000
STUB_AT = 0xF400
PREROLL = 30     # SID file only: play calls before the first driver tick, so a renderer can cut the pop of the
                 # driver's first volume write (the start sequence runs at init, the music starts 30 calls later)


def game_file(file_id):
    inventory = json.loads((EXTRACTION / "inventory.json").read_text())["files"]
    entry = next(f for f in inventory if f["game"] == "blacksilver" and f["file_id"] == file_id)
    return (EXTRACTION / "files" / entry["extracted_file"]).read_bytes(), entry


def run(memory, start, tick, ticks, idle=0):
    log = []

    def on_write(cpu, addr, value):
        if 0xD400 <= addr <= 0xD418:
            log.append([addr - 0xD400, value])
        return False

    noop = lambda cpu: None
    cpu = CPU(memory, None, on_write, {0xC0CA: noop, 0xC0C7: noop, 0xC066: noop})
    cpu.call(start, 2_000_000)
    setup_writes, out, ended_at = list(log), [], None
    for _ in range(idle):                           # lead-in calls of the SID stub
        cpu.call(tick, 2_000_000)
    assert len(log) == len(setup_writes)
    log.clear()
    for index in range(ticks):
        cpu.call(tick, 2_000_000)
        if log:
            out.append([index, list(log)])
            log.clear()
        if memory[0xE036] and ended_at is None:
            ended_at = index
            break
    return setup_writes, out, ended_at


def main():
    driver, driver_entry = game_file("116")
    stub, stub_entry = game_file("117")
    twin, _ = game_file("231")
    memory = bytearray(65536)
    memory[0xE000:0xE000 + len(driver)] = driver
    memory[0x5000:0x5000 + len(stub)] = stub
    result = {"completed": False}
    try:
        setup, ticks, ended_at = run(memory, 0x5003, 0x5000, MAX_TICKS)
        result = {"completed": ended_at is not None, "end_flag_tick": ended_at, "ticks_traced": MAX_TICKS if ended_at is None else ended_at + 1,
                  "setup_writes": setup, "ticks_with_writes": ticks}
    except Halt as stop:
        result["stopped"] = str(stop)
    out = EXTRACTION / "media" / "audio-traces" / "blacksilver_music.json"
    out.write_text(json.dumps({
        "schema_version": 1, "song": "title music (also the celebration music: file 231 is identical to 116)",
        "start": "file 117 $5003 as called by boot program 103 line 23", "tick": "file 117 $5000 -> JSR $E003, once per video frame",
        "tick_rate": "raster interrupt at line 0: 59.83 Hz NTSC, 50.12 Hz PAL",
        "end_rule": "tracing stops when the byte at $E036 becomes non-zero (the value BASIC polls) or at the tick limit",
        "sid_file_lead_in_ticks": PREROLL, "driver_file": driver_entry["extracted_file"], "stub_file": stub_entry["extracted_file"],
        "celebration_driver_identical": twin == driver, "music": result}, separators=(",", ":")) + "\n")
    print({k: v for k, v in result.items() if k not in ("ticks_with_writes", "setup_writes")},
          "ticks with writes:", len(result.get("ticks_with_writes", [])), "identical 231:", twin == driver)
    if "stopped" in result:
        return
    # ---- native SID file: original driver and score, plus the start sequence from file 117 ----
    code = bytes([0xA2, 0x37, 0xA0, 0xE0, 0x20, 0x27, 0xE0, 0x20, 0x00, 0xE0, 0x20, 0x0F, 0xE0,
                  0xA9, 0x01, 0xA2, 0x00, 0x20, 0x12, 0xE0, 0xA9, 0x02, 0xA2, 0x01, 0x20, 0x12, 0xE0,
                  0xA9, 0x03, 0xA2, 0x02, 0x20, 0x12, 0xE0, 0x20, 0x15, 0xE0, 0xA9, 0xB3, 0x85, 0x06])
    play_at = STUB_AT + len(code) + 6
    counter = play_at + 12
    code += bytes([0xA9, PREROLL, 0x8D, counter & 255, counter >> 8, 0x60,                 # LDA #PREROLL / STA counter / RTS
                   0xAD, counter & 255, counter >> 8, 0xF0, 0x04,                           # play: LDA counter / BEQ run
                   0xCE, counter & 255, counter >> 8, 0x60,                                 # DEC counter / RTS
                   0x4C, 0x03, 0xE0, 0x00])                                                 # run: JMP $E003 / counter
    image = driver + bytes(STUB_AT - 0xE000 - len(driver)) + code
    text = lambda s: s.encode("latin1")[:31].ljust(32, b"\0")
    header = (b"PSID" + struct.pack(">HHHHHHHI", 2, 0x7C, 0, STUB_AT, play_at, 1, 1, 0)
              + text("Legend of Blacksilver - title") + text("original driver and score (file 116)") + text("1988 Quest Software / Epyx")
              + struct.pack(">HBBBB", 0x18, 0, 0, 0, 0))          # NTSC, MOS 6581, one play call per frame
    sid = EXTRACTION / "media" / "sid" / "blacksilver_title_music.sid"
    sid.parent.mkdir(parents=True, exist_ok=True)
    sid.write_bytes(header + struct.pack("<H", 0xE000) + image)
    check = bytearray(65536)
    check[0xE000:0xE000 + len(image)] = image
    compare = min(1500, result["ticks_traced"])
    _, replay, _ = run(check, STUB_AT, play_at, compare, PREROLL)
    expected = [t for t in result["ticks_with_writes"] if t[0] < compare]
    print("SID file", sid.name, len(header) + 2 + len(image), "bytes | stub reproduces the first", compare, "ticks:", replay == expected)


if __name__ == "__main__":
    main()
