#!/usr/bin/env python3
"""Batch-generate three-view pixel-art sprite candidates using Nano Banana (Gemini API or OpenRouter)."""

import argparse
import base64
import json
import mimetypes
import os
import urllib.error
import urllib.request
from pathlib import Path


OPENROUTER_CHAT_URL = "https://openrouter.ai/api/v1/chat/completions"
OPENROUTER_MODELS_URL = "https://openrouter.ai/api/v1/models"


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


def build_step_prompt(step: dict, has_pose_guide: bool = False) -> str:
    guide = "" if not has_pose_guide else """

THE SECOND IMAGE shows the exact walking limb positions required for the LEFT figure (side view facing right). Match its arm swing and leg stride closely while keeping 100% of the character, armour, colours, and details from the FIRST image."""
    return f"""Edit the {"FIRST " if has_pose_guide else ""}pixel art sprite sheet image (aspect ratio 3:2, 1536x1024). It is a finished character of a game, standing, in three views.

KEEP EXACTLY:
- The person: {step['keep']}.
- The exact layout, positions and scale of the three figures in a horizontal row: left = side profile facing right, center = front view, right = back view.
- The exact pixel art style: large crisp square pixels (same pixel block size), thin dark outline, crisp simple pixel shading.
- The completely flat pure magenta background (#FF00FF) with nothing else in the image (no shadows, no ground, no text, no artifacts).
- Do NOT make the figures taller or more realistic, do NOT add extra detail, and do NOT smooth or anti-alias the pixels.{guide}

CHANGE ONLY THE LEGS AND ARMS. {step['what']}
- Left figure (side view, facing right): {step['change']['side']}
- Center figure (front view): {step['change']['front']}
- Right figure (back view): {step['change']['back']}
"""


GROUND = {"magenta": "pure magenta background (#FF00FF)", "green": "pure green background (#00FF00)"}


