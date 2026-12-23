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
mask0 = R.build_mask(rgb, base)

def ring_trim(m, radius=14, b_max=7.0, L_min=78):
    dist = ndi.distance_transform_edt(m)
    return m & ~((dist <= radius * scale / 2.0) & (b < b_max) & (L > L_min))

# Variante A : bas = seulement retrait des pixels très sombres (fuite mannequin), + anneau
mA = mask0.copy()
y0 = int(505 * scale)
mA[y0:, :] &= L[y0:, :] >= 40
mA = ring_trim(mA)
mA = ndi.binary_fill_holes(mA); mA = R.keep_large(mA, 0.00005)
# Variante B : A + retrait dans le bas des pixels de fond clair neutre (b<7, L>78) hors du vêtement.
mB = mask0.copy()
mB[y0:, :] &= L[y0:, :] >= 40
mB = ring_trim(mB)
mB[y0:, :] &= ~((b[y0:, :] < 7.0) & (L[y0:, :] > 78))
mB = ndi.binary_fill_holes(mB); mB = R.keep_large(mB, 0.00005)

for tag, m in (("base", mask0), ("A", mA), ("B", mB)):
    row = []
    for y500 in (510, 520, 530, 540, 550, 560, 564):
        cols = np.flatnonzero(m[min(hs - 1, int(y500 * scale)), :])
        row.append("%d:[%.1f..%.1f n=%d]" % (y500, cols[0] / scale, cols[-1] / scale, len(cols)) if cols.size else "%d:vide" % y500)
    print(tag, "mask", int(m.sum()), " ".join(row))

def overlay(m, fn):
    ov = (rgb * 255).astype(np.uint8).copy()
    ov[m] = (ov[m] * 0.35 + np.array([255, 0, 0]) * 0.65).astype(np.uint8)
    x0, y0_, x1, y1 = [int(v * scale) for v in (60, 470, 470, 570)]
    Image.fromarray(ov[y0_:y1, x0:x1]).resize(((x1 - x0) * 2, (y1 - y0_) * 2), Image.NEAREST).save(R.SRC / "_work" / fn)

overlay(mA, "diag02g-A.png")
overlay(mB, "diag02g-B.png")
