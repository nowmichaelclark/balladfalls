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

Updated 2026-12-21. **1.0 is out** (2026-11-25): balladfalls.com, the signed
APK, the old address forwarding, and driftloom archived. `main` started fresh
on 2026-11-26 at 108e4c5 (`docs/archived.txt`). The ears' third synthesis is
done, and two of its sounds come into the core next.

**Two tracks:** app work (fixes, redesigns, vibe tuning, new controls) goes
on next to the core track, in separate PRs. App-track sessions stay out of
`core/`, and core-track items do not wait for the app (`.claude/skills/birdseye/vibes-and-tracks.md`).

## Next session (`/cycle`)

- **Next session: Build, item 137** (swellBass). Item 136 (openFifths) has
  merged. Item 137 takes the next code id. It re-baselines the balance lock
  for both items.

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
| 137 | swellBass: a bass that swells in, one more choice | Build | Opus 5.5, medium | ready |
| 138 | The workflow's weight, and the worktrees | Hygiene | Sonnet 5.5, medium | ready, beside 137 |
| 139 | Scout: cheaper voices and reverb for weak phones | Research | Sonnet 5.5, medium | ready, low priority |
| 107 | `APP_LINK` to the F-Droid listing | Build | any, low | waits for F-Droid (about end of February 2027) |
| 37 | Word albums on `/rank` | Build | not yet written | on hold |

## 137. swellBass: a bass that swells in, one more choice

Mikey said yes on 2026-12-21, with the same words as item 136
(openFifths, merged). A long bass note rises slowly, like a bowed string,
with no strike. Do it the way item 136 did. Its PR shows the choice, the
code at version 3, the pins from 88 and the dummy at version 4.

- **The choice.** `[choice swellBass]`, the shape of item 136, `alone =
  0.15`. Any loop with a bass line may have it, except the `fifths` and
  `rhodesbass` voices, which keep their own rise. The vibes (Mikey, "the
  first guess"): toward dreamy, floating and restful; away from bouncy,
  groovy and plucky. The code: `swellBass 17 3`, its options at 3 (version 3
  is still open, so `newest` stays 3), pin 89, and the dummy's choice ids
  one on.
- **The sound.** Start from the sketch's `bass.SWELL` (the same patch): a
  note of 0.5 s or more rises in a straight line over 0.36 s, or over 45%
  of the note if that is shorter. Chugs and shorter notes keep the strike.
  The harmonics and the sine under the bass rise with it.
- **Find by rendering, not by guess:** the sketch's bass read 0.8 to
  1.2 LU quieter. Match today's held level for the long notes, so the bass
  decision of the sound batch (+3 dB with a kick) still holds. The sketch
  also moved the chords' dip under the bass a little (-40 dB or less).
  Measure it again.
- **Checks:** item 136's, with the bass for the chords. A loop that does
  not play it renders as before. Only loops that play it move, about 15% of
  those that may have it (`node tools/choice-goldens.mjs swellBass`). The
  tune is the same, note for note. The long bass notes hold today's level.
  The balance lock passes (re-baseline it for 136 and 137 at `--n 10000`),
  and so do the voices' loudness check and the long pieces' table. Also the
  hole guard and the joins (`tools/longform.mjs`): a bass that starts
  softer may change what a join hears. Bump `BUILD` and `CACHE`. Clips for
  Mikey's ears, as in item 136.

## 138. The workflow's weight, and the worktrees

`python3 tools/workflow-cost.py` (2026-12-21) says that three numbers
climbed two weeks in a row: the words read before work (4,057 to 5,111),
the status lines (43 to 50 of 50) and the queue's words (1,189 to 2,243).
Bird's-eye cut the queue on 2026-12-21. Find what else grew, and cut it.

- The longest brief is `.claude/skills/research/SKILL.md`. Move the ears'
  pile steps that only a pile session needs into a file of their own.
- The ears' Research PRs (#90 to #101) have no "Model check" line. Make the
  Research skill's end name it, as `/cycle` "End" asks.
- 13 old worktrees sit on moose (`git worktree list`). Remove each one that is clean
  and merged (`git worktree remove`, `git branch -d`, never force). List
  the others for Mikey.
- `data/choices.txt` (its head) points to `core/AGENTS.md`, "Rules for
  sound items". The heading is "Rules for new sounds". Fix the pointer.
- **Checks:** `workflow-cost.py` shows the numbers down, or says why one
  stays; `node tools/check-docs.mjs` passes.

## 139. Scout: cheaper voices and reverb for weak phones

No scout has run since the mode was made (2026-11-29). Follow
`.claude/skills/research/scout.md` on the hardest area that is left:
the cost of the voices, the filters and the reverb on weak phones
(promise 2). The inbox's SIMD line is one lead. Write the leads as
"Lab:" lines in `docs/inbox.md`, each with its test.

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

