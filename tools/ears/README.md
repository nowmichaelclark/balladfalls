# Ears tools

Measuring records and Ballad Falls renders the same way. Built by the ears
sessions; since 2026-11-26 Research sessions run them
(`.claude/skills/research/ears.md`). What they found, and each measure's limits,
are on the wiki's "Ballad Falls/What the ears found" and its subpages. Python needs
`pip install --break-system-packages librosa soundfile` and ffmpeg; the
renderer needs Playwright's Chromium. Run everything from a working folder
outside the repo, with `python3 -I` for anything that reads downloaded
audio.

| Script | What it does |
|---|---|
| `driftloom-ears.sh` | Mikey's side: unzips (nested too), makes 96 kbps Opus, cuts tracks over 5 minutes into 4-minute pieces, keeps every file under 5.5 MB for the Drive connector |
| `sweep.py` | Decodes saved Drive download results into `audio/<album>/` (one album per batch). Needs `EARS_RESULTS` |
| `sweep_rules.py` | The same, choosing the album by title rules (write new rules per pile) |
| `analyze.py` | The main measures: loudness, bands, stereo width, tails, onsets and pulse, chord changes, tuning, wobble, repetition, drift over 10 s and 60 s, arc, brightness sweep |
| `extra.py` | Finer energy bands (40–60 Hz, 60–120, ... 5k+) and pitch classes above the bass |
| `sections.py` | Floor drops (the low end out for 2 s or more while the rest plays) and full stops (the whole mix 30 dB down for 1 s or more) |
| `summarize.py`, `summarize2.py` | Per-album medians; batch two's tables in batch one's definitions |
| `spec.py` | A 60-second log-frequency spectrogram, for looking at by eye |
| `render.mjs`, `render2.mjs` | Retired with the page's engine and the JavaScript synth (queue item 97): they rendered loops through them in headless Chromium, with prototype switches from `sketches/`. Clips come from `../clips.mjs` now; the scripts below that read a `render2.mjs` index read its `index.json` the same way. |
| `../clips.mjs` | **Item 83:** clips from the core's own player (natively, no Chromium) with the levers a sketch or an A/B needs: a sketch block on the core (`core/sketch/`), any choice forced, a constant moved, a setting pinned, a window; WAV and Opus and an index of what each loop drew: `node tools/clips.mjs JOBS.json OUTDIR --opus`. The old JavaScript sketch path (`render2.mjs` and the patches) stays until phase 3 ends |
| `scan.mjs` | The corpus without rendering: per loop its profile, tempo, length, notes a second per layer, drums or not, voices, reverb space and chord changes, for picking busy and sparse loops (`node scan.mjs REPO > scan.json`) |
| `sketch_check.py` | What a sketch adds and takes, against the same loop without it: added level, its loudest and median 2 s window against the loop, bands, refused notes per voice (any voice that loses a note is listed), each layer's own level from the stems, cost |
| `low_guard.py` | **Ears 8:** the low-end guard and a sketch's level by ear, against the same loop without it: the 20-60 Hz and 60-120 Hz shares, the whole loop's loudness change, the part's own K-weighted loudness (render minus none) and its loudest 3 s, the 20-60 Hz level of the loudest 3 s, and the share of the part a phone can play (above 150 Hz): `python3 -I low_guard.py INDEX.json WAVDIR [OUT.json] [--from S]` |
| `kick_check.py` | **Ears 8:** from one track's stems (split.py's, or a render's stems split into drums.wav and bass.wav): `kick` gives each kick's note (the strongest 30-130 Hz line 40-160 ms after the onset) and its fall in dB/s; `duck` gives the bass stem's level against time since the kick, averaged over every kick (a duck, or a bass playing between kicks); `swell` gives bass-note rise times. Written to check card numbers the tools flag (pitch under 60 Hz, pumping that reads 70% of the truth or locks on the wrong period) |
| `warmth.py` | How warm a stab is, the same way on a record and a sketch: centroid, 2–4 kHz and 1–2 kHz against 250 Hz–1 kHz, attack rise time |
| `seq_clips.py` | Clips from a list of segments (any files, any start and length), each matched to -18 LUFS, with timestamps |
| `clips.py` | Before/after clips from a `render2.mjs` index (tags `<sound>-before`, `<sound>-after`): loudness-matched MP3s and what moved (bands, added level, refused notes) |
| `space_jobs.py` | Draws each loop's space recipe from its seed and writes `render2.mjs` jobs. Round 1: room, placed, drifting, wide, widedrift. Round 2 (Ears 4, needs a `scan.mjs` file instead of `{index: seed}`): wide2 and drift2, scaled by how busy and how wet the loop is |
| `stereo_guard.py` | The stereo guards against the mono render: fold loudness and tone, side/mid (whole, above 200 Hz, below 120 Hz), correlation, balance, cost; Ears 4 added bounce (how fast the image jumps) and slow drift (how far balance and width travel over 4 s windows) |
| `scale_side.py` | A recipe's width turned up or down offline: every stereo move in the sketch is linear in its width settings, so scaling a render's side by K is the same as scaling them all by K (run before the ceiling) |
| `blend_side.py` | Two space recipes blended offline: one render's mid and a weighted sum of both renders' sides (exact, as every recipe keeps the mono mix as its mid) |
| `width_ceiling.py` | The width ceiling, offline: turns the side down where it rises above a target against the mid; the fold is unchanged. `auto` takes each recipe's own target |
| `stereo_clips.py` | Mono, room, wide and wide + drifting of one loop in one loudness-matched clip (any order of tags with lengths, and a start offset) |
| `album.py` | **Ears 3:** runs the album-card pipeline end to end (stages `pick,split,events,techniques,theory,space,check,card`), cached in `WORKDIR/<album>/`, and writes `card.md`: `python3 -I album.py ALBUM_DIR WORKDIR [--stages a,b] [--only TRACK] [--workers 2] [--no-vocals] [--device cpu|cuda]`. Run it in the background (`nohup`) and poll; the split stage is the slow one |
| `pick.py` | Track picking from `analyze.py`'s mix numbers (**Ears 6b:** a track with the same length, loudness and tone as an earlier one on the album is listed under `duplicates` and left out of the deep pass): the most typical track plus the 3 least like the rest (every track for an EP of 6 or fewer) |
| `split.py` | Demucs htdemucs on CPU into drums, bass, other, vocals (`split.json` records the mode and time); if Demucs fails (its weights were blocked in the Ears 6 workspace) it tries the four MDX-Net `kuielab_a` models (ONNX, run through `audio-separator`, files in `$MDX_DIR` or `/tmp`; about 2.3 to 2.8 times the audio length), and only then the harmonic/percussive plus band split, with no vocals. `--device cpu\|cuda` picks the Demucs device (default `cpu`); `--mode auto\|demucs\|mdx\|hpss` forces one; `split.json` says which ran. **Ears 10:** a track over 11 minutes goes through Demucs in 10-minute pieces that overlap by 10 s, crossfaded linearly (Demucs holds a whole track's four stems in memory: by an estimate from its buffers a 28.6-minute track would need about 5 GB; and the picker's run was OOM-killed once on Mikey's computer); `split.json`'s `note` says how many pieces. On a 70 s test, the stitched stems differ from a one-piece run by no more than two one-piece runs differ from each other (Demucs is not repeatable run to run: -10 to -23 dB of difference per stem, from its random shift) MDX-Net is weaker: the drums stem swallows the sub, the bass stem is thin or empty where kick and bass share it, and the vocals stem on an instrumental is hat and pad bleed |
| `events.py` | Note events per stem, grouped into instrument candidates: register, attack, decay, brightness, harmonicity, vibrato, detune, level against the mix, left-right position, timestamps of the clearest examples |
| `techniques.py` | Sections, stem entries and exits, brightness sweeps, echo times, pumping locked to the kick, tape wobble and speed, stereo movement, floor drops (from stems) |
| `theory.py` | Tempo and bar length, swing, cross-rhythm, key and mode, chords (changes, settled chords, on-beat share), bass behavior, top line, repetition and form **Ears 12b:** `colors()` beside `chords()` (written to `theory.json` as `colors`): over each settled chord segment (1.5 s or more; maj, min, 7, maj7, min7, sus2, sus4), which tones past the chord's own are present (a 9, 11 or 13; over a triad a 9 is an add9 and a 13 is the 6) and held: a tone counts in a frame at half the mean level of the chord's other tones (the root is left out: the bass and every harmonic stack on it) or more, and is reported when that holds in 60% of the segment's frames, with its median strength (1.0 = as loud as the other chord tones). `share_with_a_color` is the chord time with one or two of the three held (a voicing), `share_all_three` the time with all three (a wash or a dense scale pad: read it as a texture), `by_color_share` and `by_chord` the detail. **No chord template and no label moved** (the old cal_theory rows are identical). Calibrated in `cal_theory.py` (`colors`, 13 graded rows of 13, 3 limit rows): no false colors on plain triads and sevenths (20 chords dry, 20 with a 1.5 s reverb, 20 with 10 harmonics), add9, maj9, m9, m11 and a dominant 13 found at all 4 roots dry, and at 3 or 4 of 4 with a 1.5 s reverb (a dominant 13 in reverb 2 of 4: a limit row), a 12-note cluster shows all three. **Limits:** a 6 or 6/9 chord has the notes of a minor seventh on the sixth, so it is labelled that and its colors are lost; on dense music the labels are a guess, and on a diatonic pad the other notes of the scale show as colors; untested on real music. |
| `space.py` | Width, correlation, pan and mono loss by band and by stem, and width over time |
| `card.py` | Drafts the album card (hook, sounds, techniques, theory, space, vibes, wholesome take, For later) from the JSON; judgment lines are marked **[JUDGMENT]** |
| `check_stems.py` | **Ears 5:** spot checks on one track's stems before its card is written: each stem's share of the power (empty bass stem, no beat), band shares per stem, the strongest 20–200 Hz lines (subharmonic misreads), the drum-onset grid (tempo octave), and runs where the low end of all stems summed is 15 dB down (floor drops the stems-only count misses): `python3 -I check_stems.py WORKDIR/<album>/stems/<track> [--drop-db 15]`. **Ears 6b:** `album.py` now runs it as stage `check` (`stem_check.json` per track) and `card.py` puts the void flags and the meter-tool-against-drum-grid tempo note at the top of the card; `check_stems.report()` is the function behind it |
| `longform.py` | **Ears 10:** how a long piece moves, from the mix in 10 s windows: level and brightness swells (smoothed over 60 s; count, spacing, depth, autocorrelation period), sections at the minute scale (a novelty curve, boundaries 60 s apart or more), returns (a window as close to one at least 120 s earlier as neighboring windows are to each other), travel from the opening, how often the strongest pitch class changes, width and change rate (spectral flux) over time, and a one-line-a-minute timeline: `python3 -P longform.py AUDIO OUT.json`. `--selftest` (about 2 minutes) reads a 120 s level swell as 120 s, a 240 s filter swing as 240 s, and an A-B-A form's boundaries exactly (180 and 360 s); not calibrated beyond that |
| `twins.py` | **Ears 6b:** probable twin tracks across albums (length within 3 s, loudness within 0.6 LU, tone alike) from the picker rows in a workdir and, with `--csv tools/ears/data.csv --artist Aphex`, from earlier piles: `python3 -I twins.py WORKDIR [--csv FILE] [--artist TEXT]` |
| `synth.py` | **Item 135:** one row for each deep-pass track over many albums, for a synthesis: tempo, chords, echoes, pumping, width and the rest from the card tools' JSON. It leaves out the numbers that `check_stems.py` calls void: `python3 -P synth.py OUT.json WORKDIR...` |
| `leads.py` | **Item 135:** checks a lead on the stems before a sketch is built on a card's number: `open` (chords with no third at all), `rise` (bass notes that swell), `pulse` (a chord layer that pulses in time), `echo` (drum echoes that are only the beat), and `held` (**item 135b:** one high note held while the chords change). `held` does not say if the note is held or struck again. `rise`, `pulse` and `held` read a render's WAV too. `--middle 150` and `--part K/N` make a first look take about a minute. On the 19 moose albums, 47 tracks have chords labelled open for 30% of the time or more, and only 16 of them have no third for 25% or more. About 12 minutes a run for 90 tracks |
| `breathe.py` | **Item 145a:** finds a tempo that leans in and relaxes, from whole mixes (no stems needed). The low and the high half of the sound must drift together. `python3 -P breathe.py [--part K/N] FOLDER...`; `--selftest` reads a 4% lean as 3.2% and a steady beat as 0. It makes no claim on music in free time. 249 tracks took 96 s in four parts |
| `cardlib.py`, `calsig.py` | Shared helpers; the test-signal makers |
| `calibrate.py`, `cal_*.py` | Calibration: test signals with known answers through every card tool; `python3 -I calibrate.py [--out FILE]` (about 80 s). Rows with tolerance `"limit"` are reported, not graded |

**`python3 -P` instead of `-I` (Ears 7):** `-I` also hides the user site-packages, which is where `pip install --break-system-packages` puts numpy, torch and demucs on a machine without root, so every script died on `import numpy`. `-P` keeps the same protection that matters here (no current-folder or script-folder entry on `sys.path`, so a planted `json.py` next to downloaded audio is not imported) and still sees installed packages. Use `-I` where the packages are system-wide; use `-P` where they are in `~/.local`. If pip fails with a disk quota error, set `TMPDIR` to a folder on the home disk (`/tmp` was a small tmpfs).

Card tools need `pip install --break-system-packages demucs scipy` too (Demucs is about 1 GB and fetches its weights on first run). If the Demucs weights are blocked, install `audio-separator onnxruntime audioread` instead and download the four models `kuielab_a_{drums,bass,other,vocals}.onnx` from `https://github.com/TRvlvr/model_repo/releases/download/all_public_uvr_models/` into `/tmp` (or `$MDX_DIR`); `split.py` picks them up on its own. **Item 131 (moose, 2026-12-19):** one album (*Sowiesoso*, 7 tracks, 37 min of audio) took 49 min 56 s with Demucs on the CPU (`--device cpu`, the default) and 19 min 50 s with Demucs on the GPU (`--device cuda`, GTX 1650; Demucs 3 min 11 s against 25 min 26 s). The GPU works. A pile of 10 albums is about 8.3 h on the CPU and 3.3 h on the GPU; a 2.5-hour session fits 3 albums on the CPU or 6 on the GPU. Peak RAM of the album process is 3.6 to 3.7 GB; run one album at a time. A track over 26 minutes is cut to its middle 25 minutes (`pick.py`, `MAX_TRACK_S`) because a 71-minute track filled 12 GB of swap. **Item 132 (2026-12-20):** six albums in a row on the GPU took 10 to 32 minutes each (BCD 13.6, Geogaddi 14.0, On Land 29.4, Narkopop 32.1, Musik von Harmonia 31.5, Inter-Dimensional Music 10.1; 2 h 14 min in all). Peak RAM of an album process 3.3 to 5.1 GB; swap in use reached 3.8 GB during Narkopop. A long chain needs a guard on `free -m` between albums. **Item 134 (2026-12-21):** *Private Parts* (2 long tracks, one of 22 min) took 37 min on the GPU after a failed first run; *Cupid's Head* (6 tracks) 49 min 44 s, peak RAM 4.3 to 5.3 GB. Albums with long tracks or many tracks run far above item 132's 10 to 32 minutes. `check_stems.py` used numpy's float64 `rfft` on a whole 22-minute stem and swapped 10 GB for 20 minutes; it now uses scipy's float32 FFT above 20 million samples (2.3 GB, 96 s). Thermal-guard cap stayed 70 to 80%, CPU peak 87C, GPU peak 81C. **Item 134, pile D (2026-12-21):** *Orbus Terrarum* (7 tracks of about 7.5 min, deep pass on all 7) took 89 min, *Yililok* (5 tracks, one of 19 min) 72 min, both on the GPU; peak RAM of the album process 4.4 to 4.6 GB, swap stayed under 2.8 GB; cap 70 to 80%, CPU peak 88C, GPU peak 82C. Albums with 5 to 7 long tracks all in the deep pass cost 70 to 90 min, so plan about 1 album a session for those. Older figure: one album takes about 40 minutes of machine time on 2 CPU cores (28 to 43 over five albums), about 1.6 seconds per second of deep-pass audio plus 25 s per track in the album, mostly Demucs; see the wiki's "Measuring a record".

Definitions the reports use: medians per file; "steady beat" means pulse
0.6 or more for records, drums on for Driftloom; drift ratio is the median
of drift60/drift10 per file. The measurements for batches one and two are
in the repo as `tools/ears/data.csv`.

A shell command stops after 10 minutes: run long render batches in the
background (`nohup ... &`) and poll.

Calibration and limits (Ears 1): the wobble measure read a 5-cent wow as 3.3 and a
12-cent wow as 8.0. The chord counter undercounts fast changes (it read
Driftloom as 17 a minute against the generator's 29). Single-file tuning
readings within about ±8 cents are noise. Renders of the same loop differ
from run to run at about -79 dB (the wobble's LFOs).

`sketches/` holds offline sketches used only to render clips, as patches
against `main` at the commit named inside. Apply one to a local copy, never
to the app: `space-sketch.patch` (Ears 2) adds the stereo space recipes
behind `globalThis.SPACE` (see `render2.mjs`). `ears4-sketch.patch`
(Ears 4, against `a23153d`) holds everything Ears 4 rendered: the space
sketch with round 2's breath and drifting light kit and round 3's
allpass reverb side (`verbSmooth`), and the dub stab, organ, wash and long
chords behind `globalThis.PROTO` (`dubStab`, `organ`, `wash`,
`longChords`: `'on'` for round 4, `'r3'`, `'r2'` or `'r1'` for the earlier rounds
where they differ, or a kind to force one draw, such as `dubStab: 'busy'`
or `longChords: 'whole'`; `organDrive`, `washRel`, `stabLevel` override
one value). The approved organ is `organVariant: 'chapelOrgan'`
(round 7's mix; `organMix` reweights it). `ears8-sketch.patch` (Ears 8,
applied on top of `ears4-sketch.patch`) holds the first synthesis's
candidates behind `globalThis.PROTO`: `tunedKick`, `subDuck`, `lateFloor`,
`padSweep`, `echoTime`, `pedalBass` and `floorDrop` (Ears 1's approved
recipe as `'on'`, the new shapes as `'plus'` or by name); its header lists
every switch. With it, `render2.mjs`'s index has an `ears8` list (what each
load drew, and every floor drop's pass, time and shape) and `meta.e8pedal`.

`ears19/` (Ears 135) has the third synthesis's three sketches on the core: openFifths, swellBass and chordPulse. Its README tells how to build them in a copy of the repo. `ears135b/` has batch two's one sketch, highPedal. `ears145a/` has the one from piles 14 and 15, breathTempo.

Render cost: two renders at once on a two-core workspace take about
1–4 s per second of audio; the densest loops (cinder #16) about 4 s. Keep
150 s renders to loops that need them.

**Memory (Ears 8):** a 90 s render with `stems` holds about 175 MB of float
audio, passed through the page as a base64 string, so each render process
peaks near 1 GB. On Mikey's computer (7.6 GB) eight at once ran out of memory
(the kernel killed a Chromium); three at a time with stems, or two alongside
other work, is safe. Turn stems on only for the pairs whose per-layer levels
you need. Playwright installs fine into a local folder (`npm install
playwright@1.48.2` there, then `npx playwright install chromium`;
`PLAYWRIGHT_ROOT=<folder>/node_modules`).
