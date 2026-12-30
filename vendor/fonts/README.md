# Website fonts

Self-hosted Latin WOFF2 subsets. No visitor requests go to a font service.

- Bricolage Grotesque, variable normal 400-700 (optical size 12-96).
- Newsreader, variable normal and italic 400-600 (optical size 6-72).

Downloaded from the Google Fonts CSS distribution on 2026-09-07. Upstream
sources and SIL Open Font License notices:

- https://github.com/google/fonts/tree/main/ofl/bricolagegrotesque
- https://github.com/google/fonts/tree/main/ofl/newsreader

The corresponding OFL files are distributed with the public font assets.
The `*-latin.woff2` subsets are supplied by Google Fonts and are not modified.

The `*-core.woff2` files are made from them by `scripts/build_fonts.py`. They
hold printable ASCII and the bullets, hyphens and ellipses that browsers insert,
which is everything a published page needs. Newsreader is also limited to the
400-600 weights the stylesheet uses. Browsers load a Latin file only when a page
shows one of its other characters, such as an accented name typed into a form.
Neither license declares a Reserved Font Name, so modified copies may keep the
original name under the same license.

Keep code and HTTP examples in the existing system monospace stack.
