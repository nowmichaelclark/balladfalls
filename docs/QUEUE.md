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

- **Mikey's ears chose the new recipes** (item 148, 2026-12-26). The buzz of item 153
  is his headphones. The **next session is `/birdseye`:** it writes item 149.
  Its weighted mixes need one short listen to the plain form first (item 152).
- **The ears are on hold** (Mikey, 2026-12-25): "we have plenty of sounds".
  Do not start items 143 to 145 until he asks.

## Waits on Mikey (`docs/notes/for-mikey.md` has the steps)

| Sitting | Needs | How long | Waits on it |
|---|---|---|---|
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
| 153 | The low end is overwhelming in some loops | Fix | Opus 5.6, medium | the clips were too loud (fixed); the buzz is his headphones |
| 149 | Moods: the winning recipe form in the core | Build | Opus 5.6, high | next: Bird's-eye writes it |
| 150 | Moods: the other 78 words, family by family | Research, then Tune | Opus 5.6, high | after 149; about five sessions |
| 151 | Moods: the app shows the words of a loop honestly | Build | Opus 5.6, medium | after 149 |
| 152 | Lab: mixed moods, do the shares sound true? | Research | Opus 5.6, high | Mikey's ears say yes; the plain form needs a short listen |
| 138 | Remove the old worktrees on moose | Hygiene | Sonnet 5.6, medium | 8 removed; 5 wait for Mikey's yes |
| 143 to 145 | Ears: the last 34 albums, then the last synthesis | Research | Sonnet 5.6, medium | on hold (Mikey, 2026-12-25) |
| 107 | `APP_LINK` to the F-Droid listing | Build | any, low | waits for F-Droid (about end of February 2027) |
| 37 | Word albums on `/rank` | Build | not yet written | on hold |

## 153. The low end is overwhelming in some loops

Mikey, 2026-12-25, about item 148's clips 04 and 05: "like listening to a
subwoofer that's way too loud". Two complaints are little data.

- **Measured:** the clips' `dlrender` command had no `--ahead`, so their level was a
  guess from the notes. 04 played at -15.9 LUFS and 05 at -16.7. The other eight were
  at -17.4 or less. At the level that the app gives them, both play at -17.4.
- **In the corpus** (20261009, 60 loops), a plain render is 0.8 dB or more over the
  target in 6 loops, 2.4 dB at most. With `--ahead`, in none.
- **No low-end figure singles out the two clips.** At one level, 08 and 10 have harder low
  hits. In 04 and 05 the kick lands with a low bass note, so extra level is heard there.
- **Done:** `clips.mjs`, `fidelity.mjs` and `mixreview.mjs` render with `--ahead`.
- **Mikey's answers at the app's level** (2026-12-26): a bit too much in 01, 04, 05 and
  09, fine in the other six, way too much in none. For 05 he picked the app's level as
  it is, over less drums and bass, but "it was also hard for me to tell".
- **A new clue, a buzz:** 09's bass dies away "like it's being played through a busted
  speaker". All four versions of 04 sound "tinny" and "blown out", so a lower level does
  not cure it. The cause is open. In 09, neither the saturator nor the limiter makes it.
