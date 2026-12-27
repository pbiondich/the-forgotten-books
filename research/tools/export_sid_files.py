"""Package the traced SID register streams as PSID files so a real SID emulator (reSID) can render them.

Each subtune replays one traced stream exactly: the play routine is called once per tick and performs
that tick's register writes in their original order. PSID speed is set to the CIA timer (60 Hz), which
matches the KERNAL-timer interrupt the game's tick normally runs on.
init clears the SID and sets volume 15, as the game's own reset routine does; the streams themselves
are untouched, but each is preceded by PREROLL empty ticks so that the pop of that volume write (which
the game does not have when an effect starts) can be cut from a render. Stream format per tick: count (0..127), then count pairs of (register, value); $FF ends.
Subtunes: every effect id BASIC requests, one per distinct stream across the load stacks its programs can
have (tools/build_sfx_contexts.py), then the tone and two-argument calls (tools/trace_call_coverage.py). Clock flag NTSC (both games are US releases).
The generated player is verified here by running it in tools/mos6502.py and comparing with the traces.
Writes extraction/media/sid/*.sid and sid_index.json.
"""
from __future__ import annotations

import json
import struct

from build_file_request_map import EXTRACTION
from mos6502 import CPU

TRACES = EXTRACTION / "media" / "audio-traces"
OUT = EXTRACTION / "media" / "sid"
LOAD, MAX_SONGS, MAX_BYTES = 0x1000, 60, 44000
INIT_LENGTH = 30
PREROLL = 30      # empty ticks before each stream: lets the volume-register step of init die away before the effect


def player(table_address):
    lo, hi = table_address & 255, table_address >> 8
    lo1, hi1 = (table_address + 1) & 255, (table_address + 1) >> 8
    init = [0x0A, 0xAA, 0xBD, lo, hi, 0x85, 0xFB, 0xBD, lo1, hi1, 0x85, 0xFC, 0xA9, 0x00, 0x85, 0xFE,
            0xA2, 0x18, 0x9D, 0x00, 0xD4, 0xCA, 0x10, 0xFA, 0xA9, 0x0F, 0x8D, 0x18, 0xD4, 0x60]
    assert len(init) == INIT_LENGTH
    play_address = LOAD + len(init)
    loop = play_address + 18
    play = [0xA5, 0xFE, 0xD0, 0x0A, 0xA0, 0x00, 0xB1, 0xFB, 0xC9, 0xFF, 0xD0, 0x03, 0x85, 0xFE, 0x60,   # ... ret
            0x85, 0xFD, 0xC8,                                                                           # go
            0xA5, 0xFD, 0xF0, 0x0F, 0xB1, 0xFB, 0xAA, 0xC8, 0xB1, 0xFB, 0xC8, 0x9D, 0x00, 0xD4,         # loop
            0xC6, 0xFD, 0x4C, loop & 255, loop >> 8,
            0x98, 0x18, 0x65, 0xFB, 0x85, 0xFB, 0x90, 0x02, 0xE6, 0xFC, 0x60]                           # adv
    return bytes(init + play), play_address


def encode(ticks_with_writes):
    stream, expected = bytearray(), 0
    for tick, writes in ticks_with_writes:
        stream += bytes(tick - expected)                       # empty ticks
        assert len(writes) <= 127, len(writes)
        stream.append(len(writes))
        for register, value in writes:
            stream += bytes([register, value])
        expected = tick + 1
    stream.append(0xFF)
    return bytes(stream), expected


def psid(title, songs):
    code_length = INIT_LENGTH + 48
    table_address = LOAD + code_length
    code, play_address = player(table_address)
    assert len(code) == code_length
    streams, table, cursor = b"", b"", table_address + 2 * len(songs)
    for song in songs:
        table += struct.pack("<H", cursor)
        streams += song["stream"]
        cursor += len(song["stream"])
    image = code + table + streams
    assert LOAD + len(image) < 0xD000
    text = lambda s: s.encode("latin1")[:31].ljust(32, b"\0")
    header = (b"PSID" + struct.pack(">HHHHHHHI", 2, 0x7C, 0, LOAD, play_address, len(songs), 1, 0xFFFFFFFF)
              + text(title) + text("traced from the original routines") + text("1987-88 Quest Software")
              + struct.pack(">HBBBB", 0x18, 0, 0, 0, 0))       # flags: NTSC, MOS 6581
    assert len(header) == 0x7C
    return header + struct.pack("<H", LOAD) + image, image, play_address


