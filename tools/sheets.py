"""Build the reference sheets that go to an image model. Layouts are shared with intake.py."""
import sys, json
from PIL import Image, ImageDraw
KEY = (255, 0, 255, 255); SIZE = (1536, 1024)
C = lambda m: ('isle', 2 * m + 1); K = lambda m: ('isle', 2 * m + 2)
H = lambda n: ('hero', n); I = lambda n: ('isle', n); T = lambda n: ('town', n)
# name -> (columns, rows, cells in reading order)
SHEETS = {
 '01-hero': (4, 3, [H(3), H(0), H(1), H(2), H(9), H(8), H(10), H(11), H(14), H(13), H(15), H(16)]),
 '02-townsfolk': (3, 2, [T(80), T(81), T(82), T(83), H(31), T(91)]),
}
for k in range(8):
    m = [4 * k + i for i in range(4)]; SHEETS[f'{k + 3:02d}-creatures-{"abcdefgh"[k]}'] = (4, 2, [C(i) for i in m] + [K(i) for i in m])
SHEETS['11-mounts'] = (4, 3, [I(n) for n in (219, 220, 222, 224, 203, 204, 206, 208, 235, 236, 239, 241)])
SHEETS['12-boat-and-eagle'] = (4, 2, [I(n) for n in (210, 211, 213, 216, 226, 227, 229, 232)])
SHEETS['13-map-pieces'] = (3, 2, [('map', 12), ('map', 13), ('map', 16), ('raw', 'leafy'), ('raw', 'pine'), ('raw', 'peak')])
SHEETS['14-portraits'] = (3, 2, [('face', n) for n in range(6)])
def main(art, raw, out):
    im = {n: Image.open(f'{art}/{n}.png').convert('RGBA') for n in ('hero', 'isle', 'town', 'portraits')}
    import glob, re, os
    def tile(s, n): w = im[s].width // 16; return im[s].crop((n % w * 16, n // w * 16, n % w * 16 + 16, n // w * 16 + 16))
    def flood(p, tol=0):  # clear the backdrop, from the edges in
        px = p.load(); todo = [(x, y) for x in range(p.width) for y in (0,)] + [(x, y) for y in range(p.height // 2) for x in (0, p.width - 1)]; bg = (255, 255, 255, 255); seen = set()
        while todo:
            q = todo.pop()
            if q in seen or not (0 <= q[0] < p.width and 0 <= q[1] < p.height) or px[q] != bg: continue
            seen.add(q); px[q] = (0, 0, 0, 0); todo += [(q[0] + 1, q[1]), (q[0] - 1, q[1]), (q[0], q[1] + 1), (q[0], q[1] - 1)]
        return p
    def plug(p):  # fill holes inside a sprite with near-black, so no backdrop colour shows through it
        q = Image.new('RGBA', (18, 18)); q.paste(p, (1, 1)); px = q.load(); out = set(); todo = [(0, 0)]
        while todo:
            x, y = todo.pop()
            if (x, y) in out or not (0 <= x < 18 and 0 <= y < 18) or px[x, y][3]: continue
            out.add((x, y)); todo += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
        for y in range(18):
            for x in range(18):
                if not px[x, y][3] and (x, y) not in out: px[x, y] = (20, 16, 28, 255)
        return q.crop((1, 1, 17, 17))
    def cell(c):
        k, n = c
        if k == 'map': return Image.open(f'{raw}/map{n}.png').convert('RGBA')
        if k == 'raw':
            f = glob.glob(f'{raw}/{n}_*.rgba')[0]; w, h = map(int, re.search(r'_(\d+)x(\d+)', f).groups()); p = Image.frombytes('RGBA', (w, h), open(f, 'rb').read()); return p.crop(p.getbbox())
        if k == 'face': return flood(im['portraits'].crop((n % 5 * 57, n // 5 * 49, n % 5 * 57 + 56, n // 5 * 49 + 48)))
        return plug(tile(k, n))
    for name, (cols, rows, cells) in SHEETS.items():
        W = Image.new('RGBA', SIZE, KEY); cw, ch = SIZE[0] // cols, SIZE[1] // rows
        for i, c in enumerate(cells):
            p = cell(c); k = max(1, min(int(cw * .82) // p.width, int(ch * .82) // p.height)); p = p.resize((p.width * k, p.height * k), 0)
            W.alpha_composite(p, (i % cols * cw + (cw - p.width) // 2, i // cols * ch + (ch - p.height) // 2 + (ch - p.height) // 4))
        W.convert('RGB').save(f'{out}/{name}.png', optimize=True)
if __name__ == '__main__': main(*sys.argv[1:4])
