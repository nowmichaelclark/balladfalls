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

- **Next session: Research 131** (the ears on moose). Then 132 to 135 in
  order, one at a time. An ears run is a heavy job on moose.

## Waits on Mikey (`docs/notes/for-mikey.md` has the steps)

| Sitting | Needs | How long | Waits on it |
|---|---|---|---|
| F-Droid's review | your GitLab account | when they answer | item 107's `APP_LINK` |
| On your Moto, steps 1 to 14 | the Moto | a few minutes each | nothing |
| On your tablet and in your browsers | the tablet, a friend's Pixel, Discord | a few minutes each | nothing |
| On a computer | DuckDuckGo or Chrome, a keyboard | five minutes | nothing |
| For your eyes | any device | a few minutes each | nothing |
| For your ears | headphones | item 135's clips: 20 minutes, and 135b's: 20 minutes; the rest when you like | whether the four ideas get built |
| Small calls | a few words | a minute each | nothing |
| The old address | the phone with the old app | once | nothing |

## Work

One line for each open item. The full text of each item is below. The order
of the table is the order of the work. The session types are the skills in
`.claude/skills/` (`/cycle` lists them). Write ideas for later in
`docs/inbox.md`, one line each.

| # | Item | Type | Model, effort | Status |
|---|---|---|---|---|
| 131 | The ears on moose: the setup and a timed trial | Research | Sonnet 5.5, medium | done (PR open): GPU works; pile sessions use `--device cuda`, 6 albums each |
| 132 | Cards, pile 10 (batch one, part 1) | Research | Sonnet 5.5, medium | done (PR open, 2026-12-20): cards for Sowiesoso (131), BCD, Geogaddi, On Land, Narkopop, Musik von Harmonia and Inter-Dimensional Music; left for item 133's session: *Inner Song*, *Stack Music*, Monoton *Blau* (pile 10), then pile 11. 6 albums took 2 h 14 min on the GPU |
| 133 | Cards, pile 11 (batch one, part 2) | Research | Sonnet 5.5, medium | done in part (hub PRs 92 and 93, 2026-12-21): cards for *Inner Song*, *Stack Music*, Monoton *Blau*, *Neu! 2*, *Ghosts V*, Pauline Anna Strom, Pendant and *[lust]* (8 albums). Pile C did *Private Parts* and *Cupid's Head*; *Orbus Terrarum* and *Yililok* done by pile D (hub PR 95), so pile 11 is complete. A reboot on 2026-12-20 killed the first chain (about 23 hours lost); the second chain ran 1 h of starts |
| 134 | Cards, pile 12 (batch two) | Research | Sonnet 5.5, medium | in part (2026-12-21, pile sessions C and D): cards for *Private Parts*, *Cupid's Head* (hub PR 94), *Orbus Terrarum* and *Yililok* (hub PR 95). Session b2-a (2026-12-21, hub PRs 96 to 99): cards for *Incunabula*, *Biokinetics*, *Galaxy Garden*, *R Plus Seven*, *Expert Knob Twiddlers*, *amber*, *Blank Banshee 0* and *Engravings* (8 albums; 2 h 20 min of machine time on the GPU; the albums took 6 to 51 min each, peak RAM 2.2 to 4.4 GB; `twins.py` found no twin across albums). Session b2-b (2026-12-21, hub PRs 100 and 101): cards for *Fashion Week*, *Frequencies*, *From Here We Go Sublime* and *Thousand Knives* (4 albums, 81 min of machine time on the GPU, no failures). **Batch two is done: all 12 albums have cards.** `twins.py` found no real twin (two leads, a chunk-length coincidence and *Engravings* ~ *Lust*, not checked by ear). Pile D: *Orbus Terrarum* took 89 min and *Yililok* 72 min on the GPU, so only 2 albums fit in 2 h 20 min. Of the 14 albums handed to pile D, 2 have cards |
| 135 | Ears synthesis: the 19 carded albums of piles 10 and 11 | Research | Opus 5.5, high | done (2026-12-21): the ranking and the measurements are on the wiki ("The third synthesis"). Three sketches (openFifths, swellBass, chordPulse) wait for Mikey's ears |
| 135b | Ears synthesis: batch two's 12 albums, smaller | Research | Opus 5.5, high | done (2026-12-21): the ranking and the measurements are on the wiki ("The third synthesis", "Batch two"). One new sketch, highPedal, waits for Mikey's ears |
| 107 | `APP_LINK` to the F-Droid listing | Build | any, low | waits for F-Droid (a new request, about end of February 2027) |
| 37 | Word albums on `/rank` | Build | not yet written | on hold |

