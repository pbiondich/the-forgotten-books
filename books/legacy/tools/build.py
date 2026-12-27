"""Rebuilds everything in data/ from the recovered original. Run from anywhere:

    python3 books/legacy/tools/build.py            writes data/ anew
    python3 books/legacy/tools/build.py --check    builds in a folder of its own and compares with data/, byte for byte

Needs Python 3.10 or later and nothing else. README.md and OPEN.md in data/ are written by hand and left alone.
"""
from __future__ import annotations

import filecmp
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
DATA = TOOLS.parent / "data"
STEPS = ["make_maps", "make_meanings", "make_tables", "make_start", "make_messages", "make_text", "make_listings", "make_sounds", "make_pictures"]
MADE = ["maps", "tables", "text", "listings", "sounds", "pictures", "start.json", "routines.json", "sounds.json"]


def build(target: Path) -> None:
    for name in MADE:
        path = target / name
        shutil.rmtree(path) if path.is_dir() else path.unlink(missing_ok=True)
    for step in STEPS:
        began = time.time()
        # one process each: every step then starts from the same state, and the hash seed cannot order anything
        subprocess.run([sys.executable, "-B", str(TOOLS / f"{step}.py")], check=True, stdout=subprocess.DEVNULL, cwd=TOOLS, env=os.environ | {"LEGACY_DATA": str(target)})
        print(f"{step:14} {time.time() - began:5.1f} s", flush=True)


def files(root: Path) -> set[str]:
    return {str(p.relative_to(root)) for name in MADE for p in ([root / name] if (root / name).is_file() else (root / name).rglob("*")) if p.is_file()}


def main() -> int:
    if "--check" not in sys.argv:
        build(DATA)
        print(len(files(DATA)), "files")
        return 0
    with tempfile.TemporaryDirectory() as folder:
        fresh = Path(folder)
        build(fresh)
        new, old = files(fresh), files(DATA)
        differ = [f for f in sorted(new & old) if not filecmp.cmp(fresh / f, DATA / f, shallow=False)]
        print(f"{len(new)} files built, {len(old)} in data/, {len(new ^ old)} on one side only, {len(differ)} different")
        for f in sorted(new ^ old)[:20] + differ[:20]:
            print("  ", f)
        return 1 if differ or new != old else 0


if __name__ == "__main__":
    sys.exit(main())
