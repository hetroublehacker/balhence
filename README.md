# Balhence

A minimal, editorial website for AI-native cybersecurity, research, and security engineering. Static HTML, CSS, and JavaScript; no application framework or runtime package installation.

## Preview

```bash
python3 serve.py --port 8000
```

Open http://127.0.0.1:8000/. The preview serves only public assets, blocks internal folders and symlinks, and sends real 404 responses. It uses plain HTTP.

This directory is the main website. The existing nested `website/`, `website-tools/`, and `website-backups/` copies are preserved and excluded from publishing. The working collateral toolkit is the sibling `../website-tools/`.

## Experience

- Ten-section homepage: introduction, four priced engagements, the private submission archive, application services, the operating model, a sample finding excerpt, compliance evidence, three field notes, six buyer questions, and a direct enquiry. Prices, timelines and re-test terms on it repeat `pricing.html`; change them there first. The homepage meta description, the cost answers on service pages and several guides repeat prices too, and `tests/test_page_delivery.py` names any page that drifts. The page's `h1` is the display headline (`.hero-display`), "Penetration testing for the age of AI-driven attacks." It is set in three lines, each of which must fit on one row at every width, and the last carries the highlighter. The default social card repeats it. Beside it, a research record lists five published articles with their year and class. It repeats the archive cards on `/blogs`, and `tests/test_case_studies.py` fails if a title, a year or the total drifts. The header, mark, buttons and footer use the shared site styling.
- Dark by default. The header switch (a labelled row in the phone menu) turns on a light theme, and only that choice is stored in the browser. `theme.js` loads before the stylesheet, so a stored choice never flashes the wrong theme. Print always uses the light colours.
- Self-hosted type in three roles: Newsreader for headlines and article prose, IBM Plex Sans for text and controls, and IBM Plex Mono for labels, data and code. The stylesheet calls the two Plex families BH Sans and BH Mono (see `vendor/fonts/README.md`). Font licenses ship with the assets; the separate CTF keeps its terminal styling in the same palette.
- Conversational service copy and a growing article library. Research stories preserve their observation limits and redactions; guides focus on practical decisions.
- Twelve security capability areas, with cross-disciplinary and specialist enquiries routed to a tailored scope review. AI-native positioning retains human ownership, agreed data use, and explicit project boundaries.
- A dedicated Bug Bounty Archive at `/blogs` with first-person anonymized field notes, ten reviewed historical articles, distinct editorial covers, and local search/topic filters. The 23 buyer guides and checklists are at `/blog`, grouped into four topics.
- Motion is limited to a reading-progress line and a short entrance as content scrolls into view. Reduced-motion, slow-device and save-data preferences turn it off. No information depends on motion or pointer input.
- Security project routing plus a six-step web/API scope planner with local draft resume, PDF export, and a reviewed handoff to the contact form. The estimator does not price or estimate specialist work.
- Interactive synthetic report with executive, technical, remediation, and re-test views.
- Accessible mobile navigation, editable analytics preferences, and enquiry timeout/retry handling.
- Site search in the header on every page (`Ctrl`/`Cmd`+`K` or `/`). The dialog and its index load on first use, matching runs in the browser, and no query is sent anywhere or added to the address. Results cover pages, visible FAQ answers and glossary terms; choosing a question opens that answer.
- A penetration testing glossary at `/glossary`: 100 plain-language terms in seven groups with a local filter, deep links per term and `DefinedTermSet` structured data that mirrors the visible definitions.
- An Atom feed of guides and research at `/feed.xml`, and a plain-text guide to the public pages at `/llms.txt`.
- Copy buttons on article code samples, and a 404 page with search and popular destinations.
- One shared footer on every page except the standalone 404 and CTF pages.
- Six launch pages cover SOC 2, compliance, PCI DSS, HIPAA, AI/LLM testing and PTaaS. An ISO 27001 page completes the compliance set, and `/penetration-testing-for-startups` matches the published prices to a company's stage. A keyboard-accessible Solutions disclosure, contextual links and service-specific intake connect the pages.
- The site names no country as its market. The two country landing pages were retired on 30 December 2026 and their addresses forward to `/services` (see "Retiring a page"). Every page uses `lang="en"`, and no page declares a country edition or a one-country service area. Prices stay in USD.
- Search-focused service pages for web, API, SaaS, mobile, cloud, network and AI/LLM testing and secure code review, with direct proposal requests, contextual research links, and a lower-friction enquiry form. The broader AI-native capability map remains available.

