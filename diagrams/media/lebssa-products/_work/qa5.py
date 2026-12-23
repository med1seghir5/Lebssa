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
    sheet.save(WORK / name); print("ok", name, sheet.size)
zoom("07-baskets-ecru-packshot.png", ["07-baskets-rouge-packshot.png", "07-baskets-noir-packshot.png", "07-baskets-bleu-packshot.png"], (52, 240, 250, 440), "qa5-07-g.png")
zoom("07-baskets-ecru-packshot.png", ["07-baskets-rouge-packshot.png", "07-baskets-noir-packshot.png", "07-baskets-bleu-packshot.png"], (250, 240, 446, 440), "qa5-07-d.png")
zoom("06-tshirt-ecru-avec-mannequin.png", ["06-tshirt-rouge-avec-mannequin.png", "06-tshirt-noir-avec-mannequin.png", "06-tshirt-bleu-avec-mannequin.png"], (150, 40, 340, 170), "qa5-06-col.png")
