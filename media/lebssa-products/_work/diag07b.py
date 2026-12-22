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

# 1) zone du bout de chaussure droite non masquée (patch blanc)
sub_m = m[int(295*scale):int(365*scale), int(370*scale):int(450*scale)]
ys, xs = np.nonzero(~sub_m)
print("toe box non masqué:", int((~sub_m).sum()), "/", sub_m.size)
Lt = L[int(295*scale):int(365*scale), int(370*scale):int(450*scale)]
bt = b[int(295*scale):int(365*scale), int(370*scale):int(450*scale)]
ht = hf[int(295*scale):int(365*scale), int(370*scale):int(450*scale)]
print("   L %.0f..%.0f b %.1f..%.1f hf %.2f..%.2f" % (Lt.min(), Lt.max(), bt.min(), bt.max(), ht.min(), ht.max()))
# échantillons le long d'une ligne traversant le toe cap (y=330) de x=370 à 450
yy = int(330 * scale)
print("ligne y=330:")
for x in range(370, 452, 4):
    xx = int(x * scale)
    print("   x%d L%.0f b%.1f hf%.2f mask=%d" % (x, L[yy, xx], b[yy, xx], hf[yy, xx], m[yy, xx]))
# échantillons fond à côté du toe cap (x 440..460, y 300..360)
print("fond (x 440..460, y 300..360): L %.0f..%.0f b %.1f..%.1f hf %.1f..%.1f" % (
    L[int(300*scale):int(360*scale), int(440*scale):int(460*scale)].min(), L[int(300*scale):int(360*scale), int(440*scale):int(460*scale)].max(),
    b[int(300*scale):int(360*scale), int(440*scale):int(460*scale)].min(), b[int(300*scale):int(360*scale), int(440*scale):int(460*scale)].max(),
    hf[int(300*scale):int(360*scale), int(440*scale):int(460*scale)].min(), hf[int(300*scale):int(360*scale), int(440*scale):int(460*scale)].max()))

# 2) protrusions : masque - ouverture disque r=6
st = ndi.iterate_structure(ndi.generate_binary_structure(2, 1), 1)
y, x = np.ogrid[-6:7, -6:7]
disk = (x * x + y * y) <= 36
opened = ndi.binary_opening(m, structure=disk)
prot = m & ~opened
pl, pn = ndi.label(prot)
sizes = ndi.sum(prot, pl, range(1, pn + 1))
objs = ndi.find_objects(pl)
print("protrusions:", int(prot.sum()), "px,", pn, "composantes")
for i in np.argsort(-sizes)[:14]:
    sl = objs[i]
    print("   %5d px  x %.1f..%.1f  y %.1f..%.1f" % (sizes[i], sl[1].start/scale, sl[1].stop/scale, sl[0].start/scale, sl[0].stop/scale))
