# Pixel-Art Character Sprite Pipeline — Handover Document

This document captures the exact visual specification, anchor measurements, prompt architecture, and deterministic Python post-processing pipeline needed to generate a large, style-consistent cast of three-view RPG character sprites anchored to the final master reference sheet.

---

## 1. Master Reference Specification

![Final master reference sprite sheet](/Users/paul/.gemini/antigravity/brain/2a49a4e7-21d4-4431-bc56-5a5b081c724f/master_reference_sheet.png)

> [!IMPORTANT]
> Copy `master_reference_sheet.png` into your target project at `sprites/master/master_reference.png` and treat it as immutable. Every generated character is anchored to this file (and optionally a second approved reference, such as Landor, to anchor contrast and darker clothing palettes).

### Exact Measured Pixel Metrics

| Property | Exact Value |
| :--- | :--- |
| **Canvas size & format** | `1536 × 1024` RGB 8-bit lossless PNG (`3:2` aspect ratio) |
| **Chroma-key background** | Pure flat magenta `#FF00FF` (`RGB(255, 0, 255)`), `0` near-magenta pixels |
| **Sprite pixel size** | Exact `6 × 6` square pixels (`256 × 170` logical cells) |
| **Unified grid phase** | `x % 6 == 0`, `y % 6 == 2` across all three views |
| **Foot baseline** | `y = 794..799` (bottom pixel row ends at `y_max = 799`) |
| **Head / body proportion** | Large head (~1/3 total height), short sturdy body, simple pixel shading |
| **Outer outline target** | Avg luma `29.2–29.7`; `p10 = (44, 19, 10)`, `p50 = (51, 22, 11)`, `p90 = (58, 24, 13)` (`#2C130A`–`#3A180D`) |

### Exact Three-View Standing Anchors (`master_reference.png`)

| View | Band X (`px`) | Sprite Width | Sprite Height (`y`) | Foot X Range (`px`) | Foot Center `cx` | Normalized `cx` |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **0 — Side (facing right)** | `168..359` | `192 px` (`32` cells) | `308..799` (`82` cells) | `210..359` | `284.5` | `0.1852` |
| **1 — Front** | `624..905` | `282 px` (`47` cells) | `290..799` (`85` cells) | `672..857` | `764.5` | `0.4977` |
| **2 — Back** | `1140..1415` | `276 px` (`46` cells) | `296..799` (`84` cells) | `1188..1367` | `1277.5` | `0.8317` |

*(Bare-headed figures are ~82–85 sprite cells tall; figures wearing a cap/hat or tall headgear extend up to ~89–93 cells, with feet always locked to `y_max = 799`.)*

---

## 2. Pipeline Architecture

```mermaid
flowchart LR
    A["master_reference.png + characters.json"] --> B["Prompt Compiler"]
    B --> C["Nano Banana (Gemini Image Edit API)"]
    C --> D["Raw Candidates (JPEG ~1248x832)"]
    D --> E["normalize_sprite.py (Grid Snap + De-matte + Outline/Align)"]
    E --> F["out_6x/ (1536x1024 PNG) & out_1x/ (Native Sprite PNG)"]
    E --> G["qa/ (Metrics JSON + Contact Sheet vs Master)"]
```

Why the two-stage design is essential:
- **Stage 1 (Nano Banana / Gemini native image editing)** excels at preserving pose, sprite proportions, chibi head ratio, and three-view character consistency from a reference image.
- **Stage 2 (Deterministic Python normalizer)** solves the four known artifacts of diffusion/image-gen outputs on pixel art:
  1. JPEG compression ringing and non-integer scaling (e.g., `1248×832` at `5.2 px/cell` instead of `1536×1024` at `6.0 px/cell`).
  2. Noisy `#FF00FF` background and magenta haloing blended into dark outline pixels.
  3. Subtle standing-position drift between characters.
  4. Washed-out outlines (`avg luma ~56` vs target `~29.5`) or yellowish casts on white garments.

