"""Render extraction/media/sid/*.sid to WAV with VICE's vsid (reSID engine).

    python3 tools/render_with_vsid.py            # everything
    python3 tools/render_with_vsid.py legacy     # only .sid files whose name contains "legacy"
Each subtune is played with
    vsid -console -sounddev wav -soundarg <out.wav> -tune <n> -limitcycles <cycles> <file.sid>
(the "wav" sound device writes the emulated SID output straight to a file; nothing is played aloud).
Effects are cut at 10 s and lose their lead-in (sid_index.json preroll_ticks, which holds the pop of the
player's volume write); music runs to its traced length plus a tail and loses the same kind of lead-in
(30 play calls built into the music SID stubs). Clock and chip model come from the
PSID headers (NTSC, 6581). Writes extraction/media/audio-renders-resid/ and render_log.json; WAV files
there that the current run did not produce are moved to _superseded/ (nothing is deleted).
"""
from __future__ import annotations

import array
import json
import math
import shutil
import subprocess
import sys
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SID = ROOT / "extraction" / "media" / "sid"
OUT = ROOT / "extraction" / "media" / "audio-renders-resid"
CLOCK = {"PAL": 985248, "NTSC": 1022727}
MUSIC_CUT = 30 / 60 - 0.02     # the music SID stubs wait 30 play calls before the first driver tick (PREROLL in the tracers)
# name, subtune, seconds, label, seconds muted at the start. The Legacy engine's first tick switches the filter off
# and on again, which a 6581 turns into a click; the first note comes 122 ticks (id 11) or 2 ticks (id 12) later.
MUSIC = [("blacksilver_title_music", 1, 90, "title music", 0),
         ("legacy_music", 1, 156, "SYS $C706,11 with table 107 and score 106: title and victory sequence", 1.0),
         ("legacy_music", 2, 150, "SYS $C706,12 with table 107 and score 106: victory sequence, theme without introduction", 0.05)]


def signal(samples, rate):
    """Seconds of signal: 10 ms blocks whose peak-to-peak exceeds 400 of 65536."""
    block = rate // 100
    active = [i for i in range(0, len(samples) - block, block) if max(samples[i:i + block]) - min(samples[i:i + block]) > 400]
    return {"signal_seconds": round(len(active) / 100, 2), "first_signal": round(active[0] / rate, 2) if active else None,
            "last_signal": round((active[-1] + block) / rate, 2) if active else None}


def mute_start(target, seconds):
    """Zero the first `seconds` of a WAV, with a 3 ms fade into what follows."""
    with wave.open(str(target), "rb") as w:
        rate, samples = w.getframerate(), array.array("h")
        samples.frombytes(w.readframes(w.getnframes()))
    edge, fade = int(seconds * rate), int(0.003 * rate)
    for i in range(min(edge, len(samples))):
        samples[i] = 0
    for i in range(edge, min(edge + fade, len(samples))):
        samples[i] = int(samples[i] * (i - edge) / fade)
    with wave.open(str(target), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
        w.writeframes(samples.tobytes())
    return {"muted_start_seconds": seconds, **signal(samples, rate)}


def render(player, sid_file, tune, seconds, clock, target, cut=0.0):
    cycles = int((seconds + cut) * CLOCK[clock])
    command = [player, "-console", "-sounddev", "wav", "-soundarg", str(target), "-tune", str(tune),
               "-limitcycles", str(cycles), str(sid_file)]
    try:
        subprocess.run(command, capture_output=True, text=True, timeout=seconds * 4 + 60)
    except subprocess.TimeoutExpired:
        return {"ok": False, "error": "timeout"}
    if not target.exists() or target.stat().st_size <= 44:
        return {"ok": False, "error": "no audio written"}
    with wave.open(str(target), "rb") as w:
        frames, rate, width, channels = w.getnframes(), w.getframerate(), w.getsampwidth(), w.getnchannels()
        data = w.readframes(frames)
    if width != 2 or channels != 1:
        return {"ok": False, "error": f"unexpected format {width * 8} bit, {channels} channels"}
    samples = array.array("h")
    samples.frombytes(data)
    if cut:                                        # drop the lead-in that holds the init pop
        samples = samples[int(cut * rate):]
        with wave.open(str(target), "wb") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
            w.writeframes(samples.tobytes())
    peak = max((abs(x) for x in samples), default=0)
    return {"ok": True, "wav_seconds": round(len(samples) / rate, 2), "rate": rate, "channels": channels, "peak_sample": peak,
            "cut_from_start": cut, **signal(samples, rate)}


def main():
    only = sys.argv[1] if len(sys.argv) > 1 else ""
    player = shutil.which("vsid") or "/opt/homebrew/bin/vsid"
    OUT.mkdir(parents=True, exist_ok=True)
    log = []
    index = json.loads((SID / "sid_index.json").read_text())
    cut = max(0.0, index.get("preroll_ticks", 0) / 60 - 0.02)
    for entry in index["files"]:
        if only not in entry["file"]:
            continue
        for tune in entry["subtunes"]:
            target = OUT / f"{entry['game']}_{tune['name']}.wav"
            seconds = min(10, math.ceil(tune["ticks"] / 60 + 2))
            result = render(player, SID / entry["file"], tune["subtune"], seconds, "NTSC", target, cut)
            log.append({"wav": target.name, "sid": entry["file"], "subtune": tune["subtune"], "request": tune["request"],
                        "load_stacks": tune.get("load_stacks"), "requested_at": tune.get("requested_at"),
                        "fallback_blip": tune.get("fallback_blip"), "requested_seconds": seconds, **result})
            print("ok  " if result["ok"] else "FAIL", target.name, result, flush=True)
    for name, tune, seconds, label, mute in MUSIC:
        music, target = SID / f"{name}.sid", OUT / f"{name}{'' if name.startswith('blacksilver') else '_%d' % tune}.wav"
        if music.exists() and only in music.name:
            result = render(player, music, tune, seconds, "NTSC", target, MUSIC_CUT)
            if mute and result["ok"]:
                result.update(mute_start(target, mute))
            log.append({"wav": target.name, "sid": music.name, "subtune": tune, "request": label, "requested_seconds": seconds, **result})
            print("ok  " if result["ok"] else "FAIL", target.name, result, flush=True)
    if not only:
        current = {r["wav"] for r in log}
        stale = [f for f in OUT.glob("*.wav") if f.name not in current]
        if stale:
            (OUT / "_superseded").mkdir(exist_ok=True)
            for f in stale:
                f.rename(OUT / "_superseded" / f.name)
        print(len(stale), "older WAV files moved to _superseded/")
    log_file = OUT / "render_log.json"
    if only and log_file.exists():                 # partial run: keep the entries of files not rendered this time
        done = {r["wav"] for r in log}
        listed = {f"{e['game']}_{t['name']}.wav" for e in index["files"] for t in e["subtunes"]} | {
            f"{name}{'' if name.startswith('blacksilver') else '_%d' % tune}.wav" for name, tune, *_ in MUSIC}
        log = [r for r in json.loads(log_file.read_text())["renders"] if r["wav"] not in done and r["wav"] in listed] + log
        for stale in [f for f in OUT.glob("*.wav") if f.name not in listed]:
            (OUT / "_superseded").mkdir(exist_ok=True)
            stale.rename(OUT / "_superseded" / stale.name)
    log_file.write_text(json.dumps({"player": player, "effect_lead_in_cut_seconds": cut, "renders": log}, indent=1) + "\n")
    print(sum(r["ok"] for r in log), "of", len(log), "rendered")


if __name__ == "__main__":
    main()
