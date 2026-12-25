"""Cuts the gold lettering, with its black edge, out of the tall title painting, for the box's spine and back.
   python3 tools/box/lettering.py <title-tall.jpg or .webp> <out.png>"""
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd

im = Image.open(sys.argv[1]).convert('RGB').resize((1152, 1728), Image.LANCZOS)
a = np.asarray(im).astype(int); r, g, b = a[..., 0], a[..., 1], a[..., 2]
gold = (r > 125) & (r - b > 70) & (g > r * 0.45); gold[430:] = False; gold[353:, 290:990] = False  # and no rays of the Book under the letters
lab, n = nd.label(nd.binary_opening(gold, iterations=2)); size = nd.sum(gold, lab, range(1, n + 1))
face = np.isin(lab, [i + 1 for i, s in enumerate(size) if s > 1200])
wide = nd.binary_dilation(face, iterations=17); dark = (r + g + b < 130) & wide
whole = nd.binary_closing(face | dark, iterations=3); lab, n = nd.label(whole); size = nd.sum(whole, lab, range(1, n + 1))
whole = np.isin(lab, [i + 1 for i, s in enumerate(size) if s > 3000])
alpha = Image.fromarray((whole * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(0.8))
im.putalpha(alpha); im.crop(alpha.getbbox()).save(sys.argv[2]); print(alpha.getbbox())
