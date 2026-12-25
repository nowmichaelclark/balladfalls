# Lab 152: the plan, written before any result (2026-12-25)

**Question (Mikey).** "Does a track that is 20% mood X, 30% mood Y and 50% mood Z actually sound
like that? If not let's run lots of tests and tweaks and iterate again and again until we get it
very good."

## What a share is here

The share of a word is the part of a track's word evidence, over its time and over its parts, that
points to that word and not to the others. A track that plays the picture of merry for 30% of its time
and the picture of glacial for 70% is 30% merry. That is the one mix whose shares nobody can argue with,
so the ruler is set by it. The "picture" of a word is what our loops of that word alone sound like
(item 148: the word's recipe with one of its ways). So the ruler can say "as merry as our merry". It
cannot say that a listener would call our merry merry. Only Mikey's ears can.

## The ruler

Each stretch of about 8 s gets numbers from the rendered sound (spectrum, brightness, onsets, pulse,
width, harmony), and the notes give theirs (the ten dials, the tempo, the rates and lengths). No names of
voices, profiles or requests go in: a ruler that reads the request would only prove that we asked.
No listening model is used at all. Each candidate ruler gives shares over the asked words, and a strength
(1 = as much word evidence as a loop of one word). Known mixes on development seeds choose among the
candidates. The chosen one is then frozen (`ruler/`), and is proved once on other seeds.

**Proof.** (1) One word: the word gets most of the share. (2) No word: the strength is near 0.
(3) Known by time: stretches of loops of one word, joined 50/30/20 and so on. (4) Known by parts: some of
the layers from the picture of X, the others from Y (a rougher truth: parts do not weigh the same).
**Controls.** The same ruler taught with the words dealt at random; each mix scored against the shares
that another mix asked for; and the answer "all equal", which costs nothing to say.
**Seeds.** Teaching, choosing, proving, the rounds and the final all draw from seeds of their own. No
loop that teaches a ruler shares a seed with a loop that is measured.
A second ruler that reads the sound alone, and one that reads the notes alone, are reported beside it.
If a round picks among candidate loops by a ruler, that ruler is another one, taught on other seeds,
from the notes only. The sound-only ruler is then the check that has not been gamed.

## The target for "very good" (on seeds and word sets that no round has seen)

1. **Error.** On the uneven splits (50/30/20, 60/30/10, 70/30), a track's measured shares are 8 points
   or less from the asked ones on average. If the ruler's own error on known mixes is over 7, then no
   more than 1 point over the ruler's own. Why: "all equal" is off by 16 there, so 8 is half of it. And
   the steps that a listener asks for are 10 to 20 points, so a larger error turns the words round.
2. **Order.** The largest word measures largest in 85% of the uneven tracks or more. The full order of
   three words is right in 60% (chance is 17%).
3. **No word lost.** A word measures under a third of its asked share in 10% of cases or less.
4. **Slope.** Asked 10 points more, a word measures 8 to 12 points more, over all splits.
5. **Strength.** 0.8 or more of a one-word loop's. Shares of nothing are not worth anything.
6. **One good piece.** No jump of tempo, metre or key inside a track. Sections side by side are no
   further apart than sections of today's own long pieces, or the plan says why. No clicks, no holes.
7. **Variety.** The mean distance between two tracks of one mix is 0.80 or more of the catalog's.
8. **Low end.** The share of energy under 120 Hz, and the bass balance of `tools/mixreview.mjs`, are
   not above those of today's mixes of the same words.

**Stop** when all are met on the unseen set, or after three rounds in a row with no real gain (under
1 point of error, and under 5 points of order).

## Held out now

Ten words give 120 triples and 45 pairs. `sets.mjs` deals 40 triples and 15 pairs to the final with a
fixed seed. No round uses them. Mikey's own two examples are kept apart and reported: glacial, merry and
happy, and bubbly, adventurous and moonlit.

## Rounds

Each round writes its idea and its prediction in `ROUNDS.md` before its figures.

# Phase 2: one piece, for the plain form (written 2026-12-25, before any result of its rounds)

Goal: the plain form (no choice among candidates, no ruler in the app) with parts that sit closer together, and shares that hold.
Three rounds at most, one idea each, on the same 120 tuning mixes (DEV groups, seed 152170) beside the plain form there (`q-p0`).

**Is the unity measure fair?** (`unity.py`, results/unity-known.txt; 1 = parts of two different tracks.) One loop heard twice in a
track 0.17. The app's own long pieces 0.27. The two halves of one short loop 0.55. Two loops of one way 0.85, of one word 0.99, of two
words 1.03. Tracks built like ours, where the word never changes: the same way on another seed 0.85, another way of the same word
0.88. So the measure is strict: it counts any new loop as far, and it hardly sees the word. 0.27 is what one loop reads against
itself, so it is no goal for a track that changes loops. The full form (0.87) is already as near as a track of one word.

**Targets**
1. Neighbors 0.85 or less: as near as a track that never changes its word. "Clearly better than plain" means at least 0.05 nearer
   than plain on the same mixes, and nearer in at least 60% of the mixes.
2. The shares do not go below: error 12 points or less on uneven splits, largest right 75% or more, lost 10% or less. By the
   sound alone not more than 2 points worse than plain on the same mixes.
3. No more clicks, no more energy under 120 Hz (0.5 dB at most), variety 0.80 or more.

**Rounds.** 8: one tempo (`onetempo`): no doubling, no halving; each visit takes the way whose tempo fits home's way best (any
way with a clearness of 0.59 or more). 9: near ways (`near`): each visit takes the one of its three clear ways that lies nearest
to home's way in a fixed table (results/way-distance.json). 10: one layer that holds: home's texture, or home's bass, goes through
the track. What passes is put together, and runs once on the FINAL groups with new seeds (152210). Those groups were never tuned
on, but phase 1 showed one result on them.

**Predictions** (neighbors; error on uneven splits). Plain 0.93; 9.5. Round 8: 0.88; 14, because slow words lose their tempo, so it
fails the shares. Round 9: 0.87; 10. Round 10: texture 0.90 and 10, bass 0.90 and 11, with the sound 2 points worse.
