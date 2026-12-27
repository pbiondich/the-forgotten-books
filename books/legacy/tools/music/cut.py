"""Cuts the band's notes from the libraries they come from and lays them on one tape: python3 -I tools/music/cut.py [SAMPLES]

  SAMPLES   the folder with the files as downloaded, outside the repository: SAMPLES/vsco, SAMPLES/vcsl, SAMPLES/guitar

Writes page/music/takes.mp3 (the tape) and page/music/takes.json: for every note where it lies on the tape, its true pitch, and the library and file it was cut from.
Nothing may be in here that is not CC0 or in the public domain; test/music.test.ts holds the table to that. To add a note, add its line to SET, fetch its file, and run this again.

A line of SET is (file, options). Options: p plays it at another speed (and so at another pitch), lp dulls it above so many Hz, len seconds kept,
dip takes down what lies between 140 and 900 Hz, soft marks a quiet layer, also a second file laid under it with its own options (g is its loudness in dB).
"""
import json, os, subprocess, sys, tempfile
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, sosfiltfilt, resample_poly
SR = 44100; HERE = os.path.dirname(os.path.abspath(__file__)); BOOK = os.path.join(HERE, '../..')
LIBRARIES = {
    'vsco': {'name': 'VSCO 2 Community Edition, Versilian Studios', 'licence': 'CC0-1.0', 'address': 'https://github.com/sgossner/VSCO-2-CE', 'commit': '52ceb8232052f43e60090dbdccc6eff7d0252ac2'},
    'vcsl': {'name': 'Versilian Community Sample Library, Versilian Studios', 'licence': 'CC0-1.0', 'address': 'https://github.com/sgossner/VCSL', 'commit': '7f9e4b50cf48d03092cbcb8091c77bc67cd81409'},
    'guitar': {'name': 'Spanish classical guitar, FreePats (Roberto)', 'licence': 'CC0-1.0', 'address': 'https://github.com/freepats/spanish-classical-guitar', 'commit': '6f4eb1b092acc88f5448cea1a0001bd07b971af8'}}
