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

Updated 2026-12-01. **1.0 is out** (2026-11-25): balladfalls.com, the signed
APK on the release, the old address forwarding, and driftloom archived. The
history started fresh on 2026-11-26: `main` begins at one commit (108e4c5),
and the `v1.0` tag is on it. A short hash in a doc names the old history
(`docs/archived.txt` says how to read it). F-Droid wants three months of
upkeep first.

**Two tracks:** app work (fixes, redesigns, vibe tuning, new controls) goes
on next to the core track, in separate PRs. App-track sessions stay out of
`core/`, and core-track items do not wait for the app (`.claude/skills/birdseye/vibes-and-tracks.md`).

## Next session (`/cycle`)

- **Next session: Fix** for K4 (the red nightly), then K3, then the mix in
  Mikey's order (2026-12-05): 126 to 129. Research 125 runs beside them.

## Waits on Mikey (`docs/notes/for-mikey.md` has the steps)

| Sitting | Needs | How long | Waits on it |
|---|---|---|---|
| F-Droid's review | your GitLab account | when they answer | item 107's `APP_LINK` |
| On your Moto, steps 1 to 14 | the Moto | a few minutes each | nothing |
| On your tablet and in your browsers | the tablet, a friend's Pixel, Discord | a few minutes each | nothing |
| On a computer | DuckDuckGo or Chrome, a keyboard | five minutes | nothing |
| For your eyes | any device | a few minutes each | nothing |
| For your ears | headphones | when you like | nothing |
| Small calls | a few words | a minute each | nothing |
| The old address | the phone with the old app | once | nothing |

## Work

One line for each open item. The full text of each item is below. The order
of the table is the order of the work. The session types are the skills in
`.claude/skills/` (`/cycle` lists them). Write ideas for later in
`docs/inbox.md`, one line each.

| # | Item | Type | Model, effort | Status |
|---|---|---|---|---|
| K4 | The nightly's wasm golden renders do not compile | Fix | Opus 5.5, medium | ready |
| K3 | The render ahead on Lite: real cost or emulator noise? | Fix | Opus 5.5, medium | ready |
| 125 | Mikey's reference tracks, measured | Research | Sonnet 5.5, medium | ready |
| 126 | Mix 3: dip the chords under the bass (3B) | Build | Opus 5.5, medium | ready |
| 127 | Mix 2: a smaller low shelf (about -3 dB) | Build | Opus 5.5, medium | after 126 |
| 128 | Lab: Mix 1, a gentler FM attack, a new A/B | Research | Sonnet 5.5, medium | ready |
| 129 | Mix 4: a denser mid reverb | Build | Opus 5.5, medium | after 127 |
| 107 | `APP_LINK` to the F-Droid listing | Build | any, low | waits for F-Droid (a new request, about end of February 2027) |
| 37 | Word albums on `/rank` | Build | not yet written | on hold |

## K4. The nightly's wasm golden renders do not compile

The nightly is red since 2026-12-02: the job "golden renders
(wasm32-unknown-unknown)" stops at `core/src/generator/level.rs:137`.
`crate::player::synth::VOLUME` is not there when the `web` feature is on
without `player` (`core/src/lib.rs:58`). Make the level estimate build in
that configuration, with the same value of `VOLUME`. No sound changes.

- **Checks:** the job's own build command passes on the PR (a manual
  `nightly.yml` run on the branch, or the same `cargo` line in CI); the
  goldens are unchanged.

## K3. The render ahead on Lite: real cost or emulator noise?

From the `/cycle start` run of 2026-12-01. The `android` test
`d_theRenderAheadLeavesTheAudioThreadAsItWas`
(`android/app/src/androidTest/kotlin/app/loops/NativeCoreTest.kt`, item
124d) failed on the first try on K2's PR (+5.1%) and on the 1.1 release PR
(+5.5%). Its limit is 5% on the audio thread's mean share on Lite. Both
times there were 0 underruns, and the re-runs passed. Until K3 is done, the
merge policy lists it as a known noisy check.

- **Measure idle against idle** on the emulator: the same phases, with the
  render ahead idle in both. The spread of that ratio is the emulator's
  noise. Also measure idle against measuring several times on Lite and on
  full.
- **Then decide by the measurement.** If the render ahead really costs
  about 5% on Lite, say so and find out why. If the limit is inside the
  noise, set the limit above the noise (or more phases), and say the
  numbers in the PR. Do not loosen the underrun check.
