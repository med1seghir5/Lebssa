import sys, copy
sys.path.insert(0, "tools")
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
import recolor_product_variants as R

def stats(name, boxes):
    im = Image.open(R.SRC / name).convert("RGB")
    w = R.WORK_WIDTH; s = w / im.width; hs = round(im.height * s); scale = w / 500.0
    small = im.resize((w, hs), Image.LANCZOS)
    rgb = np.asarray(small, dtype=np.float32) / 255.0
    lab = R.to_lab(rgb); L = lab[..., 0]; b = lab[..., 2]
    hf = np.abs(L - ndi.gaussian_filter(L, 1.5)); hf = ndi.uniform_filter(hf, 3)
    cfg = R.CONFIGS[name]
    m = R.build_mask(rgb, cfg)
    print("==", name, "mask", int(m.sum()))
    for tag, (x0, x1, y0, y1) in boxes.items():
        sl = (slice(int(y0*scale), int(y1*scale)), slice(int(x0*scale), int(x1*scale)))
        mm = m[sl]
        print("  %-26s mask %5d/%5d | L %5.1f..%5.1f  b %4.1f..%4.1f  hf %.2f..%.2f" % (
            tag, int(mm.sum()), mm.size, L[sl].min(), L[sl].max(), b[sl].min(), b[sl].max(), hf[sl].min(), hf[sl].max()))
        if mm.sum():
            print("       dans le masque : L %5.1f..%5.1f (med %.1f) b %4.1f..%4.1f hf med %.2f" % (
                L[sl][mm].min(), L[sl][mm].max(), np.median(L[sl][mm]), b[sl][mm].min(), b[sl][mm].max(), np.median(hf[sl][mm])))
    return m

stats("06-tshirt-ecru-avec-mannequin.png", {
    "cou mannequin (haut)": (215, 275, 70, 110),
    "cou mannequin (bas)": (215, 275, 110, 140),
    "tee epaule gauche": (150, 215, 120, 160),
    "tee col": (230, 290, 135, 160),
    "fond au-dessus cou": (200, 290, 30, 65),
    "fond gauche cou": (160, 210, 70, 110),
})
stats("07-baskets-ecru-packshot.png", {
    "chaussure gauche corps": (80, 180, 270, 360),
    "semelle gauche": (60, 170, 360, 420),
    "fond gauche": (20, 55, 250, 400),
    "ombre sous": (100, 300, 420, 440),
    "lacet": (170, 230, 290, 330),
})
