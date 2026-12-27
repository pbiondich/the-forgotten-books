"""Trace the original sound-effect engine into SID register writes, one list per interrupt tick.

How the engine runs (Legacy 102 $C57F..$C58F, 10A $C706/$C75F; Blacksilver 102/105 are the same code):
  SYS $C706,id (BASIC Q1) only stores the id in $C77E and burns a short delay loop.
  The interrupt handler calls the tick routine ($C75F) once per interrupt, then JMP $EA31.
  The interrupt is either the KERNAL CIA timer (about 60 per second) or, after the raster split is
  switched on, one raster line per video frame (50 per second PAL, 60 NTSC).
Effects 1..8 start through a jump table inside the $CE32/$CDF1 overlay file, so they are traced once
per overlay. Memory holds only the sound files; the BASIC argument fetch ($C758) is hooked.
Modelled inputs: CIA1 timer A and raster from the cycle counter. Not modelled: SID oscillator and
envelope readback (returns 0 and is noted per effect).
Writes extraction/media/audio-traces/<game>_sfx.json. Usage: trace_sfx.py [legacy|blacksilver]
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

from mos6502 import CPU, Halt

ROOT = Path(__file__).resolve().parents[1]
EXTRACTION = ROOT / "extraction"
ENTRY, ARG_FETCH, LIMIT = 0xC706, 0xC758, 2_000_000
MAX_TICKS, SILENT_TICKS, IDS = 1800, 120, range(1, 46)
SETUP = {  # resident files, the overlays that hold the effect tables, and the id-byte address
    "legacy": {"resident": {"109": 0x033C, "10A": 0xC700, "102": 0xC000}, "overlay_at": 0xCE32},
    "blacksilver": {"resident": {"10C": 0x033C, "105": 0xC700, "102": 0xC000}, "overlay_at": 0xCDF1},
}


DELAY = 0xC71C


def locate(memory):
    """Find the argument fetch (JSR $AEFD / JSR $B79E / RTS) and the delay loop in the resident sound file."""
    image = bytes(memory)
    fetch = image.find(bytes([0x20, 0xFD, 0xAE, 0x20, 0x9E, 0xB7, 0x60]), 0xC700, 0xD000)
    delay = image.find(bytes([0xA0, 0xE2, 0xA2, 0x00, 0xE8, 0xD0, 0xFD, 0xC8, 0xD0, 0xF8, 0xEE]), 0xC700, 0xD000) - 3
    assert fetch > 0 and delay > 0 and image[delay] == 0x8D
    return fetch, delay


def measure_delay_pass(memory):
    cpu = CPU(bytearray(memory))
    cpu.a = 0xFF
    return cpu.call(DELAY, LIMIT)


def find_tick(memory):
    """The handler tail is JSR tick / LDA $A5 / STA $C0D6 / JMP $EA31."""
    index = bytes(memory).find(bytes([0xA5, 0xA5, 0x8D, 0xD6, 0xC0, 0x4C, 0x31, 0xEA]), 0xC000, 0xC700)
    if index > 3 and memory[index - 3] == 0x20:
        return memory[index - 2] | memory[index - 1] << 8
    # Blacksilver: 105 opens with a jump table; its handler (102 $C594..$C5A8) calls the fifth vector, $C70C.
    assert memory[0xC70C] == 0x4C and bytes(memory).find(bytes([0x20, 0x0C, 0xC7]), 0xC000, 0xC700) > 0
    return 0xC70C


def load_memory(game, overlay_id):
    inventory = json.loads((EXTRACTION / "inventory.json").read_text())
    memory, wanted = bytearray(65536), dict(SETUP[game]["resident"])
    wanted[overlay_id] = SETUP[game]["overlay_at"]
    for entry in inventory["files"]:
        if entry["game"] == game and entry["file_id"] in wanted:
            data = (EXTRACTION / "files" / entry["extracted_file"]).read_bytes()
            memory[wanted[entry["file_id"]]:wanted[entry["file_id"]] + len(data)] = data
    return memory


def overlays(game):
    inventory = json.loads((EXTRACTION / "inventory.json").read_text())
    return [e["file_id"] for e in inventory["files"]
            if e["game"] == game and int(e["load_address"], 16) == SETUP[game]["overlay_at"]]


def trace(sound_id, pristine, tick_address, entry=None, arguments=None, limit=None):
    """Queue one request and tick until silent. entry/arguments select another BASIC entry (two-argument
    effect call, four-parameter tone); the default is SYS $C706,sound_id."""
    memory = bytearray(pristine)
    current, notes, args = [], set(), list(arguments) if arguments is not None else [sound_id]
    entry, limit = entry or ENTRY, limit or LIMIT

    def on_write(cpu, addr, value):
        if 0xD400 <= addr <= 0xD418:
            current.append([addr - 0xD400, value])
        return False

    def on_read(cpu, addr):
        if addr == 0xDC04: return (0x4025 - cpu.cycles % 0x4026) & 255
        if addr == 0xDC05: return (0x4025 - cpu.cycles % 0x4026) >> 8
        if addr == 0xD012: return (cpu.cycles // 63) % 312 & 255
        if 0xD419 <= addr <= 0xD41C: notes.add(f"reads SID ${addr:04X} (not modelled, returns 0)"); return 0
        return None

    def fetch(cpu):
        cpu.x = args.pop(0) if args else 0

    def delay(cpu):
        # $C71C busy-waits (256 - A) outer passes; DELAY_PASS is one emulated pass, so the long waits are costed, not stepped.
        cpu.cycles += (256 - cpu.a) * DELAY_PASS

    cpu = CPU(memory, on_read, on_write, {ARG_FETCH: fetch, DELAY: delay})
    original_step = cpu.step

    def step():
        if (0xA000 <= cpu.pc < 0xC000 or cpu.pc >= 0xE000) and cpu.pc not in cpu.hooks:
            notes.add(f"ROM call ${cpu.pc:04X} stubbed")
            cpu.rts(); cpu.cycles += 6
            return
        original_step()
    cpu.step = step
    result = {"id": sound_id}
    try:
        result["request_call_cycles"] = cpu.call(entry, limit)
        ticks, quiet = [], 0
        for tick in range(MAX_TICKS):
            cpu.cycles = (tick + 1) * 0x4026          # one KERNAL-timer period per tick for the modelled inputs
            cpu.call(tick_address, limit)
            if current:
                ticks.append([tick, list(current)]); current.clear(); quiet = 0
            else:
                quiet += 1
                if quiet >= SILENT_TICKS:
                    break
        result["completed"] = quiet >= SILENT_TICKS
        result["ticks_with_writes"] = ticks
        result["last_write_tick"] = ticks[-1][0] if ticks else None
    except Halt as stop:
        result.update(completed=False, stopped=str(stop))
        notes.add("did not return within the cycle limit with parameter 0: either the id has no data in this overlay "
                  "or the effect depends on the parameter byte that machine code or the two-argument entry supplies")
    if cpu.decimal_seen: notes.add("decimal-mode arithmetic executed (emulated as binary)")
    result["notes"] = sorted(notes)
    return result


def main():
    game = sys.argv[1] if len(sys.argv) > 1 else "legacy"
    out = EXTRACTION / "media" / "audio-traces" / f"{game}_sfx.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    report = {
        "schema_version": 2, "game": game, "request_entry": "SYS $C706,id (BASIC Q1) stores the id; playback happens in the interrupt tick",
        "tick_format": "ticks_with_writes = [[tick_index, [[sid_register_offset_from_D400, value], ...]], ...] in write order; tick 0 is the first interrupt after the request",
        "tick_rate": "one tick per interrupt: KERNAL CIA timer (PAL latch $4025 = 60.0 Hz, NTSC $4295 = 59.8 Hz) or, with the raster split on, once per frame (PAL 50.1 Hz, NTSC 59.8 Hz)",
        "end_rule": f"tracing stops after {SILENT_TICKS} ticks without a SID write, or at {MAX_TICKS} ticks (completed=false)",
        "request_delay": "the request call ends in a busy-wait of (256 - A) passes of $C71C; request_call_cycles includes it, so BASIC resumes that many CPU cycles later",
        "model_limits": "SID readback not modelled; CIA timer and raster values come from a fixed-phase cycle counter, so effects that read them or the PRNG vary in the original.",
        "overlays": {}}
    for overlay_id in overlays(game):
        pristine = load_memory(game, overlay_id)
        tick_address = find_tick(pristine)
        global DELAY_PASS, ARG_FETCH, DELAY
        ARG_FETCH, DELAY = locate(pristine)
        DELAY_PASS = measure_delay_pass(pristine)
        effects = {}
        for sound_id in IDS:
            result = trace(sound_id, pristine, tick_address)
            effects[str(sound_id)] = result
        report["overlays"][overlay_id] = {"tick_routine": f"{tick_address:04X}", "argument_fetch": f"{ARG_FETCH:04X}",
                                          "delay_routine": f"{DELAY:04X}", "delay_pass_cycles": DELAY_PASS, "effects": effects}
        audible = [i for i, e in effects.items() if e.get("ticks_with_writes")]
        print(game, overlay_id, "tick", f"{tick_address:04X}", "effects with SID writes:", len(audible), "of", len(effects),
              "| not completed:", [i for i, e in effects.items() if not e.get("completed")], flush=True)
    out.write_text(json.dumps(report, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main()
