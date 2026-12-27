"""Lifts the title banner off Paul's painting, for the head of the back, the disk's label and the booklet.
   python3 tools/sleeve/banner.py <painting> <banner.png>      Needs numpy, pillow and opencv.
The painting may be of any size. Only the outline is worked out here; every dot inside it is Paul's."""
import sys
import cv2
import numpy as np
from PIL import Image, ImageFilter

# a loose fence round the banner, in 1408ths of the painting
FENCE = [(172, 40), (205, 62), (330, 64), (480, 42), (660, 24), (860, 26), (1000, 40), (1130, 62), (1250, 66), (1284, 48), (1300, 100), (1284, 160), (1262, 200), (1222, 262), (1190, 256), (1000, 224), (850, 200), (640, 196), (470, 226), (330, 256), (250, 258), (200, 226), (188, 150), (172, 100)]

def lift(path):
    big = Image.open(path).convert('RGB'); im = np.asarray(big.resize((1408, 1408), Image.LANCZOS))[:, :, ::-1].copy()
    mask = np.full(im.shape[:2], cv2.GC_BGD, np.uint8); cv2.fillPoly(mask, [np.array(FENCE)], cv2.GC_PR_BGD)
    lum = im.astype(int).sum(2); inside = mask == cv2.GC_PR_BGD
    mask[inside & (lum > 300)] = cv2.GC_PR_FGD
    core = cv2.fillPoly(np.zeros_like(mask), [np.array([(230, 90), (420, 78), (700, 45), (1000, 62), (1230, 90), (1210, 200), (1000, 200), (700, 170), (400, 214), (240, 218)])], 1); mask[core == 1] = cv2.GC_FGD
    # two places where the outline has to be told: under the long stroke of the S, and the dark above the second dip
    cv2.fillPoly(mask, [np.array([(975, 190), (1210, 190), (1180, 248), (1130, 243), (1090, 235), (1040, 230), (1008, 225), (975, 220)])], cv2.GC_FGD); cv2.fillPoly(mask, [np.array([(975, 24), (1180, 24), (1180, 72), (1140, 65), (1100, 69), (1060, 69), (1035, 63), (1010, 60), (975, 51)])], cv2.GC_BGD)
    cv2.grabCut(im, mask, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
    m = ((mask == 1) | (mask == 3)).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m); m = (lab == 1 + st[1:, 4].argmax()).astype(np.uint8)
    line, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); m = cv2.drawContours(np.zeros_like(m), line, -1, 255, -1)
    a = Image.fromarray(m).filter(ImageFilter.GaussianBlur(1.1)).resize(big.size, Image.BICUBIC).point(lambda v: max(0, min(255, int((v - 110) * 3))))
    big.putalpha(a); k = big.size[0] / 1408; return big.crop(tuple(round(v * k) for v in (168, 22, 1302, 262)))

if __name__ == '__main__': im = lift(sys.argv[1]); im.save(sys.argv[2]); print(im.size)
