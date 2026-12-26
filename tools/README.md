# The toolbox

A tool is a thing that a session runs to see, test, measure or make
something without Mikey. Each tool's own header says how to run it and
what it checks. "Build and test" below names the ones that CI and the gate
run.

## Build and test

- **Page:** run `python3 -m http.server 8000`, then open
  <http://localhost:8000>. ES modules do not load over `file://`.
- **The gate** (item 103): `tools/gate.sh` runs what CI holds a merge to.
  Its parts are `core`, `sketch`, `node`, `baseline` and `docs`. The slow
  renders are the nightly's (`.github/workflows/nightly.yml`) and hold
  nothing. CI's run is the gate (Mikey, 2026-11-17). Run a part locally
  only to find a failure. Never run two heavy checks at once (about 7 GB).
- **The long pieces:** the full check is CI's `longform` workflow, in
  shards, against the table of `main`. The commands are
  `node tools/longform.mjs --shard`, `--merge` and `--against`. The arc's
  step check is judged against main piece by piece, with item 130's 0.3 LU
  margin for a piece with the same notes (`tools/longform-margin.mjs`).
  A check that `main` fails too still fails the job when a piece fails that
  `main` passed (item 140c; before, it was only a "past the margin" line).
- **Tests** (Node 22): `worklet`, `core-host`, `data`, `dials`, `fit`,
  `golden`, `picks`, `quality`, `player` and `asks` (the three asks make
  the same calls of the core). Run each as
  `node test/<name>.test.mjs`. Some read what the generator decides, and so
  do `stats`, `dials`, `gen-golden` and `octave` (`tools/gen-lib.mjs`).
  They need the tools' build first: `tools/build-core.sh --tools`.
  `versions` needs the dummy build: `tools/build-core.sh --dummy`.
- **Generation goldens** (item 77): `node tools/gen-golden.mjs --check`.
  After a change that must move what is generated, run it without
  `--check`. Say in the PR which cases moved.
- **What a loop draws with nothing picked, and what never comes** (item
  117): `node tools/unasked.mjs`. The gate runs it with `--check`.
- **Balance lock:** `node tools/stats.mjs --check`. **Core baseline:**
  `node tools/baseline.mjs`. Use `--update` on purpose, and say what moved.
- **Core:** `tools/build-core.sh` rebuilds `js/dlplayer.wasm`. With
  `--check` it proves that the file matches the source. Run
  `cd core && cargo test --locked` for the tests, and
  `tools/golden.sh --strict <target>` for the golden renders.
  `core/AGENTS.md` has more.
- **Measuring:** `tools/measure.mjs` (on the player, in Node: loudness, the
  voice probe, refusals, endings), `tools/perf.mjs` and `tools/views.mjs`.
  Usage is in the standing rules (`.claude/skills/build/rules.md`) and in the file headers.
  `node tools/rows.mjs` checks each control of the app on the player.
  `--long` adds the minute of the length slider.
- **Accessibility** (item 114): `node tools/a11y.mjs` (Playwright's
  Chromium). CI's `a11y` job in the export workflow runs it. It is not the
  gate, because it takes minutes and needs a browser.
- **The old address** (session 31a): `old-address/` is its own Worker,
  deployed under the old name `driftloom`. It sends every path on to the
  new address. `test/old-address.test.mjs` checks it in Node.
  `node tools/old-address.mjs` checks it in Chromium: an installed app is
  sent on and its Library moves. CI's `move` job in the export workflow
  runs it.
- **Icons** (item 120): `node tools/icons.mjs` makes every size from
  `icons/icon.svg`. `--check` tests the safe zones. It needs ImageMagick 7
  with librsvg.
- **Docs:** `node tools/check-docs.mjs`. It also checks the skills in
  `.claude/skills/`.
- **Android** (item 107): `cd android && ./gradlew assembleDebug`. It needs
  the NDK that `android/gradle.properties` pins, and rustup.
  `android/native/build.sh` builds the core native. Run
  `cd android/native && cargo test` for its tests. `android/README.md` says
  the rest. CI builds it on PRs that touch `android/` or the files of the
  app (`.github/workflows/android.yml`). It is not part of the gate yet.
  By hand, `only=native` with `control=true` runs the render ahead's test
  idle against idle: the emulator's own noise (item K3).

