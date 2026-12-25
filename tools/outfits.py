"""Take the hero's armor sheets into the game: the hero of sheet 01 in other clothes, in the same 12 places.

  python3 tools/outfits.py /mnt/project-files/art-guide/returns/ [folder for the next starting picture]

Reads 40-hero-leather, 41-hero-mail, 42-hero-plate and 43-hero-winged (whichever are there) and writes web/art/outfits48.png and
outfits96.png, one row for each look in that order, its pictures in the order of sheet 01. The thirteenth is the hero beaten to his
knees, from 44-hero-fallen (all four looks on one sheet, each to the right of a standing hero who is not used). Given a second folder, it also
writes each mended sheet at full size, to start the next outfit from.
"""
import sys, os
import numpy as np
from PIL import Image
from intake import blobs, clear, cut, shrink, settle
from adopt import rim, save
LOOKS = ('40-hero-leather', '41-hero-mail', '42-hero-plate', '43-hero-winged')
D = 3 # the sheets' own pixels are about 3 dots wide
def tint(c, where, k): # the outline stays as dark as it is, and a red cape keeps its colour
    v = c[..., :3].astype(float); on = where & (c[..., 3] > 0) & (v.max(2) > 62) & (v[..., 1] > v[..., 0] * .35); v[on] *= k; c[..., :3] = np.clip(v, 0, 255); return c
def lift(c, hem, left, up=4 * D):
    """One foot off the ground, seen from the front or the back: that leg slides up under the hem of the coat."""
    c = c.copy(); h, w = c.shape[:2]; xs = np.nonzero(c[h - 8, :, 3])[0]; gap = int(np.argmax(np.diff(xs))); mid = (xs[gap] + xs[gap + 1]) // 2; at = slice(0, mid) if left else slice(mid, w)
    leg = c[hem:, at].copy(); new = np.zeros_like(leg); new[:-up] = leg[up:]; c[hem:, at] = new; here = np.zeros((h, w), bool); here[hem:, at] = True; return tint(c, here, .74)
def nose(c): h = c.shape[0]; return int(np.nonzero(c[int(h * .22):int(h * .36), :, 3].any(0))[0].max()) # how far right his face reaches
def mend(p, side=219, front=234, back=228, cape=False):
    """The artist draws every step with the same leg in front, or loses the steps from the front and the back. `side`, `front` and `back`
    are the rows where the coat ends."""
    q = {k: rim(c) for k, c in p.items()}; X = lambda c: np.mgrid[:c.shape[0], :c.shape[1]]
    y, x = X(q[1]); one = tint(q[1].copy(), (y >= side) & (x < nose(q[1]) - 60), .72) # the near leg in front
    y, x = X(q[2]); two = tint(q[2].copy(), (y >= side) & (x >= nose(q[2]) - 60), .72) # and behind
    if not cape: # under the body of the short step, whose far arm hangs
        body = q[3]; dx = nose(two) - nose(body); W = max(two.shape[1], body.shape[1] + dx); top = np.zeros((two.shape[0], W, 4), 'uint8'); top[:body.shape[0], max(0, dx):max(0, dx) + body.shape[1]] = body[:, :W - max(0, dx)]
        under = np.pad(two, ((0, 0), (0, W - two.shape[1]), (0, 0))); y, x = X(top); hand = (y >= side) & (y < side + 9) & (x < 66) & (top[..., 3] > 0); low = (y >= side) & ~hand; top[low] = under[low]; two = top
    q[1], q[2], q[3] = one, q[3], two # the game walks stride, pass, stride, stand
    for stand, hem in ((4, front), (8, back)):
        a, b, c = q[stand], q[stand + 1], q[stand + 2]; legs = lambda n: np.pad(n[hem:].astype(int), ((0, 99), (0, 99), (0, 0)))[:99, :180]; far = lambda m, n: round(np.abs(legs(m) - legs(n)).mean())
        if far(a, b) < 14: q[stand + 1], q[stand + 2] = lift(a, hem, True), lift(a, hem, False); how = 'made by lifting a foot'
        elif far(b, c) < 18: q[stand + 2] = b[:, ::-1].copy(); how = 'mirrored from one good step'
        else: how = 'as drawn'
        print('  steps', how, far(a, b), far(b, c))
        q[stand + 3] = a
    return q
def warm(c): v = c[..., :3].astype(float); return (c[..., 3] > 0) & (v[..., 0] > 150) & (v[..., 0] - v[..., 2] > 45) & (v[..., 1] > v[..., 0] * .42) # skin and blond hair, but not red cloth or brown leather
def same_man(q, first):
    """Each redraw of a redraw turns his skin and hair more orange. Bring them back to those of sheet 01, judged by his head from the front."""
    head = lambda c: c[:int(c.shape[0] * .36)][warm(c[:int(c.shape[0] * .36)])][:, :3].astype(float); at = np.arange(2, 99, 4); a, b = np.percentile(head(q[4]), at, axis=0), np.percentile(head(first), at, axis=0)
    for c in {id(c): c for c in q.values()}.values():
        on = warm(c); v = c[on][:, :3].astype(float); c[..., :3][on] = np.clip(np.stack([v[:, i] + np.interp(v[:, i], a[:, i], b[:, i] - a[:, i]) for i in range(3)], 1), 0, 255).astype('uint8')
