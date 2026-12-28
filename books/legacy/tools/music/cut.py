"""Cuts the band's notes from the libraries they come from and lays them on tapes, one for every instrument: python3 -I tools/music/cut.py [SAMPLES]

  SAMPLES   the folder with the files as downloaded, outside the repository: SAMPLES/vsco, SAMPLES/vcsl, SAMPLES/guitar

Writes page/music/takes/NAME.mp3 (the tapes) and page/music/takes.json: for every note where it lies on its tape, its true pitch, how loudly it was played, and the library and file it was cut from.
Nothing may be in here that is not CC0 or in the public domain; test/music.test.ts holds the table to that. To add a note, add its line below, fetch its file, and run this again.
"""
import json, os, subprocess, sys, tempfile
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, sosfiltfilt, resample_poly
SR = 44100; HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../page/music/')
LIBRARIES = {
    'vsco': {'name': 'VSCO 2 Community Edition, Versilian Studios', 'licence': 'CC0-1.0', 'address': 'https://github.com/sgossner/VSCO-2-CE', 'commit': '52ceb8232052f43e60090dbdccc6eff7d0252ac2'},
    'vcsl': {'name': 'Versilian Community Sample Library, Versilian Studios', 'licence': 'CC0-1.0', 'address': 'https://github.com/sgossner/VCSL', 'commit': '7f9e4b50cf48d03092cbcb8091c77bc67cd81409'},
    'guitar': {'name': 'Spanish classical guitar, FreePats (Roberto)', 'licence': 'CC0-1.0', 'address': 'https://github.com/freepats/spanish-classical-guitar', 'commit': '6f4eb1b092acc88f5448cea1a0001bd07b971af8'}}
NAMES = 'C C# D D# E F F# G G# A A# B'.split(); pitch = lambda s: NAMES.index(s[:-1]) + 12 * (int(s[-1]) + 1); up = lambda n: n[:-1] + str(int(n[-1]) + 1)  # the libraries name most notes an octave below where they sound
STRINGS, SKINS, TENOR, FLUTE = 'vsco/Strings/', 'vcsl/Membranophones/Struck Membranophones/', 'vcsl/Aerophones/Edge-blown Aerophones/Baroque Tenor Recorder/', 'vsco/Woodwinds/Flute/'
# each instrument's tape: the rate the page unpacks it at, which is as low as what it holds allows, for that is what it costs in memory; and its tone, so many dB above (or, below 0, under) so many Hz
TAPES = dict(violins=(32000, 5, 2200), violas=(32000, 3, 1800), fiddle=(28000, 2, 2500), cellos=(22050, 2, 1500), basses=(16000, -4, 110), pizz=(16000,), basspizz=(16000,), flute=(28000, 2, 2500), recorder=(24000,), horn=(16000,), lute=(32000, 1, 2500), harp=(22050, 3, 1800), timpani=(16000,), cassa=(16000,), hands=(32000,))
ONE = {'basses', 'pizz', 'basspizz', 'horn', 'lute', 'timpani', 'cassa'}  # kept in one channel: left and right hardly differ, and the hall spreads them
ON = dict(roll='timpani', frame='hands', edge='hands', hand='hands')  # kinds that share another's tape
SET = {}
def add(kind, how, rows): SET.setdefault(kind, (how, []))[1].extend(rows)
def layers(kind, how, form, names, marks, **o):
    for n in names.split():
        for v, l in marks: add(kind, how, [(form.format(n=n, v=v), dict(m=up(n), layer=l, **o))])
def pairs(kind, form, names, length):
    for n in names.split(): add(kind, 'pluck', [(form.format(n=n, r=r), dict(m=up(n), len=length)) for r in (1, 2)])
