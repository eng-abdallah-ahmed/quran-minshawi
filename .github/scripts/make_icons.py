import math
from PIL import Image, ImageDraw, ImageFilter


def make(size, path):
    S = size * 4
    glow = Image.new("RGB", (S, S), (10, 14, 23))
    gd = ImageDraw.Draw(glow)
    for i in range(90, 0, -1):
        r = int(S * 0.62 * i / 90)
        t = i / 90
        col = (int(10 + 40 * (1 - t) ** 2), int(14 + 44 * (1 - t) ** 2), int(23 + 70 * (1 - t) ** 2))
        gd.ellipse([S // 2 - r, S // 2 - r - int(S * 0.06), S // 2 + r, S // 2 + r - int(S * 0.06)], fill=col)
    img = glow.convert("RGBA")
    cx, cy = S // 2, S // 2
    R = S * 0.33

    halo = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    hd = ImageDraw.Draw(halo)
    hd.ellipse([cx - R * 1.35, cy - R * 1.35, cx + R * 1.35, cy + R * 1.35], fill=(216, 178, 106, 46))
    halo = halo.filter(ImageFilter.GaussianBlur(S * 0.05))
    img = Image.alpha_composite(img, halo)

    d = ImageDraw.Draw(img, "RGBA")

    def star(points, outer, inner, rot=0.0):
        pts = []
        for k in range(points * 2):
            ang = rot + k * math.pi / points
            rr = outer if k % 2 == 0 else inner
            pts.append((cx + rr * math.sin(ang), cy - rr * math.cos(ang)))
        return pts

    for sq in (star(4, R, R, 0.0), star(4, R, R, math.radians(45))):
        d.polygon(sq, outline=(232, 200, 138, 255), width=int(S * 0.012))
    d.polygon(star(8, R * 0.60, R * 0.28), fill=(216, 178, 106, 235))
    d.polygon(star(8, R * 0.60, R * 0.28), outline=(246, 224, 176, 255), width=int(S * 0.006))
    d.ellipse([cx - R * 0.10, cy - R * 0.10, cx + R * 0.10, cy + R * 0.10], fill=(20, 26, 40, 255))

    img.convert("RGB").resize((size, size), Image.LANCZOS).save(path, "PNG", optimize=True)


make(512, "icon-512.png")
make(192, "icon-192.png")
print("icons written")
