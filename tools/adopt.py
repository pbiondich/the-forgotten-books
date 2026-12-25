"""Take every returned sheet into the game.

  python3 tools/adopt.py /mnt/project-files/art-guide/returns/

Reads files named after their sheet (01-hero.jpg, 03-creatures-a.png), cuts them with intake.py and
writes web/art/new48.png, web/art/new96.png (one square per figure) and src/newart.ts (which original
tile each one replaces). Anything not returned yet keeps its enlarged original.
"""
import sys, os
import numpy as np
from PIL import Image
from sheets import SHEETS
from intake import cut, kin, shrink, settle
def mend_hero(p):
    """The model turned one front step sideways and let the feather change sides. Build the missing
    second step by mirroring the first, always under the head of the standing pose."""
    def join(body, head):  # head from one pose, body from another, lined up on the middle of the neck
        def neck(q): # the narrowest row between head and shoulders
            w = [(q[y, :, 3] > 0).sum() for y in range(q.shape[0])]; a, b = int(q.shape[0] * .28), int(q.shape[0] * .42); return a + int(np.argmin(w[a:b]))
        def mid(q, y): xs = np.nonzero(q[y, :, 3])[0]; return (xs.min() + xs.max()) // 2
        nb, nh = neck(body), neck(head); mb, mh = mid(body, nb), mid(head, nh); L = max(mb, mh); R = max(body.shape[1] - mb, head.shape[1] - mh)
        out = np.zeros((nh + body.shape[0] - nb, L + R, 4), 'uint8'); out[:nh, L - mh:L - mh + head.shape[1]] = head[:nh]; out[nh:, L - mb:L - mb + body.shape[1]] = body[nb:]; return out
    flip = lambda q: q[:, ::-1].copy(); q = dict(p)
    q[1], q[2], q[3] = p[1], p[3], p[2]                                  # side: stride, pass, stride, stand
    q[5], q[4], q[6], q[7] = join(p[5], p[4]), p[4], join(flip(p[5]), p[4]), p[4] # front: step, stand, other step, stand
    q[9], q[8], q[10], q[11] = join(p[9], p[8]), p[8], join(flip(p[9]), p[8]), p[8] # back, the same
    return q
# Original tiles that show the same view a second time: each gets a copy of the first, mirrored for walking animals.
AGAIN = {('isle', b): (('isle', a), m) for a, b, m in ((222, 223, 1), (224, 225, 1), (206, 207, 1), (208, 209, 1), (239, 240, 1), (241, 242, 1), (213, 214, 0), (216, 217, 0), (229, 230, 0), (232, 233, 0), (226, 228, 0))}
TURN = {('07-creatures-e', 5), ('09-creatures-g', 4), ('09-creatures-g', 5)} # drawn turned away from the hero
# How big each creature stands beside the hero: the height (h) or length (w) of its calm pose, the hero being 1.
STAND = ['h1.05', 'h.9', 'h.72', 'h1.3', 'h1.1', 'h1.1', 'w.9', 'h1', 'w.95', 'h1.05', 'h.72', 'w1.3', 'h.95', 'w.9', 'h.95', 'h1.15', 'h.95', 'h.85', 'h1.1', 'h1', 'h.88', 'w.85', 'w1', 'h.95', 'h.8', 'h.85', 'h1.1', 'h.8', 'w1.05', 'h.8', 'w1', 'h.85']
def tidy(got):
    if '01-hero' in got: got['01-hero'] = mend_hero(got['01-hero'])
    for n, k in TURN:
        if n in got: got[n][k] = got[n][k][:, ::-1].copy()
    for k in (2, 3): # flecks of water left under the boat
        p = got.get('12-boat-and-eagle', {}).get(k)
        if p is not None: low = p[int(p.shape[0] * .88):].astype(int); wet = low[..., 2] > np.maximum(low[..., 0], low[..., 1]) + 12; p[int(p.shape[0] * .88):][wet] = 0
    for k in (3, 7): # the backdrop's magenta shows through as purple between the hornets
        p = got.get('07-creatures-e', {}).get(k)
        if p is not None: c = p[..., :3].astype(int); stain = (np.minimum(c[..., 0], c[..., 2]) - c[..., 1] > 10) & (c.max(2) < 200); p[..., :3][stain] = np.stack([c.max(2) * .28 + 12, c.max(2) * .25 + 10, c.max(2) * .08 + 8], 2).astype('uint8')[stain]
    for n, q in got.items(): # a creature whose attack was cropped away keeps its calm pose for both
        if 'creatures' in n:
            for k in range(4):
                if k in q and (k + 4 not in q or n in CROPPED): q[k + 4] = q[k]
