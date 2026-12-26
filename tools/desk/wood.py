"""Paints the two woods of the disk scene's room: the walnut desk and the panelled wall. python3 tools/desk/wood.py <folder>"""
import sys, numpy as np
from PIL import Image
rng = np.random.default_rng(8)
def noise(h, w, cy, cx, oct=4):
    """Soft noise that repeats at the edges, cy by cx cells."""
    out = np.zeros((h, w)); amp = 1.0; total = 0
    for _ in range(oct):
        g = rng.random((cy, cx)); y = np.arange(h) / h * cy; x = np.arange(w) / w * cx; y0 = y.astype(int); x0 = x.astype(int); fy = y - y0; fx = x - x0; fy = (fy * fy * (3 - 2 * fy))[:, None]; fx = (fx * fx * (3 - 2 * fx))[None]
        a = g[y0 % cy][:, x0 % cx]; b = g[y0 % cy][:, (x0 + 1) % cx]; c = g[(y0 + 1) % cy][:, x0 % cx]; d = g[(y0 + 1) % cy][:, (x0 + 1) % cx]
        out += amp * ((a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy); total += amp; amp *= 0.5; cy *= 2; cx *= 2
    return out / total
def wood(h, w, boards, dark, light, seed_scale, wander=1.0, soft=1.0):
    """Grain along x. Each board is cut from its own place in a trunk."""
    img = np.zeros((h, w, 3)); bh = h // boards
    for b in range(boards):
        y = (np.arange(bh) / bh)[:, None]; x = (np.arange(w) / w)[None]; warp = noise(bh, w, 3, 3, 3); fine = noise(bh, w, 6, 4, 4)
        cathedral = (y - 0.35 - 0.3 * rng.random()) * (1.6 + 0.5 * wander * np.sin(2 * np.pi * (x + rng.random()))) + 0.5 * wander * (warp - 0.5); ring = np.abs(cathedral) ** 0.8 * seed_scale + (fine - 0.5) * 1.1
        s = ring - np.floor(ring); band = np.where(s < 0.82, s / 0.82, (1 - s) / 0.18) ** 1.6
        pores = noise(bh, w, bh // 3, 26, 1); streak = noise(bh, w, bh // 6, 5, 2); v = 0.24 + 0.42 * soft * (1 - band) + (0.30 + 0.5 * (1 - soft)) * (streak - 0.5) + 0.16 * (warp - 0.5); v = np.where(pores > 0.86, v - 0.22 * (pores - 0.86) / 0.14, v); v = np.clip(v + (rng.random() - 0.5) * 0.12, 0, 1)[..., None]
        img[b * bh:(b + 1) * bh] = np.array(dark) * (1 - v) + np.array(light) * v
    return img
desk = wood(1024, 1024, 2, (40, 21, 12), (140, 80, 44), 17, 0.45, 0.55)
Image.fromarray(np.clip(desk, 0, 255).astype('uint8')).save(sys.argv[1] + '/wood-desk.png')
wall = wood(1024, 1024, 6, (74, 42, 22), (176, 116, 66), 6)
Image.fromarray(np.clip(wall, 0, 255).astype('uint8')).rotate(90).save(sys.argv[1] + '/wood-wall.png')
