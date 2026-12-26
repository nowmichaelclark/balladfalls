# Done

One line for each PR that merged, newest last: the PR number, the version, the
commit preview URL, and what the ears should listen for. Add yours when your PR
merges (`.claude/skills/build/rules.md`). Started fresh at 1.0 (Mikey,
2026-11-26): the lines from #357 to #482, the road to 1.0, read at commit
f040b5b (`docs/DONE.md` there); older ones are in the archived driftloom
repository.

- balladfalls #1 (the new repository's numbers start again), the new name's
  icon (item 120, session 30l, merged by session 31; v220 a placeholder):
  `icons/icon.svg`, round 20's c, every size made from it by
  `tools/icons.mjs`, the app, the favicon and the Android launcher. Look, no
  listening. No album loop.
- balladfalls #2, the new name (session 31a, merged by session 31, v221):
  Ballad Falls at balladfalls.com, the release id `com.balladfalls.app`, the
  old address's Worker in `old-address/` (deployed on launch day). Nothing
  should sound different. No album loop.
- balladfalls #3, 1.0 (item 108, session 31, v222): the version 1.0 in the app
  (Advanced's last line, Diagnostics' first) and the APK (versionName 1.0,
  code 10000), CHANGELOG.md dated, codes frozen (`core/golden/frozen-codes.txt`,
  `test/frozen-codes.test.mjs`), the nightly kept nightly in the merge policy
  (Mikey, 2026-11-25). Nothing should sound different. No album loop.
- balladfalls #4, the release signed by GitHub (Mikey, 2026-11-25; no app
  change): the release workflow signs the universal APK with the key in the
  repository's secrets (apksigner 34), checks its certificate, and attaches
  `balladfalls-<version>.apk` to the tag's release; by hand with a tag it signs
  that release again. Nothing to hear.
- balladfalls #5, the old address's Worker as connected (Mikey, 2026-11-25;
  docs only): `docs/notes/for-mikey.md` says how the `driftloom` Worker builds
  from this repository's `main` (the deploy command's `cd old-address`; the
  root `wrangler.jsonc` keeps its name). Nothing to hear.
- balladfalls #6, the old address's page fixed (2026-11-25; the old-address
  Worker only): wrangler's `keep_names` had put `__name` into the page script
  the Worker sends as text, so the old address showed a blank page; now off,
  with a shim and a test that runs the bundled script. The old link then
  landed on balladfalls.com with its loop playing. Nothing to hear.
- balladfalls #7, the F-Droid listing's screenshots retaken (Mikey,
  2026-11-25; no app change): seven screens, each with a loop and cover of its
  own and a theme of its own (Nocturne, Dawn, Tidal, Ember, Abyss, Night Light,
  AMOLED), by `android/screenshots.mjs` on CI's emulator. The F-Droid recipe
  names this merge for 1.0, since F-Droid reads the listing from the commit it
  builds. Nothing to hear.
- balladfalls #8, the docs after 1.0 (Mikey, 2026-11-26; docs only): the
  queue, the brain's Start here, for-mikey, the sessions' table, the README
  and the changelog say 1.0 is out, the old address forwards, driftloom is
  archived and F-Droid's review (!59136) is open; what was done is archived.
  Nothing to hear.
- balladfalls #9, the slim after 1.0, part 1 (Mikey, 2026-11-26; docs and
  tools only): `docs/archive/`, `docs/sessions/`, the Painter's old pictures
  and spec versions and five closed notes leave the tree (listed in
  `docs/archived.txt`, still readable at 72b13f0 and in driftloom);
  `tools/check-docs.mjs` fails on a broken pointer into `docs/` or `design/`;
  `fastlane/` no longer deploys with the site. Nothing to hear.
- balladfalls #10, the slim after 1.0, part 2 (Mikey, 2026-11-26; docs only):
  the ears' batch reports, album cards, prompts, first sketches and raw
  archives (21 MB) and item 82's note for Broken Friends leave the tree, now
  that the wiki's Ballad Falls pages tell what they found (listed in
  `docs/archived.txt`); F-Droid's recipe no longer deletes `docs/ears/raw`.
  `docs/ears/plan.md`, `sessions.md`, `data.csv` and `tools/ears/` stay
  until Mikey says whether the ears go on. Nothing to hear.
