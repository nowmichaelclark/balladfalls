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
(`docs/archived.txt` says how to read it). F-Droid closed its first review:
an app must be maintained for more than three months first.

**Two tracks:** app work (fixes, redesigns, vibe tuning, new controls) goes
on next to the core track, in separate PRs. App-track sessions stay out of
`core/`, and core-track items do not wait for the app (`.claude/skills/birdseye/vibes-and-tracks.md`).

## Next session (`/cycle`)

- **Next session: Fix K2** (the export plays an asked journey). Item 124
  (loudness) is done: 124a to 124d merged. Then item 75 (low priority).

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
| K2 | The export plays an asked journey (known issue "The export drops an asked journey") | Fix | Opus 5.5, medium | **ready**: after 124 |
| 107 | `APP_LINK` to the F-Droid listing | Build | any, low | waits for F-Droid (a new request, about end of February 2027) |
| 75 | The reverb, rate-true for steady tones | Build | Opus 5.5, high | **ready**, low priority |
| 37 | Word albums on `/rank` | Build | not yet written | on hold |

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

