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

Updated 2026-11-30. **1.0 is out** (2026-11-25): balladfalls.com, the signed
APK on the release, the old address forwarding, and driftloom archived. The
history started fresh on 2026-11-26: `main` begins at one commit (108e4c5),
and the `v1.0` tag is on it. A short hash in a doc names the old history
(`docs/archived.txt` says how to read it). F-Droid closed its first review:
an app must be maintained for more than three months first.

**Two tracks:** app work (fixes, redesigns, vibe tuning, new controls) goes
on next to the core track, in separate PRs. App-track sessions stay out of
`core/`, and core-track items do not wait for the app (`.claude/skills/birdseye/vibes-and-tracks.md`).

## Next session (`/cycle`)

- **Next session: Build 124a** (loudness, first and expedited, Mikey,
  2026-11-30). Then 124b and 124c, each as soon as the last one merges.
  `/cycle start build` runs them one after another. Then Fix for K2, then
  item 75 (low priority).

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
| 124a | Loudness: a meter and a true-peak limiter in the core | Build | Opus 5.5, high | **ready**: first, expedited |
| 124b | Loudness: the trim, every loop at -14 LUFS | Build | Opus 5.5, high | after 124a merges |
| 124c | Loudness: exports ready to upload (48 kHz, 24-bit, WAV), Diagnostics | Build | Opus 5.5, medium | after 124b merges |
| K2 | The export plays an asked journey (known issue "The export drops an asked journey") | Fix | Opus 5.5, medium | **ready**: after 124 |
| 107 | `APP_LINK` to the F-Droid listing | Build | any, low | waits for F-Droid (a new request, about end of February 2027) |
| 75 | The reverb, rate-true for steady tones | Build | Opus 5.5, high | **ready**, low priority |
| 37 | Word albums on `/rank` | Build | not yet written | on hold |

## 124. Loudness: every loop at one level, ready to upload (first, expedited)

**Why** (Mikey, 2026-11-30). The exports are far too quiet, and the level
jumps from loop to loop. Three kinds of user must be happy with no knobs:

1. Listeners who set the volume once and press next, as in Spotify.
2. People who upload exports to YouTube, Spotify and the like as they are.
3. Video makers. They turn music down, but they never want to turn it up.

**Measured on `main` (1cd19fe):** `dlrender --corpus 20261009:24 --seconds
60 --stereo --wav DIR`, then `ffmpeg -af ebur128=peak=true` on each file.

- Integrated loudness: -34.9 to -17.1 LUFS, median about -21. That is a
  spread of 18 LU.
- True peak: -19.9 to -1.2 dBTP. The ceiling (`CEILING` in
  `core/src/master.rs`) is a -3 dB, 20:1 compressor, not a limiter. It
  holds most peaks near -3.5 dBTP, but fast ones get past it (-1.2 dBTP on
  7-sheim-gling).
- Peak-to-loudness ratio (true peak minus integrated): 11.2 to 18.7 dB,
  median about 15.5.

**The standard** (Mikey, 2026-11-30, `docs/DECISIONS.md`):

- Every loop, live and exported, plays at **-14 LUFS integrated**
  (ITU-R BS.1770-4), with a **true peak of -1.0 dBTP at most**.
- **One fixed gain per loop** (the trim), never a gain that rides the
  music. The dynamics inside a loop stay as they are. The arc's build (1.5
  to 2 LU, a decision) stays too.
- **A limiting budget of 3 dB.** The limiter takes at most 3 dB off the
  highest peaks. A loop that needs more lands under -14 by the difference.
  With today's ratios, 8 loops in 24 land 0.2 to 2.7 LU under. This keeps
  the most dynamic loops dynamic.
- Put the target, the ceiling, the budget and the trim's range in a data
  file (`data/*.txt`), not in constants.
- **What the app plays is what it exports.** The listener's volume comes
  after the limiter, so it never changes the sound.
- **No ear test.** Mikey decided that Claude checks this work by
  measurement. Add no line for his ears. The checks below are the gate.

The three parts run one after another. Each part is its own PR and merges
before the next part starts.

### 124a. The core: a loudness meter and a true-peak limiter

- **A meter block** (`core/src/blocks/`): BS.1770-4 K-weighting,
  momentary (400 ms), short-term (3 s), gated integrated loudness, and true
  peak (4x oversampled). It allocates nothing. A host can read it
  (`wasm.rs`, `capi.rs`).
- **A lookahead limiter replaces `CEILING`** and becomes the last stage,
  after the width ceiling (a narrower side can raise one channel's peak).
  Its ceiling is -1.0 dBTP, from a true-peak detector. Its lookahead is
  6 ms at most: the old compressor's pre-delay is 6 ms, so the latency
  stays the same. Its release is smooth. In stereo the two sides share one
  gain, as the compressors do now.
- **The listener's volume** (`setVolume`) moves after the limiter. Decide
  where `setCharacterLevel` goes, and say why in the PR.
- In this part, the level stays where it is: the trim comes in 124b.
- Update the master chain's text (`master.rs`, `core/README.md`).

**Checks:**

- The meter reads within 0.1 LU (integrated and short-term) and within
  0.1 dB (true peak) of ffmpeg's `ebur128=peak=true` and of
  `tools/meter.mjs`. Test it on the 24 corpus loops, and on signals of EBU
  Tech 3341 that the test makes itself.
- True peak is at most -1.0 dBTP on every corpus loop. Test at 44.1, 48
  and 96 kHz, in mono and stereo, on full quality and on Lite.
- On the baseline set, integrated loudness is within 0.5 LU of `main`.
- The baseline's costs stay within 5% (the tablet's margin), or the PR
  says why. Lite may use a cheaper detector, if the true-peak check holds.
