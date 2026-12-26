"""用透明底截图合成 README 的封面图 docs/images/hero.png。

先运行：npm run shot -- --pose=idle --alpha
再运行：python scripts/make_hero.py
"""
from pathlib import Path
import math

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
W, H = 1280, 640

INK = (90, 64, 52)
INK_SOFT = (125, 91, 75)
INK_LIGHT = (160, 135, 118)


def font(name, size):
    mapping = {
        "cn": r"C:\Windows\Fonts\msyh.ttc",
        "cn-bold": r"C:\Windows\Fonts\msyhbd.ttc",
        "serif": r"C:\Windows\Fonts\georgiab.ttf",
        "ui": r"C:\Windows\Fonts\segoeui.ttf",
    }
    return ImageFont.truetype(mapping[name], size)


def gradient(size, c1, c2):
    w, h = size
    img = Image.new("RGB", size)
    d = ImageDraw.Draw(img)
    for y in range(h):
        t = y / (h - 1)
        col = tuple(round(a + (b - a) * t) for a, b in zip(c1, c2))
        d.line([(0, y), (w, y)], fill=col)
    return img.convert("RGBA")


def blob(canvas, box, color, blur):
    layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    ImageDraw.Draw(layer).ellipse(box, fill=color)
    layer = layer.filter(ImageFilter.GaussianBlur(blur))
    canvas.alpha_composite(layer)


def heart(draw, cx, cy, size, color):
    pts = []
    for i in range(61):
        a = 2 * math.pi * i / 60
        x = 16 * math.sin(a) ** 3
        y = -(13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a))
        pts.append((cx + x * size / 32, cy + y * size / 32))
    draw.polygon(pts, fill=color)


def sparkle(draw, cx, cy, r, color):
    pts = []
    for i in range(8):
        ang = -math.pi / 2 + i * math.pi / 4
        rr = r if i % 2 == 0 else r * 0.3
        pts.append((cx + rr * math.cos(ang), cy + rr * math.sin(ang)))
    draw.polygon(pts, fill=color)


def main():
    canvas = gradient((W, H), (253, 244, 234), (240, 213, 194))
    # 柔和的色块
    blob(canvas, (760, -260, 1480, 420), (255, 255, 255, 120), 110)
    blob(canvas, (980, 300, 1420, 760), (255, 205, 185, 95), 110)
    blob(canvas, (-200, 420, 380, 850), (255, 244, 215, 110), 110)

    # 点状纹理（只铺在右半边一点，增加质感）
    dots = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dd = ImageDraw.Draw(dots)
    for y in range(40, H, 26):
        for x in range(700, W, 26):
            dd.ellipse((x, y, x + 3, y + 3), fill=(176, 122, 95, 40))
    canvas.alpha_composite(dots)

    # 右侧：透明底截图裁出来的兔兔
    cut = Image.open(ROOT / "docs" / "images" / "idle-alpha.png").convert("RGBA")
    cut = cut.crop(cut.getbbox())
    target_h = 560
    scale = target_h / cut.height
    cut = cut.resize((round(cut.width * scale), target_h), Image.LANCZOS)
    rx = W - cut.width - 58
    ry = H - cut.height - 26
    canvas.alpha_composite(cut, (rx, ry))

    d = ImageDraw.Draw(canvas)

    # 顶部小标签
    pill_box = (64, 56, 372, 100)
    pill = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(pill).rounded_rectangle(pill_box, radius=22, fill=(255, 255, 255, 150))
    canvas.alpha_composite(pill)
    d = ImageDraw.Draw(canvas)
    d.text((86, 68), "OPEN SOURCE  ·  3D 桌面宠物", font=font("cn-bold", 17), fill=INK_SOFT)

    # 大标题
    d.text((58, 98), "Rubi", font=font("serif", 148), fill=INK)
    rubi_w = d.textlength("Rubi", font=font("serif", 148))
    d.text((70 + rubi_w, 178), "垂耳兔桌宠", font=font("cn-bold", 52), fill=INK)

    # 副标题
    d.text((72, 320), "以我家垂耳兔为原型的开源 3D 桌面宠物。", font=font("cn", 27), fill=(111, 85, 70))
    d.text(
        (72, 366),
        "Electron + Three.js  ·  会呼吸，会眨眼，还会想吃胡萝卜。",
        font=font("cn", 20),
        fill=INK_LIGHT,
    )

    # 特性小标签
    chips = ["程序化建模", "透明置顶 · 点击穿透", "MIT License"]
    x = 72
    for text in chips:
        f = font("cn", 17)
        w = int(d.textlength(text, font=f)) + 30
        layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(layer).rounded_rectangle((x, 428, x + w, 466), radius=19, fill=(255, 255, 255, 165))
        canvas.alpha_composite(layer)
        d = ImageDraw.Draw(canvas)
        d.text((x + 15, 438), text, font=f, fill=INK_SOFT)
        x += w + 10

    # 底部链接
    d.text(
        (72, 556),
        "github.com/hwangarlete812-star/rubi-desktop-pet",
        font=font("ui", 19),
        fill=INK_LIGHT,
    )

    # 点缀：几颗爱心和闪光
    heart(d, 742, 128, 34, (255, 151, 171, 220))
    heart(d, 700, 190, 20, (255, 184, 196, 220))
    heart(d, 838, 74, 16, (255, 184, 196, 210))
    sparkle(d, 684, 86, 14, (255, 219, 141, 255))
    sparkle(d, 898, 132, 10, (255, 219, 141, 255))

    out = ROOT / "docs" / "images" / "hero.png"
    canvas.convert("RGB").save(out, optimize=True)
    print("hero written:", out, canvas.size)


if __name__ == "__main__":
    main()
