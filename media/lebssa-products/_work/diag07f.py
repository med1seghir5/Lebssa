from PIL import Image
im = Image.open("media/lebssa-products/07-baskets-ecru-packshot.png").convert("RGB")
full = im.width / 500.0
im.crop((round(330*full), round(390*full), round(400*full), round(440*full))).resize((1050, 750), Image.LANCZOS).save("media/lebssa-products/_work/orig-07-gap.png")
im.crop((round(130*full), round(405*full), round(240*full), round(448*full))).resize((1100, 430), Image.LANCZOS).save("media/lebssa-products/_work/orig-07-sole.png")
print("ok")
