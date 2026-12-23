# The queue

A Bird's-eye session writes this queue. Every other session works from the
top down. The queue holds only the work: the phase, the next session, what
waits on Mikey, the open items and the known issues. A finished item leaves
this file: its PR keeps the text, and `docs/DONE.md` has its line. The rules
of a code session are in `.claude/skills/build/rules.md`. The merge policy is
in `.claude/skills/finish/merge-policy.md`. `docs/README.md` is the map of all
the docs.

The page from "Phase" to the first item has the same shape as Broken
Friends' `plan/QUEUE.md` (decision of 2026-11-30): "Phase", "Next session",
"Waits on Mikey", then the work table. Write it again each time; do not add
to its end. `node tools/check-docs.mjs` holds it to 50 lines.

## Phase

Updated 2026-12-23. **1.0 is out** (2026-11-25): balladfalls.com, the signed
APK, the old address forwarding, and driftloom archived. `main` started fresh
on 2026-11-26 at 108e4c5 (`docs/archived.txt`). Two sounds of the ears' third
synthesis are in the app (v242 openFifths, v243 swellBass). Their album is
out (`docs/ALBUMS.md`).

**Two tracks:** app work (fixes, redesigns, vibe tuning, new controls) goes
on next to the core track, in separate PRs. App-track sessions stay out of
`core/`, and core-track items do not wait for the app (`.claude/skills/birdseye/vibes-and-tracks.md`).

## Next session (`/cycle`)

- **Next session: Fix, item 140,** then Fix, item 141. Item 140 comes first
  because its flaky test is in the gate of every PR. Then Research, item 142.

## Waits on Mikey (`docs/notes/for-mikey.md` has the steps)

| Sitting | Needs | How long | Waits on it |
|---|---|---|---|
| F-Droid's review | your GitLab account | when they answer | item 107's `APP_LINK` |
| On your Moto, steps 1 to 14 | the Moto | a few minutes each | nothing |
| On your tablet and in your browsers | the tablet, a friend's Pixel, Discord | a few minutes each | nothing |
| On a computer | DuckDuckGo or Chrome, a keyboard | five minutes | nothing |
| For your eyes and ears, and small calls | any device, headphones | when you like | nothing |
| The old address | the phone with the old app | once | nothing |

## Work

One line for each open item, in the order of the work. The full text of
each item is below. The types are the skills in `.claude/skills/`
(`/cycle`). Write ideas for later in `docs/inbox.md`, one line each.

| # | Item | Type | Model, effort | Status |
|---|---|---|---|---|
| 140 | Three checks that mislead: a flaky test, a clip lever, a green job | Fix | Opus 5.6, medium | ready |
| 141 | swellBass only where a bass note swells, and never on a plucked bass | Fix | Opus 5.6, medium | ready, after 140 |
| 142 | Lab: the same sound with less work on phones | Research | Sonnet 5.6, medium | ready |
| 138 | Remove the old worktrees on moose | Hygiene | Sonnet 5.6, medium | needs a session on moose |
| 107 | `APP_LINK` to the F-Droid listing | Build | any, low | waits for F-Droid (about end of February 2027) |
| 37 | Word albums on `/rank` | Build | not yet written | on hold |

## 140. Three checks that mislead

Tools and tests only: no app change, no `BUILD` bump. Split it into a, b and
c if that is cleaner.

- **a. `test/jump.test.mjs` fails on a busy machine.** The part "A short
  loop's rail" keeps the worst block of one pass. With three other tests
  beside it, it failed in 3 runs of 3, always with late 0 and missed 0. The
  block took 1,554 to 4,181 us. The limit is about 1,200. The long-piece part
  did not fail: `jumpCosts` keeps each block's least time over three runs. Do
  the same in the short part. Do not raise the limit.
