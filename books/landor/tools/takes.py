"""Cuts the recorded sound effects: python3 -I tools/takes.py [folder of recordings]
Every take is one or more recordings (all CC0) laid over each other, trimmed, set to the loudness the code-made
sound of the same name has (so the volume tables in src/sound.ts hold for both), and laid end to end in one mp3.
Writes src/sound/takes.mp3 and src/sound/takes.json. A layer is 'FOLDER/file' with: g loudness in dB, at start in
seconds, p pitch, lp/hp filters in Hz, len seconds kept, skip seconds dropped first."""
import sys, os, json, glob, shutil, subprocess, tempfile, numpy as np
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SR = 44100
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '../sources/sounds')
L = lambda f, **k: (f, k)
one = lambda fs, **k: [[L(f, **k)] for f in fs]
n = lambda f, *r: [f'{f}{i}' for i in r]
K, R, G, C, V, H, W, D, M, S, X, O, P = 'impact/', 'rpg/', 'items/', 'creatures/', 'sfx2/', 'breaking/', 'metal/', 'sfx1/', 'mud/', 'splash/', 'whoosh/', 'opengameart/', 'cards/'
TAKES = {
  # footfalls
  'step.grass': one(n(K + 'footstep_grass_00', 0, 1, 2, 3, 4), hp=110, len=.4),
  'step.forest': [[L(K + f'footstep_grass_00{i}', hp=110, len=.4, p=.95), L(O + leaf, g=-17 if 'leaves' in leaf else -20, lp=4500, len=.22, skip=skip, p=p)] for i, leaf, skip, p in [(0, 'leaves-1', 0, 1), (1, 'leaves-3', .05, .9), (2, 'leaves-1', .1, .85), (3, 'twig_snap-1', 0, .8), (4, 'leaves-3', 0, 1)]],
  'step.sand': one(n(K + 'footstep_snow_00', 0, 1, 2, 3, 4), hp=160, lp=2400, p=1.22, len=.26),
  'step.snow': one(n(K + 'footstep_snow_00', 0, 1, 2, 3, 4), hp=80),
  'step.stone': one(n(K + 'footstep_concrete_00', 0, 1, 2, 3, 4), hp=90),
  'step.wood': one(n(V + 'sfx100v2_footstep_wood_0', 1, 2, 3, 4), hp=70, len=.3),
  'step.mud': one(n(V + 'sfx100v2_footstep_wet_0', 1, 2, 3), lp=2600, p=.85) + one([M + 'mud_06', M + 'mud_08', M + 'mud_10'], lp=2600, p=.9),
  'step.rock': one([R + f'footstep0{i}' for i in (0, 1, 3, 5, 7, 9)], hp=80),
  'step.carpet': one(n(K + 'footstep_carpet_00', 0, 1, 3), hp=60) + one(n(K + 'footstep_carpet_00', 0, 1), hp=60, p=.9),
  'step.hoof': [[L(K + f'impactSoft_medium_00{i}', p=1.25), L(K + f'impactWood_light_00{i}', g=-9, p=.72, lp=2500), L(K + f'impactSoft_medium_00{(i + 2) % 5}', at=.115, p=1.35, g=-3), L(K + f'impactWood_light_00{(i + 1) % 5}', at=.115, g=-12, p=.78, lp=2500)] for i in range(5)],
  'step.water': one([O + 'swim-1', S + 'splash_15', S + 'splash_08'], lp=2400, p=.8, len=.75),
  'step.wing': [[L(O + 'wing_flap-2', p=p, lp=2200)] for p in (.72, .8, .66)],
  'bump': one(n(K + 'impactSoft_heavy_00', 0, 1, 2), p=1.1, len=.25),
  'stairs': [[L(K + f'footstep_concrete_00{i}', at=.27 * i, hp=90, g=-1.5 * i) for i in range(5)]],
  # weapons: a swing is loudest 70 ms in, just before the blow lands
  'swing': one([X + 'Swish 1', X + 'Swish 4', X + 'Swish 6', X + 'Classic Swish 2'], len=.3),
  'swing.heavy': one([X + 'Classic Swish 1', X + 'Classic Swish 3', X + 'Swish 5'], p=.72, len=.4),
  'swing.thrust': one([X + 'Slash', X + 'Swish 4', X + 'Swish 1'], p=1.25, len=.22),
  'miss': one([X + 'Gentle Swish', X + 'Swish 3', X + 'Swish 2'], p=.88, len=.32),
  'hit.blade': [[L(K + f'impactPunch_medium_00{i}', len=.3), L(G + f'blade_0{i + 1}', g=-7, lp=7000, len=.28)] for i in range(3)],
  'hit.blunt': [[L(K + f'impactPunch_heavy_00{i}', len=.4), L(K + f'impactWood_medium_00{i}', g=-8)] for i in range(4)],
  'hit.arrow': [[L(K + f'impactSoft_medium_00{i}', p=1.1), L(K + f'impactPlank_medium_00{i}', g=-7, p=1.2, len=.2)] for i in range(3)],
  'hit.armor': [[L(K + f'impactPlate_medium_00{i}', len=.5), L(K + f'impactPunch_medium_00{i}', g=-3, len=.3)] for i in range(4)],
  'crit': [[L(K + f'impactPunch_heavy_00{i}', p=.85), L(K + f'impactPlate_heavy_00{j}', g=-6, len=.5), L(K + f'impactSoft_heavy_00{i}', g=-2, p=.65)] for i, j in ((4, 0), (0, 2))],
  'block': [[L(K + f'impactMetal_medium_00{i}'), L(K + f'impactPlate_light_00{i}', g=-4, len=.45), L(K + f'impactWood_heavy_00{i}', g=-4)] for i in (0, 3, 1)],
  'hurt': [[L(K + f'impactPunch_medium_00{i}', p=.9, len=.35), L(K + f'impactSoft_heavy_00{i}', g=-4, len=.3)] for i in (3, 4, 2)],
  'fall': [[L(K + 'impactSoft_heavy_003', p=.8), L(R + 'dropLeather', g=-4, at=.03, p=.85), L(K + 'impactSoft_medium_001', at=.21, g=-8, p=.9)]],
  'dust': [[L(H + 'bfh1_rock_falling_01', lp=5000), L(G + 'stones_02', at=.12, g=-7)], [L(H + 'bfh1_rock_falling_03', lp=5000), L(G + 'stones_03', at=.1, g=-7, len=.7)]],
  'trap': [[L(R + 'metalClick', len=.3), L(K + 'impactMetal_heavy_001', at=.2, g=3), L(G + 'chain_01', at=.22, g=-8)]],
  # things
  'coin': one(n(G + 'item_coins_0', 1, 2, 3), len=.45, lp=9000),
  'coins': [[L(R + 'handleCoins', skip=.1), L(G + 'item_coins_04', at=.2, g=-3, len=.8), L(R + 'handleCoins2', at=.55, g=-4)]],
  'equip': [[L(R + 'clothBelt', len=.5), L(R + 'metalLatch', at=.38, g=-3)], [L(R + 'clothBelt2', len=.5), L(R + 'beltHandle2', at=.3, g=-3, lp=8000)]],
  'eat': one([O + 'eat-2', O + 'eat-4'], lp=6000), 'drink': one([O + 'drink-4', O + 'drink-5']),
  'card.flip': one(n(P + 'card-place-', 1, 2, 3), len=.2), 'card.shuffle': [[L(P + 'card-shuffle', skip=.45, len=1.05)]],
  'chip': one(n(P + 'chips-stack-', 1, 2, 4, 6) + [P + 'chip-lay-1'], lp=8000), 'chips.lost': [[L(P + 'card-shove-3', lp=3000, len=.5), L(P + 'chips-handle-4', at=.08, g=-8, lp=5000)]],
  'payout': [[L(G + 'item_coins_01', lp=9000), L(R + 'handleCoins2', at=.09, g=-3)], [L(G + 'item_coins_03', lp=9000), L(R + 'handleCoins2', at=.12, g=-3, p=1.06)]],
  'payout.big': [[L(R + 'handleCoins', skip=.1), L(G + 'item_coins_04', at=.25, g=-1), L(R + 'handleCoins2', at=.6, g=-3), L(R + 'handleCoins', at=.85, g=-4, p=1.08, len=.8)]],
  'ball': [[L(K + f'impactGeneric_light_00{i}', p=1.5, len=.07), L(G + 'item_stone_04', g=-9, len=.05, p=.8)] for i in range(5)],
  'ball.rest': [[L(K + f'impactGeneric_light_00{i}', p=1.5 - .06 * j, len=.07, at=t, g=-3 * j) for j, (i, t) in enumerate([(0, 0), (2, .09), (3, .155), (1, .2)])] + [L(K + 'impactSoft_medium_001', at=.2, g=-3, p=1.2)]],
  'card': one(n(P + 'card-slide-', 1, 3, 5, 7), len=.3), 'page': one([R + 'bookFlip2', R + 'bookFlip3'], lp=8000),
  'door': one([R + 'doorOpen_1', R + 'doorOpen_2']),
  'gate': [[L(G + 'chain_03', lp=6000, p=.8), L(G + 'chain_02', at=.7, g=-2, lp=6000, p=.8), L(W + 'metal_slam_01', at=1.15, g=5, p=.8)]],
  'locked': [[L(G + 'lock_03'), L(R + 'metalLatch', at=.2, g=-2)], [L(G + 'lock_01', lp=8000), L(K + 'impactWood_medium_002', at=.22, g=-6)]],
  'chest': [[L(R + 'metalLatch', lp=8000), L(R + 'creak2', at=.14, g=-9, p=.85), L(D + 'wooded_box_open', at=.2)], [L(G + 'lock_02', lp=8000), L(R + 'creak1', at=.18, g=-9, p=.85), L(D + 'wooded_box_open', at=.3, p=.9)]],
  'creak': one(n(R + 'creak', 1, 2, 3), p=.8), 'anvil': one([W + 'metal_hit_04', W + 'hammer_01'], len=.5),
  # creatures
  'cry.growl': one([C + 'monster_03', C + 'monster_06', C + 'monster_12'], p=.92), 'cry.roar': one([G + 'creature_roar_03', C + 'roar_04', C + 'roar_05', C + 'roar_06'], hp=70),
  'cry.hiss': one(n(O + 'hiss-', 1, 2, 3), lp=8500), 'cry.shriek': one([C + 'scream_01', C + 'scream_02'], lp=6500), 'cry.moan': one(n(O + 'zombie-', 2, 3, 5)),
  'cry.squelch': one([C + 'slime_02', C + 'slime_08', G + 'creature_slime_02']), 'cry.click': one(n(C + 'bug_', '02', '05', '07', '09')), 'cry.shout': one(n(C + 'human_', '02', '05', '06')),
  'cry.splash': one(n(S + 'splash_0', 2, 5, 7), len=1),
  'gull': one(n(O + 'seagull-', 2, 4, 5), hp=600), 'crow': [[L(O + 'crow-1', p=1)], [L(O + 'crow-1', p=.92), L(O + 'crow-1', at=.7, p=.95, g=-3)], [L(O + 'crow-1', p=1.06)]],
  'bird.a': one([O + 'bird-4'], hp=900), 'bird.b': one([O + 'bird-3'], hp=900, len=1.6), 'bird.c': one([O + 'bird-5'], hp=1500, skip=.45, len=2.2), 'bird.d': one([O + 'bird-1'], hp=900, len=2.2),
  # sky and fire
  'thunder': [[L(V + 'sfx100v2_thunder_01', skip=.6, len=4.2), L(K + 'impactSoft_heavy_001', p=.5, g=-3)]], 'thunder.far': [[L(V + 'sfx100v2_thunder_01', skip=.3, len=4.4, lp=420, p=.85)]],
  'fire.cast': one([G + 'spell_fire_01', G + 'spell_fire_02'], lp=7000), 'fire.hit': [[L(G + 'spell_fire_05', lp=6500), L(K + 'impactSoft_heavy_002', p=.5, at=.02, g=2)], [L(G + 'spell_fire_04', lp=6500), L(K + 'impactSoft_heavy_004', p=.5, at=.02, g=2)]],
}
PEAK = {'swing': .07, 'swing.heavy': .07, 'swing.thrust': .07}

