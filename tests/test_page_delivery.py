"""Checks for what a visitor downloads, and for prices that must agree.

Fonts, image copies, embeds and the PDF library were changed to make pages
lighter. These checks fail if a later edit quietly brings the old weight back.
Standard library only; no network access.
"""

from __future__ import annotations

import base64
import hashlib
from html import unescape
from html.parser import HTMLParser
import re
import unittest
from urllib.parse import urlsplit

from build_public import PUBLIC_FILES, PUBLIC_FILE_SET, REDIRECTS, SOURCE_ROOT

# Retired addresses load nothing and only forward, so the delivery rules do not apply to them.
HTML_PAGES = tuple(
    relative for relative in PUBLIC_FILES if relative.endswith(".html") and relative not in REDIRECTS
)
STYLESHEETS = tuple(relative for relative in PUBLIC_FILES if relative.endswith(".css"))
PRICE = re.compile(r"\$\d{1,3}(?:,\d{3})+|\$\d{3,}")

# Each page that sells one of the priced scopes, and its cards on /pricing.
PRICE_CARDS = {
    "web-application-penetration-testing.html": ("Release Security Check", "Web & API Pentest Sprint"),
    "api-penetration-testing.html": ("Web & API Pentest Sprint",),
    "saas-penetration-testing.html": ("SaaS Pentest",),
    "ai-llm-penetration-testing.html": ("AI & LLM application pentest",),
    "cloud-penetration-testing.html": ("Cloud pentest",),
    "network-penetration-testing.html": ("External network pentest", "Internal network pentest"),
    "penetration-testing-as-a-service.html": ("Web & API Pentest Sprint", "SaaS Pentest", "Release assurance"),
}

# Worked examples: totals that do not appear in the price list, and their parts.
PRICE_EXAMPLES = {
    "penetration-testing-as-a-service.html": {
        "$11,500": ("$5,500", "$2,000", "$2,000", "$2,000"),
    },
    "penetration-testing-for-startups.html": {
        "$6,250": ("$5,500", "$750"),
    },
    "insights/ptaas-vs-annual-penetration-test.html": {
        "$9,500": ("$5,500", "$2,000", "$2,000"),
        "$11,500": ("$5,500", "$2,000", "$2,000", "$2,000"),
        "$6,000": ("$2,000", "$2,000", "$2,000"),
    },
    "insights/web-api-pentest-cost-scope-guide.html": {
        "$7,250": ("$5,500", "$1,000", "$750"),
    },
}


def read(relative: str) -> str:
    return (SOURCE_ROOT / relative).read_text(encoding="utf-8")


def local_file(url: str) -> str:
    return urlsplit(url).path.lstrip("/")


def webp_size(data: bytes) -> tuple[int, int]:
    """Read the pixel size from a WebP header (lossy, lossless or extended)."""
    if data[:4] != b"RIFF" or data[8:12] != b"WEBP":
        raise ValueError("not a WebP file")
    kind = data[12:16]
    if kind == b"VP8X":
        return 1 + int.from_bytes(data[24:27], "little"), 1 + int.from_bytes(data[27:30], "little")
    if kind == b"VP8L":
        bits = int.from_bytes(data[21:25], "little")
        return (bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1
    if kind == b"VP8 ":
        return int.from_bytes(data[26:28], "little") & 0x3FFF, int.from_bytes(data[28:30], "little") & 0x3FFF
    raise ValueError(f"unknown WebP chunk {kind!r}")


def luminance(color: str) -> float:
    value = color.lstrip("#")
    if len(value) == 3:
        value = "".join(character * 2 for character in value)
    channels = [int(value[index:index + 2], 16) / 255 for index in (0, 2, 4)]
    linear = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]


def contrast(first: str, second: str) -> float:
    high, low = sorted((luminance(first), luminance(second)), reverse=True)
    return (high + 0.05) / (low + 0.05)


class Markup(HTMLParser):
    """Collect pictures, frames, scripts, preloads and visible text."""

    HIDDEN = {"script", "style", "template"}

    def __init__(self, source: str):
        super().__init__(convert_charrefs=True)
        self.pictures: list[dict] = []
        self.frames: list[dict[str, str]] = []
        self.scripts: list[dict[str, str]] = []
        self.links: list[dict[str, str]] = []
        self.descriptions: list[str] = []
        self.text: list[str] = []
        self.structured: list[str] = []
        self._picture = None
        self._hidden = 0
        self._json = False
        self.feed(source)

    def handle_starttag(self, tag, attrs):
        values = {key: value or "" for key, value in attrs}
        if tag in self.HIDDEN:
            self._hidden += 1
        if tag == "picture":
            self._picture = {"sources": [], "image": None}
            self.pictures.append(self._picture)
        elif tag == "source" and self._picture is not None:
            self._picture["sources"].append(values)
        elif tag == "img" and self._picture is not None:
            self._picture["image"] = values
        elif tag == "iframe":
            self.frames.append(values)
        elif tag == "script":
            self.scripts.append(values)
            self._json = values.get("type") == "application/ld+json"
        elif tag == "link":
            self.links.append(values)
        elif tag == "meta" and (values.get("name") or values.get("property", "")).endswith("description"):
            self.descriptions.append(values.get("content", ""))

    def handle_endtag(self, tag):
        if tag in self.HIDDEN:
            self._hidden -= 1
        if tag == "picture":
            self._picture = None
        if tag == "script":
            self._json = False

    def handle_data(self, data):
        if not self._hidden:
            self.text.append(data)
        elif self._json:
            self.structured.append(data)


class PageDeliveryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pages = {relative: Markup(read(relative)) for relative in HTML_PAGES}

    def test_font_faces_live_in_one_stylesheet_and_their_files_are_published(self):
        declared = [relative for relative in STYLESHEETS if "@font-face" in read(relative)]
        self.assertEqual(declared, ["styles.css"], "A second @font-face overrides the character ranges")
        faces = re.findall(r"@font-face\s*{(.*?)}", read("styles.css"), re.DOTALL)
        files = [local_file(url) for face in faces for url in re.findall(r'url\("([^"]+)"\)', face)]
        self.assertGreater(len(files), 0)
        for relative in files:
            with self.subTest(font=relative):
                self.assertIn(relative, PUBLIC_FILE_SET)
                self.assertEqual((SOURCE_ROOT / relative).read_bytes()[:4], b"wOF2")
        for relative, page in self.pages.items():
            preloads = [link["href"] for link in page.links if link.get("as") == "font"]
            with self.subTest(page=relative):
                self.assertTrue(set(map(local_file, preloads)) <= set(files), "A preloaded font is never used")

    def test_retired_text_ring_animation_is_neither_loaded_nor_published(self):
        # The 30 December 2026 redesign dropped the animated text ring from every page.
        for relative in ("type-field.css", "type-field.js", "vendor/threeui/LICENSE.txt"):
            with self.subTest(file=relative):
                self.assertNotIn(relative, PUBLIC_FILE_SET)
        for relative in HTML_PAGES:
            with self.subTest(page=relative):
                self.assertNotIn("type-field", read(relative))
        for relative in STYLESHEETS:
            with self.subTest(stylesheet=relative):
                self.assertNotIn("type-field", read(relative))

    def test_webp_copies_exist_at_the_width_they_advertise(self):
        checked = set()
        for relative, page in self.pages.items():
            for picture in page.pictures:
                image = picture["image"]
                with self.subTest(page=relative, image=(image or {}).get("src")):
                    self.assertIsNotNone(image)
                    self.assertIn(local_file(image["src"]), PUBLIC_FILE_SET)
                    width, height = int(image["width"]), int(image["height"])
                    for source in picture["sources"]:
                        self.assertEqual(source.get("type"), "image/webp")
                        self.assertTrue(source.get("sizes"))
                        widths = []
                        for candidate in source["srcset"].split(","):
                            url, descriptor = candidate.split()
                            name = local_file(url)
                            self.assertIn(name, PUBLIC_FILE_SET)
                            shown = webp_size((SOURCE_ROOT / name).read_bytes())
                            self.assertEqual(f"{shown[0]}w", descriptor, name)
                            # Same shape, allowing for rounding to whole pixels.
                            self.assertLessEqual(abs(shown[0] * height / width - shown[1]), 1, name)
                            widths.append(shown[0])
                            checked.add(name)
                        self.assertEqual(widths, sorted(widths))
                        self.assertGreaterEqual(widths[-1], min(width, 1200), "The largest copy is too small")
        published = {name for name in PUBLIC_FILES if name.startswith("assets/research/") and name.endswith(".webp")}
        self.assertEqual(checked, published, "Every published article WebP should be used by a page")

    def test_archive_embeds_contact_nobody_until_the_reader_asks(self):
        frames = [(relative, frame) for relative, page in self.pages.items() for frame in page.frames if "srcdoc" in frame]
        self.assertGreater(len(frames), 0)
        for relative, frame in frames:
            with self.subTest(page=relative):
                self.assertNotIn("src", frame)
                self.assertNotIn("<script", frame["srcdoc"])
                self.assertEqual(frame["srcdoc"].count("<a href="), 1)
                self.assertIn('<a href="https://cdn.embedly.com/', frame["srcdoc"])
                self.assertTrue(frame.get("title"))
        for relative, page in self.pages.items():
            for frame in page.frames:
                with self.subTest(page=relative, frame=frame.get("src")):
                    self.assertFalse(urlsplit(frame.get("src", "")).netloc, "A frame would load a third party at once")

    def test_scope_planner_loads_its_pdf_library_only_on_request(self):
        scripts = self.pages["scope-builder.html"].scripts
        self.assertFalse([script for script in scripts if "jspdf" in script.get("src", "")])
        loader = [script for script in scripts if "data-pdf-library" in script]
        self.assertEqual(len(loader), 1)
        library = local_file(loader[0]["data-pdf-library"])
        self.assertIn(library, PUBLIC_FILE_SET)
        digest = base64.b64encode(hashlib.sha384((SOURCE_ROOT / library).read_bytes()).digest()).decode()
        self.assertEqual(loader[0]["data-pdf-integrity"], f"sha384-{digest}")

    def test_every_quoted_price_is_on_the_pricing_page(self):
        published = set(PRICE.findall(" ".join(self.pages["pricing.html"].text)))
        self.assertIn("$3,500", published)
        amount = lambda price: int(price.lstrip("$").replace(",", ""))
        for relative, page in self.pages.items():
            if relative.startswith("research/"):
                continue
            examples = PRICE_EXAMPLES.get(relative, {})
            quoted = set(PRICE.findall(" ".join(page.text + page.descriptions + page.structured)))
            with self.subTest(page=relative):
                self.assertEqual(quoted - published - set(examples), set(), "Update this page or pricing.html")
                for total, parts in examples.items():
                    self.assertIn(total, quoted)
                    self.assertTrue(set(parts) <= published, f"{total} uses a price that is no longer published")
                    self.assertEqual(sum(map(amount, parts)), amount(total))

    def test_service_pages_quote_the_price_of_their_own_scope(self):
        cards = {}
        for article in re.findall(r"<article.*?</article>", read("pricing.html"), re.DOTALL):
            name = re.search(r"<h3[^>]*>([^<]+)</h3>", article)
            price = re.search(r"<strong>(?:From )?(\$[\d,]+)", article)
            if name and price:
                cards[unescape(name.group(1)).strip()] = price.group(1)
        for relative, names in PRICE_CARDS.items():
            text = " ".join(self.pages[relative].text)
            for name in names:
                with self.subTest(page=relative, card=name):
                    self.assertIn(name, cards)
                    self.assertIn(cards[name], text)

    def test_every_table_can_become_labelled_rows_on_a_phone(self):
        """flow.js names each cell from the header row, which needs a title and rows of equal length."""
        checked = 0
        for relative in HTML_PAGES:
            for table in re.findall(r'<table class="scope-table".*?</table>', read(relative), re.S):
                with self.subTest(page=relative, table=re.sub(r"<[^>]+>|\s+", " ", table)[:70]):
                    rows = [len(re.findall(r"<t[hd]\b", row)) for row in re.findall(r"<tr\b.*?</tr>", table, re.S)]
                    self.assertEqual(len(set(rows)), 1, "Every row needs one cell for each column")
                    self.assertRegex(table, r"<caption\b[^>]*>[^<\s]")
                    if rows[0] > 2:
                        self.assertRegex(table, r"<thead>\s*<tr>\s*<th scope=\"col\">[^<\s]")
                    checked += 1
        self.assertGreater(checked, 70)

    def test_text_colors_meet_the_aa_contrast_ratio(self):
        styles = read("styles.css")

        def theme(selector: str) -> dict[str, str]:
            block = re.search(rf"^{re.escape(selector)} {{(.*?)^}}", styles, re.DOTALL | re.MULTILINE).group(1)
            return dict(re.findall(r"--([\w-]+):\s*(#[0-9a-fA-F]{3,6});", block))

        dark = theme(":root")
        light = {**dark, **theme(':root[data-theme="light"]')}
        self.assertNotEqual(dark["paper"], light["paper"])
        for name, tokens in (("dark", dark), ("light", light)):
            pairs = [(text, surface) for text in ("ink", "ink-soft", "muted") for surface in ("card", "paper", "paper-deep")]
            pairs += [("error-ink", "error-soft"), ("warn-ink", "paper-deep"), ("mark-ink", "mark"), ("mark", "night"), ("mark", "night-2")]
            for text, surface in pairs:
                with self.subTest(theme=name, text=text, surface=surface):
                    self.assertGreaterEqual(contrast(tokens[text], tokens[surface]), 4.5)
        # Ink plates carry white and grey text on either ink ground, in both themes.
        for text in ("#ffffff", "#a9a9ad"):
            for surface in ("night", "night-2"):
                with self.subTest(text=text, surface=surface):
                    self.assertGreaterEqual(contrast(text, dark[surface]), 4.5)
        tokens = dark
        # The sample report sets its own small text on ink panels and on status tags.
        report = read("report-explorer.css")
        for report_color in ("#b6b6ba", "#d8d8d4", "#ecece8", "#f4f4f2"):
            with self.subTest(report_color=report_color):
                self.assertIn(f"color: {report_color};", report)
                self.assertGreaterEqual(contrast(report_color, tokens["night"]), 4.5)
        for tag_color, surface in (
            ("#06281c", "success"), ("#2b130d", "danger"), ("#2b130d", "warning"), ("#2b1c05", "warning"),
        ):
            with self.subTest(tag_color=tag_color, surface=surface):
                self.assertIn(f"color: {tag_color};", report)
                self.assertIn(f"background: var(--{surface});", report)
                self.assertGreaterEqual(contrast(tag_color, tokens[surface]), 4.5)


if __name__ == "__main__":
    unittest.main()