- balladfalls #11, what Ballad Falls takes from Broken Friends (Mikey,
  2026-11-26; docs and tools only): the queue's status is a table of one
  line an item with its type, model and effort, held to 40 lines by
  `tools/check-docs.mjs`; session briefs and the cycle in `docs/briefs/`;
  `docs/inbox.md` for ideas (the queue's "Later, not queued" moved there);
  `tools/README.md` lists every tool with its use, its command and its
  limits; `AGENTS.md` has the voice rules shared with Broken Friends;
  `docs/notes/for-mikey.md` opens with a table of sittings;
  `tools/workflow-cost.py` reports the workflow's cost week by week.
  Nothing to hear.
- balladfalls #12, Mikey's five answers after 1.0 (2026-11-26; docs and
  tools only): the ears fold into Research (`docs/EARS.md` and `docs/ears/`
  leave, their lasting parts are three new wiki pages, wiki #3;
  `tools/ears/` and its `data.csv` stay); no baked design spec is kept;
  `docs/DONE.md` and `docs/ALBUMS.md` start fresh and the four albums that
  were out retire; no listening gate; the decisions in `docs/DECISIONS.md`,
  whose links to the removed reasoning file are now plain text. Nothing to
  hear.
- balladfalls #13, the history's fresh start queued (Mikey, 2026-11-26; docs
  only): queue item H1 starts the history again at 1.0 once F-Droid lists
  1.0, with a bundle of the old history on the `v1.0` release. Nothing to
  hear.
- balladfalls #14, the plain style, a sample (Mikey, 2026-11-26: "everything
  looks good"): the README and the comments of `js/player.js` in the Broken
  Friends style. The code is the same. Nothing to hear.
- balladfalls #15, the plain style, the entry docs (docs only): `docs/README.md`
  and `core/AGENTS.md` rewritten, and small fixes in `tools/README.md`.
  Nothing to hear.
- balladfalls #16, the plain style, the core's guide (docs only):
  `core/README.md` is now a short guide with a table of the parts, and the
  detail moves to `core/docs/` (`blocks.md`, `player.md`, `codes.md`).
  Nothing to hear.
- balladfalls #16, the plain style, the Android guide (docs only):
  `android/README.md` rewritten, with a short "How it works" first. Nothing
  to hear.
- balladfalls #16, the plain style, the charter and the roadmap (docs only):
  `docs/CORE.md` keeps the eleven promises and their measures, with a table
  of the phases and where each stands; its history is on the wiki. In
  `ROADMAP.md`, items 8, 16 and 17 close (codes version 2, the core, the
  export), and the contribution rules name the core's files, not the retired
  JavaScript. Nothing to hear.
- balladfalls #17, the plain style, the brain and the queue (docs only):
  `docs/BIRDSEYE.md` and `docs/QUEUE.md` rewritten. The brain's "State" keeps
  only where things stand now; the standing rules are grouped by topic; the
  known issue that session 30 fixed leaves. Nothing to hear.
- balladfalls #18, the plain style, the sound docs (docs only):
  `docs/MOODS.md` (22.7 to 5.9 KB), `docs/VIBES.md` (42.7 to 5.9 KB) and
  `docs/LONGFORM.md` (41.4 to 25.2 KB) keep what is live. The research, the
  tuning record and the build story move to three wiki pages, under "Mood
  words and vibes" and "Long pieces". Nothing to hear.
- balladfalls #19, the plain style, the design docs (docs only):
  `docs/PAINTER.md` says what is built plain and what is not built yet;
  `design/README.md` loses its version-by-version log (now the wiki's
  "Ballad Falls/History/The design spec"); `design/next-picks.md` is the
  brief as built; the answered note `102-mikey.md` leaves. Nothing to hear.
- balladfalls #20, the plain style, the comments in js/ (v224): every
  file's comments without queue, item and session tags, and long ones split
  into lists. Only full-line comments change (proved by comparing the code
  with those lines removed). Nothing to hear.
