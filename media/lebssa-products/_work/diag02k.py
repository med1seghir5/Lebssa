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

base = {"kind": "texture", "thr": 1.3, "ymax": 566, "xmin": 85, "xmax": 460, "dark_L": 25}
m = R.build_mask(rgb, base)
y0 = int(505 * scale)
m[y0:, :] &= L[y0:, :] >= 40
for c in ({"x": (330, 367), "y": (478, 566), "b_max": 7.5, "L_min": 76},
          {"x": (400, 470), "y": (380, 566), "b_max": 7.5, "L_min": 76}):
    ya, yb = [int(v * scale) for v in c["y"]]
    xa, xb = [int(v * scale) for v in c["x"]]
    zone = m[ya:yb, xa:xb]
    neutral = (b[ya:yb, xa:xb] < c["b_max"]) & (L[ya:yb, xa:xb] > c["L_min"])
    m[ya:yb, xa:xb] = zone & ~neutral

# Halo autour du mannequin : pixels de fond clairs/neutres proches du buste sombre
dark = (L < 25)
dark = R.keep_large(dark, 0.01)
dist = ndi.distance_transform_edt(~dark)
for radius, Lmin in ((16, 55),):
    halo = m & (dist <= radius) & (b < 7.5) & (L > Lmin)
    print("halo candidats r%d L>%d: %d px" % (radius, Lmin, int(halo.sum())))
    labh, nh = ndi.label(halo)
    objs = ndi.find_objects(labh)
    sizes = ndi.sum(halo, labh, range(1, nh + 1))
    for i in np.argsort(-sizes)[:6]:
        sl = objs[i]
        print("   %5d px x %.1f..%.1f y %.1f..%.1f" % (sizes[i], sl[1].start / scale, sl[1].stop / scale, sl[0].start / scale, sl[0].stop / scale))
    m2 = m & ~halo
    m2 = ndi.binary_fill_holes(m2)
    m2 = R.keep_large(m2, 0.00005)
    print("mask avant", int(m.sum()), "après halo", int(m2.sum()))
    ov = (rgb * 255).astype(np.uint8).copy()
    ov[m2] = (ov[m2] * 0.35 + np.array([255, 0, 0]) * 0.65).astype(np.uint8)
    x0, y0_, x1, y1 = [int(v * scale) for v in (60, 470, 470, 570)]
    Image.fromarray(ov[y0_:y1, x0:x1]).resize(((x1 - x0) * 2, (y1 - y0_) * 2), Image.NEAREST).save(R.SRC / "_work" / "diag02k-overlay.png")
# vérif : pixels du vêtement réels proches du torse et neutres-clairs ? échantillon zone ourlet contact
print("échantillon ourlet au-dessus du torse (x 200..300, y 505..518): b min %.1f L max %.1f" % (
    b[int(505*scale):int(518*scale), int(200*scale):int(300*scale)].min(),
    L[int(505*scale):int(518*scale), int(200*scale):int(300*scale)].max()))
