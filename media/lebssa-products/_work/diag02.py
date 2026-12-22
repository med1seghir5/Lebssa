import sys
sys.path.insert(0, "tools")
import numpy as np
from PIL import Image
import recolor_product_variants as R

name = "02-sweat-ecru-avec-mannequin.png"
cfg = R.CONFIGS[name]
im = Image.open(R.SRC / name).convert("RGB")
w = R.WORK_WIDTH
s = w / im.width
hs = round(im.height * s)
small = im.resize((w, hs), Image.LANCZOS)
rgb = np.asarray(small, dtype=np.float32) / 255.0
mask = R.build_mask(rgb, cfg)
print("mask shape", mask.shape, "sum", int(mask.sum()))
scale = w / 500.0
# Profil par ligne (échelle 500) de l'étendue du masque à droite
for y500 in range(420, 575, 5):
    row = mask[min(hs-1, int(y500 * scale)), :]
    cols = np.flatnonzero(row)
    if len(cols) == 0:
        print(y500, "vide"); continue
    print(y500, "min %.1f max %.1f" % (cols[0] / scale, cols[-1] / scale), "n=", len(cols))
# Overlay de la zone 340..480 x 400..580
x0, y0, x1, y1 = [int(v * scale) for v in (340, 400, 480, 580)]
crop = np.asarray(small, dtype=np.float32)[y0:y1, x0:x1]
m = mask[y0:y1, x0:x1]
over = crop.copy()
over[m] = over[m] * 0.4 + np.array([1.0, 0.0, 0.0]) * 0.6
both = np.concatenate([crop / 255.0, over], axis=1)
Image.fromarray((np.clip(both, 0, 1) * 255).astype(np.uint8)).resize((both.shape[1] * 2, both.shape[0] * 2), Image.NEAREST).save(R.SRC / "_work" / "diag02-overlay.png")
print("saved")