---

## 3. Recommended Project Layout

```text
sprites/
├── master/
│   └── master_reference.png      # Immutable 1536x1024 master sheet
├── manifests/
│   └── characters.json           # Source of truth for all cast members
├── scripts/
│   ├── generate_sprites.py       # Batch Gemini API (Nano Banana) generator
│   ├── normalize_sprite.py       # Grid snap, de-matte, align, outline match, QA
│   └── requirements.txt          # google-genai, Pillow
├── raw/                          # Unprocessed API outputs (<id>_c1.jpg, _c2.jpg...)
├── out_6x/                       # Final 1536x1024 lossless 6x6 pixel sheets
├── out_1x/                       # Final native 1x pixel sheets for the game engine
└── qa/                           # Side-by-side contact sheets + metrics report
```

---

## 4. Character Manifest Schema (`manifests/characters.json`)

Keep character definitions structured so the prompt compiler can enforce consistent rules and resolve left/right asymmetry per view automatically.

```json
[
  {
    "id": "country_man_white",
    "name": "Example Country Man",
    "identity": "A man of about 25 with a plain, open, weathered face. Lean and not muscular.",
    "head_hair": "Bare-headed, no cap or hat. Sandy hair pulled back and tied in a short tail at the nape of the neck.",
    "torso": "An undyed clean bright white tunic with short sleeves, down to mid-thigh, belted with a simple piece of tied cord. White is his colour: the tunic is the largest and brightest thing on him.",
    "legs_feet": "Tan rawhide leggings, and feet wrapped in hide.",
    "pose": {
      "side": "Arms hang naturally at his sides.",
      "front_and_back": "Both fists rest on his hips, with elbows out and a clear gap of pure magenta (#FF00FF) between each arm and the torso."
    },
    "asymmetry": [
      {
        "item": "One broad, plain gold band",
        "anatomical_side": "right",
        "location": "wrist",
        "opposite_side_note": "nothing on the left wrist"
      }
    ],
    "exclusions": [
      "no cap", "no boots", "no buckles", "no studs",
      "no bracers", "no weapon", "no cloak", "no armour"
    ],
    "post_process": {
      "clean_white_garment": true,
      "outline_target_luma": 30
    }
  }
]
```

### Anatomical Left/Right Compiler Rule

Always expand `asymmetry` explicitly into viewer coordinates inside the compiled prompt—image models frequently flip left/right unless told explicitly per view:

- **Anatomical RIGHT** (`anatomical_side == "right"`):
  - **Left figure (side view, facing right):** visible on the **near** side facing the viewer.
  - **Center figure (front view):** on the **viewer's LEFT** side.
  - **Right figure (back view):** on the **viewer's RIGHT** side.
- **Anatomical LEFT** (`anatomical_side == "left"`):
  - **Left figure (side view, facing right):** hidden or barely visible on the **far** side.
  - **Center figure (front view):** on the **viewer's RIGHT** side.
  - **Right figure (back view):** on the **viewer's LEFT** side.

---

## 5. Proven Prompt Template

Use this exact prompt structure when calling Nano Banana with `master_reference.png`:

```text
Edit the reference pixel art sprite sheet image (aspect ratio 3:2, 1536x1024).

KEEP EXACTLY FROM THE REFERENCE:
- The exact layout, positions, heights, and scale of the three figures in a horizontal row: left = side profile facing right, center = front view facing forward, right = back view facing away.
- The exact pixel art style: large crisp square pixels (same pixel block size as reference), large chibi head (~1/3 of figure height), short sturdy RPG sprite proportions, thin dark espresso outline (#33160B), crisp simple pixel shading, high contrast matching the reference.
- The completely flat pure magenta background (#FF00FF) with nothing else in the image (no shadows, no ground, no text, no artifacts).
- Do NOT make the figures taller or more realistic, do NOT add extra detail, and do NOT smooth or anti-alias the pixels.

CHANGE ONLY WHO IT IS (the exact same person in all three views):
- Identity & Build: {identity}
- Head & Hair: {head_hair}
- Torso & Garment: {torso}
- Legs & Feet: {legs_feet}
- Arm & Body Pose:
  - Left figure (side view, facing right): {pose.side}
  - Center (front view) and Right (back view): {pose.front_and_back}
- Asymmetric Details (must be 100% consistent across all three views):
  {expanded_asymmetry_lines}
- Strictly Exclude: {exclusions}
```

