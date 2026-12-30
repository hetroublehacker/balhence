"""Regression checks for the first-party author research archive."""

from __future__ import annotations

import hashlib
import importlib.util
import io
import json
import re
import tempfile
import unittest
from html.parser import HTMLParser
from pathlib import Path
from unittest import mock

from build_public import PUBLIC_FILE_SET, SOURCE_ROOT, public_path

# GitHub's deploy machine installs no Python packages. Tests that use the importer run
# wherever requirements-maintainer.txt is installed; the others run everywhere.
HAS_IMPORTER_PACKAGES = all(importlib.util.find_spec(name) for name in ("bs4", "html5lib", "PIL"))
if HAS_IMPORTER_PACKAGES:
    from scripts import import_medium_archive

needs_importer = unittest.skipUnless(HAS_IMPORTER_PACKAGES, "needs requirements-maintainer.txt")

MANIFEST = SOURCE_ROOT / "tests" / "fixtures" / "medium-import-manifest.json"
VOID_ELEMENTS = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}


def normalized(parts: list[str]) -> str:
    return re.sub(r"\s+", " ", " ".join(parts)).strip()


class ArchivePage(HTMLParser):
    def __init__(self, source: str):
        super().__init__(convert_charrefs=True)
        self.canonical = ""
        self.robots = ""
        self.h1_parts: list[str] = []
        self.body_parts: list[str] = []
        self.import_hash = ""
        self.images: list[str] = []
        self.image_alts: list[str] = []
        self.author_profile_link = False
        self.in_h1 = False
        self.capture_depth = 0
        self.iframe_depth = 0
        self.feed(source)
        self.close()

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        classes = values.get("class", "").split()
        if tag == "link" and "canonical" in values.get("rel", "").split():
            self.canonical = values.get("href", "")
        if tag == "meta" and values.get("name", "").lower() == "robots":
            self.robots = values.get("content", "")
        if tag == "a" and values.get("href") == "/about#researcher":
            self.author_profile_link = True
        if tag == "h1":
            self.in_h1 = True
        if tag == "div" and "research-article-body" in classes:
            self.capture_depth = 1
            self.import_hash = values.get("data-research-text-sha256", "")
            return
        if self.capture_depth:
            if tag not in VOID_ELEMENTS:
                self.capture_depth += 1
            if tag == "iframe":
                self.iframe_depth += 1
            if tag == "img":
                self.images.append(values.get("src", ""))
                self.image_alts.append(values.get("alt", ""))

    def handle_startendtag(self, tag, attrs):
        if self.capture_depth and tag == "img":
            values = dict(attrs)
            self.images.append(values.get("src", ""))
            self.image_alts.append(values.get("alt", ""))

    def handle_endtag(self, tag):
        if tag == "h1":
            self.in_h1 = False
        if not self.capture_depth:
            return
        if tag == "iframe" and self.iframe_depth:
            self.iframe_depth -= 1
        if tag not in VOID_ELEMENTS:
            self.capture_depth -= 1

    def handle_data(self, data):
        if self.in_h1:
            self.h1_parts.append(data)
        if self.capture_depth and not self.iframe_depth:
            self.body_parts.append(data)


class ResearchArchiveTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))

    def test_all_ten_source_posts_are_present_once(self):
        self.assertEqual(len(self.manifest), 10)
        self.assertEqual(len({item["path"] for item in self.manifest}), 10)
        self.assertEqual(len({item["post_id"] for item in self.manifest}), 10)
        self.assertEqual(len({item["source_url"] for item in self.manifest}), 10)
        self.assertEqual(len({item["source_text_sha256"] for item in self.manifest}), 10)
        for item in self.manifest:
            self.assertRegex(item["source_text_sha256"], r"\A[a-f0-9]{64}\Z")
            self.assertNotEqual(item["source_text_sha256"], item["text_sha256"])

    def test_archive_pages_preserve_reviewed_copy_images_and_publication_record(self):
        for item in self.manifest:
            with self.subTest(path=item["path"]):
                self.assertIn(item["path"], PUBLIC_FILE_SET)
                source = (SOURCE_ROOT / item["path"]).read_text(encoding="utf-8")
                page = ArchivePage(source)
                self.assertNotIn("noindex", page.robots.lower())
                self.assertIn("index", page.robots.lower())
                self.assertEqual(page.canonical, f'https://balhence.com{public_path(item["path"])}')
                self.assertEqual(normalized(page.h1_parts), item["title"])
                self.assertFalse(page.author_profile_link)
                self.assertEqual(page.import_hash, item["text_sha256"])
                body_hash = hashlib.sha256(normalized(page.body_parts).encode("utf-8")).hexdigest()
                self.assertEqual(body_hash, item["text_sha256"])
                self.assertEqual(len(page.images), item["images"])
                self.assertEqual(len(page.image_alts), item["images"])
                self.assertTrue(all(page.image_alts))
                self.assertNotIn("medium.com/_/stat", source)
                self.assertNotIn("where people are continuing the conversation by highlighting", source)
                self.assertNotIn("Medium remains the canonical publication", source)
                self.assertNotIn("Read on Medium", source)
                self.assertNotIn("Follow on Medium", source)
                self.assertNotIn("please click the \U0001f44f button", normalized(page.body_parts))
                self.assertTrue(source.isascii())
                structured_data = [
                    json.loads(payload)
                    for payload in re.findall(
                        r'<script type="application/ld\+json">\s*(.*?)\s*</script>',
                        source,
                        flags=re.DOTALL,
                    )
                ]
                article = next(
                    node
                    for payload in structured_data
                    for node in payload.get("@graph", [])
                    if node.get("@type") == "BlogPosting"
                )
                self.assertEqual(
                    article["isPartOf"]["@id"],
                    "https://balhence.com/blogs#bug-bounty-archive",
                )
                for image in page.images:
                    self.assertRegex(image, r"\A/assets/research/[a-zA-Z0-9.-]+\Z")
                    relative = image.lstrip("/")
                    self.assertIn(relative, PUBLIC_FILE_SET)
                    self.assertTrue((SOURCE_ROOT / relative).is_file())

    def test_dependency_confusion_gist_is_restored_as_visible_code(self):
        source = (SOURCE_ROOT / "research/dependency-confusion.html").read_text(encoding="utf-8")
        self.assertIn("find . -type f -name package.json", source)
        self.assertIn("https://gist.github.com/hetroublehacker/c4a0d4e994e63092d8c9efbc03bcf5e2", source)
        self.assertNotIn("medium.com/media/2ef920021c6845811eb3d2a3298ef24d/href", source)

    def test_original_image_bytes_match_the_import_manifest(self):
        for item in self.manifest:
            with self.subTest(path=item["path"]):
                self.assertEqual(len(item["image_assets"]), item["images"])
                for asset in item["image_assets"]:
                    payload = (SOURCE_ROOT / asset["path"]).read_bytes()
                    self.assertEqual(len(payload), asset["bytes"])
                    self.assertEqual(hashlib.sha256(payload).hexdigest(), asset["sha256"])

    @needs_importer
    def test_each_archive_article_uses_its_reviewed_cover_everywhere(self):
        hub = import_medium_archive.BeautifulSoup(
            (SOURCE_ROOT / "blogs.html").read_text(encoding="utf-8"),
            "html.parser",
        )
        for item in self.manifest:
            with self.subTest(path=item["path"]):
                cover_path, cover_alt, cover_caption = import_medium_archive.ARCHIVE_COVERS[item["post_id"]]
                relative_cover = cover_path.lstrip("/")
                self.assertIn(relative_cover, PUBLIC_FILE_SET)
                with import_medium_archive.Image.open(SOURCE_ROOT / relative_cover) as image:
                    self.assertEqual(image.size, (1200, 630))

                document = import_medium_archive.BeautifulSoup(
                    (SOURCE_ROOT / item["path"]).read_text(encoding="utf-8"),
                    "html.parser",
                )
                figure = document.select_one("figure[data-archive-cover]")
                self.assertIsNotNone(figure)
                image = figure.select_one("img")
                self.assertEqual(image["src"], cover_path)
                self.assertEqual(image["width"], "1200")
                self.assertEqual(image["height"], "630")
                self.assertEqual(image["alt"], cover_alt)
                self.assertEqual(figure.select_one("figcaption").get_text(" ", strip=True), cover_caption)

                absolute_cover = f"https://balhence.com{cover_path}"
                self.assertEqual(document.select_one('meta[property="og:image"]')["content"], absolute_cover)
                self.assertEqual(document.select_one('meta[property="og:image:width"]')["content"], "1200")
                self.assertEqual(document.select_one('meta[property="og:image:height"]')["content"], "630")
                self.assertEqual(document.select_one('meta[property="og:image:type"]')["content"], "image/jpeg")
                self.assertEqual(document.select_one('meta[property="og:image:alt"]')["content"], cover_alt)
                self.assertEqual(document.select_one('meta[name="twitter:image"]')["content"], absolute_cover)
                self.assertEqual(document.select_one('meta[name="twitter:image:alt"]')["content"], cover_alt)
                article_schema = next(
                    node
                    for node in json.loads(document.select_one('script[type="application/ld+json"]').string)["@graph"]
                    if node.get("@type") == "BlogPosting"
                )
                self.assertEqual(article_schema["image"], absolute_cover)

                card = hub.select_one(f'a.case-card-link[href="{public_path(item["path"])}"]')
                self.assertIsNotNone(card)
                card_image = card.select_one(".case-card-media img")
                self.assertEqual(card_image["src"], cover_path)
                self.assertEqual(card_image["width"], "1200")
                self.assertEqual(card_image["height"], "630")
                self.assertEqual(card_image["alt"], cover_alt)

    def test_hub_links_the_complete_archive_without_a_personal_about_profile(self):
        hub = (SOURCE_ROOT / "blogs.html").read_text(encoding="utf-8")
        about = (SOURCE_ROOT / "about.html").read_text(encoding="utf-8")
        self.assertIn('id="bug-bounty-archive"', hub)
        self.assertNotIn("Aditya Soni", about)
        self.assertNotIn("HeTroubleHacker", about)
        self.assertNotIn('id="researcher"', about)
        self.assertIn('"@id": "https://balhence.com/blogs#author"', hub)
        for item in self.manifest:
            self.assertEqual(hub.count(f'href="{public_path(item["path"])}"'), 1)

    @needs_importer
    def test_importer_template_keeps_clean_urls_and_the_current_research_shell(self):
        post = import_medium_archive.POSTS[0]
        body = import_medium_archive.BeautifulSoup("<p>Template body.</p>", "html.parser")
        generated = import_medium_archive.page_html(
            post,
            "Template title",
            "Aditya Soni",
            ["template"],
            body,
            "0" * 64,
            1,
        )
        generated_page = import_medium_archive.BeautifulSoup(generated, "html.parser")
        current_page = import_medium_archive.BeautifulSoup(
            (SOURCE_ROOT / post.output).read_text(encoding="utf-8"),
            "html.parser",
        )

        self.assertEqual(
            generated_page.select_one('link[rel="canonical"]')["href"],
            f"https://balhence.com{post.public_path}",
        )
        self.assertNotRegex(generated, r'https://balhence\.com/[A-Za-z0-9_./-]+\.html')
        self.assertNotRegex(generated, r'(?:href|action)="/[A-Za-z0-9_./-]+\.html')
        self.assertNotIn('/about#researcher', generated)
        self.assertEqual(
            str(generated_page.select_one("body > header.site-header")),
            str(current_page.select_one("body > header.site-header")),
        )
        self.assertEqual(
            str(generated_page.select_one("body > footer.site-footer")),
            str(current_page.select_one("body > footer.site-footer")),
        )
        self.assertEqual(
            generated_page.select_one('meta[http-equiv="Content-Security-Policy"]')["content"],
            current_page.select_one('meta[http-equiv="Content-Security-Policy"]')["content"],
        )
        for selector, attribute in (('link[rel="stylesheet"]', "href"), ('script[src]', "src")):
            self.assertEqual(
                [node[attribute] for node in generated_page.select(selector)],
                [node[attribute] for node in current_page.select(selector)],
            )

    @needs_importer
    def test_article_links_go_where_their_text_says(self):
        retired = set(import_medium_archive.LINK_TARGETS)
        for post in import_medium_archive.POSTS:
            document = import_medium_archive.BeautifulSoup(
                (SOURCE_ROOT / post.output).read_text(encoding="utf-8"), "html5lib"
            )
            body = document.select_one(".research-article-body")
            with self.subTest(path=post.output):
                self.assertEqual(body.select("pre a"), [], "Commands are for copying, not links")
                for link in body.find_all("a", href=True):
                    self.assertNotIn(link["href"], retired)
                    self.assertFalse(import_medium_archive.names_another_site(link), link)
                    self.assertNotRegex(
                        link.get_text().strip(), r"^https?://", "Name the page instead of printing its address"
                    )

    @needs_importer
    def test_link_repairs_keep_the_reviewed_text(self):
        retired, archived = next(iter(import_medium_archive.LINK_TARGETS.items()))
        body = import_medium_archive.BeautifulSoup(
            '<div><p>Sent to <a href="https://one.example/a?key="><b>https://two.example/a?key=</b></a>1.</p>'
            '<pre>curl <a href="https://api.example/v1">https://api.example/v1</a></pre>'
            f'<p><a href="{retired}">Reference</a> and <a href="https://kept.example/">another</a></p></div>',
            "html5lib",
        ).body.div
        before = import_medium_archive.text_hash(body)
        import_medium_archive.tidy_links(body)
        self.assertEqual(import_medium_archive.text_hash(body), before)
        self.assertNotIn("one.example", str(body))
        self.assertEqual(
            [link["href"] for link in body.find_all("a")], [archived, "https://kept.example/"]
        )

    @needs_importer
    def test_new_import_keeps_edited_screenshots(self):
        def picture(colour):
            buffer = io.BytesIO()
            import_medium_archive.Image.new("RGB", (4, 3), colour).save(buffer, "PNG")
            return buffer.getvalue()

        edited, downloaded = picture("black"), picture("white")
        response = mock.MagicMock()
        response.__enter__.return_value.read.return_value = downloaded
        response.__enter__.return_value.headers = {"Content-Type": "image/png"}
        post = next(post for post in import_medium_archive.POSTS if post.post_id == "2b3dbe9fa0b8")
        with tempfile.TemporaryDirectory() as folder, \
                mock.patch.object(import_medium_archive, "ROOT", Path(folder)), \
                mock.patch.object(import_medium_archive.urllib.request, "urlopen", return_value=response):
            images = Path(folder) / "assets/research"
            images.mkdir(parents=True)
            for number, expected in ((4, edited), (2, downloaded)):
                target = images / f"2b3dbe9fa0b8-{number:02d}.png"
                target.write_bytes(edited)
                import_medium_archive.copy_image("https://images.example/a.png", post, number)
                self.assertEqual(target.read_bytes(), expected)
        for name in import_medium_archive.EDITED_IMAGES:
            self.assertTrue((SOURCE_ROOT / "assets/research" / name).is_file(), name)

    @needs_importer
    def test_copy_refresh_can_isolate_every_reviewed_body_byte_for_byte(self):
        for post in import_medium_archive.POSTS:
            with self.subTest(path=post.output):
                source = (SOURCE_ROOT / post.output).read_text(encoding="utf-8")
                document = import_medium_archive.BeautifulSoup(source, "html5lib")
                body = document.select_one(
                    f'.research-article-body[data-research-post-id="{post.post_id}"]'
                )
                self.assertIsNotNone(body)
                self.assertEqual(source.count(body.decode_contents()), 1)


if __name__ == "__main__":
    unittest.main()