NAMES = 'C C# D D# E F F# G G# A A# B'.split(); pitch = lambda s: NAMES.index(s[:-1]) + 12 * (int(s[-1]) + 1)
EDGE, TEN, FRAME, BIG = 'vcsl/Aerophones/Edge-blown Aerophones/', 'vcsl/Aerophones/Edge-blown Aerophones/Baroque Tenor Recorder/SusVib/TenRecorder_SusVib_', 'vcsl/Membranophones/Struck Membranophones/Frame Drum/HDrum', 'vsco/Percussion/BDrumNewhit_'
FL, VS, VN, CE, PZ, HN, HP, TM = 'vsco/Woodwinds/Flute/', 'vsco/Strings/Solo Violin/Arco Vib/LLVln_ArcoVib_', 'vsco/Strings/Violin Section/susVib/VlnEns_susVib_', 'vsco/Strings/Cello Section/susvib/susvib_', 'vsco/Strings/Cello Section/pizzT/pizzT_', 'vsco/Brass/F Horn/sus/MOHorn_sus_', 'vcsl/Chordophones/Composite Chordophones/Folk Harp/EWHarp_Normal_', 'vcsl/Membranophones/Struck Membranophones/Timpani 2/Hit/Timpani1B_hit_'
drum = lambda head, body, g: (FRAME + head, {'p': .8, 'len': 1.0, 'lp': 650, 'dip': .7, 'also': (BIG + body, {'p': .78, 'g': g})})
# each kind: how it is played, whether it keeps its left and right, and its notes. The libraries name most notes an octave below where they sound, so the pitch given here is the sounding one.
SET = {
    'lute': ('pluck', 1, [(f'guitar/samples/{n}.flac', {'m': n, 'len': 1.7}) for n in 'C2 D2 E2 F2 G2 A2 B2 C3 D3 E3 F3 G3 A3 B3 C4'.split()]),
    'harp': ('pluck', 2, [(HP + f'{f}_v3_RR1.wav', {'m': n, 'len': 2.2, 'lp': 1100}) for f, n in (('C1', 'C2'), ('D1', 'D2'), ('E1', 'E2'), ('F#1', 'F#2'), ('G#1', 'G#2'), ('A#1', 'A#2'), ('C2', 'C3'), ('D2', 'D3'), ('E2', 'E3'), ('F#2', 'F#3'), ('G#2', 'G#3'), ('A#2', 'A#3'), ('C3', 'C4'), ('D3', 'D4'))]),
    'timpani': ('stroke', 2, [(TM + f'v{v}_rr{r}_main.wav', {'m': 38.62, 'len': 1.8, 'lp': 650, 'dip': .75, **({'soft': 1} if v == 2 else {})}) for v in (2, 3, 5) for r in (1, 2)]),
    'frame': ('stroke', 1, [drum('L_Hit_v3_rr1_Sum.wav', 'v4_rr1_Sum.wav', 3), drum('L_Hit_v3_rr2_Sum.wav', 'v4_rr2_Sum.wav', 3), drum('L_Hit_v3_rr1_Sum.wav', 'v3_rr2_Sum.wav', 2), drum('L_Hit_v2_rr2_Sum.wav', 'v3_rr1_Sum.wav', 2)]),
    'finger': ('stroke', 1, [(FRAME + f, {'len': .4}) for f in ('S_HitMuted_v2_rr1_Sum.wav', 'S_HitMuted_v2_rr2_Sum.wav', 'L_HitMuted_v2_rr1_Sum.wav', 'L_HitMuted_v2_rr2_Sum.wav')]),
    'flute': ('hold', 1, [(FL + f, {'m': n, 'lp': 3500}) for f, n in (('expvib/LDFlute_expvib_C4_v1_1.wav', 'C5'), ('susNV/LDFlute_susNV_C4_v1_1.wav', 'C5'), ('susvib/LDFlute_susvib_E4_v1_2.wav', 'E5'), ('susvib/LDFlute_susvib_E4_v1_1.wav', 'E5'), ('susNV/LDFlute_susNV_A4_v3_1.wav', 'A5'), ('expvib/LDFlute_expvib_A4_v1_1.wav', 'A5'), ('expvib/LDFlute_expvib_C5_v1_1.wav', 'C6'), ('susvib/LDFlute_susvib_C5_v1_1.wav', 'C6'), ('expvib/LDFlute_expvib_E5_v1_2.wav', 'E6'))]),
    'recorder': ('hold', 1, [((TEN if f not in ('C3', 'E3') else TEN.replace('SusVib', 'Sustain', 1).replace('SusVib', 'Sus')) + f + '_rr1_Main.wav', {'m': n}) for f, n in (('C3', 'C4'), ('D3', 'D4'), ('E3', 'E4'), ('G3', 'G4'), ('A3', 'A4'), ('B3', 'B4'), ('C4', 'C5'), ('D4', 'D5'))]),
    'fiddle': ('hold', 2, [(VS + f'{n}_{l}.wav', {'m': n}) for n in 'C4 E4 G4 A4 C5'.split() for l in 'fp' if n + l not in ('C4p', 'A4f')]),
    'violins': ('hold', 2, [(VN + f + '.wav', {'m': n, 'lp': 3000}) for f, n in (('D3_v1', 'D4'), ('C4_v1', 'C5'))] + [(VN + f + '_v2.wav', {'m': n, 'lp': 3000}) for f, n in (('D3', 'D4'), ('F#3', 'F#4'), ('A3', 'A4'), ('C4', 'C5'), ('E4', 'E5'), ('G4', 'G5'), ('B4', 'B5'), ('D5', 'D6'))]),
    'cellos': ('hold', 2, [(CE + f + '_v3_1.wav', {'m': n}) for f, n in (('C1', 'C2'), ('E1', 'E2'), ('G1', 'G2'), ('B1', 'B2'), ('D2', 'D3'), ('F2', 'F3'), ('A2', 'A3'), ('C3', 'C4'))]),
    'pizz': ('pluck', 1, [(PZ + f + f'_v2_RR{r}.wav', {'m': n, 'len': 1.5}) for f, n in (('C1', 'C2'), ('E1', 'E2'), ('G1', 'G2'), ('B1', 'B2')) for r in (1, 2)]),
    'horn': ('hold', 1, [(HN + f, {'m': n}) for f, n in (('D2_v3_1.wav', 'D3'), ('F2_v2_1.wav', 'F3'), ('A2_v2_1.wav', 'A3'), ('C3_v2_1.wav', 'C4'), ('C3_v3_1.wav', 'C4'))]),
}
REACH = {'horn': 4.6}  # semitones, where it must be more than the usual three: the library's horn has nothing between C and D an octave up
HOLD = 2.35  # seconds kept of a held note: the longest in the theme is two


def read(path): y, sr = sf.read(path, always_2d=True); y = y[:int(12 * sr)]; return (y if sr == SR else resample_poly(y, 147, 160)).astype(float) if sr in (SR, 48000) else 1 / 0
def speed(y, p): return y if p == 1 else np.stack([np.interp(np.arange(0, len(y) - 1, p), np.arange(len(y)), c) for c in y.T], 1)
def swell(y, w=441): m = (y ** 2).mean(1); return np.sqrt(np.convolve(m, np.ones(w) / w, 'same'))
def tuned(y, m):
    """The true pitch near m, from its first overtones over the first second or so."""
    x = y.mean(1)[int(.12 * SR):int(1.3 * SR)]; X = np.log(np.abs(np.fft.rfft(x * np.hanning(len(x)), 1 << 19)) + 1e-9); st = SR / (1 << 19); c = np.arange(-60, 61); f = 440 * 2 ** ((m + c / 100 - 69) / 12)
    s = sum(np.array([X[int(k * q / st + .5)] for q in f]) for k in range(1, 6)); return m + c[np.argmax(np.convolve(s, np.ones(5), 'same')[2:-2]) + 2] / 100
