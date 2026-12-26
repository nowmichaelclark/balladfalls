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

Updated 2026-12-26. **1.0 is out** (2026-11-25): balladfalls.com, the signed
APK, the old address forwarding, and driftloom archived. `main` started fresh
on 2026-11-26 at 108e4c5 (`docs/archived.txt`). **The mood words come next**
(Mikey, 2026-12-25): a loop should sound like the words that a listener picks.

**Two tracks:** app work (fixes, redesigns, vibe tuning, new controls) goes
on next to the core track, in separate PRs. App-track sessions stay out of
`core/`, and core-track items do not wait for the app (`.claude/skills/birdseye/vibes-and-tracks.md`).

## Next session (`/cycle`)

- **The next session is `/build`, item 149:** Mikey's ears chose the new recipes (item 148,
  2026-12-26). Its PR waits for a short listen before it merges.
- **When Mikey answers "Three mixed mood tracks",** a Bird's-eye session finishes item 154.
- **The ears are on hold** (Mikey, 2026-12-25): "we have plenty of sounds".
  Do not start items 143 to 145 until he asks.

## Waits on Mikey (`docs/notes/for-mikey.md` has the steps)

| Sitting | Needs | How long | Waits on it |
|---|---|---|---|
| Three mixed mood tracks | headphones | five minutes | item 154, and one rule of item 149 |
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
| 149 | Moods: the winning recipe form in the core | Build | Opus 5.6, high | next; Mikey hears it before the merge |
| 155 | Moods: the request fields that the ways need | Build | Opus 5.6, high | after 149 |
| 150 | Moods: the other 78 words, family by family | Research, then Tune | Opus 5.6, high | after 155; about five sessions |
| 151 | Moods: the app shows the words of a loop honestly | Build | Opus 5.6, medium | after 149 |
| 154 | Moods: a weighted mix as shares of time | Build | Opus 5.6, high | after 149; Mikey's page, then Bird's-eye |
| 152 | Lab: mixed moods, do the shares sound true? | Research | Opus 5.6, high | done; leaves when Mikey answers the page |
| 138 | Remove the old worktrees on moose | Hygiene | Sonnet 5.6, medium | 8 removed; 5 wait for Mikey's yes |
| 143 to 145 | Ears: the last 34 albums, then the last synthesis | Research | Sonnet 5.6, medium | on hold (Mikey, 2026-12-25) |
| 107 | `APP_LINK` to the F-Droid listing | Build | any, low | waits for F-Droid (about end of February 2027) |
| 37 | Word albums on `/rank` | Build | not yet written | on hold |

## 149. Moods: the winning recipe form in the core

Written by Bird's-eye on 2026-12-26, from the results of items 148 and 152. One core PR.
Weighted mixes are item 154. New request fields are item 155.

**The aim.** A loop with a mood word plays **one way of that word**, on top of the word's
recipe. In a blind test of ten loops, Mikey said yes to five of five made like this. Of today's
five he said yes to one, kind of to one, and no to three (2026-12-26). The words are the
pilot's ten: adventurous, bubbly, glacial, happy, heartwarming, joyful, merry, moonlit,
mysterious and peaceful. They have 42 ways, in `lab148/ways.txt` on the branch
`lab/148-mood-ways`. The reasons are in the wiki, "Ballad Falls/Experiments/Several ways for
each word".

**1. The format.** A way is a line in its word's block in `data/vibes.txt`. Its text is a
request, as developers already write it:

```
way.warmTavern = style=..., voice.chords=..., scale=..., bpm=92-110
```

- `Request::parse` reads the text, so there is one parser. Do not turn a way into leans: as
  strong leans, a way comes through whole in only 17% of loops.
- The schemas must know `way.*`: `core/build.rs`, `js/vibes.js`, `test/data.test.mjs`. A way
  that does not parse fails the test and names the word and the way. Write the format in
  `docs/VIBES.md`.
- Each way gets an id forever in `data/codes.txt`, in a new list `[code ways]`, `since` 3.
- The other 78 words have no way yet. They play today's recipe, until item 150.

**2. The draw.**

- **Picks with no weights: one word a loop,** drawn alike from all the picks, however many. Item
  148 found that a loop carries about one word, even when 3, 5 or 8 are picked. Mikey may
  still change this rule: his page asks about it (`docs/notes/for-mikey.md`). Read his answer
  before you start. With no answer, build one word a loop.
- **Draw the word on its own salted stream.** Draw the way on another one, from the seed and
  the word only, never from the set of picks. Then a record that holds only that word
  plays the same loop.
- **One word with a weight** (`merry=0.7`) plays as that word alone. Keep the strength draw.
- **Turns.** The word depends on the seed, so the same word can come twice. When more than one
  word is picked, the next seed's draw skips a seed whose word just played (8 tries at most). The
  core's `draw_seed` and the page's draw must agree, and so must `expect` in `js/main.js`.
