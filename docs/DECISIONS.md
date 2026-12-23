# What Mikey has decided

Decisions that still bind work today: one short line each, by topic. The date
leads the line. "by 2026-10-16" means the decision was recorded here by that
day and its own date was never written down. Every other date is Mikey's.

The reasons and the history are in the wiki, `Ballad Falls/Why it was decided`
and its subpages. They also hold a line for each decision that no longer
binds (replaced, done, or before 1.0 only).

**How this file is kept.** Bird's-eye adds each new decision as one short
dated line under its topic, after Mikey agrees. Reasons go in the wiki, not
here. When a decision is replaced or done, Bird's-eye takes the line out and
adds one line to the wiki. The size limit (24 KB) is checked in CI.

## The music

- 2026-12-23 -- **swellBass merges with one long piece past the step limit, and a slower start is still the same note** (item 137, #108). Corpus 20261009 #10 as an arc of 64 bars steps 2.14 LU (limit 2, before 1.97, the sketch 2.20). Claude recommended to merge it as it is, and to teach the check that a bass note's rise is not a changed note, so item 130's margin applies. Mikey: "yes, in agreement with you".
- 2026-12-21 -- **Open chords and the swelling bass go in, beside today's sound** (items 136 and 137): "I like it both ways." 15% of the loops that may have each, at first. openFifths: toward peaceful, meditative, misty, dreamy, spacious, glacial, still, serene; away jazzy, joyful, heartwarming. swellBass: toward dreamy, floating, restful; away bouncy, groovy, plucky.
- 2026-12-21 -- **The pulsing chords and the high held note stay out** (items 135 and 135b, `chordPulse` and `highPedal`). The pulse made most loops "too busy or muddy"; the note "takes too much of the center stage".
- 2026-12-17 -- **The hole guard hears what the engine plays** (v241): "Yes, let's fix this in the correct way". `Heard::under` ends a note where its voice starts to fade (`RELEASES`) and counts the bass lift. 39 of 34,200 corpus joins move. Mikey heard the clips on 2026-12-19: fine.
- 2026-12-06 -- **The FM voice's attack is "round"** (item 128, clip B): "I like round for the FM attack". The same exponential rise, to half the peak, then a parabola flat at the peak (`core/src/blocks/fm.rs`). The other shapes stay on the branch `lab/128-fm-attack`.
- 2026-12-06 -- **The low end stays as it plays now: no master low shelf** (item 127, Mix 2). Mikey heard no clear change at any depth: "It's hard for me to hear much of any difference at all for Mix 2, the low shelf."
- 2026-12-06 -- **The mid reverb stays as shipped in v238** (item 129): "for Mix 4, the reverb, B is fine". B is the comb lowpass with no peak; the denser form with four allpasses (C) is not built. It stays on the branch `claude/129-full-form` (commit 317958d).
- 2026-12-06 -- **The chords' dip under the bass stays at 3.5 dB; 4 dB is not shipped** (items 126 and 126b, Mix 3). Mikey heard the clips as now, 3.5 dB and 4 dB: "for Mix 3, the chords under the bass, they pretty much all sound same to me". So item 130's margin is not used for 4 dB.
- 2026-11-23 -- **"Any bars" is sometimes a long piece:** with nothing picked, about 1 new loop in 10 is a long piece (64 to 512 bars) with a journey drawn for it (item 117).
- 2026-11-17 -- **Batch 6 stays; twang is soft only.** Each sound's share is tuned vibe by vibe later (`docs/inbox.md`).
- 2026-11-17 -- **84b's chords nearer the tune stay.** The 88 loops that sit more than an octave under the tune may stay so: "Having differing kinds of music is okay."
- 2026-11-17 -- **How many changes a loop gets, way A** (batch 6 in).
- 2026-11-17 -- **Twang picks come a beat apart,** low and slow. Back to together is `[setting twang] spread = 0` (v175, #402).
- 2026-11-14 -- **The long pieces stay as composed:** every first pick in `data/longform.txt` stands.
- 2026-11-14 -- **The arc's build stays conservative** (about 1.5 to 2 LU). A stronger one only if he asks, after 1.0.
- 2026-11-14 -- **The joins, the wander's pace and the endings stay:** a development's half-beat breaths too (moan-teil's look-back), one wander move every few minutes, the landings and the breaths between movements.
- 2026-11-14 -- **slowOpening under an arc stays:** an arc does not shorten batch 6's slow opening.
- 2026-11-12 -- **A long piece's movements differ in kind:** a repeating cycle (a full arc, a gentle one, a short light one, and in long pieces a wander interlude), each with its own length. The first and last are full arcs.
- 2026-11-11 -- **The melody twang waits.** The tune played by the twang voice is for after 1.0 (`docs/inbox.md`).
- 2026-11-08 -- **Music that computers make well, not copies of real music.** An instrument that recalls a real one is a synth in spirit, not an imitation. Ears findings never copy a record's tune, chords or sound.
- 2026-10-29 -- **The sound batch of Session 26 stays:** bass +3 dB where a kick plays, today's level where none does; lateFloor's second arrival is not fixed (item 76c, 76d).
- 2026-10-20 -- **The best sound wins, not how it used to be.** Today's behavior is a reference, not a thing to protect. Level changes go to his ears level-matched or labeled.
- 2026-10-09 -- **New instruments are welcome:** build the ears-approved sounds in the core one at a time; wholesome, comforting inspiration only.
- 2026-09-27 -- **No playhead fade** (gone for speed).
- by 2026-10-16 -- **The balance is right.** Meandering, ambient loops beside tuneful ones. The balance lock (`stats.mjs --check`) guards it; a deliberate change re-baselines and says so.
- by 2026-10-16 -- Whimsy in the Ocarina of Time sense, sometimes: catchy, childlike, hummable. Also Wind Waker and Spirit Tracks.
- by 2026-10-16 -- **The north star for tone: pleasant.** Nothing that would bother people in a coffee shop. Harsh, buzzy or toy-like timbres fail at any level.
- by 2026-10-16 -- **Moods stay wholesome,** never negative or depressing (`docs/MOODS.md`).
- by 2026-10-16 -- **Dynamic but sensible:** quiet loops are wanted, but the listener should not need the volume knob. Since 2026-11-30 the one loudness standard sets the level (under Share codes, requests and exports). Each loop gets one fixed trim, never a gain that rides the music, and a true-peak limiter takes 3 dB at most (item 124).
- by 2026-10-16 -- **One behavior for everybody:** no user-facing modes, toggles or sliders to scroll through.
- by 2026-10-16 -- **Loops with fewer layers are wanted variety,** even drums over a texture alone.
- by 2026-10-16 -- **About twice the variety of September 2026:** some loops wider and deeper, very simple ones still possible at any length.
- by 2026-10-16 -- **The choir is a rarity** (about 1 loop in 30).
- by 2026-10-16 -- Retro, strange and occasionally wrong is fine if it opens things up.
- by 2026-10-16 -- **6/8:** chords move on the dotted beats and hold; figures between the beats are welcome; an entry on a weak eighth tied over the beat is not. The rhythm section keeps its cross-rhythm.
- by 2026-10-16 -- **Cinder's added F over the E chord stays; wayfare's minor v stays.**
- by 2026-10-16 -- **Composition depth:** some loops develop, simple ones stay. The share is a knob to tune by ear.

## The words and vibes

- 2026-10-29 -- **The vibes number 88** (twenty joined, four left). Recipes: `docs/VIBES.md`.
- 2026-10-26 -- **Glacial is a vibe:** very slow and vast, an arc of 5 to 8 minutes (8 to 12 beside another glacial-adjacent vibe).
- 2026-10-11 -- **Vibes in the app:** a Vibes key on Now Playing; pick any number; each new loop leans toward up to five, one alone at 50% or more. A Painter may refine the look.
- 2026-10-11 -- **Word albums:** one word at a time, "Is this playlist heartwarming? Which songs are not?", with a couple of loops mixed in that should not fit.
- 2026-10-11 -- **Reflective may be neutral. Cinder and shatter may take a bright mode** when a word calls for one.
- 2026-09-28 -- **Mood words are his own** (`docs/MOODS.md`). Near-synonyms may differ ("a happy song isn't the same as a merry song").
- 2026-09-27 -- **A label is one to five words,** mostly two or three of different kinds. Words steer generation inside a profile's character.
- by 2026-10-16 -- **No pair of words is forbidden:** words that pull apart find their in-between.
- by 2026-10-16 -- **Percentages stay only if honest:** measured from the rendered loop.
- by 2026-10-16 -- **Ten dials, five maps, loops as clouds;** word regions are fitted from his rankings (`docs/MOODS.md`).
- by 2026-10-16 -- **Listening tests never ask him to describe tracks freely.** Use ranking and picking.
- by 2026-10-16 -- The old branches stay: he likes looking back on them.

## The engine and stereo

- 2026-10-15 -- **Stereo across the board, with a mono switch** (a settings exception he chose). Mono is its own render, with the balance he approved (`docs/CORE.md`, promise 9).
- 2026-10-10 -- **Ballad Falls has its own Rust audio engine; copying Chromium is not the goal.** Judge changes by measurement (level, cost, tone, determinism, phone performance) and by his ears. The balance lock and the refusal checks still hold. Sounds he already likes go to blind A/Bs.

## The core: aims and design

- 2026-10-13 -- **Bit-identical everywhere:** the same code makes the same samples on every device. The core carries its own math.
- 2026-10-13 -- **The building blocks are open to change:** developers, AI agents and Mikey can add or change blocks easily. **The charter's targets stand;** the brain proposes changes as measurements come in.
- 2026-10-12 -- **The number one priority is an excellent, beautifully made core:** "Shoot for the moon." Good enough to put in any game engine, mod, OS or device.
- 2026-10-12 -- **Hand-written Rust building blocks and instruments as small data recipes,** like a synth's presets. A code says what it needs and degrades clearly.
- 2026-10-12 -- **The core makes change easy.** Vibes, profiles and voices stay easy to change, as data where possible.
- 2026-10-12 -- **The website never glitches from screen work:** notes are decided and played away from the page's main thread.

## Share codes, requests and exports

- 2026-12-01 -- **Exports play at -14 LUFS** (Mikey: "Yes, -14 for exports"), true peak -1.0 dBTP at most, from the export's first pass (one exact trim a file). They have a limiter budget of their own (`data/loudness.txt`, `[loudness export]`). At -14 the sharpest peaks of the punchiest loops lose up to about 5 dB, and the long-term dynamics stay; at -17.5, uploads played about 3.5 dB under other content on YouTube and Spotify. Live playback stays at the level that 124b set. So an export is about 3.5 dB louder than the app plays it, with more peak limiting (item 124c).
- 2026-12-01 -- **In an export, when loudness and dynamics conflict, dynamics win** (Mikey): the export's limiter budget is the largest that keeps 95% of the corpus within 0.5 LU of its live loudness range (2 dB), not a budget per loop (a per-loop search costs export time). Loops that need more land under -14 (item 124c).
- 2026-12-01 -- **For live playback, the loudness target is the loudest at which the limiter's checks hold,** not a fixed -14 LUFS: the limiter takes 3 dB at most, and on the median loop it takes nothing for 95% of the time or more. Measured: -17.5 LUFS (at -17 the median loop on Lite was limited most of the time; on 100 loops at full quality -17 held, and on 20 Lite loops -17.5). The ceiling (-1.0 dBTP) and the budget (3 dB) stay. At -14 the limiter worked on the peaks of three loops in four (item 124b).
- 2026-12-01 -- **A loop the 3 dB budget holds back gets a 2 dB budget** (the conductor chose it for Mikey, under his rule to decide by measurement): at -17 LUFS with 3 dB, the limiter worked on the three peakiest loops of 100 most of the time and narrowed their loudness range past the 0.5 LU check (le-ra -0.54, noar-te -0.53, broan-bro -0.84 LU against `main`). They play about 1 dB lower, and the check holds (item 124b).
- 2026-12-01 -- **The openings stay as they are:** a loop that opens quieter (a late floor, a sparse start) keeps its build. The trim must not make a loop's first 10 seconds quieter against its level than on `main`; it does not lift them (item 124b).
- 2026-12-01 -- **No listening album for the loudness work:** Claude tests and decides by measurement (item 124b).
- 2026-11-30 -- **One loudness standard:** every loop at one level (live and exported each at its own: the lines of 2026-12-01), with a true peak of -1 dBTP at most. One fixed trim per loop, never a gain that rides the music. The limiter takes 3 dB at most. Exports are 48 kHz, 24-bit, with WAV as a choice (item 124).
- 2026-11-30 -- **The loudness work needs no ear test:** Claude checks it by measurement (item 124).

- 2026-11-23 -- **An album exports whole, as the listener chooses:** one zip, or a file a track. Each file is tagged (title, album, track number and total, code, cover) (item 121).
- 2026-11-23 -- **A seed album can be saved:** a key on its sheet puts it in the Library (item 121).
- 2026-11-22 -- **Old codes keep their draws:** the app keeps a code's version before any member joins `data/codes.txt` (`docs/notes/105e-page.md`, #450).
- 2026-11-22 -- **The track's fades stay:** 3 s in, 8 s out (item 111).
- 2026-11-18 -- **One code version a release:** a code made between releases may move when another addition joins before the release (session 24c).
- 2026-11-18 -- **An album's code carries how each track plays,** track lengths included (session 24b).
- 2026-11-18 -- **The long pieces' screen words are approved; "arc" stays.** Item 113 changed some words in part (2026-11-22).
- 2026-11-17 -- **A renamed loop's name travels with its code, in any language,** loops and albums both. All characters and emoji are allowed. Renaming is limited to what can be shared (#425). This is the one exception to the ASCII line below.
- 2026-11-17 -- **The export sheet's words stand** (`WORDS` in `js/export.js`) and show no app name. A loop with no name saves as `Ballad Falls.flac`.
- 2026-11-17 -- **An export's ending rings out until quiet,** at most 12 s, the last 2 s faded (`TAIL_MAX`, `FADE` in `js/export-render.js`).
- 2026-11-17 -- **Short codes over sounding the same forever:** "It's okay for the song attached to a code to change; especially when it's an improvement." Add nothing to a code only to keep an old sound.
- 2026-10-13 -- **Exports are safe first:** never crash or break anything on the user's end, whatever the hardware. Fast only where safe. The format is chosen per export, the speed comes from the "Lite" setting, so no new setting.
- 2026-10-13 -- **Next picks follow `design/next-picks.md`** (it wins over the renders): in an album, leave it to see the picks; the key reads "vibe"; each picker has its own any key; Endless is one ∞ key.
- 2026-10-13 -- **Requests:** listeners choose more for the next loop (bars, tempo, rhythm, scale) beside the vibes, as picks, not settings. Developers ask the same way. Each choice is pinned, ranged or left to chance (charter promise 11).
- 2026-10-13 -- **Longer loops:** no cap in the core; the app's picker goes to 32,768 bars plus Endless.
- 2026-10-12 -- **Shorter share codes, with no online server for albums:** codes carry everything.
- 2026-10-12 -- **Codes are plain ASCII only,** the 64 link-safe characters (`A-Z a-z 0-9 - _`), 6 bits each. They never need reading aloud, but must show on almost any device of the last 30 years. The same rule holds for everything the core emits.

## Platforms and games

- 2026-11-22 -- **The APK is signed with his own key,** with reproducible builds on F-Droid.
- 2026-11-22 -- **At 400% zoom the page may scroll.**
- 2026-11-22 -- **Plain lines:** "Please refresh." when the core's module never arrives; "This browser is too slow." when a browser is too slow even on Lite; one plain line when a browser cannot run the core at all (2026-11-07). No other workaround, cushion or lower tier is asked of the listener (2026-11-10).
- 2026-11-18 -- **Android's Now Playing shows the loop's cover,** not the app's icon (session 28).
- 2026-11-03 -- **The bars picker sets how many bars a loop is,** not when it ends. The track length sets where it ends (item 88b, 111).
- 2026-11-03 -- **The automatic Lite switch stays:** its fade and the loop from its top are fine.
- 2026-11-02 -- **The app may choose Lite by itself on slow devices,** and the listener can switch it back (item 87b). His older Lenovo tablet is about the lowest he expects to support.
- 2026-11-02 -- **The Moto G Power at full is accepted** (brain's call): 27.9% of the deadline at worst. Promise 1's proposed measure at full is 30%, Lite 25% (`docs/CORE.md`).
- 2026-11-01 -- **A theme keeps its rest:** a friend's loop with no melody bends into loops with no melody (item 85f).
- 2026-11-01 -- **Broken Friends updates to the new core later.** No repin is scheduled (`docs/notes/82-for-broken-friends.md`).
- 2026-10-24 -- **Broken Friends is the one game that proves the core,** and takes phase 4 (`docs/CORE.md`, promise 10).
- 2026-10-12 -- **Platforms, each its own phase:** the Android app on F-Droid; later Google Play; an itch.io desktop release. **No iOS app for now,** but the core must make iOS and macOS easy.
- by 2026-10-16 -- **Games:** chill ones (Animal Crossing, point-and-click, turn-based) where music follows time of day, weather, place, season, turn. Not action.

## How the project runs

- 2026-12-06 -- **A tone change is judged against main, with a margin** ("going with your recommendation", then "Yes, add the margin"): a tone change may widen the long pieces' step by up to 0.3 LU over main's own value for that piece; a change to the notes keeps the fixed limits. `tools/longform-margin.mjs` applies it (item 130).
- 2026-12-01 -- **The lessons of the first long `/cycle start` run** (Mikey passed them on to apply): the conductor starts every session of a run on Mikey's own turn, because the app refuses a start on any other turn; the later sessions wait for its "go". It carries out Mikey's exceptions to the merge policy itself, with a PR comment. A red job is re-run once at most, for a named cause. `tools/sw-files.mjs` holds `sw.js`'s list. Same in Broken Friends (R27 and its skills).
- 2026-12-01 -- **Sessions do not stop on safe prompts:** `.claude/settings.json` allows the repo's checks and tests, the preview server, read-only git and gh, commit, push and opening a PR. A merge and a force push still ask. The `/cycle start` conductor tells him at once when a session shows no activity for about 15 minutes, because it probably waits on a prompt. Same in Broken Friends (R32).
- 2026-12-01 -- **A check that does not apply does not hold a merge** (first said 2026-11-30): when CI was green on an earlier commit and the commits since then change only docs, the session merges now and says why in the PR. A code change still waits for its checks. A last commit that only adds the `docs/DONE.md` line needs no CI rerun when the commit before it, with the same code, passed every check (Mikey: "Merge now", PR #50). The session checks it with `gh api repos/<owner>/<repo>/compare/<green>...<head>`, which must list only docs files.
- 2026-11-30 -- **The queue has Broken Friends' shape:** "Phase", "Next session", "Waits on Mikey", then the work. It holds only the work: the rules moved to `.claude/skills/build/rules.md`, the merge policy to `.claude/skills/finish/merge-policy.md`. Both projects keep their own file names and numbers.
- 2026-11-30 -- **`/cycle start` keeps going** (or "continue the queue"): it runs until he stops it. When a session ends, it starts the next safe one. Two sessions run at once when one is heavy (Build, Fix, Tune, Paint, a research lab), three when all are light. **Sessions make skills:** a session writes or updates a skill when it follows the same procedure the second time.
- 2026-11-29 -- **Up to three sessions at once,** when `/cycle start` starts them: at most one code session (Build, Fix, Tune), Research and Hygiene beside it, Bird's-eye alone. Otherwise one session at a time, as in Broken Friends (R27).
- 2026-11-26 -- **The repo was slimmed after 1.0 with Broken Friends' habits:** the finished docs out (`docs/archived.txt`), the queue's status table, the briefs, the inbox and the toolbox (balladfalls #9 to #11).
- 2026-12-19 -- **The ears run on moose, not in the cloud:** "the listening sessions I don't want to do in the cloud, I want to do locally". The albums come from a local folder, not through the Drive connector. Piles 10 to 12 go first (items 131 to 135).
- 2026-11-26 -- **Ears folds into Research:** a Research session measures his records with `tools/ears/` and writes the findings in the wiki.
- 2026-11-26 -- **No baked design spec is kept.** `design/test-kit/bake.mjs` makes one when a Painter session needs it.
- 2026-11-26 -- **DONE and ALBUMS start fresh at 1.0.**
- 2026-11-26 -- **No listening gate:** work goes on while albums wait for him.
- 2026-11-26 -- **The history is rewritten to make clones smaller,** once F-Droid lists 1.0 (queue item H1).
- 2026-11-25 -- **The nightly stays nightly.** Nothing over about 30 minutes holds a merge: not the nightly's renders, not the export workflow's `long` job. A red nightly is fixed by the next session that sees it.
- 2026-11-25 -- **Codes are frozen at 1.0** (session 31). Version 2 is 1.0's (`released = 2`). `test/frozen-codes.test.mjs` fails if any frozen code in `core/golden/frozen-codes.txt` decodes differently.
- 2026-11-25 -- **The release key is his own,** made on his computer, now in the repository's secrets so the release workflow signs each release. SHA-256 `76cb75b5f0256bf8903ee4eef2627fe5cfece78e5b2f13911064b24c672c91b2` (for the recipe's `--signed-by`). The release id is `com.balladfalls.app`; test builds keep the working id.
- 2026-11-25 -- **The new name's setup:** repository `nowmichaelclark/balladfalls`, Worker `balladfalls` with balladfalls.com. The old address's Worker (`old-address/`) is deployed on launch day by his steps in `docs/notes/for-mikey.md`. The Moto's ten minutes with the screen off wait until after 1.0.
- 2026-11-24 -- **The brain oversees; Mikey sees the icon only.** A check only his phone can make is a line in `docs/notes/for-mikey.md`, not a wait.
- 2026-11-24 -- **The playhead is the bead:** design B (a filled dot a size up, a thin gap ring, a soft shadow), no sparkle, "B3 diffused" (#468). The icon is round 20's c (#465).
- 2026-11-23 -- **Letter keys, with a switch in Advanced to turn them off** (item 122). Keys as music players have them (Space, arrows, L for Layers). Intuitive over accessible where the two pull apart. It supersedes "no bare letters" (2026-11-22).
- 2026-11-23 -- **The icon is a drawn SVG, not a painting,** in the app's colors and mood (item 120).
- 2026-11-22 -- **Fewer words, his rule:** "Usually I'm going to lean towards removing words and explainer text when just one word or a symbol will do." It covers popups too; ask if unsure (#449).
- 2026-11-22 -- **Item 113's words are his picks:** symbols (a die, ∞, +, arrows); "bar 812/3,072 · peak" and the time left with a minus; "Lite"; export keys flac, opus, midi (`docs/notes/113-fewer-words.md`).
- 2026-11-22 -- **The app's description:** "Infinite, procedurally generated music to share with friends."
- 2026-11-17 -- **The checks are read from CI:** the gate is the `core` and `docs` workflows green on a PR's last commit; the `longform` workflow runs on a PR that moves what a loop plays. Heavy checks never run side by side (about 7 GB). #405.
- 2026-11-10 -- **Old codes keep their sound as things are added:** after 1.0, a new instrument, profile, vibe or option joins at a code version. A deliberate improvement to an existing sound still changes old codes, and the release notes say so.
- 2026-11-10 -- **1.0 holds:** the Android app on F-Droid; short codes, stable from 1.0 on; plain screens in the app's style for new features (a Painter may restyle them).
- 2026-11-10 -- **The app's 1.0 comes before the game:** putting the core into Broken Friends and other games waits until after.
- by 2026-10-16 -- **Merging before an A/B is fine.** The hands merge their own PRs under the merge policy. Merges can be reverted.
- by 2026-10-16 -- **Performance: excellence.** Light and fast at full quality, smooth with a hundred other apps open.
- by 2026-10-16 -- **Loops are not baked for playback.** "Let the loop wander" changes the loop every pass, and re-rolls must be instant. Baking lives on as an audio export.

## Working style

- by 2026-10-16 -- Briefs ready to paste; concise answers; instructions step by step.
- by 2026-10-16 -- His ears are the scarce resource: batch listening, keep albums short, let the tools judge level, cost and tone.
- by 2026-10-16 -- Voices he likes: struck and sung (kalimba, musicbox, marimba, hum, vowel); the fiddle and accordion.
