from pathlib import Path
from PIL import Image
SRC = Path("media/lebssa-products"); OUT = SRC / "coloris"; WORK = SRC / "_work"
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
    print("ok", name, sheet.size)
zoom("02-sweat-ecru-avec-mannequin.png",
     ["02-sweat-rouge-avec-mannequin.png", "02-sweat-noir-avec-mannequin.png", "02-sweat-bleu-avec-mannequin.png"],
     (120, 478, 260, 570), "qa3-02-hem-g.png", w=760)
zoom("02-sweat-ecru-avec-mannequin.png",
     ["02-sweat-rouge-avec-mannequin.png", "02-sweat-noir-avec-mannequin.png", "02-sweat-bleu-avec-mannequin.png"],
     (320, 470, 470, 570), "qa3-02-hem-d.png", w=760)
zoom("02-sweat-ecru-avec-mannequin.png",
     ["02-sweat-rouge-avec-mannequin.png", "02-sweat-noir-avec-mannequin.png", "02-sweat-bleu-avec-mannequin.png"],
     (60, 440, 180, 560), "qa3-02-manche-g.png", w=760)
