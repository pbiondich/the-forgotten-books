"""Render the traced sound effects that BASIC actually requests to WAV, one file per distinct SID stream.

Uses tools/render_sid.py (approximate SID synthesis) on extraction/media/audio-traces/<game>_sfx.json
and legacy_tones.json. An effect id is rendered once per distinct stream across the effect-table
overlays; the index lists which overlays share each file. Length = last write tick / 60 s + 1.5 s,
capped at 8 s (looping effects are cut there). Writes WAVs and sfx_index.json to
extraction/media/audio-renders/.
"""
from __future__ import annotations

import json
import re
import struct
import wave

import render_sid
from build_file_request_map import EXTRACTION, programs

OUT = EXTRACTION / "media" / "audio-renders"
TRACES = EXTRACTION / "media" / "audio-traces"
REQUEST_ENTRY = 0xC706


def requested_ids(game):
    """Literal ids passed to the request entry anywhere in the game; the variable is set once and used everywhere."""
    all_lines = [src for _, lines in programs(game) for _, src in lines]
    names = {m.group(1) for src in all_lines for m in re.finditer(r"(Q[0-9]?)=%d(?!\d)" % REQUEST_ENTRY, src)}
    pattern = r"SYS(?:%s),(\d+)(?=:|$)" % "|".join(sorted(names | {str(REQUEST_ENTRY)}))
    ids = {int(m.group(1)) for src in all_lines for m in re.finditer(pattern, src)}
    return sorted(i for i in ids if 1 <= i <= 45)


def write(name, record):
    ticks = record.get("ticks_with_writes") or []
    seconds = min(8.0, (ticks[-1][0] / render_sid.TICK_RATE if ticks else 0) + 1.5)
    samples = render_sid.render(record, seconds)
    with wave.open(str(OUT / name), "wb") as output:
        output.setnchannels(1); output.setsampwidth(2); output.setframerate(render_sid.RATE)
        output.writeframes(b"".join(struct.pack("<h", s) for s in samples))
    return round(seconds, 2), max((abs(s) for s in samples), default=0)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    index = {"schema_version": 1, "synthesis": "tools/render_sid.py; an approximation of the SID, not checked against hardware or an emulator",
             "tick_rate_assumed": render_sid.TICK_RATE, "files": []}
    for game in ("legacy", "blacksilver"):
        data = json.loads((TRACES / f"{game}_sfx.json").read_text())["overlays"]
        for sound_id in requested_ids(game):
            streams = {}
            for overlay, record in data.items():
                effect = record["effects"][str(sound_id)]
                if effect.get("ticks_with_writes"):
                    streams.setdefault(json.dumps(effect["ticks_with_writes"]), (effect, []))[1].append(overlay)
            for effect, overlays in streams.values():
                name = f"{game}_sfx_{sound_id:02d}_{overlays[0]}.wav"
                seconds, peak = write(name, effect)
                index["files"].append({"file": name, "game": game, "request": f"SYS $C706,{sound_id}", "overlays": overlays,
                                       "seconds": seconds, "peak_sample": peak, "completed": effect.get("completed"),
                                       "last_write_tick": effect.get("last_write_tick")})
    for name, tone in json.loads((TRACES / "legacy_tones.json").read_text())["tones"].items():
        seconds, peak = write(f"legacy_{name}.wav", tone)
        index["files"].append({"file": f"legacy_{name}.wav", "game": "legacy", "request": f"SYS $C730,{','.join(map(str, tone['arguments']))}",
                               "overlays": tone["overlays"], "seconds": seconds, "peak_sample": peak, "completed": tone.get("completed"),
                               "last_write_tick": tone.get("last_write_tick")})
    (OUT / "sfx_index.json").write_text(json.dumps(index, indent=1) + "\n")
    silent = [f["file"] for f in index["files"] if f["peak_sample"] == 0]
    print("files", len(index["files"]), "| total seconds", round(sum(f["seconds"] for f in index["files"]), 1),
          "| silent renders:", silent)
    for game in ("legacy", "blacksilver"):
        print(game, "ids requested by BASIC:", requested_ids(game))


if __name__ == "__main__":
    main()
