#!/usr/bin/env python3
"""Build an allowlisted public artifact for Balhence Pages deployment."""

from __future__ import annotations

import argparse
import os
import shutil
import stat
import tempfile
from pathlib import Path, PurePosixPath


SOURCE_ROOT = Path(__file__).resolve().parent
PUBLIC_FILES = (
    "ai-llm-penetration-testing.html",
    "cloud-penetration-testing.html",
    "compliance-penetration-testing.html",
    "hipaa-penetration-testing.html",
    "iso-27001-penetration-testing.html",
    "mobile-application-penetration-testing.html",
    "secure-code-review.html",
    "compliance-checkbox-pentest.html",
    "insights/does-soc-2-require-penetration-testing.html",
    "insights/how-to-choose-a-penetration-testing-company.html",
    "insights/index.html",
    "insights/how-to-plan-llm-security-testing.html",
    "insights/mcp-server-security-testing.html",
    "insights/pci-dss-network-segmentation-testing.html",
    "insights/ptaas-vs-annual-penetration-test.html",
    "insights/vulnerability-assessment-vs-penetration-testing.html",
    "insights/vibe-coding-security-checklist.html",
    "insights/saas-tenant-isolation-testing.html",
    "insights/prompt-injection-testing.html",
    "insights/penetration-testing-rfp-template.html",
    "insights/penetration-testing-process-timeline.html",
    "insights/penetration-testing-attestation-letter.html",
    "insights/how-often-penetration-testing.html",
    "insights/bug-bounty-vs-penetration-testing.html",
    "insights/black-box-vs-white-box-penetration-testing.html",
    "insights/api-penetration-testing-checklist.html",
    "insights/ai-red-teaming-vs-penetration-testing.html",
    "pci-dss-penetration-testing.html",
    "network-penetration-testing.html",
    "penetration-testing-as-a-service.html",
    "penetration-testing-for-startups.html",
    "penetration-testing-services-usa.html",
    "soc-2-penetration-testing.html",

    ".nojekyll",
    ".well-known/security.txt",
    "404.html",
    "CNAME",
    "d4627c921ee756e5a1d004e47bed20a8.txt",
    "about.html",
    "attack-path-validation.html",
    "assets/checkbox-pentest-cover.webp",
    "assets/research/archive-automating-idor-v2.jpg",
    "assets/research/archive-bug-bounty-bash-v2.jpg",
    "assets/research/archive-crlf-injection-v2.jpg",
    "assets/research/archive-cve-2020-28726-v2.jpg",
    "assets/research/archive-dependency-confusion-v2.jpg",
    "assets/research/archive-first-bounty-target-v2.jpg",
    "assets/research/archive-first-xss-v2.jpg",
    "assets/research/archive-http-request-smuggling-v2.jpg",
    "assets/research/archive-inspect-element-v2.jpg",
    "assets/research/archive-secret-api-keys-v2.jpg",
    "assets/research/1900aeef79f6-01.png",
    "assets/research/1900aeef79f6-02.png",
    "assets/research/22cdcc829976-01.jpeg",
    "assets/research/272b46f66907-01.jpeg",
    "assets/research/272b46f66907-02.png",
    "assets/research/272b46f66907-03.png",
    "assets/research/272b46f66907-04.png",
    "assets/research/272b46f66907-05.png",
    "assets/research/272b46f66907-06.png",
    "assets/research/272b46f66907-07.png",
    "assets/research/272b46f66907-08.png",
    "assets/research/272b46f66907-09.png",
    "assets/research/272b46f66907-10.png",
    "assets/research/272b46f66907-11.png",
    "assets/research/27f622bc47c0-01.png",
    "assets/research/2b3dbe9fa0b8-01.jpeg",
    "assets/research/2b3dbe9fa0b8-02.png",
    "assets/research/2b3dbe9fa0b8-03.png",
    "assets/research/2b3dbe9fa0b8-04.png",
    "assets/research/2b3dbe9fa0b8-05.png",
    "assets/research/2b3dbe9fa0b8-06.png",
    "assets/research/438596ff72f5-01.jpeg",
    "assets/research/438596ff72f5-02.png",
    "assets/research/472c67f1cb46-01.png",
    "assets/research/472c67f1cb46-02.png",
    "assets/research/472c67f1cb46-03.png",
    "assets/research/472c67f1cb46-04.png",
    "assets/research/472c67f1cb46-05.png",
    "assets/research/58d3a9946225-01.png",
    "assets/research/58d3a9946225-02.png",
    "assets/research/58d3a9946225-03.png",
    "assets/research/58d3a9946225-04.png",
    "assets/research/7080e48df8b4-01.png",
    "assets/research/7080e48df8b4-02.png",
    "assets/research/7080e48df8b4-03.png",
    "assets/research/7080e48df8b4-04.png",
    "assets/research/7080e48df8b4-05.png",
    "assets/research/7080e48df8b4-06.png",
    "assets/research/b963bffb36cd-01.png",
    "assets/research/b963bffb36cd-02.png",
    "assets/research/b963bffb36cd-03.png",
    "assets/research/b963bffb36cd-04.png",
    "assets/research/b963bffb36cd-05.png",
    "assets/research/field-note-async-export-authorization.jpg",
    "assets/research/field-note-current-password-null-bypass.jpg",
    "assets/research/field-note-draft-write-authorization.jpg",
    "assets/research/field-note-evidence-gated-workflows.jpg",
    "assets/research/field-note-ai-agent-mcp-root-rce.jpg",
    "assets/research/field-note-mixed-batch-authorization.jpg",
    "assets/research/field-note-private-response-cache-boundary.jpg",
    "assets/research/field-note-server-owned-validation-rules.jpg",
    "assets/research/field-note-server-side-url-import.jpg",
    "assets/research/field-note-session-authority-boundary.jpg",
    "assets/research/1900aeef79f6-01-1047.webp",
    "assets/research/1900aeef79f6-01-720.webp",
    "assets/research/1900aeef79f6-02-1440.webp",
    "assets/research/1900aeef79f6-02-720.webp",
    "assets/research/22cdcc829976-01-1440.webp",
    "assets/research/22cdcc829976-01-720.webp",
    "assets/research/272b46f66907-01-1440.webp",
    "assets/research/272b46f66907-01-720.webp",
    "assets/research/272b46f66907-06-1296.webp",
    "assets/research/272b46f66907-06-720.webp",
    "assets/research/272b46f66907-08-1373.webp",
    "assets/research/272b46f66907-10-1086.webp",
    "assets/research/272b46f66907-10-720.webp",
    "assets/research/27f622bc47c0-01-1080.webp",
    "assets/research/27f622bc47c0-01-720.webp",
    "assets/research/2b3dbe9fa0b8-01-1280.webp",
    "assets/research/2b3dbe9fa0b8-01-720.webp",
    "assets/research/2b3dbe9fa0b8-02-1136.webp",
    "assets/research/2b3dbe9fa0b8-03-545.webp",
    "assets/research/2b3dbe9fa0b8-04-1440.webp",
    "assets/research/2b3dbe9fa0b8-04-720.webp",
    "assets/research/2b3dbe9fa0b8-05-1440.webp",
    "assets/research/2b3dbe9fa0b8-05-720.webp",
    "assets/research/438596ff72f5-01-1440.webp",
    "assets/research/438596ff72f5-01-720.webp",
    "assets/research/438596ff72f5-02-1162.webp",
    "assets/research/438596ff72f5-02-720.webp",
    "assets/research/472c67f1cb46-01-720.webp",
    "assets/research/472c67f1cb46-01-963.webp",
    "assets/research/58d3a9946225-01-482.webp",
    "assets/research/58d3a9946225-03-1248.webp",
    "assets/research/58d3a9946225-03-720.webp",
    "assets/research/7080e48df8b4-01-1440.webp",
    "assets/research/7080e48df8b4-01-720.webp",
    "assets/research/7080e48df8b4-04-1211.webp",
    "assets/research/7080e48df8b4-04-720.webp",
    "assets/research/7080e48df8b4-06-953.webp",
    "assets/research/archive-automating-idor-v2-1200.webp",
    "assets/research/archive-automating-idor-v2-640.webp",
    "assets/research/archive-automating-idor-v2-800.webp",
    "assets/research/archive-bug-bounty-bash-v2-1200.webp",
    "assets/research/archive-bug-bounty-bash-v2-640.webp",
    "assets/research/archive-bug-bounty-bash-v2-800.webp",
    "assets/research/archive-crlf-injection-v2-1200.webp",
    "assets/research/archive-crlf-injection-v2-640.webp",
    "assets/research/archive-crlf-injection-v2-800.webp",
    "assets/research/archive-cve-2020-28726-v2-1200.webp",
    "assets/research/archive-cve-2020-28726-v2-640.webp",
    "assets/research/archive-cve-2020-28726-v2-800.webp",
    "assets/research/archive-dependency-confusion-v2-1200.webp",
    "assets/research/archive-dependency-confusion-v2-640.webp",
    "assets/research/archive-dependency-confusion-v2-800.webp",
    "assets/research/archive-first-bounty-target-v2-1200.webp",
    "assets/research/archive-first-bounty-target-v2-640.webp",
    "assets/research/archive-first-bounty-target-v2-800.webp",
    "assets/research/archive-first-xss-v2-1200.webp",
    "assets/research/archive-first-xss-v2-640.webp",
    "assets/research/archive-first-xss-v2-800.webp",
    "assets/research/archive-http-request-smuggling-v2-1200.webp",
    "assets/research/archive-http-request-smuggling-v2-640.webp",
    "assets/research/archive-http-request-smuggling-v2-800.webp",
    "assets/research/archive-inspect-element-v2-1200.webp",
    "assets/research/archive-inspect-element-v2-640.webp",
    "assets/research/archive-inspect-element-v2-800.webp",
    "assets/research/archive-secret-api-keys-v2-1200.webp",
    "assets/research/archive-secret-api-keys-v2-640.webp",
    "assets/research/archive-secret-api-keys-v2-800.webp",
    "assets/research/b963bffb36cd-01-1283.webp",
    "assets/research/b963bffb36cd-01-720.webp",
    "assets/research/b963bffb36cd-03-1440.webp",
    "assets/research/b963bffb36cd-03-720.webp",
    "assets/research/b963bffb36cd-04-1440.webp",
    "assets/research/b963bffb36cd-04-720.webp",
    "assets/research/b963bffb36cd-05-1440.webp",
    "assets/research/b963bffb36cd-05-720.webp",
    "assets/research/field-note-ai-agent-mcp-root-rce-1200.webp",
    "assets/research/field-note-ai-agent-mcp-root-rce-640.webp",
    "assets/research/field-note-ai-agent-mcp-root-rce-800.webp",
    "assets/research/field-note-current-password-null-bypass-1200.webp",
    "assets/research/field-note-current-password-null-bypass-640.webp",
    "assets/research/field-note-current-password-null-bypass-800.webp",
    "assets/research/field-note-draft-write-authorization-1200.webp",
    "assets/research/field-note-draft-write-authorization-640.webp",
    "assets/research/field-note-draft-write-authorization-800.webp",
    "assets/research/field-note-evidence-gated-workflows-1200.webp",
    "assets/research/field-note-evidence-gated-workflows-640.webp",
    "assets/research/field-note-evidence-gated-workflows-800.webp",
    "assets/research/field-note-mixed-batch-authorization-1200.webp",
    "assets/research/field-note-mixed-batch-authorization-640.webp",
    "assets/research/field-note-mixed-batch-authorization-800.webp",
    "assets/research/field-note-private-response-cache-boundary-1200.webp",
    "assets/research/field-note-private-response-cache-boundary-640.webp",
    "assets/research/field-note-private-response-cache-boundary-800.webp",
    "assets/research/field-note-server-owned-validation-rules-1200.webp",
    "assets/research/field-note-server-owned-validation-rules-640.webp",
    "assets/research/field-note-server-owned-validation-rules-800.webp",
    "assets/research/field-note-server-side-url-import-1200.webp",
    "assets/research/field-note-server-side-url-import-640.webp",
    "assets/research/field-note-server-side-url-import-800.webp",
    "assets/research/field-note-session-authority-boundary-1200.webp",
    "assets/research/field-note-session-authority-boundary-640.webp",
    "assets/research/field-note-session-authority-boundary-800.webp",
    "api-penetration-testing.html",
    "app.js",
    "article-engagement.js",
    "blog.html",
    "blogs.html",
    "book-a-call.html",
    "book-a-call.js",
    "case-studies.css",
    "case-studies.js",
    "config.js",
    "contact-brief.css",
    "contact-brief.js",
    "contact.html",
    "ctf.html",
    "experience.css",
    "experience.js",
    "favicon.svg",
    "favicon.png",
    "favicon.ico",
    "feed.xml",
    "apple-touch-icon.png",
    "icon-192.png",
    "embed.css",
    "flow.css",
    "flow.js",
    "glossary.css",
    "glossary.html",
    "glossary.js",
    "home.css",
    "home.js",
    "index.html",
    "insights/ai-native-penetration-testing-human-validated.html",
    "insights/async-export-authorization.html",
    "insights/current-password-null-bypass.html",
    "insights/draft-write-authorization.html",
    "insights/evidence-gated-workflows.html",
    "insights/how-to-scope-web-api-pentest.html",
    "insights/ai-agent-mcp-root-rce.html",
    "insights/mixed-batch-authorization.html",
    "research/automating-burp-idor.html",
    "research/bug-bounty-with-bash.html",
    "research/crlf-injection-playbook.html",
    "research/cve-2020-28726.html",
    "research/dependency-confusion.html",
    "research/find-secret-api-keys.html",
    "research/first-bounty-target.html",
    "research/http-request-smuggling-plain-english.html",
    "research/index.html",
    "research/inspect-element-bounty.html",
    "research/tale-of-my-first-xss.html",
    "insights/private-response-cache-boundary.html",
    "insights/saas-vapt-readiness-checklist.html",
    "insights/server-owned-validation-rules.html",
    "insights/server-side-url-import.html",
    "insights/session-authority-boundary.html",
    "insights/web-api-pentest-cost-scope-guide.html",
    "insights/what-good-pentest-report-includes.html",
    "logo-lockup.svg",
    "logo.svg",
    "logo.png",
    "llms.txt",
    "motion.css",
    "motion.js",
    "og-ai-native-pentesting.png",
    "og-choose-pentest-company.png",
    "og-compliance-checkbox-pentest.png",
    "og-image.png",
    "og-vibe-coding-security.png",
    "og-tenant-isolation-testing.png",
    "og-soc-2-pentest.png",
    "og-ptaas-vs-annual-pentest.png",
    "og-prompt-injection-testing.png",
    "og-pentest-rfp-template.png",
    "og-pentest-process-timeline.png",
    "og-pci-segmentation-testing.png",
    "og-llm-pentest-planning.png",
    "og-how-often-pentest.png",
    "og-bug-bounty-vs-pentest.png",
    "og-black-box-white-box.png",
    "og-attestation-letter.png",
    "og-assessment-vs-pentest.png",
    "og-api-pentest-checklist.png",
    "og-ai-red-teaming.png",
    "og-mcp-security-testing.png",
    "og-pentest-cost-scope.png",
    "og-pentest-report.png",
    "og-saas-pentest-readiness.png",
    "og-scope-pentest.png",
    "penetration-testing-india.html",
    "pricing.html",
    "privacy.html",
    "report-explorer.css",
    "report-explorer.js",
    "report-viewer.html",
    "robots.txt",
    "saas-penetration-testing.html",
    "sample-vapt-report.pdf",
    "scope-builder.css",
    "scope-builder.html",
    "scope-builder.js",
    "scope-lab.css",
    "scope-lab.js",
    "scope-pdf.js",
    "search-index.json",
    "search.js",
    "services.html",
    "site.webmanifest",
    "sitemap.xml",
    "styles.css",
    "theme.js",
    "trust.html",
    "vendor/ScrollTrigger-3.15.0.min.js",
    "vendor/gsap-3.15.0.min.js",
    "vendor/fonts/bh-mono-400-core.woff2",
    "vendor/fonts/ibm-plex-mono-400-latin.woff2",
    "vendor/fonts/bh-mono-500-core.woff2",
    "vendor/fonts/ibm-plex-mono-500-latin.woff2",
    "vendor/fonts/bh-sans-core.woff2",
    "vendor/fonts/ibm-plex-sans-latin.woff2",
    "vendor/fonts/ibmplex-OFL.txt",
    "vendor/fonts/newsreader-core.woff2",
    "vendor/fonts/newsreader-latin.woff2",
    "vendor/fonts/newsreader-italic-core.woff2",
    "vendor/fonts/newsreader-italic-latin.woff2",
    "vendor/fonts/newsreader-OFL.txt",
    "vendor/jspdf-4.2.1.umd.min.js",
    "vendor/three-experience-0.185.1.module.min.js",
    "vendor/threeui-community-LICENSE.txt",
    "web-application-penetration-testing.html",
)
PUBLIC_FILE_SET = frozenset(PUBLIC_FILES)
# Retired addresses and the page each one forwards to. GitHub Pages cannot send a
# server redirect, so scripts/build_site_data.py writes a small noindex page with an
# instant refresh for each entry. verify_site.py rejects any link to a retired address.
REDIRECTS = {
    "penetration-testing-india.html": "services.html",
    "penetration-testing-services-usa.html": "services.html",
    # Folder addresses that readers reach by shortening an article's URL.
    "insights/index.html": "blog.html",
    "research/index.html": "blogs.html",
}
PUBLIC_TEXT_SUFFIXES = frozenset({
    ".css", ".html", ".js", ".json", ".mjs", ".svg", ".txt", ".webmanifest", ".xml",
})
PUBLIC_TEXT_NAMES = frozenset({".nojekyll", "CNAME"})


