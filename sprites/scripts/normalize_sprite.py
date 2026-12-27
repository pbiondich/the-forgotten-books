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
CENTRE_Y = 511.5                         # Things without a floor (a card, a coin) are centered on the canvas
ONE_VIEW_CX = 764.5                      # A creature alone on its sheet stands where the front view stands
MASTER_HEAD_CX = [278.5, 764.5, 1277.5]  # Middle of the top 20 sprite rows; for steps, where a foot is lifted
HEAD_ROWS = 20


def is_ground(r: int, g: int, b: int, key: str) -> bool:
    """A sampled cell of the chroma-key background. Purple things stand on green."""
    if key == "green":
        return g > 135 and (g - max(r, b)) >= 75
    return r > 150 and b > 135 and (min(r, b) - g) >= 75


def luma(c: tuple[int, int, int]) -> float:
    return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]


def detect_pitch(img: Image.Image, fixed_pitch: float | None = None) -> tuple[float, float, float, float]:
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

    if fixed_pitch is not None:
        def phase_at(profile: list[float], start: int, p: float) -> float:
            re = sum(profile[k] * math.cos(2 * math.pi * (start + k) / p) for k in range(len(profile)))
            im = sum(profile[k] * math.sin(2 * math.pi * (start + k) / p) for k in range(len(profile)))
            return (math.atan2(im, re) / (2 * math.pi) * p) % p
        return fixed_pitch, phase_at(ex, x0, fixed_pitch), fixed_pitch, phase_at(ey, y0, fixed_pitch)

    def best_period(profile: list[float], start: int, near: float | None = None) -> tuple[float, float]:
        best = (0.0, 6.0, 0.0)
        # Search periods proportional to canvas width (expected ~w/240 to ~w/260)
        p_min = max(2.5, w / 300.0)
        p_max = min(10.0, w / 180.0)
        if near:
            p_min, p_max = near - 0.012, near + 0.012
        steps = int((p_max - p_min) / 0.025)
        for i in range(steps + 1):
            p = p_min + i * 0.025
            re = sum(profile[k] * math.cos(2 * math.pi * (start + k) / p) for k in range(len(profile)))
            im = sum(profile[k] * math.sin(2 * math.pi * (start + k) / p) for k in range(len(profile)))
            mag = math.hypot(re, im)
            if mag > best[0]:
                phase = (math.atan2(im, re) / (2 * math.pi) * p) % p
                best = (mag, p, phase)
        # Second look, close around the best step: 0.025 px is too coarse. On an exact 6.0 sheet the
        # steps are 5.995 and 6.02, and 6.02 drifts by five pixels over the width of the canvas.
        coarse = best[1]
        for i in range(-25, 26):
            p = coarse + i * 0.001
            re = sum(profile[k] * math.cos(2 * math.pi * (start + k) / p) for k in range(len(profile)))
            im = sum(profile[k] * math.sin(2 * math.pi * (start + k) / p) for k in range(len(profile)))
            mag = math.hypot(re, im)
            if mag > best[0]:
                phase = (math.atan2(im, re) / (2 * math.pi) * p) % p
                best = (mag, p, phase)
        return best[1], best[2]

    py_p, phase_y = best_period(ey, y0)
    # Sprite pixels are square. Down the sheet the pitch is found exactly; across it, the wide gaps between
    # the three figures pull it off by up to one per cent, so it is only looked for close to the other.
    px_p, phase_x = best_period(ex, x0, near=py_p)
    return px_p, phase_x, py_p, phase_y


# What a creature of each size class may measure, in cells: least and most width, least and most height.
SIZE_CLASSES = {"upright": (45, 96, 72, 96), "large": (70, 96, 72, 96), "wide": (70, 96, 50, 88)}


def extract_clean_grid(img: Image.Image, fixed_pitch: float | None = None, key: str = "magenta") -> tuple[list[list[tuple[int, int, int]]], dict]:
    w, h = img.size
    px = img.load()
    pitch_x, phase_x, pitch_y, phase_y = detect_pitch(img, fixed_pitch=fixed_pitch)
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
            if is_ground(r, g, b, key):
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
            if key == "green":
                # The same for green: more green than either neighbor color is bleed
                if touches_bg and g > max(r, b) + 10:
                    t = max(0.0, min(0.6, (g - max(r, b)) / 255.0))
                    if t >= 0.38:
                        grid[gy][gx] = (255, 0, 255)
                    else:
                        inv = 1.0 / (1.0 - t)
                        rn = max(0, min(255, int(round(r * inv))))
                        bn = max(0, min(255, int(round(b * inv))))
                        gn = max(0, min(255, int(round((g - 255.0 * t) * inv))))
                        grid[gy][gx] = (rn, min(gn, max(rn, bn)), bn)
                continue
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


