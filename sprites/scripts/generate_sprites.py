#!/usr/bin/env python3
"""Batch-generate three-view pixel-art sprite candidates using Nano Banana (Gemini API)."""

import argparse
import json
import os
from pathlib import Path
from PIL import Image
from google import genai
from google.genai import types


def expand_asymmetry(items: list[dict]) -> str:
    if not items:
        return "  - None (symmetrical left/right)."
    lines = []
    for it in items:
        side = it["anatomical_side"].lower()
        item = it["item"]
        loc = it["location"]
        opp = it.get("opposite_side_note", "")
        if side == "right":
            lines.append(
                f"  - {item} on anatomical RIGHT {loc} ({opp}): "
                f"LEFT figure (side facing right) = visible on the near {loc}; "
                f"CENTER figure (front) = on the VIEWER'S LEFT {loc}; "
                f"RIGHT figure (back) = on the VIEWER'S RIGHT {loc}."
            )
        else:
            lines.append(
                f"  - {item} on anatomical LEFT {loc} ({opp}): "
                f"LEFT figure (side facing right) = far side (mostly hidden); "
                f"CENTER figure (front) = on the VIEWER'S RIGHT {loc}; "
                f"RIGHT figure (back) = on the VIEWER'S LEFT {loc}."
            )
    return "\n".join(lines)


def build_prompt(entry: dict) -> str:
    exclusions = ", ".join(entry.get("exclusions", [])) or "none"
    return f"""Edit the reference pixel art sprite sheet image (aspect ratio 3:2, 1536x1024).

KEEP EXACTLY FROM THE REFERENCE:
- The exact layout, positions, heights, and scale of the three figures in a horizontal row: left = side profile facing right, center = front view facing forward, right = back view facing away.
- The exact pixel art style: large crisp square pixels (same pixel block size as reference), large chibi head (~1/3 of figure height), short sturdy RPG sprite proportions, thin dark espresso outline (#33160B), crisp simple pixel shading, high contrast matching the reference.
- The completely flat pure magenta background (#FF00FF) with nothing else in the image (no shadows, no ground, no text, no artifacts).
- Do NOT make the figures taller or more realistic, do NOT add extra detail, and do NOT smooth or anti-alias the pixels.

CHANGE ONLY WHO IT IS (the exact same person in all three views):
- Identity & Build: {entry['identity']}
- Head & Hair: {entry['head_hair']}
- Torso & Garment: {entry['torso']}
- Legs & Feet: {entry['legs_feet']}
- Arm & Body Pose:
  - Left figure (side view, facing right): {entry['pose']['side']}
  - Center (front view) and Right (back view): {entry['pose']['front_and_back']}
- Asymmetric Details (must be 100% consistent across all three views):
{expand_asymmetry(entry.get('asymmetry', []))}
- Strictly Exclude: {exclusions}
"""


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--manifest", default="manifests/characters.json")
    parser.add_argument("--master-dir", default="master", help="Holds the anchors an entry names in its \"master\" field")
    parser.add_argument("--master", help="Use this one sheet for every entry instead")
    parser.add_argument("--out-dir", default="raw")
    parser.add_argument("--candidates", type=int, default=2)
    parser.add_argument("--model", default="gemini-2.5-flash-image")
    parser.add_argument("--only", nargs="*", help="Optional list of character IDs to run")
    args = parser.parse_args()

    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        raise SystemExit("Set GEMINI_API_KEY in your environment first.")

    client = genai.Client(api_key=api_key)
    manifest = json.loads(Path(args.manifest).read_text())
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    for entry in manifest:
        cid = entry["id"]
        if args.only and cid not in args.only:
            continue
        prompt = build_prompt(entry)
        master_path = args.master or Path(args.master_dir) / f"{entry.get('master', 'master_reference')}.png"
        master_img = Image.open(master_path)
        for k in range(1, args.candidates + 1):
            out_path = out_dir / f"{cid}_c{k}.png"
            if out_path.exists():
                print(f"[skip] {out_path}")
                continue
            print(f"[gen]  {cid} candidate {k}/{args.candidates} ...")
            resp = client.models.generate_content(
                model=args.model,
                contents=[master_img, prompt],
                config=types.GenerateContentConfig(
                    response_modalities=["IMAGE"],
                    image_config=types.ImageConfig(aspect_ratio="3:2"),
                ),
            )
            saved = False
            for part in resp.candidates[0].content.parts:
                if part.inline_data is not None:
                    out_path.write_bytes(part.inline_data.data)
                    print(f"  -> saved {out_path}")
                    saved = True
                    break
            if not saved:
                print(f"  [warn] no image returned for {cid} c{k}")


if __name__ == "__main__":
    main()
