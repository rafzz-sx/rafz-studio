#!/usr/bin/env python3
"""
Aplica o ícone oficial (do catálogo Rafz Studio) como ícone nativo Android
(mipmap-* legacy + adaptive icon mipmap-anydpi-v26 + splash screens existentes).

Uso:
  python scripts/apply-app-android-icon.py <icon_path> <android_res_dir> <bg_hex> [splash_source_path]
"""

from __future__ import annotations

import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageOps


def hex_to_rgba(hex_color: str) -> tuple[int, int, int, int]:
    h = hex_color.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)


def make_square(img: Image.Image) -> Image.Image:
    w, h = img.size
    side = min(w, h)
    left = (w - side) // 2
    top = (h - side) // 2
    return img.crop((left, top, left + side, top + side))


def add_rounded_corners(im: Image.Image, radius_ratio: float = 0.20) -> Image.Image:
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


def make_adaptive_foreground(square_img: Image.Image, target_size: int, bg_rgba: tuple[int, int, int, int]) -> Image.Image:
    """
    Gera foreground 108dp com a arte oficial perfeitamente enquadrada na safe-zone
    do Android Adaptive Icon (72dp visíveis) sobre o fundo contínuo da mesma cor,
    sem cortes nem bordas quadradas dentro de máscaras circulares/squircle.
    """
    canvas = Image.new("RGBA", (target_size, target_size), bg_rgba)
    inner_size = int(target_size * 0.74)
    resized = square_img.resize((inner_size, inner_size), Image.Resampling.LANCZOS)
    offset = (target_size - inner_size) // 2
    canvas.paste(resized, (offset, offset), resized)
    return canvas


def main() -> None:
    if len(sys.argv) < 4:
        print("Uso: python apply-app-android-icon.py <icon_path> <res_dir> <bg_hex> [splash_path]")
        sys.exit(1)

    icon_path = Path(sys.argv[1])
    res_dir = Path(sys.argv[2])
    bg_hex = sys.argv[3]
    splash_path_arg = Path(sys.argv[4]) if len(sys.argv) > 4 else None

    if not icon_path.exists():
        raise FileNotFoundError(f"Ícone não encontrado: {icon_path}")

    bg_rgba = hex_to_rgba(bg_hex)
    src_img = make_square(Image.open(icon_path).convert("RGBA"))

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

        sq = src_img.resize((launcher_px, launcher_px), Image.Resampling.LANCZOS)
        add_rounded_corners(sq, 0.20).save(target_dir / "ic_launcher.png", format="PNG", optimize=True)
        make_circle(sq).save(target_dir / "ic_launcher_round.png", format="PNG", optimize=True)
        make_adaptive_foreground(src_img, fg_px, bg_rgba).save(
            target_dir / "ic_launcher_foreground.png", format="PNG", optimize=True
        )

    # Adaptive icon XMLs (Android 8+)
    anydpi_dir = res_dir / "mipmap-anydpi-v26"
    anydpi_dir.mkdir(parents=True, exist_ok=True)
    adaptive_xml = (
        '<?xml version="1.0" encoding="utf-8"?>\n'
        '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
        '    <background android:drawable="@color/ic_launcher_background" />\n'
        '    <foreground android:drawable="@mipmap/ic_launcher_foreground" />\n'
        '</adaptive-icon>\n'
    )
    (anydpi_dir / "ic_launcher.xml").write_text(adaptive_xml, encoding="utf-8")
    (anydpi_dir / "ic_launcher_round.xml").write_text(adaptive_xml, encoding="utf-8")

    # Background color resource
    values_dir = res_dir / "values"
    values_dir.mkdir(parents=True, exist_ok=True)
    bg_xml = (
        '<?xml version="1.0" encoding="utf-8"?>\n'
        '<resources>\n'
        f'    <color name="ic_launcher_background">{bg_hex}</color>\n'
        '</resources>\n'
    )
    (values_dir / "ic_launcher_background.xml").write_text(bg_xml, encoding="utf-8")

    # Update existing splash screens if present
    splash_count = 0
    if splash_path_arg and splash_path_arg.exists():
        splash_src = Image.open(splash_path_arg).convert("RGB")
        for existing_splash in res_dir.rglob("splash.png"):
            with Image.open(existing_splash) as cur:
                tw, th = cur.size
            fitted = ImageOps.fit(
                splash_src,
                (tw, th),
                method=Image.Resampling.LANCZOS,
                centering=(0.5, 0.5),
            )
            fitted.save(existing_splash, format="PNG", optimize=True)
            splash_count += 1

    print(
        f"Ícones Android aplicados em {res_dir} (5 densidades + anydpi-v26 + bg {bg_hex}, {splash_count} splashes)."
    )


if __name__ == "__main__":
    main()
