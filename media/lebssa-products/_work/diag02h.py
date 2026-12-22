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

# texture haute fréquence
hf = np.abs(L - ndi.gaussian_filter(L, 2.0))
hf_m = ndi.uniform_filter(hf, 5)

def stats(tag, x0, x1, y0, y1):
    ys = slice(int(y0 * scale), int(y1 * scale)); xs = slice(int(x0 * scale), int(x1 * scale))
    print("%-22s L %5.1f..%5.1f  b %5.1f..%5.1f  hf_m %.2f..%.2f (med %.2f)" % (
        tag, L[ys, xs].min(), L[ys, xs].max(), b[ys, xs].min(), b[ys, xs].max(),
        hf_m[ys, xs].min(), hf_m[ys, xs].max(), np.median(hf_m[ys, xs])))

stats("poignet gauche (tissu)", 98, 125, 505, 530)
stats("bande ombre (fond)", 342, 364, 510, 550)
stats("colonne droite (fond)", 412, 420, 505, 545)
stats("ourlet bas centre", 200, 300, 505, 520)
# coordonnées des pixels neutres-clairs du bas qui sont dans la manche gauche / droite
base = {"kind": "texture", "thr": 1.3, "ymax": 566, "xmin": 85, "xmax": 460, "dark_L": 25}
m0 = R.build_mask(rgb, base)
dist = ndi.distance_transform_edt(m0)
ring = (dist <= 14 * scale / 2.0) & (b < 7.0) & (L > 78)
y0 = int(505 * scale)
mA = m0.copy()
mA[y0:, :] &= L[y0:, :] >= 40
mA &= ~ring
neut = mA & (b < 7.0) & (L > 78)
lab_n, n = ndi.label(neut)
sizes = ndi.sum(neut, lab_n, range(1, n + 1))
objs = ndi.find_objects(lab_n)
order = np.argsort(-sizes)
print("pixels neutres-clairs restants dans mA (y>=505) :", int(neut.sum()), "composantes", n)
for i in order[:15]:
    sl = objs[i]
    ys, xs = slice(sl[0].start, sl[0].stop), slice(sl[1].start, sl[1].stop)
    print("  %5d px  x %.1f..%.1f  y %.1f..%.1f   hf_m moy %.2f" % (
        sizes[i], sl[1].start / scale, sl[1].stop / scale, sl[0].start / scale, sl[0].stop / scale,
        hf_m[ys, xs][neut[ys, xs]].mean()))