---

## 6. Drop-In Scripts

### `scripts/requirements.txt`

```text
google-genai>=1.0.0
Pillow>=10.0.0
```

### `scripts/generate_sprites.py`

```python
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
    parser.add_argument("--master", default="master/master_reference.png")
    parser.add_argument("--out-dir", default="raw")
    parser.add_argument("--candidates", type=int, default=2)
    parser.add_argument("--model", default="gemini-2.5-flash-image")
    parser.add_argument("--only", nargs="*", help="Optional list of character IDs to run")
    args = parser.parse_args()

    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        raise SystemExit("Set GEMINI_API_KEY in your environment first.")

    client = genai.Client(api_key=api_key)
    master_img = Image.open(args.master)
    manifest = json.loads(Path(args.manifest).read_text())
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    for entry in manifest:
        cid = entry["id"]
        if args.only and cid not in args.only:
            continue
        prompt = build_prompt(entry)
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
```

### `scripts/normalize_sprite.py`

```python
#!/usr/bin/env python3
"""
Snap raw generated sprite sheets onto the exact master 6x6 pixel grid:
1. Auto-detect sprite pixel pitch (e.g. ~5.2 px/cell on 1248x832 outputs) via Fourier edge energy.
2. Sample 3x3 interior median of each cell (eliminates JPEG ringing/smoothing).
3. Strip magenta (#FF00FF) background bleed and de-matte dark outline pixels.
4. Normalize outer silhouette outlines to match master reference darkness (avg luma ~30).
5. Align all 3 figures to master standing anchors (x%6==0, y%6==2, foot bottom y=799).
6. Save lossless 6x PNG (1536x1024), native 1x PNG (256x170), QA metrics, and master comparison.
"""

import argparse
import json
import math
import statistics
from pathlib import Path
from PIL import Image

# Exact measured anchors from master_reference.png (1536x1024, 6x6 cells, x%6==0, y%6==2)
CANVAS_W, CANVAS_H = 1536, 1024
CELL = 6
FOOT_BOTTOM_Y = 799       # bottom-most pixel row = 794..799
GRID_X_MOD = 0            # unified global x%6 == 0
GRID_Y_MOD = 2            # unified global y%6 == 2
MASTER_FOOT_CX = [284.5, 764.5, 1277.5]  # Side, Front, Back


def luma(c: tuple[int, int, int]) -> float:
    return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]


def detect_pitch(img: Image.Image) -> tuple[float, float, float, float]:
    """Find dominant sprite-pixel period & phase (px, phase_x, py, phase_y)."""
    w, h = img.size
    px = img.load()
    # Focus on central vertical band containing the three figures
    y0, y1 = int(h * 0.20), int(h * 0.82)
    x0, x1 = int(w * 0.08), int(w * 0.92)
    ex = [0.0] * (x1 - x0)
    ey = [0.0] * (y1 - y0)
    for y in range(y0, y1):
        for x in range(x0, x1):
            r, g, b = px[x, y]
            rl, gl, bl = px[x - 1, y]
            ru, gu, bu = px[x, y - 1]
            ex[x - x0] += abs(r - rl) + abs(g - gl) + abs(b - bl)
            ey[y - y0] += abs(r - ru) + abs(g - gu) + abs(b - bu)

    def best_period(profile: list[float], start: int) -> tuple[float, float]:
        best = (0.0, 6.0, 0.0)
        # Search periods proportional to canvas width (expected ~w/240 to ~w/260)
        p_min = max(2.5, w / 300.0)
        p_max = min(10.0, w / 180.0)
        steps = int((p_max - p_min) / 0.025)
        for i in range(steps + 1):
            p = p_min + i * 0.025
            re = sum(profile[k] * math.cos(2 * math.pi * (start + k) / p) for k in range(len(profile)))
            im = sum(profile[k] * math.sin(2 * math.pi * (start + k) / p) for k in range(len(profile)))
            mag = math.hypot(re, im)
            if mag > best[0]:
                phase = (math.atan2(im, re) / (2 * math.pi) * p) % p
                best = (mag, p, phase)
        return best[1], best[2]

    px_p, phase_x = best_period(ex, x0)
    py_p, phase_y = best_period(ey, y0)
    return px_p, phase_x, py_p, phase_y


def extract_clean_grid(img: Image.Image) -> tuple[list[list[tuple[int, int, int]]], dict]:
    w, h = img.size
    px = img.load()
    pitch_x, phase_x, pitch_y, phase_y = detect_pitch(img)
    gw = int(round(w / pitch_x))
    gh = int(round(h / pitch_y))

    grid = [[(255, 0, 255)] * gw for _ in range(gh)]
    for gy in range(gh):
        cy = int(round(phase_y + (gy + 0.5) * pitch_y))
        for gx in range(gw):
            cx = int(round(phase_x + (gx + 0.5) * pitch_x))
            rs, gs, bs = [], [], []
            for dy in (-1, 0, 1):
                yy = max(0, min(h - 1, cy + dy))
                for dx in (-1, 0, 1):
                    xx = max(0, min(w - 1, cx + dx))
                    r, g, b = px[xx, yy]
                    rs.append(r); gs.append(g); bs.append(b)
            r = int(statistics.median(rs))
            g = int(statistics.median(gs))
            b = int(statistics.median(bs))
            if r > 150 and b > 135 and (min(r, b) - g) >= 75:
                grid[gy][gx] = (255, 0, 255)
            else:
                grid[gy][gx] = (r, g, b)

    # De-matte magenta bleed on outline cells touching background
    for gy in range(gh):
        for gx in range(gw):
            c = grid[gy][gx]
            if c == (255, 0, 255):
                continue
            r, g, b = c
            touches_bg = any(
                0 <= gy + dy < gh and 0 <= gx + dx < gw and grid[gy + dy][gx + dx] == (255, 0, 255)
                for dy in (-1, 0, 1) for dx in (-1, 0, 1)
            )
            if touches_bg and b > g + 4 and r > g + 10:
                t = max(0.0, min(0.6, (b - g + 4) / 255.0))
                if t >= 0.38:
                    grid[gy][gx] = (255, 0, 255)
                else:
                    inv = 1.0 / (1.0 - t)
                    rn = max(0, min(255, int(round((r - 255.0 * t) * inv))))
                    gn = max(0, min(255, int(round(g * inv))))
                    bn = max(0, min(255, int(round((b - 255.0 * t) * inv))))
                    if bn > gn:
                        bn = max(0, gn - 4)
                    grid[gy][gx] = (rn, gn, bn)

    meta = {"pitch_x": round(pitch_x, 3), "pitch_y": round(pitch_y, 3), "grid_w": gw, "grid_h": gh}
    return grid, meta


def normalize_outlines(grid: list[list[tuple[int, int, int]]], target_luma: float = 30.0) -> None:
    """Deepen washed-out outer silhouette borders to match master outline weight."""
    gh, gw = len(grid), len(grid[0])
    outer_coords = []
    for gy in range(gh):
        for gx in range(gw):
            if grid[gy][gx] == (255, 0, 255):
                continue
            if any(
                nx < 0 or nx >= gw or ny < 0 or ny >= gh or grid[ny][nx] == (255, 0, 255)
                for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1)]
                for nx, ny in [(gx + dx, gy + dy)]
            ):
                outer_coords.append((gx, gy))
    if not outer_coords:
        return
    avg_l = sum(luma(grid[gy][gx]) for gx, gy in outer_coords) / len(outer_coords)
    if avg_l <= target_luma + 4.0:
        return
    scale = target_luma / avg_l
    for gx, gy in outer_coords:
        r, g, b = grid[gy][gx]
        if luma((r, g, b)) < 120:
            grid[gy][gx] = (
                max(36, min(60, int(round(r * scale)))),
                max(14, min(28, int(round(g * scale * 0.92)))),
                max(8,  min(16, int(round(b * scale * 0.85)))),
            )
        else:
            grid[gy][gx] = (50, 22, 11)


def render_aligned(grid: list[list[tuple[int, int, int]]]) -> tuple[Image.Image, Image.Image, dict]:
    gh, gw = len(grid), len(grid[0])
    bands = [(0, gw // 3), (gw // 3, 2 * gw // 3), (2 * gw // 3, gw)]

    out_6x = Image.new("RGB", (CANVAS_W, CANVAS_H), (255, 0, 255))
    px6 = out_6x.load()

    # Native 1x sheet (256 x 170) corresponding to x = 0..1535 step 6, y = 2..1021 step 6
    out_1x = Image.new("RGB", (CANVAS_W // CELL, (CANVAS_H - GRID_Y_MOD) // CELL), (255, 0, 255))
    px1 = out_1x.load()

    fig_reports = []
    for fi, (bx0, bx1) in enumerate(bands):
        xs = [gx for gy in range(gh) for gx in range(bx0, bx1) if grid[gy][gx] != (255, 0, 255)]
        ys = [gy for gy in range(gh) for gx in range(bx0, bx1) if grid[gy][gx] != (255, 0, 255)]
        if not xs:
            raise ValueError(f"Figure band {fi} is empty!")
        minx, maxx, miny, maxy = min(xs), max(xs), min(ys), max(ys)

        # Foot center from bottom 3 sprite rows
        fxs = [gx for gy in range(maxy - 2, maxy + 1) for gx in range(bx0, bx1) if grid[gy][gx] != (255, 0, 255)]
        fcx = (min(fxs) + max(fxs) + 1) / 2.0

        oy = (FOOT_BOTTOM_Y - (CELL - 1)) - maxy * CELL  # ensures bottom row covers 794..799 (y%6==2)
        ox_ideal = MASTER_FOOT_CX[fi] - fcx * CELL
        ox = round((ox_ideal - GRID_X_MOD) / CELL) * CELL + GRID_X_MOD

        for gy in range(miny, maxy + 1):
            for gx in range(minx, maxx + 1):
                rgb = grid[gy][gx]
                if rgb == (255, 0, 255):
                    continue
                px0 = ox + gx * CELL
                py0 = oy + gy * CELL
                if 0 <= px0 <= CANVAS_W - CELL and 0 <= py0 <= CANVAS_H - CELL:
                    for dy in range(CELL):
                        for dx in range(CELL):
                            px6[px0 + dx, py0 + dy] = rgb
                    px1[px0 // CELL, (py0 - GRID_Y_MOD) // CELL] = rgb

        fig_reports.append({
            "view": fi,
            "cells_w": maxx - minx + 1,
            "cells_h": maxy - miny + 1,
            "out_x": [ox + minx * CELL, ox + (maxx + 1) * CELL - 1],
            "out_y": [oy + miny * CELL, oy + (maxy + 1) * CELL - 1],
        })

    return out_6x, out_1x, {"figures": fig_reports}


def make_qa_strip(master_path: Path, candidate_6x: Image.Image, out_path: Path) -> None:
    master = Image.open(master_path).convert("RGB")
    strip = Image.new("RGB", (980, 600), (255, 0, 255))
    strip.paste(master.crop((610, 240, 920, 815)), (15, 15))
    strip.paste(candidate_6x.crop((610, 240, 920, 815)), (340, 15))
    strip.paste(candidate_6x.crop((145, 240, 395, 815)), (680, 15))
    strip.save(out_path)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("input_image", type=Path)
    parser.add_argument("--out-6x", type=Path, required=True)
    parser.add_argument("--out-1x", type=Path, required=True)
    parser.add_argument("--master", type=Path, default=Path("master/master_reference.png"))
    parser.add_argument("--qa-dir", type=Path, default=Path("qa"))
    parser.add_argument("--normalize-outlines", action="store_true", default=True)
    args = parser.parse_args()

    img = Image.open(args.input_image).convert("RGB")
    grid, meta = extract_clean_grid(img)
    if args.normalize_outlines:
        normalize_outlines(grid, target_luma=30.0)
    out_6x, out_1x, report = render_aligned(grid)

    args.out_6x.parent.mkdir(parents=True, exist_ok=True)
    args.out_1x.parent.mkdir(parents=True, exist_ok=True)
    out_6x.save(args.out_6x)
    out_1x.save(args.out_1x)

    args.qa_dir.mkdir(parents=True, exist_ok=True)
    stem = args.out_6x.stem
    if args.master.exists():
        make_qa_strip(args.master, out_6x, args.qa_dir / f"{stem}_compare.png")

    qa_report = {**meta, **report}
    (args.qa_dir / f"{stem}_metrics.json").write_text(json.dumps(qa_report, indent=2))
    print(json.dumps(qa_report, indent=2))


if __name__ == "__main__":
    main()
```

