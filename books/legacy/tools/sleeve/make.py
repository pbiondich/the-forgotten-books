"""Prints the sleeve of The Book of the Ancients: every face, worn, with the maps that let the light find the wear.
   python3 tools/sleeve/make.py [front back edges disk booklet] [--painting FILE] [--size 2048] [--proof FOLDER]
It takes Paul's painting (sources/art/title/sleeve-front.jpg, square, any size), lays what is printed and stuck on it over the top from faces.html,
and ages the result with wear.py. The painting itself is only read. Needs Python 3 with numpy, scipy, pillow and opencv, and Google Chrome (CHROME names another).
Writes web/art/sleeve-<face>.webp, and for the front and the back sleeve-<face>-form.webp: three grey pictures side by side, of how the surface leans
across, how it leans down, and how much varnish it has left. page/sleeve.ts puts those three together again."""
import argparse
import os
import subprocess
import tempfile
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd
import banner
from wear import Card, slopes, smooth

ROOT = Path(__file__).resolve().parents[2]; ART = ROOT / 'sources/art'; OUT = ROOT / 'web/art'; FACES = Path(__file__).with_name('faces.html')
W = 8.75; FORM = 1024

def shoot(face, w, h, k, form=False):
    """One face as Chrome prints it, with whatever is not printed left clear. Chrome sometimes takes its picture before every tile is painted, so it is asked until two pictures agree."""
    last = None
    for _ in range(8):
        with tempfile.TemporaryDirectory() as d:
            png = Path(d) / 'a.png'; subprocess.run([os.environ.get('CHROME', 'google-chrome'), '--headless=new', '--no-sandbox', '--allow-file-access-from-files', '--hide-scrollbars', '--force-color-profile=srgb', '--run-all-compositor-stages-before-draw', f'--force-device-scale-factor={k}', f'--window-size={w},{h}', '--default-background-color=00000000', f'--user-data-dir={d}/c', '--virtual-time-budget=4000', f'--screenshot={png}', f'{FACES.as_uri()}?pass={"form" if form else ""}#{face}'], check=True, capture_output=True); im = Image.open(png).convert('RGBA').copy()
        if last is not None and im.tobytes() == last.tobytes(): return im
        last = im
    raise SystemExit(f'Chrome never printed {face} the same way twice')

def floats(im): return np.asarray(im.convert('RGB'), np.float32) / 255
def picture(a): return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))

def stuck(card, form):
    """What has been stuck on: it stands a paper's thickness above the varnish, is duller than it, and dirt gathers round its rim."""
    f = floats(form.resize((card.w, card.h), Image.LANCZOS)); paper, dull, held = f[..., 0], f[..., 1], f[..., 2]; on = np.clip(paper / .3, 0, 1); card.high += paper * .0085; card.fresh = np.maximum(card.fresh, held * 2 * on)
    near = nd.distance_transform_edt(on < .5) / card.dpi; rim = np.exp(-near / .016) * (on < .5); card.ink *= 1 - .5 * (rim * np.clip(.7 + .4 * card.noise(.1), 0, 1.4))[..., None]; card.gloss -= .8 * np.exp(-near / .05) * (on < .5); card.gloss = card.gloss * (1 - on) + on * (.22 + .35 * dull)
    # the paper has had its own hard life: a rubbed rim, thin places in the ink, thumbs
    inner = nd.distance_transform_edt(on >= .5) / card.dpi; fibre = card.noise(.006) * .5 + card.noise(.02) * .5; bare = np.clip(.95 * np.exp(-inner / .011) * (.7 + .5 * card.noise(.06)) + .30 * smooth(fibre + .75 * card.noise(.22), 1.35, 1.9) + .16 * smooth(card.noise(.5), .2, 1.6) * (.6 + .4 * fibre), 0, .9) * on
    grime = on * np.clip(.045 + .06 * card.noise(.3) + .035 * card.noise(.05) + .16 * np.exp(-inner / .03), 0, .4); card.ink = (card.ink * (1 - bare[..., None]) + np.array((.93, .89, .79), np.float32) * bare[..., None]) * (1 - grime[..., None] * np.array((.7, .85, 1.1), np.float32)); card.high += on * .0004 * card.noise(.12); return on

