"""Puts the recording and our band back to back for the ear: python3 -I pairs.py REFERENCE RENDER OUT [RENDER2]

The same bars from each, the recording first, a second of silence, then ours; the second is brought to the loudness of the first (as the ear weighs it, ITU BS.1770), so that neither wins by being louder.
What it writes holds pieces of the recording: it is for Paul to listen to and is never committed or played in the game.
"""
import os, subprocess, sys, tempfile
import numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from measure import SR, reference, ours, together

QUIET = 5
ref, out, to = sys.argv[1:4]; second = sys.argv[4] if len(sys.argv) > 4 else None; os.makedirs(to, exist_ok=True); DOWN = 10 ** (-QUIET / 20)  # everything so much down, so that no peak is cut off and nothing has to be squeezed
def loudness(x):
    with tempfile.TemporaryDirectory() as d: sf.write(d + '/x.wav', x.T, SR, subtype='FLOAT'); r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', d + '/x.wav', '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(r.rsplit('I:', 1)[1].split('LUFS')[0])
def shape(x, a=.03, z=.25): x = x.copy(); n, m = int(a * SR), int(z * SR); x[:, :n] *= np.linspace(0, 1, n); x[:, -m:] *= np.linspace(1, 0, m); return x
def write(name, x):
    p = np.abs(x).max(); assert p < 1, (name, p)
    with tempfile.TemporaryDirectory() as d: sf.write(d + '/x.wav', x.T, SR, subtype='PCM_24'); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', d + '/x.wav', '-c:a', 'libmp3lame', '-b:a', '256k', '-metadata', 'title=' + name, os.path.join(to, name + '.mp3')], check=True)
def two(s): return s if s.y.ndim > 1 else type(s)(np.stack([s.y, s.y]), s.s)
def pair(name, stems, insts, a, b, tail=0.0, lift=False, also=False):
    """The recording, ours, and, where there is a second render that has these instruments, ours again from that."""
    x = shape(two(together([reference(ref, s) for s in stems])).cut(a * 2 - .03, b * 2 + tail)); lx = loudness(x); k = 10 ** ((-23 - lx) / 20) if lift else DOWN; z, moved = [x], []
    for r in [out, second][:1 + (also and second is not None)]: y = shape(together([ours(r, i) for i in insts]).cut(max(0, a * 2 - .03), b * 2 + tail)); ly = loudness(y); moved.append(lx - ly); z += [np.zeros((2, SR)), y * 10 ** ((lx - ly) / 20)]
    z = np.concatenate(z, 1) * k; z = z * min(1, .9 / np.abs(z).max()); write(name, z); print('%-88s bars %d to %d, %4.1f s, ours moved %s dB to match, peak %.1f dB' % (name, a + 1, b, z.shape[1] / SR, ' and '.join('%+.1f' % m for m in moved), 20 * np.log10(np.abs(z).max())))
def whole(name, render): y = ours(render, 'theme').y; lr, lo = loudness(reference(ref, 'mix').cut(-.2, 153)), loudness(y); x = y * 10 ** ((lr - lo) / 20) * DOWN; write(name, shape(np.concatenate([np.zeros((2, SR // 4)), x], 1), .001, .4)); print('%s: recording %.1f LUFS, ours %.1f, brought to %.1f; peak %.1f dB' % (name, lr, lo, lr - QUIET, 20 * np.log10(np.abs(x).max())))

whole('1 theme - our band', out)
if second: whole('1 theme - our band, notes from the stems', second)
pair('2 pair - the opening (recording, then ours)', ['mix'], ['theme'], 0, 10)
pair('3 pair - middle, the strings come in (recording, then ours)', ['mix'], ['theme'], 40, 50)
pair('4 pair - the build to the end (recording, then ours)', ['mix'], ['theme'], 64, 75, 1.4)
for n, stems, insts, a, b, also in (('flute', ['wind'], ['flute'], 34, 37, 1), ('flute and recorder', ['wind'], ['flute', 'recorder'], 2, 5, 0), ('solo violin', ['strings'], ['fiddle'], 10, 13, 1), ('string section', ['strings', 'bass'], ['violins', 'cellos', 'pizz'], 42, 45, 0), ('low strings, plucked', ['bass'], ['pizz'], 26, 29, 1), ('horn', ['wind'], ['horn'], 0, 2, 1),
                                    ('lute', ['ac_guitar'], ['lute'], 50, 53, 1), ('harp', ['piano', 'keys'], ['harp'], 27, 30, 0), ('frame drum and timpani', ['drums'], ['frame', 'timpani'], 50, 54, 1), ('fingers on the drum', ['drums'], ['finger'], 28, 31, 1)):
    pair(f'5 instrument - {n} ({"his stem, ours from free notes, ours from his stems" if also and second else "his stem, then ours from free notes"})', stems, insts, a, b, lift=True, also=also)
