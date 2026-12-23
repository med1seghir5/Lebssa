"""Déclinaisons coloris (noir, rouge, bleu) des photos produits Lebssa.

Recolore localement les 7 visuels Higgsfield de `media/lebssa-products/` (aucun appel réseau,
aucun crédit Higgsfield) :
  - segmentation du vêtement (texture pour les pièces écru, teinte pour la veste en jean) ;
  - mapping de luminance sur une palette 3 arrêts (ombre / médium / lumière) ;
  - zones « blanches » optionnelles (baskets : semelle et lacets, palette neutre blanche) ;
  - fond, mannequin, col sherpa et ombres portées conservés.

Usage : python tools/recolor_product_variants.py
Sortie : media/lebssa-products/coloris/*.png (4:5, mêmes dimensions que les sources).
"""

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from collections import deque

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "media" / "lebssa-products"
OUT = SRC / "coloris"

WORK_WIDTH = 1000  # largeur de travail pour les masques (les sources font 1817 px)

# Coordonnées de cadrage exprimées sur une largeur de référence de 500 px (× WORK_WIDTH/500).
REF_WIDTH = 500

# kind "texture" : masque par énergie de texture (std locale de L) sur les pièces écru.
# kind "denim"   : masque par teinte (bleu du denim) — le col sherpa et les boutons restent intacts.
CONFIGS = {
    "01-sweat-ecru-sans-mannequin.png": {"kind": "texture", "thr": 1.3, "ymax": 545, "xmin": 55, "xmax": 445},
    "02-sweat-ecru-avec-mannequin.png": {
        "kind": "texture",
        "thr": 1.3,
        "ymax": 566,
        "xmin": 85,
        "xmax": 460,
        "dark_L": 25,
        # Bas de photo : sous y=505, seuls le vêtement clair et la manche droite subsistent ;
        # le buste sombre et son ombre sont éliminés.
        "bottom_trim": {"ymin": 505, "L_min": 40},
        # Fond piégé dans le masque (bas de photo + débord sur le fond à droite de la manche
        # droite) : pixels neutres, clairs et sans texture fine ; coin d'ourlet protégé.
        "bg_trim": {
            "ymin": 505,
            "b_max": 7.5,
            "L_min": 76,
            "hf_max": 0.42,
            "protect": [{"x": (148, 195), "y": (486, 514)}],
            "extra": [{"x": (400, 470), "y": (380, 506)}],
        },
        # Liseré de fond au contact du buste sombre (débord de la fenêtre de texture) ;
        # l'ourlet posé sur le buste (sombre en dessous dans la même colonne) est épargné.
        "halo_trim": {
            "radius": 40,
            "dark_L": 35,
            "b_max": 7.5,
            "L_min": 55,
            "lookahead": 60,
            "protect": [{"x": (148, 195), "y": (486, 514)}],
        },
        # Cou du mannequin et rebord lisse du buste au-dessus : toujours neutres (copiés du
        # coloris noir, comme le buste), quelle que soit la teinte du sweat.
        "neutral": {"neck_seed": [248, 124], "rim_seed": [248, 79]},
    },
    "03-veste-jean-indigo-sans-mannequin.png": {"kind": "denim"},
    "04-veste-jean-indigo-avec-mannequin.png": {"kind": "denim"},
    "05-tshirt-ecru-sans-mannequin.png": {
        "kind": "texture",
        "thr": 1.3,
        "ymax": 515,
        "xmin": 45,
        "xmax": 455,
        "rowdiff": (4, 3),
        "opening": 2,
        "mirror_cx": 250.5,
        "mirror_ysplit": 318,
    },
    "06-tshirt-ecru-avec-mannequin.png": {
        "kind": "texture",
        "thr": 1.3,
        "ymax": 465,
        "xmin": 105,
        "xmax": 415,
        "dark_L": 25,
        # Cou du mannequin : retrait des parties éclairées du cou (L 25-50) et du liseré de
        # fond au-dessus du col ; le col et les épaules du t-shirt (clairs) sont épargnés.
        "dark_trim": [{"x": (205, 296), "y": (55, 140), "L_max": 58}],
        "halo_trim": {
            "radius": 40,
            "dark_L": 42,
            "b_max": 7.5,
            "L_min": 55,
            "lookahead": 40,
            "above": True,
            "y_max": 118,
        },
    },
    "07-baskets-ecru-packshot.png": {
        "kind": "texture",
        "thr": 2.0,
        "ymin": 200,
        # Jusqu'au bas de la semelle extérieure (la semelle inférieure, vue de dessous, fait
        # partie de la chaussure : elle est recolorée comme le reste, plus de liseré écru).
        "ymax": 458,
        "xmin": 52,
        "xmax": 446,
        # Bout en caoutchouc blanc (lisse, légèrement chaud) manqué par le seuil de texture.
        "include": [{"box": (366, 447, 296, 372), "b_min": 4.4, "L_min": 70}],
        "box_trim": [
            # Jour entre l'avant de la chaussée du dessous et la chaussure du dessus : fond pur.
            {"x": (366, 372), "y": (396, 452)},
            # Flanc droit de la chaussure du dessus : le fond y est presque aussi clair que la
            # toile ; on retire les pixels neutres (b faible) pour un bord net, la toile crème
            # (b > 6) et son liseré d'anti-crénelage restent intacts.
            {"x": (436, 448), "y": (338, 400), "b_max": 4.8},
        ],
        # Contour bas des deux chaussures (semelle inférieure comprise), relevé colonne par
        # colonne : sous cette ligne, le masque déborde sur l'ombre portée et le fond.
        "curve_trim": [
            {
                "margin": 0.45,
                "points": [
                    [52, 318], [56, 326], [60, 333], [65, 347], [70, 352], [75, 355.5],
                    [80, 358.5], [90, 364.5], [100, 369.5], [110, 374.5], [120, 379],
                    [130, 384.5], [140, 390], [150, 396.5], [160, 404], [170, 411.5],
                    [180, 418], [190, 424], [200, 429.5], [210, 433.5], [220, 436],
                    [230, 439.5], [240, 442], [250, 444.5], [260, 446.5], [270, 448],
                    [280, 449], [290, 450], [300, 450.5], [310, 450.7], [320, 450.5],
                    [330, 449], [340, 447], [350, 443], [355, 440.8], [358, 438.5],
                    [360, 436.8], [361, 435.3], [362, 434.3], [363, 433.2], [364, 427.5],
                    [365, 421.5], [365.9, 415], [371, 396.7], [380, 396.5], [390, 397],
                    [400, 397.5], [410, 396.5], [420, 394.5], [430, 390.5], [436, 386.5],
                    [440, 382.5], [443, 376], [445, 368], [446, 360],
                ],
            }
        ],
        # Zones rendues en blanc (palette neutre) au lieu du coloris : la semelle des deux
        # chaussures (bande foxing + terrain diamanté + semelle inférieure) et la zone de
        # laçage (lacets, nœuds, œillets, languette entre les lacets). Polygones en
        # coordonnées de référence 500 px, découpés sur le masque du vêtement.
        "white": {
            "palette": ["#908c86", "#dbd9d3", "#ffffff"],
            "polygons": [
                # Semelle chaussure avant : bord haut du caoutchouc, puis contour bas.
                [
                    [62, 310], [66, 313], [70, 317], [75, 321], [80, 324], [90, 330],
                    [100, 335], [110, 339], [120, 344], [130, 349], [140, 354], [150, 359],
                    [160, 364], [170, 369], [180, 374], [190, 379], [200, 384], [210, 388],
                    [220, 392], [230, 397], [240, 401], [250, 405], [260, 409], [270, 412],
                    [280, 413], [300, 413.5], [320, 412], [335, 409], [345, 405], [350, 401],
                    [354, 396], [357, 392], [358, 390], [360.5, 396], [361.5, 400],
                    [362.5, 402], [363.5, 405], [364.5, 410], [365, 413], [365.9, 415],
                    [365, 421.5], [364, 427.5], [363, 433.2], [362, 434.3], [361, 435.3],
                    [360, 436.8], [358, 438.5], [355, 440.8], [350, 443], [340, 447],
                    [330, 449], [320, 450.5], [310, 450.7], [300, 450.5], [290, 450],
                    [280, 449], [270, 448], [260, 446.5], [250, 444.5], [240, 442],
                    [230, 439.5], [220, 436], [210, 433.5], [200, 429.5], [190, 424],
                    [180, 418], [170, 411.5], [160, 404], [150, 396.5], [140, 390],
                    [130, 384.5], [120, 379], [110, 374.5], [100, 369.5], [90, 364.5],
                    [80, 358.5], [75, 355.5], [70, 352], [65, 347], [60, 333], [56, 326],
                    [52, 318],
                ],
                # Semelle chaussure arrière : couture toile/caoutchouc, contour bas, puis
                # bord de la chaussure avant qui la masque à gauche.
                [
                    [262, 330], [266, 332], [270, 333.5], [276, 336], [284, 339.3],
                    [290, 341], [300, 345], [310, 349], [320, 352], [330, 355], [340, 357],
                    [350, 359], [360, 360.2], [370, 360.8], [380, 361.2], [390, 361.2],
                    [400, 361], [410, 360.4], [420, 359.2], [428, 356.8], [434, 353.5],
                    [438, 350.5], [440.5, 347], [441.5, 352], [442, 358], [442.5, 364],
                    [442.5, 370], [441.5, 375], [440, 382.5], [436, 386.5], [430, 390.5],
                    [420, 394.5], [410, 396.5], [400, 397.5], [390, 397], [380, 396.5],
                    [371, 396.7], [365, 396.3], [356, 394.5], [352, 391], [348, 387.5],
                    [343, 383.5], [337, 379.5], [330, 375.5], [324, 370], [320, 365],
                    [314, 360], [308, 356.5], [300, 353], [290, 348.5], [280, 344],
                    [272, 339.5], [266, 335], [262, 331.5],
                ],
                # Laçage chaussure avant : nœud, boucles, pans qui pendent et croisements.
                [
                    [196, 262], [206, 258], [220, 257], [232, 260], [242, 266], [249, 274],
                    [251, 283], [249, 290], [255, 296], [262, 303], [270, 313], [283, 327],
                    [296, 341], [309, 355], [322, 367], [333, 375], [339, 380], [335, 386],
                    [324, 381], [311, 373], [298, 365], [289, 358], [284, 362], [282, 374],
                    [275, 383], [266, 384], [260, 376], [258, 364], [250, 356], [240, 346],
                    [228, 330], [216, 314], [208, 307], [202, 318], [198, 342], [194, 358],
                    [184, 357], [181, 342], [182, 326], [172, 325], [160, 320], [151, 310],
                    [152, 298], [158, 288], [167, 280], [177, 272], [186, 266],
                ],
                # Laçage chaussure arrière : nœud, boucle gauche, pan avec embout et croisements.
                [
                    [258, 236], [268, 234], [280, 234], [294, 236], [309, 241], [322, 247],
                    [334, 255], [348, 265], [362, 277], [376, 291], [390, 305], [404, 318],
                    [416, 328], [421, 334], [421, 339], [410, 338], [396, 336], [380, 334],
                    [365, 334], [356, 341], [348, 342], [338, 341], [327, 333], [315, 324],
                    [302, 315], [290, 307], [287, 310], [286, 326], [280, 329], [275, 325],
                    [275, 303], [270, 298], [262, 294], [254, 292], [247, 284], [245, 270],
                    [247, 254], [252, 243],
                ],
            ],
        },
    },
}

