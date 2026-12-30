#!/usr/bin/env python3
"""Build every other form of the logo from favicon.svg.

- PNG and ICO icons, for browsers, home screens and Organization schema.
- logo-lockup.svg: the mark with the wordmark drawn as outlines, in the exact
  proportions of the site header. Documents use it because they cannot load the
  site's fonts; scope-pdf.js carries the same path data.

    python3 -m pip install -r requirements-maintainer.txt
    python3 scripts/build-brand-icons.py
"""

from __future__ import annotations

import re
from io import BytesIO
from pathlib import Path

try:
    import brotli  # noqa: F401 - fontTools needs it to read WOFF2
    import cairosvg
    from fontTools.pens.basePen import BasePen
    from fontTools.pens.transformPen import TransformPen
    from fontTools.svgLib.path import parse_path
    from fontTools.ttLib import TTFont
    from fontTools.varLib import instancer
    from PIL import Image
except ImportError as error:  # pragma: no cover - maintainer-only utility
    raise SystemExit("Pillow, CairoSVG, fontTools and Brotli are required to rebuild the logo files") from error


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "favicon.svg"
WORDMARK_FONT = ROOT / "vendor/fonts/bh-sans-core.woff2"
WORDMARK = "Balhence"
# The header logo in CSS pixels (.brand and .brand-mark in styles.css).
TILE, GAP, FONT_SIZE, TRACKING, WEIGHT = 28, 10, 16.96, -0.012, 600
UNITS = 512  # side of the tile in the drawing


class PathPen(BasePen):
    """Record absolute M, L, C and Z commands with whole-number coordinates."""

    def __init__(self, glyphs=None) -> None:
        super().__init__(glyphs)
        self.commands: list[str] = []

    def _add(self, letter: str, *points) -> None:
        self.commands.append(letter + " ".join(f"{round(x)} {round(y)}" for x, y in points))

    def _moveTo(self, point) -> None:
        self._add("M", point)

    def _lineTo(self, point) -> None:
        self._add("L", point)

    def _curveToOne(self, one, two, three) -> None:
        self._add("C", one, two, three)

    def _closePath(self) -> None:
        self.commands.append("Z")

    def path(self) -> str:
        return "".join(self.commands)


def render(size: int) -> Image.Image:
    # The favicon source fills its complete square. RGB makes every exported
    # pixel opaque, including corners, before a search surface crops it.
    png = cairosvg.svg2png(url=str(SOURCE), output_width=size, output_height=size)
    return Image.open(BytesIO(png)).convert("RGB")


def mark_paths() -> list[str]:
    """The letter and the slash, in that order, as absolute commands."""
    paths = []
    for definition in re.findall(r'<path\b[^>]*\sd="([^"]+)"', SOURCE.read_text(encoding="utf-8")):
        pen = PathPen()
        parse_path(definition, pen)
        paths.append(pen.path())
    if len(paths) != 2:
        raise SystemExit(f"{SOURCE.name} must draw the letter and the slash, in that order")
    return paths


def wordmark_path() -> tuple[str, int]:
    """Outlines of the wordmark beside the tile, and the drawing's full width."""
    font = instancer.instantiateVariableFont(TTFont(WORDMARK_FONT), {"wght": WEIGHT})
    glyphs, names = font.getGlyphSet(), font.getBestCmap()
    scale = UNITS / TILE
    size = FONT_SIZE * scale
    em = font["head"].unitsPerEm
    # Capitals centred on the tile; the header is within a pixel of this.
    baseline = UNITS / 2 + font["OS/2"].sCapHeight / em * size / 2
    x, pen = (TILE + GAP) * scale, PathPen(glyphs)
    for character in WORDMARK:
        glyph = glyphs[names[ord(character)]]
        glyph.draw(TransformPen(pen, (size / em, 0, 0, -size / em, x, baseline)))
        x += (glyph.width / em + TRACKING) * size
    return pen.path(), round(x - TRACKING * size)


def lockup() -> str:
    letter, slash = mark_paths()
    wordmark, width = wordmark_path()
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {UNITS}">
  <title>Balhence</title>
  <rect width="{UNITS}" height="{UNITS}" fill="#0b0b0c"/>
  <path id="letter" fill="#ffffff" fill-rule="evenodd" d="{letter}"/>
  <path id="slash" fill="#f6ef3a" d="{slash}"/>
  <path id="wordmark" fill="currentColor" d="{wordmark}"/>
</svg>
"""


def main() -> None:
    for filename, size in (
        ("favicon.png", 96),
        ("apple-touch-icon.png", 180),
        ("icon-192.png", 192),
        ("logo.png", 512),
    ):
        render(size).save(ROOT / filename, optimize=True)
    render(512).save(
        ROOT / "favicon.ico",
        format="ICO",
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )
    (ROOT / "logo-lockup.svg").write_text(lockup(), encoding="utf-8")
    print("Built the PNG and ICO icons and logo-lockup.svg from favicon.svg")


if __name__ == "__main__":
    main()
