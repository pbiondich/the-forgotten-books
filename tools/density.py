#!/usr/bin/env python3
"""How big are the pixels in a returned sheet, beside sheet 02 (the townsfolk)?

    python3 tools/density.py returns/16-figures-main.png [more sheets]

The image models draw "pixels" of any size and no true grid, so this measures the gaps between colour
edges, and divides the height of a figure by it. Sheet 02 stands about 70 pixels tall. A sheet far above that
has more detail than the rest of the game and usually a different style too. Look at it beside the townsfolk before using it. cast.py runs this by itself.
"""
import sys
import numpy as np
from PIL import Image

MOST = 125  # sheet 02 measures 71, the approved sheet 16 116; sheet 07 (137) and the first sheet 16 (182) are too fine


def density(im):
    """(commonest block, share of blocks that are half size or smaller), at 1728 wide."""
    a = np.asarray(im.convert('RGB')).astype(int)
    key = (a[..., 0] > 180) & (a[..., 2] > 120) & (a[..., 1] < 90)
    gaps = []
    for A, K in ((a, key), (a.transpose(1, 0, 2), key.T)):
        d = np.abs(np.diff(A, axis=1)).sum(2)
        e = d > 40
        e[:, 1:-1] &= (d[:, 1:-1] >= d[:, :-2]) & (d[:, 1:-1] > d[:, 2:])
        for y in range(0, len(A), 2):
            x = np.flatnonzero(e[y])
            if len(x) > 1: gaps.append(np.diff(x)[~K[y][x[:-1] + 1]])
    g = np.concatenate(gaps)
    g = g[g < 40]
    k = 1728 / im.width
    h = np.bincount(g, minlength=42).astype(float)
    top = int(h.argmax())
    near = np.arange(max(top - 1, 1), top + 2)
    return float((near * h[near]).sum() / h[near].sum() * k), float((g * k <= 3.5).mean())


def tall(im, rows, block):
    """How many of those pixels the tallest thing in a usual row stands, given the rows of the sheet."""
    a = np.asarray(im.convert('RGB')).astype(int)
    solid = ~((np.minimum(a[..., 0], a[..., 2]) - a[..., 1] > 60) & (np.abs(a[..., 0] - a[..., 2]) < 90))
    H = len(a)
    spans = []
    for j in range(rows):
        ys = np.nonzero(solid[H * j // rows:H * (j + 1) // rows].mean(1) > .01)[0]
        if len(ys): spans.append(ys.max() - ys.min() + 1)
    return float(np.median(spans)) * 1728 / im.width / block


def warn(im, name, rows=2):
    block = density(im)[0]
    n = tall(im, rows, block)
    dense = n > MOST
    print(f'{name}: pixels about {block:.1f} wide, about {n:.0f} to a figure' + ('   TOO DENSE, look at it beside sheet 02' if dense else ''))
    return dense


if __name__ == '__main__':
    sys.path.insert(0, __file__.rsplit('/', 1)[0])
    import cast, sheets
    known = {**sheets.SHEETS, **cast.PORTRAITS, **cast.FIGURES}
    for f in sys.argv[1:]:
        name = f.split('/')[-1].rsplit('.', 1)[0]
        warn(Image.open(f), name, known[name][1] if name in known else 2)