PALETTES = {
    "noir": ["#0b0b0d", "#202024", "#56565e"],
    "rouge": ["#4d0c0f", "#b02328", "#ec6a5f"],
    "bleu": ["#0a2247", "#2a58a8", "#8db4e6"],
}

# Nom du fichier de sortie : la couleur d'origine est remplacée par le coloris.
SOURCE_TOKENS = {
    "01-sweat-ecru-sans-mannequin.png": ("01-sweat-{color}-sans-mannequin.png"),
    "02-sweat-ecru-avec-mannequin.png": ("02-sweat-{color}-avec-mannequin.png"),
    "03-veste-jean-indigo-sans-mannequin.png": ("03-veste-jean-{color}-sans-mannequin.png"),
    "04-veste-jean-indigo-avec-mannequin.png": ("04-veste-jean-{color}-avec-mannequin.png"),
    "05-tshirt-ecru-sans-mannequin.png": ("05-tshirt-{color}-sans-mannequin.png"),
    "06-tshirt-ecru-avec-mannequin.png": ("06-tshirt-{color}-avec-mannequin.png"),
    "07-baskets-ecru-packshot.png": ("07-baskets-{color}-packshot-semelle-blanche.png"),
}


def to_lab(rgb: np.ndarray) -> np.ndarray:
    """sRGB [0,1] → CIE Lab (D65)."""
    lin = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    m = np.array(
        [
            [0.4124564, 0.3575761, 0.1804375],
            [0.2126729, 0.7151522, 0.0721750],
            [0.0193339, 0.1191920, 0.9503041],
        ]
    )
    xyz = lin @ m.T / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack(
        [116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])],
        axis=-1,
    )


