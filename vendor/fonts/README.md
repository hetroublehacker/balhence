# Website fonts

Self-hosted Latin WOFF2 subsets. No visitor requests go to a font service.

- Newsreader, variable normal and italic 400-600 (optical size 6-72): headlines and article prose.
- IBM Plex Sans, variable 400-700: text and controls. The stylesheet calls it BH Sans.
- IBM Plex Mono, 400 and 500: labels, data and code. The stylesheet calls it BH Mono.

Newsreader was downloaded from the Google Fonts CSS distribution on 2026-09-07
and the two IBM Plex families on 2026-12-30. Upstream sources and SIL Open Font
License notices:

- https://github.com/google/fonts/tree/main/ofl/newsreader
- https://github.com/google/fonts/tree/main/ofl/ibmplexsans
- https://github.com/google/fonts/tree/main/ofl/ibmplexmono

The corresponding OFL files are distributed with the public font assets.
`ibmplex-OFL.txt` is the upstream notice with its copyright sign written as
`(c)` and Unix line endings, so that every published text file stays ASCII.
The `*-latin.woff2` subsets are supplied by Google Fonts and are not modified.

The `*-core.woff2` files are made from them by `scripts/build_fonts.py`. They
hold printable ASCII and the bullets, hyphens and ellipses that browsers insert,
which is everything a published page needs. Newsreader is also limited to the
400-600 weights the stylesheet uses, and IBM Plex Sans to 400-700. Browsers load
a Latin file only when a page shows one of its other characters, such as an
accented name typed into a form.

The Newsreader license declares no Reserved Font Name, so its modified copies
keep the original name. The IBM Plex license reserves the name "Plex" for
unmodified copies. Its modified copies therefore carry their own name inside
the font and on disk (`bh-sans-core.woff2`, `bh-mono-400-core.woff2`,
`bh-mono-500-core.woff2`), and the stylesheet uses the BH names for the whole
family. Copyright and license records inside the fonts are unchanged.

The Bricolage Grotesque files and license remain here for the unpublished
collateral page in `../../collateral/`. No published page or stylesheet uses
them, and they are not part of the public build.
