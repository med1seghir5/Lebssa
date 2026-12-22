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
hf = np.abs(L - ndi.gaussian_filter(L, 1.5)); hf = ndi.uniform_filter(hf, 3)
m = R.build_mask(rgb, R.CONFIGS[name])

# 1) ajout du bout de chaussure (caoutchouc blanc légèrement chaud)
xa, xb = int(366 * scale), int(447 * scale); ya, yb = int(296 * scale), int(372 * scale)
add = (b[ya:yb, xa:xb] > 4.4) & (L[ya:yb, xa:xb] > 70)
m[ya:yb, xa:xb] |= add
print("toe ajouté:", int(add.sum()))
m = ndi.binary_closing(m, iterations=2)
m = ndi.binary_fill_holes(m)

# 2) ombres lisses capturées sous les chaussures
trims = [
    {"x": (140, 245), "y": (424, 448), "hf_max": 0.45, "L_max": 72, "b_min": 9},
    {"x": (360, 400), "y": (410, 432), "hf_max": 0.45, "L_max": 88, "b_min": 5},
]
for t in trims:
    xa, xb = [int(v * scale) for v in t["x"]]; ya, yb = [int(v * scale) for v in t["y"]]
    cond = (hf[ya:yb, xa:xb] < t["hf_max"]) & (L[ya:yb, xa:xb] < t["L_max"]) & (b[ya:yb, xa:xb] > t["b_min"])
    print("trim retire", int((m[ya:yb, xa:xb] & cond).sum()))
    m[ya:yb, xa:xb] &= ~cond
m = R.keep_large(m, 0.00005)

mask_img = Image.fromarray((m * 255).astype(np.uint8)).resize(im.size, Image.BICUBIC)
alpha = np.clip(ndi.gaussian_filter(np.asarray(mask_img).astype(np.float32) / 255.0, 1.2), 0, 1)
rgb_full = np.asarray(im).astype(np.float32) / 255.0
out = R.recolor(rgb_full, alpha, R.PALETTES["rouge"])
img = Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8))
f = img.width / 500.0
img.crop((round(330*f), round(285*f), round(470*f), round(385*f))).resize((980, 700), Image.LANCZOS).save(R.SRC / "_work" / "diag07e-toe.png")
img.crop((round(130*f), round(400*f), round(240*f), round(448*f))).resize((900, 392), Image.LANCZOS).save(R.SRC / "_work" / "diag07e-spike-g.png")
img.crop((round(340*f), round(385*f), round(440*f), round(440*f))).resize((900, 495), Image.LANCZOS).save(R.SRC / "_work" / "diag07e-spike-d.png")
img.crop((round(40*f), round(230*f), round(230*f), round(448*f))).resize((860, 986), Image.LANCZOS).save(R.SRC / "_work" / "diag07e-gauche.png")
print("done")
