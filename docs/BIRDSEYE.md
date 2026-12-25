# Bird's-eye: memory and state

Read this at the start of a Bird's-eye session (`/birdseye`). It is the
working memory: what Mikey has heard, which methods work, and where things
stand now. The steps of the session are in `.claude/skills/birdseye/`.
`docs/DECISIONS.md` holds what Mikey has decided. Keep "State" current as
you work, not only at the end, because a session can stop without warning.

Only Mikey can hear the music. Numbers check the ear. They do not replace
it.

## What he has heard

| Album | Verdict |
|---|---|
| Choir quiz (seed 4127) | 5/5 found, no false picks |
| Lead audition (blind, 12) | saw, moog, analoglead harsh; musicbox, kalimba, stab fine |
| Drums (blind, 12) | drums within a loop mostly right; two mild flags at the far end of drums-over-music |
| Coming in (14) | never reached up; every complaint a drum loop |
| Shrine bells (5) | melody bells fine; chord temple bell buried (then lifted) |
| Missing layers (6) | five "complete": fewer layers are variety |
| Six eight (A/B, 8) | new offbeat and stutter won; old won where chords entered on a weak eighth |
| Six eight, part two (A/B, 8) | rhythm section: keep the cross-rhythm; new hat accents won |
| Drum knob (3 levels x 14) | drum level not the cause; the pluck and saw leads were |
| Lead trims (A/B, 14) | volume reaches 5 -> 0 |
| Softer winds (A/B, 8) | trims kept; the ocarina over drums preferred louder (watch) |
| Fiddle and accordion, take one (6) | "a toy fiddle and accordion played badly by a child" -> rebuilt |
| Review album (19) | take two keep; nylon smeared and pan flute static (both fixed); cinder keep; wayfare drums wrong, then "pretty nice" |
| Depth (blind, 8) | development heard at 24 and 32 bars; weak at 16 (then a second pass) |
| Depth two (blind, 6 x 16 bars) | 4/4 developing "goes somewhere"; simple: 1 goes somewhere, 1 loops (and looping is welcome sometimes) |
| Rust, all voices (10, core on, phone) | "it sounded great!" |
| Phase 1 check (blind A/B, 9) | "everything sounds the same on both versions" |
| The sound batch (3 albums + clips) | every new sound and mixing idea kept; bass +3 dB with a kick, none without; the second arrival of lateFloor should vary; stereo against mono: "same" on 5 of 6 (and the null), stereo "just barely" nicer on the sixth |
| Lite Room (6 loops before and after, Lite) | "it sounded great for lite mode"; the change goes to full quality too |
| The Lite switch on his devices | the Moto stays on full (busiest 18-24%, no late notes); the tablet moved to Lite by itself; the switch "doesn't bother" him |
| Long Pieces (33 clips, 3 blind pairs, 2026-11-14) | all ten pieces Keep; composed chosen over before; a wander move and the control Same; arc "good enough for now"; joins welcome, wander right, endings real |
| Phase 2 Blind Album (11 pairs, 2026-11-07) | the null pair Same; no pair worse, apart from downward octave moves of the chords (old preferred 2 of 3); upward moves: new preferred 3 of 3; the stab chords "Fine" in all three |
| Batch 6 (15 labeled cards and 7 blind pairs, 2026-11-17) | every batch 6 sound Keep except twang: soft only (bright and slow "sounded off"); the nearer chords chosen 5 of 6, the control Same |
| breathTempo (3 files, four loops: without, gentle, deep, 2026-12-25) | likes all three: a weight, beside the steady tempo; the breaths must differ from each other |

## Methods that work

- **Check every report of a session,** with your own measure where you
  can. Past misses: a motif measure taken before its transforms; a claimed
  cause that was worth a third of what was said; a probe that "showed the
  budget coping" and was wrong.
- **Render, do not guess.** Guesses of Bird's-eye were wrong often enough that
  they are labeled "unproven": the loud-and-squeezed theory, "drums too loud"
  (it was the melody voice), and all three suspects for the pan flute (it was
  grace notes shorter than the attack). A queue item names suspects and asks
  the session to find the cause by rendering.
- **Group ratings by feature.** The drum complaints resolved when the flagged
  loops were grouped by melody voice.
- **Items are taken literally.** "Steady, the same shapes on every kit"
  made static drums. Say the intent, and give checks for what must not be
  lost (variety, dynamics), not only limits.
- **Targets come from something Mikey likes:** the flute's 2-5 kHz share for
  tone, tide's hand-kit jig for drum level and variety, the kalimba for
  loudness. Not a number that Bird's-eye guessed.
- **Measure what reaches the ear,** the events and the rendered audio, not
  internal state. Short notes (0.4 s, near the median melody note) calibrate
  level. Long notes flatter or hide ringing voices.
- **Controls and repeats.** The same audio on two links got different
  ratings. A control track, and patterns that hold across passes, separate
  the signal from the noise.
- **Span is the guard measure** for melodic changes. **Move the figure, never
  one note.**
- **A seeded decision uses a salted random stream** (`spec.seed ^ SALT`), so
  loops that do not take the feature render exactly as before. This keeps
  A/Bs clean.
- **Measure against the same moment before:** render a join, an arc's
  energy or a wander's move at the commit before the change and now, and
  compare them span by span. This separates what the change did from what
  the loop always did. The checks of a session (clicks, steps) once passed three
  holes that this found.
- A bisect of one stage misleads when stages interact. One fixed curve
  applied everywhere becomes a mannerism.

## What trips a session

