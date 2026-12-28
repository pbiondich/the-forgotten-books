"""Measures Paul's recording and our band side by side. The band's setting was fitted to the recording with it; since the fourth round it is a check on balance and not a measure of success.

  python3 -I measure.py REFERENCE RENDER [part ...]
      REFERENCE  the folder with medieval-orchestral.mp3, stems/ and theme-1987-chip.wav (outside the repository; reference only)
      RENDER     the folder tools/music/render.ts wrote with `theme each`, and with `plain` (theme.f32, plain.f32 and one file an instrument)
      part       align, balance, instruments, bars, drums; all of them if none is named

The recording keeps the original's time exactly, 135 thousandths of a second later than the trace, so every written note can be looked up in it.
"""
import json, os, sys, warnings
import numpy as np, librosa
from scipy.signal import butter, sosfiltfilt
warnings.filterwarnings('ignore')
HERE = os.path.dirname(os.path.abspath(__file__)); TRACE = os.path.join(HERE, '../../../../research/extraction/media/audio-traces/legacy_music.json')
SR = 44100; LATE = .135; FIRST = 122 / 60; BAR = 2.0
STEMS = ['wind', 'strings', 'ac_guitar', 'piano', 'keys', 'bass', 'drums']
PARTS = [('opening', 0, 2), ('leap 1', 2, 10), ('leap 2', 10, 18), ('rock 1', 18, 26), ('rock 2', 26, 34), ('alone', 34, 42), ('walk', 42, 50), ('leap 3', 50, 58), ('run', 58, 66), ('leap 4', 66, 74), ('close', 74, 75)]
GROUPS = {'wind': (['wind'], ['flute', 'recorder', 'horn']), 'strings': (['strings', 'bass'], ['fiddle', 'violins', 'violas', 'cellos', 'basses', 'pizz', 'basspizz']), 'plucked': (['ac_guitar', 'piano', 'keys'], ['lute', 'harp']), 'drums': (['drums'], ['timpani', 'cassa', 'frame', 'edge', 'hand', 'roll'])}
BANDS = [(20, 60), (60, 100), (100, 150), (150, 300), (300, 500), (500, 1000), (1000, 2000), (2000, 4000), (4000, 11000)]
db = lambda p: 10 * np.log10(p + 1e-12)
NAMES = 'C C# D D# E F F# G G# A A# B'.split(); name = lambda m: NAMES[m % 12] + str(m // 12 - 1)


def trace_notes():
    """Every note of the trace: start and end in ticks, pitch, chip voice."""
    reg, out, cur = [0] * 25, [], [None] * 3
    for t, writes in json.load(open(TRACE))['songs']['11']['ticks_with_writes']:
        for a, v in writes:
            reg[a] = v
            if a > 20 or a % 7 != 4: continue
            c = a // 7
            if cur[c]: out.append((cur[c][0], t, cur[c][1], c)); cur[c] = None
            if v & 1: cur[c] = (t, round(69 + 12 * np.log2((reg[c * 7] + 256 * reg[c * 7 + 1]) * 1022727 / 2 ** 24 / 440)))
    return sorted(out)


NOTES = trace_notes()
SEAT = {0: (2, 1, 0), 2: (2, 0, 1), 34: (2, None, None), 42: (0, 1, 2), 50: (2, 0, 1), 58: (2, 1, 0), 66: (2, 0, 1), 74: (2, 1, 0)}  # which chip voice has tune, middle, bass, from which bar on
def role(bar, voice):
    s = SEAT[max(k for k in SEAT if k <= bar)]; return ('tune', 'middle', 'bass')[s.index(voice)] if voice in s else None
def notes_of(part, what, least=0):
    a, b = next((x[1], x[2]) for x in PARTS if x[0] == part)
    return [(n[0] / 60 - FIRST, (n[1] - n[0] + 2) / 60, n[2]) for n in NOTES if a <= (n[0] - 122) // 120 < b and role((n[0] - 122) // 120, n[3]) == what and (n[1] - n[0] + 2) / 60 >= least - .01]


class Sound:
    """A sound whose time 0 is the first note of the music."""
    def __init__(self, y, start): self.y = y; self.s = start
    def cut(self, a, b): i = int((self.s + a) * SR); return self.y[..., max(0, i):int((self.s + b) * SR)]
    def mono(self): return Sound(self.y.mean(0), self.s) if self.y.ndim > 1 else self
def reference(folder, n): return Sound(librosa.load(os.path.join(folder, 'medieval-orchestral.mp3' if n == 'mix' else f'stems/{n}.mp3'), sr=SR, mono=False)[0], FIRST + LATE)
def ours(folder, n):
    f = os.path.join(folder, n + '.f32'); return Sound(np.fromfile(f, '<f4').reshape(-1, 2).T if os.path.exists(f) else np.zeros((2, 156 * SR), 'f4'), 0)
def together(sounds): n = min(s.y.shape[-1] for s in sounds); return Sound(sum(s.y[..., :n] for s in sounds), sounds[0].s)


def overtones(s, t, d, m, n=10, skip=.1, most=.9):
    x = s.cut(t + skip, t + min(d, most)); L = len(x); X = np.abs(np.fft.rfft(x * np.hanning(L), 1 << 17)) / L * 4; f0 = librosa.midi_to_hz(m); st = SR / (1 << 17); A, F = [], []
    for k in range(1, n + 1): w = max(f0 * k * .018, 1.6 * SR / L); i = int((f0 * k - w) / st); q = X[i:int((f0 * k + w) / st) + 2]; A.append(q.max()); F.append(np.median(X[int((k + .35) * f0 / st):int((k + .65) * f0 / st)]))
    A, F = np.array(A), np.array(F); return 20 * np.log10(A / A.max() + 1e-6), 20 * np.log10(F / A.max() + 1e-6)
def follow(s, t, d, f):
    """The strength and pitch of one overtone through a note."""
    a, b = t - .25, t + d + .5; x = s.cut(a, b); z = 2 * sosfiltfilt(butter(3, min(40, f * .06) / (SR / 2), output='sos'), x * np.exp(-2j * np.pi * f * np.arange(len(x)) / SR)); e = np.abs(z); o = int(.25 * SR); at = lambda u: e[min(len(e) - 1, o + int(u * SR))]
    hi = e[o:o + int(min(d, .8) * SR)]; pk = hi.max(); base = e[o - int(.12 * SR):o + 1].min(); w = e[o - int(.05 * SR):o + int(min(d, .8) * SR)]; r = {'rise': np.argmax(w >= base + (pk - base) * .9) / SR - .05, **{u: 20 * np.log10(at(u) / pk + 1e-6) for u in (.1, .2, .3, .45, .7, .95)}}
    if d > .95:
        c = 1200 * np.log2(1 + np.diff(np.unwrap(np.angle(z[o + int(.3 * SR):o + int((d - .05) * SR)]))) * SR / 2 / np.pi / f)[::50]; q = 20 * np.log10(e[o + int(.3 * SR):o + int((d - .05) * SR)][::50][:len(c)] + 1e-9); u = np.arange(len(c)); fx = np.fft.rfftfreq(2048, 50 / SR); g = (fx > 3.5) & (fx < 8); H = np.hanning(len(c))
        X, Y = [np.abs(np.fft.rfft((v - np.polyval(np.polyfit(u, v, 2), u)) * H, 2048))[g] / len(c) * 4 for v in (c, q)]; r.update(cents=X.max(), rate=fx[g][X.argmax()], trem=Y.max())
    return r
def width(s, a, b): x = s.cut(a, b); return db(((x[0] - x[1]) ** 2).sum()) - db(((x[0] + x[1]) ** 2).sum())
def bands(x): X = np.abs(np.fft.rfft(x)) ** 2; f = np.fft.rfftfreq(len(x), 1 / SR); return np.array([db(X[(f >= l) & (f < h)].sum() / len(x) ** 2 * 2) for l, h in BANDS])
def centre(x): S = np.abs(librosa.stft(x, n_fft=4096, hop_length=2048)); return np.average(librosa.feature.spectral_centroid(S=S, sr=SR)[0], weights=np.sqrt((S ** 2).sum(0)))


def align(ref, out):
    sr, hop = 22050, 256; dn = lambda y: librosa.resample(y, orig_sr=SR, target_sr=sr)
    T = lambda t: int(round(t * sr / hop))
    def lag(A, B, off, a, b, reach=40):
        i, j = T(a), T(b); r = []
        for k in range(-reach, reach + 1): o = i + T(off) + k; r.append((A[:, i:j] * B[:, o:o + j - i]).sum(0).mean() if o >= 0 and o + j - i <= B.shape[1] else -9)
        return max(r), (np.argmax(r) - reach) * hop / sr
    print('\nThe transcription in plain tones, laid on the chip recording and on the MP3 (harmony the same = 1)')
    mp3 = dn(reference(ref, 'mix').mono().y); chroma = lambda y: (lambda C: C / (np.linalg.norm(C, axis=0) + 1e-6))(librosa.feature.chroma_cqt(y=y, sr=sr, hop_length=hop)); P, M = chroma(dn(ours(out, 'plain').mono().y)), chroma(mp3); mine = chroma(dn(ours(out, 'theme').mono().y))
    H = chroma(librosa.load(os.path.join(ref, 'theme-1987-chip.wav'), sr=sr)[0])
    print('%-8s %22s %28s %28s' % ('part', 'chip: likeness, ms off', 'MP3 harmony: plain, ms off', 'MP3 harmony: our band'))
    for n, a, b in PARTS[:-1]:
        l, ms = lag(P, H, FIRST, a * 2, b * 2); h, hm = lag(P, M, FIRST + LATE, a * 2, b * 2); q, qm = lag(mine, M, FIRST + LATE, a * 2, b * 2); print('%-8s %14.2f %+6.0f %20.2f %+6.0f %20.2f %+6.0f' % (n, l, ms * 1000, h, hm * 1000, q, qm * 1000))
    i, j = T(0), T(148); o = T(FIRST + LATE); f = lambda A: (A[:, i:j] * M[:, i + o:j + o]).sum(0); wrong = [(A[:, i:j - s] * M[:, i + o + s:j + o]).sum(0).mean() for A in (P,) for s in (T(7.0), T(11.0), T(23.0), T(37.0))]
    print('whole length: plain tones to MP3 %.2f, our band to MP3 %.2f; laid in a wrong place %.2f; worst ten seconds %.2f' % (f(P).mean(), f(mine).mean(), np.mean(wrong), min(f(mine)[k:k + T(10)].mean() for k in range(0, j - T(10), T(2)))))
    # note by note on the chip recording: is there a start of a tone at that pitch at that moment?
    y = librosa.load(os.path.join(ref, 'theme-1987-chip.wav'), sr=sr)[0]; C = np.abs(librosa.cqt(y, sr=sr, hop_length=128, fmin=librosa.note_to_hz('C2') * 2 ** (-1 / 36), n_bins=84, filter_scale=.6)); K = lambda t: int(round(t * sr / 128)); hit, all_, shift = 0, 0, []
    for a, b, m, v in NOTES:
        s = a / 60 + .04; row = C[m - 36:m - 34].max(0) if m > 36 else C[0:2].max(0); k = K(s); before, after = row[max(0, k - K(.05)):k - K(.02) + 1].mean(), row[k + K(.03):k + K(.09)].mean(); all_ += 1; near = C[:, k + K(.03):k + K(.09)].mean(1); sounding = after > .18 * near.max(); hit += sounding
    print('chip recording: a tone of the written pitch sounds at %d of the %d written starts (%.1f%%)' % (hit, all_, hit / all_ * 100))


def balance(ref, out):
    R = {n: reference(ref, n).mono() for n in STEMS + ['mix']}; O = {n: ours(out, n).mono() for n in sum((g[1] for g in GROUPS.values()), []) + ['theme']}; p = lambda s, a, b: np.mean(s.cut(a, b) ** 2)
    print('\nLoudness by part, dB: recording / ours'); print('%-9s %14s' % ('part', 'whole') + ''.join('%16s' % g for g in GROUPS) + '   difference by band ' + ' '.join('%d-' % l for l, h in BANDS))
    for n, a, b in PARTS:
        a, b = a * 2, b * 2; c = p(R['mix'], a, b) / sum(p(together([R[x] for x in g[0]]), a, b) for g in GROUPS.values()); d = bands(O['theme'].cut(a, b)) - bands(R['mix'].cut(a, b))
        print('%-9s %6.1f /%6.1f' % (n, db(p(R['mix'], a, b)), db(p(O['theme'], a, b))) + ''.join('  %6.1f /%6.1f' % (db(p(together([R[x] for x in g[0]]), a, b) * c), db(p(together([O[x] for x in g[1]]), a, b))) for g in GROUPS.values()) + '   ' + ' '.join('%+3.0f' % x for x in d))
    B = [[db(p(s, b * 2, b * 2 + 2)) for b in range(74)] for s in (R['mix'], O['theme'])]; print('bar by bar: likeness of the loudness %.3f, typical difference %.1f dB, largest %.1f dB (bar %d)' % (np.corrcoef(*B)[0, 1], np.median(np.abs(np.subtract(*B))), np.abs(np.subtract(*B)).max(), np.abs(np.subtract(*B)).argmax()))
    for n, s, st in (('recording', R['mix'], reference(ref, 'mix')), ('ours', O['theme'], ours(out, 'theme'))):
        x = s.cut(0, 149); S = np.abs(np.fft.rfft(x)) ** 2; f = np.fft.rfftfreq(len(x), 1 / SR); y = librosa.resample(x, orig_sr=SR, target_sr=22050); h, q = librosa.effects.hpss(y); T = S.sum(); w = [S[(f >= l) & (f < u)].sum() / T * 100 for l, u in ((0, 150), (150, 500), (500, 2000), (2000, 22050))]
        print('%-10s below 150 Hz %2.0f%%, to 500 %2.0f%%, to 2000 %2.0f%%, above %3.1f%%; sharp hits %.1f%%; brightness %4.0f Hz; side against middle %.1f dB; left against right %+.1f dB; peak %.1f dB' % (n, *w, (q ** 2).sum() / (y ** 2).sum() * 100, centre(x), width(st, 0, 149), db((st.cut(0, 149)[0] ** 2).sum()) - db((st.cut(0, 149)[1] ** 2).sum()), 20 * np.log10(np.abs(st.cut(0, 149)).max())))


# instrument, stem, part, voice, octave it is heard at (semitones from the written note), overtones looked at, shortest note
LOOK = [('flute', 'wind', 'alone', 'tune', 12, 7, .5), ('recorder', 'wind', 'leap 1', 'tune', 0, 7, .5), ('fiddle', 'strings', 'leap 2', 'tune', 0, 10, .5), ('violins', 'strings', 'walk', 'tune', 0, 10, .5), ('pizz', 'bass', 'rock 2', 'bass', 0, 8, .5), ('cellos', 'strings', 'walk', 'bass', 0, 8, .5),
        ('horn', 'wind', 'opening', 'middle', 0, 7, .16), ('lute', 'ac_guitar', 'leap 3', 'middle', 0, 8, .33), ('lute', 'ac_guitar', 'leap 4', 'bass', 0, 8, .33), ('harp', 'piano+keys', 'rock 2', 'bass', 12, 8, .5)]
def instruments(ref, out):
    print('\nEach instrument against its stem, over the same notes: middle values; "rec" the recording, "ours" the band')
    for inst, stem, part, what, up, n, least in LOOK:
        R = together([reference(ref, x) for x in stem.split('+')]); O = ours(out, inst); Rm, Om = R.mono(), O.mono(); a, b = next((x[1] * 2, x[2] * 2) for x in PARTS if x[0] == part); by = {}; F = ([], []); rows = ([], [])
        for t, d, m in notes_of(part, what, least):
            sk = .02 if inst in ('lute', 'harp', 'horn') else .1; A = [overtones(s, t, d, m + up, n, sk) for s in (Rm, Om)]; by.setdefault(m + up, []).append([x[0] for x in A]); [F[i].append(A[i][1][:4].mean()) for i in (0, 1)]; [rows[i].append(follow(s, t, d, librosa.midi_to_hz(m + up))) for i, s in ((0, Rm), (1, Om))]
        odd = [0, 2, 4, 6] if inst == 'recorder' else range(n); print(f'\n{inst} against "{stem}", {part}, {what}' + (': only the odd overtones, the even ones are the flute\'s' if inst == 'recorder' else '')); D = []
        for m in sorted(by): r, o = [np.median([x[i] for x in by[m]], 0) for i in (0, 1)]; r, o = r - r[0], o - o[0]; D.append((o - r)[odd]); print('  %-3s x%-2d rec  %s\n          ours %s' % (name(m), len(by[m]), ' '.join('%4.0f' % x for x in r[odd]), ' '.join('%4.0f' % x for x in o[odd])))
        D = np.array(D); print('  overtones: typical difference %.1f dB; hiss between them rec %.0f ours %.0f dB' % (np.median(np.abs(D[:, 1:])), np.median(F[0]), np.median(F[1])))
        for lab, rr in (('rec ', rows[0]), ('ours', rows[1])):
            g = lambda k: np.median([x[k] for x in rr if k in x]) if any(k in x for x in rr) else float('nan'); print('  %s full after %3.0f ms; level at .1 .2 .3 .45 .7 s: %s; vibrato %.0f cents at %.1f a second, swell %.1f dB' % (lab, g('rise') * 1000, ' '.join('%3.0f' % g(u) for u in (.1, .2, .3, .45, .7)), g('cents'), g('rate'), g('trem')))
        print('  brightness rec %.0f ours %.0f Hz; side against middle rec %.0f ours %.0f dB' % (centre(Rm.cut(a, b)), centre(Om.cut(a, b)), width(R, a, b), width(O, a, b)))


def bars(ref, out):
    R, O = reference(ref, 'mix').mono(), ours(out, 'theme').mono(); print('\nLoudness of every bar, dB: recording, ours')
    for b in range(75): print('%2d %-8s %6.1f %6.1f  %+.1f' % (b, next(x[0] for x in PARTS if x[1] <= b < x[2]), *(lambda r, o: (r, o, o - r))(db(np.mean(R.cut(b * 2, b * 2 + 2) ** 2)), db(np.mean(O.cut(b * 2, b * 2 + 2) ** 2)))))


def drums(ref, out):
    R = reference(ref, 'drums').mono(); O = together([ours(out, x) for x in GROUPS['drums'][1]]).mono(); print('\nThe drum stroke on the first count, middle values: strength by band 20-55-80-120-200-400-1000-3000-9000 Hz, dB')
    for part in ('leap 1', 'leap 2', 'leap 3', 'leap 4', 'rock 2'):
        a, b = next((x[1], x[2]) for x in PARTS if x[0] == part)
        for u in (0, .1, .3):
            r = [];
            for s in (R, O):
                Q = [];
                for bar in range(a, b): x = s.cut(bar * 2 + u - .01, bar * 2 + u + .11); X = np.abs(np.fft.rfft(x * np.hanning(len(x)), 1 << 15)) ** 2; f = np.fft.rfftfreq(1 << 15, 1 / SR); Q.append([db(X[(f >= l) & (f < h)].sum()) for l, h in ((20, 55), (55, 80), (80, 120), (120, 200), (200, 400), (400, 1000), (1000, 3000), (3000, 9000))])
                r.append(np.median(Q, 0))
            print('%-7s +%.1f s  rec %s  ours %s' % (part, u, ' '.join('%3.0f' % x for x in r[0]), ' '.join('%3.0f' % x for x in r[1])))


if __name__ == '__main__':
    ref, out, *what = sys.argv[1:]; parts = {'align': align, 'balance': balance, 'instruments': instruments, 'bars': bars, 'drums': drums}
    for w in what or parts: parts[w](ref, out)
