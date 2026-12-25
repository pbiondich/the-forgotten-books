"""Takes the ending's painting into the game: python3 tools/ending.py <folder of finished paintings>
Reads ending-1-homecoming-<wide|tall>.(png|jpg) and writes web/art/ending-<wide|tall>.webp. Where its parts are, for the camera, is HOME in src/finale.ts."""
import glob, os, sys
from PIL import Image, ImageDraw, ImageFilter
# In the crowd on the right someone holds up a thing like a pistol. Trees and grass from a little further left cover it: (outline, how far left), measured on the painting.
COVER = {'wide': ([(1551, 370), (1592, 370), (1592, 414), (1577, 414), (1576, 407), (1563, 406), (1558, 411), (1551, 411)], 40), 'tall': ([(1116, 459), (1141, 459), (1141, 524), (1132, 524), (1131, 513), (1116, 511)], 27)}
def cover(m, shape):
    line, by = COVER[shape]; mask = Image.new('L', m.size); ImageDraw.Draw(mask).polygon(line, fill=255); there = Image.new('RGB', m.size); there.paste(m, (by, 0)); out = m.copy(); out.paste(there, (0, 0), mask.filter(ImageFilter.GaussianBlur(.8))); return out
for shape, (w, h) in {'wide': (1792, 1008), 'tall': (1152, 1728)}.items():
    for f in sorted(glob.glob(os.path.join(sys.argv[1], f'ending-1-homecoming-{shape}.*')))[:1]:
        m = Image.open(f).convert('RGB'); k = max(w / m.width, h / m.height); m = m.resize((round(m.width * k), round(m.height * k)), Image.LANCZOS); x, y = (m.width - w) // 2, (m.height - h) // 2
        cover(m.crop((x, y, x + w, y + h)), shape).save(f'web/art/ending-{shape}.webp', quality=86, method=6); print(shape, 'from', os.path.basename(f))
