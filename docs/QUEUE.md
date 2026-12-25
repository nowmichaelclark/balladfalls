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

Updated 2026-12-25. **1.0 is out** (2026-11-25): balladfalls.com, the signed
APK, the old address forwarding, and driftloom archived. `main` started fresh
on 2026-11-26 at 108e4c5 (`docs/archived.txt`). **The mood words come next**
(Mikey, 2026-12-25): a loop should sound like the words that a listener picks.

**Two tracks:** app work (fixes, redesigns, vibe tuning, new controls) goes
on next to the core track, in separate PRs. App-track sessions stay out of
`core/`, and core-track items do not wait for the app (`.claude/skills/birdseye/vibes-and-tracks.md`).

## Next session (`/cycle`)

- **Next session: `/cycle start`,** with Build item 146 and Research item 147
  side by side. They share no files. Item 148 waits for both.
- **The ears are on hold** (Mikey, 2026-12-25): "we have plenty of sounds".
  Do not start items 143 to 145 until he asks.

## Waits on Mikey (`docs/notes/for-mikey.md` has the steps)

| Sitting | Needs | How long | Waits on it |
|---|---|---|---|
| One long breathTempo clip, from item 146 (sent in its session): gentle, then deep from 2:34 | headphones | about five minutes | the merge of item 146 |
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
| 146 | breathTempo: the tempo leans in and relaxes | Build | Opus 5.6, high | built, in its PR; waits for Mikey's answer to the clip |
| 147 | Moods: what the words mean, a pilot of ten | Research | Opus 5.6, high | ready |
| 148 | Lab: several ways for each word, and a better mix | Research | Opus 5.6, high | after 146 and 147 |
| 149 | Moods: the winning recipe form in the core | Build | Opus 5.6, high | after 148 |
| 150 | Moods: the other 78 words, family by family | Research, then Tune | Opus 5.6, high | after 149; about five sessions |
| 151 | Moods: the app shows the words of a loop honestly | Build | Opus 5.6, medium | after 149 |
| 142 | Lab: the same sound with less work on phones | Research | Sonnet 5.6, medium | ready |
| 138 | Remove the old worktrees on moose | Hygiene | Sonnet 5.6, medium | 8 removed; 5 wait for Mikey's yes |
| 143 to 145 | Ears: the last 34 albums, then the last synthesis | Research | Sonnet 5.6, medium | on hold (Mikey, 2026-12-25) |
| 107 | `APP_LINK` to the F-Droid listing | Build | any, low | waits for F-Droid (about end of February 2027) |
| 37 | Word albums on `/rank` | Build | not yet written | on hold |

## 146. breathTempo: the tempo leans in and relaxes

Mikey heard the clips of item 145a and likes all three, without, gentle and
deep: "seems like it should be yet another weight / knob" (2026-12-25). So it
joins as one more choice, beside today's steady tempo. Read `core/AGENTS.md`,
"Rules for new sounds", and `tools/ears/sketches/ears145a/README.md` first.

- **The choice.** `[choice breathTempo]` in `data/choices.txt`, in the shape of
  `openFifths`: today, gentle and deep, on a stream of its own, `alone = 0.15`.
  Gentle comes about twice as often as deep. The vibes: toward dreamy, floating,
  restful, peaceful and misty; away from groovy, bouncy and plucky. It takes the
  next code version, so an old code plays as before. A request can pin it. There
  is no slider yet.
- **Who may have it.** Leave out a loop whose kit drives with a steady kick.
  Choose the rule by a count, and mark it "for Mikey's ears".
- **The sound.** Gentle leans 2% either way, and deep 4%. **No two breaths are
  the same** (Mikey: "differ in a way that feels and sounds natural"). Each one
  differs a little in length (about 8 bars), depth and shape, from the seed. The
  mean tempo stays the same.
- **The clock.** The sketch moved only the beat. `core/src/player/mod.rs` and
  `ahead.rs` work out a jump, a track's end and the next loop from an even step.
  Make the time of a step one function of the seed and the step's number, and
  use it in all those places. It must cost the same at step one and at step one
  billion. Then look at the playhead, the exports, the MIDI file, and notes and
  echoes that take their length from the step.
- **Checks:** a loop without it renders exactly as before; in a loop with it, the
  notes are the same and only their times move; a jump, a track's end, a crossfade
  and an export land on the beat. `tools/ears/breathe.py` reads the lean back
  from a render. The balance lock, the hole guard and the long pieces' table pass.
