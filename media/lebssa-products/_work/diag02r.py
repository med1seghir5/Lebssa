import sys, copy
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
cfg = R.CONFIGS[name]
sl = (slice(int(488*scale), int(520*scale)), slice(int(148*scale), int(190*scale)))
def cnt(m): return int(m[sl].sum())
c0 = copy.deepcopy(cfg); c0.pop("bg_trim"); c0.pop("halo_trim"); c0.pop("erode")
m0 = R.build_mask(rgb, c0); print("sans trims:", cnt(m0))
c1 = copy.deepcopy(cfg); c1.pop("halo_trim"); c1["erode"]=0
m1 = R.build_mask(rgb, c1); print("avec bg_trim seul:", cnt(m1))
c2 = copy.deepcopy(cfg); c2.pop("bg_trim"); c2["erode"]=0
m2 = R.build_mask(rgb, c2); print("avec halo_trim seul (r40):", cnt(m2))
c3 = copy.deepcopy(cfg); c3["erode"]=0
m3 = R.build_mask(rgb, c3); print("avec les deux:", cnt(m3))
# pixels perdus par halo dans la boîte
lost = m1 & ~m3
ys, xs = np.nonzero(lost[sl])
if ys.size:
    print("halo a retiré", int(ys.size), "px dans la boîte ; x %.1f..%.1f y %.1f..%.1f" % (
        (xs.min() + int(148*scale)) / scale, (xs.max() + int(148*scale)) / scale,
        (ys.min() + int(488*scale)) / scale, (ys.max() + int(488*scale)) / scale))
    # valeurs de ces pixels
    Ly = L[sl][lost[sl]]; by = b[sl][lost[sl]]
    print("   L %.0f..%.0f  b %.1f..%.1f" % (Ly.min(), Ly.max(), by.min(), by.max()))
