"""Take the pictures of the cast into the game: portraits and pixel figures of named people.

  python3 tools/cast.py /mnt/project-files/art-guide/returns/

Reads files named after their sheet (15-mesron.png, 16-figures-main.png). Portraits go to
web/art/cast/<person>.webp, figures to web/art/cast96.png and cast48.png, and src/castart.ts lists what there is.
Anybody not returned yet keeps the picture they had. adopt.py handles the older sheets 01 to 14.
"""
import sys, os
import numpy as np
from PIL import Image
import sheets, density
from intake import cut, shrink, settle, clear
SIDE = 512
# Portraits, painted or pixel art: one person to a panel, in reading order. `cols` x `rows` panels with flat magenta between them.
PORTRAITS = {
 '15-mesron': (1, 1, ['mesron']),
 '17-portraits-main': (3, 2, ['morle', 'elfron', 'maps', 'kelfar', 'simon', 'mantor']),
 '19-portraits-others': (3, 2, ['holyone', 'priest', 'blindpriest', 'ghost', 'guard', 'mystic']),
 '28-faces-main': (3, 2, ['mesron', 'morle', 'elfron', 'maps', 'kelfar', 'mantor']),
 '29-faces-others': (3, 2, ['simon', 'holyone', 'priest', 'blindpriest', 'ghost', 'guard']),
 '20-portraits-keepers': (3, 2, ['magic', 'weapons', 'armour', 'travel', 'bank', 'dealer']),
 '34-portraits-keepers-b': (3, 2, ['food', 'inn', 'barber', 'tavern', 'healer', 'smith']),
}
# Pixel figures: (name, height beside the hero, who is 1). Two entries for one person are two poses.
FIGURES = {
 '16-figures-main': (3, 2, [('mesron', 1.13), ('mesron.arms', 1.13), ('morle', 1.01), ('elfron', 1.05), ('kelfar', 1.09), ('mantor', 1.1)]),
 '18-figures-others': (3, 2, [('guard', 1.05), ('fortguard', 1.1), ('simon', 1.05), ('maps', 1.0), ('holyone', 1.02), ('priest', 1.02)]),
 '18b-keeper-of-maps': (1, 1, [('maps', 1.0)]),
 # Creatures: the calm row, then the same four attacking.
 **{name: (4, 2, [(k, tall) for k, tall in four] + [(k + '.strike', tall) for k, tall in four]) for name, four in {
  '22-creatures-tomb-a': (('dustfiend', 1.05), ('ratlord', .85), ('asp', .8), ('vermin', 1.0)), '23-creatures-tomb-b': (('toad', .75), ('vine', .95), ('weird', 1.05), ('pluck', 1.0)),
  '24-creatures-dungeon-a': (('shifter', 1.0), ('hulk', 1.35), ('seeker', 1.3), ('warlock', 1.1)), '25-creatures-dungeon-b': (('winsel', .8), ('thunder', 1.05), ('drone', 1.5), ('zabor', .9)),
  '26-creatures-dungeon-c': (('rotan', 1.2), ('mindzap', .9), ('disembowler', 1.05), ('wraith', 1.15)), '27-creatures-dungeon-d': (('serpent', 1.15), ('vision', 1.05), ('squealer', .95), ('ogre', 1.35)),
 }.items()},
 # The last creatures of the second land, monsters 32 to 42.
 **{name: (len(some), 2, [(k, tall) for k, tall in some] + [(k + '.strike', tall) for k, tall in some]) for name, some in {
  '31-creatures-realm-a': (('mantray', 1.0), ('ghoul', 1.15), ('pincer', 1.15), ('jovine', .8)), '32-creatures-realm-b': (('slake', .95), ('cannibal', 1.25), ('grabber', 1.15), ('slither', .95)),
  '33-creatures-realm-c': (('flicker', .9), ('gilgore', 1.15), ('mindscream', .95)),
 }.items()},
 '35-child': (2, 2, [('child', .72), ('child.step', .72), ('child.other', .72), ('child.kneel', .72), ('child.pass', .72)]), # the last two walking pictures are made by strides()
 '26b-death-wraith': (1, 2, [('wraith', 1.15), ('wraith.strike', 1.15)]),
 '21-figures-conclave': (3, 2, [('sorcerer', 1.08), ('sorcerer.cast', 1.08), ('demon', 1.25), ('demon.strike', 1.25), ('ghost', 1.0), ('blindpriest', 1.0)]),
}
# Drawn, but not used, because they do not fit in. Sheet 18's keeper of the maps was cut off at the knees; 18b is the keeper alone.
# Paul chose the wraith of an earlier try at sheet 26, which is 26b.
NOT_YET = {('18-figures-others', 'maps'), ('26-creatures-dungeon-c', 'wraith'), ('26-creatures-dungeon-c', 'wraith.strike')}
# Sheets drawn with finer pixels than the approved figures: how many of the sheet's own dots make one pixel here. They are redrawn with
# pixels that size (coarsen) and then taken over one for one, so nothing is resampled twice.
ROOM = {'34-portraits-keepers-b': .9}  # one broad pair of elbows would make everyone on the sheet small: the frame cuts them instead
COARSE = {'24-creatures-dungeon-a': 5.8, '26-creatures-dungeon-c': 5.8, '26b-death-wraith': 5.8}
BLOCK = 6
def coarsen(im, b):
    """The same figures in larger pixels. The backdrop never bleeds in, edges stay hard, and a dark outline is drawn again."""
    from PIL import ImageFilter
    a = np.asarray(im.convert('RGB')).astype(int); H, W = a.shape[:2]; w, h = round(W / b), round(H / b); on = ~((a[..., 0] > 170) & (a[..., 2] > 170) & (a[..., 1] < 90))
    small = lambda v: np.asarray(Image.fromarray(v.astype('float32')).resize((w, h), Image.BOX)); part = small(on); solid = part > .5
    c = np.dstack([small(a[..., i] * on) for i in range(3)]) / np.maximum(part, .01)[..., None]; o = np.asarray(Image.fromarray(np.clip(c, 0, 255).astype('uint8')).filter(ImageFilter.UnsharpMask(1, 60, 0))).copy()
    n = np.pad(solid, 1); rim = solid & ~(n[:-2, 1:-1] & n[2:, 1:-1] & n[1:-1, :-2] & n[1:-1, 2:]) & (o.astype(int).sum(-1) < 420); o[rim] = (o[rim] * .3).astype('uint8'); o[~solid] = (255, 0, 255)
    return Image.fromarray(o).resize((w * BLOCK, h * BLOCK), Image.NEAREST)
