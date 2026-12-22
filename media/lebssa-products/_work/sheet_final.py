from pathlib import Path
from PIL import Image
OUT = Path("media/lebssa-products/coloris"); WORK = Path("media/lebssa-products/_work")
rows = [
    ("01", "01-sweat-{c}-sans-mannequin.png"),
    ("02", "02-sweat-{c}-avec-mannequin.png"),
    ("03", "03-veste-jean-{c}-sans-mannequin.png"),
    ("04", "04-veste-jean-{c}-avec-mannequin.png"),
    ("05", "05-tshirt-{c}-sans-mannequin.png"),
    ("06", "06-tshirt-{c}-avec-mannequin.png"),
    ("07", "07-baskets-{c}-packshot.png"),
]
cols = ["noir", "rouge", "bleu"]
H = 300
tw = round(4 / 5 * H)
gap = 6
W = len(cols) * tw + (len(cols) - 1) * gap
Ht = len(rows) * H + (len(rows) - 1) * gap
sheet = Image.new("RGB", (W, Ht), (250, 249, 246))
for r, (tag, pat) in enumerate(rows):
    for c, col in enumerate(cols):
        im = Image.open(OUT / pat.format(c=col)).convert("RGB")
        sheet.paste(im.resize((tw, H), Image.LANCZOS), (c * (tw + gap), r * (H + gap)))
sheet.save(WORK / "sheet-final.png")
print("sheet-final", sheet.size)
