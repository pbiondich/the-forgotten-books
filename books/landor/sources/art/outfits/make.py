"""Starting picture for an outfit sheet: the approved hero on a truly flat magenta backdrop.
python3 make.py <repo> <approved hero sheet> <out.png>"""
import sys; repo, src, out = sys.argv[1:4]; sys.path.insert(0, repo + '/tools')
import numpy as np; from PIL import Image; from intake import clear
im = Image.open(src).convert('RGB'); solid, rgb = clear(im); a = np.where(solid[..., None], rgb, (255, 0, 255)).astype('uint8'); Image.fromarray(a).save(out, optimize=True); print(im.size)
