"""Détourage local des 2 photos client (13-14) sans rembg : fond uni clair, composant vêtement."""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

WORK = Path(__file__).resolve().parent
OUT = WORK / "isnet"
SRC = Path(sys.argv[1])


def largest(mask: np.ndarray) -> np.ndarray:
    lab, n = ndi.label(mask)
    sizes = ndi.sum(np.ones_like(mask, np.float32), lab, index=np.arange(1, n + 1))
    return lab == 1 + int(np.argmax(sizes))


def cut_dark(path: Path):  # vêtement sombre sur fond gris clair + textes (composants séparés)
    a = np.asarray(Image.open(path).convert("RGB")).astype(np.float32)
    L = a.mean(2)
    keep = ndi.binary_fill_holes(largest(L < 170))
    return a, ndi.gaussian_filter(keep.astype(np.float32), 1.0)


def cut_white(path: Path):  # vêtement sur fond blanc pur joignant le bord
    a = np.asarray(Image.open(path).convert("RGB")).astype(np.float32)
    lab, _ = ndi.label(a.min(2) > 220)
    border = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    bg = np.isin(lab, border[border > 0])
    fg = ndi.binary_fill_holes(largest(~bg))
    return a, ndi.gaussian_filter(fg.astype(np.float32), 1.0)


OUT.mkdir(exist_ok=True)
for name, fn, src in (("cut-13.png", cut_dark, "1.jpg"), ("cut-14.png", cut_white, "2.jpg")):
    a, al = fn(SRC / src)
    rgba = np.dstack([a, al * 255]).clip(0, 255).astype(np.uint8)
    Image.fromarray(rgba, "RGBA").save(OUT / name)
    ys, xs = np.where(al > 0.5)
    print(name, (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())), "cover %.3f" % float((al > 0.5).mean()))