- balladfalls #21, the plain style, the comments in tools/ and test/: the
  history tags leave the comments of 75 files, and the lines that leaned on
  them are reworded. Stale lines fixed (gate.sh's "until 1.0",
  build-core.sh's second module). Only comment lines change. Nothing to
  hear.
- balladfalls #22, the plain style, the comments in core/ (v225): the
  history tags leave the comments of 123 files. Lines that said a retired
  JavaScript file still runs are fixed, and `core/AGENTS.md` says where the
  retired files are. Only comments change; the rebuilt wasm differs only in
  the line numbers that it carries for panics (23 bytes). Nothing to hear.
- balladfalls #23, the plain style, the comments in android/: the history
  tags leave the comments of 43 files (Kotlin, Rust, scripts, XML). The
  F-Droid recipe template stays as it is. Only comments change. Nothing to
  hear.
- The history's fresh start (item H1, Mikey, 2026-11-26, "Do it now"): `main`
  is one commit, 108e4c5, with the same files as the old `main` (6f5c8d2). A
  fresh clone is 9 MB, down from 83 MB. The old history is under
  `refs/archive/main-before-fresh-start`, and the `v1.0` tag is on 108e4c5.
  Nothing to hear.
- balladfalls #25, the session briefs became skills (Mikey, 2026-11-29; docs
  and tools only): `.claude/skills/` has `cycle`, `build`, `fix`, `tune`,
  `hygiene`, `research`, `birdseye`, `finish`, `plain-style` and `verify`.
  `AGENTS.md` is short, `docs/BIRDSEYE.md` keeps the memory and the state, and
  `tools/check-docs.mjs` checks the skills. Nothing to hear.
- balladfalls #26, `docs/briefs/` removed (Mikey, 2026-11-29; docs only): the
  skills replace the six briefs, and `docs/archived.txt` names the commit
  that has them. Nothing to hear.
- balladfalls #32, K1: the app keeps a code's version (v227). A record keeps
  the version it was drawn at, and every load, export and re-share asks the
  core for it (`dl_play_version`); `test/versions.test.mjs` plays the 1.0
  codes on the dummy build. New sounds may join now. Nothing to hear.
- balladfalls #44, item 124a: a loudness meter and a true-peak limiter in the
  core (v228). The old -3 dB ceiling is gone. A lookahead limiter holds the
  true peak at -1.0 dBTP at most (6 ms, as before), and a BS.1770-4 meter
  reads what leaves it (`Core::meter`, `tools/loudness.mjs`). The listener's
  volume moved after the limiter. The level does not move (0.01 LU at most).
  No ear test (item 124). Live, the slider plays 1.4 dB quieter at the same
  place until 124b.
- balladfalls #46, item 124b: every loop at one level, -17.5 LUFS (v229;
  preview <https://claude-124b-trim-driftloom.nowmichaelclark.workers.dev>).
  One fixed trim a loop, before the limiter. A second core measures the
  loop's first 20 s (60 s on Lite; from the late floor, where it comes in
  by 60 s) and the trim takes it from the first step (the page's Worker,
  `js/level.js`; `dlrender --ahead`). Until a reading comes, the loop plays
  on its notes' level, then glides once at 0.5 dB a second. The Android
  app plays on the notes' level alone (`docs/inbox.md`). The limiter
  takes 3 dB at most (2 dB on the peakiest loops). `node tools/trim.mjs
  --check` holds item 124's checks. No ear test (Mikey). Loops that were
  quiet are much louder now: corpus 20261009 #2 tui-doask at 1:30 (+12 dB
  over 2 minutes against `main`), #0 gluith-vuisk at 0:30 (+4.4 dB).
- balladfalls #48, item 124c: exports ready to upload (v230; preview
  <https://claude-124c-export-driftloom.nowmichaelclark.workers.dev>).
  FLAC and the new WAV are 48 kHz, 24-bit; Opus stays 48 kHz. Each file
  is measured first (its first 30 minutes at most, then up to three
  60 s passes for what the limiter takes off), then written with one
  trim at -14 LUFS, true peak -1 dBTP. The export's limiter budget is
  2 dB (Mikey: dynamics win), so 52 of 100 corpus loops reach -14 and
  the punchiest land under it; the median is -14.5, about 3 dB louder
  than live. Diagnostics shows the loop's level and the last export's.
  `node tools/export.mjs --level 10` holds the checks (CI's `level`
  job). No ear test (Mikey). Louder than live in an export: corpus
  20261009 #3 at 0:20 (-14.0 against -16.8 live), #4 at 0:30 (-14.0
  against -17.9).
