"""Packs the baked room for the game: three pictures of light and one script with its shapes. python pack.py <folder with prints and woods> <bake folder> <web/art folder>"""
import sys, json, base64, numpy as np
from PIL import Image
src, out, art = sys.argv[1:4]; info = json.load(open(out + '/desk.json')); info['most'] = {}
rng = np.random.default_rng(3)
for name in ('lamp', 'screen', 'night'):
    a = np.load(f'{out}/clean-{name}.npy').astype('f4'); a = np.nan_to_num(a)
    if name != 'lamp': a = a @ np.array([0.3, 0.59, 0.11], 'f4')
    most = float(min(6, np.percentile(a, 99.9))); info['most'][name] = round(most, 3); v = np.clip(a / most, 0, 1) ** (1 / 2.2) * 255; v = np.clip(v + rng.random(v.shape) - 0.5 + 0.5, 0, 255).astype('u1'); i = Image.fromarray(v); i.save(f'{art}/desk-{name}.webp', quality=90, method=6)
for n, q in (('desk-print', 84), ('wood-desk', 80), ('wood-wall', 74)): Image.open(f'{src}/{n}.png').convert('RGB').save(f'{art}/{"desk-print" if n == "desk-print" else "desk-" + n}.webp', quality=q, method=6)
open(art + '/desk.js', 'w').write('/* The shapes of the disk scene\'s room, made by tools/desk. Not to be edited by hand. */\nwindow.landorDesk = ' + json.dumps(info, separators=(',', ':'))[:-1] + ',"bin":"' + base64.b64encode(open(out + '/desk.bin', 'rb').read()).decode() + '"};\n')
