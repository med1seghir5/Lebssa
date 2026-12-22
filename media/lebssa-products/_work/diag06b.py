import sys
sys.path.insert(0, "tools")
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
import recolor_product_variants as R

name = "06-tshirt-ecru-avec-mannequin.png"
im = Image.open(R.SRC / name).convert("RGB")
w = R.WORK_WIDTH; s = w / im.width; hs = round(im.height * s); scale = w / 500.0
small = im.resize((w, hs), Image.LANCZOS)
rgb = np.asarray(small, dtype=np.float32) / 255.0
lab = R.to_lab(rgb); L = lab[..., 0]; b = lab[..., 2]
m = R.build_mask(rgb, R.CONFIGS[name])
box = (slice(int(40*scale), int(175*scale)), slice(int(150*scale), int(350*scale)))
mm = m[box]; LL = L[box]; bb = b[box]
dark_m = mm & (LL < 50)
bright_m = mm & (LL >= 70)
mid_m = mm & (LL >= 50) & (LL < 70)
print("dans boîte cou : masque", int(mm.sum()), "| L<50:", int(dark_m.sum()), " 50-70:", int(mid_m.sum()), " >=70:", int(bright_m.sum()))
ys, xs = np.nonzero(bright_m)
print("  spill L>=70 : x %.1f..%.1f y %.1f..%.1f" % ((xs.min()+int(150*scale))/scale, (xs.max()+int(150*scale))/scale, (ys.min()+int(40*scale))/scale, (ys.max()+int(40*scale))/scale))
print("  spill b med %.1f hf?", np.median(bb[bright_m]))
print("masque L<50 : L méd %.1f min %.1f max %.1f ; b méd %.1f" % (np.median(LL[dark_m]), LL[dark_m].min(), LL[dark_m].max(), np.median(bb[dark_m])))
for y500 in range(50, 165, 10):
    yy = int(y500 * scale)
    cols = np.flatnonzero(m[yy, int(150*scale):int(350*scale)]) + int(150*scale)
    if not cols.size:
        print(y500, "vide"); continue
    print(y500, "x %.1f..%.1f n=%d | L des px masqués: méd %.0f min %.0f max %.0f" % (
        cols[0]/scale, cols[-1]/scale, cols.size, np.median(L[yy, cols]), L[yy, cols].min(), L[yy, cols].max()))
# géométrie du cou sombre : dark = L<42
dark = R.keep_large(L < 42, 0.005)
dl, dn = ndi.label(dark)
objs = ndi.find_objects(dl); sizes = ndi.sum(dark, dl, range(1, dn+1))
for i in np.argsort(-sizes)[:6]:
    sl = objs[i]
    print("dark comp %6d px  x %.1f..%.1f y %.1f..%.1f" % (sizes[i], sl[1].start/scale, sl[1].stop/scale, sl[0].start/scale, sl[0].stop/scale))
