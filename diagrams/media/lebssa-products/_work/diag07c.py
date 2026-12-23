from PIL import Image
import numpy as np
im = Image.open("media/lebssa-products/07-baskets-ecru-packshot.png").convert("RGB")
full = im.width / 500.0
c = im.crop((round(330*full), round(285*full), round(470*full), round(385*full)))
c.resize((1120, 800), Image.LANCZOS).save("media/lebssa-products/_work/orig-07-toe.png")
o = np.asarray(im, dtype=int)
for y500 in (320, 340, 355):
    y = int(y500 * full)
    print("y", y500, " ".join("%d:%s" % (x, tuple(int(v) for v in o[y, int(x*full)])) for x in range(380, 466, 6)))
