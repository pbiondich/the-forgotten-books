"""Puts the recording and our band back to back for the ear: python3 -I pairs.py REFERENCE RENDER OUT

The same bars from each, the recording first, a second of silence, then ours; the second is brought to the loudness of the first (as the ear weighs it, ITU BS.1770), so that neither wins by being louder.
What it writes holds pieces of the recording: it is for Paul to listen to and is never committed or played in the game.
"""
import os, subprocess, sys, tempfile
import numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from measure import SR, reference, ours, together

ref, out, to = sys.argv[1:4]; os.makedirs(to, exist_ok=True); DOWN = 10 ** (-3 / 20)  # everything 3 dB down, so that no peak is cut off and nothing has to be squeezed
def loudness(x):
    with tempfile.TemporaryDirectory() as d: sf.write(d + '/x.wav', x.T, SR, subtype='FLOAT'); r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', d + '/x.wav', '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(r.rsplit('I:', 1)[1].split('LUFS')[0])
def shape(x, a=.03, z=.25): x = x.copy(); n, m = int(a * SR), int(z * SR); x[:, :n] *= np.linspace(0, 1, n); x[:, -m:] *= np.linspace(1, 0, m); return x
def write(name, x):
    p = np.abs(x).max(); assert p < 1, (name, p)
    with tempfile.TemporaryDirectory() as d: sf.write(d + '/x.wav', x.T, SR, subtype='PCM_24'); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', d + '/x.wav', '-c:a', 'libmp3lame', '-b:a', '256k', '-metadata', 'title=' + name, os.path.join(to, name + '.mp3')], check=True)
def two(s): return s if s.y.ndim > 1 else type(s)(np.stack([s.y, s.y]), s.s)
def pair(name, stems, insts, a, b, tail=0.0, lift=False):
    x, y = shape(two(together([reference(ref, s) for s in stems])).cut(a * 2 - .03, b * 2 + tail)), shape(together([ours(out, i) for i in insts]).cut(max(0, a * 2 - .03), b * 2 + tail)); lx, ly = loudness(x), loudness(y); g = 10 ** ((lx - ly) / 20)
    k = 10 ** ((-23 - lx) / 20) if lift else DOWN; z = np.concatenate([x * k, np.zeros((2, SR)), y * g * k], 1); top = np.abs(z).max(); z = z * min(1, .95 / top); write(name, z); print('%-58s bars %4.1f to %4.1f, %4.1f s, ours moved %+.1f dB to match, peak %.1f dB' % (name, a + 1, b, z.shape[1] / SR, lx - ly, 20 * np.log10(np.abs(z).max())))

whole = ours(out, 'theme'); lr, lo = loudness(reference(ref, 'mix').cut(-.2, 153)), loudness(whole.y); x = whole.y * 10 ** ((lr - lo) / 20) * DOWN; write('1 theme - synthesized', shape(np.concatenate([np.zeros((2, SR // 4)), x], 1), .001, .4)); print('whole theme: recording %.1f LUFS, ours %.1f, brought to %.1f; peak %.1f dB' % (lr, lo, lr - 3, 20 * np.log10(np.abs(x).max())))
pair('2 pair - the opening (recording, then ours)', ['mix'], ['theme'], 0, 10)
pair('3 pair - middle, the strings come in (recording, then ours)', ['mix'], ['theme'], 40, 50)
pair('4 pair - the build to the end (recording, then ours)', ['mix'], ['theme'], 64, 75, 1.4)
for n, stems, insts, a, b in (('flute', ['wind'], ['flute'], 34, 37), ('flute and recorder', ['wind'], ['flute', 'recorder'], 2, 5), ('solo violin', ['strings'], ['fiddle'], 10, 13), ('string section', ['strings', 'bass'], ['violins', 'cellos'], 42, 45), ('horn', ['wind'], ['horn'], 0, 2),
                              ('lute', ['ac_guitar'], ['lute'], 50, 53), ('harp', ['piano', 'keys'], ['harp'], 27, 30), ('frame drum and timpani', ['drums'], ['frame', 'timpani'], 50, 54), ('fingers on the drum', ['drums'], ['finger'], 28, 31)):
    pair(f'5 instrument - {n} (stem, then ours)', stems, insts, a, b, lift=True)
