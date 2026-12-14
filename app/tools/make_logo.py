#!/usr/bin/env python3
"""Build every logo asset from the mark's own geometry.

The source JPEG is 161x184 px of heavily compressed artwork, so tracing its pixels gives
ragged edges. The mark is simple geometry instead: two concentric arches open at the
bottom, plus a filled dot. Measured off the source (mark width 146, height 184, stroke 7,
inner arch 86 wide starting 25 down, dot 17 across at y=101), then drawn at high
resolution, so the result is crisp at every icon size and the colour is one token:

    python3 tools/make_logo.py --color "#1f4b3f"    # original dark green (default)
    python3 tools/make_logo.py --color "#8a5a34"    # app brown
"""
import argparse, os
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

# geometry in source pixels (mark box 146 x 184)
SRC_W, SRC_H = 146.0, 184.0
OUTER = (0.0, 0.0, 146.0, 184.0)
INNER = (30.0, 25.0, 116.0, 184.0)
DOT = (67.0, 92.5, 84.0, 109.5)      # square box around a 17 px dot
STROKE = 7.0


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def draw_mark(rgb, width=1460):
    """Return an RGBA mark at the given pixel width, transparent background."""
    from PIL import ImageChops
    s = width / SRC_W
    h = int(round(SRC_H * s))
    pad = int(3 * s)
    W, H = width + 2 * pad, h + 2 * pad

    def arch(box, radius, fill=255):
        m = Image.new("L", (W, H), 0)
        d = ImageDraw.Draw(m)
        d.rounded_rectangle([pad + box[0] * s, pad + box[1] * s, pad + box[2] * s, pad + box[3] * s],
                            radius=radius * s, fill=fill, corners=(True, True, False, False))
        return m

    def ring(box):
        outer = arch(box, (box[2] - box[0]) / 2)
        inner_box = (box[0] + STROKE, box[1] + STROKE, box[2] - STROKE, box[3])
        inner = arch(inner_box, max(1.0, (box[2] - box[0]) / 2 - STROKE))
        return ImageChops.subtract(outer, inner)

    mask = ImageChops.lighter(ring(OUTER), ring(INNER))
    dot = Image.new("L", (W, H), 0)
    ImageDraw.Draw(dot).ellipse([pad + DOT[0] * s, pad + DOT[1] * s, pad + DOT[2] * s, pad + DOT[3] * s], fill=255)
    mask = ImageChops.lighter(mask, dot)

    mark = Image.new("RGBA", (W, H), rgb + (0,))
    mark.putalpha(mask)
    return mark.crop(mark.getbbox())


def square(mark, size, pad_ratio):
    side = int(max(mark.size) * (1 + pad_ratio * 2))
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(mark, ((side - mark.width) // 2, (side - mark.height) // 2), mark)
    return canvas.resize((size, size), Image.LANCZOS)


def build(color):
    mark = draw_mark(hex_rgb(color), 1460)
    APP_BG = (246, 241, 232)

    def save(img, name):
        img.save(os.path.join(ROOT, name))

    save(square(mark, 1024, 0.06), "logo-mark-1024.png")
    save(square(mark, 512, 0.06), "logo-mark-512.png")
    save(square(mark, 256, 0.06), "logo-mark-256.png")

    for name, size in (("icon-192.png", 192), ("icon-512.png", 512), ("apple-touch-icon.png", 180)):
        bg = Image.new("RGB", (size, size), APP_BG)
        m = square(mark, int(size * 0.74), 0.0)
        bg.paste(m, ((size - m.width) // 2, (size - m.height) // 2), m)
        save(bg, name)

    # android assets
    adir = os.path.join(ROOT, "android", "res")
    for d, size in {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}.items():
        p = os.path.join(adir, "mipmap-" + d)
        os.makedirs(p, exist_ok=True)
        bg = Image.new("RGB", (size, size), APP_BG)
        m = square(mark, int(size * 0.74), 0.0)
        bg.paste(m, ((size - m.width) // 2, (size - m.height) // 2), m)
        bg.save(os.path.join(p, "ic_launcher.png"))

    os.makedirs(os.path.join(adir, "drawable"), exist_ok=True)
    square(mark, 192, 0.0).save(os.path.join(adir, "drawable", "ic_launcher.png"))
    # adaptive icon foreground: mark inside the 66% safe zone, transparent
    square(mark, 432, 0.34).save(os.path.join(adir, "drawable", "ic_launcher_foreground.png"))
    square(mark, 432, 0.34).save(os.path.join(adir, "drawable", "splash_mark.png"))

    # web header uses the bare mark
    square(mark, 128, 0.02).save(os.path.join(ROOT, "logo-mark-128.png"))
    print("mark built with", color, "at", mark.size)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--color", default="#1f4b3f")
    build(ap.parse_args().color)
