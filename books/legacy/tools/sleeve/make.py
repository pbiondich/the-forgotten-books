"""Prints the sleeve of The Book of the Ancients: every face, worn, with the maps that let the light find the wear.
   python3 tools/sleeve/make.py [front back edges disk diskback envelope booklet] [--painting FILE] [--size 2048] [--proof FOLDER]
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

def stuck(card, form, grime=.4):
    """What has been stuck on: it stands a paper's thickness above the varnish, is duller than it, and dirt gathers round its rim. Where only the glue is left, the varnish is dull and dirty and nothing else."""
    f = floats(form.resize((card.w, card.h), Image.LANCZOS)); paper, dull, held = f[..., 0], f[..., 1], f[..., 2]; on = np.clip(paper / .3, 0, 1); glue = np.clip(dull * 2, 0, 1) * (1 - np.clip(paper * 6, 0, 1)); card.high += paper * .0085; card.fresh = np.maximum(card.fresh, held * 2 * on)
    near = nd.distance_transform_edt(on < .5) / card.dpi; rim = np.exp(-near / .014) * (on < .5); card.ink *= 1 - grime * (rim * np.clip(.7 + .4 * card.noise(.1), 0, 1.4))[..., None]; card.gloss -= .6 * np.exp(-near / .04) * (on < .5); card.gloss = card.gloss * (1 - on) + on * (.18 + .3 * dull)
    tack = glue * np.clip(.55 + .35 * card.noise(.05, .3) + .3 * card.noise(.2), 0, 1.3); card.gloss -= .85 * glue; card.ink = card.ink * (1 - .34 * tack[..., None]) + np.array((.34, .29, .22), np.float32) * .34 * tack[..., None]; card.rub += .10 * glue * np.clip(card.noise(.03) - .4, 0, 1)
    # the paper has had its own hard life: a rubbed rim, thin places in the ink, thumbs
    inner = nd.distance_transform_edt(on >= .5) / card.dpi; fibre = card.noise(.006) * .5 + card.noise(.02) * .5; bare = np.clip(.8 * np.exp(-inner / .010) * (.6 + .5 * card.noise(.06)) + .28 * smooth(fibre + .75 * card.noise(.22), 1.35, 1.9) + .14 * smooth(card.noise(.5), .2, 1.6) * (.6 + .4 * fibre), 0, .9) * on
    soil = on * np.clip(.04 + .05 * card.noise(.3) + .03 * card.noise(.05) + .12 * np.exp(-inner / .03), 0, .35); card.ink = (card.ink * (1 - bare[..., None]) + np.array((.90, .86, .76), np.float32) * bare[..., None]) * (1 - soil[..., None] * np.array((.7, .85, 1.1), np.float32)); return on

DISK = (4.45, 4.95) # where the disk has lain, sunk to the lower half, as things in a sleeve do; page/sleeve.ts puts it there

def front(size, painting):
    k = size / 1024; big = Image.open(painting).convert('RGB').resize((size, size), Image.LANCZOS); base = Image.new('RGB', (size, size)); base.paste(big, (0, -round(5 * k))) # five dots up, so that the band takes a little less of the foot of it
    print_ = shoot('front', 1024, 1024, k); base.paste(print_, (0, 0), print_); c = Card(floats(base), W, 1987); stuck(c, shoot('front', 1024, 1024, k, True))
    c.press(c.box(*DISK, 5.25, 5.25, 1.6, .13)[0], .013, .20, ((1.92, 7.45, .62, .50), (7.0, 7.58, .42, .20)))
    # the fold of the spine rubs in one thin line; the thumb goes in at the middle of the open side; the foot has stood on shelves; the head has hardly been touched
    c.edges((.36, .16, .7, .2), (.14, .62, .52, .16), (.10, .16, .8, .15), (.34, .55, .62, .17), (.26, .14, .09, .10))
    c.crease([(7.55, 0), (8.05, .42), (8.42, .97), (8.75, 1.55)], .005, .06, .8, .014, firm=1.3); c.crease([(0, 1.05), (.42, .55), (.95, 0)], .006, .05, .55, .014); c.crease([(0, 5.12), (.34, 5.2), (.66, 5.16)], .002, .03, .55, .012, dull=.15)
    c.crease([(.62, .2), (.56, 3.1), (.66, 5.6), (.58, 8.6)], .0028, .12, 0, .02, dull=0) # the long soft bend beside the spine, from being opened: it has cracked nothing, and only the light finds it
    c.scratches(220, 1.5, .10); c.scratches(50, .8, .16, .2, .3, (4.4, 7.2, 1.7, .7)); c.scuff(6.3, 7.2, 2.2, .7, 8, .22); c.scuff(1.3, 6.2, 1.1, 1.8, 14, .18)
    return c.finish((1, .988, .955), .07, (.87, .82, .72)).age(.075, 1, ((4.55, 4.35, 1.5, .7), (4.4, 1.05, 1.1, .5), (2.6, 1.15, 1.0, .5), (6.2, 1.15, 1.0, .5)), (((7.55, 0), (8.05, .42), (8.42, .97), (8.75, 1.55)), ((0, 1.05), (.42, .55), (.95, 0)), ((.62, .2), (.56, 3.1), (.66, 5.6), (.58, 8.6))))

