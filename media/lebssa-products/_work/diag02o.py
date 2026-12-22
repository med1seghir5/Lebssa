import sys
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

base = {"kind": "texture", "thr": 1.3, "ymax": 566, "xmin": 85, "xmax": 460, "dark_L": 25}
m = R.build_mask(rgb, base)
y505 = int(505 * scale)
m[y505:, :] &= L[y505:, :] >= 40
hf = np.abs(L - ndi.gaussian_filter(L, 1.5)); hf = ndi.uniform_filter(hf, 3)
bg = (b < 7.5) & (L > 76) & (hf < 0.42)
m[y505:, :] &= ~bg[y505:, :]
m[int(380*scale):int(506*scale), int(400*scale):int(470*scale)] &= ~bg[int(380*scale):int(506*scale), int(400*scale):int(470*scale)]

# Anneau folle autour du buste sombre (sans condition de texture), épargne l'ourlet au-dessus
dark = R.keep_large(L < 25, 0.01)
dist = ndi.distance_transform_edt(~dark)
for radius_px in (8, 12, 16, 22):
    cand = m & (dist <= radius_px) & (b < 7.5) & (L > 55)
    look = int(45 * scale)
    d = dark.astype(np.int32)
    cs = np.cumsum(d[::-1, :], axis=0)[::-1, :]
    cs = np.vstack([cs, np.zeros((1, cs.shape[1]), dtype=cs.dtype)])
    ys = np.arange(hs)
    below = cs[np.minimum(ys + 1, hs), :] - cs[np.minimum(ys + 1 + look, hs), :]
    cand &= below == 0
    m3 = m & ~cand
    m3 = ndi.binary_fill_holes(m3); m3 = R.keep_large(m3, 0.00005)
    print("radius_px", radius_px, "retiré", int(m.sum() - m3.sum()), "mask", int(m3.sum()))
    if radius_px == 12:
        best = m3
        mask_img = Image.fromarray((m3 * 255).astype(np.uint8)).resize(im.size, Image.BICUBIC)
        alpha = np.clip(ndi.gaussian_filter(np.asarray(mask_img).astype(np.float32) / 255.0, 1.2), 0, 1)
        rgb_full = np.asarray(im).astype(np.float32) / 255.0
        out = R.recolor(rgb_full, alpha, R.PALETTES["rouge"])
        img = Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8))
        f = img.width / 500.0
        img.crop((round(120*f), round(478*f), round(260*f), round(570*f))).resize((1200, 789), Image.LANCZOS).save(R.SRC / "_work" / "diag02o-rouge-hem-g.png")
        img.crop((round(320*f), round(470*f), round(470*f), round(570*f))).resize((1200, 800), Image.LANCZOS).save(R.SRC / "_work" / "diag02o-rouge-hem-d.png")
