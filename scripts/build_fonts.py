#!/usr/bin/env python3
"""Subset the self-hosted fonts to the characters and weights this site uses.

Every published page is ASCII-only, so the first file a browser loads carries
printable ASCII and the punctuation browsers insert themselves: list bullets,
automatic hyphens and ellipses. The upstream Latin files stay in place, and the
stylesheet offers them for other characters, such as a name typed into a form.
Optical size stays variable, so text looks the same.

    python3 -m pip install -r requirements-maintainer.txt
    python3 scripts/build_fonts.py

All three families use the SIL Open Font License. Newsreader declares no
Reserved Font Name, so its subset keeps the name. IBM Plex reserves the name
"Plex" for unmodified copies, so its subsets are renamed inside the font file
and on disk (BH Sans, BH Mono), and the stylesheet uses those names too.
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
# Each entry: the weight range to keep (None keeps the file as it is) and, for a
# family with a Reserved Font Name, the name its modified copy must carry and the
# file name it is saved under.
# Dropping unused Newsreader weights halves the file and moves text by no more
# than a rounding error. The text face keeps 400-700 so bold text is never faked.
FAMILIES = {
    "ibm-plex-sans": ((400, 700), ("IBM Plex Sans", "BH Sans", "bh-sans")),
    "ibm-plex-mono-400": (None, ("IBM Plex Mono", "BH Mono", "bh-mono-400")),
    "ibm-plex-mono-500": (None, ("IBM Plex Mono", "BH Mono", "bh-mono-500")),
    "newsreader": ((400, 600), None),
    "newsreader-italic": ((400, 600), None),
}
RENAMED_RECORDS = (1, 3, 4, 6, 16, 18, 21, 25)  # family, unique, full and PostScript names


def rename(font: TTFont, old: str, new: str) -> None:
    """Give a modified copy its own name. Copyright, trademark and license records stay."""
    for record in font["name"].names:
        if record.nameID in RENAMED_RECORDS:
            text = record.toUnicode()
            record.string = text.replace(old, new).replace(old.replace(" ", ""), new.replace(" ", ""))


def build(name: str, weights: tuple[int, int] | None, names: tuple[str, str, str] | None) -> Path:
    font = TTFont(FONTS / f"{name}-latin.woff2")
    if weights:
        font = instancer.instantiateVariableFont(font, {"wght": weights})
    if names:
        rename(font, names[0], names[1])
        # IBM Plex Sans only: glyphs without outlines, such as the space, have no
        # variation record once the weight range is narrowed, and the subsetter
        # needs one.
        if "gvar" in font:
            for glyph in font.getGlyphOrder():
                if glyph not in font["gvar"].variations:
                    font["gvar"].variations[glyph] = []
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
    target = FONTS / f"{names[2] if names else name}-core.woff2"
    font.flavor = "woff2"
    font.recalcTimestamp = False  # keep upstream's date, so a rebuild gives the same bytes
    font.save(target)
    return target


def main() -> None:
    for name, (weights, names) in FAMILIES.items():
        before = (FONTS / f"{name}-latin.woff2").stat().st_size
        target = build(name, weights, names)
        print(f"{target.name}: {before // 1024} KB -> {target.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
