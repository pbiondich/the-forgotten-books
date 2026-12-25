"""The queen of the playing cards: python3 tools/queen.py /mnt/project-files/art-guide/returns/30-card-queen.jpg
Reads the picture dot by dot, so its JPEG noise goes, cuts her out of the magenta, closes the small holes in her hair and gives
dots the backdrop has tinted the colour of the clean dots beside them. Writes web/art/cast/queen.webp, sized like the king's."""
import sys, os
import numpy as np
from PIL import Image
a = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(float); N = a.shape[0]
def lines(axis, s=11.7): # where one dot ends and the next begins: dots are not quite even, so each line is looked for near where it should be
    d = np.abs(np.diff(a, axis=axis)).sum(2).mean(1 - axis); mid = N // 2; at = mid - 6 + int(np.argmax(d[mid - 6:mid + 6])); got = [at]
    for way in (1, -1):
        x = float(at)
        while 6 < x + way * s < N - 6:
            x += way * s; lo = int(round(x)) - 3; w = d[lo:lo + 7] * (1 - np.abs(np.arange(-3, 4)) * .08); k = lo + int(np.argmax(w)); x = k if w.max() > 1.5 * np.median(d[max(0, lo - 6):lo + 13]) else x; got.append(int(round(x)))
    return [0] + sorted(v + 1 for v in got) + [N]
ys, xs = lines(0), lines(1); print('dots', len(ys) - 1, len(xs) - 1)
def dot(j, i): y, Y, x, X = ys[j], ys[j + 1], xs[i], xs[i + 1]; m = 3 if min(Y - y, X - x) > 7 else 0; p = a[y:Y, x:X].reshape(-1, 3); return np.array([255, 255, 255.]) if (p.min(1) > 215).mean() > .16 else np.median(a[y + m:Y - m, x + m:X - m].reshape(-1, 3), 0) # a glint smaller than a dot still shines
g = np.array([[dot(j, i) for i in range(len(xs) - 1)] for j in range(len(ys) - 1)]); H, W = g.shape[:2]
pink = np.minimum(g[..., 0], g[..., 2]) - g[..., 1]; back = (pink > 110) & (np.abs(g[..., 0] - g[..., 2]) < 90)
out = np.zeros((H, W), bool); todo = [(y, x) for y in range(H) for x in range(W) if (y in (0, H - 1) or x in (0, W - 1)) and back[y, x]] # the backdrop is what reaches the picture's edge
for q in todo: out[q] = True
while todo:
    y, x = todo.pop()
    for j, i in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
        if 0 <= j < H and 0 <= i < W and back[j, i] and not out[j, i]: out[j, i] = True; todo.append((j, i))
near = np.zeros_like(out); P = np.pad(out | back, 3)
for j in range(-3, 4):
    for i in range(-3, 4): near |= P[3 + j:3 + j + H, 3 + i:3 + i + W]
red = g[..., 0] > g[..., 2] * .8; bad = ~out & (back | (near & red & (pink > 9))); print('holes', (back & ~out).sum(), 'tinted', bad.sum() - (back & ~out).sum())
hair = ~out & ~bad; fixed = g.copy()
for y, x in zip(*np.nonzero(bad)): # the nearest clean dots, matched in brightness
    r = 1
    while True:
        s = np.s_[max(0, y - r):y + r + 1, max(0, x - r):x + r + 1]
        if hair[s].sum() >= 3: break
        r += 1
    c = np.median(g[s][hair[s]], 0); k = 1 if back[y, x] else np.clip(g[y, x, 1] / max(c[1], 1), .6, 1.3); fixed[y, x] = c * k
p = np.dstack([fixed, ~out * 255.]).clip(0, 255).astype('uint8'); p[out] = 0; yy, xx = np.nonzero(~out); im = Image.fromarray(p[yy.min():yy.max() + 1, xx.min():xx.max() + 1])
room = max(im.size); sq = Image.new('RGBA', (room, room)); sq.paste(im, ((room - im.width) // 2, room - im.height)); sq.resize((512, 512), Image.NEAREST).save(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'web/art/cast/queen.webp'), lossless=True, method=6); print('size in dots', im.size)