- When K3 is done, take the line out of "Known noisy checks" in
  `.claude/skills/finish/merge-policy.md`.
- **Checks:** the `android` workflow is green three times in a row on the
  PR; the PR gives the idle-against-idle spread.

## 125. Mikey's reference tracks, measured

Mikey's five reference tracks are in `~/Music/for claude - mix/` (MP3, with
variety on purpose). Measure them with `node tools/mixreview.mjs --records`,
and set the corpus beside them (`--json`, `--against`). They are a
reference, not a target (Mikey, 2026-12-05). Write what they show for
items 126 to 129 in the wiki's "The mix, reviewed". Keep the music out of
the repo; a JSON of the measures may go in `tools/ears/`.

- **Checks:** a table of the five tracks beside the corpus's medians (low
  mids against mids, tilt, crest, width); a line for each mix item.

## 126. Mix 3: dip the chords under the bass (Mikey picked 3B)

The bass collides most with the chords (25 of 64 loops), then the drums
and the melody. Dip the chords (and the melody) about 4 dB at 160 to
200 Hz while the bass plays, as in clip 3B (the mix review, 2026-12-05).
Tone only; no note moves. Read `core/AGENTS.md`.

- **Checks:** `mixreview.mjs --stems` low-mid masking falls (median 14%,
  kask-hoan #43 41%); `trim.mjs --check`; the goldens change only by the
  dip. Before/after clips (kask-hoan and two more) in
  `~/Music/Ballad Falls clips/`, and a line in `docs/notes/for-mikey.md`.

## 127. Mix 2: a smaller low shelf on the master

The corpus's low mids sit 10 to 14 dB over Mikey's calm records against
1 kHz. Clip 2B (-5 dB below 350 Hz) was his pick, but it brought the mids
"just a bit too forward". Ship one master low shelf of about -3 dB below
350 Hz; the trim keeps the level. Tone only. Read `core/AGENTS.md`.

- **Checks:** `mixreview.mjs` low mids move toward the records (13.1 dB
  now); `trim.mjs --check`. Before/after clips (mang-fei and two more),
  with -5 dB beside them for Mikey's ears.

## 128. Lab: Mix 1, a gentler FM attack, a new A/B

Each FM note ramps exponentially to its peak in 3 to 6 ms and ends in a
sharp corner (`core/src/blocks/fm.rs`, `strike`). A straight ramp cut the
clicks (p90 39.7 to 9.8), but Mikey preferred 1A, as it plays now. Make
two or three gentler shapes in a scratch build (for example a rounded
corner, or a slightly longer ramp) and measure them with
`mixreview.mjs --attacks`. No app code ships.

- **Checks:** A/B clips (koath-kui #22 and two more, with "now" as A) in
  `~/Music/Ballad Falls clips/`; a line in `docs/notes/for-mikey.md`. A
  Build item follows Mikey's pick.

## 129. Mix 4: a denser mid reverb

The mid reverb is six bare combs: sparse, and ringing longest near its
lowpass's corner. Put the side's four allpasses after the mid's combs, and
a lowpass with no peak. Tone only and small; Mikey could not hear 4A
from 4B, so it comes last. Read `core/AGENTS.md`.

- **Checks:** echo density up (0.13 to 0.26 now); no ring near 2.3 kHz;
  `trim.mjs --check`; the CPU cost of four allpasses on Lite. Before/after
  clips (vuing-braing and one more) for Mikey's ears.

## 107. The Android app, on F-Droid (a new request, about end of February 2027)

The Android app is built (`android/README.md`,
`docs/notes/107-reproducible.md`). Mikey's key signs each release in GitHub
Actions.

**Closed for now:** F-Droid closed the merge request
[fdroid/fdroiddata!59136](https://gitlab.com/fdroid/fdroiddata/-/merge_requests/59136)
on 2026-11-26. Its policy wants an app maintained for more than three months
first. Mikey sends a new request at about the end of February 2027 (Mikey,
2026-11-26: he is fine with the wait). The new request needs a recipe on a
commit of the new history, because 8b9750c is in the old one.

**Then:** when the listing is up, point `APP_LINK` in `js/main.js` at
<https://f-droid.org/packages/com.balladfalls.app/>, and bump `BUILD` and
`CACHE`.

**Also noted, not queued: the player's stack.** The player's calls use 45 to
47 KB of the caller's stack (Emscripten, measured), under its default of
64 KB. The header names `-sSTACK_SIZE`. This is fine for the browser (1 MB)
and native games. Before a port to a small device (the charter's handhelds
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