- **He heard it in two mixed tracks too** (item 152's 01 and 05), on headphones.
- **A real fault, but not this one:** a plucked bass lets go after 0.3 s, and its soft
  harmonics hold for the whole note. Draft PR #136 ends them with the pluck. In 04 and
  09 he still hears the blown speaker with it.
- **Ruled out by his ears** in 04 and 09 (2026-12-26, blind, one thing off at a time):
  the saturator, the reverb with the echo, the wow and flutter, and the compressor with
  the limiter. With no bass, 04 is clean or nearly, and 09 is less bad but not clean.
- **Ruled out by measuring:** the cut notes (`steal`) are 28 dB or more under the mix in
  04 and 09, and the bass is not more exposed there than in loops that he called fine.
- **In mixed 01 and 05** he heard it on the first page. In 20 s of each he heard none in
  01, and in 05 "I barely hear it".
- **Each instrument alone** (2026-12-26): in 04 none has it, only the whole loop, at 3.8
  and 12.3 s of the clip (loop time 22 s more). In 09 the whole loop has it, at 8, 15.3
  and 19.1 s (24 s more), and the chords "a very very small slight" bit. His guess: how
  the parts "resonate together".
- **It needs the sparkles** (2026-12-26, blind, two instruments at a time): he hears it in
  the whole loop, and in 09 with chords and sparkles and no bass. He does not hear it in
  04's bass and drums, in either loop's bass and chords, or in the whole loop 10 dB lower.
  Of the first ten loops, only 04 and 09 have the `bell` texture. His five marks come 0.2 to
  1.1 s after one of its notes. "I'm almost certain it's how these things are interacting".
- **The app does not distort there:** what the bell and the rest make only together is 25 dB
  or more under the bell. The bell is nearly a pure sine (FM index 300 Hz at velocity 0.2),
  at 830 to 1480 Hz, and holds nearly all the power from 800 to 1700 Hz. The buzz may be
  made in the headphone or the ear [unverified].
- **Four kinds of sparkle** (2026-12-26, blind): an octave lower is clean in both loops. In
  04, 8 dB softer and a quarter of the length are clean too, and he likes softer best. In 09
  he hears it in today's, softer and shorter. There he likes today's best, "just wish it
  didn't sound distorted". His marks in 09 all follow its two highest notes, F#6 and E6.
- **Three gentler fixes** (2026-12-26, blind): he hears it only in today's app, in both
  loops. Clean: only notes from C6 up an octave lower; every note an octave lower with a
  quiet copy at today's pitch; today's pitch with a third harmonic (FM ratio 2, 16 dB
  under). But he likes today's best in both: "I just want it without the distortion".
- **His idea, the worst case:** "a loop with what the core is able to make" that distorts
  throughout, "and we tune for that edge case". From 550 loops with the `bells` texture:
  seed 2855531160 (`playful,voice.texture=bells`) and 3319643059 (`voice.texture=bells`).
  The high bell stands 15 dB clear of the rest 73% and 70% of the time (04: 35%, 09: 43%).
- **The worst case breaks the tone fixes** (2026-12-26, blind): in 2855531160 he hears it in
  today's app, with the third harmonic, and with a copy an octave below. With the weak
  third harmonic there is "a little bit", and he likes that best. In 3319643059 he hears it
  in all four. So the tone of the bell is not the cure.
- **The pages are clean:** what their MP3s add is 60 dB or more under the loop.
- **Taken apart** (2026-12-26, Bluetooth headphones): he hears it in both whole loops, and in
  3319643059 without the bell too. So the bell is not the root. The bell alone is clean, and
  so is the bell in one ear with the rest in the other, in both loops.
- **What predicts his answers** (73 clips, 36 pairs in one loop where he heard it in one and
  not in the other): a model of a straining earbud, `x + 0.15x^2 - 0.3x^3` against a masking
  curve, picks the right one 89% of the time. Loudness alone picks 81%. Simulated Bluetooth
  codecs pick 39 to 83%. But that model works on each ear alone, so it does not explain why
  the split is clean. The split is also 3 dB quieter in all.
- **It is his headphones, not the app** (2026-12-26): he heard the buzz on Koss KPH30i
  Wireless. On earbuds the same page has "no distortion anywhere". One side may be at fault:
  the split put only the bell in the right ear, and it was clean [unverified].
- **So no change goes in for the buzz.** Do not tune the bell texture for it. Listening
  answers about distortion need a second pair. Draft PR #136 (the pluck) is not needed for
  the buzz.
- **If the kick is the cause:** one fixed kick cut a loop, set from the low end that the
  render ahead measures (20 s predict 44 s within 0.2 dB). In a sketch, the kick 4 dB
  down took the low hits down 1.2 dB in 04 and 1.5 dB in 05. The bass's +3 dB
  (2026-10-29) adds about 0.6 dB, so it can stay.

## 149. Moods: the winning recipe form in the core

Bird's-eye writes this item from the results of items 148 and 152. It must cover the
format of `data/vibes.txt`, the mix, the number of words, and the share codes (old
codes: `docs/DECISIONS.md`, 2026-11-10). It must also give developers a way to ask for
a word, a way of that word, or a weighted mix. The pilot's ten words come with it.

What item 148 found (the wiki, "Ballad Falls/Experiments/Several ways for each word";
the branch `lab/148-mood-ways`):

- **The form that won: one way on top of the word's recipe,** drawn from the seed. In a
  blind test of ten loops, Mikey said yes to five of its five. Of today's five he said
  yes to one, kind of to one, and no to three (2026-12-26).
- **Today's recipe format cannot hold a way.** As strong leans, a way comes through
  whole in 17% of loops. As a request, it always does, and `main` already plays it.
- **A mix with no weights: one word a loop,** in turns. A loop carries about one word,
  even when 3, 5 or 8 are picked.

## 150. Moods: the other 78 words, family by family

About five sessions, with near neighbors in the same session, so that they are told
apart. Each one uses item 147's method, writes the wiki pages, then changes the
recipes in one PR and measures before and after. Mikey hears one short album for
each family, when he likes. Requests need more fields first (item 148): the length of
the loop and of a chord, and the span and note length of the tune.

## 151. Moods: the app shows the words of a loop honestly

- Today the card shows the words that steered a loop, not what it sounds like, and
  three at most (`feelParts` in `js/ui.js`). The vibe key shows three picked words
  and then "…" (`moodsText` in `js/picks.js`). So it looks as if three is the limit.
  A listener can pick any number, and up to five lean on each loop.
- Make the limit clear, and show what a loop holds. A share on a label stays only
  if it is measured (`docs/MOODS.md`).

## 152. Lab: mixed moods, do the shares sound true?

Mikey, 2026-12-25: "Does a track that is 20% mood X, 30% mood Y and 50% mood Z
actually sound like that?" The full result is in the wiki, "Ballad Falls/Experiments/Do
the shares of a mix sound true". The branch is `lab/152-mixed-moods`.

- **Today: no.** A track is 31 points off its shares, close to a loop with no word (33).
  The order of the words is right in 14%, and 38% of the words are lost.
- **Time works.** Each word gets its share of the track's time, as one of its ways. The
  largest word is home, and the others are visits from it. All parts share the tune, the
  home note, the meter and one pulse (the tempo stays, doubles or halves).
- **On unseen mixes:** 4 points off, the order right in 95%, 0.2% lost. That form picks the
  best of 60 candidates. The plain form picks nothing, and it is easy to build: 9 points
  off, the order right in 66%, 5% lost. Both use only the three clearest ways of a word.
- **Shared instruments fail:** the visits then sound like the main word. A blend inside
  one loop is open: the ruler reads known blends no better than chance.
- **One piece is open.** Parts side by side sound 0.87 apart, where 1 is two different
  tracks. The measure is strict: a track whose word never changes reads 0.85 to 0.88. The
  app's own long pieces (0.27) are one loop that goes on, so they are no goal here.
- **Phase 2, the plain form closer together:** three rounds, not clearly better by the rule
  written first. If each visit takes the clear way nearest to home's way (a small fixed
  table, no ruler), the parts go from 0.94 to 0.87 apart on 200 unseen mixes. The shares
  hold, but the sound alone reads them 2.3 points worse. One tempo loses too many words,
  and a held bass does nothing. Near ways are an option for item 149, not a need.