def verify(image, play_address, songs):
    memory = bytearray(65536)
    memory[LOAD:LOAD + len(image)] = image
    for number, song in enumerate(songs):
        log = []
        cpu = CPU(memory, None, lambda c, a, v: (log.append([a - 0xD400, v]) if 0xD400 <= a <= 0xD418 else None) and False)
        cpu.a = number
        cpu.call(LOAD, 10_000)
        assert log[-1] == [0x18, 0x0F]
        replay = []
        for tick in range(-PREROLL, song["ticks"] + 3):
            log.clear()
            cpu.call(play_address, 100_000)
            if log:
                replay.append([tick, [list(w) for w in log]])
        assert replay == song["source"], (number, song["name"])


def collect(game):
    """One subtune per distinct stream of each requested id, taken from the per-program load stacks."""
    songs = []
    contexts = json.loads((TRACES / f"{game}_sfx_contexts.json").read_text())["contexts"]
    requests = json.loads((TRACES / "sfx_request_contexts.json").read_text())["games"][game]["requests"]
    asked = {}
    for request in requests:
        for context in request["contexts"]:
            asked.setdefault((request["id"], context), []).append(f"{request['program']}:{request['line']}")
    for sound_id in sorted({i for i, _ in asked}):
        streams = {}
        for context in sorted(c for i, c in asked if i == sound_id):
            effect = contexts[context]["effects"][str(sound_id)]
            if effect.get("ticks_with_writes"):
                streams.setdefault(json.dumps(effect["ticks_with_writes"]), (effect, []))[1].append(context)
        for effect, where in streams.values():
            songs.append({"name": f"sfx_{sound_id:02d}_{where[0]}", "request": f"SYS $C706,{sound_id}", "overlays": where,
                          "requested_at": sorted({r for c in where for r in asked[(sound_id, c)]}), "fallback": effect.get("fallback", False),
                          "completed": effect.get("completed"), "source": effect["ticks_with_writes"]})
    # tone and two-argument calls: every call BASIC makes with literal or finitely derivable arguments
    for name, tone in json.loads((TRACES / f"{game}_call_traces.json").read_text())["tones"].items():
        if tone.get("ticks_with_writes"):
            call = "SYS $C700,parameter,id" if tone["kind"] == "two_argument" else f"tone entry {tone['entry']}"
            songs.append({"name": name, "request": f"{call}, arguments {tone['arguments']}", "overlays": [tone["stack"]],
                          "requested_at": tone["sites"], "fallback": False, "completed": tone.get("completed"), "source": tone["ticks_with_writes"]})
    for song in songs:
        stream, song["ticks"] = encode(song["source"])
        song["stream"] = bytes(PREROLL) + stream
    return songs


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    index = {"schema_version": 1, "player": "init $1000 (A = subtune - 1), play once per tick; CIA speed flag set (60 Hz); flags NTSC + 6581",
             "subtune_fields": "load_stacks = overlay load stacks (oldest-newest) that give this stream; requested_at = program:line; fallback_blip = the table has no data for the id and the engine plays its stock blip",
             "music": "legacy_music.sid and blacksilver_title_music.sid run the original drivers and are written by trace_legacy_music.py / trace_music.py",
             "init_sets": "all SID registers 0, then volume register $D418 = $0F",
             "preroll_ticks": PREROLL,
             "preroll": "every subtune starts with that many empty ticks, because init's volume write ($D418 0 -> 15) is an audible pop on a 6581 that the game does not have at that moment; renderers should cut preroll_ticks / 60 s from the start",
             "suggested_seconds": "(preroll_ticks + ticks) / 60 + 2", "files": []}
    for game in ("legacy", "blacksilver"):
        songs, part = collect(game), 1
        while songs:
            batch, size = [], 0
            while songs and len(batch) < MAX_SONGS and size + len(songs[0]["stream"]) < MAX_BYTES:
                size += len(songs[0]["stream"]); batch.append(songs.pop(0))
            name = f"{game}_sfx_{part}.sid"
            file_bytes, image, play_address = psid(f"{game.title()} sound effects {part}", batch)
            verify(image, play_address, batch)
            (OUT / name).write_bytes(file_bytes)
            index["files"].append({"file": name, "game": game, "bytes": len(file_bytes), "subtunes": [
                {"subtune": n + 1, "name": s["name"], "request": s["request"], "load_stacks": s["overlays"], "requested_at": s["requested_at"],
                 "fallback_blip": s["fallback"], "ticks": s["ticks"],
                 "seconds": round((PREROLL + s["ticks"]) / 60 + 2, 2), "completed": s["completed"]} for n, s in enumerate(batch)]})
            print(name, "subtunes", len(batch), "bytes", len(file_bytes), "player replay matches traces")
            part += 1
    (OUT / "sid_index.json").write_text(json.dumps(index, indent=1) + "\n")


if __name__ == "__main__":
    main()
