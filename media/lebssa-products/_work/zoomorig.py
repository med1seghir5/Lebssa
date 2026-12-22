from PIL import Image
SRC = "media/lebssa-products/02-sweat-ecru-avec-mannequin.png"
im = Image.open(SRC).convert("RGB")
full = im.width / 500.0
def crop(name, x0, y0, x1, y1, out_w=1200):
    c = im.crop((round(x0*full), round(y0*full), round(x1*full), round(y1*full)))
    h = round(c.height * out_w / c.width)
    c.resize((out_w, h), Image.LANCZOS).save("media/lebssa-products/_work/" + name)
    print(name, c.size, "->", (out_w, h))
crop("orig-02-hem-gauche.png", 135, 490, 235, 545)
crop("orig-02-torse-gauche.png", 135, 500, 215, 565)