layers('violins', 'hold', STRINGS + 'Violin Section/susVib/VlnEns_susVib_{n}_v{v}.wav', 'D3 F#3 A3 C4 E4 G4 B4 D5', ((1, 'p'), (2, 'f'))); pairs('violins.short', STRINGS + 'Violin Section/Spic/VlnEns_Spic_{n}_v2_rr{r}.wav', 'D3 F#3 A3 C4 E4 G4 B4 D5', .55)
layers('violas', 'hold', STRINGS + 'Viola Section/susvib/ViolaEns_susvib_{n}_v{v}_1.wav', 'E2 G2 B2 D3 F3 A3 C4 E4', ((1, 'p'), (2, 'f'))); pairs('violas.short', STRINGS + 'Viola Section/spic/Violas_spic_{n}_v2_rr{r}.wav', 'G2 B2 D3 F3 A3', .55)
layers('cellos', 'hold', STRINGS + 'Cello Section/susvib/susvib_{n}_v{v}_1.wav', 'C1 E1 G1 B1 D2 F2 A2 C3', ((1, 'p'), (3, 'f'))); pairs('cellos.short', STRINGS + 'Cello Section/spic/spic_{n}_v2_RR{r}.wav', 'C1 E1 G1 B1 D2 F2 A2 C3', .6)
layers('basses', 'hold', STRINGS + 'Solo Contrabass/SusVib/BKCtbss_SusVib_{n}_v{v}_rr1.wav', 'F#0 G0 A#0 C1 D1 E1 F#1', ((1, 'p'), (3, 'f')))
pairs('pizz', STRINGS + 'Cello Section/pizzT/pizzT_{n}_v2_RR{r}.wav', 'C1 E1 G1 B1 D2', 1.3); pairs('basspizz', STRINGS + 'Solo Contrabass/Pizz/BKCtbss_Pizz_{n}_v1_rr{r}.wav', 'G0 C1 D1 E1', 1.5)
add('fiddle', 'hold', [(f'{STRINGS}Solo Violin/Arco Vib/LLVln_ArcoVib_{n}_{l}.wav', dict(m=n, layer=l)) for n in 'C4 E4 G4 A4 C5'.split() for l in 'pf' if n + l not in ('C4p', 'A4f')])
add('flute', 'hold', [(f'{FLUTE}{f[:6]}/LDFlute_{f}.wav', dict(m=n)) for f, n in (('expvib_C4_v1_1', 'C5'), ('susvib_C4_v1_2', 'C5'), ('expvib_E4_v1_1', 'E5'), ('susvib_E4_v1_2', 'E5'), ('expvib_A4_v1_1', 'A5'), ('susvib_A4_v1_1', 'A5'), ('expvib_C5_v1_1', 'C6'), ('expvib_C5_v1_2', 'C6'), ('susvib_C5_v1_1', 'C6'), ('expvib_E5_v1_1', 'E6'))]); pairs('flute.short', FLUTE + 'stac/LDFlute_stac_{n}_v3_rr{r}.wav', 'C4 E4 A4 C5 E5', .45)
add('recorder', 'hold', [(f'{TENOR}Sustain/TenRecorder_Sus_{n}_rr1_Main.wav', dict(m=up(n))) for n in 'C3 D3 E3 F#3 G#3 A#3 C4 D4'.split()] + [(f'{TENOR}SusVib/TenRecorder_SusVib_{n}_rr1_Main.wav', dict(m=up(n))) for n in 'G3 A3 B3 C4'.split()]); add('recorder.short', 'pluck', [(f'{TENOR}Staccato/TenRecorder_Stac_{n}_rr1_Main.wav', dict(m=up(n), len=.4)) for n in 'C3 D3 E3 F#3 G#3 A#3 C4 D4'.split()])
for n in 'G1 A#1 D2 F2 A2 C3'.split(): layers('horn', 'hold', 'vsco/Brass/F Horn/sus/MOHorn_sus_{n}_v{v}_1.wav', n, ((2 if n == 'C3' else 1, 'p'), (3, 'f')))
add('lute', 'pluck', [(f'guitar/samples/{n}{o}.flac', dict(m=f'{n}{o}', len=1.9)) for o in (2, 3, 4, 5) for n in 'CDEFGAB' if o < 5 or n == 'C'])
for v, l, s in ((2, 'p', 1.7), (3, 'f', 2.3)): layers('harp', 'pluck', 'vcsl/Chordophones/Composite Chordophones/Folk Harp/EWHarp_Normal_{n}_v{v}_RR1.wav', 'C1 D1 E1 F#1 G#1 A#1 C2 D2 E2 F#2 G#2 A#2 C3 D3 E3 F#3 G#3 A#3 C4 D4 E4 F#4 G#4', ((v, l),), len=s)
for r in (1, 2):
    add('timpani', 'stroke', [(f'{SKINS}Timpani 2/Hit/Timpani1B_hit_v{v}_rr{r}_main.wav', dict(m=38.62, len=2., layer=l)) for v, l in ((2, 'p'), (3, 'm'), (5, 'f'))]); add('cassa', 'stroke', [(f'vsco/Percussion/BDrumNewhit_v{v}_rr{r}_Sum.wav', dict(p=.8, len=1.5, layer=l)) for v, l in ((2, 'p'), (4, 'm'), (5, 'f'))])
    for v, l in ((2, 'p'), (3, 'f')): add('frame', 'stroke', [(f'{SKINS}Frame Drum/HDrumL_Hit_v{v}_rr{r}_Sum.wav', dict(p=.84, len=1.1, layer=l))]); add('edge', 'stroke', [(f'{SKINS}Frame Drum/HDrumS_Hit_v{v}_rr{r}_Sum.wav', dict(len=.8, layer=l))]); add('hand', 'stroke', [(f'{SKINS}Frame Drum/HDrum{k}_HitMuted_v{v}_rr{r}_Sum.wav', dict(len=.45, layer=l)) for k in 'SL'])
