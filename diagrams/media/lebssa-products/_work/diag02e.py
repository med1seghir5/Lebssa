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
rgb16 = np.asarray(small, dtype=np.uint8)
rgb = rgb16.astype(np.float32) / 255.0
lab = R.to_lab(rgb)
L = lab[..., 0]; b = lab[..., 2]
scale = w / 500.0

# Zone du "trou" : x 130..300, y 495..540 (échelle 500)
x0, x1 = int(130 * scale), int(300 * scale)
y0, y1 = int(495 * scale), int(540 * scale)
subL, subb, subrgb = L[y0:y1, x0:x1], b[y0:y1, x0:x1], rgb16[y0:y1, x0:x1]
bad = (L[y0:y1, x0:x1] > 40) & (b[y0:y1, x0:x1] <= 7.0)
print("zone trou: pixels L>40 & b<=7 :", int(bad.sum()), "sur", bad.size)
cols = subrgb[bad]
print("  rgb moyen:", cols.mean(axis=0).round(1), "min", cols.min(axis=0), "max", cols.max(axis=0))
vals = cols[:: max(1, len(cols)//12)]
print("  échantillons:", [tuple(int(v) for v in c) for c in vals])
# ombre portée fond (hors vêtement) : x 425..460, y 505..560
fx0, fx1 = int(425 * scale), int(460 * scale)
fy0, fy1 = int(505 * scale), int(560 * scale)
srgb = rgb16[fy0:fy1, fx0:fx1]
sL, sb = L[fy0:fy1, fx0:fx1], b[fy0:fy1, fx0:fx1]
print("ombre fond: rgb moy", srgb.reshape(-1,3).mean(axis=0).round(1), "L %.1f..%.1f b %.1f..%.1f" % (sL.min(), sL.max(), sb.min(), sb.max()))
# fuite mannequin : x 150..190, y 505..555
mx0, mx1 = int(150 * scale), int(190 * scale)
my0, my1 = int(505 * scale), int(555 * scale)
mrg = rgb16[my0:my1, mx0:mx1]
mL, mb = L[my0:my1, mx0:mx1], b[my0:my1, mx0:mx1]
print("zone mannequin: L %.1f..%.1f  b %.1f..%.1f" % (mL.min(), mL.max(), mb.min(), mb.max()))
print("  rgb les plus sombres:", mrg.reshape(-1,3)[np.argsort(mL.ravel())[:5]])
# lignes : où se trouve la limite basse du vêtement au centre ? chercher pour x=250 la transition
xcol = int(250 * scale)
colL = L[:, xcol]; colb = b[:, xcol]
for y in range(int(495 * scale), int(545 * scale), 4):
    pass
print("colonne x=250 (rgb, L, b) toutes les 2 unités 500:")
for y500 in range(495, 545, 2):
    yy = int(y500 * scale)
    print("  y", y500, tuple(int(v) for v in rgb16[yy, xcol]), "L %.1f b %.1f" % (L[yy, xcol], b[yy, xcol]))