- balladfalls #50, item 124d: the Android app measures each loop's level
  (v231; preview
  <https://claude-124d-android-level-a75a4f-driftloom.nowmichaelclark.workers.dev>).
  A second core in the native engine (`android/native/src/ahead.rs`)
  plays each loop's first seconds with the trim off on a background
  thread, and the page sends the reading to the core that plays, as on
  the web. It reads what `dlrender --ahead` reads, to three decimals
  (six loops, CI's emulator). The thread rests between bursts, so the
  audio thread's mean time rose 4% at most on the emulator. Diagnostics
  in the app shows the loop's level. No ear test (Mikey). Item 124 is
  done.
- balladfalls #52, K2: the export plays an asked journey (v232; preview
  <https://claude-k2-export-journey-045a9c-driftloom.nowmichaelclark.workers.dev>).
  The export's `ask` now sends `dl_play_journey`, as the worklet's does.
  `test/asks.test.mjs` holds the three asks to the same calls. No ear
  test: an export of a 128-bar wander (seed 20261009) is the piece that
  plays.
- balladfalls #54, item 75: the reverb and the echo ring a held tone the
  same at every rate (v233; preview
  <https://claude-75-reverb-d28090-driftloom.nowmichaelclark.workers.dev>).
  Each loop runs a block longer than its delay, and a block lasts a
  different time at each rate. The combs and the echo now keep their
  loops as long in time as at 48 kHz. A held sine spread 3.8 dB across
  rates; now 0.09 dB. 48 kHz is bit-identical. No ear test: nothing
  moves at 48 kHz.
- balladfalls #59, a tool: `tools/fidelity.mjs`, the fidelity scanner (no
  app change, no preview). It finds clicks, clipping and a muddy balance in
  a loop, names the notes behind each click and, with `--why`, the stage
  that makes it. The clicks Mikey heard ("an old, weak speaker") are the FM
  voice's attack (the mix review; queue item 128). Nothing to listen for yet.
- balladfalls mix review (Research, 2026-12-05), tools and docs: `tools/mixreview.mjs` (a mix review of corpus loops and records: balance, octaves, width, dynamics, the reverb's and echo's share, layer registers and masking, note starts) and `tools/clips.mjs`'s A/B levers (`hold`, `drop`, `post`, `bin`, `match`). No app change, no preview. Found: the click is the FM voice's attack, not the compressor; the mix's low end is 10 to 14 dB over Mikey's records. Listen to the four pairs in `~/Music/Ballad Falls clips/mix review 2026-12-05/` (`index.md` there): koath-kui (corpus 20261009 #22) at 20.5 s, kask-hoan (#43) from 20 s.
- balladfalls item 125, Mikey's reference tracks, measured (Research, 2026-12-05), docs only: the five tracks beside the corpus in the wiki's "The mix, reviewed" (hub PR #18), and their measures in `tools/ears/reference-tracks-2026-12-05.json`. No app change, no preview. Found: their low mids sit at -2.0 dB against the mids (the corpus 13.1); their top and their 2 kHz octave match the corpus. Nothing to listen for.
- balladfalls K4 (Fix, 2026-12-05), core and tools: the nightly's wasm golden renders compile again. The generator's level estimate read `player::synth::VOLUME`, and the generator's wasm build leaves the player out. `VOLUME` (0.85, unchanged) now lives in `master.rs`, and the player re-exports it. `tools/gate.sh core` now compiles that build, so a PR finds this. No sound change, nothing to listen for.
- balladfalls #66, K3 (Fix, 2026-12-05), the Android test only: `d_theRenderAheadLeavesTheAudioThreadAsItWas` starts the loop again at each phase (the audio thread's work follows the music, and the phases played different bars) and takes six pairs. Idle against idle now reads +0.0% to +0.4%. The render ahead's real cost on CI's emulator is 3% to 4%, under the 5% limit. The `android` workflow's `control` input measures the noise by hand. No app change, no preview, nothing to listen for.
- balladfalls #67, item 126, Mix 3 (Build, 2026-12-06, v235): the chords 3.5 dB lower around 200 Hz while the bass plays (3B was 4 dB; 4 dB passed the long pieces' 3 LU step). Low-mid masking median 14% to 13%; bass and chords top pair in 19 of 64 loops (was 25). Preview: the PR's Cloudflare preview. Listen: kask-hoan (corpus 20261009 #43) from 20 s, brair-lui (#35) from 20 s, the chords' low end under the bass. Clips in `~/Music/Ballad Falls clips/mix 3 chords dip 2026-12-06 (3.5 dB)/`.
- balladfalls #71, item 129, Mix 4 (Build, 2026-12-06, v236): the mid reverb's comb lowpass with no peak (Q 1 dB to Butterworth). The tail no longer rings longest in the upper mids: T60 at 2.3 kHz 3.5 s to 0.7 s. The four allpasses fail the long pieces' step check and wait for Mikey (`docs/notes/129-mid-reverb.md`, branch `claude/129-full-form`). Preview: the PR's Cloudflare preview. Listen: vuing-braing (corpus 20261009 #30) from 10 s, thoa-thoung (#95) from 10 s, the reverb's tail after each note. Clips in `~/Music/Ballad Falls clips/mix 4 mid reverb 2026-12-06/`.
- balladfalls revert of #71, item 129 (Fix, 2026-12-06, v237): the mid reverb's comb lowpass is back at Q 1 dB. CI's long pieces' table on `main` (run 47613743585) lost the step check on arc 2541830973 at 256 bars (2.02 LU against 2); #71 had merged without the table (its paths missed `mix.rs`). Listen: vuing-braing (corpus 20261009 #30) from 10 s, as before v236.
- balladfalls item 130, the long pieces' margin for a tone change (Build, 2026-12-06), tools and docs: `tools/longform-margin.mjs` judges the arc's step check against main piece by piece. A piece with the same notes as on main (a hash of its note events, taken before any sound) may step up to 0.3 LU past main's own step; a piece whose notes changed keeps the fixed limits. Mikey's decision in `docs/DECISIONS.md` and the merge policy. No app change, nothing to listen for.
- balladfalls item 129, Mix 4, the lowpass again (Build, 2026-12-06, v238): the mid reverb's comb lowpass with no peak (Q 1 dB to Butterworth), #71's change, now under item 130's margin. T60 at 2.3 kHz 3.5 s to 0.7 s. The allpasses wait for Mikey's ears. Preview: the PR's Cloudflare preview. Listen: vuing-braing (corpus 20261009 #30) from 10 s, thoa-thoung (#95) from 10 s, the reverb's tail after each note. Clips in `~/Music/Ballad Falls clips/mix 4 mid reverb 2026-12-06/`.
- balladfalls item 127, Mix 2, a smaller low shelf (Build, 2026-12-06), closed with nothing shipped: Mikey could not hear a clear difference at any depth (2, 3 or 5 dB below 350 Hz), so the low end stays as it plays now and no check changes. Draft #68 closed. Decision in `docs/DECISIONS.md`.
- balladfalls item 126b, Mix 3 back to 4 dB (Build, 2026-12-06), closed with nothing shipped: Mikey heard no clear difference between the clips (none, 3.5 and 4 dB), so the dip stays at 3.5 dB (v235). The 4 dB branch was never pushed. Decision in `docs/DECISIONS.md`.
- balladfalls item 128, Mix 1, the round FM attack (Build, 2026-12-06, v239): each FM note (and the kalimba's strike) rises along the same exponential curve to half its peak, then a parabola flat at the peak, with no corner to click. `--attacks` on 24 loops: fm median 12.6 to 3.7, kalimba 40.6 to 8.1, knock 41.6 to 7.7. Preview: the PR's Cloudflare preview. Listen: koath-kui (corpus 20261009 #22) at 20.5 s, woth-rul (#14) at 3.7 s, the FM notes' starts. Mikey heard it as clip 1b in `~/Music/Ballad Falls clips/fm attack 2026-12-05/`.
- balladfalls trim header (Fix, 2026-12-11), tools and docs only: the header of `tools/trim.mjs` says -17.5 LUFS, the live target in `data/loudness.txt`, not the -14 of the first plan. In `docs/DECISIONS.md`, "Dynamic but sensible" no longer rules out a limiter on the mix. It points to the one loudness standard of 2026-11-30 (Mikey, 2026-12-12). No app change, nothing to listen for.
- balladfalls #82, verify pass (Verify, 2026-12-13), docs only: F-Droid's policy ("at least 3 months in public", corrected), its skip on a failed reproducible check, the 64 KB and 1 MB stacks and Spotify's -14 LUFS checked; YouTube's target stays [unverified]; WCAG 2.2.2 noted for the Info card choice; BS.1770-5 in the inbox.
- balladfalls meter comments name BS.1770-5 (Verify follow-up, 2026-12-15), comments only: the meter (`core/src/blocks/meter.rs`, `core/README.md`, `core/docs/blocks.md`, `core/include/dlcore.h`, `data/loudness.txt`) and the tools (`meter.mjs`, `loudness.mjs`, `trim.mjs`) name ITU-R BS.1770-5, the version in force (approved 2023-11-22). For mono and stereo it states what the meter does. No line moved, so the app's bytes do not change. Nothing to listen for.
- balladfalls red nightly, the voices' loudness table (Fix, 2026-12-15, v240): item 128's round FM attack moved two lines of `[longform loudness]` by 1 dB (`chords.keys`, `chords.marimba`), and `voice-loudness.mjs --check` failed every night from 2026-12-06. The table now measures as the voices play, and the check is in the fast gate (`tools/gate.sh node`), so a voice change cannot merge without it. In the app nothing moves (20 corpus loops, render ahead, same level to the bit). Without a render ahead, 3 of 20 start 0.08 dB apart at most. Baseline and `seeds.hashes` updated (28 of 80 move); golden renders unchanged. Nothing to listen for.
- balladfalls hole guard (Fix, 2026-12-17, v241): `Heard::under` read a ringing chord at full level to its end, but ten voices (the pads, sine, the sung voices, the FM keys) fade from 0.7 to 0.8 of a note; it also left out the bass lift. Now it counts both. 39 of 34,200 joins in 12 of 200 corpus pieces move (17 floor or alone joins to breaths, 21 breaths to glides, 1 glide to a breath). The nightly's hole on piece #8 is gone.
- balladfalls #96 and the PR after it, item 135, the third synthesis (Research, 2026-12-21), tools and docs only: the ideas of 19 album cards ranked (the wiki's "The third synthesis"), `tools/ears/synth.py` and `leads.py`, and three sketches as clips: openFifths, swellBass and chordPulse. No app change. Listen: `~/Music/Ballad Falls clips/ears 135 sketches 2026-12-21/`, the steps are in `docs/notes/for-mikey.md`. Batch two's 12 albums follow as 135b.
- balladfalls #100 and the PR after it, item 135b, the third synthesis's batch two (Research, 2026-12-21), tools and docs only: the ideas of 12 more album cards ranked (the wiki's "The third synthesis", "Batch two"), `tools/ears/leads.py held`, and one sketch as clips: highPedal (corpus loops 56 and 4 show it best). No app change. Listen: `~/Music/Ballad Falls clips/ears 135b sketches 2026-12-21/`, the steps are in `docs/notes/for-mikey.md`.
- balladfalls items 135 and 135b, Mikey's answers (2026-12-21), docs only: openFifths and swellBass yes, chordPulse and highPedal no (`docs/DECISIONS.md`, "The music"). His notes are the first lines of `docs/inbox.md`. Nothing to listen for.
- balladfalls #104, item 136, openFifths (Build, 2026-12-22, v242): open chords (root, fifth, octave, a 9), no third, in about 15% of the loops that play a chord and hold no colorTone colors. The tune, the bass and the texture keep every note. Listen: sith-fai `GLNV-qBDh` (corpus 20261009 #1) from the start, and sith-si `GE5xPQDEg` (#12) from 0:07. Clips with and without are by the command in `docs/notes/for-mikey.md`. Listen for calm and open, and for a chord that jumps in register (corpus #5 and #20 move most).
- balladfalls #106, item 138, the workflow's weight (Hygiene, 2026-12-22), docs, skills and tools only: the ears' steps in `research/ears.md`, Opus and Sonnet 5.6 in the skills, `wait-ci.sh` on REST (works in cloud sessions), words read before work 4,666 to 4,503. The 13 worktrees on moose stay open. Nothing to listen for.
- balladfalls item 139, the scout for weak phones (Research, 2026-12-22), docs only: five "Lab:" leads in `docs/inbox.md`. The first is the master's saturator on full quality, a faster loop with the same bits. The reverb is a small cost. Nothing to listen for.
- balladfalls #108, item 137, swellBass (Build, 2026-12-22, v243): a bass note of 0.5 s or more rises slowly, with no strike, in about 15% of the loops with a bass line (not the `fifths` and `rhodesbass` voices). Every note stays. The held level is today's. The balance lock is written again for items 136 and 137. Preview: the PR's Cloudflare preview. Listen: doan-kaith `GJgm7vBoJ` (corpus 20261009 #10) from 0:02, and feith-var `Gwav2oD07` (#112) from the start. Clips with and without are by the command in `docs/notes/for-mikey.md`. Listen for a bowed, calm bass, and for a plucked bass that is too soft (suir-dai `GZwXYxDUv`, #63).
- balladfalls PR after #108, the step check and a slower start (Build follow-up, 2026-12-23), tools and docs only: the long pieces' notes hash leaves out a bass note's rise, so a slower start is the same note and item 130's margin applies (Mikey, 2026-12-23). No app change, nothing to listen for.
- balladfalls #112, item 140a (Fix, 2026-12-23), tests and docs only: `test/jump.test.mjs`'s rail kept one pass's worst block, so a busy machine failed it (6 of 6 lines, 3 runs of 3). It now plays the same blocks five times and judges each block's least time, as the long-piece part does. Nothing to listen for.
- balladfalls #113, item 140b (Fix, 2026-12-23), tools only: `dlrender --force X=today` was no force, so 3 of 5 swellBass "without" clips (#10, #63, #112) were their "with" clips. `today` is now forced like any option, and `tools/clips.mjs` stops when a forced choice is not what the loop drew. Nothing to listen for in the app. Old swellBass-core clips of #10, #63 and #112 "without" were wrong; render them again before you compare.
- balladfalls #114, item 140c (Fix, 2026-12-23), tools and tests only: the long pieces' table job now fails when a piece fails a check that `main` passed on that piece, also when `main` already fails the check on another piece (`judgeTable` in `tools/longform-margin.mjs`). Nothing to listen for.
- balladfalls #116 (Fix, 2026-12-23), tools only: the rows "export audio, with no save picker" read the first new blob. When an export took longer than its one-minute track, that was the next loop's cover, not the file. They now skip pictures. Nothing to listen for.
- balladfalls #115, item 141 (Fix, 2026-12-23, v244): swellBass goes only to a loop with a bass note that rises, and never to a plucked bass. On 1,500 loops of corpus 20261009, 105 keep it and 84 lose it. No other loop moves. That is about one new loop in fourteen. Preview: the PR's Cloudflare preview. Listen: suir-dai `GZwXYxDUv` (#63) from the start, a plucked bass with its strike back, and doan-kaith `GJgm7vBoJ` (#10) from 0:02, which still swells.
- balladfalls #119, item 144, pile 14 (Research, 2026-12-24), data and docs only: cards for five albums (Trans Europa Express, Clic, Überfällig, Selbstportrait II, Schnitzler's Blau) in the wiki (hub #108), and 39 rows of batch 3 in `tools/ears/data.csv`. Nothing to listen for.
- balladfalls #120, item 144, pile 15 (Research, 2026-12-24), data and docs only: cards for four albums (Days Have Gone By, Daily Dance, Studies for Player Piano, Expect More From a Past Life) in the wiki (hub #109), and 51 rows of batch 3 in `tools/ears/data.csv`. Nothing to listen for.
- balladfalls #121, items 145a and 138 (Research, 2026-12-24), tools and docs only: the small synthesis of piles 14 and 15 (the wiki's "The third synthesis", "Piles 14 and 15"), `tools/ears/breathe.py`, and one sketch as clips, breathTempo. Eight old worktrees left moose. No app change. Listen: `~/Music/Ballad Falls clips/ears 145a sketch 2026-12-24/`, corpus 20261009 #10 at 0:46 and #48 at 2:18.
- balladfalls #122 (2026-12-25), docs only: Mikey's answer to the breathTempo clips (now Build item 146), the ears sessions on hold, and the mood words as items 147 to 151. Nothing to listen for.
- balladfalls #123, item 147 (Research, 2026-12-25), docs only: ten mood words in the wiki (hub #110), each with four or five ways to sound, and "The mood pilot, measured" with the tables, the second listener and the plan for item 148. Two questions wait in `docs/notes/147-mood-pilot.md`. Nothing to listen for.
- balladfalls #125, item 142 (Research, lab, 2026-12-25), docs only: the Lab on phones' work lost. 4.0% less time a block with the same bits, under the 5% line (`docs/notes/142-lab-result.md`, branch `lab/142-phone-work`). The wiki has it: "Experiments/Less work on phones, the same sound". Nothing to listen for.
- balladfalls #124, item 146 (Build, 2026-12-25, v245): breathTempo, a tempo that leans in and relaxes, gentle (2%) or deep (4%), no two breaths the same. About 13 loops in 100 draw it, never one with a steady kick. A loop without it sounds as before. Merged on Mikey's word ("You may merge"), before he said how the long clip sounded. Listen, corpus 20261009: luir-wo `GTYm7NBjA` (#97), gentle, and thei-loa `GEAR_wBOa` (#72), deep, both from 0:00 for some minutes.
- balladfalls #127, Hygiene after items 146, 147 and 142 (2026-12-25), docs, skills and tools only: start mode and the checks read true in a cloud session, stale lines mended (the ears on hold, breathTempo in the changelog), three weak spots to the inbox. Nothing to listen for.
- balladfalls #128, item 148 (Research, lab, 2026-12-25), docs only: several ways for each mood word, and other mixes. A way on top of the word's recipe has fewer faults (20% of loops, 34% today) and gains a little on the sound. Today's recipe format cannot hold a way, but a request can. A loop carries about one word, so the two new mixes inside a loop lost. The wiki has it: "Experiments/Several ways for each word" (hub #111). Branch `lab/148-mood-ways`. Listen: the ten clips in `docs/notes/for-mikey.md`.
- balladfalls #130, item 153, part 1 (Fix, 2026-12-25), tools and docs only: `clips.mjs`, `fidelity.mjs` and `mixreview.mjs` render at the level that the app gives a loop (`dlrender --ahead`), not at the guess from its notes. The two clips that Mikey called "a subwoofer that's way too loud" were guesses, 1.6 and 0.8 dB over the target. `fidelity.mjs` also prints the level and the low end's hits. Nothing to listen for.
- balladfalls #131, known issue K5 (Fix, 2026-12-25, v246): Next starts a loop at its measured level. The page now measures the loop that Next would play while this one plays (`js/level.js`, `expect`). Before, each new loop played 5 to 7 s on a guess on a page slowed 5 times, up to 2.6 dB off in 8 starts. The settled level is the same to the bit. `tools/start-level.mjs` measures it. The first Play and a loop from the Library still start on the guess.
- balladfalls #132, item 152 (Research, lab, 2026-12-25), docs only: do the shares of a mixed mood sound true? Today no: a track is 31 points off its shares, and a loop with no word is 33 off. When each word gets its share of the track's time, it is 4 off with a choice among 60 candidates and 9 without. The parts of such a track sound far apart, so "one piece" waits for Mikey's ears. The wiki has it: "Experiments/Do the shares of a mix sound true". Branch `lab/152-mixed-moods`. Listen: the eight tracks in `docs/notes/for-mikey.md`.
- balladfalls #134, item 152 phase 2 (Research, lab, 2026-12-25), docs only: can the parts of a mixed track sit closer together, with no ruler in the app? The measure was too strict: a track whose word never changes reads 0.85 to 0.88. Near ways from a fixed table bring the parts from 0.94 to 0.87 on unseen mixes, which is not clearly better by the rule written first. So there is no second page. Branch `lab/152-mixed-moods`.
- balladfalls #135, item 148's answers (2026-12-26), docs only: Mikey's ears chose the new recipes. In ten blind loops he said yes to five of five of the new kind, and to one of today's five. Item 149 builds it. His notes on the bass ("tinny", "a busted speaker") are a new clue for item 153. Nothing to listen for.
- balladfalls #137, item 152's answers (2026-12-26), docs only: in eight blind mixed tracks Mikey heard 10 of 11 words with shares of time, and 7 of 11 as today. The strongest word is still hard to name. Item 149 gets shares of time for weighted mixes. The listening page's code no longer loses a note that is typed while another card saves. Listen: "Find the blown speaker" in `docs/notes/for-mikey.md`.
- balladfalls #138, Hygiene (2026-12-26), docs only: item 142's note is deleted on Mikey's word, its wiki article is written. Nothing to listen for.
- balladfalls #147, item 153 done (2026-12-26), docs only: the "blown speaker" was a hair in Mikey's headphones. On earbuds the same clips have no distortion. The listening clips had played too loud, and #130 fixed that. His "a bit too much bass" is about the words happy, merry and peaceful, so it moves to item 149. No change to the sound. If a clip sounds broken, try a second pair of headphones first. Nothing to listen for.
- balladfalls #148, Bird's-eye (2026-12-26), docs only: item 149 is written, so a Build session can put the winning mood recipes in the core. Weighted mixes are now item 154, and the request fields that no item built are item 155. K6 is a new known issue: a loop with a sparse opening can play too loud. Listen: "Three mixed mood tracks" in `docs/notes/for-mikey.md`.