def plain_staff(p):
    """Morle was drawn from the town mage and kept the mage's green gem: a plain wooden knob tells them apart."""
    p = p.copy(); p[:138, :66] = 0; shaft = p[142:170, 18:46].copy(); y, x = np.mgrid[:len(p), :p.shape[1]]
    for j in range(48, 142): p[j, 18:46] = shaft[(j - 48) % len(shaft)]
    d = np.hypot(x - 31, (y - 36) * .9); lit = np.hypot(x - 25, y - 29)
    for near, colour in ((19, (44, 24, 12)), (15, (116, 66, 30))): p[d < near] = (*colour, 255)
    p[(d < 15) & (lit < 9)] = (168, 104, 52, 255); return p
def squat(p):
    """The keeper of the maps came back lanky: a bigger head on a shorter body, like the townsfolk, with a smooth brow and a plain coat."""
    from PIL import ImageDraw, ImageFilter
    p = p.copy(); y, x = np.mgrid[:p.shape[0], :p.shape[1]]
    p[(y > 112) & (y < 152) & (x > 226) & (x < 390) & (p[..., 0] > 150) & (p[..., 2] < 120), :3] = (240, 150, 78)
    c = p[..., :3].astype(int); coat = (c[..., 2] > c[..., 0] + 25) & (c[..., 2] > 60) & (y > 330)
    p[coat, :3] = np.asarray(Image.fromarray(p[..., :3]).filter(ImageFilter.MedianFilter(27)))[coat] if coat.any() else 0
    e = Image.fromarray(p); d = ImageDraw.Draw(e) # simple eyes in clear round spectacles, which vanish otherwise
    for cx in (262, 358): d.ellipse((cx - 41, 182, cx + 41, 262), fill=(74, 42, 26, 255)); d.ellipse((cx - 30, 193, cx + 30, 251), fill=(240, 232, 224, 255)); d.rectangle((cx - 12, 196, cx + 14, 246), fill=(30, 22, 24, 255))
    d.rectangle((300, 212, 320, 221), fill=(74, 42, 26, 255)); p = np.asarray(e).copy()
    im = Image.fromarray(p); m = Image.new('L', im.size)
    ImageDraw.Draw(m).polygon([(80, 0), (510, 0), (510, 378), (470, 380), (436, 350), (420, 318), (396, 318), (376, 360), (340, 384), (300, 386), (256, 372), (232, 344), (222, 318), (196, 326), (166, 358), (130, 378), (80, 378)], fill=255)
    head = im.copy(); head.putalpha(Image.fromarray(np.minimum(np.asarray(m), p[..., 3]))); head = head.crop((80, 0, 510, 390)); big = head.resize((round(head.width * HEAD), round(head.height * HEAD)), Image.NEAREST)
    body = im.crop((0, 330, im.width, im.height)); body = body.resize((round(im.width * 1.04), round(body.height * .74)), Image.NEAREST)
    neck = round(330 * HEAD); W = Image.new('RGBA', (body.width + 40, neck + body.height)); W.alpha_composite(body, (20, neck)); W.alpha_composite(big, (round(20 + 307 * 1.04 - 227 * HEAD), 0)); return np.asarray(W).copy()
