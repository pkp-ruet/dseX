"""Draw the TopStockBD app icons from the brand mark (components/ui/BrandMark.tsx).

The mark is a "T" whose crossbar rises to the right, white on the primary blue.
Run after changing the mark:  py scripts/make-brand-icons.py  (from frontend/)

Writes public/icons/icon-192.png, icon-512.png, icon-512-maskable.png,
badge-96.png, app/apple-icon.png, app/favicon.ico and app/icon.svg.
"""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
BLUE = (30, 91, 176, 255)  # --primary #1E5BB0
WHITE = (255, 255, 255, 255)
SS = 8  # supersampling for smooth edges

# The mark on a 32-unit square (same numbers as BrandMark.tsx).
BAR = [(7.5, 12.2), (24.5, 8.0), (24.5, 11.6), (7.5, 15.8)]
STEM = (14.2, 11.4, 3.6, 14.0, 1.2)  # x, y, w, h, rx
TILE_RX = 8.0


def draw(size: int, *, tile: str, glyph_scale: float = 1.0, glyph=WHITE, bg=BLUE) -> Image.Image:
    """tile: "round" (rounded square, clear corners), "full" (edge to edge) or "none"."""
    big = size * SS
    u = big / 32.0
    im = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if tile == "round":
        d.rounded_rectangle([0, 0, big - 1, big - 1], radius=TILE_RX * u, fill=bg)
    elif tile == "full":
        d.rectangle([0, 0, big, big], fill=bg)

    def pt(x: float, y: float) -> tuple[float, float]:
        return ((16 + (x - 16) * glyph_scale) * u, (16 + (y - 16) * glyph_scale) * u)

    d.polygon([pt(x, y) for x, y in BAR], fill=glyph)
    x, y, w, h, rx = STEM
    x0, y0 = pt(x, y)
    x1, y1 = pt(x + w, y + h)
    d.rounded_rectangle([x0, y0, x1, y1], radius=rx * u * glyph_scale, fill=glyph)
    return im.resize((size, size), Image.LANCZOS)


def main() -> None:
    icons = ROOT / "public" / "icons"
    draw(192, tile="round").save(icons / "icon-192.png")
    draw(512, tile="round").save(icons / "icon-512.png")
    # Maskable: edge-to-edge colour, the glyph inside the 80% safe circle.
    draw(512, tile="full", glyph_scale=0.72).save(icons / "icon-512-maskable.png")
    # Android notification badge: the glyph alone, white on clear (the system tints it).
    draw(96, tile="none", glyph_scale=1.25).save(icons / "badge-96.png")
    # iOS rounds the corners itself, so the home-screen icon is a full square.
    draw(180, tile="full", glyph_scale=0.86).convert("RGB").save(ROOT / "app" / "apple-icon.png")
    fav = draw(256, tile="round")
    fav.save(ROOT / "app" / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])

    x, y, w, h, rx = STEM
    bar = " ".join(f"{px:g},{py:g}" for px, py in BAR)
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 32 32">'
        '<rect width="32" height="32" rx="8" fill="#1E5BB0"/>'
        f'<polygon points="{bar}" fill="#fff"/>'
        f'<rect x="{x:g}" y="{y:g}" width="{w:g}" height="{h:g}" rx="{rx:g}" fill="#fff"/>'
        "</svg>\n"
    )
    (ROOT / "app" / "icon.svg").write_text(svg, encoding="utf-8")
    print("icons written")


if __name__ == "__main__":
    main()