---

## 7. Review & Calibration Playbook

When reviewing `qa/<id>_compare.png` next to `master_reference.png`:

1. **Never re-roll the model for pure color/contrast tweaks.**  
   Once a candidate has the right silhouette, pose, hair, and anatomical left/right accuracy, do color/contrast adjustments (brighter whites, warmer skin, deeper shadows, darker outlines) directly on the `1×` / `6×` pixel grid in Python. This guarantees zero pose or geometry drift.
2. **Watch for the 4 common generation failure modes:**
   - **Left/right swap** on asymmetric items (check side, front, and back views together).
   - **Warm/dingy white cloth:** desaturate tunic cells (`s *= 0.12`) and lift highlights to `v = 0.93..0.995` while keeping neutral-grey fold shadows (`v = 0.42..0.75`).
   - **Soft/muddy sclera** on front-view eyes: preserve crisp neutral-grey/off-white eye whites (`#D6CCC4` / `#B0A69E`) during any skin-darkening pass.
   - **Height drift:** bare-headed adults should land at `80–86` sprite cells tall; capped/hatted figures at `88–94` cells. Flag anything outside ±6 cells of the target height.
3. **Keep two master anchors if your cast spans light and dark outfits:**  
   Use this white-tunic `master_reference.png` for bare-headed / bright-garment / arms-akimbo characters, and Landor's sheet when you want darker leather/armored/hatted silhouettes—both share the exact same `6×6` grid and `y_max = 799` baseline.

---

## 8. Kickoff Prompt for Your Target Project Workspace

Paste this into a fresh agent session inside your game/art repository after copying `master_reference_sheet.png` to `sprites/master/master_reference.png`:

> Read `sprite_pipeline_handover.md` and inspect `sprites/master/master_reference.png`. Scaffold the `sprites/` directory structure (`master/`, `manifests/`, `scripts/`, `raw/`, `out_6x/`, `out_1x/`, `qa/`), install `google-genai` and `Pillow`, and set up `generate_sprites.py` and `normalize_sprite.py` from the handover doc. Verify `normalize_sprite.py` against `sprites/master/master_reference.png` first (round-trip identity check), then help me populate `manifests/characters.json` for our first batch of characters.
