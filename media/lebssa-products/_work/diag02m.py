import sys
sys.path.insert(0, "tools")
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

im = Image.open("media/lebssa-products/02-sweat-ecru-avec-mannequin.png").convert("RGB")
w = 1000; s = w / im.width; hs = round(im.height * s); scale = w / 500.0
small = im.resize((w, hs), Image.LANCZOS)
rgb = np.asarray(small, dtype=np.float32) / 255.0
lin = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
Y = 0.2126 * lin[..., 0] + 0.7152 * lin[..., 1] + 0.0722 * lin[..., 2]
L = np.where(Y > 0.008856, 116 * np.cbrt(Y) - 16, 903.3 * Y)
for sig in (1.0, 1.5, 2.0):
    hf = np.abs(L - ndi.gaussian_filter(L, sig))
    hf3 = ndi.uniform_filter(hf, 3)
    def st(tag, x0, x1, y0, y1):
        ys, xs = slice(int(y0*scale), int(y1*scale)), slice(int(x0*scale), int(x1*scale))
        v = hf3[ys, xs]
        print("  sig%.1f %-28s moy %.3f  p10 %.2f p50 %.2f p90 %.2f" % (sig, tag, v.mean(), *np.percentile(v, [10, 50, 90])))
    st("ourlet sur buste (tissu)", 180, 240, 505, 516)
    st("coin ourlet gauche", 154, 160, 505, 514)
    st("bord gauche manche g (tissu)", 98, 120, 480, 530)
    st("rim fond gauche du buste", 142, 157, 518, 550)
    st("bande sous buste (fond)", 180, 330, 559, 565)
    st("bande avant manche droite", 345, 362, 505, 550)
    st("fond libre (loin)", 30, 90, 100, 300)
    print()