add('roll', 'stroke', [('vsco/Percussion/Timpani/Rolls/Timpani1_Roll_v3_rr1_Sum.wav', dict(m=42.1, len=3.2))])
HOLD = 2.7  # seconds kept of a held note


def read(path): y, sr = sf.read(path, always_2d=True); y = y[:int(12 * sr)]; return (y if sr == SR else resample_poly(y, 147, 160)).astype(float) if sr in (SR, 48000) else 1 / 0
def speed(y, p): return y if p == 1 else np.stack([np.interp(np.arange(0, len(y) - 1, p), np.arange(len(y)), c) for c in y.T], 1)
def swell(y, w=660): m = (y ** 2).mean(1); return np.sqrt(np.convolve(m, np.ones(w) / w, 'same'))
def tuned(y, m):
    """The true pitch near m, from its first overtones over the first second or so."""
    x = y.mean(1)[int(.12 * SR):int(1.3 * SR)]; X = np.log(np.abs(np.fft.rfft(x * np.hanning(len(x)), 1 << 19)) + 1e-9); st = SR / (1 << 19); c = np.arange(-60, 61); f = 440 * 2 ** ((m + c / 100 - 69) / 12)
    s = sum(np.array([X[int(k * q / st + .5)] for q in f]) for k in range(1, 6)); return m + c[np.argmax(np.convolve(s, np.ones(5), 'same')[2:-2]) + 2] / 100
def one_room(y):
    """Two microphones far apart hear the deep tones out of step, and the sum of left and right then loses them. Below 400 Hz both ears get the better microphone; above it left and right stay as they were."""
    low = sosfiltfilt(butter(2, 400, fs=SR, output='sos'), y, axis=0); return y - low + low[:, [int(np.argmax((low ** 2).sum(0)))]]
