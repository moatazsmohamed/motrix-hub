#!/usr/bin/env python3
# Copyright (c) 2026 Moataz Mohamed (@moatazsmohamed). All rights reserved.
# Unauthorized copying, redistribution or reuse is prohibited. See LICENSE.
# Authorship marker: mm-0270ce6f8bdf8f9c
"""Generate MOTRIX HUB icons (Glass Aurora: violet/sky on #0B1020).

Draws at 4x supersample and downscales with LANCZOS.
Outputs:
  src/app/icon.svg is hand-authored separately; this script makes:
  - src/app/apple-icon.png (180)
  - src/app/favicon.ico (16/32/48)
  - public/icons/icon-192.png, icon-512.png (rounded tile)
  - public/icons/maskable-192.png, maskable-512.png (full bleed, safe zone)
  - /downloads/motrix-hub-logo-512.png (for Vercel upload)
"""
import math
import os
from PIL import Image, ImageDraw, ImageFilter

SS = 4  # supersample
BASE = 512
S = BASE * SS

VIOLET = (139, 92, 246)     # violet-500
VIOLET_L = (196, 181, 253)  # violet-300
SKY = (56, 189, 248)        # sky-400
SKY_L = (125, 211, 252)     # sky-300
BG = (11, 16, 32)           # #0B1020
BG2 = (17, 25, 48)


