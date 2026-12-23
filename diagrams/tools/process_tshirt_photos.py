"""Photos produits t-shirt — fond blanc pur, format catalogue 4:5.

Sources : media/tshirts-white/*.jpg (photos fournies).
Sortie  : frontend-lebssa/public/images/products/tshirts/*.png
  - 01-tshirt-noir.jpg  : fond déjà blanc → nettoyé en blanc pur (#ffffff) ;
  - 02-tshirt-ecru.jpg  : fond gris neutre → détouré (alpha dérivé de la saturation) puis
                          composé sur blanc ; l'ombre portée devient une ombre douce ;
  - 03-polo-gris.jpg    : fond déjà blanc → nettoyé en blanc pur (#ffffff).
Chaque image est centrée sur un canevas 4:5 blanc (même cadre que `coloris/`).

Usage : python diagrams/tools/process_tshirt_photos.py
"""

from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "media" / "tshirts-white"
OUT = ROOT.parent / "frontend-lebssa" / "public" / "images" / "products" / "tshirts"

JOBS = ["01-tshirt-noir", "02-tshirt-ecru", "03-polo-gris"]
WHITE = np.array([255.0, 255.0, 255.0])


def border_component(mask: np.ndarray) -> np.ndarray:
    """Composantes connexes de `mask` touchant le bord de l'image."""
    labels, _ = ndi.label(mask)
    edge = np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
    return np.isin(labels, edge[edge != 0])


def white_bg_cleanup(rgb: np.ndarray, threshold: float = 236.0) -> np.ndarray:
    """Fond blanc : tout pixel quasi blanc relié au bord devient blanc pur."""
    lum = rgb.mean(axis=2)
    bg = border_component(lum >= threshold)
    out = rgb.copy()
    out[bg] = WHITE
    return out


def gray_bg_cutout(rgb: np.ndarray) -> np.ndarray:
    """Fond gris neutre : alpha par saturation, composition linéaire sur blanc.

    out = P + (1 - alpha) * (blanc - fond). Le fond gris (~(145, 143, 139), saturation ~6)
    donne alpha = 0 → blanc pur ; le vêtement beige (saturation ~55) donne alpha = 1 →
    couleur d'origine ; l'ombre portée (gris sombre, faible saturation) est éclaircie en
    ombre douce. L'étiquette intérieure (blanche, non reliée au bord) n'est pas touchée.
    """
    chroma = rgb.max(axis=2) - rgb.min(axis=2)
    bg_core = border_component(chroma <= 16.0)
    bg_mean = rgb[bg_core].mean(axis=0)

    alpha = np.clip((chroma - 16.0) / 30.0, 0.0, 1.0)
    alpha[bg_core] = 0.0
    band = ndi.binary_dilation(bg_core, iterations=2) & ~bg_core
    weight = np.where(bg_core | band, 1.0 - alpha, 0.0)[..., None]

    out = rgb + weight * (WHITE - bg_mean)
    return np.clip(out, 0.0, 255.0)


def to_four_five(img: np.ndarray) -> Image.Image:
    """Centre l'image sur un canevas 4:5 blanc (aucun recadrage)."""
    h, w = img.shape[:2]
    target_w, target_h = (w, round(w * 5 / 4)) if w / h >= 4 / 5 else (round(h * 4 / 5), h)
    canvas = np.full((target_h, target_w, 3), WHITE, dtype=np.uint8)
    y, x = (target_h - h) // 2, (target_w - w) // 2
    canvas[y : y + h, x : x + w] = np.round(img).astype(np.uint8)
    return Image.fromarray(canvas, "RGB")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name in JOBS:
        rgb = np.asarray(Image.open(SRC / f"{name}.jpg").convert("RGB")).astype(np.float64)
        if name.startswith("02-"):
            cleaned = gray_bg_cutout(rgb)
        else:
            cleaned = white_bg_cleanup(rgb)
        out = to_four_five(cleaned)
        out.save(OUT / f"{name}.png", optimize=True)
        print(f"{name}.png  {out.size[0]}x{out.size[1]}  →  {OUT / (name + '.png')}")


if __name__ == "__main__":
    main()
