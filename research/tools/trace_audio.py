"""Trace parameterized tones and the Blacksilver three-voice music driver.

The original routines remain the authority.  BASIC argument fetches are hooked only to
supply the arguments that a BASIC SYS would supply; SID writes are recorded in order,
one list per interrupt tick.  The music driver is relocated with its embedded score at
$E036, then its public voice-start vector is used for the title's three voices.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

from cartridge import EXTRACTED, game_files, read_chips
from mos6502 import CPU, Halt
from trace_sfx import SETUP, find_tick, load_memory, locate, overlays

ROOT = Path(__file__).resolve().parents[1]
OUT = EXTRACTED / "media" / "audio-traces"
LIMIT = 2_000_000
MAX_TICKS = 1800
SILENT_TICKS = 120

# Literal four-argument calls found in the recovered BASIC sources.  These are kept as
# named cases so the resulting traces are useful even when no BASIC interpreter is run.
TONES = [
    ("shuffle", (54, 255, 8, 25)),
    ("prompt", (1, 1, 0, 0)),
    ("card_turn", (133, 17, 1, 4)),
    ("stone_drop", (72, 50, 1, 3)),
    ("trist_drop", (138, 25, 2, 10)),
    ("short_tone", (100, 4, 0, 0)),
]


def music_file():
    return next(f for f in game_files(read_chips())
                if f.game == "blacksilver" and f.file_id == "116")


def sid_trace(cpu, current, tick_address, max_ticks=MAX_TICKS):
    ticks, quiet = [], 0
    for tick in range(max_ticks):
        cpu.cycles = (tick + 1) * 0x4026
        cpu.call(tick_address, LIMIT)
        if current:
            ticks.append([tick, list(current)])
            current.clear()
            quiet = 0
        else:
            quiet += 1
            if quiet >= SILENT_TICKS:
                break
    return ticks, quiet >= SILENT_TICKS


def tone_trace(game, name, args):
    # Tone parameters are stored in the resident engine, independent of the effect
    # overlay.  Use the first overlay solely to populate the resident sound files.
    pristine = load_memory(game, overlays(game)[0])
    memory = bytearray(pristine)
    current, notes = [], []
    remaining = list(args)
    fetch, delay = locate(memory)

    def on_write(cpu, addr, value):
        if 0xD400 <= addr <= 0xD418:
            current.append([addr - 0xD400, value])
        return False

    def on_read(cpu, addr):
        if addr == 0xDC04:
            return (0x4025 - cpu.cycles % 0x4026) & 255
        if addr == 0xDC05:
            return (0x4025 - cpu.cycles % 0x4026) >> 8
        if addr == 0xD012:
            return (cpu.cycles // 63) % 312 & 255
        if 0xD419 <= addr <= 0xD41C:
            notes.append(f"SID read ${addr:04X} returned 0")
            return 0
        return None

    def fetch_arg(cpu):
        cpu.x = remaining.pop(0) if remaining else 0

    def delay_arg(cpu):
        # The delay is not part of the tone entry, but retaining the hook makes this
        # harness safe if a future caller shares the resident routine.
        cpu.cycles += 256 * 0x100

    cpu = CPU(memory, on_read, on_write, {fetch: fetch_arg, delay: delay_arg})
    original_step = cpu.step

    def step():
        if (0xA000 <= cpu.pc < 0xC000 or cpu.pc >= 0xE000) and cpu.pc not in cpu.hooks:
            notes.append(f"ROM call ${cpu.pc:04X} stubbed")
            cpu.rts()
            cpu.cycles += 6
            return
        original_step()
    cpu.step = step
    result = {"name": name, "arguments": list(args), "entry": "0xC703", "ticks_with_writes": []}
    try:
        result["request_call_cycles"] = cpu.call(0xC703, LIMIT)
        tick_address = find_tick(memory)
        result["ticks_with_writes"], result["completed"] = sid_trace(cpu, current, tick_address)
    except Halt as stop:
        result.update(completed=False, stopped=str(stop))
    result["notes"] = sorted(set(notes))
    return result


def music_trace():
    source = music_file()
    memory = bytearray(65536)
    memory[0xE000:0xE000 + len(source.data)] = source.data
    current, notes = [], []

    def on_write(cpu, addr, value):
        if 0xD400 <= addr <= 0xD418:
            current.append([addr - 0xD400, value])
        return False

    cpu = CPU(memory, on_write=on_write)
    result = {
        "source_file": "blacksilver/116",
        "source_sha256": __import__("hashlib").sha256(source.data).hexdigest(),
        "init_entry": "0xE000",
        "score_entry": "0xE027",
        "score_address": "0xE036",
        "voice_start_entry": "0xE012",
        "tick_entry": "0xE003",
        "voice_tracks": [0, 1, 2],
        "ticks_with_writes": [],
    }
    try:
        cpu.call(0xE000, LIMIT)
        # $E027 takes the embedded score header at $E036.  Its relocation pass
        # updates the score's pointer arrays in place; the driver then reads the
        # first voice pointers from the data immediately following the header.
        cpu.x, cpu.y = 0x36, 0xE0
        cpu.call(0xE027, LIMIT)
        for voice, track in enumerate((0, 1, 2)): 
            cpu.x, cpu.a = voice, track
            cpu.call(0xE012, LIMIT)
        result["ticks_with_writes"], result["completed"] = sid_trace(cpu, current, 0xE003)
    except Halt as stop:
        result.update(completed=False, stopped=str(stop))
    result["notes"] = notes
    return result


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    tones = {}
    for name, args in TONES:
        tones[name] = tone_trace("blacksilver", name, args)
        print("tone", name, len(tones[name]["ticks_with_writes"]), tones[name].get("stopped", ""), flush=True)
    (OUT / "blacksilver_tones.json").write_text(json.dumps({
        "schema_version": 1,
        "entry": "SYS 50947 ($C703), four BASIC arguments",
        "tick_rate": "one tick per interrupt; PAL timer period $4026 used for tracing",
        "tones": tones,
    }, separators=(",", ":")) + "\n")
    music = music_trace()
    print("music", len(music["ticks_with_writes"]), music.get("stopped", ""), flush=True)
    (OUT / "blacksilver_title_music.json").write_text(json.dumps({
        "schema_version": 1,
        "tick_rate": "one tick per interrupt; PAL timer period $4026 used for tracing",
        "music": music,
    }, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main()
