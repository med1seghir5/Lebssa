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
b = lab[..., 2]
scale = w / 500.0

cfg = {"kind": "texture", "thr": 1.3, "ymax": 566, "xmin": 85, "xmax": 460, "dark_L": 25,
       "bottom_trim": {"ymin": 505, "b_min": 7.0, "L_min": 40}}
mask = R.build_mask(rgb, cfg)

def rep(m, tag):
    out = []
    for y500 in (430, 460, 490, 500, 510, 530, 540, 550, 560, 564, 566):
        row = m[min(hs - 1, int(y500 * scale)), :]
        cols = np.flatnonzero(row)
        out.append("%d:[%.1f..%.1f n=%d]" % (y500, cols[0] / scale, cols[-1] / scale, len(cols)) if len(cols) else "%d:vide" % y500)
    print(tag, " ".join(out))

rep(mask, "base ")
# Ring trim : uniquement près du bord extérieur
dist = ndi.distance_transform_edt(mask)
for radius in (8, 14, 20):
    cand = mask & (dist <= radius * scale / 2.0) & (b < 7.0) & (L > 78)
    m2 = mask & ~cand
    print("radius", radius, "trimmed", int(cand.sum()), "left", int(m2.sum()))
    rep(m2, "  r%-2d" % radius)
    if radius == 14:
        mask2 = m2
# fuite mannequin bas gauche ?
sub = mask2[int(505 * scale):int(560 * scale), int(145 * scale):int(190 * scale)]
print("px masque zone fuite mannequin (145..190, 505..560):", int(sub.sum()))
# overlay
ov = (rgb * 255).astype(np.uint8).copy()
ov[mask2] = (ov[mask2] * 0.35 + np.array([255, 0, 0]) * 0.65).astype(np.uint8)
x0, y0, x1, y1 = [int(v * scale) for v in (120, 420, 470, 570)]
Image.fromarray(ov[y0:y1, x0:x1]).resize(((x1 - x0) * 2, (y1 - y0) * 2), Image.NEAREST).save(R.SRC / "_work" / "diag02d-overlay.png")
