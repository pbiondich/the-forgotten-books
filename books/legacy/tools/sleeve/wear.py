"""Forty years of being loved: takes a clean print and gives back its colour, its shape and its shine.
Everything is worked out in inches, so the print may be of any size. Nothing here knows about any one face; make.py says what happened to each.

A Card has three sheets that go together: `ink` (the colours), `high` (how far a spot stands out, in inches) and `gloss` (how much varnish is left, 0 to 1).
Wear is one number for every dot: how much rubbing it has had. The card's own grain then decides which fibres have lost their ink, so a light
rub takes only the high spots and leaves the stipple that real card shows; it is not a white haze laid over the picture."""
import numpy as np
from scipy import ndimage as nd

def smooth(v, a, b):
    t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

class Card:
    def __init__(self, ink, wide=8.75, seed=1):
        self.ink = ink.astype(np.float32); self.h, self.w = ink.shape[:2]; self.dpi = self.w / wide; self.rng = np.random.default_rng(seed)
        y, x = np.mgrid[0:self.h, 0:self.w].astype(np.float32); self.x = (x + .5) / self.dpi; self.y = (y + .5) / self.dpi; self.wide = wide; self.tall = self.h / self.dpi
        self.high = np.zeros((self.h, self.w), np.float32); self.gloss = np.ones_like(self.high); self.rub = np.zeros_like(self.high); self.fresh = np.zeros_like(self.high)
        # the grain: fibres, clumps of fibres, and the slow unevenness of the board
        self.grain = self._even(.75 * self.noise(.004) + .42 * self.noise(.014) + .22 * self.noise(.035) + .2 * self.noise(.006, .05))

    def noise(self, size, long=None):
        """Smooth noise whose lumps are `size` inches across (and `long` inches down), mean 0, spread 1. Lumps smaller than a dot come out as single dots."""
        sy, sx = (long or size) * self.dpi / 2.2, size * self.dpi / 2.2; k = max(1, int(min(sy, sx) / 2.5)); h, w = self.h // k + 3, self.w // k + 3
        n = nd.gaussian_filter(self.rng.standard_normal((h, w)).astype(np.float32), (max(.35, sy / k), max(.35, sx / k)), mode='wrap'); n = (n - n.mean()) / (n.std() + 1e-9)
        return (nd.gaussian_filter(nd.zoom(n, k, order=1), k * .6)[:self.h, :self.w] if k > 1 else n[:self.h, :self.w]).astype(np.float32)

    @staticmethod
    def _even(n):
        """The same noise, spread evenly from 0 to 1."""
        s = np.sort(n[::4, ::4].ravel()); return np.interp(n, s, np.linspace(0, 1, s.size)).astype(np.float32)

    # ---- distances
    def edge(self): return np.minimum(np.minimum(self.x, self.wide - self.x), np.minimum(self.y, self.tall - self.y))
    def sides(self): return self.x, self.wide - self.x, self.y, self.tall - self.y
    def box(self, cx, cy, w, h, turn=0, round_=.1):
        """How far each dot is outside (above 0) or inside (below 0) a rounded box, and where it is on it."""
        a = np.radians(turn); u = (self.x - cx) * np.cos(a) + (self.y - cy) * np.sin(a); v = -(self.x - cx) * np.sin(a) + (self.y - cy) * np.cos(a)
        qx, qy = np.abs(u) - w / 2 + round_, np.abs(v) - h / 2 + round_; return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - round_, u, v
    def path(self, pts, shake=0, n=60):
        """How far each dot is from a line through these points, signed by side, and how far along it lies (0 to 1)."""
        p = np.array(pts, float); t = np.linspace(0, 1, len(p)); q = np.linspace(0, 1, n); line = np.stack([np.interp(q, t, nd.gaussian_filter1d(np.interp(np.linspace(0, 1, 200), t, p[:, i]), 6, mode='nearest')[np.linspace(0, 199, len(p)).astype(int)]) for i in (0, 1)], 1)
        if shake: line[1:-1] += nd.gaussian_filter1d(self.rng.standard_normal((n - 2, 2)), 1.1, axis=0) * shake
        far, side, along = np.full(self.high.shape, 9e9, np.float32), np.ones_like(self.high), np.zeros_like(self.high); lo, hi = line.min(0) - 1.5, line.max(0) + 1.5
        ys, xs = slice(max(0, int(lo[1] * self.dpi)), max(0, int(hi[1] * self.dpi))), slice(max(0, int(lo[0] * self.dpi)), max(0, int(hi[0] * self.dpi))); X, Y = self.x[ys, xs], self.y[ys, xs]; f, s, l = far[ys, xs], side[ys, xs], along[ys, xs]
        for i in range(n - 1):
            a, b = line[i], line[i + 1]; d = b - a; m = d @ d + 1e-12; k = np.clip(((X - a[0]) * d[0] + (Y - a[1]) * d[1]) / m, 0, 1); dx, dy = X - a[0] - k * d[0], Y - a[1] - k * d[1]; g = np.hypot(dx, dy); near = g < f; f[near] = g[near]; s[near] = np.sign(dx * d[1] - dy * d[0])[near]; l[near] = ((i + k) / (n - 1))[near]
        return far, side, along

    # ---- what happens to it
    def edges(self, left, right, top, bottom, corners):
        """The rims rub first, each in its own way. For a side: how hard all along, how much harder at its worst, where that is (0 to 1), and how far it spreads.
        `corners` is how big a bite each has had, in inches: top left, top right, bottom left, bottom right."""
        chip = self.noise(.045); lump = self.noise(.3)
        for d, t, (all_, worst, at, wide) in zip(self.sides(), (self.y / self.tall, self.y / self.tall, self.x / self.wide, self.x / self.wide), (left, right, top, bottom)):
            hard = np.clip((all_ + worst * np.exp(-((t - at) / wide) ** 2)) * (1 + .45 * self.noise(1.6)), 0, 2); reach = .005 + .030 * hard * np.clip(1 + .45 * lump + .3 * chip, .1, 2.4)
            self.rub += np.clip(hard * 2.2, 0, 1.25) * np.exp(-(d / reach) ** 1.4) + .30 * hard * np.exp(-d / .13) * np.clip(.45 + .5 * lump, 0, 1.6); self.gloss -= .5 * np.clip(hard, 0, 1) * np.exp(-d / .10)
        for cx, cy, k in zip((0, self.wide, 0, self.wide), (0, 0, self.tall, self.tall), corners):
            d = np.hypot(self.x - cx, self.y - cy) * (1 + .15 * chip + .13 * lump); self.rub += 1.5 * np.exp(-(d / (k * .75)) ** 2) + .5 * np.exp(-d / k); self.high -= .05 * k * np.exp(-(d / k) ** 2)

    def press(self, d, high, wide=.2, worst=()):
        """Something flat inside has pushed through: a broad, shallow swell. Along its crest the varnish has gone dull; ink is lost only at the few places in `worst` (across, down, how far, how much)."""
        self.high += high * (1 - smooth(d, -wide, wide)); patchy = np.clip(.45 + .5 * self.noise(1.1) + .25 * self.noise(.3), 0, 1.5); self.gloss -= .22 * patchy * np.exp(-((d + wide * .3) / (wide * .6)) ** 2)
        for x, y, r, much in worst: self.rub += much * np.exp(-(np.hypot(self.x - x, self.y - y) / r) ** 2) * np.exp(-((d + .05) / .085) ** 2) * np.clip(.7 + .4 * self.noise(.25) + .3 * self.noise(.08), 0, 1.6)

    def tone(self, much=.2, right=1.0):
        """Card browns from its edges inward, and most on the side where the air gets in."""
        l, r, t, b = self.sides(); a = np.exp(-l / .8) + right * 1.5 * np.exp(-r / 1.0) + .8 * np.exp(-t / .6) + .8 * np.exp(-b / .7); a = np.clip(a * (.8 + .25 * self.noise(2.2) + .1 * self.noise(.6)), 0, 2) * much; self.ink *= 1 - a[..., None] * np.array((.16, .36, .72), np.float32)

    def crease(self, pts, deep=.02, wide=.05, crack=1.0, shake=.012, dull=.4, firm=1.0):
        """A fold that was pressed flat again: a dent with a cracked line of bare card along it."""
        d, side, t = self.path(pts, shake); ends = smooth(t, 0, .06) * (1 - smooth(t, .86, 1)); broken = np.clip(.62 * firm + .75 / firm * self.noise(.22), .55 * (firm > 1), 1.5) * ends
        self.high -= deep * np.exp(-(d / wide) ** 1.4) * ends; self.rub += crack * broken * (1.5 * np.exp(-(d / .0085) ** 2) + .33 * np.exp(-d / .04)); self.gloss -= dull * ends * np.exp(-d / .035)

    def scratches(self, n, long=1.6, deep=.18, lean=1.1, spread=.5, zone=None):
        """Fine lines in the varnish. Only a few go through to the card."""
        from PIL import Image, ImageDraw
        k = 2 if self.w < 3000 else 1; im = Image.new('F', (self.w * k, self.h * k)); g = ImageDraw.Draw(im); R = self.dpi * k
        for _ in range(n):
            x, y = (self.rng.random(2) * (self.wide, self.tall)) if zone is None else (zone[0] + self.rng.standard_normal() * zone[2], zone[1] + self.rng.standard_normal() * zone[3]); a = lean + self.rng.standard_normal() * spread; l = long * self.rng.random() ** 2.2 + .08; bend = self.rng.standard_normal() * .12; v = deep * (.25 + self.rng.random() ** 2)
            p = [((x + np.cos(a + bend * q) * l * q) * R, (y + np.sin(a + bend * q) * l * q) * R) for q in np.linspace(0, 1, 9)]; g.line(p, fill=float(v), width=1)
        s = np.asarray(im.resize((self.w, self.h), Image.BOX) if k > 1 else im).copy(); s *= np.clip(.6 + .7 * self.noise(.25), 0, 1.6); self.rub += s * .9; self.gloss -= np.clip(s * 2.6, 0, .8); self.high -= s * .0016

    def scuff(self, cx, cy, w, h, turn, much=.4):
        """A patch where the sleeve has slid against its neighbours."""
        d, u, v = self.box(cx, cy, w, h, turn, min(w, h) * .45); in_ = 1 - smooth(d, -min(w, h) * .45, .12); streak = np.clip(.42 + .30 * self.noise(.025) + .22 * self.noise(.10) + .34 * self.noise(.55), 0, 1.4); self.rub += much * in_ * streak * .55; self.gloss -= .55 * in_ * np.clip(.5 + .4 * self.noise(.3), 0, 1)

    def finish(self, ageing=(1.0, .972, .90), dirt=.08, bare=(.86, .81, .70)):
        """Turns the rubbing into what one sees: first the ink thins and the card shows through it, then the high fibres are bare, then all of it, and only at the very rim is the bare card dirty."""
        rub = np.clip(self.rub, 0, 2.2) * (1 - .82 * self.fresh); g = self.grain; bare_ = smooth(rub, g * .85 + .26, g * .85 + .62); thin = smooth(rub * (1.25 - .5 * g), .05, .95)
        core = np.array(bare, np.float32) * (1 + .05 * self.noise(.35)[..., None]) + .03 * self.noise(.012)[..., None]; core = core * (1 - np.clip(.30 * np.exp(-self.edge() / .022) * (.7 + .5 * self.noise(.2)), 0, .5)[..., None] * np.array((.8, 1, 1.2), np.float32))
        ink = self.ink * np.array(ageing, np.float32); t = (thin * .42)[..., None]; ink = ink * (1 - t) + (ink * .5 + core * .5) * t; ink = ink * (1 - bare_[..., None]) + core * bare_[..., None]; ink *= 1 - dirt * np.clip(self.noise(1.4) * .4 + self.noise(.25) * .15, 0, 1)[..., None]
        self.gloss = np.clip(self.gloss - thin * .55, 0, 1) * (1 - bare_); self.high -= bare_ * .0010; self.ink = np.clip(ink, 0, 1); return self

def slopes(high, dpi):
    """How the surface leans, across and down, as a normal map wants it."""
    dy, dx = np.gradient(high * dpi); n = 1 / np.sqrt(1 + dx * dx + dy * dy); return -dx * n, dy * n
