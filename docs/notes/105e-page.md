# 105e: what the freeze still needs from the page (session 24c, 2026-11-22)

Found while making the core ready; not done there (24c changes the core and
`data/`). It changes nothing heard today: the one removal is handled.

Point 1 (the page dropped a code's version) is fixed: the record keeps the
version, and every load, export and re-share asks the core for it
(`dl_play_version`; `test/versions.test.mjs`).

2. **The page's saved records know removed members by a hand copy.** A
   record keeps names, not ids. 24c gave `twang.kind` its stand-ins in
   `js/pins.js` (`gone`), held to the code's by `test/library.test.mjs`. A
   removed vibe is already left out of a record; a removed style, mode,
   voice, journey, choice or setting would be refused ("no such style"), as
   would a number past a narrowed range. The general answer is the page
   reading records through `data/codes.txt`'s rows, as the core reads codes.