def radial_glow(size, color, max_alpha):
    """Soft radial glow image (RGBA), alpha peaking at center."""
    g = Image.radial_gradient("L").resize((size, size))  # 0 center -> 255 edge
    inv = g.point(lambda v: 255 - v)
    inv = inv.filter(ImageFilter.GaussianBlur(size // 12))
    alpha = inv.point(lambda v: int(v * max_alpha / 255))
    img = Image.new("RGBA", (size, size), color + (0,))
    img.putalpha(alpha)
    return img


def paste_glow(canvas, color, max_alpha, center, radius):
    """Composite a radial glow onto canvas at an arbitrary center."""
    d = int(radius * 2)
    glow = radial_glow(d, color, max_alpha)
    layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    layer.paste(glow, (int(center[0] - radius), int(center[1] - radius)), glow)
    return Image.alpha_composite(canvas, layer)


def linear_gradient(size, c1, c2, angle_deg):
    """Linear gradient RGBA image across `size` box along angle."""
    g = Image.linear_gradient("L").resize((size, size))
    if angle_deg:
        g = g.rotate(angle_deg, resample=Image.BICUBIC, center=(size / 2, size / 2))
    img = Image.new("RGBA", (size, size))
    px1, px2 = c1 + (255,), c2 + (255,)
    # colorize: map 0->c1, 255->c2
    grad = Image.new("RGBA", (size, size))
    lut_r = [int(px1[0] + (px2[0] - px1[0]) * i / 255) for i in range(256)]
    lut_g = [int(px1[1] + (px2[1] - px1[1]) * i / 255) for i in range(256)]
    lut_b = [int(px1[2] + (px2[2] - px1[2]) * i / 255) for i in range(256)]
    r = g.point(lut_r)
    gg = g.point(lut_g)
    b = g.point(lut_b)
    grad = Image.merge("RGBA", (r, gg, b, Image.new("L", (size, size), 255)))
    return grad


def diamond_mask(size, center, half):
    m = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(m)
    cx, cy = center
    d.polygon([(cx, cy - half), (cx + half, cy), (cx, cy + half), (cx - half, cy)], fill=255)
    return m


def rounded_rect_mask(size, radius):
    m = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)
    return m


def build(maskable=False):
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))

    # --- background tile ---
    bg = linear_gradient(S, BG, BG2, 135)
    # aurora glows: violet top-left, sky bottom-right
    bg = paste_glow(bg, VIOLET, 165, (S * 0.24, S * 0.20), S * 0.55)
    bg = paste_glow(bg, SKY, 140, (S * 0.78, S * 0.82), S * 0.6)

    # aurora streak bands
    streak = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    sd = ImageDraw.Draw(streak)
    sd.polygon([(-S * 0.2, S * 0.72), (S * 1.2, S * 0.30), (S * 1.2, S * 0.44), (-S * 0.2, S * 0.86)],
               fill=SKY + (26,))
    sd.polygon([(-S * 0.2, S * 0.30), (S * 1.2, S * 0.62), (S * 1.2, S * 0.74), (-S * 0.2, S * 0.42)],
               fill=VIOLET + (30,))
    streak = streak.filter(ImageFilter.GaussianBlur(S * 0.02))
    bg = Image.alpha_composite(bg, streak)

    if maskable:
        tile_mask = Image.new("L", (S, S), 255)
    else:
        tile_mask = rounded_rect_mask(S, int(S * 0.225))
    img = Image.composite(bg, img, tile_mask)

    # --- diamond mark ---
    cx = cy = S / 2
    half = S * (0.20 if maskable else 0.26)

    # glow behind diamond
    glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    gm = diamond_mask(S, (cx, cy), half * 1.18)
    gcol = Image.new("RGBA", (S, S), SKY + (0,))
    gcol.putalpha(gm.point(lambda v: int(v * 0.55)))
    glow = Image.alpha_composite(glow, gcol)
    glow = glow.filter(ImageFilter.GaussianBlur(S * 0.035))
    img = Image.alpha_composite(img, glow)

    # diamond body: violet -> sky vertical gradient
    dgrad = linear_gradient(S, (167, 139, 250), SKY_L, 90)
    dm = diamond_mask(S, (cx, cy), half)
    body = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    body.paste(dgrad, (0, 0), dm)
    img = Image.alpha_composite(img, body)

    # inner facet: darker lower-left triangle hint + bright core
    facet = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    fd = ImageDraw.Draw(facet)
    # vertical split line and horizontal split (faceted gem look)
    w = max(2, int(S * 0.006))
    fd.line([(cx, cy - half), (cx, cy + half)], fill=(255, 255, 255, 60), width=w)
    # small bright top facet
    fh = half * 0.42
    fd.polygon([(cx, cy - half * 0.58), (cx + fh, cy), (cx - fh, cy)], fill=(255, 255, 255, 45))
    facet.putalpha(Image.composite(facet.split()[3], Image.new("L", (S, S), 0), dm))
    img = Image.alpha_composite(img, facet)

    # glass edge ring
    if not maskable:
        ring = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        rd = ImageDraw.Draw(ring)
        inset = int(S * 0.012)
        rd.rounded_rectangle([inset, inset, S - 1 - inset, S - 1 - inset],
                             radius=int(S * 0.215), outline=(255, 255, 255, 26),
                             width=max(2, int(S * 0.006)))
        img = Image.alpha_composite(img, ring)

    return img


def downsize(img, px):
    return img.resize((px, px), Image.LANCZOS)


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    icons_dir = os.path.join(root, "public", "icons")
    os.makedirs(icons_dir, exist_ok=True)

    tile = build(maskable=False)
    mask = build(maskable=True)

    downsize(tile, 512).save(os.path.join(icons_dir, "icon-512.png"))
    downsize(tile, 192).save(os.path.join(icons_dir, "icon-192.png"))
    downsize(mask, 512).save(os.path.join(icons_dir, "maskable-512.png"))
    downsize(mask, 192).save(os.path.join(icons_dir, "maskable-192.png"))
    downsize(tile, 180).save(os.path.join(root, "src", "app", "apple-icon.png"))

    fav = downsize(tile, 48)
    fav.save(os.path.join(root, "src", "app", "favicon.ico"),
             sizes=[(16, 16), (32, 32), (48, 48)])

    os.makedirs("/downloads", exist_ok=True)
    downsize(tile, 512).save("/downloads/motrix-hub-logo-512.png")
    downsize(tile, 256).save("/downloads/motrix-hub-logo-256.png")
    print("done")


if __name__ == "__main__":
    main()
