"""Trace the Legacy of the Ancients three-voice music and package it as a native SID file.

How the game plays it (found through the effect pointer table, not by scanning):
  * overlay 107 ($CE32) is the only effect table whose entries 11..17 and 37 point outside the sound
    region: they point into $86BC..$8E0B, which is file 106 (2616 bytes at $85C0)
  * BASIC loads 105/106/107 together in the boot program (104 line 25010) and 133/106/107 in CELDRV, the
    victory sequence (131 line 105)
  * title screen: 104 line 530 SYS50950,11 inside a FOR 0..8888 wait loop that restarts it
  * victory sequence: 131 line 120 SYS50950,11 ("AGAINST ALL ODDS!") and line 206 SYS50950,12
  * id 11 waits 120 ticks, plays a 240-tick introduction and then the theme; id 12 is the theme alone
    (its notes equal id 11's from tick 360 on, all three voices)
The player is the ordinary effect engine (file 10A): request = store the id in $C77E and JSR $C809,
tick = $C75F, called from the interrupt handler ($C57F in file 102). With the default CIA interrupt that
is 60 calls a second; while a raster interrupt is installed (SYS49330,2,addr as CELDRV does) the same
handler runs once per video frame instead.
The driver reads SID register $D41C (voice 3 envelope) every tick and writes the filter cutoff from it.
tools/mos6502.py returns 0 for that read, so the JSON trace has the notes right and the filter sweep
wrong; the SID file runs the original code and gets the real value from whatever plays it.
Writes extraction/media/audio-traces/legacy_music.json and extraction/media/sid/legacy_music.sid
(memory $85C0..$CF66 as the game has it, start/play stub at $CF70; subtune 1 = id 11, 2 = id 12).
The stub writes $D417 = $86 and $D418 = $3F at init (the filter routing and mode/volume that the engine's
first tick sets for this score) and issues the request 30 play calls later. On a 6581 the first volume
write and switching the filter in are each a loud thump; putting them in the lead-in lets a renderer cut
them, so the render starts with the music. The thump of the filter switch does belong to the game (its
first tick does it); the volume pop does not, since the volume is already up. Tick numbers in the JSON
start at the request.
"""
from __future__ import annotations

import json
import struct
import sys

import trace_sfx as T
from mos6502 import CPU

EXTRACTION = T.EXTRACTION
MAX_TICKS = int(sys.argv[1]) if len(sys.argv) > 1 else 10_000
SCORE_AT, STUB_AT, REQUEST, PARAMETER, PREPARE, TICK = 0x85C0, 0xCF70, 0xC77E, 0xC781, 0xC809, 0xC75F
IDS = (11, 12)
PREROLL = 30     # lead-in play calls before the request, see the note on the SID file in the docstring


def run(memory, start, play, ticks, a=0, idle=0):
    log, reads = [], set()

    def on_write(cpu, addr, value):
        if 0xD400 <= addr <= 0xD418:
            log.append([addr - 0xD400, value])
        return False

    def on_read(cpu, addr):
        if 0xD400 <= addr <= 0xD41F:
            reads.add(addr)
            return 0
        return None

    cpu = CPU(memory, on_read, on_write, {})
    cpu.a = a
    cpu.call(start, 2_000_000)
    for _ in range(idle):                           # the stub's lead-in calls; the last one issues the request
        cpu.call(play, 2_000_000)
    out, quiet = [], 0
    for index in range(ticks):
        log.clear()
        cpu.call(play, 2_000_000)
        if log:
            out.append([index, list(log)])
        audible = any(register != 0x16 for register, _ in log)
        quiet = 0 if audible else quiet + 1
        if quiet >= T.SILENT_TICKS:
            return out[:len(out) - sum(1 for t in out if t[0] > index - quiet)], index - quiet + 1, sorted(reads)
    return out, None, sorted(reads)


