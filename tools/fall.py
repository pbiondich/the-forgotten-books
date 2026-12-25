"""Cuts the pieces of the fall in the opening: python3 tools/fall.py <folder with prologue-3-baron.jpg, prologue-3-pieces-a.jpg and -b.jpg>
Writes web/art/prologue-baron.webp (the Baron, cut from flat black) and web/art/prologue-lost.webp (what falls away: a sheet of 4 by 3
squares of 256, the crown over the first four of them). Needs opencv."""
import os, sys
import cv2, numpy as np
from PIL import Image
src = sys.argv[1]; read = lambda n: cv2.imread(os.path.join(src, n))[..., ::-1]
def solid(m, floor, close, soft):
    """everything inside the outline of what is brighter than the ground"""
    g = cv2.GaussianBlur(m.max(2), (0, 0), 1.0); k = cv2.morphologyEx((g > floor).astype('uint8'), cv2.MORPH_CLOSE, np.ones((close, close), 'uint8')); lines, _ = cv2.findContours(k, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    out = np.zeros_like(k); cv2.drawContours(out, [max(lines, key=cv2.contourArea)], -1, 255, -1); out = cv2.erode(out, np.ones((3, 3), 'uint8')); return cv2.GaussianBlur(out, (0, 0), soft)
# ---- the Baron
m = read('prologue-3-baron.jpg'); h, w = m.shape[:2]; a = solid(m, 9, 5, 1.1); ys, xs = np.where(a > 40); print('the Baron stands in', xs.min(), ys.min(), xs.max(), ys.max())
x0, y0, x1, y1 = [round(v * k) for v, k in zip((0.262, 0.17, 0.766, 0.85), (w, h, w, h))]; lift = (np.clip(m / 255., 0, 1) ** 0.86 * 255).astype('uint8')  # a little brighter, to stand beside the other paintings
Image.fromarray(np.dstack([lift, a])[y0:y1, x0:x1]).save('web/art/prologue-baron.webp', quality=88); print('size', x1 - x0, y1 - y0)
# ---- what falls away. The crown lies over the Baron's skirt and the shoulder plate is half in shadow, so their bodies are traced by hand (in pixels of their pictures)
trace = lambda pts, ox, oy, k: [(ox + x / k, oy + y / k) for x, y in pts]
CROWN = [trace([(100, 100), (125, 120), (165, 120), (195, 100), (213, 70), (232, 100), (270, 118), (305, 110), (325, 95), (338, 130), (365, 160), (385, 160), (375, 200), (355, 232), (310, 205), (240, 185), (190, 188), (130, 205), (90, 235), (82, 205), (65, 195), (75, 160), (92, 130)], 735, 450, 2.75),
         trace([(62, 245), (85, 240), (100, 275), (135, 292), (160, 280), (178, 255), (200, 285), (240, 305), (275, 285), (298, 250), (318, 275), (345, 270), (370, 240), (388, 235), (385, 300), (375, 340), (300, 368), (215, 377), (130, 365), (75, 335), (58, 290)], 735, 450, 2.75)]
PLATE = [trace([(125, 430), (140, 378), (170, 330), (225, 275), (270, 262), (340, 268), (370, 305), (388, 430), (388, 595), (330, 555), (235, 505), (215, 527), (170, 505), (135, 465)], 1010, 350, 3.667)]
A, B = read('prologue-3-pieces-a.jpg'), read('prologue-3-pieces-b.jpg'); sheet = np.zeros((768, 1024, 4), 'uint8')
def put(m, box, at, size, how):
    l, t, r, b = box; c = m[t:b, l:r]; k = min((size - 12) / c.shape[1], (size - 12) / c.shape[0]); c = cv2.resize(c, None, fx=k, fy=k, interpolation=cv2.INTER_LANCZOS4)
    drawn = np.zeros(c.shape[:2], 'uint8'); [cv2.fillPoly(drawn, [np.round((np.array(g) - (l, t)) * k).astype(int)], 255) for g in {'crown': CROWN, 'plate': PLATE}.get(how, [])]
    if how == 'crown':
        hsv = cv2.cvtColor(c, cv2.COLOR_RGB2HSV); H, S, V = [hsv[..., i].astype(int) for i in range(3)]; gold = (H > 9) & (H < 34) & (S > 85) & (V > 62) | (V > 175) | (H > 95) & (H < 130) & (S > 110) & (V > 50)
        k2 = cv2.morphologyEx(gold.astype('uint8'), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))); k2 = cv2.morphologyEx(k2, cv2.MORPH_OPEN, np.ones((5, 5), 'uint8')); k2 = np.maximum(k2, drawn // 255); n, lab, st, _ = cv2.connectedComponentsWithStats(k2); al = (lab == 1 + st[1:, 4].argmax()).astype('uint8') * 255; al = cv2.GaussianBlur(cv2.erode(al, np.ones((3, 3), 'uint8')), (0, 0), 1.6)
    elif how == 'plate': al = cv2.GaussianBlur(drawn, (0, 0), 2.); c = np.clip(c * 1.25, 0, 255).astype('uint8')
    elif how == 'solid': al = solid(c, 60, 9, 1.6)
    elif how == 'coin': hsv = cv2.cvtColor(c, cv2.COLOR_RGB2HSV); q = c.copy(); q[(hsv[..., 0] < 10) | (hsv[..., 2] < 80)] = 0; al = solid(q, 90, 9, 1.8)
    else: g = c.max(2).astype(float); al = (np.clip((g - 28) / 70, 0, 1) * 255).astype('uint8'); n, lab, st, _ = cv2.connectedComponentsWithStats((al > 60).astype('uint8')); keep = cv2.dilate((lab == 1 + st[1:, 4].argmax()).astype('uint8'), np.ones((9, 9), 'uint8')); al = al * keep
    y, x = at[1] + (size - c.shape[0]) // 2, at[0] + (size - c.shape[1]) // 2; sheet[y:y + c.shape[0], x:x + c.shape[1]] = np.dstack([c, al])
put(A, (740, 452, 892, 596), (0, 0), 512, 'crown'); put(B, (1022, 358, 1072, 456), (512, 0), 256, 'solid'); put(B, (1038, 414, 1124, 518), (768, 0), 256, 'plate'); put(A, (675, 491, 712, 527), (512, 256), 256, 'coin'); put(A, (1031, 499, 1068, 531), (768, 256), 256, 'coin')
for i, (m, box) in enumerate([(A, (602, 332, 628, 370)), (A, (724, 722, 760, 762)), (B, (1095, 508, 1143, 562)), (B, (718, 264, 752, 326))]): put(m, box, (256 * i, 512), 256, 'feather')
Image.fromarray(sheet).save('web/art/prologue-lost.webp', quality=88)
