import sys, copy
sys.path.insert(0, "tools")
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
import recolor_product_variants as R

name = "02-sweat-ecru-avec-mannequin.png"
im = Image.open(R.SRC / name).convert("RGB")
w = R.WORK_WIDTH; s = w / im.width; hs = round(im.height * s); scale = w / 500.0
small = im.resize((w, hs), Image.LANCZOS)
rgb = np.asarray(small, dtype=np.float32) / 255.0
lab = R.to_lab(rgb); L = lab[..., 0]; b = lab[..., 2]
cfg = R.CONFIGS[name]
print("cfg erode:", cfg.get("erode"))
out = {}
for e in (0, 2):
    c = copy.deepcopy(cfg); c["erode"] = e
    m = R.build_mask(rgb, c)
    out[e] = m
    print("erode", e, "sum", int(m.sum()))
# pixels de la zone liseré (x 148..162, y 520..552) et du crochet (x 145..172, y 550..565)
for tag, (x0, x1, y0, y1) in (("liseré", (148, 163, 518, 552)), ("crochet", (145, 175, 548, 566))):
    sl = (slice(int(y0*scale), int(y1*scale)), slice(int(x0*scale), int(x1*scale)))
    print(tag, "mask E0:", int(out[0][sl].sum()), " mask E2:", int(out[2][sl].sum()))
# afficher échantillon de pixels du liseré avec L, b, dist
dark = R.keep_large(L < 25, 0.01)
dist = ndi.distance_transform_edt(~dark)
for y500 in (530, 545):
    yy = int(y500 * scale)
    print("y", y500)
    for x in range(150, 165, 2):
        xx = int(x * scale)
        print("   x%d L%.0f b%.1f dist%.0f maskE0=%d maskE2=%d" % (x, L[yy, xx], b[yy, xx], dist[yy, xx], out[0][yy, xx], out[2][yy, xx]))
