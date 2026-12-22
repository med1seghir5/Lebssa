from pathlib import Path
from PIL import Image

SRC = Path("media/lebssa-products")
OUT = SRC / "coloris"
WORK = SRC / "_work"

def zoom(src, outs, box500, name, w=760):
    ims = []
    for p in [SRC / src] + [OUT / o for o in outs]:
        im = Image.open(p).convert("RGB")
        s = im.width / 500.0
        x0, y0, x1, y1 = [round(v * s) for v in box500]
        ims.append(im.crop((x0, y0, x1, y1)))
    h = round(ims[0].height * w / ims[0].width)
    ims = [im.resize((w, h), Image.LANCZOS) for im in ims]
    gap = 10
    sheet = Image.new("RGB", (w * 2 + gap, h * 2 + gap), (30, 30, 30))
    for i, im in enumerate(ims):
        sheet.paste(im, ((i % 2) * (w + gap), (i // 2) * (h + gap)))
    sheet.save(WORK / name)
    print("ok", name, sheet.size, "h=", h)

# 03 : poignet gauche et poignet droit (original, rouge, noir, bleu)
zoom("03-veste-jean-indigo-sans-mannequin.png",
     ["03-veste-jean-rouge-sans-mannequin.png", "03-veste-jean-noir-sans-mannequin.png", "03-veste-jean-bleu-sans-mannequin.png"],
     (48, 470, 130, 560), "qa-03-poignet-g.png", w=560)
zoom("03-veste-jean-indigo-sans-mannequin.png",
     ["03-veste-jean-rouge-sans-mannequin.png", "03-veste-jean-noir-sans-mannequin.png", "03-veste-jean-bleu-sans-mannequin.png"],
     (360, 460, 450, 545), "qa-03-poignet-d.png", w=560)
# 04 : manche droite bas + manche gauche bas
zoom("04-veste-jean-indigo-avec-mannequin.png",
     ["04-veste-jean-rouge-avec-mannequin.png", "04-veste-jean-noir-avec-mannequin.png", "04-veste-jean-bleu-avec-mannequin.png"],
     (330, 380, 450, 500), "qa-04-manche-d.png", w=560)
zoom("04-veste-jean-indigo-avec-mannequin.png",
     ["04-veste-jean-rouge-avec-mannequin.png", "04-veste-jean-noir-avec-mannequin.png", "04-veste-jean-bleu-avec-mannequin.png"],
     (50, 330, 150, 460), "qa-04-manche-g.png", w=560)
# 02 : poignet droit (bas) et bord gauche
zoom("02-sweat-ecru-avec-mannequin.png",
     ["02-sweat-rouge-avec-mannequin.png", "02-sweat-noir-avec-mannequin.png", "02-sweat-bleu-avec-mannequin.png"],
     (360, 440, 470, 560), "qa-02-poignet-d.png", w=560)
zoom("02-sweat-ecru-avec-mannequin.png",
     ["02-sweat-rouge-avec-mannequin.png", "02-sweat-noir-avec-mannequin.png", "02-sweat-bleu-avec-mannequin.png"],
     (140, 495, 260, 560), "qa-02-bord-g.png", w=560)
