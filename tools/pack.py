"""Pack the pictures that go inside game.js as lossless WebP, about a third of the size. Run after changing a PNG in web/art; until
then the build quietly uses the PNG itself, so nothing breaks if you forget. python3 tools/pack.py"""
import glob, hashlib, json, os, re
from PIL import Image
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); os.chdir(root)
wanted = sorted({m for f in glob.glob('src/*.ts') for m in re.findall(r"from '\.\./web/art/([\w-]+\.png)'", open(f).read())}); index = {}
for name in wanted:
    src, out = f'web/art/{name}', f'packed/{name[:-4]}.webp'; im = Image.open(src).convert('RGBA'); im.save(out, lossless=True, quality=100, method=6, exact=True)
    assert Image.open(out).convert('RGBA').tobytes() == im.tobytes(), name
    if os.path.getsize(out) < os.path.getsize(src): index[name] = hashlib.sha256(open(src, 'rb').read()).hexdigest()
    else: os.remove(out)
json.dump(index, open('packed/index.json', 'w'), indent=1)
print(len(index), 'pictures packed')