The homepage uses CSS and the Web Animations API, without a canvas or an animation library. Font files are served locally; third-party runtime resources load only after eligible analytics consent, an explicit discussion opt-in, a form submission, or a reader's choice to load a historical media embed. Supporting pages retain the existing progressive motion layer.

## Main files

| Files | Purpose |
| --- | --- |
| `index.html`, `home.css`, `home.js` | Homepage and its entrance motion |
| `styles.css`, `app.js`, `config.js` | Shared design, navigation, forms, preferences |
| `theme.js` | Applies a stored light theme before the first paint |
| `scope-builder.*`, `scope-pdf.js` | Local planning and PDF export |
| `report-viewer.html`, `report-explorer.*` | Sample report explorer |
| `contact.html`, `contact-brief.*` | Enquiries and scope handoff |
| `book-a-call.html`, `book-a-call.js` | Email-confirmed security scoping call requests |
| `article-engagement.js` | Consent-gated GitHub Discussions reactions/comments |
| `services.html`, service pages, `insights/` | Service coverage and buyer guides |
| `blogs.html`, `case-studies.*`, field-note articles in `insights/` | First-person redacted stories, progressive filtering, and defensive lessons |
| `glossary.html`, `glossary.css`, `glossary.js` | Glossary page and its local filter |
| `search.js`, `search-index.json` | Site search dialog (loaded on demand by `app.js`) and its generated index |
| `scripts/build_site_data.py` | Generates `search-index.json`, `feed.xml` and `llms.txt` from the published pages, and the forwarding page for each retired address |
| `scripts/submit_indexnow.py` | Tells IndexNow search engines which pages changed, after a deployment. Prints the list unless `--send` is given |
| `scripts/responsive_images.py` | Makes the WebP copies of article images and covers (needs Pillow) |
| `scripts/build_fonts.py` | Makes the small `*-core.woff2` font files (needs fontTools and Brotli) |
| `embed.css` | Placeholder shown inside an article embed until a reader loads it |
| `build_public.py`, `serve.py`, `verify_site.py` | Publication boundary and validation |
| `favicon.svg`, `logo.svg`, `logo-lockup.svg`, `scripts/build-brand-icons.py` | Vector brand mark, the mark with its wordmark, and the script that builds them and the PNG/ICO icons |
| `og-generate.html`, `og-generate.js` | Source page for the 1200x630 social cards (not published) |
| `../website-tools/toolkit.py` | Local PDF and editable client-kit generation |

### One logo everywhere

The logo is the ink tile with the white B and yellow slash, beside the word Balhence. Every place that shows it uses one of these sources:

| Where | Source |
| --- | --- |
| Header, footer and social cards | `.brand` and `.brand-mark` in `styles.css`, which show `logo.svg` |
| Browser tab, home screen and Organization schema | `favicon.svg`, `favicon.png`, `favicon.ico`, `apple-touch-icon.png`, `icon-192.png`, `logo.png` |
| Planner print brief and the CTF page | `logo-lockup.svg`, the mark and wordmark as outlines |
| Planner PDF | The same outlines, copied into `scope-pdf.js` |

On an ink surface the tile takes a thin light edge; on paper it needs none. `favicon.svg` is the master. After changing it, run `python3 scripts/build-brand-icons.py` (it needs `requirements-maintainer.txt`), copy the three outlines into `scope-pdf.js`, and capture the social cards again. `tests/test_brand.py` fails if any copy differs. The sample report and the one-pager in `collateral/` carry the same logo but are built separately.

`/favicon.png` is a 96px opaque square with the mark inside the circular crop area. Keep its URL stable when updating the artwork so search crawlers can refresh it.

## Data and configuration

Public company information, the Formspree endpoint, optional calendar URL, article-engagement settings, and analytics ID live in `config.js`. Never place secrets in the browser bundle.

A light-theme choice is stored under `balhence_theme`; returning to dark removes it. Planner answers are stored under `balhence_scope_builder_v1`. A completed brief uses `balhence_scope_brief_v1` in session storage, expires after two hours, and is submitted only with the contact form. Failed storage or handoff is reported with copy/PDF recovery; resetting the planner clears saved drafts.

