"""Lifts the gold lettering off its black ground, for the box's spine, back and top.
   python3 tools/box/lettering.py <logo.png> <letters.png>"""
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd

im = Image.open(sys.argv[1]).convert('RGB'); a = np.asarray(im).astype(int).sum(2)
lab, n = nd.label(a > 150); size = nd.sum(a > 150, lab, range(1, n + 1)); lit = np.isin(lab, [i + 1 for i, s in enumerate(size) if s > 60])
whole = nd.binary_dilation(nd.binary_closing(np.pad(lit, 20), iterations=9)[20:-20, 20:-20], iterations=2)
alpha = Image.fromarray((whole * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(0.8))
im.putalpha(alpha); im.crop(alpha.getbbox()).save(sys.argv[2]); print(alpha.getbbox())