def back(size, _):
    k = size / 1024; c = Card(floats(shoot('back', 1024, 1024, k)), W, 64); c.tone(.20, .45); stuck(c, shoot('back', 1024, 1024, k, True), .10); c.press(c.box(W - DISK[0], DISK[1], 5.25, 5.25, -1.6, .13)[0], .010, .20, ((1.75, 7.6, .3, .25),))
    c.edges((.10, .50, .52, .16), (.28, .10, .7, .2), (.07, .10, .2, .15), (.25, .45, .35, .17), (.12, .22, .10, .08)); c.crease([(W, 1.0), (W - .40, .52), (W - .9, 0)], .005, .05, .5, .014); c.crease([(W - .62, .2), (W - .56, 3.1), (W - .66, 5.6), (W - .58, 8.6)], .0026, .12, 0, .02, dull=0)
    c.scratches(180, 1.4, .08); c.scuff(5.75, 8.30, 1.9, .6, -5, 1.0)
    # a mug stood here, half over the edge, one of the nights the playing time warns about
    dx, dy = c.x - 8.02, c.y - 6.72; r = np.hypot(dx, dy * 1.012); turn = np.arctan2(dy, dx); lip = c.noise(.5); dry = np.clip(.5 + .75 * np.sin(turn + 2.6) + .35 * c.noise(.8), 0, 1.25); ring = np.exp(-((r - 1.40 - .012 * lip) / .021) ** 2) * dry + .12 * np.exp(-np.clip(1.40 - r, 0, 9) / .10) * (r < 1.40) * dry + .4 * np.exp(-((r - 1.345) / .012) ** 2) * dry * np.clip(.2 + .5 * c.noise(.6), 0, 1); stain = np.clip(ring, 0, 1.3)[..., None] * .46
    c.ink *= 1 - stain * np.array((.42, .62, .88), np.float32); c.gloss -= ring * .4
    return c.finish((1, .985, .93), .04, (.965, .935, .86)).age(.075, 1, (), (((W, 1.0), (W - .40, .52), (W - .9, 0)), ((W - .62, .2), (W - .56, 3.1), (W - .66, 5.6), (W - .58, 8.6))))

def edges(size, _):
    """The rims of the folds: a line along the crest, and the spine's lettering left mostly alone."""
    k = size / 1024; c = Card(floats(shoot('edges', 1024, 64, k)), W, 5); row = (c.y * c.dpi / k); u = np.where(row < 32, (row / 32) * 2 - 1, ((row - 32) % 16) / 8 - 1); spine = row < 32; foot = row >= 48; end = np.minimum(c.x, W - c.x)
    c.rub += np.where(spine, .16, np.where(foot, .75, .42)) * np.exp(-(u / .5) ** 2) * np.clip(.55 + .6 * c.noise(.5) + .5 * c.noise(.08), 0, 1.8) + np.where(spine, .75, .6) * np.exp(-(1 - np.abs(u)) / .10) * np.clip(.6 + .5 * c.noise(.3), 0, 1.5) + 1.4 * np.exp(-end / .08); return c.finish((1, .985, .945), .10, (.84, .79, .69)).age(.05, 1)

def vinyl(name, seed):
    """Black vinyl does not wear white: it has a grain, a few hairlines, a shine where fingers and drives have rubbed it, and the marks a drive leaves beside its window."""
    c = Card(floats(shoot(name, 640, 640, 1.6)), 5.25, seed); dark = (c.ink.max(2) < .2)[..., None]; c.ink += dark * (.024 * c.noise(.007) + .008 * c.noise(.03))[..., None]; c.scratches(60, .9, .07); c.scratches(26, .5, .10, 1.571, .05, (2.62, 4.4, .22, .5)); c.ink *= 1 + dark * (.10 * np.clip(c.noise(.9), -1, 1.5))[..., None]; return c