def rgb_to_hsv(rgb: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    mx = rgb.max(-1)
    mn = rgb.min(-1)
    df = mx - mn
    h = np.zeros_like(mx)
    m = df > 1e-6
    rm = (mx == r) & m
    gm = (mx == g) & m & ~rm
    bm = m & ~rm & ~gm
    h[rm] = ((g - b)[rm] / df[rm]) % 6
    h[gm] = ((b - r)[gm] / df[gm]) + 2
    h[bm] = ((r - g)[bm] / df[bm]) + 4
    h = h / 6.0
    s = np.where(mx > 1e-6, df / np.maximum(mx, 1e-6), 0.0)
    return h, s, mx


def keep_large(mask: np.ndarray, min_frac: float = 0.01) -> np.ndarray:
    labels, n = ndi.label(mask)
    if n == 0:
        return mask
    sizes = ndi.sum(mask, labels, range(1, n + 1))
    keep = [i + 1 for i, size in enumerate(sizes) if size > min_frac * mask.size]
    return np.isin(labels, keep)


def build_mask(rgb_small: np.ndarray, cfg: dict) -> np.ndarray:
    """Masque vêtement (bool) à la résolution de travail (WORK_WIDTH)."""
    h, w, _ = rgb_small.shape
    scale = w / REF_WIDTH
    lab = to_lab(rgb_small)
    lightness = lab[..., 0]

    if cfg["kind"] == "denim":
        hue, sat, val = rgb_to_hsv(rgb_small)
        mask = (hue > 0.50) & (hue < 0.75) & (sat > 0.2) & (val < 0.8)
        mask = ndi.binary_opening(mask, iterations=4)
        # Les panneaux de denim (manches, poignets, bas) sont séparés par les coutures :
        # on garde aussi les petits composants (0,1 %) pour ne pas laisser de denim d'origine.
        mask = keep_large(mask, 0.001)
        mask = ndi.binary_closing(mask, iterations=8)
        mask = ndi.binary_fill_holes(mask)
        return mask

    # kind == "texture" : std locale de la luminance
    window = 17 if scale > 1.5 else 9
    mean = ndi.uniform_filter(lightness, window)
    mean_sq = ndi.uniform_filter(lightness * lightness, window)
    std = np.sqrt(np.maximum(mean_sq - mean * mean, 0))
    mask = std > cfg["thr"]

    # Signal complémentaire (pièces écru très peu contrastées) : écart à la couleur
    # de fond estimée sur les marges gauche / droite de chaque ligne.
    if "rowdiff" in cfg:
        thr_dl, thr_db = cfg["rowdiff"]
        margin_w = max(8, int(12 * scale))
        margins = np.concatenate([lab[:, :margin_w, :], lab[:, -margin_w:, :]], axis=1)
        row_bg = np.median(margins, axis=1)
        d_l = np.abs(lightness - row_bg[:, 0][:, None])
        d_b = np.abs(lab[..., 2] - row_bg[:, 2][:, None])
        mask = mask | (d_l > thr_dl) | (d_b > thr_db)

    if "opening" in cfg:
        mask = ndi.binary_opening(mask, iterations=int(round(cfg["opening"] * scale)))
    mask = keep_large(mask, 0.01)
    mask = ndi.binary_closing(mask, iterations=int(round(3 * scale)))
    mask = ndi.binary_fill_holes(mask)

    if "ymin" in cfg:
        mask[: int(cfg["ymin"] * scale), :] = False
    if "ymax" in cfg:
        mask[int(cfg["ymax"] * scale) :, :] = False
    if "xmin" in cfg:
        mask[:, : int(cfg["xmin"] * scale)] = False
    if "xmax" in cfg:
        mask[:, int(cfg["xmax"] * scale) :] = False

    dark_l = cfg.get("dark_L")
    if dark_l is not None:
        mask &= lightness > dark_l

    # Ajouts ciblés : parties du vêtement manquées par le masque (ex. bout en caoutchouc
    # blanc d'une basket, trop lisse et trop clair).
    for inc in cfg.get("include", []):
        xa, xb = (int(v * scale) for v in inc["box"][:2])
        ya, yb = (int(v * scale) for v in inc["box"][2:])
        add = (lightness[ya:yb, xa:xb] > inc["L_min"]) & (lab[ya:yb, xa:xb, 2] > inc["b_min"])
        mask[ya:yb, xa:xb] |= add

    # Coupes ciblées : zones où le masque déborde sur l'ombre portée ou le fond
    # (conditions de texture / couleur optionnelles, sinon coupe franche).
    for cut in cfg.get("box_trim", []):
        xa, xb = (int(v * scale) for v in cut["x"])
        ya, yb = (int(v * scale) for v in cut["y"])
        cond = np.ones((yb - ya, xb - xa), dtype=bool)
        if "hf_max" in cut:
            hf = np.abs(lightness - ndi.gaussian_filter(lightness, 1.5))
            hf = ndi.uniform_filter(hf, 3)
            cond &= hf[ya:yb, xa:xb] < cut["hf_max"]
        if "L_min" in cut:
            cond &= lightness[ya:yb, xa:xb] > cut["L_min"]
        if "L_max" in cut:
            cond &= lightness[ya:yb, xa:xb] < cut["L_max"]
        if "b_min" in cut:
            cond &= lab[ya:yb, xa:xb, 2] > cut["b_min"]
        if "b_max" in cut:
            cond &= lab[ya:yb, xa:xb, 2] < cut["b_max"]
        mask[ya:yb, xa:xb] &= ~cond

    # Coupe sous une courbe (x, y) exprimée en coordonnées de référence : retire le masque
    # sous la ligne (ex. ombre portée sous la courbe d'une semelle).
    for c in cfg.get("curve_trim", []):
        pts = np.array(c["points"], dtype=np.float32)
        for x_col in range(int(pts[0, 0] * scale), int(pts[-1, 0] * scale) + 1):
            y_line = float(np.interp(x_col / scale, pts[:, 0], pts[:, 1])) + c.get("margin", 0.0)
            mask[min(h, int(y_line * scale)) :, x_col] = False

    # Retrait ciblé des pixels sombres (ex. cou du mannequin là où il est éclairé, L 25-50).
    for t in cfg.get("dark_trim", []):
        xa, xb = (int(v * scale) for v in t["x"])
        ya, yb = (int(v * scale) for v in t["y"])
        mask[ya:yb, xa:xb] &= ~(lightness[ya:yb, xa:xb] < t["L_max"])

    # Bas de photo : retire l'ombre portée (peu colorée) et les fuites sur le mannequin (très sombres).
    if "bottom_trim" in cfg:
        trim = cfg["bottom_trim"]
        y0 = int(trim["ymin"] * scale)
        keep = lightness[y0:, :] >= trim["L_min"]
        if "b_min" in trim:
            keep &= lab[y0:, :, 2] > trim["b_min"]
        mask[y0:, :] &= keep

    # Fond (partie basse ou zones ciblées) piégé dans le masque : la fenêtre de texture
    # déborde sur le fond écru clair et lisse. On retire ces pixels de fond repérés par
    # leur couleur neutre/clair et leur absence de texture fine, sauf dans les zones
    # protégées (ourlet très clair, confondu avec le fond).
    if "bg_trim" in cfg:
        bt = cfg["bg_trim"]
        hf = np.abs(lightness - ndi.gaussian_filter(lightness, 1.5))
        hf = ndi.uniform_filter(hf, 3)
        bg_hf = (lab[..., 2] < bt["b_max"]) & (lightness > bt["L_min"]) & (hf < bt["hf_max"])
        bg_flat = (lab[..., 2] < bt["b_max"]) & (lightness > bt["L_min"])
        cut = np.zeros_like(bg_hf)
        cut[int(bt["ymin"] * scale) :, :] = bg_hf[int(bt["ymin"] * scale) :, :]
        # Zones ciblées : le fond y est retiré sans condition de texture (le bord du vêtement
        # rend la texture fine élevée juste à côté de la pièce).
        for box in bt.get("extra", []):
            xa, xb = (int(v * scale) for v in box["x"])
            ya, yb = (int(v * scale) for v in box["y"])
            cut[ya:yb, xa:xb] = bg_flat[ya:yb, xa:xb]
        for box in bt.get("protect", []):
            xa, xb = (int(v * scale) for v in box["x"])
            ya, yb = (int(v * scale) for v in box["y"])
            cut[ya:yb, xa:xb] = False
        mask &= ~cut

    # Liseré de fond collé à une masse sombre (buste du mannequin) : la fenêtre de texture
    # déborde de quelques pixels ; on retire les pixels clairs neutres au contact du buste,
    # sauf ceux qui surplombent la masse sombre (ourlet posé sur le buste).
    if "halo_trim" in cfg:
        hl = cfg["halo_trim"]
        dark = keep_large(lightness < hl["dark_L"], 0.01)
        dist = ndi.distance_transform_edt(~dark)
        cand = (
            mask
            & (dist <= hl["radius"])
            & (lab[..., 2] < hl["b_max"])
            & (lightness > hl["L_min"])
        )
        look = int(hl["lookahead"] * scale)
        d = dark.astype(np.int32)
        cs = np.cumsum(d[::-1, :], axis=0)[::-1, :]
        cs = np.vstack([cs, np.zeros((1, cs.shape[1]), dtype=cs.dtype)])
        ys = np.arange(h)
        if hl.get("above"):
            # variante « masse sombre en dessous » (ex. cou du mannequin) : on retire les
            # pixels de fond qui n'ont pas la masse sombre au-dessus d'eux.
            near = cs[np.maximum(ys - look, 0), :] - cs[ys, :]
            cand &= near == 0
        else:
            below = cs[np.minimum(ys + 1, h), :] - cs[np.minimum(ys + 1 + look, h), :]
            cand &= below == 0
        if "y_max" in hl:
            cand[int(hl["y_max"] * scale) :, :] = False
        for box in hl.get("protect", []):
            xa, xb = (int(v * scale) for v in box["x"])
            ya, yb = (int(v * scale) for v in box["y"])
            cand[ya:yb, xa:xb] = False
        mask &= ~cand

    # Réparation par symétrie : le côté gauche du t-shirt, surexposé, se confond avec le
    # fond ; on recopie le bord droit (fiable) autour de l'axe du vêtement.
    if "mirror_cx" in cfg:
        axis = cfg["mirror_cx"] * scale
        start = int(cfg["mirror_ysplit"] * scale)
        end = min(h, int(cfg["ymax"] * scale))
        max_width = int(cfg.get("mirror_max_width", 300) * scale)
        prev_right: int | None = None
        for y in range(start, end):
            cols = np.flatnonzero(mask[y])
            if cols.size == 0:
                continue
            right = cols[-1]
            if right - cols[0] > max_width:
                # ligne élargie par une bande d'ombre sous l'ourlet : on garde la largeur
                # du vêtement mesurée sur la ligne précédente.
                if prev_right is None:
                    mask[y, :] = False
                    continue
                right = prev_right
            else:
                prev_right = right
            left = max(0, int(round(2 * axis - right)))
            mask[y, :] = False
            mask[y, left : right + 1] = True
        mask = ndi.binary_closing(mask, iterations=3)
        mask = ndi.binary_fill_holes(mask)

    # Après les trims : rebouche les trous internes, retire les micro-résidus isolés,
    # puis amincit légèrement le bord (débord résiduel de la fenêtre de texture).
    if any(k in cfg for k in ("bottom_trim", "bg_trim", "halo_trim", "box_trim", "curve_trim", "include")):
        if "include" in cfg:
            mask = ndi.binary_closing(mask, iterations=2)
        mask = ndi.binary_fill_holes(mask)
        mask = keep_large(mask, 0.00005)
        if cfg.get("erode"):
            mask = ndi.binary_erosion(mask, iterations=cfg["erode"])
    return mask


def build_white_mask(rgb_small: np.ndarray, mask: np.ndarray, cfg: dict) -> np.ndarray | None:
    """Zones rendues en blanc (bool) à la résolution de travail, restreintes au masque vêtement."""
    white = cfg.get("white")
    if not white:
        return None
    h, w, _ = rgb_small.shape
    scale = w / REF_WIDTH
    canvas = Image.new("L", (w, h), 0)
    draw = ImageDraw.Draw(canvas)
    for poly in white["polygons"]:
        draw.polygon([(x * scale, y * scale) for x, y in poly], fill=255)
    return (np.asarray(canvas) > 127) & mask


def hex_to_rgb(value: str) -> np.ndarray:
    value = value.lstrip("#")
    return np.array([int(value[i : i + 2], 16) for i in (0, 2, 4)], dtype=np.float32) / 255.0


def recolor(rgb_full: np.ndarray, alpha: np.ndarray, palette: list[str]) -> np.ndarray:
    """Mappe la luminance du vêtement sur une palette 3 arrêts, puis compose avec l'original."""
    lum = 0.2126 * rgb_full[..., 0] + 0.7152 * rgb_full[..., 1] + 0.0722 * rgb_full[..., 2]
    inside = alpha > 0.5
    low, high = np.percentile(lum[inside], [3, 97])
    t = np.clip((lum - low) / (high - low + 1e-6), 0.0, 1.0)
    t = ndi.gaussian_filter(t, 1.2)  # lisse les micro-reflets de bord (anti-crénelage)

    stops = [hex_to_rgb(c) for c in palette]
    target = np.empty_like(rgb_full)

    shade = t < 0.5
    u = (t / 0.5)[..., None]
    target[shade] = stops[0] * (1 - u[shade]) + stops[1] * u[shade]
    u = ((t - 0.5) / 0.5)[..., None]
    target[~shade] = stops[1] * (1 - u[~shade]) + stops[2] * u[~shade]

    a = alpha[..., None]
    return rgb_full * (1 - a) + target * a


def neutral_keep_mask(noir: np.ndarray, cfg: dict) -> np.ndarray:
    """Masque (bool) du cou du mannequin et de la bande lisse du buste au-dessus.

    Repéré sur le rendu `noir` : masse sombre connexe à partir de `neck_seed`, et
    bande peu texturée (écart-type local faible) au-dessus du cou à partir de `rim_seed`.
    """
    h, w, _ = noir.shape
    scale = w / REF_WIDTH
    rgb = noir.astype(np.float32)
    lum = 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]

    def flood(seed_ref: list[int], allowed: np.ndarray) -> np.ndarray:
        sx, sy = (int(round(v * scale)) for v in seed_ref)
        seen = np.zeros((h, w), dtype=bool)
        if not allowed[sy, sx]:
            return seen
        seen[sy, sx] = True
        queue = deque([(sy, sx)])
        while queue:
            y, x = queue.popleft()
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                ny, nx = y + dy, x + dx
                if 0 <= ny < h and 0 <= nx < w and not seen[ny, nx] and allowed[ny, nx]:
                    seen[ny, nx] = True
                    queue.append((ny, nx))
        return seen

    neck = flood(cfg["neutral"]["neck_seed"], lum < 22)

    mean = ndi.uniform_filter(lum, 5)
    mean_sq = ndi.uniform_filter(lum * lum, 5)
    std = np.sqrt(np.maximum(mean_sq - mean * mean, 0))
    allowed = (lum > 45) & (lum < 100) & (std < 3.2)
    x0, x1 = (int(round(v * scale)) for v in (200, 303))
    y0, y1 = (int(round(v * scale)) for v in (68, 138))
    window = np.zeros((h, w), dtype=bool)
    window[y0:y1, x0:x1] = True
    rim = ndi.binary_fill_holes(flood(cfg["neutral"]["rim_seed"], allowed & window))

    unit = scale / (1817 / REF_WIDTH)
    rim = ndi.binary_dilation(rim, iterations=max(1, round(6 * unit)))
    neck = ndi.binary_dilation(neck, iterations=max(1, round(3 * unit)))
    return rim | neck


