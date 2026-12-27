"""Turn a sheet an image model sent back into 48-dot game sprites.

  python3 tools/intake.py returned.png 03-creatures-a out/

Expects the layout in sheets.py on a flat backdrop (magenta asked for, but any flat colour or real
transparency works). Writes <sheet>.png, one 48-dot square per cell in reading order, and a preview.
"""
import sys
from collections import deque
import numpy as np
from PIL import Image
from sheets import SHEETS
DOT = 48
def clear(im):
    a = np.asarray(im.convert('RGBA')).astype(int); H, W = a.shape[:2]
    if (a[..., 3] < 40).mean() > .15: return a[..., 3] > 127, a[..., :3]
    rim = np.concatenate([a[:6].reshape(-1, 4), a[-6:].reshape(-1, 4), a[:, :6].reshape(-1, 4), a[:, -6:].reshape(-1, 4)])[:, :3]; bg = np.median(rim, 0)
    if np.abs(rim - bg).max(1).mean() > 40: raise SystemExit('The backdrop is not one flat colour. Ask for a flat magenta background and no scenery.')
    rgb = a[..., :3]; far = np.sqrt(((rgb - bg) ** 2).sum(2)); solid = far > 110
    if bg[0] > 180 and bg[2] > 180 and bg[1] < 90: # magenta: also drop its darker and paler fringes
        solid &= ~((np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1] > 90) & (np.abs(rgb[..., 0] - rgb[..., 2]) < 70))
    return solid, rgb
def blobs(solid, step=4):
    """Connected lumps, found on a coarse grid; each is (cells, size)."""
    h, w = solid.shape[0] // step, solid.shape[1] // step; g = solid[:h * step, :w * step].reshape(h, step, w, step).mean((1, 3)) > .3; lab = np.zeros((h, w), int); out = []
    for y, x in zip(*np.nonzero(g)):
        if lab[y, x]: continue
        n = len(out) + 1; q = deque([(y, x)]); lab[y, x] = n; pts = []
        while q:
            j, i = q.popleft(); pts.append((j, i))
            for J, I in ((j + b, i + a_) for b in (-1, 0, 1) for a_ in (-1, 0, 1)):
                if 0 <= J < h and 0 <= I < w and g[J, I] and not lab[J, I]: lab[J, I] = n; q.append((J, I))
        out.append(np.array(pts))
    return [p * step + step // 2 for p in out if len(p) > 6], step
def cut(im, name):
    cols, rows, cells = SHEETS[name]; solid, rgb = clear(im); H, W = solid.shape; found, step = blobs(solid); mine = {}
    # a big lump belongs to the cell its middle is in; loose bits go to the nearest big lump
    big = max((len(p) for p in found), default=0); heads = [p for p in found if len(p) > big * .12]
    for p in found:
        ref = p if len(p) > big * .12 or not heads else min(heads, key=lambda q: ((q.mean(0) - p.mean(0)) ** 2).sum()); c = (ref.min(0) + ref.max(0)) / 2; k = min(rows - 1, int(c[0] / H * rows)) * cols + min(cols - 1, int(c[1] / W * cols)); mine.setdefault(k, []).append(p)
    missing = [k + 1 for k in range(len(cells)) if k not in mine]
    if missing: print('EMPTY CELLS:', missing)
    out = {}
    for k, ps in mine.items():
        if k >= len(cells): continue
        m = np.zeros_like(solid)
        for y, x in np.concatenate(ps): m[max(0, y - step):y + step, max(0, x - step):x + step] = True
        m &= solid; ys, xs = np.nonzero(m); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1; out[k] = np.dstack([rgb[y0:y1, x0:x1], m[y0:y1, x0:x1] * 255]).astype('uint8')
        if y0 == 0 or x0 == 0 or y1 == H or x1 == W: print('CUT OFF at the edge: cell', k + 1)
    if len({len(v) for v in mine.values()}) and max(p.shape[1] for p in out.values()) > W / cols * 1.35: print('TOUCHING: two figures may be joined')
    return out
def kin(name, k):
    """Cells that must share one scale: a creature's two poses, or all the hero's."""
    cols = SHEETS[name][0]; return 'all' if name[:2] in ('01',) else k // cols if name[:2] in ('11', '12') else k % cols if 'creatures' in name else k
def shrink(p, scale):
    h, w = max(1, round(p.shape[0] * scale)), max(1, round(p.shape[1] * scale)); f = p.astype(float); al = f[..., 3:] / 255
    pre = Image.fromarray((f[..., :3] * al).astype('uint8')).resize((w, h), Image.BOX); a = np.asarray(Image.fromarray(p[..., 3]).resize((w, h), Image.BOX)).astype(float) / 255
    rgb = np.asarray(pre) / np.maximum(a, .01)[..., None]; q = np.dstack([np.clip(rgb, 0, 255), (a > .45) * 255]).astype('uint8'); return q
def settle(cells, colours=28):
    """One small palette for a figure, shared by all its poses. A few places are kept for rare, vivid
    colours such as red eyes, which an ordinary palette would average away."""
    px = np.concatenate([c[c[..., 3] > 0][:, :3] for c in cells.values()]); keep = 8
    pal = np.unique(np.asarray(Image.fromarray(px[None]).quantize(colours - keep, Image.MEDIANCUT, dither=0).convert('RGB'))[0], axis=0).astype(int)
    seen, n = np.unique(px // 12, axis=0, return_counts=True); seen = np.minimum(seen[n >= 2].astype(int) * 12 + 6, 255)
    near = lambda a, b: ((a[:, None, :] - b[None]) ** 2).sum(2)
    for _ in range(keep):
        if not len(seen): break
        d = near(seen, pal).min(1); k = int(d.argmax())
        if d[k] < 900: break
        pal = np.vstack([pal, seen[k]])
    for c in cells.values(): c[..., :3] = pal[near(c[..., :3].reshape(-1, 3).astype(int), pal).argmin(1)].reshape(c.shape[0], c.shape[1], 3)
def main(src, name, out):
    raw = cut(Image.open(src), name); n = len(SHEETS[name][2]); dot = 144 if 'portraits' in name else 96 if 'map' in name else DOT; room = {}
    for k, p in raw.items(): room[kin(name, k)] = max(room.get(kin(name, k), 0), *p.shape[:2])
    small = {k: shrink(p, (dot - 1) / room[kin(name, k)]) for k, p in raw.items()}
    for g in {kin(name, k) for k in small}: settle({k: c for k, c in small.items() if kin(name, k) == g}, 40) # each creature has its own palette
    W = Image.new('RGBA', (dot * n, dot))
    for k, c in small.items(): W.paste(Image.fromarray(c), (k * dot + (dot - c.shape[1]) // 2, dot - c.shape[0]))
    W.save(f'{out}/{name}.png'); cols, rows, _ = SHEETS[name]; V = Image.new('RGBA', (cols * dot * 4, rows * dot * 4), (96, 140, 66, 255))
    for k in range(n): V.alpha_composite(W.crop((k * dot, 0, k * dot + dot, dot)).resize((dot * 4, dot * 4), 0), (k % cols * dot * 4, k // cols * dot * 4))
    V.save(f'{out}/{name}-preview.png'); print(name, 'ok:', len(small), 'of', n)
if __name__ == '__main__': main(*sys.argv[1:4])
