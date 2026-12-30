#!/usr/bin/env python3
"""Subset the self-hosted fonts to the characters and weights this site uses.

Every published page is ASCII-only, so the first file a browser loads carries
printable ASCII and the punctuation browsers insert themselves: list bullets,
automatic hyphens and ellipses. The upstream Latin files stay in place, and the
stylesheet offers them for other characters, such as a name typed into a form.
Optical size stays variable, so text looks the same.

    python3 -m pip install -r requirements-maintainer.txt
    python3 scripts/build_fonts.py

Both families use the SIL Open Font License without a Reserved Font Name, which
permits modified copies under the same name and license.
"""

from __future__ import annotations

from pathlib import Path

try:
    import brotli  # noqa: F401 - fontTools needs it to write WOFF2
    from fontTools import subset
    from fontTools.ttLib import TTFont
    from fontTools.varLib import instancer
except ImportError as error:  # pragma: no cover - maintainer-only utility
    raise SystemExit("fontTools and Brotli are required to rebuild the fonts") from error


FONTS = Path(__file__).resolve().parents[1] / "vendor/fonts"
CHARACTERS = [
    *range(0x20, 0x7F),
    0xA0,
    0x2010, 0x2013, 0x2014,  # hyphen and dashes
    0x2018, 0x2019, 0x201C, 0x201D,  # quotation marks
    0x2022, 0x2026,  # bullet and ellipsis
]
# Dropping unused Newsreader weights halves the file and moves text by no more
# than a rounding error. Bricolage Grotesque keeps its full range: its default is
# the heaviest weight, so a narrower range shifts letter spacing for a 4 KB gain.
FAMILIES = {
    "bricolage-grotesque": None,
    "newsreader": (400, 600),
    "newsreader-italic": (400, 600),
}


def build(name: str, weights: tuple[int, int] | None) -> Path:
    font = TTFont(FONTS / f"{name}-latin.woff2")
    if weights:
        font = instancer.instantiateVariableFont(font, {"wght": weights})
    options = subset.Options()
    options.layout_features = ["*"]
    options.name_IDs = ["*"]  # keeps the copyright and license records
    options.notdef_outline = True
    options.recalc_timestamp = False
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=CHARACTERS)
    subsetter.subset(font)
    missing = set(CHARACTERS) - set(font.getBestCmap())
    if missing - {0x2010}:  # upstream maps the hyphen to the ASCII hyphen-minus
        raise SystemExit(f"{name}: missing characters {sorted(map(hex, missing))}")
    target = FONTS / f"{name}-core.woff2"
    font.flavor = "woff2"
    font.save(target)
    return target


def main() -> None:
    for name, weights in FAMILIES.items():
        before = (FONTS / f"{name}-latin.woff2").stat().st_size
        target = build(name, weights)
        print(f"{target.name}: {before // 1024} KB -> {target.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
