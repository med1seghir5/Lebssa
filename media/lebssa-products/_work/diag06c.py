import sys
sys.path.insert(0, "tools")
import numpy as np
from PIL import Image
import recolor_product_variants as R

name = "06-tshirt-ecru-avec-mannequin.png"
im = Image.open(R.SRC / name).convert("RGB")
w = R.WORK_WIDTH; s = w / im.width; hs = round(im.height * s); scale = w / 500.0
small = im.resize((w, hs), Image.LANCZOS)
rgb = np.asarray(small, dtype=np.float32) / 255.0
m = R.build_mask(rgb, R.CONFIGS[name])
ov = (rgb * 255).astype(np.uint8).copy()
ov[m] = (ov[m] * 0.35 + np.array([255, 0, 0]) * 0.65).astype(np.uint8)
x0, y0, x1, y1 = [int(v * scale) for v in (160, 45, 340, 170)]
Image.fromarray(ov[y0:y1, x0:x1]).resize(((x1 - x0) * 3, (y1 - y0) * 3), Image.NEAREST).save(R.SRC / "_work" / "diag06c-overlay.png")
print("saved", (x1-x0)*3, (y1-y0)*3)