CROPPED = set()
def save(W, path): # clear colours hidden under transparency, so the file packs smaller
    a = np.asarray(W).copy(); a[a[..., 3] == 0] = 0; Image.fromarray(a).save(path, optimize=True)
def main(src):
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); got = {}
    for f in sorted(os.listdir(src)):
        name = os.path.splitext(f)[0]
        if name not in SHEETS or name[:2] == '13': continue
        im = Image.open(os.path.join(src, f)); W, H = im.size
        if H < W * .6: # the bottom is missing: give the picture its full height back, and drop the row that was cut
            full = Image.new('RGB', (W, W * 2 // 3), im.convert('RGB').getpixel((2, 2))); full.paste(im.convert('RGB'), (0, 0)); im = full; CROPPED.add(name); print(name, 'is cropped, so only its top row is used')
        got[name] = cut(im, name)
    faces = got.pop('14-portraits', None); tidy(got); cells = []; bulk = [1.0] * 32
    small = {48: [], 96: []}
    for name, raw in got.items():
        room = {}
        for k, p in raw.items(): room[kin(name, k)] = max(room.get(kin(name, k), 0), *p.shape[:2])
        if 'creatures' in name:
            for k in range(4): m = (int(name[:2]) - 3) * 4 + k; h, w = raw[k].shape[:2]; bulk[m] = round(float(STAND[m][1:]) * room[k] / (h if STAND[m][0] == 'h' else w), 2)
        for dot in small:
            q = {k: shrink(p, (dot - 1) / room[kin(name, k)]) for k, p in raw.items()}
            for g in {kin(name, k) for k in q}: settle({k: c for k, c in q.items() if kin(name, k) == g}, 40) # each creature has its own palette
            small[dot] += [q[k] for k in sorted(q)]
        cells += [SHEETS[name][2][k] for k in sorted(raw)]
    for tile, (first, flip) in AGAIN.items():
        if first in cells:
            i = cells.index(first); cells.append(tile)
            for dot in small: small[dot].append(small[dot][i][:, ::-1].copy() if flip else small[dot][i])
    for dot, q in small.items():
        W = Image.new('RGBA', (dot * 16, dot * -(-len(q) // 16)))
        for i, c in enumerate(q): W.paste(Image.fromarray(c), (i % 16 * dot + (dot - c.shape[1]) // 2, i // 16 * dot + dot - c.shape[0]))
        save(W, f'{root}/web/art/new{dot}.png')
    if faces:
        big = max(max(p.shape[:2]) for p in faces.values()); W = Image.new('RGBA', (144 * 6, 144)); q = {k: shrink(p, 144 / big) for k, p in faces.items()}
        for k, c in q.items(): settle({k: c}, 48); W.paste(Image.fromarray(c), (k * 144 + (144 - c.shape[1]) // 2, 144 - c.shape[0]))
        save(W, f'{root}/web/art/faces.png')
    open(f'{root}/src/newart.ts', 'w').write('// Written by tools/adopt.py. The original tile that each square of web/art/new48.png and new96.png (16 to a row) replaces.\nexport const NEW_ART: readonly (readonly [string, number])[] = [' + ', '.join(f"['{a}', {b}]" for a, b in cells) + '];\n/** How big each creature\'s square is drawn beside the hero\'s, so that its calm pose stands at the size set in adopt.py. */\nexport const BULK: readonly number[] = ' + str(bulk) + ';\n'); print(len(cells), 'squares from', ', '.join(got)); print('bulk', bulk)
if __name__ == '__main__': main(*sys.argv[1:2])
