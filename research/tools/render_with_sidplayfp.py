"""Render every subtune of extraction/media/sid/*.sid to WAV with sidplayfp (reSID / reSIDfp).

Run on a machine that has `sidplayfp` on PATH:
    python3 tools/render_with_sidplayfp.py                # all subtunes
    python3 tools/render_with_sidplayfp.py --only legacy  # file names containing "legacy"
    python3 tools/render_with_sidplayfp.py -- --resid     # anything after -- is passed to sidplayfp
Writes extraction/media/audio-renders-resid/<game>_<subtune name>.wav and render_log.json.
Options used: -os<n> (play that subtune, then stop), -t<seconds>, -p16, -w<file>. The clock (PAL) and
chip model (6581) come from the PSID header. Not run by the session that wrote it.
"""
from __future__ import annotations

import json
import math
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SID = ROOT / "extraction" / "media" / "sid"
OUT = ROOT / "extraction" / "media" / "audio-renders-resid"


def main():
    arguments = sys.argv[1:]
    extra = arguments[arguments.index("--") + 1:] if "--" in arguments else []
    only = arguments[arguments.index("--only") + 1] if "--only" in arguments else ""
    player = shutil.which("sidplayfp")
    if not player:
        sys.exit("sidplayfp not found on PATH")
    OUT.mkdir(parents=True, exist_ok=True)
    log = []
    for entry in json.loads((SID / "sid_index.json").read_text())["files"]:
        if only not in entry["file"]:
            continue
        for tune in entry["subtunes"]:
            target = OUT / f"{entry['game']}_{tune['name']}.wav"
            seconds = min(30, math.ceil(tune["seconds"]))
            command = [player, "-q", f"-os{tune['subtune']}", f"-t{seconds}", "-p16", f"-w{target}", *extra, str(SID / entry["file"])]
            result = subprocess.run(command, capture_output=True, text=True)
            ok = result.returncode == 0 and target.exists() and target.stat().st_size > 44
            log.append({"wav": target.name, "sid": entry["file"], "subtune": tune["subtune"], "request": tune["request"],
                        "seconds": seconds, "ok": ok, "stderr": result.stderr.strip()[-300:]})
            print("ok  " if ok else "FAIL", target.name, flush=True)
    music = SID / "blacksilver_title_music.sid"            # native tune from tools/trace_music.py; ends after 4993 frames
    if music.exists() and only in music.name:
        target = OUT / "blacksilver_title_music.wav"
        result = subprocess.run([player, "-q", "-os1", "-t90", "-p16", f"-w{target}", *extra, str(music)], capture_output=True, text=True)
        ok = result.returncode == 0 and target.exists() and target.stat().st_size > 44
        log.append({"wav": target.name, "sid": music.name, "subtune": 1, "request": "title music", "seconds": 90, "ok": ok,
                    "stderr": result.stderr.strip()[-300:]})
        print("ok  " if ok else "FAIL", target.name, flush=True)
    (OUT / "render_log.json").write_text(json.dumps({"command_extra": extra, "renders": log}, indent=1) + "\n")
    print(sum(r["ok"] for r in log), "of", len(log), "rendered")


if __name__ == "__main__":
    main()
