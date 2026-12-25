"""Takes the opening's paintings into the game: python3 tools/prologue.py <folder of finished paintings>
Files are named prologue-<1 to 4>-<any word>-<wide|tall>.(jpg|png). Where only the wide one is there, a part of it stands in for the tall one.
GRADE brings a painting closer to the title screen: brighter middle tones, richer colour, cooler shadows. 0 leaves it alone."""
import glob, os, re, sys
import numpy as np
from PIL import Image, ImageEnhance
GRADE = {1: 1.0, 2: 0.7}
MIDDLE = {1: 0.573}  # where the tall cut is centred, in parts of the width
PART = {2: (0.15, 0.87)}  # a wide one too broad to cut to its middle: this part of its width is set into a dark tall sheet
SIZE = {'wide': (1792, 1008), 'tall': (1152, 1728)}
def grade(m, k):
    if not k: return m
    a = np.asarray(m).astype(float) / 255; lum = a.mean(2, keepdims=True); a = a ** (1 - 0.13 * k); a += k * (1 - lum) ** 3 * np.array([-0.006, 0.0, 0.028]); a[..., 0] *= 1 - 0.02 * k; a[..., 2] *= 1 + 0.05 * k
    return ImageEnhance.Color(Image.fromarray((a.clip(0, 1) * 255).astype('uint8'))).enhance(1 + 0.12 * k)
def fit(m, size, x=0.5):
    w, h = size; k = max(w / m.width, h / m.height); m = m.resize((round(m.width * k), round(m.height * k)), Image.LANCZOS); l = min(max(0, round(m.width * x - w / 2)), m.width - w); t = (m.height - h) // 2; return m.crop((l, t, l + w, t + h))
def sheet(m, a, b):
    m = m.crop((round(m.width * a), 0, round(m.width * b), m.height)); w, h = SIZE['tall']; m = m.resize((w, round(m.height * w / m.width)), Image.LANCZOS); y = np.linspace(0, 1, m.height)[:, None]
    ramp = np.clip(np.minimum(y / 0.16, (1 - y) / 0.12), 0, 1); mask = Image.fromarray((np.repeat(ramp * ramp * (3 - 2 * ramp), w, 1) * 255).astype('uint8')); out = Image.new('RGB', (w, h), (5, 5, 11)); out.paste(m, (0, 190), mask); return out
src = sys.argv[1]; found = {(int(g[1]), g[2]): f for f in sorted(glob.glob(os.path.join(src, 'prologue-*.*'))) if (g := re.search(r'prologue-(\d)-.*?(wide|tall)\.', f))}
for n in range(1, 5):
    for shape, size in SIZE.items():
        f = found.get((n, shape)) or found.get((n, 'wide'))
        if f and (n, shape) not in found and n in PART: sheet(grade(Image.open(f).convert('RGB'), GRADE.get(n, 0)), *PART[n]).save(f'web/art/prologue-{n}-{shape}.webp', quality=84); print(n, shape, 'set from', os.path.basename(f))
        elif f: fit(grade(Image.open(f).convert('RGB'), GRADE.get(n, 0)), size, 0.5 if (n, shape) in found else MIDDLE.get(n, 0.5)).save(f'web/art/prologue-{n}-{shape}.webp', quality=84); print(n, shape, 'from', os.path.basename(f))