def is_public_text(relative: str) -> bool:
    path = PurePosixPath(relative)
    return path.suffix.lower() in PUBLIC_TEXT_SUFFIXES or path.name in PUBLIC_TEXT_NAMES


def public_path(relative: str) -> str:
    """Return the canonical public path for one allowlisted source file."""
    if relative == "index.html":
        return "/"
    if relative.endswith("/index.html"):
        return f"/{relative.removesuffix('index.html')}"
    if relative.endswith(".html"):
        return f"/{relative[:-5]}"
    return f"/{relative}"


def public_file_for_path(path: str, files: frozenset[str] | set[str] | None = None) -> str:
    """Map a canonical or legacy request path to its physical public file."""
    files = PUBLIC_FILE_SET if files is None else files
    if path == "/":
        return "index.html"
    relative = path.lstrip("/")
    # The homepage has one clean spelling: "/". Keep "/index.html" as the
    # legacy file URL, but do not invent a second clean alias at "/index".
    if relative == "index":
        return relative
    if relative in files:
        return relative
    if relative and not relative.endswith("/") and f"{relative}.html" in files:
        return f"{relative}.html"
    # GitHub Pages answers a folder address with the folder's own index page.
    folder_index = f"{relative.rstrip('/')}/index.html"
    if folder_index in files:
        return folder_index
    return relative


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Build the allowlisted Balhence public site artifact.")
    parser.add_argument("--output", type=Path, default=Path("_site"), help="New output directory, default: _site")
    return parser.parse_args()


