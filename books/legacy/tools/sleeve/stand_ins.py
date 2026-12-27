"""The four pictures on the back, and the one on the booklet, until the new game can give its own.
Honest stand-ins: the original's own pictures out of data/pictures/, cut to shape and laid over each other as its screen did. Nothing is redrawn.
   python3 tools/sleeve/stand_ins.py        writes sources/art/sleeve/back-*.png and booklet-museum.png
To replace one: put a picture of the new game under the same name, 4 wide by 3 high, 640 dots or more across, and print again."""
from pathlib import Path
from PIL import Image, ImageChops, ImageFilter

ROOT = Path(__file__).resolve().parents[2]; DATA = ROOT / 'data/pictures'; OUT = ROOT / 'sources/art/sleeve'
large = lambda name: Image.open(DATA / 'large' / (name + '.png')).convert('RGBA')

def four_by_three(im, box, size=(960, 720)):
    """Cut to shape, then photographed off a monitor, as the screens on a box of 1987 were: a little soft, a little glow, the faintest lines."""
    im = im.convert('RGB').crop(tuple(round(v) for v in box)); im.info.clear(); im = im.resize(size, Image.NEAREST).filter(ImageFilter.GaussianBlur(1.5)); im = ImageChops.screen(im, im.filter(ImageFilter.GaussianBlur(9)).point(lambda v: v * .20))
    lines = Image.new('L', (1, size[1])); lines.putdata([238 + 17 * (y % 4 < 2) for y in range(size[1])]); lines = lines.resize(size).filter(ImageFilter.GaussianBlur(.8)); return ImageChops.multiply(im, Image.merge('RGB', [lines] * 3))

# 1. a corridor of the museum, torches lit, a display case on the right
im = large('museum-views/museum-long-corridor'); w, h = im.size; k = round(h * 4 / 3); four_by_three(im, (w - k, 0, w, h)).save(OUT / 'back-museum.png')
# 2. Thornberry at the gate in the wall between the rich and the poor; as much of it as the views beside it show, so that its dots are the same size
four_by_three(Image.open(DATA / 'places/thornberry.png'), (150, 64, 150 + 181, 64 + 136)).save(OUT / 'back-town.png')
# 3. the Blue Lion, one step away, in a corridor where it lives (dungeon levels 5 to 8)
im = large('dungeon-views/corridor'); lion = large('dungeon-creatures/dungeon-creature-09-blue-lion').crop((0, 0, 58 * 8, 63 * 8)).resize((58 * 6, 63 * 6), Image.NEAREST)
im.alpha_composite(lion, (im.width // 2 - lion.width // 2 - 24, im.height - lion.height - 18)); k = round(h * 4 / 3); x = (im.width - k) // 2 - 12; four_by_three(im, (x, 0, x + k, h)).save(OUT / 'back-lion.png')
# 4. the Flip-Flop board as it stands at the start
im = large('gaming-houses/flip-flop-board'); four_by_three(im, (770 - 400, 12, 770 + 400, 612)).save(OUT / 'back-flip-flop.png')
# the museum's front, from the original's title picture, without its lettering
im = large('full-pictures/title').convert('RGB'); im.info.clear(); im.crop((32, 16 + 552, 2528, 1568)).resize((1248, 500), Image.NEAREST).save(OUT / 'booklet-museum.png')
