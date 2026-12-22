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

def dump(tag, x0, x1, y0, y1):
    sl = (slice(int(y0*scale), int(y1*scale)), slice(int(x0*scale), int(x1*scale)))
    mm = m[sl]
    print("%s: masque %d/%d | L %.0f..%.0f (med %.0f) b %.1f..%.1f (med %.1f) hf %.2f..%.2f (med %.2f)" % (
        tag, int(mm.sum()), mm.size, L[sl].min(), L[sl].max(), np.median(L[sl]), b[sl].min(), b[sl].max(), np.median(b[sl]), hf[sl].min(), hf[sl].max(), np.median(hf[sl])))
    if mm.sum():
        print("    masqués: L %.0f..%.0f (med %.0f) b %.1f..%.1f (med %.1f) hf med %.2f" % (
            L[sl][mm].min(), L[sl][mm].max(), np.median(L[sl][mm]), b[sl][mm].min(), b[sl][mm].max(), np.median(b[sl][mm]), np.median(hf[sl][mm])))

dump("spike gauche (156..171, 432..438)", 156, 171, 432, 438)
dump("spike gauche voisin sous semelle (172..200, 430..440)", 172, 200, 430, 440)
dump("spike droite (376..385, 419..425)", 376, 385, 419, 425)
dump("spike droite voisin (386..410, 415..430)", 386, 410, 415, 430)
dump("ombre sous chaussure (200..330, 425..445)", 200, 330, 425, 445)
dump("ombre sous chaussure droite (300..400, 380..420)", 300, 400, 380, 420)
dump("toe cap (385..435, 305..355)", 385, 435, 305, 355)
dump("fond à droite du toe (448..470, 290..380)", 448, 470, 290, 380)
dump("semelle avant gauche (60..120, 380..420)", 60, 120, 380, 420)