- **One clip before the merge.** Render one loop for about five minutes, gentle
  and then deep. Mikey answers one question: does it still feel natural after some
  minutes? The merge waits for that answer (promised to him, 2026-12-25).

## The mood words: items 147 to 151

Mikey, 2026-12-25: "we should aim for getting what a human selects when they
select various mood words". His ears are tired, so Claude does the careful part
and brings him little to hear. His words and the principles are in
`docs/MOODS.md`, "Decided (Mikey, 2026-12-25)".

**What stands in the way today** (read in `data/vibes.txt`, `docs/VIBES.md` and
`core/src/generator/character.rs`):

- **Each word has one recipe,** so each word has one way to sound. *Merry* is
  always the fiddle, the whistle and 6/8. Nothing in it can sound like Christmas.
- **A mix is an average.** The leans of all the words multiply together, each by
  its share. `docs/VIBES.md` says that five words "average out".
- **A lean cannot bring in a voice** that the profile lacks.
- **Nobody measured most words against a listener.** In the 181 rankings, a fit
  guessed Mikey's first word 32% of the time. Chance was 20%.

## 147. Moods: what the words mean, a pilot of ten

Research only: wiki pages, and no app change. The pilot finds the method before
the other 78 words use it. **The ten:** happy, joyful, merry, glacial, bubbly,
adventurous, moonlit, peaceful, heartwarming and mysterious. They hold near
neighbors, a hard mix, Mikey's own examples and two words that move a loop only a
little today.

- **Research each word.** Use studies of music and emotion, how people describe
  and tag music, and the ears' cards. Name the sources. Where they disagree with
  Mikey's words in `docs/MOODS.md`, his words win.
- **Write a page for each word** in the wiki, under "Mood words and vibes": what a
  listener expects; **three to five ways it can sound** that differ from each other
  (merry: a village dance, bells in the snow, a music box, a warm tavern); what all
  the ways share; what breaks the word; and how it differs from its near neighbors.
  Copy no real tune.
- **Say each way in the app's terms:** profile, tempo, mode, rhythm, voices, space,
  form and choices. If the app has no sound for it, list the missing sound.
- **Measure today.** Draw loops for each word alone, and measure them with
  `tools/stats.mjs --vibe-each` and `tools/dials.mjs`. Say which words are hard
  to tell apart, and which ones always sound the same. Do the same for the mix of
  bubbly, adventurous and moonlit.
- **Find a second listener.** Claude cannot hear. Look for a free model that scores
  audio against words, and that runs on moose (8 GB of RAM). Give its license, size
  and source. Ask Mikey before a download. Look for his 181 rankings too: they are
  not in the repo and were not found on moose (2026-12-25), so they may be in the
  browser where he used `/rank`. They can show if the model agrees with him.
- **Checks:** ten pages with sources, the measured table, and a short plan for
  item 148 that names what would prove it wrong.

## 148. Lab: several ways for each word, and a better mix

Use `/research lab`, on the pilot's ten words. Nothing goes in the app.

- **Hypothesis:** with several ways for each word, loops of one word differ more
  from each other, and still fit the word better than its near neighbors.
- **Ways.** A word holds several small recipes, and each loop draws one of them.
- **Mixes.** Compare today's average with at least two others. In one, a word leads and
  the others color single parts (the tune, the space, the rhythm). In the other, the
  words take turns over time, as in Mikey's balloon (*bouncy* and *floating*,
  `docs/MOODS.md`). Try 1, 3, 5 and 8 words. Say how many a loop can carry before
  the words stop being heard.
- **Judge** with the dials, with the ear tools on rendered audio, and with item
  147's second listener if it agreed with Mikey's rankings. A number alone does
  not prove a mood.
- **For Mikey's ears:** one album of ten loops at most, with a yes or a no for
  each. Nothing else waits on him.

## 149. Moods: the winning recipe form in the core

Bird's-eye writes this item from the result of item 148. It must cover the format
of `data/vibes.txt`, the mix, the number of words, and the share codes (old codes:
`docs/DECISIONS.md`, 2026-11-10). It must also give developers a way to ask for a
word, a way of that word, or a weighted mix. The pilot's ten words come with it.

