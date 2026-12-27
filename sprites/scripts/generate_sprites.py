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


def build_step_prompt(step: dict) -> str:
    return f"""Edit this pixel art sprite sheet image (aspect ratio 3:2, 1536x1024). It is a finished character of a game, standing, in three views.

KEEP EXACTLY:
- The person: {step['keep']}.
- The exact layout, positions and scale of the three figures in a horizontal row: left = side profile facing right, center = front view, right = back view.
- The exact pixel art style: large crisp square pixels (same pixel block size), thin dark outline, crisp simple pixel shading.
- The completely flat pure magenta background (#FF00FF) with nothing else in the image (no shadows, no ground, no text, no artifacts).
- Do NOT make the figures taller or more realistic, do NOT add extra detail, and do NOT smooth or anti-alias the pixels.

CHANGE ONLY THE LEGS AND ARMS. {step['what']}
- Left figure (side view, facing right): {step['change']['side']}
- Center figure (front view): {step['change']['front']}
- Right figure (back view): {step['change']['back']}
"""


GROUND = {"magenta": "pure magenta background (#FF00FF)", "green": "pure green background (#00FF00)"}


def build_single_prompt(entry: dict, start: str, has_original: bool) -> str:
    """One creature or thing. start "edit": the first image is changed into it. "manner": it only shows how to draw."""
    key = GROUND[entry.get("chroma_key", "magenta")]
    exclusions = ", ".join(entry.get("exclusions", [])) or "none"
    where = "standing on the same line" if entry.get("anchor") != "centre" else "in the middle of the picture"
    if start == "edit":
        first = f"""Edit the first image (pixel art, aspect ratio 3:2, 1536x1024). It shows one finished figure of a game.

KEEP EXACTLY FROM THE FIRST IMAGE:
- One figure alone, in the same place, {where}, at about the same size."""
    else:
        first = f"""Draw one new pixel art figure (aspect ratio 3:2, 1536x1024) in the manner of the first image, which shows a finished figure of the same game. Take NOTHING of what the first image shows, only how it is drawn.

KEEP EXACTLY FROM THE FIRST IMAGE:
- One figure alone, {where}, at about the same size."""
    second = "" if not has_original else """

THE SECOND IMAGE is the same subject in an old game, enlarged. Use it for silhouette, direction and colour ONLY. Do not copy its few coarse blocks as detail."""
    lines = [("What it is", "what"), ("Silhouette", "silhouette"), ("Main colour", "main_colour"), ("Stance", "stance")]
    body = "\n".join(f"- {label}: {entry[field]}" for label, field in lines if entry.get(field))
    return f"""{first}
- The exact pixel art style: large crisp square pixels (same pixel block size), thin dark outline, crisp simple pixel shading in few flat tones, high contrast.
- A completely flat {key} with nothing else in the image (no shadow, no ground, no text, no artifacts).
- Do NOT make it more realistic, do NOT add extra detail, and do NOT smooth or anti-alias the pixels.{second}

{"CHANGE WHAT IT IS" if start == "edit" else "DRAW THIS"}:
{body}
- Strictly Exclude: {exclusions}
"""


def needs(path: Path, why: str) -> Path:
    if not path.exists():
        raise SystemExit(f"{path} does not exist yet. {why}")
    return path


def list_jobs(args: argparse.Namespace) -> list[tuple[str, list[Path], str]]:
    """Every call to make: output name, pictures to send in order, prompt."""
    manifest = json.loads(Path(args.manifest or f"manifests/{args.kind}.json").read_text(encoding="utf-8"))
    chosen = set(args.only or [])
    jobs = []
    if args.kind == "steps":
        steps = {s["id"] for s in manifest}
        who, which = chosen - steps, chosen & steps
        for step in manifest:
            for cid in step["applies_to"]:
                if (not who or cid in who) and (not which or step["id"] in which):
                    sheet = needs(Path(args.done_dir) / f"{cid}.png", f"A step is made from the finished standing sheet: finish {cid} first, or choose others with --only.")
                    jobs.append((f"{cid}__{step['id']}", [sheet], build_step_prompt(step)))
        return jobs
    if args.kind in ("creatures", "things"):
        for entry in manifest:
            if chosen and entry["id"] not in chosen:
                continue
            cid, start = entry["id"], "edit"
            if entry.get("edit_of"):  # made from another finished one of its kind
                first = needs(Path(args.done_dir) / f"{entry['edit_of']}.png", f"{cid} is made from it: finish {entry['edit_of']} first, or choose others with --only.")
                if entry.get("chroma_key") == "green":
                    raise SystemExit(f"{cid}: finished sheets are on magenta, so an edit_of cannot be on green.")
            elif entry.get("master"):
                first = needs(Path(args.master_dir) / f"{entry['master']}.png", "Masters are made by books/legacy/tools/make_sprite_inputs.py.")
            else:  # nothing in the family is near: the first good one becomes the master of its kind
                first, start = needs(Path(args.master_dir) / f"{entry['manner']}.png", "It shows the manner of drawing."), "manner"
            original = Path(args.originals_dir) / f"{cid}.png"
            images = [first, original] if original.exists() else [first]
            jobs.append((cid, images, build_single_prompt(entry, start, original.exists())))
        return jobs
    for entry in manifest:
        if chosen and entry["id"] not in chosen:
            continue
        master = args.master or Path(args.master_dir) / f"{entry.get('master', 'master_reference')}.png"
        jobs.append((entry["id"], [Path(master)], build_prompt(entry)))
    return jobs


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--kind", choices=["characters", "steps", "creatures", "things"], default="characters")
    parser.add_argument("--manifest", help="Default: manifests/<kind>.json")
    parser.add_argument("--originals-dir", default="originals", help="The old game's pictures of creatures and things, enlarged")
    parser.add_argument("--done-dir", default="out_6x", help="Finished 6x sheets, from which steps, and entries with \"edit_of\", are made")
    parser.add_argument("--master-dir", default="master", help="Holds the anchors an entry names in its \"master\" field")
    parser.add_argument("--master", help="Use this one sheet for every entry instead")
    parser.add_argument("--out-dir", default="raw")
    parser.add_argument("--candidates", type=int, default=2)
    parser.add_argument("--model", default="gemini-2.5-flash-image")
    parser.add_argument("--only", nargs="*", help="Optional list of IDs to run. For steps: character IDs, step IDs, or both")
    args = parser.parse_args()
    jobs = list_jobs(args)  # before anything is paid for: stops here if a sheet is missing

    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        raise SystemExit("Set GEMINI_API_KEY in your environment first.")

    client = genai.Client(api_key=api_key)
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    for cid, images, prompt in jobs:
        for k in range(1, args.candidates + 1):
            out_path = out_dir / f"{cid}_c{k}.png"
            there = next(out_dir.glob(f"{cid}_c{k}.*"), None)  # also one that was saved as .jpg
            if there:
                print(f"[skip] {there}")
                continue
            print(f"[gen]  {cid} candidate {k}/{args.candidates} ...")
            resp = client.models.generate_content(
                model=args.model,
                contents=[*(Image.open(p) for p in images), prompt],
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