## 131. The ears on moose: the setup and a timed trial

The ears' sessions run on moose, never in the cloud (Mikey, 2026-12-19).
They read the albums from a local folder, not through the Drive connector.
All 32 are in `~/Music/for-claude - piles 10-12/` (unpacked 2026-12-19):
`for-claude/` holds batch one as whole tracks, and `for-claude - Music
Pile 2/` holds batch two in parts of about 4 minutes. Read
`~/dev/moose/docs/coding.md` first: one heavy job at a time.

- **Setup.** `~/ears12b/venv` (Python 3.13) still loads Demucs, librosa
  and a CUDA build of torch, and torch sees the GTX 1650 (4 GB VRAM),
  checked on 2026-12-19. `tools/ears/split.py` runs Demucs with `-d cpu`.
  Give it a device choice (`--device cpu|cuda`, the default `cpu`).
- **The trial.** Run `tools/ears/album.py` on one album of pile 10 twice:
  Demucs on the CPU, then on the GPU. Focus mode is on and only the Claude
  desktop app is open. Record each stage's time (`album.py`'s log), the
  peak RAM, and `thermal-guard status` every minute. Record the session's
  token use too, if the app's usage tool gives it.
- **The result.** The machine time of one album and of one pile on moose,
  on the CPU and on the GPU. How many albums fit in one session. Write
  them in `tools/ears/README.md` and the wiki's "Measuring a record". Items
  132 to 134 take their session count from these numbers. The trial's card
  counts for pile 10.
- **Checks:** both runs finish with no memory kill; the heat caps do not
  change; every number has its `thermal-guard status`. The two runs' card
  numbers differ no more than Demucs differs from run to run
  (`tools/ears/README.md`, `split.py`'s row).

## 132. Cards, pile 10: batch one, part 1

Album cards for ten records that Ears 1 measured only at mix level: Basic
Channel *BCD*, *Geogaddi*, *On Land*, *Sowiesoso*, *Narkopop*, Harmonia,
Iasos, *Inner Song*, *Stack Music* and Monoton *Blau* (the old plan,
`docs/ears/plan.md` at commit 72b13f0). The method is "Measuring a
record" in `.claude/skills/research/SKILL.md`. On moose only, one album
at a time. A session takes the next albums with no card, in the order of
items 132 to 134. It stops at about 2.5 hours of machine time, or sooner if
item 131's numbers say so. It writes in its item's Status which albums have
cards.

- **Checks:** a card for each record in the wiki, under "What the ears
  found"; new rows in `tools/ears/data.csv`; `twins.py` against the
  earlier piles.

## 133. Cards, pile 11: batch one, part 2

The same as item 132, for nine records: *Neu! 2* (all 11 tracks), *Ghosts
V*, Pauline Anna Strom, Pendant, *[lust]*, *Private Parts*, *Cupid's
Head*, *Orbus Terrarum* and *Yililok*. *Drukqs* is not in it: Ears 9 carded it with
pile 3.

## 134. Cards, pile 12: batch two

The same as item 132, for the 12 records of batch two
(`docs/ears/batch-2.md` at commit 72b13f0).

## 135. Ears synthesis: piles 10 to 12

Rank the sound ideas of the new cards. Sketch the best ones on the core
with `tools/clips.mjs`, and make clips for Mikey's ears, as Ears 13 did
(`docs/ears/batch-6.md` at commit 72b13f0). No app code. On moose only.

**The scope** (Mikey, 2026-12-21): item 135 covers the 19 albums that have
cards. The 12 albums of batch two get a second, smaller synthesis when item
134 has their cards (**135b**). It uses `tools/ears/synth.py` and
`tools/ears/leads.py`, and it adds to the wiki's "The third synthesis". The
sketches, the job lists and two traps are in
`tools/ears/sketches/ears19/README.md`.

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

