"""The four pictures on the back, and the one on the booklet, until the new game can give its own.
Honest stand-ins: the original's own pictures out of data/pictures/, cut to shape and laid over each other as its screen did. Nothing is redrawn.
   python3 tools/sleeve/stand_ins.py        writes sources/art/sleeve/back-*.png and booklet-museum.png
To replace one: put a picture of the new game under the same name, 4 wide by 3 high, 640 dots or more across, and print again."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]; DATA = ROOT / 'data/pictures'; OUT = ROOT / 'sources/art/sleeve'
large = lambda name: Image.open(DATA / 'large' / (name + '.png')).convert('RGBA')

def four_by_three(im, box=None, size=(960, 720)):
    im = im.convert('RGB').crop(box) if box else im.convert('RGB'); im = im.resize(size, Image.NEAREST); im.info.clear(); return im

# 1. a corridor of the museum, torches lit, a display case on the right
im = large('museum-views/museum-long-corridor'); w, h = im.size; k = round(h * 4 / 3); four_by_three(im, (w - k, 0, w, h)).save(OUT / 'back-museum.png')
# 2. Thornberry: the wall between the rich and the poor
four_by_three(Image.open(DATA / 'places/thornberry.png'), (0, 0, 427, 320)).save(OUT / 'back-town.png')
# 3. the Blue Lion, one step away, in a corridor where it lives (dungeon levels 5 to 8)
im = large('dungeon-views/corridor'); lion = large('dungeon-creatures/dungeon-creature-09-blue-lion').crop((0, 0, 58 * 8, 63 * 8)).resize((58 * 6, 63 * 6), Image.NEAREST)
im.alpha_composite(lion, (im.width // 2 - lion.width // 2 - 24, im.height - lion.height - 18)); k = round(h * 4 / 3); x = (im.width - k) // 2 - 12; four_by_three(im, (x, 0, x + k, h)).save(OUT / 'back-lion.png')
# 4. the Flip-Flop board as it stands at the start
im = large('gaming-houses/flip-flop-board'); four_by_three(im, (748 - 427, 0, 748 + 427, im.height)).save(OUT / 'back-flip-flop.png')
# the museum's front, from the original's title picture, without its lettering
im = large('full-pictures/title').convert('RGB'); im.info.clear(); im.crop((32, 16 + 552, 2528, 1568)).resize((1248, 500), Image.NEAREST).save(OUT / 'booklet-museum.png')
