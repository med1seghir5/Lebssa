from PIL import Image
import numpy as np
SRC = "media/lebssa-products"
o = np.asarray(Image.open(f"{SRC}/02-sweat-ecru-avec-mannequin.png").convert("RGB"), dtype=int)
r = np.asarray(Image.open(f"{SRC}/coloris/02-sweat-rouge-avec-mannequin.png").convert("RGB"), dtype=int)
full = o.shape[1] / 500.0
for y500 in (430, 460, 490, 500, 510, 530, 555, 562, 568, 572):
    y = int(y500 * full)
    print("y500", y500, "yfull", y)
    xs = range(395, 431, 3)
    print("  orig:", " ".join("%d:%s" % (x, tuple(o[y, int(x*full)])) for x in xs))
    print("  roug:", " ".join("%d:%s" % (x, tuple(r[y, int(x*full)])) for x in xs))
# repérer les pixels rouges dans la zone fond à droite de la manche
rr, gg, bb = r[..., 0], r[..., 1], r[..., 2]
red = (rr - gg > 60) & (rr - bb > 40)
ys, xs = np.nonzero(red)
sel = (ys > int(400 * full))
import collections
# bbox des pixels rouges par bandes de y500
for y0 in range(400, 580, 10):
    m = (ys >= int(y0*full)) & (ys < int((y0+10)*full))
    if m.sum() == 0:
        print("band", y0, "no red"); continue
    print("band", y0, "x %.1f..%.1f n=%d" % (xs[m].min()/full, xs[m].max()/full, m.sum()))
