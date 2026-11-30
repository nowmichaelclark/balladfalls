# The standing rules, for every code session

A Build, Fix, Tune or Paint session follows these rules. They were in
`docs/QUEUE.md` until 2026-11-30 (as in Broken Friends, the queue now holds
only the work). `/finish` runs the checks of the item from here.

## The PR

- **One PR for each item.** If it is cleaner, split an item into a and b.
  Start each PR from the latest `main`, take the next version number, and
  bump `BUILD` and `CACHE` together.
- **Merge the latest `main` into your branch before you merge.** Never
  rebase: force-pushes are refused on Mikey's machine. If `js/dlplayer.wasm`
  or `BUILD` and `CACHE` conflict, take main's, rebuild with
  `tools/build-core.sh`, take the next version after main's, and let CI run
  again on that last commit.
- **Merging:** see `.claude/skills/finish/merge-policy.md`.
- **When a PR is merged,** add one line to `docs/DONE.md`: the PR number,
  the commit preview URL, and what the ears should listen for.
- **A finished item leaves the queue.** An old citation such as "item 46"
  names the text in the archived queue items, docs/archive/queue-items.md.
  Read it at the commit that `docs/archived.txt` names.

## Before you start

- **Look at the nightly first.** Before an item, look at the latest
  `nightly.yml` run on `main`. If it is red for a reason in the code, fix
  that first, in its own PR.
- **An item that touches `core/`** also follows `core/AGENTS.md`: the
  core's rules, and the rules for new sounds.

## The sound

- **Measure, do not guess.** For each new voice, texture or kit:
  - calibrate its level to its layer's median, on notes of 0.4 s
    (`measure.mjs --voice`);
  - measure its `VOICE_COST` by render timing;
  - keep its share of 2-5 kHz at the tone probe at or below the flute's.

  The last one is the coffee-shop test: Mikey's aim is that nothing should
  bother people in a coffee shop. For each new profile, solve its `level` so
  that its loops land on the catalog median (`measure.mjs --profile <id>`).
- **Refusals,** on full and on Lite, for the loops that the item touches.
  At full quality, the melody's refusals stay near zero. On Lite, they are no
  worse than the catalog. For a requested loop, read the rule per profile: a
  request may not make any profile's Lite refusals worse than that profile's
  own (brain, 2026-10-31).
- **The core baseline:** run `node tools/baseline.mjs`. It plays a fixed set
  on the player in Node (40 loops, full and Lite, mono and stereo, every
  voice, the refusals, the costs), and fails on any difference from
  `test/core-baseline.json`. If a change must not change the sound, it must
  leave the baseline passing. If a change is meant to change the sound, run
  `node tools/baseline.mjs --update` in the same PR, and say in the body
  what moved and why. A PR that moves the core's sound also updates the
  stored render hashes that it moves.
- **The balance lock:** run `stats.mjs --check`. If a locked figure moves,
  report which figure and by how much, re-baseline at `--n 10000`, and say
  so.
- **The long pieces hold** (brain, 2026-11-14). If a sound change moves what
  a loop plays (a note, a hit, a velocity; not a width or a tone), it must
  pass the full `node tools/longform.mjs` and keep every check that it kept
  on `main`. Read the result from CI (`.github/workflows/longform.yml`, eight
  shards, against main's table), never locally. Say in the PR what moved.
- **Existing loops:** say exactly what changes for specs that exist. Anything
  that the item does not name must render the same.
- **The tablet's margin.** Mikey's Lenovo tablet, the weakest device that he
  supports, has about 1.8 times headroom on Lite (`js/quality.js`). If a
  change adds work on the audio thread, report the baseline's costs and keep
  them within 5%, unless the PR says why.
- **Sound items** name two corpus loops (corpus seed 20261009) that draw the
  new sound, with a time, in their line in `docs/DONE.md`. Then Bird's-eye can
  build the album without a search.

## Taste and decisions

- **Taste:** if the item leaves a musical choice open, take the more
  conservative option, and write it in the PR, marked "for Mikey's ears".
  Never guess in silence.
- **Do not stop for Mikey.** Write what needs his ears, phone, accounts or a
  decision as one line in `docs/notes/for-mikey.md`, and go on. Stop only for
  a decision that cannot be undone and could go either way.
- **Stop and leave a note** if a check cannot be met, or if the item needs a
  decision. Each note is its own file, `docs/notes/<item>-<short-name>.md`
  (the item number first, so notes sort with their items;
  `docs/notes/README.md` says what goes in one). Say so in the PR.

## Other rules

- **Run the tests three times.**
- **American English** in new comments, docs and PR text (Mikey,
  2026-09-28). Do not rename identifiers or spec fields for spelling: share
  codes and history depend on them.
- **The app's name comes from one place:** the page's name constant and the
  manifest, Android's one resource, and fastlane's title. It is never in the
  code format.