- **b. `dlrender --force X=today` does nothing on a loop that draws X.**
  `core/examples/dlrender/clip.rs` (`apply`) turns `today` into "no force". So
  3 of the 5 pairs of `ears19/jobs/swellBass-core.json` (#10, #63, #112) are
  the same file, bit for bit. Force a choice's option `today` like any other.
  A lever that is not in the data (`core/src/levers.rs`) keeps "off". Until
  then, `"request": "swellBass=today"` in a job works. The older job files are
  not affected: no loop there draws its choice.
- **c. The long pieces' table job stays green when a new piece fails.** It
  counts the check, not the piece (`against` in `tools/longform.mjs`). So when
  `main` already fails a check on one piece, a second one is only a line in
  the log ("past the margin"). Make the job fail when a piece fails that `main`
  passed.

**Checks:** a: three runs with three busy tests beside it, and three alone,
all pass. A block that is slow in every run still fails it. b: each "without"
clip of both `-core.json` files differs from its "with" clip, and lists no
forced choice in "drew". c: a test in `test/longform-margin.test.mjs` with one
old and one new failing piece.

## 141. swellBass only where a bass note swells, and never on a plucked bass

Two changes to who can have swellBass (`eligible` in
`core/src/generator/render.rs`, `swells` in `core/src/generator/layers.rs`):

- **A plucked bass keeps its strike** (Mikey, 2026-12-23, `docs/DECISIONS.md`).
  Take `pluckbass` out of `swells`. (`fifths` and `rhodesbass` are out already.)
  Take out what only it used: the line `bass.pluckbassswell` in
  `data/longform.txt`, its probe and its clip pair in `swellBass-core.json`.
- **A loop needs at least one bass note that would rise.** Now `eligible` asks
  only for a bass line, but a note swells from 0.5 s. Use the player's own
  rule (`bass_rise`: the voice, no chug, the seconds).

In 1,500 loops of corpus 20261009, 189 draw swellBass now. 42 of them have no
note that swells. Of the other 147, 42 have a plucked bass. So 105 should keep
it. The share stays 15% of the loops that may have it.

**Before the next release,** because it moves loops at code version 3, which
is still open (`released = 2` in `data/codes.txt`).

**Checks:** on the 1,500 loops, the 105 keep swellBass and the other 84 lose
it (each can get another change back). No other loop moves. A tempo edit
changes a note's seconds: say in the PR if it can add or remove the choice
(`lateFloor` has the same case). The rest is `/build`'s rules for a sound
change: the goldens, the baseline, the balance lock, `longform`. In
`CHANGELOG.md`, "one new loop in ten" becomes the new share. In
`docs/ALBUMS.md`, track 8 no longer swells.

## 142. Lab: the same sound with less work on phones

Mikey said yes on 2026-12-23. Run it with `/research lab`. It tests leads 1
and 2 of the scout of 2026-12-22 (`docs/inbox.md`). Both must keep every
sample the same, so his ears are not needed.

- **Hypothesis:** the full-quality render costs at least 5% less, with the same
  bits. Less than that, or one changed sample, and the idea loses.
- **The saturator** (lead 1): sum the upsampler's four outputs at a time
  (`Up::process`, `core/src/resample.rs`). Look at the downsampler's FFT too.
- **The envelopes** (lead 2): work out each segment's step once per event, not
  in every block (`Param::fill`, `core/src/param.rs`).
- **Measure** each one alone, then both: the goldens, the core baseline, and
  the wasm player's time for a block before and after, in Node. Lite does not
  use the saturator, so give its number apart.
- A phone's number needs `speed.html` on the Moto. Add it to
  `docs/notes/for-mikey.md` only if the Lab wins. Nothing waits on it.

## 138. Remove the old worktrees on moose

13 old worktrees sat on moose on 2026-12-21. A cloud session cannot reach
them. On moose, do step 8 of `/hygiene`, and list the others for Mikey.

## 107. The Android app, on F-Droid (a new request, about end of February 2027)

The Android app is built (`android/README.md`,
`docs/notes/107-reproducible.md`). Mikey's key signs each release in GitHub
Actions.

**Closed for now:** F-Droid closed the merge request
[fdroid/fdroiddata!59136](https://gitlab.com/fdroid/fdroiddata/-/merge_requests/59136)
on 2026-11-26 [checked: GitLab API for the merge request, state closed,
closed_at 2026-11-26, 2026-12-13; the reviewer's words need a sign-in].
Its policy wants an app "actively developed for at least 3 months in
public", unless it has proven users, its author keeps other F-Droid apps,
or it is for an event (corrected: "at least", not "more than") [checked:
F-Droid "Inclusion Policy", Quality Control item 6,
https://f-droid.org/en/docs/Inclusion_Policy/, undated page, 2026-12-13].
Mikey sends a new request at about the end of February 2027 (Mikey,
2026-11-26: he is fine with the wait). The new request needs a recipe on a
commit of the new history, because 8b9750c is in the old one.

**Then:** when the listing is up, point `APP_LINK` in `js/main.js` at
<https://f-droid.org/packages/com.balladfalls.app/>, and bump `BUILD` and
`CACHE`.

**Also noted, not queued: the player's stack.** The player's calls use 45 to
47 KB of the caller's stack (Emscripten, measured), under its default of
64 KB [checked: "Emscripten Compiler Settings", STACK_SIZE,
https://emscripten.org/docs/tools_reference/settings_reference.html,
Emscripten 7.0.6-git docs, 2026-12-13]. The header names `-sSTACK_SIZE`.
This is fine for the browser (1 MB: rustc gives wasm targets
`-z stack-size=1048576`, and `tools/build-core.sh` sets no other [checked:
rustc_target `spec/base/wasm.rs`,
https://doc.rust-lang.org/beta/nightly-rustc/src/rustc_target/spec/base/wasm.rs.html,
rustc beta source, not the pinned 1.99.0 itself, 2026-12-13]) and native
games. Before a port to a small device (the charter's handhelds
and consoles), an item must trim the generator's frames, with a measured
aim.

## 37. Word albums on `/rank`: one word, "does it fit?"

**On hold: skip it unless Bird's-eye's State says otherwise.** The vibes may
do this job better: Mikey picks a vibe and tells the brain which loops fit.

Mikey's idea (2026-10-11): "Is this playlist heartwarming? Which songs are
not?" The brain sends a word album, and Mikey answers each track with one
tap. The pilots, "Heartwarming?" and "Joyful?", went out as plain albums
(their codes: `docs/ALBUMS.md` at commit f040b5b). **If Bird's-eye's State
says that the pilot did not work, skip this item.**

- **`rank.html?album=<album code>`** takes the word from the album's title
  ("Heartwarming?" gives heartwarming; `&word=` overrides it). It plays the
  album's loops in order, each as composed (`driftOn = false`), and loops each
  one until it is answered. It shows only the question ("Heartwarming?") and
  the track number of the total: no profile, mood or title for each track.
- **Buttons:** Fits, Doesn't fit, Not sure. Undo goes back one. A track can
  be answered while it plays, and the next one starts at once.
- **Record** each answer as a line in the same export, so that `ranks.mjs`
  reads it with the rest: `trial`, `build`, `code`, `album` (the start of the
  album code and the word, enough to tell albums apart), `track`,
  `words: [word]`, `taps: [word]` for fits and `[]` for doesn't fit,
  `answer: "fits" | "no" | "unsure"`, `seconds`, `quality`. Save, Export and
  Clear work as they do now.
- **`ranks.mjs`** counts album answers apart from the five-word trials (for
  each album: fits, doesn't fit, not sure), and `--fit` uses them. The
  five-word trial stays as it is without `?album=`.
- Add no hidden repeats (the albums are short). Change no generator, synth or
  share code, and the balance lock must not move. `/rank` already plays the
  core, like the app. Bump `BUILD` and `CACHE`.
- **Checks:** both pilot album codes open, play and record; an export with
  both kinds of line reads in `ranks.mjs`; the tests pass three times.

## Known issues

- **CI's timings.** Two checks are timings, and they flake on a busy shared
  runner: "a section costs the same at one and at a billion" in
  `tests/longform.rs`, and "no section line's block over the loop's own worst
  audio block" in `tools/longform.mjs`. Run them again once. CI is slow in two
  places: the ten rows (export, repeat=10: about 130 minutes; the rows job's
  timeout is 180), and apt's mirror (the `flac` and `long` jobs install
  without recommends and cache the packages).

