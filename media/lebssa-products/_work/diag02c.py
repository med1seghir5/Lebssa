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
L = lab[..., 0]
scale = w / 500.0

cfg = dict(R.CONFIGS[name]); cfg["ymax"] = 566
cfg.pop("bottom_trim", None)
mask = R.build_mask(rgb, cfg)
print("mask sum (no trim, ymax 566):", int(mask.sum()))

# Règle candidat : pixel de fond = peu coloré (b* bas) et clair
cand = mask & (lab[..., 2] < 7.0) & (L > 78)
lab_c, n = ndi.label(cand)
print("candidats retirés:", int(cand.sum()), "composantes:", n)
objs = ndi.find_objects(lab_c)
sizes = ndi.sum(cand, lab_c, range(1, n + 1))
order = np.argsort(-sizes)
for i in order[:12]:
    sl = objs[i]
    y0, y1 = sl[0].start / scale, sl[0].stop / scale
    x0, x1 = sl[1].start / scale, sl[1].stop / scale
    print("  comp %6d px  x %.1f..%.1f  y %.1f..%.1f" % (sizes[i], x0, x1, y0, y1))

# Combien de ces candidats sont DANS la silhouette du vêtement ? Approximation : pixels candidats
# dont le voisinage (rayon 8 px @1000) est majoritairement masque.
keep = mask & ~cand
for nm, m in (("avant", mask), ("apres", keep)):
    rows = []
    for y500 in (430, 460, 490, 500, 510, 530, 550, 560, 564, 566):
        row = m[min(hs - 1, int(y500 * scale)), :]
        cols = np.flatnonzero(row)
        rows.append("%d:[%.1f..%.1f n=%d]" % (y500, cols[0] / scale, cols[-1] / scale, len(cols)) if len(cols) else "%d:vide" % y500)
    print(nm, " ".join(rows))
# pixels conservés du vêtement perdus ? vérifier luminance moyenne des candidats
print("L moy candidats", L[cand].mean() if cand.any() else None, "b moy", lab[...,2][cand].mean() if cand.any() else None)
inside = keep.sum()
print("mask final", int(inside))
ov = (rgb * 255).astype(np.uint8).copy()
ov[keep] = (ov[keep] * 0.35 + np.array([255, 0, 0]) * 0.65).astype(np.uint8)
ov[cand] = (0, 255, 255)
x0, y0, x1, y1 = [int(v * scale) for v in (340, 400, 470, 575)]
Image.fromarray(ov[y0:y1, x0:x1]).resize(((x1 - x0) * 2, (y1 - y0) * 2), Image.NEAREST).save(R.SRC / "_work" / "diag02c-overlay.png")