HEAD = 1.2
def yellow_eyes(p):
    """The demon's eyes are only a few dots across: a little bigger and one bright yellow, or they fade into the red face."""
    p = p.copy(); c = p[..., :3].astype(int); e = (c[..., 0] > 200) & (c[..., 1] > 120) & (c[..., 2] < 70) & (p[..., 3] > 0); e[len(p) * 4 // 10:] = False
    for _ in range(4): n = np.pad(e, 1); e = n[1:-1, 1:-1] | n[:-2, 1:-1] | n[2:, 1:-1] | n[1:-1, :-2] | n[1:-1, 2:]
    p[e, :3] = (255, 208, 0); return p
RETOUCH = {'demon': yellow_eyes, 'demon.strike': yellow_eyes, 'morle': plain_staff, 'maps': squat, 'vine': lambda p: p, 'vine.strike': lambda p: p, **{k: lambda p: p for k in ('mindzap', 'mindzap.strike', 'serpent', 'serpent.strike', 'vision', 'vision.strike', 'wraith', 'wraith.strike', 'rotan', 'rotan.strike')}} # daylight shows between vines # changes made here to a returned figure, before it is shrunk
def strides(got):
    """Both steps of the child came back the same. The second is made from the first by swapping which bare leg is in the shade, on the far side,
    and a third with the legs passing. Places are measured on this very sheet, in its own dots."""
    p = got[1]; Y, X = np.mgrid[:p.shape[0], :p.shape[1]]; on = p[..., 3] > 0; rim = p[..., :3].max(2) < 70
    fore = on & (X < 112) & (Y > 374 + (X - 60) * .4); hind = on & (X > 154) & (X < 252) & (Y > 390 - np.clip(X - 203, 0, 9)) & ~((X > 180) & (X < 205) & (Y < 399)) & ~((X > 212) & (Y < 412))
    body = p.copy(); body[fore | hind] = 0
    def leg(m, shade, hip=(0, 0), turn=0, by=(0, 0)):
        q = np.where(m[..., None], p, 0).astype('uint8'); c = q[..., :3].astype(float); c[m & ~rim] *= (.66, .6, .62) if shade else 1; q[..., :3] = c; im = Image.fromarray(q)
        return im.rotate(turn, Image.NEAREST, center=hip, translate=by) if turn or by != (0, 0) else im
    def join(*parts):
        W = Image.new('RGBA', (p.shape[1], p.shape[0]))
        for q in parts: W.alpha_composite(q)
        return np.asarray(W).copy()
    whole = Image.fromarray(body)
    got[1] = join(leg(hind, True), leg(fore, False), whole); got[2] = join(leg(fore, True), leg(hind, False), whole)
    got[4] = join(leg(hind, True, (185, 392), -14, (-44, -22)), leg(fore, False, (85, 385), 14, (36, -3)), whole); return got
def unpink(p):
    """The backdrop tints the outline of a figure purple here and there: those dots become plain outline."""
    c = p[..., :3].astype(int); on = np.pad(p[..., 3] > 0, 1); rim = on[1:-1, 1:-1] & ~(on[:-2, 1:-1] & on[2:, 1:-1] & on[1:-1, :-2] & on[1:-1, 2:])
    p[rim & (np.minimum(c[..., 0], c[..., 2]) - c[..., 1] > 14), :3] = (24, 14, 26); return p
def plug(p):
    """Backdrop that shows through a mouth, between teeth: small holes with no way out are filled with a dark red."""
    p = p.copy(); c = p[..., :3].astype(int); on = p[..., 3] > 0; gone = ~on; seen = on.copy(); H, W = on.shape
    for y, x in zip(*np.nonzero(gone)):
        if seen[y, x]: continue
        todo, hole, out = [(y, x)], [], False; seen[y, x] = True
        while todo:
            j, i = todo.pop(); hole.append((j, i)); out |= j in (0, H - 1) or i in (0, W - 1)
            for J, I in ((j - 1, i), (j + 1, i), (j, i - 1), (j, i + 1)):
                if 0 <= J < H and 0 <= I < W and not seen[J, I]: seen[J, I] = True; todo.append((J, I))
        if not out and len(hole) < 500:
            for j, i in hole: p[max(0, j - 2):j + 3, max(0, i - 2):i + 3][np.minimum(c[max(0, j - 2):j + 3, max(0, i - 2):i + 3, 0], c[max(0, j - 2):j + 3, max(0, i - 2):i + 3, 2]) - c[max(0, j - 2):j + 3, max(0, i - 2):i + 3, 1] > 40] = (58, 12, 14, 255)
    return p
def dust(p):
    """Drops lone dots, such as the ends of whiskers too thin to survive the shrinking."""
    on = np.pad(p[..., 3] > 0, 2); near = sum(np.roll(on, (j, i), (0, 1)).astype(int) for j in (-1, 0, 1) for i in (-1, 0, 1))[2:-2, 2:-2]; p[near <= 2] = 0; return p
def load(src, name):
    for e in ('.png', '.jpg', '.jpeg', '.webp'):
        p = os.path.join(src, name + e)
        if os.path.exists(p): return Image.open(p)
def panels(im, cols, rows):
    """The pictures between the magenta bands. One picture on its own is taken whole."""
    im = im.convert('RGB')
    if cols * rows == 1: return [im]
    a = np.asarray(im).astype(int); H, W = a.shape[:2]; key = (np.minimum(a[..., 0], a[..., 2]) - a[..., 1] > 90) & (np.abs(a[..., 0] - a[..., 2]) < 80); out = []
    def trim(x0, y0, x1, y1): # shrink a cell until no side is mostly magenta, then a little more for the soft edge
        for _ in range(max(W, H)):
            cut_ = False
            if key[y0:y1, x0].mean() > .3: x0 += 1; cut_ = True
            if key[y0:y1, x1 - 1].mean() > .3: x1 -= 1; cut_ = True
            if key[y0, x0:x1].mean() > .3: y0 += 1; cut_ = True
            if key[y1 - 1, x0:x1].mean() > .3: y1 -= 1; cut_ = True
            if not cut_: break
        return x0 + 3, y0 + 3, x1 - 3, y1 - 3
    def lines(share, n, size): # the middles of the bands, or even spacing where the model drew none
        out = [0]
        for i in range(1, n):
            mid = size * i // n; lo, hi = mid - size // n // 4, mid + size // n // 4; s = share[lo:hi]; hit = np.nonzero(s > .6)[0]; out.append(lo + int(hit.mean()) if len(hit) else mid)
            if not len(hit): print('NO BAND near', mid)
        return out + [size]
    xs, ys = lines(key.mean(0), cols, W), lines(key.mean(1), rows, H)
    for j in range(rows):
        for i in range(cols): out.append(im.crop(trim(xs[i], ys[j], xs[i + 1], ys[j + 1])))
    return out
def backdrop(im):
    a = np.asarray(im.convert('RGB').resize((192, 128), Image.NEAREST)).astype(int); return ((np.minimum(a[..., 0], a[..., 2]) - a[..., 1] > 90) & (np.abs(a[..., 0] - a[..., 2]) < 80)).mean()
def keyed(im):
    a = np.asarray(im.convert('RGB')).astype(int); r, g, b = a[..., 0], a[..., 1], a[..., 2]; solid = ~((np.minimum(r, b) - g > 60) & (np.abs(r - b) < 90)); return np.dstack([a, solid * 255]).astype('uint8')
def busts(im, cols, rows, reach=False):
    """Pixel busts from a sheet, cell by cell. The rim of each cell is left out, since models like to rule thin lines between cells and to run the shoulders up to them."""
    W, H = im.size; m = W // 115; out = []; rows_ = [keyed(im.crop((0, H * j // rows + m, W, H * (j + 1) // rows - m))) for j in range(rows)]
    for j in range(rows):
        for i in range(cols):
            a, b = W * i // cols + m, W * (i + 1) // cols - m; row = rows_[j]; share = (row[..., 3] > 0).sum(0)
            # an elbow that reaches into the next cell goes to the one it belongs to: where a clear gap lies near the line, cut there
            def gap(x):
                near = [g for g in range(max(0, x - W // cols // 8), min(W, x + W // cols // 8)) if share[g] == 0]; return min(near, key=lambda g: abs(g - x)) if reach and near and share[x - m:x + m].any() else None
            if i and gap(W * i // cols) is not None: a = gap(W * i // cols)
            if i < cols - 1 and gap(W * (i + 1) // cols) is not None: b = gap(W * (i + 1) // cols)
            p = row[:, a:b]; ys, xs = np.nonzero(p[..., 3]); out.append(p[ys.min():ys.max() + 1, xs.min():xs.max() + 1])
            deep = np.nonzero((p[..., 3] > 0).mean(1) > .3)[0]; out[-1] = out[-1][:deep.max() + 1 - ys.min()] # nothing hangs below the chest
    return out
def alone(im, dots=128, up=4):
    """A single pixel portrait, which may run off the foot of the picture. Models draw these finer than sheet 14, so it is brought down to
    `dots` high with a small palette (settle keeps rare vivid colours, such as the green eye on Mesron's hat), then enlarged in whole steps."""
    p = keyed(im); ys, xs = np.nonzero(p[..., 3]); p = p[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; q = shrink(p, dots / max(p.shape[:2])); settle({0: q}, 64)
    W = Image.new('RGBA', (dots, dots)); i = Image.fromarray(q); W.paste(i, ((dots - i.width) // 2, dots - i.height)); return W.resize((dots * up, dots * up), Image.NEAREST)
def square(p):
    w, h = p.size; s = min(w, h); return p.crop(((w - s) // 2, 0, (w - s) // 2 + s, s)).resize((SIDE, SIDE), Image.LANCZOS) # keep the top: hats matter more than chests
def main(src):
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); art = root + '/web/art/'; os.makedirs(art + 'cast', exist_ok=True); faces, figs = [], []
    for name, (cols, rows, who) in PORTRAITS.items():
        im = load(src, name)
        if im is None: continue
        if backdrop(im) > .3: # pixel art on magenta, like sheet 14: cut out, one scale for the whole sheet, no smoothing
            if len(who) == 1: alone(im).save(f'{art}cast/{who[0]}.webp', lossless=True, method=6); faces.append(who[0]); print('pixel portrait', who[0]); continue
            density.warn(im, name, rows); got = busts(im, cols, rows, name in ROOM); room = max(max(q.shape[:2]) for q in got) * ROOM.get(name, 1)
            for k, q in zip(who, got):
                if (name, k) in NOT_YET: continue
                q = Image.fromarray(q); q = q.resize((round(q.width * SIDE / room), round(q.height * SIDE / room)), Image.NEAREST); W = Image.new('RGBA', (SIDE, SIDE)); W.paste(q, ((SIDE - q.width) // 2, SIDE - q.height)); W.save(f'{art}cast/{k}.webp', quality=92, method=6); faces.append(k); print('pixel portrait', k, q.size)
            continue
        for k, p in zip(who, panels(im, cols, rows)): square(p).save(f'{art}cast/{k}.webp', quality=86, method=6); faces.append(k); print('portrait', k, p.size)
    for name, (cols, rows, who) in FIGURES.items():
        im = load(src, name)
        if im is None: continue
        if name in COARSE: im = coarsen(im, COARSE[name])
        density.warn(im, name, rows); sheets.SHEETS[name] = (cols, rows, who[:cols * rows]); got = cut(im, name); got = strides(got) if name == '35-child' else got; got = {i: RETOUCH.get(who[i][0], plug if 'creatures' in name else lambda p: p)(p) for i, p in got.items()}; one = {}
        for i, (k, _) in enumerate(who): # a person's poses share one scale, set by the tallest standing height of the first
            if i in got: one.setdefault(k.split('.')[0], []).append(i)
        for poses in one.values():
            room = max(max(got[i].shape[:2]) for i in poses); room = max(room, 95 * BLOCK) if name in COARSE else room; q = {d: {i: shrink(got[i], (d - 1) / room) for i in poses} for d in (48, 96)}
            for d in q: settle(q[d], 60 if name == '21-figures-conclave' else 40) # small bright eyes need the room
            for i in poses:
                k, tall = who[i]
                if (name, k) not in NOT_YET: figs.append((k, round(tall * room / got[poses[0]].shape[0], 2), dust(unpink(q[48][i])), dust(unpink(q[96][i]))))
    # The dungeon creatures as the original drew them (tools/sheet-parts/dungeon.png, from MON0.OUT and MON1.OUT, in the tombs' colours), until they are redrawn.
    done = {f[0] for f in figs}; old = Image.open(root + '/tools/sheet-parts/dungeon.png').convert('RGBA'); beasts = [b for n in sorted(FIGURES) if 'dungeon' in n for b in FIGURES[n][2][:4]]
    for i, (k, tall) in enumerate(beasts):
        if k in done: continue
        p = old.crop((i % 8 * 64, i // 8 * 64, i % 8 * 64 + 64, i // 8 * 64 + 64)); p = p.crop(p.getbbox()); figs.append((k, round(tall * 96 / p.height, 2), np.asarray(p.resize((p.width // 2, p.height // 2), Image.NEAREST)), np.asarray(p)))
    for d, at in ((48, 2), (96, 3)):
        W = Image.new('RGBA', (d * 16, d * 16))
        for i, f in enumerate(figs): c = f[at]; W.paste(Image.fromarray(c), (i % 16 * d + (d - c.shape[1]) // 2, i // 16 * d + d - c.shape[0]))
        a = np.asarray(W).copy(); a[a[..., 3] == 0] = 0; Image.fromarray(a).save(f'{art}cast{d}.png', optimize=True)
    open(root + '/src/castart.ts', 'w').write('// Written by tools/cast.py. Who has a portrait in web/art/cast/, and whose figure is in each square of web/art/cast48.png and cast96.png\n// (16 to a row), with how big the square is drawn beside the hero\'s.\n'
        f'export const PAINTED: readonly string[] = {list(dict.fromkeys(faces))!r};\nexport const FIGURES: readonly (readonly [string, number])[] = [' + ', '.join(f"['{k}', {b}]" for k, b, *_ in figs) + '];\n'); print(len(faces), 'portraits,', len(figs), 'figures')
if __name__ == '__main__': main(*sys.argv[1:2])
