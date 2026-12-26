"""Makes the pictures Paul attaches to the prompts in prompts.md: python3 make.py <repo>"""
import sys, os, shutil
import numpy as np
from PIL import Image
R = 'sources/art/'; O = R + 'ending-and-shops/'; M = (255, 0, 255)
def key(im):  # a clean, flat backdrop
    a = np.asarray(im.convert('RGB')).astype(int).copy(); r, g, b = a[..., 0], a[..., 1], a[..., 2]; a[(np.minimum(r, b) - g > 90) & (np.abs(r - b) < 90)] = M; return Image.fromarray(a.astype('uint8'))
def cell(f, cols, rows, n):
    im = Image.open(R + 'returns/' + f).convert('RGB'); W, H = im.size; i, j = n % cols, n // cols; return key(im.crop((W * i // cols + 8, H * j // rows + 8, W * (i + 1) // cols - 8, H * (j + 1) // rows - 8)))
def trim(p):
    on = (np.asarray(p) != M).any(-1); r = np.nonzero(on.sum(1) > 6)[0]; c = np.nonzero(on.sum(0) > 6)[0]; return p.crop((c[0], r[0], c[-1] + 1, r[-1] + 1))
def lay(cells, cols, rows, name, foot):
    W, H = 1728, 1152; out = Image.new('RGB', (W, H), M)
    for n, p in enumerate(cells): p = trim(p); cw, ch = W // cols, H // rows; out.paste(p, (n % cols * cw + (cw - p.width) // 2, (n // cols + 1) * ch - foot - p.height))
    out.save(O + 'start-from/' + name)
old = lambda n: cell('14-portraits.png', 3, 2, n); main = lambda n: cell('17-portraits-main.png', 3, 2, n)
lay([old(4), old(1), main(1), old(0), old(5), old(2)], 3, 2, '20-portraits-keepers.png', 48)
lay([old(3), main(0), main(2), main(3), old(1), old(1)], 3, 2, '34-portraits-keepers-b.png', 48)
grow = lambda p: p.resize((round(p.width * 1.38), round(p.height * 1.38)), Image.NEAREST)
side = lambda n: grow(trim(cell('01-hero.jpg', 4, 3, n))).transpose(Image.FLIP_LEFT_RIGHT)
lay([grow(trim(cell('01-hero.jpg', 4, 3, 4))), side(1), side(3), cell('02-townsfolk.png', 3, 2, 4)], 2, 2, '35-child.png', 60)
Image.open(sys.argv[1] + '/web/art/win.png').convert('RGB').resize((1600, 1000), Image.NEAREST).save(O + 'looks/3-castle-1988.png')
trim(main(0)).save(O + 'looks/4-morle.png')
shutil.copy(R + 'prologue/references/1-style-and-hero.jpg', O + 'looks/1-style.jpg'); shutil.copy(R + 'prologue/references/2-mesron.jpg', O + 'looks/2-mesron.jpg')
