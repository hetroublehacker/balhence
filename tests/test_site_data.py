"""Invariants for the generated site data, the shared footer and the glossary.

The search index, Atom feed and llms.txt are derived from the published pages
by scripts/build_site_data.py. These checks fail when a page changes without
the derived files being regenerated, and when a derived file points anywhere
the public site does not publish. Standard library only; no network access.
"""

from __future__ import annotations

from html.parser import HTMLParser
import json
import re
import sys
import unittest
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

from build_public import PUBLIC_FILES, PUBLIC_FILE_SET, REDIRECTS, SOURCE_ROOT, public_path

sys.path.insert(0, str(SOURCE_ROOT / "scripts"))
import build_site_data  # noqa: E402

ORIGIN = "https://balhence.com"
ATOM = "{http://www.w3.org/2005/Atom}"
# Retired addresses are written by the generator and only forward, so they are not content pages.
HTML_PAGES = tuple(
    relative for relative in PUBLIC_FILES if relative.endswith(".html") and relative not in REDIRECTS
)
FOOTER = re.compile(r'<footer class="site-footer".*?</footer>', re.DOTALL)
# Standalone utility pages that deliberately end without the site footer.
FOOTERLESS = {"404.html", "ctf.html"}


def read(relative: str) -> str:
    return (SOURCE_ROOT / relative).read_text(encoding="utf-8")


class Fragments(HTMLParser):
    """Collect element ids and same-document structure used by the checks."""

    def __init__(self, source: str):
        super().__init__(convert_charrefs=True)
        self.ids: set[str] = set()
        self.robots = ""
        self.feeds: list[tuple[str, str]] = []
        self.feed(source)

    def handle_starttag(self, tag, attrs):
        values = {key: value or "" for key, value in attrs}
        if values.get("id"):
            self.ids.add(values["id"])
        if tag == "meta" and values.get("name") == "robots":
            self.robots = values.get("content", "")
        if tag == "link" and values.get("type") == "application/atom+xml":
            self.feeds.append((values.get("rel", ""), values.get("href", "")))


class SiteDataTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.documents = {relative: Fragments(read(relative)) for relative in HTML_PAGES}
        cls.paths = {public_path(relative): relative for relative in HTML_PAGES}
        cls.indexable = {
            public_path(relative) for relative, document in cls.documents.items()
            if "noindex" not in document.robots.lower()
        }
        cls.index = json.loads(read("search-index.json"))
        cls.feed = ET.fromstring(read("feed.xml"))
        sitemap = ET.fromstring(read("sitemap.xml"))
        cls.sitemap = {
            node.text for node in sitemap.iter("{http://www.sitemaps.org/schemas/sitemap/0.9}loc")
        }

    def test_generated_files_match_the_published_pages(self):
        rendered = build_site_data.render_all()
        self.assertEqual(set(rendered), {"search-index.json", "feed.xml", "llms.txt", *REDIRECTS})
        for name, expected in rendered.items():
            with self.subTest(file=name):
                self.assertIn(name, PUBLIC_FILE_SET)
                self.assertEqual(
                    read(name), expected,
                    f"{name} is out of date. Run: python3 scripts/build_site_data.py",
                )

    def test_search_index_entries_resolve_to_published_pages_and_anchors(self):
        self.assertEqual(self.index["version"], 1)
        entries = self.index["entries"]
        self.assertGreater(len(entries), 150)
        seen = set()
        for entry in entries:
            with self.subTest(entry=entry.get("u"), title=entry.get("t")):
                self.assertTrue({"u", "t", "d", "s"} <= set(entry))
                self.assertTrue(set(entry) <= {"u", "t", "d", "s", "k", "p"})
                for value in entry.values():
                    self.assertIsInstance(value, str)
                    self.assertTrue(value.isascii())
                    self.assertEqual(value, " ".join(value.split()), "Index text should be normalized")
                self.assertTrue(entry["t"] and entry["d"] and entry["s"])
                self.assertLessEqual(len(entry["d"]), 190)
                parts = urlsplit(entry["u"])
                self.assertEqual((parts.scheme, parts.netloc, parts.query), ("", "", ""))
                self.assertNotRegex(parts.path, r"\.html$")
                self.assertIn(parts.path, self.paths, "Search must not link to an unpublished page")
                self.assertIn(parts.path, self.indexable, "Search must not surface a noindex page")
                if parts.fragment:
                    self.assertIn(parts.fragment, self.documents[self.paths[parts.path]].ids)
                key = (entry["u"], entry["t"])
                self.assertNotIn(key, seen, "Duplicate search entry")
                seen.add(key)

    def test_search_index_lists_every_indexable_page_once_before_its_details(self):
        entries = self.index["entries"]
        pages = [entry for entry in entries if entry["s"] not in ("FAQ",) and "#" not in entry["u"]]
        self.assertEqual(sorted(entry["u"] for entry in pages), sorted(self.indexable))
        first_detail = next(index for index, entry in enumerate(entries) if "#" in entry["u"] or entry["s"] == "FAQ")
        self.assertTrue(all("#" not in entry["u"] for entry in entries[:first_detail]))
        self.assertGreaterEqual(first_detail, len(self.indexable))
        # The dialog shows these before a query is typed; each must be a real page entry.
        suggested = self.index["suggested"]
        self.assertGreaterEqual(len(suggested), 4)
        self.assertEqual(len(suggested), len(set(suggested)))
        self.assertTrue(set(suggested) <= {entry["u"] for entry in pages})

    def test_search_index_covers_visible_faqs_and_glossary_terms(self):
        entries = self.index["entries"]
        questions = [entry for entry in entries if entry["s"] == "FAQ"]
        terms = [entry for entry in entries if entry["s"] == "Glossary" and "#" in entry["u"]]
        self.assertGreater(len(questions), 60)
        self.assertGreaterEqual(len(terms), 80)
        self.assertTrue(all(entry.get("p") for entry in questions), "A question names the page it belongs to")
        self.assertTrue(all(entry["u"].startswith("/glossary#term-") for entry in terms))
        home = [entry["t"] for entry in questions if urlsplit(entry["u"]).path == "/"]
        self.assertIn("How much does a penetration test cost?", home)

    def test_feed_is_valid_atom_for_indexable_articles_in_the_sitemap(self):
        self.assertEqual(self.feed.tag, f"{ATOM}feed")
        self.assertEqual(self.feed.findtext(f"{ATOM}id"), f"{ORIGIN}/feed.xml")
        links = {link.get("rel"): link.get("href") for link in self.feed.findall(f"{ATOM}link")}
        self.assertEqual(links.get("self"), f"{ORIGIN}/feed.xml")
        self.assertIn(links.get("alternate"), self.sitemap)
        stamp = re.compile(r"\A\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})\Z")
        self.assertRegex(self.feed.findtext(f"{ATOM}updated"), stamp)

        entries = self.feed.findall(f"{ATOM}entry")
        self.assertGreaterEqual(len(entries), 25)
        published = []
        identifiers = set()
        for entry in entries:
            identifier = entry.findtext(f"{ATOM}id")
            with self.subTest(entry=identifier):
                self.assertNotIn(identifier, identifiers)
                identifiers.add(identifier)
                self.assertIn(identifier, self.sitemap, "Feed entries must be indexable pages in the sitemap")
                self.assertEqual(entry.find(f"{ATOM}link").get("href"), identifier)
                self.assertTrue((entry.findtext(f"{ATOM}title") or "").strip())
                self.assertTrue((entry.findtext(f"{ATOM}summary") or "").strip())
                self.assertRegex(entry.findtext(f"{ATOM}published"), stamp)
                self.assertRegex(entry.findtext(f"{ATOM}updated"), stamp)
                published.append(entry.findtext(f"{ATOM}published")[:10])
        self.assertEqual(published, sorted(published, reverse=True), "Newest articles come first")
        self.assertEqual(self.feed.findtext(f"{ATOM}updated")[:10], max(
            entry.findtext(f"{ATOM}updated")[:10] for entry in entries
        ))

    def test_feed_is_discoverable_from_the_reading_hubs(self):
        for relative in ("index.html", "blog.html", "blogs.html"):
            with self.subTest(page=relative):
                self.assertEqual(self.documents[relative].feeds, [("alternate", "/feed.xml")])

    def test_llms_guide_links_only_indexable_pages(self):
        guide = read("llms.txt")
        self.assertTrue(guide.startswith("# Balhence\n"))
        links = re.findall(r"^- \[([^\]]+)\]\(([^)]+)\): (.+)$", guide, flags=re.MULTILINE)
        self.assertEqual(
            len(links), sum(1 for line in guide.splitlines() if line.startswith("- ")),
            "Every list line should be a titled link with a description",
        )
        targets = [target for _title, target, _summary in links]
        self.assertEqual(len(targets), len(set(targets)))
        self.assertEqual(sorted(targets), sorted(f"{ORIGIN}{path}" for path in self.indexable))
        self.assertTrue(set(targets) <= self.sitemap)

    def test_every_page_shares_one_footer(self):
        footers = {}
        for relative in HTML_PAGES:
            found = FOOTER.findall(read(relative))
            with self.subTest(page=relative):
                if relative in FOOTERLESS:
                    self.assertEqual(found, [])
                    continue
                self.assertEqual(len(found), 1, "Expected exactly one site footer")
                footers.setdefault(found[0], []).append(relative)
        self.assertEqual(
            len(footers), 1,
            "Footers have drifted apart: " + "; ".join(
                f"{len(pages)} page(s) such as {pages[0]}" for pages in footers.values()
            ),
        )
        footer = next(iter(footers))
        for target in ("/glossary", "/feed.xml", "/pricing", "/trust#disclosure", "/privacy", "/book-a-call"):
            with self.subTest(link=target):
                self.assertEqual(footer.count(f'href="{target}"'), 1)
        self.assertNotIn(".html", footer)

    def test_glossary_terms_match_their_structured_data(self):
        source = read("glossary.html")
        document = self.documents["glossary.html"]
        page = build_site_data.PageParser("glossary.html", source).page
        names = [name for name, _definition, _anchor in page.terms]
        anchors = [anchor for _name, _definition, anchor in page.terms]
        self.assertGreaterEqual(len(names), 80)
        self.assertEqual(len(names), len(set(names)), "Each term is defined once")
        self.assertEqual(len(anchors), len(set(anchors)))
        for name, definition, anchor in page.terms:
            with self.subTest(term=name):
                self.assertRegex(anchor, r"\Aterm-[a-z0-9]+(?:-[a-z0-9]+)*\Z")
                self.assertIn(anchor, document.ids)
                self.assertTrue(definition.endswith("."))
                self.assertGreaterEqual(len(definition), 40)
        self.assertIn(f"{len(names)} terms", source, "The stated count should match the list")

        payloads = [
            json.loads(block) for block in re.findall(
                r'<script type="application/ld\+json">\s*(.*?)\s*</script>', source, flags=re.DOTALL,
            )
        ]
        nodes = [node for payload in payloads for node in payload.get("@graph", [payload])]
        sets = [node for node in nodes if node.get("@type") == "DefinedTermSet"]
        self.assertEqual(len(sets), 1)
        described = [
            (term["name"], term["description"], urlsplit(term["@id"]).fragment)
            for term in sets[0]["hasDefinedTerm"]
        ]
        self.assertEqual(described, page.terms, "Structured data must mirror the visible definitions")


if __name__ == "__main__":
    unittest.main()
