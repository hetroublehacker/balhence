"""The search notification names only live, canonical pages and sends nothing by default."""

import contextlib
import datetime
import io
import json
import sys
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))

import submit_indexnow as indexnow


SITEMAP = (indexnow.ROOT / "sitemap.xml").read_text(encoding="utf-8")


class IndexNowTests(unittest.TestCase):
    def run_main(self, *arguments):
        output, errors = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(output), contextlib.redirect_stderr(errors):
            code = indexnow.main(list(arguments))
        return code, output.getvalue(), errors.getvalue()

    def test_a_plain_run_only_prints_the_changed_pages(self):
        with mock.patch.object(indexnow.urllib.request, "urlopen", side_effect=AssertionError("network used")):
            code, output, _ = self.run_main("--since", "2000-01-01")
        self.assertEqual(code, 0)
        self.assertIn("Nothing was sent", output)
        for url in indexnow.sitemap_dates(SITEMAP):
            self.assertIn(f"  {url}\n", output)

    def test_only_pages_changed_on_or_after_the_date_are_listed(self):
        dates = {f"{indexnow.ORIGIN}/old": "2026-11-15", f"{indexnow.ORIGIN}/new": "2026-12-30"}
        self.assertEqual(indexnow.changed_since(dates, datetime.date(2026, 12, 30)), [f"{indexnow.ORIGIN}/new"])

    def test_a_sitemap_with_another_host_is_refused(self):
        with self.assertRaises(SystemExit):
            indexnow.sitemap_dates(SITEMAP.replace("https://balhence.com/pricing", "https://example.com/pricing"))

    def test_sending_waits_for_the_deployment(self):
        key = indexnow.ownership_key()
        stale = SITEMAP.replace("<lastmod>20", "<lastmod>19")
        live = {f"{indexnow.ORIGIN}/{key}.txt": key, f"{indexnow.ORIGIN}/sitemap.xml": stale}
        with mock.patch.object(indexnow, "fetch", side_effect=live.__getitem__), mock.patch.object(indexnow, "send") as send:
            code, _, errors = self.run_main("--since", "2000-01-01", "--send")
        self.assertEqual(code, 1)
        self.assertIn("not live yet", errors)
        send.assert_not_called()

    def test_a_sent_list_carries_only_public_information(self):
        key = indexnow.ownership_key()
        urls = [f"{indexnow.ORIGIN}/", f"{indexnow.ORIGIN}/pricing"]
        with mock.patch.object(indexnow.urllib.request, "urlopen") as urlopen:
            urlopen.return_value.__enter__.return_value.status = 202
            self.assertEqual(indexnow.send(urls, key), 202)
        request = urlopen.call_args.args[0]
        self.assertEqual(request.full_url, indexnow.ENDPOINT)
        self.assertEqual(json.loads(request.data), {"host": "balhence.com", "key": key, "urlList": urls})


if __name__ == "__main__":
    unittest.main()