## The tools

The "Limits" column says what a tool cannot do, or what it needs.

### The gate and the docs

| Use it to | Run | Limits |
|---|---|---|
| Run what CI holds a merge to | `tools/gate.sh [core|sketch|node|baseline|docs]` | about 35 minutes locally for all; CI runs it in about ten. Never two heavy runs at once (about 7 GB) |
| Wait for the checks that a merge needs on a PR, so that a session wakes when CI ends | `tools/wait-ci.sh <pr> [minutes]`, as a background command | needs `gh` (REST only, so it works in a cloud session); `0` minutes reads them once; waits for `export`'s jobs except `long`, skips `long` and the nightly; exit 0 green, 1 red, 2 time limit (default 60 min) |
| Check the docs' sizes, the queue's status lines and every pointer into `docs/` and `design/` | `node tools/check-docs.mjs [--list]` | checks only pointers that start with `docs/` or `design/`, not relative links |
| Check that `sw.js` lists every file that the app loads (the APK bundles that list) | `node tools/sw-files.mjs` | follows static imports, workers and the worklet from `index.html`; not a name built at run time; CI's `docs` workflow runs it |
| See what the workflow costs a session, week by week | `python3 tools/workflow-cost.py [--weeks N]` | reads git history only; the read-before-work count is today's files |

### The core and its builds

| Use it to | Run | Limits |
|---|---|---|
| Build the core to `js/dlplayer.wasm`, or prove it matches the source | `tools/build-core.sh [--check|--tools]` | a line added above shipped code can change the bytes (`core/AGENTS.md`) |
| Play the 1.0 codes on a later version through the page (records, re-shares, the worklet's and the export's asks) | `tools/build-core.sh --dummy`, then `node test/versions.test.mjs` | the dummy build's members only (`core/tests/dummy/`); one 1.0 code in four |
| Hold the core's sound to the stored baseline | `node tools/baseline.mjs [--update]` | 40 loops; a change meant to move the sound runs `--update` and says what moved |
| Check the golden renders on one target | `tools/golden.sh --strict <target>`, `node tools/golden-wasm.mjs` | six targets; each needs its toolchain |
| Check the generator against the generation goldens | `node tools/gen-golden.mjs [--check]`, `tools/gen-core.sh` | needs `tools/build-core.sh --tools` first |
| See what a new choice, or a change to who gets one (`--was`, item 141), moved in the generation goldens: only cases that play it or did, and never the tune | `node tools/choice-goldens.mjs CHOICE [--ref REF] [--keep PART,...] [--was OLD_WASM]` | against the goldens at REF (default `origin/main`); needs `tools/build-core.sh --tools` first |
| Render loops from their seeds on one target | `tools/seeds.sh`, `node tools/player-wasm.mjs` | the corpus's first 80 loops |
| Play the core at other sample rates | `node tools/rates.mjs` | promise 4 only |

### What is generated

| Use it to | Run | Limits |
|---|---|---|
| Read everything the generator decides, in Node | `tools/gen-lib.mjs` (a library) | needs `tools/build-core.sh --tools` first |
| Hold the corpus's balance | `node tools/stats.mjs [--check] [--n 10000]` | needs `tools/build-core.sh --tools` first |
| See what a loop with nothing picked draws, and what never comes | `node tools/unasked.mjs [--check]` | needs `tools/build-core.sh --tools` first |
| Measure the ten dials, and fit the words to them | `node tools/dials.mjs`, `node tools/fit.mjs`, `node tools/fitreport.mjs` | needs `tools/build-core.sh --tools` first (dials) |
| Check the chords' octave | `node tools/octave.mjs` | needs `tools/build-core.sh --tools` first |
| Make and read share codes from the command line | `node tools/codes.mjs`, `node tools/name-table.mjs` | round-trip a code before you give it to anyone |
| Sum up the word-ranking answers, and build a word album | `node tools/ranks.mjs`, `node tools/wordalbum.mjs` | reads exports from `/rank` |

