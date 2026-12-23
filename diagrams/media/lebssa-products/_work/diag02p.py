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
m0 = R.build_mask(rgb, base)

def build(radius_px, E, hf_max=0.42):
    m = m0.copy()
    y505 = int(505 * scale)
    m[y505:, :] &= L[y505:, :] >= 40
    hf = np.abs(L - ndi.gaussian_filter(L, 1.5)); hf = ndi.uniform_filter(hf, 3)
    bg = (b < 7.5) & (L > 76) & (hf < hf_max)
    # protection du coin d'ourlet (ourlet très clair, confondu avec le fond)
    prot = np.zeros_like(bg)
    prot[int(498 * scale):int(520 * scale), int(151 * scale):int(190 * scale)] = True
    m[y505:, :] &= ~(bg[y505:, :] & ~prot[y505:, :])
    ya, yb, xa, xb = int(380 * scale), int(506 * scale), int(400 * scale), int(470 * scale)
    m[ya:yb, xa:xb] &= ~bg[ya:yb, xa:xb]
    # anneau autour du buste
    dark = R.keep_large(L < 25, 0.01)
    dist = ndi.distance_transform_edt(~dark)
    cand = m & (dist <= radius_px) & (b < 7.5) & (L > 55)
    look = int(45 * scale)
    d = dark.astype(np.int32)
    cs = np.cumsum(d[::-1, :], axis=0)[::-1, :]
    cs = np.vstack([cs, np.zeros((1, cs.shape[1]), dtype=cs.dtype)])
    ys = np.arange(hs)
    below = cs[np.minimum(ys + 1, hs), :] - cs[np.minimum(ys + 1 + look, hs), :]
    m &= ~(cand & (below == 0))
    m = ndi.binary_fill_holes(m); m = R.keep_large(m, 0.00005)
    if E:
        m = ndi.binary_erosion(m, iterations=E)
    return m

rgb_full = np.asarray(im).astype(np.float32) / 255.0
for tag, radius, E in (("a", 12, 0), ("b", 12, 3), ("c", 12, 5)):
    m = build(radius, E)
    print(tag, "E", E, "mask", int(m.sum()))
    mask_img = Image.fromarray((m * 255).astype(np.uint8)).resize(im.size, Image.BICUBIC)
    alpha = np.clip(ndi.gaussian_filter(np.asarray(mask_img).astype(np.float32) / 255.0, 1.2), 0, 1)
    out = R.recolor(rgb_full, alpha, R.PALETTES["rouge"])
    img = Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8))
    f = img.width / 500.0
    img.crop((round(120*f), round(478*f), round(260*f), round(570*f))).resize((900, 592), Image.LANCZOS).save(R.SRC / "_work" / f"diag02p-{tag}-g.png")
    img.crop((round(320*f), round(470*f), round(470*f), round(570*f))).resize((900, 600), Image.LANCZOS).save(R.SRC / "_work" / f"diag02p-{tag}-d.png")
