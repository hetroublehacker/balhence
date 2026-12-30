"""One logo and one default theme, wherever the brand appears."""

from __future__ import annotations

import json
import re
import struct
import unittest
from html.parser import HTMLParser
from pathlib import Path

from build_public import PUBLIC_FILES, REDIRECTS


ROOT = Path(__file__).resolve().parents[1]
INK = "#0b0b0c"
LOGO = '<span class="brand-mark" aria-hidden="true">B/</span><span>Balhence</span>'
# The CTF keeps its terminal styling; forwarding pages load nothing.
PAGES = [name for name in PUBLIC_FILES if name.endswith(".html") and name != "ctf.html" and name not in REDIRECTS]


def read(name: str) -> str:
    return (ROOT / name).read_text(encoding="utf-8")


def outline(definition: str) -> str:
    """Rewrite path data as absolute M, L, C and Z commands, the form logo-lockup.svg uses."""
    parts = re.findall(r"[A-Za-z]|-?\d+(?:\.\d+)?", definition)
    result, x, y, start, handle, index, command = [], 0.0, 0.0, (0.0, 0.0), (0.0, 0.0), 0, ""

    def number() -> float:
        nonlocal index
        index += 1
        return float(parts[index - 1])

    while index < len(parts):
        if parts[index].isalpha():
            command = parts[index]
            index += 1
        base = (x, y) if command.islower() else (0.0, 0.0)
        kind = command.upper()
        if kind == "Z":
            result.append("Z")
            x, y = start
            continue
        if kind in "CS":
            count = 3 if kind == "C" else 2
            points = [(base[0] + number(), base[1] + number()) for _ in range(count)]
            if kind == "S":  # the first handle mirrors the last one of the previous curve
                points.insert(0, (2 * x - handle[0], 2 * y - handle[1]))
            handle = points[1]
        elif kind == "H":
            points = [(base[0] + number(), y)]
        elif kind == "V":
            points = [(x, base[1] + number())]
        elif kind in "ML":
            points = [(base[0] + number(), base[1] + number())]
        else:
            raise ValueError(f"Unexpected path command {command}")
        x, y = points[-1]
        letter = "C" if kind in "CS" else "M" if kind == "M" else "L"
        if letter == "M":
            start = (x, y)
            command = "l" if command == "m" else "L"
        result.append(letter + " ".join(f"{round(px)} {round(py)}" for px, py in points))
    # A line back to the start says the same as closing the shape.
    return re.sub(r"L(\d+ \d+)(?=Z)", lambda last: "" if f"M{last[1]}" in "".join(result) else last[0], "".join(result))


def drawn_paths(name: str) -> list[str]:
    return re.findall(r'<path\b[^>]*\sd="([^"]+)"', read(name))


class Head(HTMLParser):
    """Record the order of the tags that decide the first paint."""

    def __init__(self, source: str):
        super().__init__(convert_charrefs=True)
        self.metas: dict[str, str] = {}
        self.order: list[str] = []
        self.feed(source[: source.index("</head>")])

    def handle_starttag(self, tag, attrs):
        values = {key: value or "" for key, value in attrs}
        if tag == "meta" and "name" in values:
            self.metas[values["name"]] = values.get("content", "")
        if tag == "script" and values.get("src", "").startswith("/theme.js"):
            self.order.append("late theme" if {"async", "defer"} & values.keys() else "theme")
        if tag == "link" and values.get("rel") == "stylesheet":
            self.order.append("stylesheet")


