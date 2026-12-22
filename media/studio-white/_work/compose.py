"""Pose les détourages sur fond blanc avec ombre studio (doit rester fidèle au « shooting »)."""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

W, H = 1600, 2000          # 4:5, format des cartes produit
BOX_W, BOX_H, TOP = 1360, 1680, 80
SHADOW_RGB = np.array([26, 26, 26], np.float32)


def clean_cut(path: Path) -> tuple[np.ndarray, np.ndarray]:
    im = np.asarray(Image.open(path).convert("RGBA"))
    rgb = im[..., :3].astype(np.float32)
    a = im[..., 3].astype(np.float32) / 255.0

    # poussières / morceaux détachés (reflet de crochet, feuille, etc.)
    lab, n = ndi.label(a > 0.5)
    if n > 1:
        sizes = ndi.sum(np.ones_like(a), lab, index=np.arange(1, n + 1))
        keep = np.zeros(n + 1, bool)
        keep[1:] = sizes >= max(64.0, sizes.max() * 0.004)
        a = a * keep[lab]

    # couleur des bords : remplace le mélange avec l'ancien fond par la couleur du
    # vêtement juste à l'intérieur (supprime liseré gris/beige sur le blanc)
    solid = a > 0.92
    if solid.any():
        idx = ndi.distance_transform_edt(~solid, return_distances=False, return_indices=True)
        near = rgb[idx[0], idx[1]]
        w = np.clip((0.92 - a) / 0.92, 0.0, 1.0)
        rgb = rgb * (1 - w[..., None]) + near * w[..., None]

    a[a < 0.02] = 0.0
    return rgb, a


def place(rgb: np.ndarray, a: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    ys, xs = np.where(a > 0.02)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    rgb, a = rgb[y0:y1, x0:x1], a[y0:y1, x0:x1]
    h, w = a.shape
    s = min(BOX_W / w, BOX_H / h)
    nw, nh = round(w * s), round(h * s)

    rgba = np.dstack([rgb, a * 255.0]).astype(np.uint8)
    res = np.asarray(Image.fromarray(rgba, "RGBA").resize((nw, nh), Image.Resampling.LANCZOS))
    r, al = res[..., :3].astype(np.float32), res[..., 3].astype(np.float32) / 255.0

    canvas_rgb = np.zeros((H, W, 3), np.float32)
    canvas_a = np.zeros((H, W), np.float32)
    oy = TOP + (BOX_H - nh) // 2
    ox = (W - nw) // 2
    canvas_rgb[oy:oy + nh, ox:ox + nw] = r
    canvas_a[oy:oy + nh, ox:ox + nw] = al
    return canvas_rgb, canvas_a


def shadows(a: np.ndarray) -> np.ndarray:
    ys, xs = np.where(a > 0.5)
    y_bot, x_l, x_r = ys.max(), xs.min(), xs.max()
    h = y_bot - ys.min() + 1
    w = x_r - x_l + 1

    # ombre portée douce de la silhouette (lumière haut-gauche)
    drop = ndi.gaussian_filter(ndi.shift(a, (26, 14), order=1, mode="constant"), 28)
    drop = 0.15 * drop

    # ombre ambiante au sol, large ellipse sous la pièce
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    cx = float((xs[ys >= y_bot - max(8, int(h * 0.03))]).mean())
    cy = y_bot + 16.0
    rxx, ryy = w * 0.46, 66.0
    amb = np.exp(-(((xx - cx) / rxx) ** 2 + ((yy - cy) / ryy) ** 2) * 1.8)
    amb = ndi.gaussian_filter(amb, 22)
    amb = 0.18 * amb / max(amb.max(), 1e-6)

    # ombre de contact : bande basse de la silhouette (ourlets, semelles) décalée sous la pièce
    band_h = int(np.clip(h * 0.045, 20, 64))
    band = np.zeros_like(a)
    band[y_bot - band_h:y_bot + 1] = a[y_bot - band_h:y_bot + 1]
    band = ndi.shift(band, (10, 0), order=1, mode="constant")
    contact = ndi.gaussian_filter(band, (16, 20))
    contact = 0.50 * contact / max(contact.max(), 1e-6)

    d = 1.0 - (1 - drop) * (1 - amb) * (1 - contact)
    return d


def compose(cut_path: Path, out_path: Path) -> None:
    rgb, a = clean_cut(cut_path)
    fg, al = place(rgb, a)
    d = shadows(al)[..., None]
    out = (255.0 * (1 - d) + SHADOW_RGB * d) * (1 - al[..., None]) + fg * al[..., None]
    Image.fromarray(np.clip(out + 0.5, 0, 255).astype(np.uint8), "RGB").save(out_path, optimize=True)


WORK = Path(__file__).resolve().parent
OUT = WORK.parent

# Détourage choisi par photo : birefnet retire le t-shirt sous la veste (02) et
# détoure plus finement les looks (10-12) ; isnet garde les doublures intactes ailleurs.
MATTE = {2: "birefnet", 10: "birefnet", 11: "birefnet", 12: "birefnet"}
NAMES = {
    1: "01-veste-bomber-noire",
    2: "02-veste-bomber-marine",
    3: "03-veste-bomber-ecrue",
    4: "04-sweat-demi-zip-marine",
    5: "05-sweat-demi-zip-noir",
    6: "06-sweat-demi-zip-marron",
    7: "07-jean-droit-delave",
    8: "08-jean-indigo",
    9: "09-hoodie-zippe-noir",
    10: "10-look-homme-hoodie-noir",
    11: "11-look-femme-hoodie-gris",
    12: "12-look-homme-surchemise-grise",
    13: "13-veste-zippee-marine",
    14: "14-veste-velours-cotele-noire",
}


def main() -> None:
    only = {int(x) for x in sys.argv[1:]}
    for n, name in NAMES.items():
        if only and n not in only:
            continue
        cut = WORK / MATTE.get(n, "isnet") / f"cut-{n:02d}.png"
        compose(cut, OUT / f"{name}.png")
        print("ok", n, name, flush=True)


if __name__ == "__main__":
    main()