def cut(path, how, o):
    y = speed(read(path), o.get('p', 1)); y = one_room(y) if y.shape[1] == 2 else y; y = sosfiltfilt(butter(2, 28, 'high', fs=SR, output='sos'), y, axis=0); e = swell(y)
    if how != 'hold':
        top = e[:int(2.5 * SR)].max(); a = max(0, int(np.argmax(e > top * .05)) - 200); n = int(o['len'] * SR); y, e = y[a:a + n].copy(), e[a:a + n]; rise = float(np.argmax(e > .6 * e.max())) / SR; y[:60] *= np.linspace(0, 1, 60)[:, None]
    else:  # from its start, or a third of a second before it stands if it is slow to; what sways afterwards is evened out a little, so that it can go round
        top = np.median(e[int(.5 * SR):int(4 * SR)]); on = int(np.argmax(e > top * .06)); full = on + int(np.argmax(e[on:] > top * .75)); a = max(0, on - 300, full - int(.3 * SR)); n = int(HOLD * SR); w = np.hanning(int(.7 * SR)); slow = np.sqrt(np.convolve((y ** 2).mean(1), w / w.sum(), 'same')); g = np.ones(len(y)); g[full:] = np.clip(np.median(slow[full:full + n]) / (slow[full:] + 1e-9), .4, 2.5) ** .6; g[:full] = g[full]; y = (y * g[:, None])[a:a + n].copy(); rise = (full - a) / SR; y[:300] *= np.linspace(0, 1, 300)[:, None]
    z = min(int(.1 * SR), len(y) // 3); y[-z:] *= np.linspace(1, 0, z)[:, None] ** 1.5; return y, rise
def even(y, rate):  # a browser draws straight lines between samples, which takes off the top; it is given back beforehand
    X = np.fft.rfft(y, axis=0); f = np.fft.rfftfreq(len(y), 1 / SR); return np.fft.irfft(X / (np.sinc(np.minimum(f / rate, .4)) ** 2)[:, None], len(y), axis=0)
def tone(y, rate, db=0, hz=0): return y if not db else y + (10 ** (abs(db) / 20) - 1) * sosfilt(butter(1, hz, 'high' if db > 0 else 'low', fs=SR, output='sos'), y, axis=0)


if __name__ == '__main__':
    samples = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/work/music-samples'; band, tapes, size = {}, {}, 0; os.makedirs(OUT + 'takes', exist_ok=True)
    for name, spec in TAPES.items():
        kinds = [k for k in SET if ON.get(k, k.split('.')[0]) == name]; out, at = [np.zeros((4410, 2))], 4410; out[0][2204:2207] = .8; wide = False  # a click tells where the tape begins, whatever the decoder puts in front
        for kind in kinds:
            how, files = SET[kind]; rows = []
            for f, o in files:
                y, rise = cut(os.path.join(samples, f), how, o); s = y[int((rise + .1) * SR):int((rise + 1.4) * SR)] if how == 'hold' else y[:int((.35 if how == 'pluck' else .25) * SR)]; y = y * .12 / np.sqrt((s ** 2).mean()); m = o.get('m'); m = pitch(m) if isinstance(m, str) else m
                r = {'m': m if how == 'stroke' or '.short' in kind else round(tuned(y, m), 3)} if m is not None else {}; y = even(tone(y, *spec), spec[0]); one = name in ONE or 10 * np.log10(((y[:, 0] - y[:, -1]) ** 2).sum() / ((y[:, 0] + y[:, -1]) ** 2).sum() + 1e-9) < -11.5; y = y.mean(1)[:, None] if one else y; k = .7 / np.abs(y).max(); wide |= not one
                r = dict(at=round(at / SR, 5), long=round(len(y) / SR, 4), k=round(1 / k, 4), rise=round(rise, 3), **r, **({'layer': o['layer']} if 'layer' in o else {}), **({'one': 1} if one else {})); r['from'], r['file'] = f.split('/', 1); rows.append(r); y = y * k; out += [np.repeat(y, 2, 1) if y.shape[1] == 1 else y, np.zeros((2646, 2))]; at += len(y) + 2646
            band[kind] = dict(how=how, tape=name, takes=rows)
        y = np.concatenate(out); y = y if wide else y[:, :1]; tapes[name] = dict(rate=spec[0], wide=wide, seconds=round(len(y) / SR, 1))
        with tempfile.TemporaryDirectory() as d: sf.write(d + '/t.wav', y, SR, subtype='PCM_24'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', d + '/t.wav', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-q:a', '3', OUT + f'takes/{name}.mp3'], check=True)
        b = os.path.getsize(OUT + f'takes/{name}.mp3'); size += b; print('%-9s %3d notes %5.0f s %5.2f MB' % (name, sum(len(band[k]['takes']) for k in kinds), len(y) / SR, b / 1e6))
    row = lambda k, v: '  "%s": {"how": "%s", "tape": "%s", "takes": [\n   %s]}' % (k, v['how'], v['tape'], ',\n   '.join(json.dumps(r) for r in v['takes']))
    open(OUT + 'takes.json', 'w').write('{\n "libraries": ' + json.dumps(LIBRARIES, indent=1) + ',\n "tapes": ' + json.dumps(tapes, indent=1) + ',\n "band": {\n' + ',\n'.join(row(k, v) for k, v in band.items()) + '\n }\n}\n'); print('%d notes, %.2f MB' % (sum(len(v['takes']) for v in band.values()), size / 1e6))