class LogoTests(unittest.TestCase):
    def test_every_vector_copy_has_the_same_outlines(self):
        master = [outline(path) for path in drawn_paths("favicon.svg")]
        self.assertEqual(len(master), 2, "favicon.svg draws the letter and the slash")
        self.assertEqual([outline(path) for path in drawn_paths("logo.svg")], master)
        lockup = drawn_paths("logo-lockup.svg")
        self.assertEqual([outline(path) for path in lockup[:2]], master)
        pdf = read("scope-pdf.js")
        for part, path in zip(("letter", "slash", "wordmark"), lockup, strict=True):
            with self.subTest(part=part):
                self.assertIn(f'{part}: "{path}"', pdf, "copy the outline from logo-lockup.svg into scope-pdf.js")
        width = re.search(r'viewBox="0 0 (\d+) 512"', read("logo-lockup.svg")).group(1)
        self.assertIn(f"width: {width},", pdf)

    def test_every_page_uses_the_shared_logo(self):
        for name in PAGES:
            source = read(name)
            with self.subTest(page=name):
                brands = re.findall(r'<a class="brand"[^>]*>(.*?)</a>', source, re.DOTALL)
                self.assertGreaterEqual(len(brands), 1)
                self.assertEqual(set(brands), {LOGO})
                self.assertEqual(len(brands), source.count('class="brand-mark"'))
                self.assertNotRegex(source, r'<img\b[^>]*src="/(?:logo|favicon|icon-)')

    def test_the_logo_is_styled_in_one_place(self):
        rules = []
        for sheet in (name for name in PUBLIC_FILES if name.endswith(".css")):
            source = re.sub(r"/\*.*?\*/", "", read(sheet), flags=re.DOTALL)
            rules += [(sheet, " ".join(selector.split())) for selector in re.findall(r"([^{}]*\.brand-mark[^{}]*){", source)]
        self.assertEqual(rules, [("styles.css", ".brand-mark")])
        rule = re.search(r"\.brand-mark {(.*?)}", read("styles.css"), re.DOTALL).group(1)
        self.assertRegex(rule, r'url\("/logo\.svg\?v=\w+"\)')
        self.assertIn("box-shadow", rule, "the ink tile needs an edge on an ink page")

    def test_the_ctf_and_print_brief_use_the_lockup(self):
        ctf = read("ctf.html")
        for part in ("letter", "slash", "wordmark"):
            self.assertIn(f'<use href="/logo-lockup.svg#{part}"/>', ctf)
            self.assertIn(f'<path id="{part}"', read("logo-lockup.svg"))
        self.assertIn('logo.src = "/logo-lockup.svg"', read("scope-builder.js"))
        self.assertIn("logo-lockup.svg", PUBLIC_FILES)

    def test_every_social_card_is_a_current_png(self):
        cards = [name for name in PUBLIC_FILES if name.startswith("og-") and name.endswith(".png")]
        template = read("og-generate.js")
        self.assertEqual(len(cards), 1 + len(re.findall(r"^    \w+: Object\.freeze", template, re.MULTILINE)), "one card for the site and one for each variant")
        self.assertIn(LOGO.replace(' aria-hidden="true"', ""), read("og-generate.html"))
        for name in cards:
            with self.subTest(card=name):
                header = (ROOT / name).read_bytes()[:24]
                self.assertEqual(header[:8], b"\x89PNG\r\n\x1a\n")
                self.assertEqual(struct.unpack(">II", header[16:24]), (1200, 630))


class ThemeTests(unittest.TestCase):
    def test_every_page_is_dark_before_its_stylesheet_loads(self):
        for name in PAGES:
            with self.subTest(page=name):
                head = Head(read(name))
                self.assertEqual(head.order[:2], ["theme", "stylesheet"], "theme.js must block, ahead of the stylesheet")
                self.assertEqual(head.metas.get("color-scheme"), "dark")
                self.assertEqual(head.metas.get("theme-color"), INK)

    def test_the_importer_writes_the_same_head(self):
        importer = read("scripts/import_medium_archive.py")
        page = Head(read(next(name for name in PAGES if name.startswith("research/"))))
        self.assertIn(f'<meta name="theme-color" content="{page.metas["theme-color"]}">', importer)
        self.assertIn(f'<meta name="color-scheme" content="{page.metas["color-scheme"]}">', importer)
        self.assertLess(importer.index('<script src="/theme.js'), importer.index('<link rel="stylesheet" href="/styles.css'))

    def test_the_default_colours_agree(self):
        root = re.search(r":root {(.*?)\n}", read("styles.css"), re.DOTALL).group(1)
        self.assertIn(f"--paper: {INK};", root)
        self.assertIn("color-scheme: dark;", root)
        manifest = json.loads(read("site.webmanifest"))
        self.assertEqual((manifest["theme_color"], manifest["background_color"]), (INK, INK))

    def test_only_the_light_choice_is_stored(self):
        self.assertEqual(re.findall(r"balhence_\w+", read("theme.js")), ["balhence_theme"])
        self.assertNotIn("setItem", read("theme.js"))
        switch = read("app.js").split("function initThemeSwitch")[1].split("\n  function ")[0]
        self.assertEqual(re.findall(r'setItem\(storageKey, "(\w+)"\)', switch), ["light"])
        self.assertIn("removeItem(storageKey)", switch)
        self.assertIn("<code>balhence_theme</code>", read("privacy.html"))


if __name__ == "__main__":
    unittest.main()
