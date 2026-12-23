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
# valeurs le long de x pour quelques lignes de la zone bande (341..367) et bord manche droite
for y500 in (485, 500, 510, 520, 530, 545, 555, 560):
    yy = int(y500 * scale)
    print("y", y500)
    print("   ", " ".join("%d:L%.0f/b%.0f" % (x, L[yy, int(x * scale)], b[yy, int(x * scale)]) for x in range(332, 374, 3)))
# où commence la manche droite (chaud) ligne par ligne ?
print("bord gauche manche droite (premier x>=330 avec b>8 ou L<60):")
for y500 in range(480, 566, 5):
    yy = int(y500 * scale)
    xs = np.arange(int(330 * scale), int(372 * scale))
    warm = (b[yy, xs] > 8) | (L[yy, xs] < 60)
    idx = np.flatnonzero(warm)
    print("  y%d: %s" % (y500, ("%.1f" % (xs[idx[0]] / scale)) if idx.size else "-"))
# idem bord droit du buste (dernier x chaud avant la bande)
print("bord droit buste/torse (dernier x<=355 avec b>8 ou L<60):")
for y500 in range(480, 566, 5):
    yy = int(y500 * scale)
    xs = np.arange(int(300 * scale), int(356 * scale))
    warm = (b[yy, xs] > 8) | (L[yy, xs] < 60)
    idx = np.flatnonzero(warm)
    print("  y%d: %s" % (y500, ("%.1f" % (xs[idx[-1]] / scale)) if idx.size else "-"))
