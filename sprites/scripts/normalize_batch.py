#!/usr/bin/env python3
"""
Run normalize_sprite.py over every candidate of one kind, with the flags its manifest asks for:

    python3 scripts/normalize_batch.py --kind characters
    python3 scripts/normalize_batch.py --kind steps --only hero
    python3 scripts/normalize_batch.py --kind creatures --only pixie --pick 2

Every candidate gets its comparison and metrics in qa/. The one you pick (--pick, the first if not said)
becomes the finished sheet in out_6x/ and out_1x/. A finished sheet is not replaced without --pick or --again.
"""

import argparse
import json
import subprocess
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent


def flags_for(kind: str, entry: dict, done_dir: Path, cid: str) -> list[str]:
    if kind == "characters":
        return ["--master", f"master/{entry.get('master', 'master_reference')}.png"]
    if kind == "steps":
        standing = done_dir / f"{cid.split('__')[0]}.png"
        return ["--align", "head", "--standing", str(standing), "--master", str(standing)]
    made_from = entry.get("master") or entry.get("manner")
    source = done_dir / f"{entry['edit_of']}.png" if entry.get("edit_of") else Path("master") / f"{made_from}.png"
    flags = ["--views", "1", "--key", entry.get("chroma_key", "magenta"), "--master", str(source)]
    if entry.get("size_class"):
        flags += ["--size-class", entry["size_class"]]
    return flags + (["--align", "centre"] if entry.get("anchor") == "centre" else [])


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--kind", choices=["characters", "steps", "creatures", "things"], default="characters")
    parser.add_argument("--only", nargs="*", help="IDs; for steps also the IDs of characters")
    parser.add_argument("--pick", type=int, help="Which candidate becomes the finished sheet")
    parser.add_argument("--again", action="store_true", help="Replace finished sheets by candidate 1")
    parser.add_argument("--pitch", type=float, help="Default: the width of the picture / 256, since every sheet that is sent has 256 cells")
    parser.add_argument("--raw-dir", type=Path, default=Path("raw"))
    parser.add_argument("--done-dir", type=Path, default=Path("out_6x"))
    parser.add_argument("--small-dir", type=Path, default=Path("out_1x"))
    parser.add_argument("--qa-dir", type=Path, default=Path("qa"))
    args = parser.parse_args()

    entries = json.loads(Path(f"manifests/{args.kind}.json").read_text(encoding="utf-8"))
    if args.kind == "steps":
        todo = [(f"{who}__{e['id']}", e, {who, e["id"]}) for e in entries for who in e["applies_to"]]
    else:
        todo = [(e["id"], e, {e["id"]}) for e in entries]
    found = flagged = 0
    for cid, entry, names in todo:
        if args.only and not names & set(args.only):
            continue
        for raw in sorted(args.raw_dir.glob(f"{cid}_c*.*")):
            number = int(raw.stem.rsplit("_c", 1)[1])
            found += 1
            finished = args.done_dir / f"{cid}.png"
            keep = number == args.pick if args.pick else number == 1 and (args.again or not finished.exists())
            big, small = args.qa_dir / f"{raw.stem}.png", args.qa_dir / f"{raw.stem}_1x.png"
            run = subprocess.run(
                [sys.executable, str(HERE / "normalize_sprite.py"), str(raw), "--out-6x", str(big), "--out-1x", str(small),
                 "--qa-dir", str(args.qa_dir), "--pitch", str(args.pitch or Image.open(raw).width / 256), *flags_for(args.kind, entry, args.done_dir, cid)],
                capture_output=True, text=True)
            if run.returncode:
                print(f"[fail] {raw.name}: {run.stderr.strip().splitlines()[-1]}")
                flagged += 1
                continue
            flags = json.loads(run.stdout)["flags"]
            flagged += bool(flags)
            if keep:
                finished.parent.mkdir(parents=True, exist_ok=True)
                args.small_dir.mkdir(parents=True, exist_ok=True)
                finished.write_bytes(big.read_bytes())
                (args.small_dir / f"{cid}.png").write_bytes(small.read_bytes())
            print(f"[{'done' if keep else 'look'}] {raw.name}" + "".join(f"\n         {f}" for f in flags))
    print(f"{found} candidates, {flagged} to look at again" if found else "Nothing of this kind in raw/ yet")


if __name__ == "__main__":
    main()