Explicit service links preselect the matching enquiry category. Selecting a different service skips a saved web/API brief without deleting it, so the brief cannot silently override a specialist enquiry.

Enquiry links can carry a fixed `source` label. Only allowlisted labels become the submitted `enquiry_source`; unknown values become `unlabelled`. This creates no tracking cookie or stored browsing history. On eligible pages, consented `contact_intent` events count tracked enquiry-link clicks, not submitted forms. Contact remains analytics-free; measure received and qualified leads in Formspree, the inbox, and your lead log.

Analytics stays off until acceptance and never loads on the planner, contact, call-request, or privacy pages. Visitors can change the choice through the footer. Decorative motion follows device preferences without storing a separate animation setting.

Enquiry and call-request submissions require Formspree connectivity. A call request supplies preferred times and is not a confirmed booking until Balhence replies by email. Live form delivery has not been exercised during this upgrade; automated tests intercept submissions.

Article reactions and comments are provider-ready through Giscus, but production configuration intentionally remains incomplete until GitHub Discussions is enabled and the Giscus app is installed for `hetroublehacker/balhence`. After setup, add the public category name and category ID to `config.js`. Until then, the integration renders nothing and sends no Giscus request. Once configured, visitors must explicitly choose to load the discussion before any third-party resource is requested; the canonical clean pathname prevents `.html` and extensionless URLs from creating duplicate threads.

## Verify and build

```bash
python3 scripts/build_site_data.py
python3 verify_site.py --preview
python3 -m unittest discover -s tests -v
python3 build_public.py --output _site
python3 verify_site.py --root _site --artifact --preview
python3 serve.py --directory _site --port 8000
```

`search-index.json`, `feed.xml`, `llms.txt` and the forwarding pages for retired addresses are generated and committed. Run `python3 scripts/build_site_data.py` after changing a title, description, heading, FAQ, glossary term, the set of published pages or the list of retired addresses; `--check` reports stale files without writing, and the unit tests fail until they are regenerated. When `search.js` or the index format changes, bump `SEARCH_ASSET_VERSION` in `app.js`.

The footer is identical on every page that has one, including the research importer's template in `scripts/import_medium_archive.py`. Change all copies together; `tests/test_site_data.py` fails if they drift.

The builder requires a new output path and refuses overwrites. It publishes an exact allowlist; source files, tests, collateral, backups, and repository metadata stay outside the artifact.

Keep every published text asset ASCII-only, including vendor bundles, research imports, and text written as HTML entities. Use CSS or SVG for decorative icons and plain ASCII punctuation for copy. The builder and verifier enforce this before publishing. The archive importer converts source punctuation to reviewed ASCII equivalents before calculating each final article hash, while retaining a separate hash of the original feed text. Binary assets are not decoded as text. Non-published byte-exact third-party provenance files retain their upstream bytes and remain outside the public artifact.

Case studies are generalized adaptations, not public vulnerability disclosures. Do not copy source reports, target identities, exact routes, payloads, credentials, personal data, or private evidence into the repository or public artifact. Synthetic implementation sketches and regression cases describe proposed defensive controls; they do not establish that a source issue has been fixed or independently reproduced. Source reports stay outside this project and outside the publication allowlist.

The bug-bounty-style HTTP notebooks are display-only reconstructions, not original captures. Use only reserved example hosts, invented `/redacted/` read-only paths, and explicit `[REDACTED]` credential placeholders. Label whether a response illustrates an observation, a baseline, or a proposed control. Tests check header redaction, HTTP framing, JSON bodies, and contained mobile scrolling.

Optional browser regression suites require Playwright with Chromium installed:

```bash
node tests/interaction-regression.cjs
node tests/experience-regression.cjs
node tests/capability-regression.cjs
node tests/blog-regression.cjs
node tests/engagement-booking-regression.cjs
node tests/seo-conversion-regression.cjs
node tests/launch-regression.cjs
node tests/flow-regression.cjs
node tests/search-regression.cjs
node tests/theme-regression.cjs
```

They do not depend on each other, so they can also run side by side in about 20 seconds:

```bash
ls tests/*-regression.cjs | xargs -P 6 -n 1 node
```

They exercise local previews and block external traffic. GitHub Actions validates static pages, JavaScript syntax, build safeguards, and the release artifact before deployment; pull requests validate without deployment. GitHub's machine has no extra Python packages, so it skips the six archive tests that need `requirements-maintainer.txt`. Run the suite locally with those packages installed before pushing.