def disk(size, _):
    c = vinyl('disk', 3); on = c.ink.mean(2) > .4; c.ink *= (1 + (.016 * c.noise(.02) + .02 * c.noise(.6)) * on)[..., None]; return c.finish((1, .99, .96), .05, (.62, .59, .55)).age(.045, .6)
def diskback(size, _): return vinyl('diskback', 4).finish((1, .99, .96), .05, (.62, .59, .55)).age(.045, .6)

def envelope(size, _):
    """Stout grey paper with long fibres lying every way, soft along its top from the disk going in and out."""
    c = Card(floats(shoot('envelope', 660, 430, 1.6)), 5.4, 11); c.ink *= (1 + .035 * c.noise(.008) + .012 * c.noise(.012, .2) + .012 * c.noise(.2, .012) + .022 * c.noise(.5))[..., None]; c.tone(.07, .7); c.scratches(110, 1.0, .10, .6, 1.4); c.rub += .5 * np.exp(-c.y / .012) * np.clip(.5 + .6 * c.noise(.3), 0, 1.4) + .30 * np.exp(-c.edge() / .02) * np.clip(.4 + .6 * c.noise(.4), 0, 1.3); c.crease([(0, 2.1), (2.6, 2.0), (5.4, 2.16)], .01, .04, .14, .012); return c.finish((1, .995, .98), .06, (.80, .78, .71)).age(.05, .7)

def booklet(size, _):
    c = Card(floats(shoot('booklet', 660, 1020, 1.5)), 5.5, 8); c.tone(.16); c.rub += .5 * np.exp(-c.x / .014) * np.clip(.4 + .6 * c.noise(.4), 0, 1.5); c.crease([(0, 4.1), (2.7, 4.13), (5.5, 4.08)], .012, .05, .30, .01); c.crease([(4.85, 8.5), (5.2, 8.1), (5.5, 7.8)], .01, .04, .45, .01); c.crease([(5.05, 0), (5.3, .28), (5.5, .55)], .01, .04, .35, .01)
    fox = np.clip(c.noise(.05) * c.noise(.7) - 2.2, 0, 1.2) * .10; c.ink *= 1 - fox[..., None] * np.array((.3, .6, .9), np.float32); return c.finish((1, .98, .93), .06, (.93, .9, .82)).age(.045, .5)

if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('faces', nargs='*', help='front back edges disk diskback envelope booklet'); p.add_argument('--painting', default=ART / 'title/sleeve-front.jpg'); p.add_argument('--size', type=int, default=2048); p.add_argument('--proof'); q = p.parse_args(); OUT.mkdir(parents=True, exist_ok=True)
    banner.lift(q.painting).save(ART / 'sleeve/banner.png') if (not q.faces or 'back' in q.faces) else None
    for name in q.faces or ['front', 'back', 'edges', 'disk', 'diskback', 'envelope', 'booklet']:
        c = globals()[name](q.size, q.painting); im = c if isinstance(c, Image.Image) else picture(c.ink); im.save(OUT / f'sleeve-{name}.webp', quality=88 if name in ('front', 'back') else 84, method=6); size = (OUT / f'sleeve-{name}.webp').stat().st_size; more = ''
        if name in ('front', 'back'):
            nx, ny = slopes(c.high, c.dpi); small = lambda a: np.asarray(Image.fromarray(a.astype(np.float32)).resize((FORM, FORM), Image.BOX)); root = lambda a: .5 + .5 * np.sign(a) * np.sqrt(np.abs(np.clip(a, -.64, .64)) / .64)
            f = Image.fromarray((np.clip(np.hstack([root(small(nx)), root(small(ny)), small(c.gloss)]), 0, 1) * 255 + .5).astype(np.uint8)); f.convert('RGB').save(OUT / f'sleeve-{name}-form.webp', quality=93, method=6); more = f", form {(OUT / f'sleeve-{name}-form.webp').stat().st_size / 1000:.0f} KB"
            if q.proof: f.save(Path(q.proof) / f'{name}-form.png')
        if q.proof: im.save(Path(q.proof) / f'{name}.png')
        print(name, im.size, f'{size / 1000:.0f} KB' + more, flush=True)
