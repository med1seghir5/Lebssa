from pathlib import Path
from PIL import Image
SRC = Path("media/lebssa-products"); OUT = SRC / "coloris"; WORK = SRC / "_work"
def crop(name, src_file, box500, w=900):
    im = Image.open(OUT / src_file).convert("RGB")
    f = im.width / 500.0
    x0, y0, x1, y1 = box500
    c = im.crop((round(x0*f), round(y0*f), round(x1*f), round(y1*f)))
    c.resize((w, round(c.height * w / c.width)), Image.LANCZOS).save(WORK / name)
    print("ok", name)
crop("qa4-02-rouge-hem-g.png", "02-sweat-rouge-avec-mannequin.png", (120, 478, 260, 570))
crop("qa4-02-rouge-hem-d.png", "02-sweat-rouge-avec-mannequin.png", (320, 470, 470, 570))
crop("qa4-02-bleu-hem-g.png", "02-sweat-bleu-avec-mannequin.png", (120, 478, 260, 570))
crop("qa4-02-bleu-hem-d.png", "02-sweat-bleu-avec-mannequin.png", (320, 470, 470, 570))
crop("qa4-02-noir-hem-g.png", "02-sweat-noir-avec-mannequin.png", (120, 478, 260, 570))
# vues globales réduites (taille d'affichage PDP ~ 800 px de haut)
ims = []
for c in ("noir", "rouge", "bleu"):
    im = Image.open(OUT / f"02-sweat-{c}-avec-mannequin.png").convert("RGB")
    ims.append(im.resize((round(im.width * 760 / im.height), 760), Image.LANCZOS))
sheet = Image.new("RGB", (sum(i.width for i in ims) + 20, 760), (250, 249, 246))
x = 0
for i in ims:
    sheet.paste(i, (x, 0)); x += i.width + 10
sheet.save(WORK / "qa4-02-vue.png"); print("ok vue", sheet.size)
