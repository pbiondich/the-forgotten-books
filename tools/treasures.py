"""Take the pictures of the keys and treasures into the game.

  python3 tools/treasures.py /mnt/project-files/art-guide/returns/

Reads 36-treasures and 37-keys, each four across and three down, and writes web/art/relics.png: 24 squares of 96 dots in the
original's order of items (src/story.ts). Both sheets must be there. Then run tools/pack.py and build.
"""
import glob, os, sys
import numpy as np
from PIL import Image
import intake, sheets
DOT = 96
ORDER = {'36-treasures': [14, 16, 19, 20, 15, 13, 17, 18, 21, 12, 22, 23], '37-keys': [0, 5, 2, 3, 4, 11, 1, 6, 8, 9, 10, 7]}
def ember(p):
    """The white middle of the fire came back as a valentine's heart: a small tongue of flame instead. Places are measured on this very sheet."""
    p = p.copy(); h, w = p.shape[:2]; y, x = np.mgrid[:h, :w]; c = p[..., :3].astype(int)
    old = (y > 150) & (y < 250) & (x > 70) & (x < 185) & (c[..., 2] > 95) & (c[..., 0] > 225); n = old.copy()
    for _ in range(5): q = np.pad(n, 1); n = q[1:-1, 1:-1] | q[:-2, 1:-1] | q[2:, 1:-1] | q[1:-1, :-2] | q[1:-1, 2:]
    n &= (y > 150) & (y < 243); p[n, :3] = (255, 206, 72)
    b = 4; Y, X = (y // b) * b + b / 2, (x // b) * b + b / 2; cx = 126
    def tongue(top, foot, wide): t = np.clip((Y - top) / (foot - top), 0, 1); return (Y >= top) & (Y < foot) & (np.abs(X - cx - 5 * np.sin(t * 5)) < wide * np.sin(np.pi * t ** 1.5) ** .8)
    p[tongue(140, 244, 34), :3] = (255, 236, 140); p[tongue(162, 242, 23), :3] = (255, 253, 232); return p
def smooth_shaft(p):
    """A lump of rust hangs off the iron key like a wart: cut along the shaft and outlined again."""
    p = p.copy(); y, x = np.mgrid[:p.shape[0], :p.shape[1]]; edge = 126 - .774 * (x - 223); part = (x > 222) & (x < 258); p[part & (y > edge) & (y < 130), 3] = 0; p[part & (y <= edge) & (y > edge - 5), :3] = (22, 18, 24); return p
def whole_ruby(p):
    """The pink lights in the ruby are so near the backdrop that they were cut out with it: back in, and redder."""
    p = p.copy(); gem = np.zeros(p.shape[:2], bool); gem[153:292, 33:127] = True; gem &= p[..., 3] == 0; p[gem, 3] = 255; p[gem, 2] = (p[gem, 2] * .55).astype('uint8'); return p
def rinse(q):
    """No trace of the magenta backdrop in the outline."""
    c = q[..., :3].astype(int); m = np.minimum(c[..., 0], c[..., 2]) - c[..., 1]; on = q[..., 3] > 0; n = np.pad(on, 1); rim = on & ~(n[:-2, 1:-1] & n[2:, 1:-1] & n[1:-1, :-2] & n[1:-1, 2:]); bad = rim & (m > 12)
    q[bad, 0] = np.minimum(c[bad, 0], c[bad, 1] + 14); q[bad, 2] = np.minimum(c[bad, 2], c[bad, 1] + 10); return q
MEND = {('36-treasures', 4): ember, ('37-keys', 2): smooth_shaft, ('37-keys', 8): whole_ruby}
def main(src):
    W = Image.new('RGBA', (DOT * 24, DOT)); drawn = []
    for name, items in ORDER.items():
        f = sorted(glob.glob(f'{src}/{name}.*'))
        if not f: raise SystemExit(name + ' is missing')
        sheets.SHEETS[name] = (4, 3, items); raw = intake.cut(Image.open(f[0]), name); scale = (DOT - 4) / max(max(p.shape[:2]) for p in raw.values())
        for k, p in raw.items():
            q = MEND.get((name, k), lambda v: v)(p); q = rinse(intake.shrink(q, scale)); intake.settle({0: q}, 40); h, w = q.shape[:2]
            W.paste(Image.fromarray(q), (items[k] * DOT + (DOT - w) // 2, (DOT - h) // 2)); drawn.append(items[k])
    W.save('web/art/relics.png'); print('drawn:', sorted(drawn))
if __name__ == '__main__': os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); main(sys.argv[1])
