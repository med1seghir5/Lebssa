from pathlib import Path
from PIL import Image

SRC = Path("media/lebssa-products")
OUT = SRC / "coloris"
WORK = SRC / "_work"
WORK.mkdir(exist_ok=True)

def load(p, w):
    im = Image.open(p).convert("RGB")
    h = round(im.height * w / im.width)
    return im.resize((w, h), Image.LANCZOS)

def zoom(src, outs, box500, name, w=1000, scale=None):
    """box500 = (x0,y0,x1,y1) en coordonnées 500 px de large."""
    ims = []
    for p in [SRC / src] + [OUT / o for o in outs]:
        im = Image.open(p).convert("RGB")
        s = im.width / 500.0
        x0, y0, x1, y1 = [round(v * s) for v in box500]
        ims.append(im.crop((x0, y0, x1, y1)))
    h = round(ims[0].height * w / ims[0].width)
    ims = [im.resize((w, h), Image.LANCZOS) for im in ims]
    sheet = Image.new("RGB", (w * len(ims) + 8 * (len(ims) - 1), h), (30, 30, 30))
    for i, im in enumerate(ims):
        sheet.paste(im, (i * (w + 8), 0))
    sheet.save(WORK / name)
    print("ok", name, sheet.size)

# 02 : bas de veste + bord gauche mannequin + poignet droit
zoom("02-sweat-ecru-avec-mannequin.png",
     ["02-sweat-rouge-avec-mannequin.png", "02-sweat-noir-avec-mannequin.png", "02-sweat-bleu-avec-mannequin.png"],
     (120, 470, 470, 575), "qa-02-bas.png", w=520)
zoom("02-sweat-ecru-avec-mannequin.png",
     ["02-sweat-rouge-avec-mannequin.png", "02-sweat-bleu-avec-mannequin.png"],
     (180, 60, 300, 180), "qa-02-cou.png", w=520)

# 03 : poignets + bas sans mannequin
zoom("03-veste-jean-indigo-sans-mannequin.png",
     ["03-veste-jean-rouge-sans-mannequin.png", "03-veste-jean-noir-sans-mannequin.png", "03-veste-jean-bleu-sans-mannequin.png"],
     (60, 400, 450, 560), "qa-03-bas.png", w=520)
# 04 : poignets + bas avec mannequin
zoom("04-veste-jean-indigo-avec-mannequin.png",
     ["04-veste-jean-rouge-avec-mannequin.png", "04-veste-jean-noir-avec-mannequin.png", "04-veste-jean-bleu-avec-mannequin.png"],
     (60, 400, 450, 560), "qa-04-bas.png", w=520)
# 06 : col / cou mannequin
zoom("06-tshirt-ecru-avec-mannequin.png",
     ["06-tshirt-rouge-avec-mannequin.png", "06-tshirt-noir-avec-mannequin.png"],
     (180, 50, 330, 180), "qa-06-cou.png", w=520)
