from pathlib import Path
from PIL import Image
SRC = Path("media/lebssa-products"); OUT = SRC / "coloris"; WORK = SRC / "_work"
def zoom(src, outs, box500, name, w=620):
    ims = []
    for p in [SRC / src] + [OUT / o for o in outs]:
        im = Image.open(p).convert("RGB")
        s = im.width / 500.0
        x0, y0, x1, y1 = [round(v * s) for v in box500]
        ims.append(im.crop((x0, y0, x1, y1)))
    h = round(ims[0].height * w / ims[0].width)
    ims = [im.resize((w, h), Image.LANCZOS) for im in ims]
    gap = 8
    sheet = Image.new("RGB", (w * 2 + gap, h * 2 + gap), (30, 30, 30))
    for i, im in enumerate(ims):
        sheet.paste(im, ((i % 2) * (w + gap), (i // 2) * (h + gap)))
    sheet.save(WORK / name); print("ok", name, sheet.size)
zoom("07-baskets-ecru-packshot.png", ["07-baskets-rouge-packshot.png", "07-baskets-noir-packshot.png", "07-baskets-bleu-packshot.png"], (130, 400, 230, 448), "qa6-07-spike-g.png", 700)
zoom("07-baskets-ecru-packshot.png", ["07-baskets-rouge-packshot.png", "07-baskets-noir-packshot.png", "07-baskets-bleu-packshot.png"], (340, 385, 440, 440), "qa6-07-spike-d.png", 700)
