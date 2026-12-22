import sys
sys.path.insert(0, "tools")
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
import recolor_product_variants as R

name = "07-baskets-ecru-packshot.png"
im = Image.open(R.SRC / name).convert("RGB")
w = R.WORK_WIDTH; s = w / im.width; hs = round(im.height * s); scale = w / 500.0
small = im.resize((w, hs), Image.LANCZOS)
rgb = np.asarray(small, dtype=np.float32) / 255.0
lab = R.to_lab(rgb); L = lab[..., 0]; b = lab[..., 2]
for sig in (1.5, 3.0):
    hf = np.abs(L - ndi.gaussian_filter(L, sig)); hf = ndi.uniform_filter(hf, 5)
    print("sigma", sig)
    for x in range(134, 236, 6):
        xx = int(x * scale); col = hf[int(398*scale):int(444*scale), xx]
        idx = np.flatnonzero(col > 0.45)
        ylast = (idx[-1] + int(398*scale)) / scale if idx.size else None
        print("  x%d last_tex_y=%s" % (x, ("%.1f" % ylast) if ylast else "-"), end="")
    print()