def fallen(src):
    """The beaten hero in each look, with the hair and skin of the one in his shirt (sheet 02) and, in plate, steel boots."""
    find = lambda n: Image.open(os.path.join(src, next(f for f in sorted(os.listdir(src)) if f.startswith(n)))); solid, rgb = clear(find('44-hero-fallen')); H, W = solid.shape; found, step = blobs(solid); out = []
    face = lambda c: (lambda t: t[warm(t) & (t[..., 0].astype(int) - t[..., 2] > 90)][:, :3].astype(float))(c[:int(c.shape[0] * .6), :int(c.shape[1] * .55)]); at = np.arange(2, 99, 4); right = np.percentile(face(cut(find('02-townsfolk'), '02-townsfolk')[4]), at, axis=0)
    for k in range(4):
        x0, y0 = W // 2 * (k % 2), H // 2 * (k // 2); lump = max((p for p in found if x0 + W * .2 < p[:, 1].mean() < x0 + W * .5 and y0 < p[:, 0].mean() < y0 + H / 2), key=len); m = np.zeros_like(solid)
        for y, x in lump: m[max(0, y - step):y + step, max(0, x - step):x + step] = True
        m &= solid; ys, xs = np.nonzero(m); box = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1)); c = rim(np.dstack([rgb[box], m[box] * 255]).astype('uint8')); y, x = np.mgrid[:c.shape[0], :c.shape[1]]
        if k > 1: v = c[..., :3].astype(float); boot = (x > c.shape[1] * .865) & (y > c.shape[0] * .6) & (c[..., 3] > 0) & (v.max(2) > 62) & (v[..., 1] > v[..., 0] * .35); g = v[boot].max(1); c[..., :3][boot] = np.clip(np.stack([g * 1.12, g * 1.13, g * 1.2], 1), 0, 235)
        mine = np.percentile(face(c), at, axis=0); on = warm(c); v = c[on][:, :3].astype(float); c[..., :3][on] = np.clip(np.stack([v[:, i] + np.interp(v[:, i], mine[:, i], right[:, i] - mine[:, i]) for i in range(3)], 1), 0, 255); out.append(c)
    return out
def main(src, out=None):
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); rows = {48: [], 96: []}; first = next(f for f in os.listdir(src) if f.startswith('01-hero')); first = cut(Image.open(os.path.join(src, first)), '01-hero')[4]
    for name in LOOKS:
        f = next((f for f in sorted(os.listdir(src)) if os.path.splitext(f)[0] == name), None)
        if not f: break
        im = Image.open(os.path.join(src, f)); q = cut(im, '01-hero'); q = mend(q, 250, 250, 300, True) if 'winged' in name else mend(q); same_man(q, first); tall = max(max(c.shape[:2]) for c in q.values())
        for dot in rows: r = {k: shrink(c, (dot - 1) / tall) for k, c in q.items()}; settle(r, 64); rows[dot].append((r, {k: (nose(c) * (dot - 1) / tall, c.shape[1] * (dot - 1) / tall) for k, c in q.items() if k < 4}))
        if out: # back in the sheet's own order
            W = Image.new('RGB', im.size, (255, 0, 255)); w, h = im.size[0] // 4, im.size[1] // 3
            for k, c in q.items(): j = {2: 3, 3: 2}.get(k, k); g = Image.fromarray(c); W.paste(g, (j % 4 * w + (w - g.width) // 2, (j // 4 + 1) * h - 26 - g.height), g)
            W.save(f'{out}/{name}-mended.png')
    down = fallen(src); long = max(max(c.shape[:2]) for c in down)
    for dot, looks in rows.items():
        W = Image.new('RGBA', (dot * 13, dot * len(looks)))
        for j, (r, faces) in enumerate(looks):
            for k, c in r.items():
                x = (dot - c.shape[1]) // 2
                if j > 2 and k < 4: face, wide = looks[2][1][k]; x = round((dot - wide) / 2 + face - faces[k][0]) # a cape must not push him forward: his face stays where it is in plate
                W.paste(Image.fromarray(c), (k * dot + x, (j + 1) * dot - c.shape[0]))
            c = shrink(down[j], (dot - 1) / long); settle({0: c}, 64); W.paste(Image.fromarray(c), (12 * dot + (dot - c.shape[1]) // 2, (j + 1) * dot - c.shape[0]))
        save(W, f'{root}/web/art/outfits{dot}.png')
    print(len(rows[96]), 'looks')
if __name__ == '__main__': main(*sys.argv[1:3])
