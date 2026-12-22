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
mask = R.build_mask(rgb, base)

# 1) trim de bord (anneau) : pixels neutres et clairs près du bord extérieur
dist = ndi.distance_transform_edt(mask)
ring = mask & (dist <= 14 * scale / 2.0) & (b < 7.0) & (L > 78)

for bmin in (7.0, 8.5, 9.5):
    m = mask & ~ring
    y0 = int(505 * scale)
    trim = np.zeros_like(m)
    trim[y0:, :] = (b[y0:, :] <= bmin) | (L[y0:, :] < 40)
    m = m & ~trim
    filled = ndi.binary_fill_holes(m)
    added = int(filled.sum() - m.sum())
    m = filled
    removed = mask & ~m
    # composantes retirées dans la zone du trou (x 100..320, y 490..545)
    hole = removed[int(490*scale):int(545*scale), int(100*scale):int(320*scale)]
    kept_in_hole = m[int(490*scale):int(545*scale), int(100*scale):int(320*scale)]
    # composantes conservées dans la zone du trou : taille et bbox
    labk, nk = ndi.label(kept_in_hole)
    sizes = ndi.sum(kept_in_hole, labk, range(1, nk + 1))
    small_comps = int((sizes < 60).sum())
    print("bmin", bmin, "mask", int(m.sum()), "fill ajouté", added, "retiré total", int(removed.sum()),
          "| zone trou: gardé", int(kept_in_hole.sum()), "composantes", nk, "dont <60px", small_comps)
    if bmin == 8.5:
        best = m
        best_info = (removed, added)
m = best
ov = (rgb * 255).astype(np.uint8).copy()
ov[m] = (ov[m] * 0.35 + np.array([255, 0, 0]) * 0.65).astype(np.uint8)
x0, y0, x1, y1 = [int(v * scale) for v in (120, 420, 470, 570)]
Image.fromarray(ov[y0:y1, x0:x1]).resize(((x1 - x0) * 2, (y1 - y0) * 2), Image.NEAREST).save(R.SRC / "_work" / "diag02f-overlay.png")
# Contrôle : nombre de pixels du vêtement retirés en zone hors bas (comparer rendu)
