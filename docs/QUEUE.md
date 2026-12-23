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

- **Next session: Research, item 143,** as soon as one pile's albums are on
  moose. The ears come first (Mikey, 2026-12-23).
- Until then: Research, item 142 (`/research lab`), when item 141 is merged.

## Waits on Mikey (`docs/notes/for-mikey.md` has the steps)

| Sitting | Needs | How long | Waits on it |
|---|---|---|---|
| **The albums for the ears** (`docs/notes/143-ears-albums.md`) | moose, your music | as you find them | items 143 to 145 |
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
| 143 | Ears: cards for piles 7 to 9 (16 albums) | Research | Sonnet 5.6, medium | waits for the albums on moose |
| 144 | Ears: cards for piles 13 to 18 (27 albums) | Research | Sonnet 5.6, medium | waits for the albums on moose |
| 145 | Ears: the last synthesis, with clips for Mikey | Research | Sonnet 5.6, medium | after 143 and 144 |
| 141 | swellBass only where a bass note swells, and never on a plucked bass | Fix | Opus 5.6, medium | ready |
| 142 | Lab: the same sound with less work on phones | Research | Sonnet 5.6, medium | ready |
| 138 | Remove the old worktrees on moose | Hygiene | Sonnet 5.6, medium | needs a session on moose |
| 107 | `APP_LINK` to the F-Droid listing | Build | any, low | waits for F-Droid (about end of February 2027) |
| 37 | Word albums on `/rank` | Build | not yet written | on hold |

## 143. Ears: cards for piles 7 to 9

Mikey, 2026-12-23: "the main thing I want to do is finish ear sessions; that's
the highest priority for me". The albums are in `docs/notes/143-ears-albums.md`.
On moose only, never in the cloud. Follow `.claude/skills/research/ears.md` and
the wiki's "Measuring a record".

- **Follow the order in the note,** over items 143 and 144 together. If the next
  pile has no music yet, take any pile that has some.
  Do not wait for a complete pile. If a pile of item 144 is there first, do it.
- **One album at a time,** with `album.py --device cuda`. Read
  `~/dev/moose/docs/coding.md` first. A session stops at about 2.5 hours of
  machine time, which is about six albums (item 131's trial). So the 16 albums
  are about three sessions. Tell Mikey before each one starts.
- **Checks:** a card in the wiki for each album, under "What the ears found";
  new rows in `tools/ears/data.csv`; `twins.py` against the earlier piles; the
  album ticked in the note.

## 144. Ears: cards for piles 13 to 18

The same as item 143, for 27 albums: about five sessions. The note marks the
very long ones (Radigue, *Nah und fern*, *AE_LIVE 2022*).

## 145. Ears: the last synthesis

The same as item 135 (its text: this file at commit 0d61676), for the cards of
items 143 and 144. Rank the sound ideas with `tools/ears/synth.py` and
`tools/ears/leads.py`, sketch the best ones, and make clips for Mikey's ears. Add
to the wiki's "The third synthesis", or start a fourth. If Mikey wants to hear
something sooner, do a small one after item 143, as item 135b did.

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

12 old worktrees sat on moose on 2026-12-23, all with no uncommitted file. A
cloud session cannot reach them. On moose, do step 8 of `/hygiene`. Seven are
merged. Five have one commit each that `main` holds as the same change under
another hash (`git cherry` shows `-`), so `git branch -d` can refuse them. List
those five for Mikey.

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