def main():
    inventory = {f["file_id"]: f for f in json.loads((EXTRACTION / "inventory.json").read_text())["files"] if f["game"] == "legacy"}
    score = (EXTRACTION / "files" / inventory["106"]["extracted_file"]).read_bytes()
    pristine = T.load_memory("legacy", "107")
    pristine[SCORE_AT:SCORE_AT + len(score)] = score
    end = T.SETUP["legacy"]["overlay_at"] + inventory["107"]["size"]
    lo, hi = lambda a: a & 255, lambda a: a >> 8
    play_at = STUB_AT + 23
    table, pending, counter = play_at + 28, play_at + 30, play_at + 31
    stub = bytes([0xAA, 0xBD, lo(table), hi(table), 0x8D, lo(pending), hi(pending),             # TAX / LDA table,X / STA pending
                  0xA9, PREROLL, 0x8D, lo(counter), hi(counter),                                # LDA #PREROLL / STA counter
                  0xA9, 0x86, 0x8D, 0x17, 0xD4, 0xA9, 0x3F, 0x8D, 0x18, 0xD4, 0x60,             # $D417 = $86, $D418 = $3F / RTS
                  0xAD, lo(counter), hi(counter), 0xF0, 0x14,                                   # play: LDA counter / BEQ run
                  0xCE, lo(counter), hi(counter), 0xD0, 0x0E,                                   # DEC counter / BNE done
                  0xAD, lo(pending), hi(pending), 0x8D, lo(REQUEST), hi(REQUEST),               # LDA pending / STA $C77E
                  0xA9, 0x00, 0x8D, lo(PARAMETER), hi(PARAMETER),                               # LDA #0 / STA $C781
                  0x4C, lo(PREPARE), hi(PREPARE), 0x60,                                         # JMP $C809 / done: RTS
                  0x4C, lo(TICK), hi(TICK)]) + bytes(IDS) + bytes(2)                            # run: JMP $C75F / table / variables
    assert len(stub) == 55
    image = bytes(pristine[SCORE_AT:end]) + bytes(STUB_AT - end) + stub
    songs = {}
    for index, sound_id in enumerate(IDS):
        memory = bytearray(pristine)
        memory[STUB_AT:STUB_AT + len(stub)] = stub
        ticks, ended_at, reads = run(memory, STUB_AT, play_at, MAX_TICKS, index, PREROLL)
        alone = bytearray(65536)                    # the SID image by itself: nothing outside it may be needed
        alone[SCORE_AT:SCORE_AT + len(image)] = image
        compare = min(3000, MAX_TICKS)
        replay, _, _ = run(alone, STUB_AT, play_at, compare, index, PREROLL)
        same = [t for t in replay if t[0] < compare - T.SILENT_TICKS] == [t for t in ticks if t[0] < compare - T.SILENT_TICKS]
        gates = [sum(1 for _, writes in ticks for register, value in writes if register == voice and value & 1) for voice in (4, 11, 18)]
        songs[str(sound_id)] = {"id": sound_id, "subtune": index + 1, "completed": ended_at is not None, "ticks_until_silent": ended_at,
                                "seconds_at_60_hz": round(ended_at / 60, 1) if ended_at else None, "gate_on_writes_per_voice": gates,
                                "sid_registers_read": [f"${a:04X}" for a in reads], "image_alone_matches_first_ticks": compare if same else False,
                                "ticks_with_writes": ticks}
        print(sound_id, {k: v for k, v in songs[str(sound_id)].items() if k != "ticks_with_writes"})
    (EXTRACTION / "media" / "audio-traces" / "legacy_music.json").write_text(json.dumps({
        "schema_version": 1, "how_the_game_plays_it": __doc__.strip().split("\n", 2)[2].split("Writes extraction")[0].strip(),
        "score_file": inventory["106"]["extracted_file"], "table_file": inventory["107"]["extracted_file"], "engine_file": inventory["10A"]["extracted_file"],
        "end_rule": f"stops after {T.SILENT_TICKS} ticks in which nothing but the filter cutoff ($D416) is written, or at {MAX_TICKS} ticks",
        "model_limits": "the $D41C read returns 0 here, so every $D416 value in this trace is a placeholder; notes, waveforms and envelopes do not depend on it",
        "sid_file_lead_in_ticks": PREROLL, "songs": songs}, separators=(",", ":")) + "\n")
    text = lambda s: s.encode("latin1")[:31].ljust(32, b"\0")
    header = (b"PSID" + struct.pack(">HHHHHHHI", 2, 0x7C, 0, STUB_AT, play_at, len(IDS), 1, (1 << len(IDS)) - 1)
              + text("Legacy of the Ancients - theme") + text("Johnny Klonaris (game credits)") + text("1987 Quest Software / EA")
              + struct.pack(">HBBBB", 0x18, 0, 0, 0, 0))          # NTSC, MOS 6581; speed bits set = CIA timer, 60 calls a second
    sid = EXTRACTION / "media" / "sid" / "legacy_music.sid"
    sid.write_bytes(header + struct.pack("<H", SCORE_AT) + image)
    print("SID file", sid.name, len(header) + 2 + len(image), "bytes")


if __name__ == "__main__":
    main()
