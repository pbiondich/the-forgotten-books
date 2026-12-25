"""Marks the Baron's red cape in web/art/prologue-baron.webp, so that the opening can tear it away: python3 tools/cape.py (needs opencv).
Writes web/art/prologue-cape.webp, white where the cape is. The body is drawn by hand below as thick lines; the exact edge is found from the colours."""
import cv2, numpy as np
from PIL import Image
im = np.array(Image.open('web/art/prologue-baron.webp').convert('RGBA')); h, w = im.shape[:2]
# (points, thickness of what is surely body, and of what may be)
BODY = [([(415, 95), (415, 175)], 76, 100), ([(350, 25), (372, 120)], 10, 40), ([(482, 25), (462, 120)], 10, 40), ([(310, 110), (350, 125)], 40, 90), ([(525, 110), (490, 125)], 40, 90),
  ([(395, 215), (490, 215)], 40, 70), ([(420, 240), (430, 330)], 120, 175), ([(410, 370), (455, 385)], 60, 130), ([(300, 420), (400, 390), (540, 410)], 30, 70),
  ([(320, 210), (345, 215)], 60, 100), ([(300, 210), (285, 250)], 14, 50), ([(300, 200), (310, 165)], 12, 36), ([(345, 195), (352, 155)], 12, 32), ([(360, 228), (410, 235)], 12, 30), ([(330, 262), (370, 262)], 14, 50),
  ([(525, 195), (590, 210), (650, 250)], 34, 74), ([(650, 250), (690, 285)], 24, 56), ([(690, 285), (738, 293)], 10, 44), ([(685, 285), (678, 325)], 8, 34), ([(695, 290), (722, 322)], 8, 34),
  ([(495, 400), (500, 480), (500, 660)], 46, 84), ([(345, 450), (335, 500), (330, 575)], 40, 76)]
sure, may = np.zeros((h, w), 'uint8'), np.zeros((h, w), 'uint8')
for pts, a, b in BODY:
    p = [np.array(pts, 'int32')]; cv2.polylines(sure, p, False, 255, a); cv2.polylines(may, p, False, 255, b)
g = np.full((h, w), cv2.GC_BGD, 'uint8'); g[may > 0] = cv2.GC_PR_FGD; g[sure > 0] = cv2.GC_FGD
f = im.astype(float); red = (f[..., 0] > 40) & (f[..., 0] > f[..., 1] * 2.8) & (f[..., 0] > f[..., 2] * 2.2); g[(may > 0) & (sure == 0) & red] = cv2.GC_PR_BGD
flat = np.where(im[..., 3:] > 40, im[..., :3], 0)[..., ::-1].copy(); cv2.grabCut(flat, g, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
body = np.where((g == cv2.GC_FGD) | (g == cv2.GC_PR_FGD), 255, 0).astype('uint8'); body = cv2.morphologyEx(body, cv2.MORPH_OPEN, np.ones((3, 3), 'uint8')); body = cv2.dilate(body, np.ones((3, 3), 'uint8'))
cape = 255 - cv2.GaussianBlur(body, (0, 0), 1); cape[:100] = 0 # the helmet and the hair
Image.fromarray(cape).convert('RGB').save('web/art/prologue-cape.webp', quality=80)