def resolve_output(value: Path) -> Path:
    output = value.expanduser()
    if not output.is_absolute():
        output = SOURCE_ROOT / output
    # Check the lexical path before resolve() can hide a dangling link.
    if any(part.is_symlink() for part in (output, *output.parents)):
        raise SystemExit("error: output cannot contain a symbolic link")
    output = output.resolve(strict=False)

    forbidden = {Path("/"), Path.home().resolve(), SOURCE_ROOT}
    if output in forbidden or output in SOURCE_ROOT.parents:
        raise SystemExit("error: output cannot be the site root, home directory, filesystem root, or their parent")
    if output.exists() or output.is_symlink():
        raise SystemExit(f"error: output already exists; choose a new empty path: {output}")
    if SOURCE_ROOT in output.parents:
        relative = output.relative_to(SOURCE_ROOT)
        if relative.parts and relative.parts[0] in {
            ".git", ".github", "vendor", "insights", ".well-known", "tests",
            "website", "website-tools", "website-backups",
        }:
            raise SystemExit("error: output cannot replace a source or repository directory")
    return output


def public_source(root: Path, relative: str) -> Path:
    """Resolve one allowlisted regular file without following any symlink."""
    public_path = PurePosixPath(relative)
    if (
        not relative or public_path.is_absolute() or ".." in public_path.parts
        or public_path.as_posix() != relative or "\\" in relative
    ):
        raise ValueError(f"invalid public asset path: {relative}")
    current = root
    for part in public_path.parts:
        current = current / part
        if current.is_symlink():
            raise ValueError(f"linked public asset or parent directory: {relative}")
    if not stat.S_ISREG(current.stat().st_mode):
        raise ValueError(f"public asset is not a regular file: {relative}")
    current.resolve().relative_to(root.resolve())
    return current


