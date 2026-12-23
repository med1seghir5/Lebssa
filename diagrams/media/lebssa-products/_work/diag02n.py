import sys
sys.path.insert(0, "tools")
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
import recolor_product_variants as R

name = "02-sweat-ecru-avec-mannequin.png"
im = Image.open(R.SRC / name).convert("RGB")
w = R.WORK_WIDTH; s = w / im.width; hs = round(im.height * s); scale = w / 500.0
small = im.resize((w, hs), Image.LANCZOS)
rgb = np.asarray(small, dtype=np.float32) / 255.0
lab = R.to_lab(rgb); L = lab[..., 0]; b = lab[..., 2]

base = {"kind": "texture", "thr": 1.3, "ymax": 566, "xmin": 85, "xmax": 460, "dark_L": 25}
m = R.build_mask(rgb, base)
y505 = int(505 * scale)
m[y505:, :] &= L[y505:, :] >= 40

hf = np.abs(L - ndi.gaussian_filter(L, 1.5)); hf = ndi.uniform_filter(hf, 3)
bg = (b < 7.5) & (L > 76) & (hf < 0.42)
# bas complet
m2 = m.copy(); m2[y505:, :] &= ~bg[y505:, :]
# fuite manche droite au-dessus de 505
xa, xb = int(400 * scale), int(470 * scale); ya, yb = int(380 * scale), int(506 * scale)
m2[ya:yb, xa:xb] &= ~bg[ya:yb, xa:xb]
m2 = ndi.binary_fill_holes(m2); m2 = R.keep_large(m2, 0.00005)
print("mask", int(m.sum()), "->", int(m2.sum()))
for y500 in range(500, 568, 4):
    cols = np.flatnonzero(m2[min(hs - 1, int(y500 * scale)), :])
    print(y500, ("[%.1f..%.1f n=%d]" % (cols[0] / scale, cols[-1] / scale, cols.size)) if cols.size else "vide")
ov = (rgb * 255).astype(np.uint8).copy()
ov[m2] = (ov[m2] * 0.35 + np.array([255, 0, 0]) * 0.65).astype(np.uint8)
x0, y0_, x1, y1 = [int(v * scale) for v in (60, 470, 470, 570)]
Image.fromarray(ov[y0_:y1, x0:x1]).resize(((x1 - x0) * 2, (y1 - y0_) * 2), Image.NEAREST).save(R.SRC / "_work" / "diag02n-overlay.png")
# rendu rouge rapide de la zone bas pour contrôle visuel réel (alpha flouté comme le script)
mask_img = Image.fromarray((m2 * 255).astype(np.uint8)).resize(im.size, Image.BICUBIC)
alpha = np.clip(ndi.gaussian_filter(np.asarray(mask_img).astype(np.float32) / 255.0, 1.2), 0, 1)
# recolor complet nécessite full rgb : recalcul local
full = im
rgb_full = np.asarray(full).astype(np.float32) / 255.0
out = R.recolor(rgb_full, alpha, R.PALETTES["rouge"])
img = Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8))
f = img.width / 500.0
img.crop((round(60*f), round(470*f), round(470*f), round(570*f))).save(R.SRC / "_work" / "diag02n-rouge-bas.png")
img.crop((round(120*f), round(478*f), round(260*f), round(570*f))).resize((1200, round(92*f*1200/(140*f))), Image.LANCZOS).save(R.SRC / "_work" / "diag02n-rouge-hem-g.png")
img.crop((round(320*f), round(470*f), round(470*f), round(570*f))).resize((1200, round(100*f*1200/(150*f))), Image.LANCZOS).save(R.SRC / "_work" / "diag02n-rouge-hem-d.png")
