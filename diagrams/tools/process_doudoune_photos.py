"""Photos doudoune — détourage du fond et recomposition sur blanc pur, format catalogue 4:5.

Sources : media/doudounes/*.jpg (photos fournies).
Sortie  : frontend-lebssa/public/images/products/doudounes/*.png
  - 01 : fond studio gris → retiré (gris neutre relié au bord), blancs/noirs conservés ;
  - 02 : vêtement blanc sur fond blanc pur → seul le fond relié au bord est blanchi ;
  - 03 : vêtement noir sur fond blanc → fond retiré ;
  - 04 : vêtement marine sur fond blanc → fond retiré.
Chaque image est centrée sur un canevas 4:5 blanc `#ffffff` (même cadre que `tshirts/`).

Usage : python diagrams/tools/process_doudoune_photos.py
"""

from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "media" / "doudounes"
OUT = ROOT.parent / "frontend-lebssa" / "public" / "images" / "products" / "doudounes"

WHITE = np.array([255.0, 255.0, 255.0])


def border_component(mask: np.ndarray) -> np.ndarray:
    """Composantes connexes de `mask` touchant le bord de l'image."""
    labels, _ = ndi.label(mask)
    edge = np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
    return np.isin(labels, edge[edge != 0])


def largest(mask: np.ndarray) -> np.ndarray:
    lab, n = ndi.label(mask)
    sizes = ndi.sum(np.ones_like(mask, np.float32), lab, index=np.arange(1, n + 1))
    return lab == 1 + int(np.argmax(sizes))


def cut(rgb: np.ndarray, bg_candidate: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Détoure le fond (composantes reliées au bord) et nettoie le liseré."""
    bg = border_component(bg_candidate)
    fg = ndi.binary_fill_holes(largest(~bg))
    a = ndi.gaussian_filter(fg.astype(np.float32), 0.7)

    # bord : remplace le mélange avec l'ancien fond par la couleur du vêtement juste à l'intérieur
    solid = a > 0.95
    if solid.any():
        idx = ndi.distance_transform_edt(~solid, return_distances=False, return_indices=True)
        near = rgb[idx[0], idx[1]]
        w = np.clip((0.95 - a) / 0.95, 0.0, 1.0)
        rgb = rgb * (1 - w[..., None]) + near * w[..., None]
    return rgb, a


def cut_noir_blanc(rgb: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Fond studio gris neutre (~170) ; les panneaux blancs du vêtement sont plus clairs."""
    L = rgb.mean(axis=2)
    sat = rgb.max(axis=2) - rgb.min(axis=2)
    return cut(rgb, (L > 90) & (L < 212) & (sat < 32))


def cut_white_bg(rgb: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Fond blanc pur relié au bord (les reflets blancs du vêtement restent internes)."""
    return cut(rgb, rgb.min(axis=2) >= 245)


def to_four_five(rgb: np.ndarray, a: np.ndarray) -> Image.Image:
    """Compose sur blanc et centre sur un canevas 4:5 blanc (aucun recadrage)."""
    out = rgb * a[..., None] + WHITE * (1 - a[..., None])
    h, w = out.shape[:2]
    target_w, target_h = (w, round(w * 5 / 4)) if w / h >= 4 / 5 else (round(h * 4 / 5), h)
    canvas = np.full((target_h, target_w, 3), WHITE, dtype=np.float64)
    y, x = (target_h - h) // 2, (target_w - w) // 2
    canvas[y : y + h, x : x + w] = out
    return Image.fromarray(np.clip(canvas + 0.5, 0, 255).astype(np.uint8), "RGB")


JOBS = [
    ("01-doudoune-noire-blanche", cut_noir_blanc),
    ("02-doudoune-blanche", cut_white_bg),
    ("03-doudoune-noire-fourrure", cut_white_bg),
    ("04-doudoune-marine", cut_white_bg),
]


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, fn in JOBS:
        rgb = np.asarray(Image.open(SRC / f"{name}.jpg").convert("RGB")).astype(np.float64)
        cut_rgb, a = fn(rgb)
        out = to_four_five(cut_rgb, a)
        out.save(OUT / f"{name}.png", optimize=True)
        print(f"{name}.png  {out.size[0]}x{out.size[1]}  cover={(a > 0.5).mean():.3f}")


if __name__ == "__main__":
    main()
