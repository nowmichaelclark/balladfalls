# A vibe edit, and the two tracks

## A vibe edit

The vibes are plain text in `data/vibes.txt` that the core compiles in.
`docs/VIBES.md`, "How to edit a vibe", is the source. Bird's-eye may make
the edit, in one PR:

1. Edit `data/vibes.txt`.
2. Rewrite `core/golden/generation.hashes`.
3. Rebuild `js/dlplayer.wasm` with `tools/build-core.sh`.
4. Bump `BUILD` in `js/main.js` and `CACHE` in `sw.js` to the same next
   version, taken from the latest `main`.
5. Merge when CI is green, as `/finish` says.

## The two tracks

The **core track** is the phases of the charter (`docs/CORE.md`). The
**app track** is everything else: fixes, Painter redesigns, vibe tuning,
new buttons and menus. Both merge to `main`. These rules keep them apart:

- Each change is its own PR from the latest `main`. The second PR to merge
  takes the next `BUILD` and `CACHE` number. The two tracks do not share a
  branch.
- **Free at any time:** the look (`css/`, `design/`, icons, themes), and
  the menus and views that do not touch playback, the Library, covers and
  text.
- **Generator changes** (profiles, moods, choices) are in the core
  (`core/src/generator/`, with its data in `data/*.txt`). The generation
  goldens hold them. They go through the queue as Build items.
- **Audio bugs** in `core/` go through Bird's-eye into the queue.
- **New controls for a core feature:** a Painter session (`docs/PAINTER.md`)
  can design them first. A Build session connects them when the core
  feature exists.