## 150. Moods: the other 78 words, family by family

About five sessions, with near neighbors in the same session, so that they are told
apart. Each one uses item 147's method, writes the wiki pages, then changes the
recipes in one PR and measures before and after. Mikey hears one short album for
each family, when he likes.

## 151. Moods: the app shows the words of a loop honestly

- Today the card shows the words that steered a loop, not what it sounds like, and
  three at most (`feelParts` in `js/ui.js`). The vibe key shows three picked words
  and then "…" (`moodsText` in `js/picks.js`). So it looks as if three is the limit.
  A listener can pick any number, and up to five lean on each loop.
- Make the limit clear, and show what a loop holds. A share on a label stays only
  if it is measured (`docs/MOODS.md`).

## 143. Ears: cards for piles 7 to 9

**On hold with items 144 and 145** (Mikey, 2026-12-25), until he asks.

Mikey, 2026-12-23: "the main thing I want to do is finish ear sessions; that's
the highest priority for me". The albums are in `docs/notes/143-ears-albums.md`.
On moose only, never in the cloud. Follow `.claude/skills/research/ears.md` and
the wiki's "Measuring a record".

- **Follow the order in the note,** over items 143 and 144 together. If the next
  pile has no music yet, take any pile that has some.
  Do not wait for a complete pile. If a pile of item 144 is there first, do it.
- **One album at a time,** with `album.py --device cuda`. Read
  `~/dev/moose/docs/coding.md` first. A session stops at about 2.5 hours of
  machine time, which is about six albums (item 131's trial). So the 16 albums
  are about three sessions. Tell Mikey before each one starts.
- **Checks:** a card in the wiki for each album, under "What the ears found";
  new rows in `tools/ears/data.csv`; `twins.py` against the earlier piles; the
  album ticked in the note.

## 144. Ears: cards for piles 13 to 18

The same as item 143, for 27 albums: about five sessions. Piles 14 and 15
are done (2026-12-24: five albums in 2 h 42 min, four in 1 h 56 min). The note marks the
very long ones (Radigue, *Nah und fern*, *AE_LIVE 2022*).

## 145. Ears: the last synthesis

The same as item 135 (its text: this file at commit 0d61676), for the cards of
items 143 and 144. Rank the sound ideas with `tools/ears/synth.py` and
`tools/ears/leads.py`, sketch the best ones, and make clips for Mikey's ears. Add
to the wiki's "The third synthesis", or start a fourth. If Mikey wants to hear
something sooner, do a small one after item 143, as item 135b did.

**145a is done** (2026-12-24, Mikey asked for it early): piles 14 and 15, and one
sketch, breathTempo (now item 146). The last synthesis can use its numbers and
`tools/ears/breathe.py`.

## 142. Lab: the same sound with less work on phones

Mikey said yes on 2026-12-23. Run it with `/research lab`. It tests leads 1
and 2 of the scout of 2026-12-22 (`docs/inbox.md`). Both must keep every
sample the same, so his ears are not needed.

- **Hypothesis:** the full-quality render costs at least 5% less, with the same
  bits. Less than that, or one changed sample, and the idea loses.
- **The saturator** (lead 1): sum the upsampler's four outputs at a time
  (`Up::process`, `core/src/resample.rs`). Look at the downsampler's FFT too.
- **The envelopes** (lead 2): work out each segment's step once per event, not
  in every block (`Param::fill`, `core/src/param.rs`).
- **Measure** each one alone, then both: the goldens, the core baseline, and
  the wasm player's time for a block before and after, in Node. Lite does not
  use the saturator, so give its number apart.
- A phone's number needs `speed.html` on the Moto. Add it to
  `docs/notes/for-mikey.md` only if the Lab wins. Nothing waits on it.

## 138. Remove the old worktrees on moose

On 2026-12-24, eight merged worktrees left. Five wait for Mikey's yes:
`126-chords-under-bass-d90681`, `128-fm-attack-lab-ff2994`,
`129-mid-reverb-35c909`, `nostalgic-wiles-e6f2a6` and `optimistic-bose-8ba7eb`.
They hold only build files, and `main` has each one's commit under another hash
(`git cherry` shows `-`). Git also refused to delete two branches,
`claude/nervous-antonelli-08381b` and `claude/pensive-noether-4c18b6`: they are
merged, but their old copies on GitHub differ. Never force.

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