def process(name: str, cfg: dict) -> None:
    im = Image.open(SRC / name).convert("RGB")
    width, height = im.size

    small = im.resize((WORK_WIDTH, round(height * WORK_WIDTH / width)), Image.LANCZOS)
    rgb_small = np.asarray(small).astype(np.float32) / 255.0
    mask = build_mask(rgb_small, cfg)

    # Masque → pleine résolution (interpolation douce + léger flou de bord).
    mask_img = Image.fromarray((mask * 255).astype(np.uint8)).resize((width, height), Image.BICUBIC)
    alpha = np.asarray(mask_img).astype(np.float32) / 255.0
    alpha = ndi.gaussian_filter(alpha, 1.2)
    alpha = np.clip(alpha, 0.0, 1.0)

    rgb_full = np.asarray(im).astype(np.float32) / 255.0

    # Zones blanches optionnelles (semelle + laçage des baskets) : masque à part, même
    # traitement d'adoucissement, borné par le masque du vêtement.
    white_work = build_white_mask(rgb_small, mask, cfg)
    white_alpha = None
    white_palette = None
    if white_work is not None:
        wm_img = Image.fromarray((white_work * 255).astype(np.uint8)).resize((width, height), Image.BICUBIC)
        white_alpha = np.asarray(wm_img).astype(np.float32) / 255.0
        white_alpha = np.clip(ndi.gaussian_filter(white_alpha, 1.0), 0.0, 1.0) * alpha
        white_palette = cfg["white"]["palette"]

    OUT.mkdir(parents=True, exist_ok=True)
    outputs: dict[str, np.ndarray] = {}
    for color, palette in PALETTES.items():
        out = recolor(rgb_full, alpha, palette)
        if white_alpha is not None:
            white_out = recolor(rgb_full, alpha, white_palette)
            w = white_alpha[..., None]
            out = out * (1 - w) + white_out * w
        outputs[color] = (np.clip(out, 0, 1) * 255).astype(np.uint8)

    if "neutral" in cfg and "noir" in outputs:
        keep = neutral_keep_mask(outputs["noir"], cfg)
        for color in outputs:
            if color != "noir":
                outputs[color] = np.where(keep[..., None], outputs["noir"], outputs[color])

    for color, arr in outputs.items():
        out_name = SOURCE_TOKENS[name].format(color=color)
        Image.fromarray(arr).save(OUT / out_name)
        print("ok", out_name)


def main() -> None:
    for name, cfg in CONFIGS.items():
        process(name, cfg)


if __name__ == "__main__":
    main()
