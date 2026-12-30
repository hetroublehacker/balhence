#!/usr/bin/env python3
"""Tell IndexNow search engines, such as Bing, which public pages changed.

Run it after a deployment has finished. It only prints the list unless --send is given:

    python3 scripts/submit_indexnow.py --since 2026-12-30
    python3 scripts/submit_indexnow.py --since 2026-12-30 --send

The list comes from sitemap.xml, so only canonical, indexable pages can be named. Before it sends
anything, the script checks that the live site serves the key file and the same sitemap dates.
"""

from __future__ import annotations

import argparse
import datetime
import json
import re
import sys
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HOST = "balhence.com"
ORIGIN = f"https://{HOST}"
ENDPOINT = "https://api.indexnow.org/indexnow"
NAMESPACE = "{http://www.sitemaps.org/schemas/sitemap/0.9}"


def ownership_key(root: Path = ROOT) -> str:
    """The key is public: its file name and its content must match."""
    keys = [path.stem for path in root.glob("*.txt") if re.fullmatch(r"[0-9a-f]{32}", path.stem)]
    if len(keys) != 1 or (root / f"{keys[0]}.txt").read_text(encoding="ascii").strip() != keys[0]:
        raise SystemExit("error: expected one IndexNow key file whose content equals its name")
    return keys[0]


def sitemap_dates(source: str) -> dict[str, str]:
    dates = {
        entry.findtext(f"{NAMESPACE}loc", default=""): entry.findtext(f"{NAMESPACE}lastmod", default="")
        for entry in ET.fromstring(source).findall(f"{NAMESPACE}url")
    }
    if not dates or any(not url.startswith(f"{ORIGIN}/") for url in dates):
        raise SystemExit(f"error: the sitemap may only list {ORIGIN} pages")
    return dates


def changed_since(dates: dict[str, str], since: datetime.date) -> list[str]:
    return sorted(url for url, changed in dates.items() if changed >= since.isoformat())


def fetch(url: str) -> str:
    with urllib.request.urlopen(url, timeout=20) as response:
        return response.read().decode("utf-8")


def not_live_yet(urls: list[str], dates: dict[str, str], key: str) -> list[str]:
    """Pages must be deployed before a search engine is told to look at them."""
    if fetch(f"{ORIGIN}/{key}.txt").strip() != key:
        raise SystemExit("error: the live site does not serve the IndexNow key file")
    live = sitemap_dates(fetch(f"{ORIGIN}/sitemap.xml"))
    return [url for url in urls if live.get(url) != dates[url]]


def send(urls: list[str], key: str) -> int:
    request = urllib.request.Request(
        ENDPOINT,
        data=json.dumps({"host": HOST, "key": key, "urlList": urls}).encode("ascii"),
        headers={"Content-Type": "application/json; charset=utf-8"},
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        return response.status


def main(arguments: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Notify IndexNow search engines about changed pages.")
    parser.add_argument("--since", type=datetime.date.fromisoformat, default=datetime.date.today(),
                        help="first change date to include, as YYYY-MM-DD (default: today)")
    parser.add_argument("--send", action="store_true", help="send the list; without this it is only printed")
    options = parser.parse_args(arguments)

    dates = sitemap_dates((ROOT / "sitemap.xml").read_text(encoding="utf-8"))
    urls = changed_since(dates, options.since)
    print(f"{len(urls)} pages changed since {options.since}:")
    print("\n".join(f"  {url}" for url in urls))
    if not urls or not options.send:
        if urls:
            print("Nothing was sent. Add --send after the deployment has finished.")
        return 0

    key = ownership_key()
    try:
        waiting = not_live_yet(urls, dates, key)
        if waiting:
            print(f"error: {len(waiting)} of these pages are not live yet, for example {waiting[0]}", file=sys.stderr)
            return 1
        print(f"IndexNow answered {send(urls, key)}. It accepts the list; it does not promise indexing.")
    except urllib.error.URLError as error:
        print(f"error: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