def front(size, painting):
    k = size / 1024; big = Image.open(painting).convert('RGB').resize((size, size), Image.LANCZOS); base = Image.new('RGB', (size, size)); base.paste(big, (0, -round(5 * k))) # five dots up, so that the band takes a little less of the foot of it
    print_ = shoot('front', 1024, 1024, k); base.paste(print_, (0, 0), print_); c = Card(floats(base), W, 1987); on = stuck(c, shoot('front', 1024, 1024, k, True))
    c.press(c.box(4.62, 4.30, 5.25, 5.25, 1.6, .13)[0], .010, .12, .31, .030, inside=.07)                      # the disk, which lies a little crooked
    hub = np.hypot(c.x - 4.62, c.y - 4.30); c.press(np.abs(hub - .72) - .02, .0035, .05, .34, .03, inside=0)     # its hub ring
    c.press(c.box(4.60, 4.42, 5.5, 8.2, -.5, .04)[0], .0045, .06, .07, .022, inside=.0)                        # the booklet
    c.edges(1.0, 1.0, (1.25, .85, 1.0, 1.1)); c.crease([(7.55, 0), (8.05, .42), (8.42, .97), (8.75, 1.55)], .009, .045, 1.0, .014, firm=1.3); c.crease([(0, 7.93), (.36, 8.28), (.62, 8.75)], .009, .04, .9, .010)
    for y, l, t in ((1.72, .55, -.16), (2.5, .30, .10), (4.62, .72, .2), (5.02, .34, -.05), (6.7, .5, -.14)): c.crease([(0, y), (l * .5, y + t * .3), (l, y + t)], .0018, .022, .7, .012, dull=.15) # what holding it open does to a spine
    c.scratches(300, 1.5, .16); c.scratches(80, .8, .26, .2, .3, (4.4, 7.2, 1.7, .7)); c.scuff(6.9, 7.3, 2.6, .8, 8, .34); c.scuff(1.3, 5.4, 1.1, 2.4, 14, .25); c.scuff(5.0, 1.1, 3.4, .5, -3, .22)
    sun = np.exp(-(c.y / .42) ** 3)[..., None]; g = c.ink.mean(2, keepdims=True); c.ink = c.ink * (1 - .16 * sun) + (g * .7 + .13) * .16 * sun                                                       # the strip that stood proud on the shelf
    return c.finish((1, .985, .945), .09)

def back(size, _):
    k = size / 1024; c = Card(floats(shoot('back', 1024, 1024, k)), W, 64); stuck(c, shoot('back', 1024, 1024, k, True))
    c.press(c.box(W - 4.62, 4.30, 5.25, 5.25, -1.6, .13)[0], .008, .11, .20, .030, inside=.03); hub = np.hypot(c.x - W + 4.62, c.y - 4.30); c.press(np.abs(hub - .72) - .02, .003, .05, .12, .03, inside=0)
    c.edges(1.0, 1.0, (.85, 1.25, 1.0, 1.1)); c.crease([(0, 1.55), (.3, .95), (.70, .42), (1.2, 0)], .008, .045, .5, .014); c.crease([(8.13, 8.75), (8.39, 8.28), (8.75, 7.93)], .008, .04, .7, .010)
    for y, l, t in ((2.2, .4, .1), (5.0, .6, -.14), (7.1, .35, .08)): c.crease([(W, y), (W - l * .5, y + t * .3), (W - l, y + t)], .0018, .022, .6, .012, dull=.15)
    c.scratches(260, 1.4, .10); c.scuff(2.2, 7.9, 2.6, .8, -6, .4)
    # a mug stood here, one of the nights the playing time warns about
    r = np.hypot((c.x - 6.86), (c.y - 5.93) * 1.01); lip = c.noise(.5); ring = np.exp(-((r - 1.42 - .012 * lip) / .022) ** 2) * np.clip(.5 + .55 * c.noise(.9), .04, 1.3) + .16 * np.exp(-np.clip(1.42 - r, 0, 9) / .10) * (r < 1.42) + .5 * np.exp(-((r - 1.36) / .012) ** 2) * np.clip(.2 + .5 * c.noise(.6), 0, 1); stain = np.clip(ring, 0, 1.3)[..., None] * .46
    c.ink *= 1 - stain * np.array((.42, .62, .88), np.float32); c.gloss -= ring * .4
    return c.finish((1, .985, .93), .07)

