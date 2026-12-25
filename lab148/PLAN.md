# Lab 148: the plan, written before any result (2026-12-25)

**Hypothesis (item 147's corrected form).** With several ways for each word, more loops
land on a clear picture of the word, and they fit it better than its near neighbors, with
no loss of variety.

**The listening model has no vote.** `laion/larger_clap_music` is published untrained (all
bias terms are 0, every sound matches every text). Its trained sibling
`laion/larger_clap_music_and_speech` won 16 of 24 pairs (relative reading: 17). The line
was 18. Its word scores are printed as "no vote". Its audio embedding is used only as one more
description of the sound, never as a judge of a word.

**Arms, one word** (40 loops each, seeds of their own, breathTempo=today, full quality):
- today: the word's recipe. - ways: one way drawn a loop, as a request, no recipe.
- both: the way's request on top of the word's recipe. - leans: the way as a recipe of today's
  kind (leans and targets only). - none: no word (120 loops).

**Judges.**
1. Naming one word of ten from the sound alone (ear measures + embedding), 4 folds.
   CONTROL: the 42 ways dealt to ten random "words". If the control is named as well as the
   real words, naming proves only that ways are strict, and it is no evidence of fit.
2. One way left out: learn the words without it, then name it. This asks if a way sounds like
   its word's other ways or like a neighbor.
3. Learn the words from today's loops, and name the ways' loops.
4. Faults: the wiki pages' "Faults that break the word", as rules on notes and settings.
5. Variety: the mean distance inside a word over the catalog's, on sound. Fails under 0.80.
6. The model's word scores (no vote).

**Mixes** (3, 5, 8 of the ten words; 1 word is above): average (today); lead (one word keeps style,
chords, tempo and kit from one of its ways, up to three others give the tune, the texture and
the mode); turns (one word a section, one key and one tune seed through the piece).
Presence as in the pilot: a detector for each word against no word, at the line that 20% of no-word
loops pass. Words carried = the sum over the picked words of (hit - 0.2) / (hit alone - 0.2).
Detectors learned on today's loops and on ways' loops, both reported.

**Proved wrong if:** ways are no better than today on 2, 3 and 4, or variety under 0.80; the lead mix
does not carry clearly more words than the average.