def validate_sources(root: Path | None = None) -> None:
    root = SOURCE_ROOT if root is None else root
    if len(PUBLIC_FILES) != len(PUBLIC_FILE_SET):
        raise SystemExit("error: duplicate path in PUBLIC_FILES")
    for retired, target in REDIRECTS.items():
        if retired not in PUBLIC_FILE_SET or target not in PUBLIC_FILE_SET:
            raise SystemExit(f"error: redirect {retired} -> {target} must name two published pages")
        if not retired.endswith(".html") or not target.endswith(".html") or target in REDIRECTS:
            raise SystemExit(f"error: redirect {retired} must forward straight to a live HTML page")
    for relative in PUBLIC_FILES:
        try:
            source = public_source(root, relative)
            if is_public_text(relative):
                source.read_bytes().decode("ascii")
        except UnicodeDecodeError as error:
            raise SystemExit(
                f"error: non-ASCII public text asset {relative} at byte {error.start}"
            ) from error
        except (OSError, RuntimeError, ValueError) as error:
            raise SystemExit(f"error: unsafe or missing public asset {relative}: {error}") from error


def build(output: Path) -> None:
    output = resolve_output(output)
    validate_sources()
    output.parent.mkdir(parents=True, exist_ok=True)
    staging = Path(tempfile.mkdtemp(prefix=f".{output.name}.tmp-", dir=output.parent))
    reserved_output = False
    try:
        for relative in PUBLIC_FILES:
            source = public_source(SOURCE_ROOT, relative)
            destination = staging / relative
            destination.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(source, destination, follow_symlinks=False)

        # Check the copied bytes' paths too: a source changed to a symlink
        # during copy must never turn into a linked release asset.
        for relative in PUBLIC_FILES:
            public_source(staging, relative)
        actual = frozenset(
            path.relative_to(staging).as_posix()
            for path in staging.rglob("*")
            if path.is_file()
        )
        if actual != PUBLIC_FILE_SET:
            missing = sorted(PUBLIC_FILE_SET - actual)
            extra = sorted(actual - PUBLIC_FILE_SET)
            raise RuntimeError(f"artifact manifest mismatch; missing={missing}, extra={extra}")
        # mkdir is an exclusive claim: rename/replace alone may overwrite an
        # empty directory created after the initial output-path check.
        output.mkdir()
        reserved_output = True
        for child in staging.iterdir():
            os.rename(child, output / child.name)
        staging.rmdir()
    except Exception:
        if staging.exists():
            shutil.rmtree(staging)
        if reserved_output:
            shutil.rmtree(output)
        raise


def main() -> None:
    args = parse_args()
    output = resolve_output(args.output)
    build(output)
    print(f"Built {len(PUBLIC_FILES)} public files in {output}")


if __name__ == "__main__":
    main()