- **The ruler is our own.** It says "as merry as our merry", not that a listener agrees.
- **The join itself is calm,** but the tempo doubles or halves at 51% of the joins. So the
  jump is in the whole section.
- **Mikey's eight answers** (2026-12-26, blind, four tracks of each kind). With shares of
  time he heard 10 of the 11 words, and today's mixes gave him 7 of 11. Asked for the
  strongest word, he named the right one in one new track, and he could not tell in the
  other three (one of them had equal shares). Today he named a wrong one in two of the
  three uneven mixes. One piece: yes in two new tracks and kind of in two, never no.
  Today's four were all yes. He heard distortion in two of the new tracks (item 153).
- **So item 149 gets shares of time for weighted mixes.** The page had only the form with
  the choice, whose ruler is 360 MB. So the plain form needs a short listen first. Then
  this item leaves.

## The mood words: items 149 to 152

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

The last synthesis can also use 145a's numbers (`docs/DONE.md`, #121) and
`tools/ears/breathe.py`.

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

- **K5. The first Play and a loop from the Library start on a guessed level** (item 153;
  Next is fixed in v246). The page asks for the measured level when such a loop starts.
  Until it comes, the level is the guess from the notes, and the trim then glides at
  0.5 dB a second. On a page slowed 5 times, 2 starts of 12 were more than 1.5 dB too
  loud, and right after 8 and 13 s (`tools/start-level.mjs`). The guess is more than 1.5 dB too loud in
  20 of 200 corpus loops (4.6 dB at most), and too quiet in 23. The decisions of
  2026-12-01 stand against a faster glide and a quieter start. Idea: keep the readings of
  saved loops with them. No phone is measured.
  A loop that the core makes at a track's end starts on the guess too. That is rare: its
  own loops play on, so it comes once after a listener sets a length. The page has the
  reading (`expect`) and could hand it over early, but a changed pick must then clear it.
- **CI's timings.** Two checks are timings, and they flake on a busy shared
  runner: "a section costs the same at one and at a billion" in
  `tests/longform.rs`, and "no section line's block over the loop's own worst
  audio block" in `tools/longform.mjs`. Run them again once. CI is slow in two
  places: the ten rows (export, repeat=10: about 130 minutes; the rows job's
  timeout is 180), and apt's mirror (the `flac` and `long` jobs install
  without recommends and cache the packages).