def better(y): return y[:, [int(np.argmax((sosfiltfilt(butter(2, 1200, fs=SR, output='sos'), y, axis=0) ** 2).sum(0)))]]
def one_room(y):
    """Two microphones far apart hear the deep tones out of step, and the sum of left and right then loses them. Below 400 Hz both ears get the better microphone; above it left and right stay as they were."""
    low = sosfiltfilt(butter(2, 400, fs=SR, output='sos'), y, axis=0); return y - low + low[:, [int(np.argmax((low ** 2).sum(0)))]]
def cut(path, how, wide, o):
    y = speed(read(path), o.get('p', 1)); y = one_room(y) if wide == 2 and y.shape[1] == 2 else better(y); y = sosfiltfilt(butter(2, 30, 'high', fs=SR, output='sos'), y, axis=0)
    if 'lp' in o: y = sosfilt(butter(1, o['lp'], fs=SR, output='sos'), y, axis=0)
    if 'dip' in o: y = y - o['dip'] * sosfiltfilt(butter(1, (140, 900), 'band', fs=SR, output='sos'), y, axis=0)
    e = swell(y, 220); top = e[:int(2.5 * SR)].max(); a = int(np.argmax(e > top * (.12 if how == 'hold' else .06))); a = max(0, a - (int(.012 * SR) if how == 'hold' else 130)); n = int(o.get('len', HOLD) * SR); y = y[a:a + n].copy()
    i = min(int(.004 * SR) if how == 'hold' else 40, len(y)); y[:i] *= np.linspace(0, 1, i)[:, None]; z = min(int(.12 * SR), len(y) // o.get('tail', 3)); y[-z:] *= np.linspace(1, 0, z)[:, None] ** 1.5; return y
def loud(y, how): s = y[int(.15 * SR):int(1.3 * SR)] if how == 'hold' else y[:int((.35 if how == 'pluck' else .25) * SR)]; return np.sqrt((s ** 2).mean())
def level(y, how, to=.12): return y * to / loud(y, how)


def tape(chosen, samples, mp3, table, libraries, rate='5'):
    out, at, rows = [np.zeros((4410, 2))], 4410, {}; out[0][2205] = .9  # a click tells where the tape begins, whatever the decoder puts in front
    for inst, (how, wide, files) in chosen.items():
        rows[inst] = []
        for f, o in files:
            y = level(cut(os.path.join(samples, f), how, wide, o), how); m = o.get('m'); m = pitch(m) if isinstance(m, str) else m
            if 'also' in o: g, q = o['also']; z = level(cut(os.path.join(samples, g), how, wide, {**q, 'len': o['len']}), how) * 10 ** (q['g'] / 20); n = max(len(y), len(z)); y = np.pad(y, ((0, n - len(y)), (0, 0))) + np.pad(z, ((0, n - len(z)), (0, 0))); y = level(y, how)
            top = np.abs(y).max(); k = .7 / top; row = {'at': round(at / SR, 5), 'long': round(len(y) / SR, 4), 'k': round(1 / k, 5), 'from': f.split('/')[0], 'file': f.split('/', 1)[1]}
            if m is not None: row['m'] = round(tuned(y, m), 3) if how != 'stroke' else m
            if 'soft' in o: row['soft'] = 1
            if 'also' in o: row['also'] = o['also'][0].split('/', 1)[1]; row['alsoFrom'] = o['also'][0].split('/')[0]
            rows[inst].append(row); y = y * k; out += [np.repeat(y, 2, 1) if y.shape[1] == 1 else y, np.zeros((int(.06 * SR), 2))]; at += len(y) + int(.06 * SR)
    used = {r[k] for v in rows.values() for r in v for k in ('from', 'alsoFrom') if k in r}
    with tempfile.TemporaryDirectory() as d: sf.write(d + '/t.wav', np.concatenate(out), SR, subtype='PCM_24'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', d + '/t.wav', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-q:a', rate, mp3], check=True)
    head = json.dumps({'libraries': {k: v for k, v in libraries.items() if k in used}}, indent=1)[:-2]; body = ',\n'.join('  "%s": {"how": "%s", "wide": %s,%s "takes": [\n   %s]}' % (i, chosen[i][0], 'true' if chosen[i][1] == 2 else 'false', ' "reach": %g,' % REACH[i] if i in REACH else '', ',\n   '.join(json.dumps(r) for r in v)) for i, v in rows.items()); open(table, 'w').write(head + ',\n "band": {\n' + body + '\n }\n}\n')
    print('%d notes, %.0f s, %.2f MB' % (sum(map(len, rows.values())), at / SR, os.path.getsize(mp3) / 1e6)); [print('  %-9s %2d notes %5.1f s' % (i, len(v), sum(r['long'] for r in v))) for i, v in rows.items()]


if __name__ == '__main__': tape(SET, sys.argv[1] if len(sys.argv) > 1 else '/home/claude/work/music-samples', os.path.join(BOOK, 'page/music/takes.mp3'), os.path.join(BOOK, 'page/music/takes.json'), LIBRARIES)
