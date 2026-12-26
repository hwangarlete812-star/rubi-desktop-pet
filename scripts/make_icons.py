"""生成 Rubi 的应用图标 / 托盘图标（纯 Pillow 绘制，无需任何素材）。

用法（需要 Pillow）：
    python scripts/make_icons.py

产物：
    assets/icon.png     512×512 应用图标
    assets/tray.png     64×64   系统托盘图标（透明背景）
    build/icon.ico      多尺寸 Windows 图标
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
S = 1024  # 先画大图，再缩小，边缘更平滑


def lerp(a, b, t):
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def radial_background(size):
    """从左上到右下的奶油色渐变"""
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    px = img.load()
    c1, c2 = (253, 243, 232), (241, 213, 194)
    for y in range(size):
        for x in range(size):
            t = (x / size + y / size) / 2
            px[x, y] = lerp(c1, c2, t) + (255,)
    return img


def draw_bunny(size, bg=False):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))

    if bg:
        tile = radial_background(size)
        mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(mask).rounded_rectangle((18, 18, size - 18, size - 18), radius=int(size * 0.23), fill=255)
        img.alpha_composite(Image.composite(tile, Image.new("RGBA", (size, size)), mask))

    # ——— 耳朵（在头后面）———
    ears = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(ears)
    ear_color, inner_color = (188, 146, 112, 255), (238, 186, 170, 255)
    # 左耳
    d.ellipse((int(size * 0.155), int(size * 0.20), int(size * 0.43), int(size * 0.76)), fill=ear_color)
    d.ellipse((int(size * 0.235), int(size * 0.30), int(size * 0.39), int(size * 0.70)), fill=inner_color)
    # 右耳
    d.ellipse((int(size * 0.57), int(size * 0.20), int(size * 0.845), int(size * 0.76)), fill=ear_color)
    d.ellipse((int(size * 0.61), int(size * 0.30), int(size * 0.765), int(size * 0.70)), fill=inner_color)
    ears = ears.rotate(-7, resample=Image.BICUBIC, center=(int(size * 0.5), int(size * 0.42)))
    # 用蒙版让耳朵颜色柔和一点
    img.alpha_composite(ears)

    d = ImageDraw.Draw(img)

    # ——— 脸 ———
    cx, cy = int(size * 0.5), int(size * 0.56)
    rx, ry = int(size * 0.335), int(size * 0.30)
    d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=(244, 227, 205, 255))

    # 头顶呆毛
    d.ellipse((int(size * 0.455), int(size * 0.235), int(size * 0.55), int(size * 0.32)), fill=(251, 240, 225, 255))

    # 脸颊
    d.ellipse((int(size * 0.19), int(size * 0.57), int(size * 0.355), int(size * 0.72)), fill=(244, 227, 205, 255))
    d.ellipse((int(size * 0.645), int(size * 0.57), int(size * 0.81), int(size * 0.72)), fill=(244, 227, 205, 255))

    # 腮红（柔和一点）
    blush = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    bd = ImageDraw.Draw(blush)
    bd.ellipse((int(size * 0.205), int(size * 0.635), int(size * 0.345), int(size * 0.71)), fill=(242, 160, 150, 190))
    bd.ellipse((int(size * 0.655), int(size * 0.635), int(size * 0.795), int(size * 0.71)), fill=(242, 160, 150, 190))
    blush = blush.filter(ImageFilter.GaussianBlur(int(size * 0.012)))
    img.alpha_composite(blush)

    # ——— 眼睛 ———
    for ex in (0.385, 0.615):
        ex_px = int(size * ex)
        ey = int(size * 0.52)
        d.ellipse((ex_px - int(size * 0.043), ey - int(size * 0.055), ex_px + int(size * 0.043), ey + int(size * 0.055)), fill=(45, 32, 26, 255))
        # 高光
        d.ellipse((ex_px - int(size * 0.008), ey - int(size * 0.036), ex_px + int(size * 0.02), ey + int(size * 0.002)), fill=(255, 255, 255, 255))
        d.ellipse((ex_px - int(size * 0.028), ey + int(size * 0.012), ex_px - int(size * 0.016), ey + int(size * 0.024)), fill=(255, 255, 255, 225))

    # ——— 鼻子（小心心）———
    nx, ny = size * 0.5, size * 0.60
    r = size * 0.028
    d.ellipse((nx - r * 1.55, ny - r, nx - r * 0.05, ny + r * 0.75), fill=(182, 124, 116, 255))
    d.ellipse((nx + r * 0.05, ny - r, nx + r * 1.55, ny + r * 0.75), fill=(182, 124, 116, 255))
    d.polygon([(nx - r * 1.5, ny + r * 0.3), (nx + r * 1.5, ny + r * 0.3), (nx, ny + r * 2.1)], fill=(182, 124, 116, 255))

    # ——— 嘴巴（ω）———
    mw = size * 0.05
    d.arc((nx - mw * 1.8, ny + r * 1.5, nx - mw * 0.1, ny + r * 1.5 + mw * 1.7), 15, 175, fill=(110, 78, 64, 255), width=int(size * 0.012))
    d.arc((nx + mw * 0.1, ny + r * 1.5, nx + mw * 1.8, ny + r * 1.5 + mw * 1.7), 5, 165, fill=(110, 78, 64, 255), width=int(size * 0.012))

    return img


def main():
    assets = ROOT / "assets"
    build = ROOT / "build"
    assets.mkdir(exist_ok=True)
    build.mkdir(exist_ok=True)

    # 应用图标：奶油色圆角底板 + 兔兔
    icon = draw_bunny(S, bg=True)
    # 裁剪成圆角方形
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle((18, 18, S - 18, S - 18), radius=int(S * 0.23), fill=255)
    icon.putalpha(mask)
    icon = icon.resize((512, 512), Image.LANCZOS)
    icon.save(assets / "icon.png")

    # 托盘图标：透明底，只放兔兔脸，缩到小尺寸也能认出来
    tray = draw_bunny(S, bg=False).resize((64, 64), Image.LANCZOS)
    tray.save(assets / "tray.png")

    # Windows .ico（多尺寸）
    ico_base = draw_bunny(S, bg=True).resize((256, 256), Image.LANCZOS)
    ico_base.save(build / "icon.ico", sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])

    print("icons written:", assets / "icon.png", assets / "tray.png", build / "icon.ico")


if __name__ == "__main__":
    main()