The Python suite also checks search metadata uniqueness, ordinary-link reachability, commercial page schema and enquiry routes, sitemap/article date consistency, visible FAQ/schema parity, contextual incoming links, one language tag with no country targeting, and the retired addresses. The search-intent map, Search Console setup, real inbox checks and lead measurement are in `SEO-GROWTH.md`, a local working file that Git ignores. No rankings or enquiry volume are guaranteed.

### Adding a guide

1. Copy a recent guide in `insights/`. Give it its own title, description, `h1`, dates and `Article` data; the visible date, `dateModified` and the sitemap date must match.
2. Add a variant to `og-generate.js` and capture its card (see "Visual identity").
3. Add the page and its card to `PUBLIC_FILES` in `build_public.py`, the address to `sitemap.xml`, and a card plus a `hasPart` entry to `blog.html`.
4. Link to it from at least two related pages, inside a sentence rather than a list of links.
5. Run `python3 scripts/build_site_data.py`, then the checks above. Any price must already be on `/pricing`, or be listed in `PRICE_EXAMPLES` in `tests/test_page_delivery.py` with the sum that produces it.

### Refreshing the first-party research archive

The ten `research/*.html` first-party articles and their 43 preserved source images are generated from Aditya Soni's public RSS feed. Ten separate 1200x630 editorial covers are kept under deterministic importer configuration. Install the maintainer-only parser dependencies, then run the importer against a reviewed feed capture:

```bash
python3 -m pip install -r requirements-maintainer.txt
python3 scripts/import_medium_archive.py --feed /path/to/hetroublehacker-medium.xml
```

The default command must match `tests/fixtures/medium-import-manifest.json`; it cannot silently replace the expected text or image hashes. If Medium changes an article, inspect the text, embeds, image count, and canonical first. Only then refresh the lock deliberately with `--update-manifest`. Medium tracking pixels and RSS-only publication footers are excluded. The two unavailable legacy embed records are explicit in the importer, and the Dependency Confusion Gist is restored as visible code.

To change wording, links, covers or related reading without a new feed capture, edit the reviewed tables in the importer and run:

```bash
python3 scripts/import_medium_archive.py --refresh-existing-copy
```

Never edit an article body by hand: its text hash is locked, so the next refresh will stop. The importer also looks after the links. `LINK_TARGETS` sends readers to an archived copy when the original page has gone. Links inside code blocks become plain text. A link whose text shows a different address becomes plain text. `EDITED_IMAGES` lists screenshots that were edited after the import; a new import keeps the local version.

### Images, fonts and embeds

These rules keep pages light. `tests/test_page_delivery.py` checks each one.

- **Images:** articles and archive cards offer WebP copies through `<picture>`. The original JPEG and PNG files stay unchanged for social cards and the import manifest. After adding or replacing an image, run `python3 scripts/responsive_images.py`, add the new files to `PUBLIC_FILES`, and use `--check` to confirm the copies fit. The importer writes the markup for the ten historical articles; field notes and archive cards carry it by hand.
- **Covers on the first screen:** the ten archive articles open with their cover visible, so it loads with high priority. Everything further down the page stays lazy.
- **Fonts:** pages preload the ASCII-only core files for the headline and text faces, and the full Latin files load only when a page shows another character. Declare `@font-face` only in `styles.css`. A second declaration replaces the character ranges and downloads both files. `python3 scripts/build_fonts.py` rebuilds the core files and gives the same bytes each time.
- **Embeds:** Giphy and YouTube media in the archive starts as a local placeholder. Embedly is contacted only after a reader selects it. The privacy notice describes this, so change both together.
- **PDF export:** the scope planner loads its PDF library when someone asks for a PDF. The library's address and integrity hash sit on the `scope-pdf.js` tag in `scope-builder.html`.

### Retiring a page

GitHub Pages cannot send a server redirect, so a retired address keeps a small page that forwards at once.

1. Remove every link to the page, its sitemap entry and any schema that names it.
2. Add `"old-page.html": "new-page.html"` to `REDIRECTS` in `build_public.py`. Keep the old file in `PUBLIC_FILES`.
3. Run `python3 scripts/build_site_data.py`. It replaces the old file with a `noindex` page that carries an instant refresh and a canonical link to the new address, and loads nothing else.

