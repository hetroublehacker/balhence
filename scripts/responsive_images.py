#!/usr/bin/env python3
"""Make smaller WebP copies of the research images and describe them for <picture>.

The JPEG and PNG originals are never modified. Social cards need them, and the
archive import manifest locks their bytes. Browsers that support WebP download
the copy that fits the space; every other client keeps using the original.

    python3 scripts/responsive_images.py            create missing copies
    python3 scripts/responsive_images.py --force    recreate every copy
    python3 scripts/responsive_images.py --check    confirm copies exist and fit
"""

from __future__ import annotations

import argparse
import io
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
RESEARCH = ROOT / "assets/research"

# Covers are 1200x630 illustrations. Article images are mostly screenshots, so
# they keep a larger copy that stays legible when a reader zooms in.
# The 800px cover suits 2x phones and standard desktop screens, which would
# otherwise download the full 1200px file to fill about 720 pixels.
COVER_PREFIXES = ("archive-", "field-note-")
COVER_WIDTHS = (640, 800, 1200)
ARTICLE_WIDTHS = (720, 1440)

# Grainy illustrations need a lower setting before WebP beats a tuned JPEG, so
# each image steps down only as far as it must to be worth publishing.
COVER_QUALITIES = (76, 70, 64)
ARTICLE_QUALITIES = (84, 78, 72)
MINIMUM_ORIGINAL_BYTES = 40_000
MAXIMUM_RELATIVE_SIZE = 0.8
WORKERS = 6

ARTICLE_SIZES = "(max-width: 760px) calc(100vw - 32px), 720px"
CARD_SIZES = "(max-width: 900px) 306px, (max-width: 1200px) 42vw, 500px"


def is_cover(path: Path) -> bool:
    return path.name.startswith(COVER_PREFIXES)


def originals() -> list[Path]:
    return sorted(path for path in RESEARCH.iterdir() if path.suffix.lower() in {".jpg", ".jpeg", ".png"})


def copy_path(original: Path, width: int) -> Path:
    return original.with_name(f"{original.stem}-{width}.webp")


def candidate_widths(original: Path) -> list[int]:
    with Image.open(original) as image:
        natural = image.width
    wanted = COVER_WIDTHS if is_cover(original) else ARTICLE_WIDTHS
    # Never enlarge. A narrow screenshot gets one copy at its own width.
    return sorted({min(width, natural) for width in wanted})


def save(image, **options) -> bytes:
    buffer = io.BytesIO()
    image.save(buffer, "WEBP", method=6, **options)
    return buffer.getvalue()


def encode(original: Path) -> dict[int, bytes]:
    """Return the copies worth publishing for one original, keyed by width."""
    limit = original.stat().st_size * MAXIMUM_RELATIVE_SIZE
    widths = candidate_widths(original)
    with Image.open(original) as source:
        full = source.convert("RGBA" if "A" in source.getbands() else "RGB")
    if full.mode == "RGBA" and full.getchannel("A").getextrema() == (255, 255):
        full = full.convert("RGB")

    chosen: dict[int, bytes] = {}
    for width in reversed(widths):
        image = full
        if width < full.width:
            image = full.resize((width, round(full.height * width / full.width)), Image.LANCZOS)
        payload = b""
        for quality in COVER_QUALITIES if is_cover(original) else ARTICLE_QUALITIES:
            payload = save(image, quality=quality)
            if len(payload) <= limit:
                break
        if not is_cover(original):
            # Flat interface screenshots are often smaller, and sharper, without loss.
            payload = min(payload, save(image, lossless=True, quality=90), key=len)
        if width == widths[-1]:
            # A <picture> source replaces the original on every screen, so narrow
            # copies are only safe when the full-width copy is published too.
            if len(payload) > limit:
                return {}
        elif len(payload) >= min(map(len, chosen.values())):
            # A wider copy that is also lighter always wins.
            continue
        chosen[width] = payload
    return chosen


def build(force: bool = False) -> list[Path]:
    pending = [
        original for original in originals()
        if original.stat().st_size >= MINIMUM_ORIGINAL_BYTES
        and (force or not copies(f"/{original.relative_to(ROOT).as_posix()}"))
    ]
    written = []
    with ProcessPoolExecutor(max_workers=WORKERS) as pool:
        for original, chosen in zip(pending, pool.map(encode, pending)):
            for stale in copies(f"/{original.relative_to(ROOT).as_posix()}"):
                (ROOT / stale[0].lstrip("/")).unlink()
            for width, payload in sorted(chosen.items()):
                target = copy_path(original, width)
                target.write_bytes(payload)
                written.append(target)
    return written


def copies(source: str) -> list[tuple[str, int]]:
    """Return the published (url, width) WebP copies for one local image URL."""
    original = ROOT / source.lstrip("/")
    found = []
    for target in original.parent.glob(f"{original.stem}-*.webp"):
        width = target.stem[len(original.stem) + 1:]
        if width.isdigit():
            found.append((f"/{target.relative_to(ROOT).as_posix()}", int(width)))
    return sorted(found, key=lambda item: item[1])


def srcset(source: str) -> str:
    return ", ".join(f"{url} {width}w" for url, width in copies(source))


def wrap(soup, image, sizes: str) -> bool:
    """Put one BeautifulSoup <img> inside <picture>. Running it twice is safe."""
    if image.parent.name == "picture":
        return False
    candidates = srcset(image["src"])
    if not candidates:
        return False
    picture = soup.new_tag("picture")
    source = soup.new_tag("source")
    source["type"] = "image/webp"
    source["srcset"] = candidates
    source["sizes"] = sizes
    image.wrap(picture)
    picture.insert(0, source)
    return True


def picture_html(image_html: str, source: str, sizes: str) -> str:
    """The same markup for templates that assemble plain strings."""
    candidates = srcset(source)
    if not candidates:
        return image_html
    return f'<picture><source type="image/webp" srcset="{candidates}" sizes="{sizes}">{image_html}</picture>'


def check() -> list[str]:
    problems = []
    for original in originals():
        available = copies(f"/{original.relative_to(ROOT).as_posix()}")
        if available and available[-1][1] != candidate_widths(original)[-1]:
            problems.append(f"{original.name}: the full-width copy is missing")
        for url, width in available:
            target = ROOT / url.lstrip("/")
            with Image.open(original) as before, Image.open(target) as after:
                if after.format != "WEBP" or after.width != width:
                    problems.append(f"{target.name}: not a {width}px WebP")
                if abs(after.height - round(before.height * width / before.width)) > 1:
                    problems.append(f"{target.name}: aspect ratio differs from {original.name}")
            if target.stat().st_size >= original.stat().st_size:
                problems.append(f"{target.name}: larger than {original.name}")
    return problems


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--check", action="store_true", help="Validate the existing copies without writing")
    parser.add_argument("--force", action="store_true", help="Recreate copies that already exist")
    args = parser.parse_args()
    if args.check:
        problems = check()
        if problems:
            raise SystemExit("\n".join(problems))
        print("Responsive image copies are valid")
        return
    written = build(force=args.force)
    for target in written:
        print(f"{target.relative_to(ROOT)}: {target.stat().st_size // 1024} KB")
    print(f"Wrote {len(written)} WebP copies")


if __name__ == "__main__":
    main()