### The sound, measured

| Use it to | Run | Limits |
|---|---|---|
| Measure loudness, a voice, refusals and endings on the player | `node tools/measure.mjs` (`--voice`, `--profile <id>`) | the player in Node, not a browser |
| Measure corpus loops' loudness and true peak three ways (the core's meter, ffmpeg, `meter.mjs`), and hold item 124's checks | `node tools/loudness.mjs [--check] [--against MAIN.json] [--hot DB] [--lite] [--mono] [--rate HZ]` | needs ffmpeg; renders with native dlrender, not the wasm player |
| See if a loop starts at its measured level in the app, how far off the guess is, and how long it lasts | `node tools/start-level.mjs [--throttle 5] [--paths first,next,pick,library,album] [--wait 3] [--lite]` | Chromium (Playwright); about a minute a path, run two at a time; the slow second core is simulated, not a phone |
| Hold item 124b's checks: every loop at one level (the trim, from a render ahead), the openings against `main`, the limiter, the loudness range, the trim's glide | `node tools/trim.mjs [--check] [--against MAIN.json] [--lite] [--mono] [--notes] [--plain --json MAIN.json]` | needs ffmpeg; native dlrender; 100 loops of 2 minutes take about 6 minutes on four cores; `--against` needs a `--plain` run of `main`'s dlrender |
| Fit the trim's estimate (`[loudness estimate]`) from the notes | `python3 -P tools/trim-fit.py` | numpy and scipy; renders 360 loops of a minute, never the checks' corpus |
| Hold each voice's loudness over a note's life | `node tools/voice-loudness.mjs [--check]` | a new voice needs its line in `[longform loudness]` |
| Compare what the layers draw with what each layer sounds | `node tools/heard.mjs` | note by note |
| Find clicks, clipping, a render over the target level, a muddy balance (low mids against the corpus) and heavy low-end hits in a loop, see the notes behind each click, find the stage that makes it (`--why`), and cut listening clips | `node tools/fidelity.mjs --code CODE` (or `--seed N`, `--corpus SEED:I`, `--wav FILE`) `[--why] [--drop VOICE] [--clips DIR] [--json FILE]` | native dlrender; a minute of a loop takes about 2 s, `--why` seven renders; `--wav` gives no notes and no `--why`; a code's mutes are not played; renders at the app's measured level (`--ahead`, item 153); the low hits are a figure, not a verdict: two loops that Mikey did not name have more than the two that he did |
| Ask Mikey's ears: a page with a player, answer buttons, notes, and versions that switch at the same moment | copy `tools/listening-page/index.html` (`.claude/skills/birdseye/albums.md`, "A listening page") | an artifact on claude.ai: it saves only there, signed in; in a plain browser use its copy button |
| Make listening clips with a sketch's levers, and A/B pairs at one level (`hold`, `drop`, an offline EQ `post`, `match`) | `node tools/clips.mjs` | clips play at the app's measured level (`--ahead`, item 153) and the tool prints each one's LUFS; make every clip for Mikey with it, never with a plain `dlrender`, which can be 2 dB too loud; clips are for Mikey's ears; the tool does not judge them, but it stops when a forced choice is not what the loop drew (item 140b), so an old job can now stop; `post` comes after the limiter, so it sketches a master EQ, not the core's |
| Review the mix as an engineer would: the balance, the octaves and tilt, width, crest, loudness range, the reverb's and echo's share, each layer's register, masking between layers, and each voice's note starts; the same measures on records | `node tools/mixreview.mjs --corpus SEED:N [--stems] [--wet] [--attacks]`, `--records DIR`, `--against FILE` | the mix is at the app's measured level (item 153), so a `--json` file from before 2026-12-25 can differ in crest and peaks; about 25 s a loop with `--stems --wet` at two jobs; `--wet` needs dlrender's `--hold` (PR #59); a stem is dry, so masking leaves out the reverb; `--records` reads the first 90 s of a file |
| Check the FLAC writer and the Ogg files | `node tools/flac.mjs`, `tools/ogg-read.mjs` (a library) | – |
| Measure track length's fades and ends | `node tools/track-fades.mjs` | on renders, not the live app |

### Long pieces

| Use it to | Run | Limits |
|---|---|---|
| Play the corpus's long pieces and check what is played | `node tools/longform.mjs [--arcs 10] [--plan] [--shard]` | about an hour with its arcs; read the full run from CI, never locally. Against `main`'s table, only the step check is judged piece by piece: the others by a count, so one fixed and one broken piece stay green |
| Measure the themes as they are played | `node tools/longform-themes.mjs` | about eight minutes |
| Read the wander as it is played | `node tools/longform-played.mjs` | needs `tools/build-core.sh --tools` first |
| Find holes at the joins, wide | `node tools/longform-holes.mjs [--endless 20 --long 4]` | about 90 minutes on four cores (the nightly's `holes` job) |
| Make the long pieces' listening set again | `node tools/longform-clips.mjs [--before <dlrender>]` | needs `tools/build-core.sh --tools` first |

### The app, in a browser

| Use it to | Run | Limits |
|---|---|---|
| Check every app control on the player | `node tools/rows.mjs [--long] [--app]` | about a minute, from a fixed first loop |
| Measure the live app's speed, rendering ahead and the lite rule | `node tools/perf.mjs`, `node tools/ahead.mjs`, `node tools/autolite.mjs` | Chromium (Playwright); a container's timings are not a phone's |
| Find glitches and stalls with the screen on or hidden | `node tools/views.mjs`, `node tools/stalls.mjs [--loops arc,arcs]` | Chromium (Playwright); a container's timings are not a phone's |
| Measure how soon the core is ready | `node tools/core-start.mjs` | Chromium (Playwright); a container's timings are not a phone's |
| Measure the info card in every view | `node tools/card.mjs` | Chromium (Playwright) |
| Check accessibility and every control's name | `node tools/a11y.mjs`, `node tools/names.mjs` | Chromium (Playwright); takes minutes; not the gate |
| Check the audio export, short and long | `node tools/export.mjs`, `node tools/export-long.mjs` | the long one is export's `long` job; it holds no merge |
| Hold item 124c's export level: FLAC and WAV at -14 LUFS (or the budget's level), true peak, the loudness range against the live app, mono, an album, 20 minutes | `node tools/export.mjs --level 10 [--level-json F]` | needs ffmpeg; `--level 100` is the budget's corpus (about 40 minutes on four cores) |
| Check the move from the old address | `node tools/old-address.mjs` | Chromium (Playwright) |

### Records (Research sessions, the ears' work)

| Use it to | Run | Limits |
|---|---|---|
| Measure a record and a render the same way, and draft an album card | `python3 -P tools/ears/album.py ALBUM_DIR WORKDIR` (every script: `tools/ears/README.md`) | Python with librosa, Demucs and ffmpeg; about 40 minutes an album on two cores; each measure's limits are on the wiki's "Measuring a record" |

### Files the app ships

| Use it to | Run | Limits |
|---|---|---|
| Make every icon from `icons/icon.svg` | `node tools/icons.mjs [--check]` | ImageMagick 7 with librsvg |
| Make the media session's keepalive audio | `python3 -P tools/keepalive.py [OUT_DIR]` | numpy and soundfile |

## Rules

- Look here first, before you check a thing by hand.
- If you do a check the second time, make it a tool, and add its row here.
- If a tool was wrong or weak, write that in its "Limits" cell. Fix it if
  the fix is small.
- If you want a tool that does not exist, write it under "Wishes".
- A check that times blocks plays the same blocks over several runs, and
  judges each block's least time (`leastTimes` in `test/jump.test.mjs`).
  One run's worst block is the machine's noise, not the core's cost. Use
  more runs when the check judges many blocks (item 140a: the rail's 1,400
  blocks failed 3 runs of 3 beside busy work).
- If Mikey can use a tool, add it to "Tools you can run" in
  `docs/notes/for-mikey.md`, with the exact command.

## Wishes

- A tool that lists the libraries in `tools/` (`gen-lib.mjs`,
  `play-lib.mjs`, `meter.mjs`, `golden-lib.mjs`, `gen-golden-lib.mjs`,
  `ogg-read.mjs`) with what each gives, so a new tool reuses them.

## What earlier sessions learned

The sessions before 1.0 learned these things. They still hold.

- A line added above shipped Rust code changes `js/dlplayer.wasm`'s bytes
  even when it is compiled out (`core/AGENTS.md` says how to avoid it).
- `tools/measure.mjs`, `tools/baseline.mjs`, `tools/stats.mjs`,
  `tools/gen-golden.mjs`, `tools/dials.mjs` and `tools/octave.mjs` run in
  Node on the core. Several need `tools/build-core.sh --tools` first
  (`tools/gen-lib.mjs` reads everything the generator decides).
- The generation goldens' file (`core/golden/generation.hashes`) is the
  list of cases: a new case is a line of its first three fields, and
  `node tools/gen-golden.mjs` writes the hashes.
- `tools/rows.mjs` checks every app control in about a minute, from a fixed
  first loop.
- The local gate takes about 35 minutes (the core's tests are slow in a
  debug build); CI runs the same parts side by side in about ten. Push
  early so both run at once.
- On Mikey's own machine (Fedora): Rust is in `~/.cargo` (add
  `$HOME/.cargo/bin` to `PATH` if `cargo` isn't found), and git has no
  identity there: set it on each commit (`git -c user.name=Mikey -c
  user.email=162073748+nowmichaelclark@users.noreply.github.com`), as
  main's commits are, and change no settings. Force-pushes are refused:
  plan one PR per branch from the start.
- Album codes: `js/share.js`'s `encodeAlbum(title, specs)` with specs from
  `js/gen.js`'s `newSpec(seed, request)` (in the page) or `decodeSong(code)`;
  in Node, `tools/gen-lib.mjs`'s `newSpec` and `render` read the tools'
  build. Round-trip with `decodeAlbum` before giving a code to anyone.
- Long pieces: `dlgen --map SEED REQUEST` prints a piece (`--movements`
  prints a line a movement; `dlgen --theme-cost` times a theme-B section).
  `node tools/longform.mjs` plays the corpus through `dlrender` and checks
  what is played (about an hour with its arcs; `--arcs 10` for a quicker
  look, `--plan` for the plan alone); `core/tests/longform.rs` is the
  gate's copy. `node tools/longform-themes.mjs` (about eight minutes)
  measures the themes on what is played.
- Joins and endings: `dlrender --track bars=N` plays a piece with the
  length slider set, the core's own next loop after, as the app does.
  `tools/longform-clips.mjs` makes the listening set again from the maps
  (`--before` a dlrender from an older commit for blind pairs).
  `tools/stalls.mjs --loops arc,arcs` is the stall test on an arc of 32,768
  bars and on Endless arcs.
- Holes at the joins: `node tools/voice-loudness.mjs --check` (in the fast gate) holds each
  voice's line in `[longform loudness]` (a new voice gets its line there).
  `node tools/longform-holes.mjs` is the wide run (200 pieces, about 90
  minutes on four cores; the nightly's `holes` job); `--endless 20 --long
  4` for a look. A sound change that moves what a loop plays can move which
  joins fall back: say so in the PR.
- A batch 6 draw pinned to today frees a change that the list then fills:
  to hear a loop without one of them, pin the filled one off too.
  `tools/gen-lib.mjs`'s `parts()` shows it (`choices`, and the `load`
  part's `tuning`, `lowBell`, `lowBellDrops`, `twang`).
- There is one generator and one engine, the core's. A change to
  what is generated is made once, in `core/src/generator/`, with its data
  in `data/*.txt`; the page only reads.
- In a cloud session the `gh pr` commands are refused (they use GraphQL).
  Use `gh api` (REST), as `tools/wait-ci.sh` does.
