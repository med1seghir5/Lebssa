import sys
sys.path.insert(0, "tools")
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
import recolor_product_variants as R

name = "02-sweat-ecru-avec-mannequin.png"
im = Image.open(R.SRC / name).convert("RGB")
w = R.WORK_WIDTH
s = w / im.width
hs = round(im.height * s)
small = im.resize((w, hs), Image.LANCZOS)
rgb = np.asarray(small, dtype=np.float32) / 255.0
lab = R.to_lab(rgb)
L = lab[..., 0]; b = lab[..., 2]
scale = w / 500.0

base = {"kind": "texture", "thr": 1.3, "ymax": 566, "xmin": 85, "xmax": 460, "dark_L": 25}
m = R.build_mask(rgb, base)
y0 = int(505 * scale)
m[y0:, :] &= L[y0:, :] >= 40
cuts = [
    {"x": (330, 367), "y": (478, 566), "b_max": 7.5, "L_min": 76},
    {"x": (400, 470), "y": (380, 566), "b_max": 7.5, "L_min": 76},
]
for c in cuts:
    ya, yb = [int(v * scale) for v in c["y"]]
    xa, xb = [int(v * scale) for v in c["x"]]
    zone = m[ya:yb, xa:xb]
    neutral = (b[ya:yb, xa:xb] < c["b_max"]) & (L[ya:yb, xa:xb] > c["L_min"])
    m[ya:yb, xa:xb] = zone & ~neutral
m = ndi.binary_fill_holes(m)
m = R.keep_large(m, 0.00005)
print("mask", int(m.sum()))
for y500 in range(470, 566, 5):
    cols = np.flatnonzero(m[min(hs - 1, int(y500 * scale)), :])
    print(y500, ("[%.1f..%.1f n=%d]" % (cols[0] / scale, cols[-1] / scale, cols.size)) if cols.size else "vide")
ov = (rgb * 255).astype(np.uint8).copy()
ov[m] = (ov[m] * 0.35 + np.array([255, 0, 0]) * 0.65).astype(np.uint8)
x0, y0_, x1, y1 = [int(v * scale) for v in (60, 470, 470, 570)]
Image.fromarray(ov[y0_:y1, x0:x1]).resize(((x1 - x0) * 2, (y1 - y0_) * 2), Image.NEAREST).save(R.SRC / "_work" / "diag02j-overlay.png")