- `tools/rates.mjs` holds. The goldens and the baseline are updated in the
  same PR, and the PR says what moved. The `android` workflow is green,
  because the native engine uses the same master chain.

### 124b. The core: the trim, every loop at -14 LUFS

- The trim comes after the bus compressor and before the limiter. So the
  compressor works as it does now.
- **At load,** the trim comes from an estimate of the loop's loudness.
  Make the estimate from what the generator knows (the voices, their
  levels, the velocities and the density). If that is too rough, a short
  render ahead in a second core instance can make it (the export Worker
  already runs one).
- **While it plays,** the core meters the first 60 seconds and makes one
  correction. The correction glides at 0.5 dB per second at most. After
  that, the trim holds for the rest of the loop, so long pieces and Endless
  keep their arcs and movements.
- **A loop change** glides from the old trim to the new one during the
  change.
- Show the trim, the estimate, the meter and the limiter's reduction to
  the page (Diagnostics shows them in 124c).

**Checks**, on 100 corpus loops (seed 20261009, 2 minutes each, stereo,
full quality), and on 20 of them on Lite:

- Integrated loudness is within 1.0 LU of the loop's target for 95% of the
  loops, and within 2 LU for all of them. A loop's target is -14 LUFS, or
  lower where the budget limits it.
- In the first 10 seconds, the mean short-term loudness is within 2 LU of
  the loop's final level for 90% of the loops. This check is for the
  listener who presses next.
- The limiter takes 3 dB at most. On the median loop it takes nothing for
  95% of the time or more. Report the five worst loops.
- Each loop's loudness range (LRA) is within 0.5 LU of `main`'s. The long
  pieces' arc build is within 0.2 LU of `main`'s.
- The trim never moves faster than 0.5 dB per second. Measure this.
- What a loop plays does not move. `stats.mjs --check` holds, and the long
  pieces' checks hold. Only the level hashes move.
- If the estimate cannot meet the 10-second check, stop. Leave a note
  with the numbers (`124-trim.md` in the notes folder).

### 124c. The app: exports ready to upload, and Diagnostics

- **The lossless export:** 48 kHz, 24-bit, stereo (mono when the Mono
  switch is on). FLAC stays the default. Add WAV as a choice, beside FLAC
  and Small. A WAV over 4 GB (about 4 hours at this rate) uses RF64, or
  the length is capped and the view says so. Small (Opus) stays at 48 kHz.
- **The level:** the export measures the piece in a first pass, then
  writes the whole file with that exact trim. The core gives the same
  samples each time. For a piece over 30 minutes, the first pass measures
  the first 30 minutes. Each track of an album gets its own trim. The
  fades and the tails stay.
- The size estimates and the free-space check follow the new rate and
  depth (`BYTES_PER_SECOND` in `js/export.js`).
- Diagnostics shows the loop's level (LUFS), its trim and the limiter's
  reduction.
- Write in `README.md` and `CHANGELOG.md`, in plain words, what an export
  is: "48 kHz, 24-bit, -14 LUFS, true peak -1 dBTP". Video makers look for
  this.

**Checks:**

- With ffmpeg `ebur128=peak=true`, every file reads within 0.5 LU of its
  target and at most -1.0 dBTP. Test 10 corpus loops, one album and one
  long piece of 20 minutes, in FLAC and WAV (extend `tools/export.mjs`).
- `ffprobe` shows 48000 Hz, 24 bits and 2 channels. The WAV and the FLAC
  of one loop decode to the same samples.
- A mono file reads -14 LUFS when played on two speakers (`ffmpeg -ac 2`).
- The live app and its export of the same loop differ by 1 LU at most
  (Diagnostics against the file).
- Report how much longer an export takes with the first pass.
- The export's tests pass three times.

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

## 75. The reverb, rate-true for steady tones (low priority)

**Model:** Opus 5.5, high (Bird's-eye, 2026-10-20).

**Why:** the reverb's comb filters (feedback 0.8) catch a held tone in a
different way at each sample rate. A held sine into the chords channel
spreads 1.1 dB across rates, but the channel itself is the same at every
rate. Matching the comb loops' lengths in time alone did not fix it (the
loop's lowpass and the delay's interpolation matter too). The chapel organ,
a held instrument with a room send, is the first sound that shows it: golden
16-grove (5 s, the organ) reads +0.29 dB at 44.1 kHz and +0.34 dB at 96 kHz,
against 48 kHz. So `core/golden/rates.txt` marks it `steady`, and
`tools/rates.mjs` holds it to 0.4 dB, and every other list to 0.2.

**Aim:** 48 kHz stays bit-identical (goldens and baseline unchanged), and
every rate list comes back inside 0.2 dB, so that the 0.4 dB tolerance (and
the `steady` line) can go. If 48 kHz must move, stop and leave a note for a
decision.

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

- **The export drops an asked journey** (found 2026-11-29, in the fix for
  K1). `ask` in `js/export-render.js` sends no `dl_play_journey`, but the
  worklet's `ask` does. So a long piece asked to wander exports as another
  piece: on seed 20261009 with `length: 128, journey: 'wander'`, the
  section marks differ (an arc journey happens to match). The fix sends
  it, and a test holds the three asks (`js/gen.js`, `js/worklet.js`,
  `js/export-render.js`) to the same calls.
- **CI's timings.** Two checks are timings, and they flake on a busy shared
  runner: "a section costs the same at one and at a billion" in
  `tests/longform.rs`, and "no section line's block over the loop's own worst
  audio block" in `tools/longform.mjs`. Run them again once. CI is slow in two
  places: the ten rows (export, repeat=10: about 130 minutes; the rows job's
  timeout is 180), and apt's mirror (the `flac` and `long` jobs install
  without recommends and cache the packages).