- Two or more weights keep today's blend, until item 154.

**3. Who wins.** What the listener or the developer asks wins over the way, field by field. A
theme (an asked tune) keeps its style and its mode, so the way leaves those out. Today an asked style or
scale overrules a theme (`new_spec` in `core/src/generator/spec.rs`), so this needs its own rule.

**4. Codes and records.**

- All of this is for code version 3 and up. Version 2 is frozen (`released = 2`), so its codes
  keep today's recipes and blends (`docs/DECISIONS.md`, 2026-11-10). A code made on the open
  version 3 may change (2026-11-18).
- A loop's record holds the one word that it plays, and its code holds that word. The way's
  asks stay out of both, because the seed gives them back. `requestOf` (`js/request.js`) and
  `recipe` (`js/share.js`) work from the record, so check both.
- A named way needs a new tag in a code. Tags 23 to 29 are free (`core/docs/codes.md`).
- A way with `layer.drums=off` has no kit. The app shows it like any loop that drew no kit, not as a
  layer that the listener muted. If the listener then asks for drums, that ask wins.

**5. What a developer writes.**

| Text | What plays |
|---|---|
| `merry` | merry, in a way that the seed draws |
| `way=merry.warmTavern` | merry, in that way |
| `glacial=0.5,merry=0.3,happy=0.2` | today's blend, until item 154 |

A bare `merry.warmTavern` cannot work: the parser reads a name with a dot as a setting. An unknown
way is refused in plain ASCII, like an unknown word. `describe` names the way that plays
(item 151 can use it). Update `core/docs/player.md`, `core/docs/codes.md` and the C header's comments.

**6. No long silence.** Some slow words fall silent, because the form can rest every layer at once.
Seed 497902654, *glacial* in the way "Slow choir", is silent for 21 s of 41 s. Seed
4122895663, "Ice field", has silences up to 11 s. `limit_silence` (`core/src/generator/render.rs`)
counts bars, not seconds, and it brings back only a layer whose notes start in the silent bar. At
a slow tempo with held chords, that is not enough. So when a way plays, limit the silence in
seconds too. Estimated from the notes of 200 loops for each word (not from renders):

| Silent for over 3 s / over 8 s | Today | With ways |
|---|---|---|
| glacial | 22% / 9% | 33% / 16% |
| moonlit | 15% / 7% | 21% / 8% |
| peaceful | 13% / 4% | 22% / 5% |
| mysterious | 13% / 3% | 22% / 8% |
| heartwarming | 13% / 1% | 22% / 2% |

The other five words have 7% or less over 3 s, with ways and today.

**Checks.**

- Each of the 42 ways parses. In 100 loops of each way, every ask of the way is met in every loop.
- `test/frozen-codes.test.mjs` passes and is not edited. Loops with no vibe do not move by a bit.
- Codes come back: for 200 loops with 1, 3 and 8 picks, the code gives the same notes. The app,
  the worklet and the export play the same loop (`test/asks.test.mjs`).
- Every picked word gets its turn: over 1,000 loops, each word's share is even. No word plays twice in a row
  in more than 1% of the changes, with three picks or more.
- Silence, rendered, 200 loops for each of the ten words: none over 8 s. Over 3 s, no
  more often than `main`, measured the same way.
- Faults stay near item 148's 20% of loops (`lab148/faults.mjs`). Today's recipes have 34%.
- The balance lock (`node tools/stats.mjs --check`), the refusals on full and Lite, and the cost
  on the tablet's budget pass as for any new sound.
- `core/AGENTS.md` has the goldens and the wasm to commit. Bump `BUILD` and `CACHE`.

**Before the merge, Mikey hears it.** This changes the app's sound, so the PR stays a draft until
he answers. He has heard 14 of the 42 ways. Make one page of ten clips of 30 s from the real
build, one for each word. Each clip plays a way that he has not heard. Ask one thing for each
clip: does it sound like the word? He has heard these 14:

- Open road, Out to sea, Volcano island, Wood and water, Ice field, Under the glacier, Kitchen radio.
- Wooden toys, Bells in the snow, Village dance, Moon on water, Temple at dusk, Voices in the fog, Quiet room.

**Not in this item.** The low end of happy, merry and peaceful is in item 150. The app's cards are
item 151.

## 154. Moods: a weighted mix as shares of time

**Bird's-eye finishes this item when Mikey answers the page "Three mixed mood tracks"**
(`docs/notes/for-mikey.md`). It plays the plain form of item 152. If he likes it, build it after
item 149. The numbers are in the wiki, "Ballad Falls/Experiments/Do the shares of a mix sound true".