- A job's timeout can come from its install, not its check. Read the last
  lines of the log before you run it again.
- GitHub runs no `pull_request` workflow while a PR conflicts with `main`.
  Merge `main` in first.
- A session cannot retry a failed Cloudflare build. Mikey retries it from
  the check's Details link, or merges, because `main` deploys again.
- Sessions hit usage limits in the middle of an item. The queue and the
  branch make it cheap to resume.
- PR numbers #1 to #483 and the Actions runs before the fresh start belong
  to the archived `nowmichaelclark/driftloom` repo. To read a PR of this
  repo locally, run `git fetch origin pull/N/head:prN`.
- A background run that must outlive a tool call needs `setsid`.
  `measure.mjs` takes a second or two for each loop, so 100 loops take a
  few minutes.

## State: 2026-12-23

### Start here

- **openFifths (v242) and swellBass (v243) are in the app.** Bird's-eye
  checked them on 2026-12-23, on corpus loops 0 to 79. 60 render bit for bit
  as before v242, and the other 20 all draw a new choice. Mikey has not heard
  them in the app. Their album is out ("Open and Swelling",
  `docs/ALBUMS.md`), and nothing waits on it.
- **The committed swellBass clip pairs were wrong:** three of five were the
  same file twice (item 140). No earlier verdict of Mikey's used that lever on
  a loop that draws its choice.
- **Mikey's answers of 2026-12-23:** a plucked bass keeps its strike (item
  141), and yes to the first Lab (item 142). Only the album is open.
- **1.0 is out** (2026-11-25). The history started fresh on 2026-11-26:
  `main` begins at one commit (108e4c5), and the old history is under
  `refs/archive/main-before-fresh-start` (`docs/archived.txt`). The `v1.0` tag
  is on 108e4c5, and its release "Ballad Falls 1.0" has `balladfalls-1.0.apk`, signed by the release
  workflow with the key in the repository's secrets. balladfalls.com serves
  `main`. The old address (`driftloom.nowmichaelclark.workers.dev`) answers
  every path with a 301 to the new one. The driftloom repository is archived,
  read-only, with its PRs.
- **F-Droid:** F-Droid closed the merge request
  [fdroid/fdroiddata!59136](https://gitlab.com/fdroid/fdroiddata/-/merge_requests/59136)
  on 2026-11-26, because an app must be developed in public for at least
  three months first. Mikey sends a new request at about the end of February
  2027, with a recipe on a commit of the new history.
- **Second check of 2026-12-23:** items 140a to 140c are merged and hold. Item
  141 (PR #115) does what it says: of 1,500 loops, 105 keep swellBass, 84 lose
  it, and no other loop moves. A plucked bass that lost it plays today's strike
  bit for bit (4 loops). #115 waited for #116, which mends its one red check.
- **The ears come first** (Mikey, 2026-12-23: "the highest priority for me").
  43 albums are left (`docs/notes/143-ears-albums.md`). None was on moose or in
  Drive that day, so items 143 to 145 wait for his files.
- **The order of work** (`docs/QUEUE.md`, "Work"): 143 to 145, then 142 (the
  Lab) and 138 (on moose). 107 waits for F-Droid. 37 is on hold. Bird's-eye also
  offered four other jobs and the 1.2 release. Mikey: "I don't want to do any of
  this at least not yet". They are in `docs/inbox.md`.
- **Phone checks** in `docs/notes/for-mikey.md` wait for Mikey. None of them
  holds any work, because each checks something that shipped and can be
  reverted.
- **The ears are Research now** (Mikey, 2026-11-26). The ears measured piles
  1 to 6, and their batch 6 is built. Piles 10 to 12 have cards and a
  synthesis (items 131 to 135b, done 2026-12-21), on moose only. Piles 7 to 9 and
  13 to 18 are items 143 and 144.
- **Skills** (Mikey, 2026-11-29): the session briefs became skills in
  `.claude/skills/`, the same as in Broken Friends. Bird's-eye now runs in
  Claude Code, not in a claude.ai chat, because repo skills do not load in
  claude.ai. This file keeps only the memory and the state.
- **The plain style** (Mikey, 2026-11-26): the docs and the code comments
  are being rewritten in the Broken Friends style (`/plain-style`), one PR for each area.
- **Broken Friends** started again as a 3D game for PC in November 2026. Its
  2D version's core extension is in its `archive/2d/`. The wiki page "Ballad
  Falls/In Broken Friends" explains the calls that a game uses. There is
  nothing for Bird's-eye to answer until the game brings the core back.
- **Vibe edits** move the generation goldens and `js/dlplayer.wasm` too
  (`docs/VIBES.md`, "How to edit a vibe"). Bird's-eye can do both steps in a
  vibe PR (`.claude/skills/birdseye/vibes-and-tracks.md`).
- **Next Painter work:** a design for what is built plain: the tempo, key and
  scale, style and voices pickers, the "can't do that" line, and how a long
  piece shows (`docs/PAINTER.md`, "Built plain: ready for a design"). Mikey
  answered the design's two open questions on 2026-10-14
  (`design/next-picks.md`, "Decided").
- **Before phase 5:** the catalogue of block ideas for Mikey (the charter,
  promise 5).
- **Open, not urgent:** the Pixel 10a's main-thread stalls of 1.3-1.8 s were
  never reproduced, and no report has come since v92.

The earlier "Start here" bullets and the old brain log, up to 1.0, are in
`docs/archive/brain-log.md` (read it at the commit that `docs/archived.txt`
names).