def build_single_prompt(entry: dict, start: str, has_original: bool, kind: str = "creatures") -> str:
    """One creature or thing. start "edit": the first image is changed into it. "manner": it only shows how to draw."""
    key = GROUND[entry.get("chroma_key", "magenta")]
    exclusions = ", ".join(entry.get("exclusions", [])) or "none"
    where = "standing on the EXACT same floor line" if entry.get("anchor") != "centre" else "in the middle of the picture"
    if start == "edit":
        first = f"""Edit the FIRST image (pixel art, aspect ratio 3:2, 1536x1024). It shows one finished figure of a game.

KEEP EXACTLY FROM THE FIRST IMAGE:
- One figure alone, centered horizontally, {where}, at the EXACT same compact height and width — preserve the HUGE empty flat background margins all around it. Do NOT zoom in or draw it larger than the first image (keep total footprint inside 72-94 sprite cells wide and 72-94 cells tall)."""
    else:
        first = f"""Draw one new pixel art figure (aspect ratio 3:2, 1536x1024) in the manner of the FIRST image, which shows a finished figure of the same game. Take NOTHING of what the first image shows, only how it is drawn.

KEEP EXACTLY FROM THE FIRST IMAGE:
- One figure alone, centered horizontally, {where}, at the EXACT same compact size — preserve generous empty flat background margins all around it (keep total footprint inside 94 sprite cells)."""

    if kind == "creatures":
        style_block = f"""- The EXACT rich 16-bit dark-fantasy pixel art style of the first image (Landor monster manner): crisp large square pixels (same pixel block size), thin dark espresso/black outer outline, RICH sculptural 3D pixel shading (4-5 bold tonal steps with deep dark shadows and crisp top-left highlights), gritty organic surface texture (hide, scales, fur, stone, weathered cloth, flames), and chunky, slightly stocky stylized RPG monster proportions with bold readable shapes.
- Keep it LESS realistic (no tall realistic human anatomy, no hyper-detailed concept-art tatters) and NOT flat/cartoony (no flat pastel fills, no cute smooth anime/cartoon eyes).
- Keep the creature's dominant signature colour unmistakable while adding rich natural contrasting accents (vivid/glowing eyes, teeth, worn leather, cloth, metal, deep dark shadows) just like the first image — NEVER render it as a flat monochrome cutout.
- A completely flat {key} with nothing else in the image (no shadow, no ground, no text, no artifacts).
- Do NOT smooth or anti-alias the pixels."""
        second = "" if not has_original else """

THE SECOND IMAGE is only a crude 1987 1-bit sprite of the same creature, enlarged for rough pose, direction, and signature hue reference. NEVER trace its coarse blocks, stick-figure thinness, or flat single-colour fill — reimagine it completely with the chunky 16-bit volume, sculptural shading, and natural contrasting accents of the first image."""
        lines = [
            ("What it is", "what"),
            ("Silhouette", "silhouette"),
            ("Dominant colour (with natural contrasting accents and deep shadows — NOT flat monochrome)", "main_colour"),
            ("Stance", "stance"),
        ]
    else:
        style_block = f"""- The exact pixel art style: large crisp square pixels (same pixel block size), thin dark outline, crisp sculptural 16-bit pixel shading, high contrast.
- A completely flat {key} with nothing else in the image (no shadow, no ground, no text, no artifacts).
- Do NOT make it more realistic, do NOT add extra detail, and do NOT smooth or anti-alias the pixels."""
        second = "" if not has_original else """

THE SECOND IMAGE is the same subject in an old game, enlarged. Use it for silhouette, direction and colour ONLY. Do not copy its few coarse blocks as detail."""
        lines = [("What it is", "what"), ("Silhouette", "silhouette"), ("Main colour", "main_colour"), ("Stance", "stance")]

    body = "\n".join(f"- {label}: {entry[field]}" for label, field in lines if entry.get(field))
    return f"""{first}
{style_block}{second}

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
                    pose_guide = Path(args.done_dir) / f"hero__{step['id']}.png"
                    use_guide = step["id"] == "step_far" and cid != "hero" and pose_guide.exists()
                    imgs = [sheet, pose_guide] if use_guide else [sheet]
                    jobs.append((f"{cid}__{step['id']}", imgs, build_step_prompt(step, has_pose_guide=use_guide)))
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
            jobs.append((cid, images, build_single_prompt(entry, start, original.exists(), kind=args.kind)))
        return jobs
    for entry in manifest:
        if chosen and entry["id"] not in chosen:
            continue
        master = args.master or Path(args.master_dir) / f"{entry.get('master', 'master_reference')}.png"
        jobs.append((entry["id"], [Path(master)], build_prompt(entry)))
    return jobs


def _extract_image_bytes(data_or_url: str) -> tuple[bytes, str]:
    if data_or_url.startswith("data:"):
        header, b64 = data_or_url.split(",", 1)
        mime = header.split(";")[0].split(":", 1)[1]
        ext = ".jpg" if "jpeg" in mime or "jpg" in mime else ".png"
        return base64.b64decode(b64), ext
    req = urllib.request.Request(data_or_url, headers={"User-Agent": "forgotten-books-sprites/1.0"})
    with urllib.request.urlopen(req, timeout=120) as resp:
        ctype = resp.headers.get("Content-Type", "image/png")
        ext = ".jpg" if "jpeg" in ctype or "jpg" in ctype else ".png"
        return resp.read(), ext


def generate_openrouter(api_key: str, model: str, images: list[Path], prompt: str) -> tuple[bytes, str, dict] | None:
    pictures = []  # in the order the prompt speaks of them
    for path in images:
        mime = mimetypes.guess_type(str(path))[0] or "image/png"
        b64 = base64.b64encode(path.read_bytes()).decode("ascii")
        pictures.append({"type": "image_url", "image_url": {"url": f"data:{mime};base64,{b64}"}})
    payload = {
        "model": model,
        "modalities": ["image", "text"],
        "image_config": {"aspect_ratio": "3:2"},
        "messages": [
            {
                "role": "user",
                "content": [
                    *pictures,
                    {"type": "text", "text": prompt},
                ],
            }
        ],
    }
    req = urllib.request.Request(
        OPENROUTER_CHAT_URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "X-Title": "The Forgotten Books Sprite Pipeline",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=180) as resp:
            body = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        raise SystemExit(f"OpenRouter HTTP {exc.code}: {detail}") from exc

    usage = body.get("usage") or {}
    choices = body.get("choices") or []
    if not choices:
        return None
    msg = choices[0].get("message") or {}

    for img_obj in msg.get("images") or []:
        url = (img_obj.get("image_url") or {}).get("url") or img_obj.get("url")
        if url:
            data, ext = _extract_image_bytes(url)
            return data, ext, usage

    content = msg.get("content")
    if isinstance(content, list):
        for part in content:
            if isinstance(part, dict):
                url = (part.get("image_url") or {}).get("url")
                if url:
                    data, ext = _extract_image_bytes(url)
                    return data, ext, usage
    return None


def list_openrouter_image_models() -> None:
    req = urllib.request.Request(OPENROUTER_MODELS_URL, headers={"User-Agent": "forgotten-books-sprites/1.0"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        models = json.loads(resp.read().decode("utf-8")).get("data", [])
    for m in models:
        mid = m.get("id", "")
        out_mods = (m.get("architecture") or {}).get("output_modalities") or []
        if "image" in out_mods or "image" in mid.lower():
            if mid.startswith("google/"):
                pricing = m.get("pricing") or {}
                print(f"{mid}\tpricing={pricing}")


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
    parser.add_argument("--provider", choices=["auto", "gemini", "openrouter"], default="auto")
    parser.add_argument("--model", default=None, help="Override default model for the chosen provider")
    parser.add_argument("--only", nargs="*", help="Optional list of IDs to run. For steps: character IDs, step IDs, or both")
    parser.add_argument("--list-openrouter-models", action="store_true", help="List live Google image models on OpenRouter")
    args = parser.parse_args()

    if args.list_openrouter_models:
        list_openrouter_image_models()
        return

    jobs = list_jobs(args)  # before anything is paid for: stops here if a sheet is missing

    gemini_key = os.environ.get("GEMINI_API_KEY")
    openrouter_key = os.environ.get("OPENROUTER_API_KEY")

    provider = args.provider
    if provider == "auto":
        if gemini_key:
            provider = "gemini"
        elif openrouter_key:
            provider = "openrouter"
        else:
            raise SystemExit("Set GEMINI_API_KEY or OPENROUTER_API_KEY in your environment first.")

    if provider == "gemini":
        if not gemini_key:
            raise SystemExit("Set GEMINI_API_KEY in your environment first.")
        from PIL import Image
        from google import genai
        from google.genai import types
        client = genai.Client(api_key=gemini_key)
        model = args.model or "gemini-2.5-flash-image"
    else:
        if not openrouter_key:
            raise SystemExit("Set OPENROUTER_API_KEY in your environment first.")
        client = None
        model = args.model or "google/gemini-nano-banana-3"

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    for cid, images, prompt in jobs:
        for k in range(1, args.candidates + 1):
            existing = next((p for ext in (".png", ".jpg", ".jpeg") if (p := out_dir / f"{cid}_c{k}{ext}").exists()), None)
            if existing is not None:
                print(f"[skip] {existing}")
                continue
            print(f"[gen]  {cid} candidate {k}/{args.candidates} via {provider} ({model}) ...")
            if provider == "gemini":
                resp = client.models.generate_content(
                    model=model,
                    contents=[*(Image.open(p) for p in images), prompt],
                    config=types.GenerateContentConfig(
                        response_modalities=["IMAGE"],
                        image_config=types.ImageConfig(aspect_ratio="3:2"),
                    ),
                )
                saved = False
                for part in resp.candidates[0].content.parts:
                    if part.inline_data is not None:
                        out_path = out_dir / f"{cid}_c{k}.png"
                        out_path.write_bytes(part.inline_data.data)
                        print(f"  -> saved {out_path}")
                        saved = True
                        break
                if not saved:
                    print(f"  [warn] no image returned for {cid} c{k}")
            else:
                result = generate_openrouter(openrouter_key, model, images, prompt)
                if result is None:
                    print(f"  [warn] no image returned for {cid} c{k}")
                else:
                    data, ext, usage = result
                    out_path = out_dir / f"{cid}_c{k}{ext}"
                    out_path.write_bytes(data)
                    cost = usage.get("cost")
                    pt = usage.get("prompt_tokens")
                    ct = usage.get("completion_tokens")
                    cost_str = f"${cost:.5f}" if isinstance(cost, (int, float)) else str(cost)
                    print(f"  -> saved {out_path} | cost={cost_str} (prompt_tokens={pt}, completion_tokens={ct})")


if __name__ == "__main__":
    main()
