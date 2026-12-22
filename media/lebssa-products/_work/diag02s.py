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
sl = (slice(int(488*scale), int(520*scale)), slice(int(148*scale), int(190*scale)))
c1 = copy.deepcopy(cfg); c1.pop("halo_trim"); c1["erode"]=0
m1 = R.build_mask(rgb, c1); print("bg_trim seul:", int(m1[sl].sum()))

def halo_variant(radius, dark_L, prot, lookahead=45):
    hl = {"radius": radius, "dark_L": dark_L, "b_max": 7.5, "L_min": 55, "lookahead": lookahead, "protect": prot}
    return hl

for tag, hl in (
    ("dL35 prot(145,195,486,522)", halo_variant(40, 35, [{"x": (145, 195), "y": (486, 522)}])),
    ("dL38 prot(145,195,486,522)", halo_variant(40, 38, [{"x": (145, 195), "y": (486, 522)}])),
    ("dL35 r40 prot(148,195,486,520)+plus", halo_variant(40, 35, [{"x": (148, 195), "y": (486, 520)}], 60)),
):
    c = copy.deepcopy(cfg); c["halo_trim"] = hl; c["erode"] = 0
    m = R.build_mask(rgb, c)
    # boîte ourlet (488..520 x 148..190) : combien perdus par rapport à bg seul
    lost = m1 & ~m
    sub = lost[sl]
    print("%-38s mask %d  boîte %d (perdus %d)" % (tag, int(m.sum()), int(m[sl].sum()), int(sub.sum())))
    # zone liseré (x 148..163, y 518..552)
    sl2 = (slice(int(518*scale), int(552*scale)), slice(int(148*scale), int(163*scale)))
    print("   liseré restant:", int(m[sl2].sum()))
    # rendu rapide rouge du coin
    mask_img = Image.fromarray((m * 255).astype(np.uint8)).resize(im.size, Image.BICUBIC)
    alpha = np.clip(ndi.gaussian_filter(np.asarray(mask_img).astype(np.float32) / 255.0, 1.2), 0, 1)
    out = R.recolor(np.asarray(im).astype(np.float32) / 255.0, alpha, R.PALETTES["rouge"])
    img = Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8))
    f = img.width / 500.0
    fn = "diag02s-" + tag.split()[0].replace("prot", "p").replace("(", "").replace(")", "").replace(",", "_") + ".png"
    img.crop((round(120*f), round(478*f), round(260*f), round(570*f))).resize((900, 592), Image.LANCZOS).save(R.SRC / "_work" / fn)
    print("   ->", fn)