`verify_site.py` then fails on any link to the retired address, on a forwarding page that does not match its entry, and on a refresh anywhere else.

`insights/index.html` and `research/index.html` use the same mechanism. Without them the two folder addresses returned a 404, because GitHub Pages sends `/insights` to `/insights/`. They forward to `/blog` and `/blogs`.

## Visual identity - 30 December 2026

The site reads as an evidence file: black ink ground, paper-coloured type, hairline rules and one highlighter. The light theme is the same page in reverse.

- **Tokens:** every colour, font and measure is a custom property at the top of `styles.css`. `:root` holds the dark theme and `:root[data-theme="light"]` the light one. `--paper`, `--paper-deep`, `--ink`, `--muted` and `--line` carry the page, so `--paper` is the page ground and is near-black by default; `--mark` is the only accent. `--danger`, `--warning` and `--success` are reserved for severity and status and are never decoration. Use a token for every colour, or the rule will be wrong in one theme.
- **Highlighter:** `--mark` sits behind a key phrase, the current tab, step or contents entry, a search match, an open question and a hovered row or button. It always carries `--mark-ink` text. Do not add a second accent.
- **Ink plates:** the call to action, the footer, code and finding panels look the same in both themes. Inside one, the surface tokens keep their light values and `--accent-fg`, `--fg-muted`, `--rule` and the button tokens switch over. On the dark page a plate also takes a hairline or a slightly raised ground, so its edge stays visible.
- **Sheets:** a picture of a printed page, such as the sample report page, stays paper in both themes.
- **Shapes:** corners are square, and there are no shadows, glows or decorative gradients. Groups of cards share one ruled grid instead of floating separately.
- **Type:** Newsreader at weight 400 for `h1`, `h2` and research titles; the sans for `h3`, `h4`, text and controls; the mono, in capitals with letter spacing, for labels and metadata.
- **Tables on phones:** a table with two columns fits the screen. A wider one becomes one block per row, with each value labelled by its column title. `flow.js` adds the labels, so every wide table needs a `caption` and a header row of `th scope="col"` cells. Without JavaScript the table keeps its columns and scrolls sideways.
- **Research covers:** archive thumbnails and article covers are shown in greyscale by CSS. The files keep their colour for social previews, and screenshots inside an article keep their colour.
- **Social cards:** they come from `og-generate.html`. Open it through the local preview (add `?variant=` and a name from `og-generate.js` for a guide's card) and capture `#og-card` at 1200x630.

`tests/test_page_delivery.py` checks text contrast for the page, ink plate, highlighter and status pairs in both themes.

## Shared interaction design

The notes below record earlier releases. The 30 December 2026 identity replaced the homepage illustration and the styling they describe. The section tracking in `flow.js` and the arrow feedback on buttons remain from that adaptation.

The 30 September UI update adapts ThreeUI Community patterns to the site's static HTML. The public artifact includes the MIT notice at `vendor/threeui-community-LICENSE.txt`; source provenance and the pinned revision are recorded in `vendor/README.md`.

The current **Latest Landing Pages** reference is [Kage](https://threeui.com/landing-pages/kage-landing-page), and the **Latest Hero Sections** reference is [Sylva - Living Green](https://threeui.com/hero/sylva/living-green). Their numbered chapter links, framed illustration, and small contextual panels informed the homepage composition. Balhence retains its own illustration, brand, content, and assets.

`flow.css` and `flow.js` supply shared button feedback, hero surfaces, section navigation, and overflow-table hints on every public page. Service docks use native anchors with a current-section state; articles retain their desktop contents list and expose a scrollable contents row on phones. The service chooser precedes the capability catalog. Contact offers a direct form jump. The report viewer, planner, privacy notice, and CTF keep the controls appropriate to their tasks.

Primary actions are immediately visible. Reveals use short, bounded movement, unobserve completed items, and show focused content immediately. Motion follows OS reduced-motion and slow-update preferences. Visible animation controls have been removed from every page; old saved pause values are no longer read or written. No new analytics or external runtime requests are added.

Native links, navigation, tables and forms work without JavaScript. `tests/flow-regression.cjs` covers section tracking, resizing, form access, table scrolling and preference transitions; the existing experience, interaction, conversion, guide and launch suites cover the surrounding journeys.

30 September release verification: 45 Python checks and 70 browser checks passed. All 36 public pages were reviewed at 390px and 1440px, including visible headings, section targets and table containment. That build contained 84 files; source and artifact validation both checked 2,325 URL references. No test sent an enquiry.

### Typography background - 1 October 2026

**Retired on 30 December 2026.** No page loads `type-field.css` or `type-field.js`, and neither file is published; `tests/test_page_delivery.py` fails if a page loads them again. The source, bundle, build script, CI step and `tests/type-field-regression.cjs` are still in the repository, and that suite reports that there is nothing to check. The rest of this section describes the animation as it was.

All public pages load `type-field.css` and `type-field.js`. The native canvas adapter in `src/animation/mount.ts` uses the verified local [ThreeUI Typography Vortex](https://threeui.com/text-animation/typography-vortex) renderer. The rotating phrase names Balhence, penetration testing, web and API security, SaaS, cloud, identity, and AI/LLM security. Viewports up to 600px use the static CSS treatment to avoid decorative canvas work and layout instability on mobile. Source hashes and MIT provenance are recorded in `vendor/threeui/SOURCE.txt` and checked during every animation build.

The background stays behind hero content and never intercepts links or native scrolling. It is deliberately passive: pointer movement cannot dissolve or displace the field, and clicking cannot trigger suction. There are no pause or play controls. The renderer caches ring bitmaps, draws at the display's animation cadence, caps pixel ratio at 2, and suspends offscreen or in hidden documents. The adapter removes the canvas for reduced motion, slow updates, forced colors, data saving or print, retaining the static CSS surface. Page content remains available without JavaScript or Canvas 2D.

The startup update removes the React runtime, shared stylesheet import and animation font download. The 11 KB script loads asynchronously from the page head and mounts as soon as the hero is parsed, using system monospace text without waiting for fonts or footer scripts. Its previous React bundle was 235 KB. All animation resources are local; the original component/CSS/font remain in the repository for provenance, while only the renderer and its MIT notice are deployed. Other site typography continues to use its existing local fonts.

Run `npm ci --ignore-scripts --no-audit --no-fund`, then `npm run build:animation` after editing the native adapter. Commit the generated `type-field.js`; CI uses `npm run check:animation` to verify its source and 16 KB size limit. Run `node tests/type-field-regression.cjs` for actual rendered motion, absence of retired pointer/click paths, font-independent startup, device preferences, responsive layout, and all-page checks.

Initial 1 October verification: 45 Python checks and 44 browser checks passed (12 typography, 10 page-flow, 11 homepage/report/planner, 11 interaction checks). Every public page initializes the same background; eight layout families were checked at 390px and 1440px. Source and artifact validation cover 2,398 URL references. The CTF keyboard handler is scoped to the answer field.

After removing visible controls and pointer/click effects, targeted browser checks cover all-page control absence, passive-canvas behavior, and rendered animation with time frozen.

## Publishing

Set GitHub Pages source to **GitHub Actions** before pushing. Publish the generated artifact, never the repository root. With **Deploy from a branch**, GitHub publishes the whole repository on every push, without running the checks. A local build verifies the artifact; confirm the Actions deployment separately after pushing.

After a deployment has finished, Bing and the other IndexNow engines can be told what changed. The first command only prints the list. The second sends those public addresses and the public key file's name to `api.indexnow.org`, after checking that the new sitemap is live:

```bash
python3 scripts/submit_indexnow.py --since YYYY-MM-DD
python3 scripts/submit_indexnow.py --since YYYY-MM-DD --send
```

Google does not take part in IndexNow; use Search Console for it.

Use HTTPS and appropriate response headers in production. The preview demonstrates defensive headers; the production host must provide them. Confirm the configured origin, form delivery, and externally shared business claims before publishing.

GitHub Pages alone cannot configure the full response-header policy. Use a suitable host or reverse proxy for a response-header CSP, `frame-ancestors 'none'`, and `X-Frame-Options: DENY` on HTML. Allow same-origin framing for `sample-vapt-report.pdf`, which the report viewer embeds. Add HSTS only after HTTPS is stable, plus `X-Content-Type-Options: nosniff`, a restrictive `Permissions-Policy`, and an appropriate `Referrer-Policy`.

Recovery material and pre-existing worktrees remain outside the public artifact. The sample PDF is built outside this repository and committed after review.
