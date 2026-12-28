"""Measures what tools/page/listen.ts recorded: which piece sounds when, how like the piece it is, how loud, and whether anything clicks.

  python3 -I tools/page/hear.py RECORDINGS REFERENCES NAME...

REFERENCES holds land.f32 (`twice`), museum.f32 as tools/music/render.ts writes them, and orch.f32, the theme's recording as 44100 samples a second in two channels (ffmpeg -ar 44100 -ac 2 -f f32le). In a recording -0 is the band and -1 the chip; with one file only it is the chip. Needs numpy and scipy.
"""
import json
import os
import sys

import numpy as np
from scipy.signal import correlate

HERE, REFS, NAMES = sys.argv[1], sys.argv[2], sys.argv[3:]
db = lambda x: -120 if len(x) == 0 else round(20 * np.log10(np.sqrt(np.mean(np.square(x, dtype=np.float64))) + 1e-6), 1)
refs = {}
for n in ("orch", "land", "museum"):
    x = np.fromfile(f"{REFS}/{n}.f32", dtype=np.float32).reshape(-1, 2).mean(axis=1)
    refs[n] = np.concatenate([x, x]) if n == "museum" else x


def likest(x):
    """The piece this stretch comes from, where in it, and the likeness (1 is the same)."""
    best = (0, None, 0)
    for n, r in refs.items():
        c = correlate(r, x, "valid", method="fft")
        power = np.concatenate([[0], np.cumsum(np.square(r, dtype=np.float64))])
        c = c / (np.sqrt(np.maximum(power[len(x):] - power[:-len(x)], 1e-9)) * np.linalg.norm(x) + 1e-9)
        k = int(np.argmax(c))
        best = max(best, (float(c[k]), n, k / rate), key=lambda b: b[0])
    return best


def clicks(x):
    """Places where the sound leaps as music does not: the second difference far above what surrounds it."""
    d = np.abs(np.diff(x, 2))
    m = 441
    n = len(d) // m
    top = d[:n * m].reshape(n, m).max(axis=1)
    around = np.array([np.median(top[max(0, i - 10):i + 11]) for i in range(n)])
    return [round(i * m / rate, 2) for i in range(n) if top[i] > 0.004 and top[i] > 12 * around[i]]


for name in NAMES:
    told = json.load(open(f"{HERE}/{name}.json"))
    rate = told["rate"]
    parts = [np.fromfile(f"{HERE}/{name}-{i}.f32", dtype=np.float32) for i in range(4) if os.path.exists(f"{HERE}/{name}-{i}.f32")]
    band, chip = (parts[0], parts[1]) if len(parts) > 1 else (np.zeros(0, np.float32), parts[0])
    print(f"== {name}: highest point of all together {np.abs(np.fromfile(f'{HERE}/{name}.f32', dtype=np.float32)).max():.2f}, tapes fetched {len(told['fetched'])}")
    for t, w in told["notes"]:
        print(f"   {t / 1000:7.1f} s  {w}")
    long = int(4 * rate)
    for a in range(0, max(len(band), len(chip)), long):
        b, c = band[a:a + long], chip[a:a + long]
        line = f"   {a / rate:5.0f} s  band {db(b):6} dB  chip {db(c):6} dB"
        if len(b) == long and db(b) > -65:
            s, n, at = likest(b)
            line += f"   {n} from {at:.1f} s, likeness {s:.3f}"
        if np.abs(c).max(initial=0) > 0.02:
            line += f"   chip's highest {np.abs(c).max():.2f}, band's {np.abs(b).max(initial=0):.2f}"
        print(line)
    if len(band):
        print("   leaps in the band:", clicks(band) or "none", "  in the pieces themselves:", {n: len(clicks(r[: 60 * rate])) for n, r in refs.items()})
