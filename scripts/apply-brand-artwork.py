#!/usr/bin/env python3
"""
Aplica a capa oficial do Rafz Studio (assets/brand-cover.jpg) em todo o monorepo:
- Desktop: build/icon.png (512x512), build/icon.ico (multi-res 16..256), public/favicon.png
- Shared UI: packages/shared/src/core/brandLogoData.ts (data URI PNG 128x128 otimizado)
- Mobile Android:
  - Todos os mipmap-* (ic_launcher.png, ic_launcher_round.png, ic_launcher_foreground.png)
  - Todos os drawable*/splash.png (mantendo as dimensões originais de cada densidade)
  - public/favicon.png
"""

from __future__ import annotations

import base64
import io
import os
import shutil
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageOps

ROOT = Path(__file__).resolve().parent.parent
SRC_DEFAULT = ROOT / "assets" / "brand-cover.jpg"
BG_COLOR = (8, 9, 12, 255)  # #08090C


def make_square_crop(img: Image.Image, zoom: float = 1.0) -> Image.Image:
    """Recorte quadrado perfeitamente centralizado no 'R' 3D da capa."""
    w, h = img.size
    side = int(min(w, h) / zoom)
    # Leve ajuste vertical para enquadrar o R centralizado (y ligeiramente acima do meio)
    cx = w // 2
    cy = int(h * 0.46)
    left = max(0, min(w - side, cx - side // 2))
    top = max(0, min(h - side, cy - side // 2))
    return img.crop((left, top, left + side, top + side))


def add_rounded_corners(im: Image.Image, radius_ratio: float = 0.22) -> Image.Image:
    im = im.convert("RGBA")
    size = im.size[0]
    radius = int(size * radius_ratio)
    mask = Image.new("L", im.size, 0)
    draw = ImageDraw.Draw(mask)
    draw.rounded_rectangle([(0, 0), (size - 1, size - 1)], radius=radius, fill=255)
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    out.paste(im, (0, 0), mask)
    return out


def make_circle(im: Image.Image) -> Image.Image:
    im = im.convert("RGBA")
    size = im.size[0]
    mask = Image.new("L", im.size, 0)
    draw = ImageDraw.Draw(mask)
    draw.ellipse([(0, 0), (size - 1, size - 1)], fill=255)
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    out.paste(im, (0, 0), mask)
    return out


def make_adaptive_foreground(square_img: Image.Image, target_size: int) -> Image.Image:
    """Enquadra o R dentro da safe-zone (72%) do ícone adaptativo do Android."""
    canvas = Image.new("RGBA", (target_size, target_size), (0, 0, 0, 0))
    inner_size = int(target_size * 0.78)
    resized = square_img.resize((inner_size, inner_size), Image.Resampling.LANCZOS)
    rounded = add_rounded_corners(resized, 0.20)
    offset = (target_size - inner_size) // 2
    canvas.paste(rounded, (offset, offset), rounded)
    return canvas


def make_splash(full_img: Image.Image, target_w: int, target_h: int) -> Image.Image:
    """Preenche splash portrait ou landscape de forma elegante mantendo o R centralizado."""
    fitted = ImageOps.fit(
        full_img.convert("RGB"),
        (target_w, target_h),
        method=Image.Resampling.LANCZOS,
        centering=(0.5, 0.46),
    )
    return fitted


def main() -> None:
    if len(sys.argv) > 1:
        source_arg = Path(sys.argv[1])
        SRC_DEFAULT.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source_arg, SRC_DEFAULT)

    if not SRC_DEFAULT.exists():
        raise FileNotFoundError(f"Capa oficial não encontrada em {SRC_DEFAULT}")

    full_img = Image.open(SRC_DEFAULT).convert("RGBA")
    square_base = make_square_crop(full_img, zoom=1.08)

    # 1. Desktop build icons (.png + multi-res .ico)
    desktop_build = ROOT / "apps" / "desktop" / "build"
    desktop_build.mkdir(parents=True, exist_ok=True)

    icon_512 = add_rounded_corners(
        square_base.resize((512, 512), Image.Resampling.LANCZOS), 0.18
    )
    icon_512.save(desktop_build / "icon.png", format="PNG", optimize=True)

    icon_512.save(
        desktop_build / "icon.ico",
        format="ICO",
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )

    # 2. Web favicons (Desktop + Mobile)
    for app_name in ("desktop", "mobile"):
        pub_dir = ROOT / "apps" / app_name / "public"
        pub_dir.mkdir(parents=True, exist_ok=True)
        fav = add_rounded_corners(
            square_base.resize((128, 128), Image.Resampling.LANCZOS), 0.22
        )
        fav.save(pub_dir / "favicon.png", format="PNG", optimize=True)

    # 3. Embedded UI logo (packages/shared/src/core/brandLogoData.ts)
    ui_logo = add_rounded_corners(
        square_base.resize((128, 128), Image.Resampling.LANCZOS), 0.22
    )
    buf = io.BytesIO()
    ui_logo.save(buf, format="PNG", optimize=True)
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    logo_ts = ROOT / "packages" / "shared" / "src" / "core" / "brandLogoData.ts"
    logo_ts.write_text(
        f"// Auto-generated from assets/brand-cover.jpg by scripts/apply-brand-artwork.py\n"
        f"export const RAFZ_BRAND_LOGO_DATA_URI = 'data:image/png;base64,{b64}';\n",
        encoding="utf-8",
    )

    # 4. Android mipmap icons
    res_dir = ROOT / "apps" / "mobile" / "android" / "app" / "src" / "main" / "res"
    mipmap_specs = {
        "mipmap-mdpi": (48, 108),
        "mipmap-hdpi": (72, 162),
        "mipmap-xhdpi": (96, 216),
        "mipmap-xxhdpi": (144, 324),
        "mipmap-xxxhdpi": (192, 432),
    }

    for folder, (launcher_px, fg_px) in mipmap_specs.items():
        target_dir = res_dir / folder
        target_dir.mkdir(parents=True, exist_ok=True)

        sq = square_base.resize((launcher_px, launcher_px), Image.Resampling.LANCZOS)
        add_rounded_corners(sq, 0.20).save(target_dir / "ic_launcher.png", format="PNG", optimize=True)
        make_circle(sq).save(target_dir / "ic_launcher_round.png", format="PNG", optimize=True)
        make_adaptive_foreground(square_base, fg_px).save(
            target_dir / "ic_launcher_foreground.png", format="PNG", optimize=True
        )

    # 5. Android splash screens (preserve exact dimensions of every existing splash.png)
    splash_count = 0
    for splash_path in res_dir.rglob("splash.png"):
        with Image.open(splash_path) as existing:
            tw, th = existing.size
        make_splash(full_img, tw, th).save(splash_path, format="PNG", optimize=True)
        splash_count += 1

    print(
        f"Arte oficial aplicada com sucesso! Desktop icon.png/ico, UI logo ({len(b64)} b64 chars), "
        f"5 densidades Android mipmap e {splash_count} splash screens."
    )


if __name__ == "__main__":
    main()