def edges(size, _):
    """The rims of the folds: all of it rubbed, the crest of the fold most."""
    k = size / 1024; c = Card(floats(shoot('edges', 1024, 64, k)), W, 5); row = (c.y * c.dpi / k); u = np.where(row < 32, (row / 32) * 2 - 1, ((row - 32) % 16) / 8 - 1)
    spine = row < 32; c.rub += np.where(spine, .42, .95) * np.exp(-(u / np.where(spine, .62, .5)) ** 2) * np.clip(.55 + .6 * c.noise(.5) + .5 * c.noise(.08), 0, 1.8) + .8 * np.exp(-(1 - np.abs(u)) / .16) * np.clip(.5 + .6 * c.noise(.3), 0, 1.6); end = np.minimum(c.x, W - c.x); c.rub += 1.6 * np.exp(-end / .10); return c.finish((1, .985, .945), .12)

def disk(size, _):
    im = shoot('disk', 640, 640, 1.6); a = np.asarray(im, np.float32) / 255; c = Card(a[..., :3], 5.25, 3); c.scratches(90, .8, .13); c.finish((1, .985, .95), .06); return Image.fromarray((np.dstack([c.ink, a[..., 3]]) * 255 + .5).astype(np.uint8))

def booklet(size, _):
    c = Card(floats(shoot('booklet', 660, 1020, 1.5)), 5.5, 8); c.edges(.5, .7, (1.6, .8, .8, .8)); c.crease([(0, 4.1), (2.7, 4.13), (5.5, 4.08)], .012, .05, .5, .01); c.crease([(4.85, 8.5), (5.2, 8.1), (5.5, 7.8)], .01, .04, .5, .01); fox = np.clip(c.noise(.05) * c.noise(.7) - 2.2, 0, 1.2) * .10
    c.ink *= 1 - fox[..., None] * np.array((.3, .6, .9), np.float32); return c.finish((1, .98, .92), .08)

if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('faces', nargs='*'); p.add_argument('--painting', default=ART / 'title/sleeve-front.jpg'); p.add_argument('--size', type=int, default=2048); p.add_argument('--proof'); q = p.parse_args(); OUT.mkdir(parents=True, exist_ok=True)
    banner.lift(q.painting).save(ART / 'sleeve/banner.png') if (not q.faces or 'back' in q.faces) else None
    for name in q.faces or ['front', 'back', 'edges', 'disk', 'booklet']:
        c = globals()[name](q.size, q.painting); im = c if isinstance(c, Image.Image) else picture(c.ink); im.save(OUT / f'sleeve-{name}.webp', quality=88 if name in ('front', 'back') else 84, method=6); size = (OUT / f'sleeve-{name}.webp').stat().st_size; more = ''
        if name in ('front', 'back'):
            nx, ny = slopes(c.high, c.dpi); small = lambda a: np.asarray(Image.fromarray(a.astype(np.float32)).resize((FORM, FORM), Image.BOX)); root = lambda a: .5 + .5 * np.sign(a) * np.sqrt(np.abs(np.clip(a, -.64, .64)) / .64)
            f = Image.fromarray((np.clip(np.hstack([root(small(nx)), root(small(ny)), small(c.gloss)]), 0, 1) * 255 + .5).astype(np.uint8)); f.convert('RGB').save(OUT / f'sleeve-{name}-form.webp', quality=93, method=6); more = f", form {(OUT / f'sleeve-{name}-form.webp').stat().st_size / 1000:.0f} KB"
            if q.proof: f.save(Path(q.proof) / f'{name}-form.png')
        if q.proof: im.save(Path(q.proof) / f'{name}.png')
        print(name, im.size, f'{size / 1000:.0f} KB' + more, flush=True)
