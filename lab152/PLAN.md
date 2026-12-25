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