def measure_standing(path: Path) -> tuple[list[float], list[int]]:
    """Head centers (px) and heights (cells) of a finished 6x standing sheet, for the steps made from it."""
    img = Image.open(path).convert("RGB")
    centers, heights = [], []
    for b in range(3):
        cells = [
            (x, y)
            for y in range(GRID_Y_MOD, CANVAS_H - CELL + 1, CELL)
            for x in range(b * CANVAS_W // 3, (b + 1) * CANVAS_W // 3)
            if x % CELL == 0 and img.getpixel((x, y)) != (255, 0, 255)
        ]
        top, bottom = min(y for _, y in cells), max(y for _, y in cells)
        xs = [x for x, y in cells if y < top + HEAD_ROWS * CELL]
        centers.append((min(xs) + max(xs) + CELL - 1) / 2.0)
        heights.append((bottom - top) // CELL + 1)
    return centers, heights


def render_aligned(
    grid: list[list[tuple[int, int, int]]],
    align: str = "feet",
    standing: Path | None = None,
    views: int = 3,
    size_class: str | None = None,
) -> tuple[Image.Image, Image.Image, dict]:
    """align "feet": foot centers on the master's. "head": head centers on those of the standing sheet (or the master).
    views 1: one creature, the middle of its whole width on ONE_VIEW_CX, since its feet may stand anywhere under it.
    align "centre": the same, and the middle of its height on CENTRE_Y, for things that do not stand on a floor."""
    gh, gw = len(grid), len(grid[0])
    bands = [(0, gw // 3), (gw // 3, 2 * gw // 3), (2 * gw // 3, gw)] if views == 3 else [(0, gw)]

    out_6x = Image.new("RGB", (CANVAS_W, CANVAS_H), (255, 0, 255))
    px6 = out_6x.load()

    # Native 1x sheet (256 x 170) corresponding to x = 0..1535 step 6, y = 2..1021 step 6
    out_1x = Image.new("RGB", (CANVAS_W // CELL, (CANVAS_H - GRID_Y_MOD) // CELL), (255, 0, 255))
    px1 = out_1x.load()

    head_cx, standing_h = measure_standing(standing) if standing else (MASTER_HEAD_CX, None)
    fig_reports = []
    for fi, (bx0, bx1) in enumerate(bands):
        xs = [gx for gy in range(gh) for gx in range(bx0, bx1) if grid[gy][gx] != (255, 0, 255)]
        ys = [gy for gy in range(gh) for gx in range(bx0, bx1) if grid[gy][gx] != (255, 0, 255)]
        if not xs:
            raise ValueError(f"Figure band {fi} is empty!")
        minx, maxx, miny, maxy = min(xs), max(xs), min(ys), max(ys)

        # Foot center from bottom 3 sprite rows; head center from the top 20
        rows = range(maxy - 2, maxy + 1) if align == "feet" else range(miny, miny + HEAD_ROWS)
        fxs = [gx for gy in rows for gx in range(bx0, bx1) if grid[gy][gx] != (255, 0, 255)]
        fcx = (min(fxs) + max(fxs) + 1) / 2.0
        target_cx = MASTER_FOOT_CX if align == "feet" else head_cx
        if views == 1:
            fcx, target_cx = (minx + maxx + 1) / 2.0, [ONE_VIEW_CX]

        oy = (FOOT_BOTTOM_Y - (CELL - 1)) - maxy * CELL  # ensures bottom row covers 794..799 (y%6==2)
        if align == "centre":
            oy_ideal = CENTRE_Y - (miny + maxy + 1) / 2.0 * CELL
            oy = round((oy_ideal - GRID_Y_MOD) / CELL) * CELL + GRID_Y_MOD
        ox_ideal = target_cx[fi] - fcx * CELL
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

    # Section 7 of the handover: bare-headed adults 80..86 cells, hatted 88..94; anything 6 outside is flagged.
    flags = [
        f"view {f['view']}: {f['cells_h']} cells tall. Not on the master's scale: re-roll, do not resize"
        for f in fig_reports if views == 3 and not 74 <= f["cells_h"] <= 100
    ]
    # A creature may be low or narrow, but its longer side fills most of a 96-cell square.
    flags += [
        f"{f['cells_w']} x {f['cells_h']} cells. The longer side should be 60 to 96: re-roll, do not resize"
        for f in fig_reports if views == 1 and align != "centre" and not 60 <= max(f["cells_w"], f["cells_h"]) <= 96
    ]
    if size_class:
        w0, w1, h0, h1 = SIZE_CLASSES[size_class]
        flags += [
            f"{f['cells_w']} x {f['cells_h']} cells. A creature of the class {size_class} is {w0} to {w1} wide and {h0} to {h1} tall"
            for f in fig_reports if not (w0 <= f["cells_w"] <= w1 and h0 <= f["cells_h"] <= h1)
        ]
    if standing_h:
        flags += [
            f"view {f['view']}: {f['cells_h']} cells tall, {h} when standing. A step stays within 3"
            for f, h in zip(fig_reports, standing_h) if abs(f["cells_h"] - h) > 3
        ]
    return out_6x, out_1x, {"figures": fig_reports, "flags": flags}


def make_qa_strip(master_path: Path, candidate_6x: Image.Image, out_path: Path, views: int = 3) -> None:
    master = Image.open(master_path).convert("RGB")
    if views == 1:  # the sheet it was made from, and the new one
        strip = Image.new("RGB", (1300, 640), (255, 0, 255))
        strip.paste(master.crop((460, 200, 1070, 815)), (15, 15))
        strip.paste(candidate_6x.crop((460, 200, 1070, 815)), (670, 15))
        strip.save(out_path)
        return
    strip = Image.new("RGB", (1310, 600), (255, 0, 255))
    strip.paste(master.crop((610, 240, 920, 815)), (15, 15))
    strip.paste(candidate_6x.crop((610, 240, 920, 815)), (340, 15))
    strip.paste(candidate_6x.crop((145, 240, 395, 815)), (680, 15))
    strip.paste(candidate_6x.crop((1125, 240, 1435, 815)), (985, 15))
    strip.save(out_path)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("input_image", type=Path)
    parser.add_argument("--out-6x", type=Path, required=True)
    parser.add_argument("--out-1x", type=Path, required=True)
    parser.add_argument("--master", type=Path, default=Path("master/master_reference.png"))
    parser.add_argument("--qa-dir", type=Path, default=Path("qa"))
    parser.add_argument("--align", choices=["feet", "head", "centre"], default="feet", help="head: for steps, where a foot is off the ground. centre: for things without a floor, with --views 1")
    parser.add_argument("--standing", type=Path, help="With --align head: the finished 6x standing sheet the step was made from")
    parser.add_argument("--views", type=int, choices=[1, 3], default=3, help="1: one creature or thing alone on the sheet")
    parser.add_argument("--size-class", choices=list(SIZE_CLASSES), help="With --views 1: flags a creature that is too large or small for its class")
    parser.add_argument("--key", choices=["magenta", "green"], default="magenta", help="Background of the input. The output is always on magenta")
    parser.add_argument("--normalize-outlines", action="store_true", default=True)
    parser.add_argument("--pitch", type=float, default=None, help="Override auto-detected sprite pitch (e.g. 4.875 for 1248x832 edits of the 256-cell master)")
    args = parser.parse_args()

    img = Image.open(args.input_image).convert("RGB")
    grid, meta = extract_clean_grid(img, fixed_pitch=args.pitch, key=args.key)
    if args.normalize_outlines:
        normalize_outlines(grid, target_luma=30.0)
    out_6x, out_1x, report = render_aligned(grid, args.align, args.standing, args.views, args.size_class)

    args.out_6x.parent.mkdir(parents=True, exist_ok=True)
    args.out_1x.parent.mkdir(parents=True, exist_ok=True)
    out_6x.save(args.out_6x)
    out_1x.save(args.out_1x)

    args.qa_dir.mkdir(parents=True, exist_ok=True)
    stem = args.out_6x.stem
    if args.master.exists():
        make_qa_strip(args.master, out_6x, args.qa_dir / f"{stem}_compare.png", args.views)

    qa_report = {**meta, **report}
    (args.qa_dir / f"{stem}_metrics.json").write_text(json.dumps(qa_report, indent=2))
    print(json.dumps(qa_report, indent=2))


if __name__ == "__main__":
    main()
