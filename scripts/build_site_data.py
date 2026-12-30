#!/usr/bin/env python3
"""Generate the derived public data files from the published pages.

Outputs (ASCII-only, deterministic and committed with the pages they describe):

  search-index.json   entries for the on-site search dialog (search.js)
  feed.xml            Atom feed of research articles, field notes and guides
  llms.txt            plain-text guide to the public pages for language-model clients
  retired addresses   one small forwarding page per entry in build_public.REDIRECTS

The published HTML is the only source. Nothing here invents copy: titles come
from each page's h1, summaries from its meta description, questions from its
visible FAQ and definitions from the glossary.

Run after changing a title, description, heading, FAQ, glossary term, the set
of published pages or the list of retired addresses:

    python3 scripts/build_site_data.py

Check without writing (also run by tests/test_site_data.py):

    python3 scripts/build_site_data.py --check

Uses only the Python standard library.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from dataclasses import dataclass, field
from html.parser import HTMLParser
from pathlib import Path
from xml.sax.saxutils import escape as xml_escape, quoteattr

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from build_public import PUBLIC_FILES, REDIRECTS, public_path  # noqa: E402

ORIGIN = "https://balhence.com"
SEARCH_INDEX = "search-index.json"
FEED = "feed.xml"
LLMS = "llms.txt"
OUTPUTS = (SEARCH_INDEX, FEED, LLMS)

# Shown before a visitor types anything. Order is editorial.
SUGGESTED = (
    "/pricing",
    "/services",
    "/scope-builder",
    "/report-viewer",
    "/glossary",
    "/book-a-call",
)

TOOLS = {"scope-builder.html", "report-viewer.html"}
COMPANY = {"about.html", "trust.html", "privacy.html", "contact.html", "book-a-call.html"}
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}
SKIPPED_TEXT = {"script", "style", "template", "noscript"}

SITE_SUMMARY = (
    "Balhence provides researcher-led penetration testing for web applications, APIs, "
    "SaaS products and AI systems. Engagements have a written scope, human-validated "
    "findings, reproducible evidence and an agreed re-test. Delivery is remote."
)


def squash(value: str) -> str:
    return re.sub(r"\s+", " ", value).strip()


def shorten(value: str, limit: int) -> str:
    """Trim at a word boundary without leaving a dangling fragment."""
    value = squash(value)
    if len(value) <= limit:
        return value
    cut = value[: limit - 3].rsplit(" ", 1)[0].rstrip(" ,;:-")
    return f"{cut}..."


@dataclass
class Page:
    relative: str
    title: str = ""
    h1: str = ""
    description: str = ""
    robots: str = ""
    og_type: str = ""
    og_title: str = ""
    author: str = ""
    published: str = ""
    modified: str = ""
    body_page: str = ""
    body_classes: tuple[str, ...] = ()
    headings: list[str] = field(default_factory=list)
    faqs: list[tuple[str, str, str]] = field(default_factory=list)  # question, answer, anchor
    terms: list[tuple[str, str, str]] = field(default_factory=list)  # name, definition, anchor
    feeds: list[str] = field(default_factory=list)

    @property
    def path(self) -> str:
        return public_path(self.relative)

    @property
    def url(self) -> str:
        return f"{ORIGIN}{self.path}"

    @property
    def indexable(self) -> bool:
        return "noindex" not in self.robots.lower()

    @property
    def name(self) -> str:
        """The visible page heading, without the full stop used by display headings."""
        heading = self.h1 or re.sub(r"\s*\|\s*Balhence.*$", "", self.title)
        return heading[:-1] if heading.endswith(".") and not heading.endswith("..") else heading

    @property
    def section(self) -> str:
        relative = self.relative
        if relative == "index.html":
            return "Home"
        if relative == "glossary.html":
            return "Glossary"
        if relative == "pricing.html":
            return "Pricing"
        if relative in TOOLS:
            return "Tools"
        if relative in COMPANY:
            return "Company"
        if relative == "blogs.html" or relative.startswith("research/"):
            return "Research"
        if relative.startswith("insights/") and "research-archive-post" in self.body_classes:
            return "Field notes"
        if relative == "blog.html" or self.og_type == "article":
            return "Guides"
        return "Services"


class PageParser(HTMLParser):
    """Collect the visible strings the generated files are derived from."""

    def __init__(self, relative: str, source: str):
        super().__init__(convert_charrefs=True)
        self.page = Page(relative)
        self.stack: list[tuple[str, str]] = []  # (tag, id)
        self.skip_depth = 0
        self.in_main = False
        self.capture: str | None = None
        self.buffer: list[str] = []
        self.faq: dict | None = None
        self.term: dict | None = None
        self.feed(source)
        self.close()
        self.page.title = squash(self.page.title)

    # -- helpers -----------------------------------------------------------
    def nearest_id(self) -> str:
        for _tag, identifier in reversed(self.stack):
            if identifier:
                return identifier
        return ""

    def start_capture(self, name: str) -> None:
        self.capture = name
        self.buffer = []

    def end_capture(self) -> str:
        text = squash("".join(self.buffer))
        self.capture = None
        self.buffer = []
        return text

    # -- parser events -----------------------------------------------------
    def handle_starttag(self, tag, attrs):
        values = {key: value or "" for key, value in attrs}
        classes = values.get("class", "").split()
        if tag in SKIPPED_TEXT:
            self.skip_depth += 1
        if tag == "br" and self.capture:
            self.buffer.append(" ")
        if tag == "meta":
            name = (values.get("name") or values.get("property") or "").lower()
            content = values.get("content", "")
            if name == "description":
                self.page.description = squash(content)
            elif name == "robots":
                self.page.robots = content
            elif name == "author":
                self.page.author = squash(content)
            elif name == "og:type":
                self.page.og_type = content
            elif name == "og:title":
                self.page.og_title = squash(content)
            elif name == "article:published_time":
                self.page.published = content
            elif name == "article:modified_time":
                self.page.modified = content
        elif tag == "link" and "alternate" in values.get("rel", "").split() and values.get("type") == "application/atom+xml":
            self.page.feeds.append(values.get("href", ""))
        elif tag == "body":
            self.page.body_page = values.get("data-page", "")
            self.page.body_classes = tuple(classes)
        elif tag == "main":
            self.in_main = True
        elif tag == "title":
            self.start_capture("title")
        elif tag == "h1":
            self.start_capture("h1")
        elif tag in {"h2", "h3"} and self.in_main and self.capture is None and self.faq is None:
            self.start_capture("heading")

        if tag == "details" and "faq-item" in classes:
            anchor = values.get("id") or self.nearest_id()
            # A fragment that only names the page wrapper adds nothing to the link.
            self.faq = {"anchor": "" if anchor == "main-content" else anchor, "question": "", "answer": [], "depth": len(self.stack)}
        elif self.faq is not None and tag == "summary":
            self.start_capture("faq-question")
        elif self.faq is not None and tag == "p" and self.capture is None:
            self.start_capture("faq-answer")

        if "data-glossary-term" in values:
            self.term = {"anchor": values.get("id", ""), "name": "", "definition": "", "depth": len(self.stack)}
        elif self.term is not None and tag == "dt" and self.capture is None:
            self.start_capture("term-name")
        elif self.term is not None and tag == "p" and not self.term["definition"] and self.capture is None:
            self.start_capture("term-definition")

        if tag not in VOID:
            self.stack.append((tag, values.get("id", "")))

    def handle_endtag(self, tag):
        if tag in SKIPPED_TEXT and self.skip_depth:
            self.skip_depth -= 1
        if tag == "main":
            self.in_main = False
        if self.capture == "title" and tag == "title":
            self.page.title = self.end_capture()
        elif self.capture == "h1" and tag == "h1":
            self.page.h1 = self.end_capture()
        elif self.capture == "heading" and tag in {"h2", "h3"}:
            heading = self.end_capture()
            if heading and heading not in self.page.headings:
                self.page.headings.append(heading)
        elif self.capture == "faq-question" and tag == "summary":
            self.faq["question"] = self.end_capture()
        elif self.capture == "faq-answer" and tag == "p":
            self.faq["answer"].append(self.end_capture())
        elif self.capture == "term-name" and tag == "dt":
            self.term["name"] = self.end_capture()
        elif self.capture == "term-definition" and tag == "p":
            self.term["definition"] = self.end_capture()

        if tag in VOID:
            return
        # Tolerate optional end tags by unwinding to the matching element.
        for index in range(len(self.stack) - 1, -1, -1):
            if self.stack[index][0] == tag:
                del self.stack[index:]
                break
        if self.faq is not None and len(self.stack) <= self.faq["depth"]:
            answer = squash(" ".join(part for part in self.faq["answer"] if part))
            if self.faq["question"] and answer:
                self.page.faqs.append((self.faq["question"], answer, self.faq["anchor"]))
            self.faq = None
        if self.term is not None and len(self.stack) <= self.term["depth"]:
            if self.term["name"] and self.term["definition"]:
                self.page.terms.append((self.term["name"], self.term["definition"], self.term["anchor"]))
            self.term = None

    def handle_data(self, data):
        if self.capture and not (self.skip_depth and self.capture != "title"):
            self.buffer.append(data)


def load_pages(root: Path = ROOT) -> list[Page]:
    pages = []
    for relative in PUBLIC_FILES:
        # Forwarding pages are outputs of this script, not pages to describe.
        if not relative.endswith(".html") or relative in REDIRECTS:
            continue
        source = (root / relative).read_text(encoding="utf-8")
        pages.append(PageParser(relative, source).page)
    return pages


# -- search index ----------------------------------------------------------
def search_entries(pages: list[Page]) -> list[dict]:
    entries: list[dict] = []
    for page in pages:
        if not page.indexable:
            continue
        entry = {"u": page.path, "t": page.name, "d": shorten(page.description, 170), "s": page.section}
        keywords = shorten(" | ".join(page.headings), 520)
        if keywords:
            entry["k"] = keywords
        entries.append(entry)
    for page in pages:
        if not page.indexable:
            continue
        for question, answer, anchor in page.faqs:
            entries.append({
                "u": f"{page.path}#{anchor}" if anchor else page.path,
                "t": question,
                "d": shorten(answer, 190),
                "s": "FAQ",
                "p": page.name,
            })
        for name, definition, anchor in page.terms:
            entries.append({
                "u": f"{page.path}#{anchor}" if anchor else page.path,
                "t": name,
                "d": shorten(definition, 190),
                "s": "Glossary",
            })
    return entries


def render_search_index(pages: list[Page]) -> str:
    entries = search_entries(pages)
    known = {entry["u"] for entry in entries}
    suggested = [path for path in SUGGESTED if path in known]
    lines = ["{", '"version":1,', f'"suggested":{json.dumps(suggested, separators=(",", ":"))},', '"entries":[']
    lines.append(",\n".join(json.dumps(entry, ensure_ascii=True, separators=(",", ":")) for entry in entries))
    lines.extend(["]", "}"])
    return "\n".join(lines) + "\n"


# -- Atom feed -------------------------------------------------------------
def timestamp(value: str) -> str:
    """Return an RFC 3339 timestamp for a date or date-time published on a page."""
    value = value.strip()
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        return f"{value}T00:00:00Z"
    match = re.fullmatch(r"(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.\d+)?(Z|[+-]\d{2}:\d{2})", value)
    if not match:
        raise SystemExit(f"Unsupported publication time: {value!r}")
    return f"{match.group(1)}{match.group(2)}"


def articles(pages: list[Page]) -> list[Page]:
    items = [page for page in pages if page.indexable and page.og_type == "article" and page.published]
    return sorted(items, key=lambda page: (timestamp(page.published), page.path), reverse=True)


def render_feed(pages: list[Page]) -> str:
    items = articles(pages)
    updated = max((timestamp(page.modified or page.published) for page in items), default="1970-01-01T00:00:00Z")
    lines = [
        '<?xml version="1.0" encoding="utf-8"?>',
        '<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="en">',
        "  <title>Balhence research, field notes and penetration testing guides</title>",
        "  <subtitle>Security research, anonymized field notes and practical guides to scoping and buying a penetration test.</subtitle>",
        f"  <id>{ORIGIN}/feed.xml</id>",
        f'  <link rel="self" type="application/atom+xml" href="{ORIGIN}/feed.xml"/>',
        f'  <link rel="alternate" type="text/html" href="{ORIGIN}/blogs"/>',
        f"  <updated>{updated}</updated>",
        "  <author><name>Balhence</name></author>",
        f"  <icon>{ORIGIN}/favicon.png</icon>",
    ]
    for page in items:
        lines.extend([
            "  <entry>",
            f"    <title>{xml_escape(page.name)}</title>",
            f"    <id>{page.url}</id>",
            f'    <link rel="alternate" type="text/html" href={quoteattr(page.url)}/>',
            f"    <published>{timestamp(page.published)}</published>",
            f"    <updated>{timestamp(page.modified or page.published)}</updated>",
        ])
        if page.author:
            lines.append(f"    <author><name>{xml_escape(page.author)}</name></author>")
        lines.extend([
            f"    <category term={quoteattr(page.section)}/>",
            f"    <summary>{xml_escape(page.description)}</summary>",
            "  </entry>",
        ])
    lines.append("</feed>")
    return "\n".join(lines) + "\n"


# -- llms.txt --------------------------------------------------------------
LLMS_SECTIONS = (
    ("Services", ("Services",)),
    ("Pricing and planning tools", ("Pricing", "Tools")),
    ("Guides", ("Guides",)),
    ("Research and field notes", ("Research", "Field notes")),
    ("Reference", ("Glossary",)),
    ("Company and trust", ("Home", "Company")),
)


def render_llms(pages: list[Page]) -> str:
    lines = [
        "# Balhence",
        "",
        f"> {SITE_SUMMARY}",
        "",
        "Balhence tests only with written authorization. Published prices are starting prices in USD;",
        "the final scope and fixed price are agreed in writing before testing. The sample report and the field",
        "notes use fictional or anonymized examples, not client data.",
        "",
        f"Contact: contact@balhence.com or {ORIGIN}/contact",
    ]
    for heading, sections in LLMS_SECTIONS:
        group = [page for page in pages if page.indexable and page.section in sections]
        if not group:
            continue
        lines.extend(["", f"## {heading}", ""])
        for page in group:
            lines.append(f"- [{page.name}]({page.url}): {page.description}")
    return "\n".join(lines) + "\n"


# -- retired addresses -----------------------------------------------------
def render_redirect(target: str) -> str:
    """The page left at a retired address. It forwards at once, without loading anything."""
    path = public_path(target)
    return "\n".join([
        "<!DOCTYPE html>",
        '<html lang="en">',
        "<head>",
        '  <meta charset="UTF-8">',
        '  <meta name="viewport" content="width=device-width, initial-scale=1.0">',
        '  <meta name="robots" content="noindex,follow">',
        """  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self'; base-uri 'none'; form-action 'none'">""",
        f'  <meta http-equiv="refresh" content="0; url={path}">',
        f'  <link rel="canonical" href="{ORIGIN}{path}">',
        "  <title>This page has moved | Balhence</title>",
        "</head>",
        "<body>",
        "  <main>",
        "    <h1>This page has moved</h1>",
        f'    <p><a href="{path}">Continue to balhence.com{path}</a></p>',
        "  </main>",
        "</body>",
        "</html>",
        "",
    ])


def render_all(root: Path = ROOT) -> dict[str, str]:
    pages = load_pages(root)
    rendered = {
        SEARCH_INDEX: render_search_index(pages),
        FEED: render_feed(pages),
        LLMS: render_llms(pages),
    }
    rendered.update({retired: render_redirect(target) for retired, target in REDIRECTS.items()})
    for name, content in rendered.items():
        if not content.isascii():
            raise SystemExit(f"{name}: generated content must be ASCII-only")
    return rendered


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n", 1)[0])
    parser.add_argument("--check", action="store_true", help="exit 1 if a committed output is out of date")
    arguments = parser.parse_args()
    stale = []
    for name, content in render_all().items():
        target = ROOT / name
        current = target.read_text(encoding="utf-8") if target.is_file() else None
        if current == content:
            continue
        stale.append(name)
        if not arguments.check:
            target.write_text(content, encoding="utf-8", newline="\n")
            print(f"wrote {name}")
    if arguments.check and stale:
        print("Out of date: " + ", ".join(stale) + ". Run: python3 scripts/build_site_data.py", file=sys.stderr)
        return 1
    if not stale:
        print("Site data is current.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
