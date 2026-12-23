from PIL import Image
import numpy as np
im0 = Image.open("media/lebssa-products/02-sweat-ecru-avec-mannequin.png").convert("RGB")
full = im0.width / 500.0
o = np.asarray(im0, dtype=int)
def show(y500, xs):
    y = int(y500 * full)
    print("y", y500, " ".join("%d:%s" % (x, tuple(int(v) for v in o[y, int(x*full)])) for x in xs))
for y in (515, 522, 530, 540, 550, 556, 562):
    show(y, range(142, 190, 3))
print()
for y in (505, 512, 518, 524):
    show(y, range(150, 240, 6))