def find(f):
    folder, name = f.split('/'); hit = glob.glob(os.path.join(glob.escape(os.path.join(SRC, folder)), glob.escape(name) + '.*'))
    if len(hit) != 1: raise SystemExit(f'{f}: {len(hit)} files')
    return hit[0]
kept = {}
def load(f):
    if f not in kept: kept[f] = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', find(f), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(np.float64)
    return kept[f]
def env(x, w=441): c = np.cumsum(np.r_[0, x * x]); i = np.arange(0, max(1, len(x) - w // 2), w // 2); j = np.minimum(i + w, len(x)); return np.sqrt((c[j] - c[i]) / w), w // 2
def layer(f, g=0, at=0, p=1, lp=0, hp=0, len_=0, skip=0):
    x = load(f)[int(skip * SR):]
    if p != 1: x = np.interp(np.arange(0, len(x) - 1, p), np.arange(len(x)), x)
    e, h = env(x); a = max(0, int(np.argmax(e > e.max() * .08)) * h - 90); z = (len(e) - int(np.argmax(e[::-1] > e.max() * .012))) * h; x = x[a:z + 400].copy()
    if len_: x = x[:int(len_ * SR)]
    if lp or hp:
        F = np.fft.rfft(np.r_[x, np.zeros(4096)]); q = np.fft.rfftfreq(len(x) + 4096, 1 / SR); k = np.ones(len(q))
        if lp: k /= np.sqrt(1 + (q / lp) ** 4)
        if hp: k *= (q / hp) ** 2 / np.sqrt(1 + (q / hp) ** 4)
        x = np.fft.irfft(F * k, len(x) + 4096)[:len(x)]
    i = min(60, len(x) // 4); o = min(int(.05 * SR), len(x) // 3); x[:i] *= np.linspace(0, 1, i); x[-o:] *= np.linspace(1, 0, o) ** 1.5
    x /= env(x)[0].max(); return np.r_[np.zeros(int(at * SR)), x * 10 ** (g / 20)]
def pole(x, f):  # one-pole low pass, by blocks of its own response
    a = 1 - np.exp(-2 * np.pi * f / SR); m = int(12 / a) + 1; r = a * (1 - a) ** np.arange(m); N = len(x) + m; return np.fft.irfft(np.fft.rfft(x, N) * np.fft.rfft(r, N), N)[:len(x)]
def loud(x):  # as heard: the loudest 200 ms, weighted towards the treble
    y = x - pole(x, 60); y = y - pole(y, 60); l = pole(y, 1500); y = l + (y - l) * 1.58; w = int(.2 * SR); c = np.cumsum(np.r_[0, y * y]); i = np.arange(0, max(1, len(y) - w // 2), w // 4); return 10 * np.log10(max((c[np.minimum(i + w, len(y))] - c[i]) / w))
want = json.load(open(os.path.join(HERE, 'tools/takes-levels.json'))); out = [np.zeros(4410)]; out[0][2205] = .9; table = {}; pos = 4410; used = set()
for name, takes in TAKES.items():
    rows = table[name] = []
    for t in takes:
        ls = [layer(f, **{('len_' if k == 'len' else k): v for k, v in o.items()}) for f, o in t]; used |= {f for f, _ in t}; x = np.zeros(max(map(len, ls)))
        for l in ls: x[:len(l)] += l
        if name in PEAK:
            e, h = env(x); lead = int(PEAK[name] * SR) - int(np.argmax(e)) * h - 220
            if lead > 0: x = np.r_[np.zeros(lead), x]
            else: x = x[-lead:]; x[:900] *= np.linspace(0, 1, 900) ** 2
        top = abs(x).max(); k = min(10 ** ((want[name] - loud(x)) / 20), 2 / top); s = .8 / top; rows.append([round(pos / SR, 5), round(len(x) / SR, 4), round(k / s, 4)]); out += [x * s, np.zeros(2205)]; pos += len(x) + 2205
        if '-v' in sys.argv: print(f'{name:14} {len(x) / SR:5.2f}s peak {k * top:5.2f}')
if '-v' in sys.argv: print(f'{pos / SR:.1f} s in all, {len(used)} recordings')
tmp = tempfile.mkdtemp(); raw = os.path.join(tmp, 'a.f32'); np.concatenate(out).astype(np.float32).tofile(raw)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', raw, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '64k', os.path.join(HERE, 'src/sound/takes.mp3')], check=True); shutil.rmtree(tmp)
json.dump(table, open(os.path.join(HERE, 'src/sound/takes.json'), 'w'), separators=(',', ':'))
if '--keep' in sys.argv: print('\n'.join(sorted(find(f) for f in used)))