- **The form.** Each word gets its share of the track's time, as one of its three clearest ways
  (`lab152/results/clear-ways.json` on `lab/152-mixed-moods`). The largest word is home, and
  the others are visits from it. All sections share the tune, the home note, the meter and one pulse
  (the tempo stays, doubles or halves). Either all of them sing, or none. A section changes on a phrase line, with a 4 s crossfade.
- **What it gives,** on unseen mixes: 9 points off the shares (today 31). The order of the words is right
  in 66% (today 14%), and 5% of the words are lost (today 38%).
- **An option:** each visit takes the clear way nearest to home's way, from a small fixed table. The parts then sit
  a little closer (0.94 to 0.87), and the sound alone reads the shares 2.3 points worse.
- **The player can already do most of it:** `change` on a phrase line with a crossfade, and
  `set_measured`. Measure each section's level ahead, or it starts on a guess.
- **Still to decide in the text:**
  - Weights change their meaning at version 3, from a blend to time. The Library's records hold drawn weights
    from today's blends, and they must keep their sound.
  - A section must take its own style and scale over the shared tune (item 149, part 3, says the opposite for a listener's tune).
  - Events, the cover, a jump, a re-roll, the export and MIDI must know the sections. One round takes
    about 100 to 190 s, and then it comes again.
  - A small share can get only a few seconds. Set a shortest visit, or drop the word and say so.

## 155. Moods: the request fields that the ways need

Item 148 found that a way cannot ask for some things that the word pages describe, and
no item built them. Item 150 needs them, so this one comes first. One core PR, after 149.

- **New fields:** how long a chord lasts, how wide the tune moves, and how long its notes are. Each takes one
  value or a range, as `bpm` does.
- **The length of the loop exists** (`bars=`). But when a way asks for bars, it must not
  stop the long pieces (about 1 new loop in 10 with no length asked).
- A request with none of the fields draws exactly as before. Each field has a tag in a code, a row
  in `core/docs/player.md` and a plain refusal for a value that it cannot do.
- **Checks:** every golden and the frozen codes do not move. For each field, 200 loops at its low end, its high end and unasked:
  the notes measure what was asked. No sound in the app changes, so nothing waits for Mikey.

## 150. Moods: the other 78 words, family by family

About five sessions, with near neighbors in the same session, so that they are told
apart. Each one uses item 147's method, writes the wiki pages, then changes the
recipes in one PR and measures before and after. Mikey hears one short album for
each family, before that PR merges.

- **Start with happy, merry and peaceful: a lighter low end.** Mikey, 2026-12-26: "it was too much bass for
  those particular tracks and the mood words that were tied to them. Not saying the app itself
  has too much". A bit too much: happy 2 of 2 clips, merry 1 of 2, peaceful 1 of 2. Glacial and
  adventurous were fine, 4 of 4. Two clips a word are a hint, not proof. Leave the app's bass alone.
  A lower bass alone can fail, because the loop's level makes up for it. So measure the finished sound below 160 Hz.
- **Use a random control** (item 148): give the recipes to made-up words too, and see how well those can be named.

## 151. Moods: the app shows the words of a loop honestly

- Today the card shows the words that steered a loop, not what it sounds like, and
  three at most (`feelParts` in `js/ui.js`). The vibe key shows three picked words
  and then "…" (`moodsText` in `js/picks.js`). So it looks as if three is the limit.
  A listener can pick any number.
- After item 149 a loop holds one word. Show that word, and make it clear that the other
  picks get their turn. A share on a label stays only if it is measured (`docs/MOODS.md`).

## 152. Lab: mixed moods, do the shares sound true?

The lab is done: today no, with shares of time yes. Mikey heard 10 of the 11 words that way, and 7
of 11 as today (2026-12-26, blind). One piece: never no. That page had the form with a choice of 60 candidates,
which the app cannot carry. So he hears the plain form once ("Three mixed mood tracks"). Then this
item leaves. The branch is `lab/152-mixed-moods`.

## The mood words: items 149 to 155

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
- **K6. A loop with a sparse opening can play too loud** (found 2026-12-26). The level is
  measured from the first 20 s. One *heartwarming* loop reads -17.5 LUFS there, and then plays at -11.
  It is rare: in 150 rendered loops, 3 were more than 1.5 dB over as a whole, and none was 3 dB over. The mood ways do
  not cause it. To hear it, ask for `heartwarming,style=haven,voice.melody=musicbox,scale=lydian|ionian|majorPent,bpm=60,theme=91721333,key=G#,breathTempo=today`
  with seed 91721333.
- **CI's timings.** Two checks are timings, and they flake on a busy shared
  runner: "a section costs the same at one and at a billion" in
  `tests/longform.rs`, and "no section line's block over the loop's own worst
  audio block" in `tools/longform.mjs`. Run them again once. CI is slow in two
  places: the ten rows (export, repeat=10: about 130 minutes; the rows job's
  timeout is 180), and apt's mirror (the `flac` and `long` jobs install
  without recommends and cache the packages).

