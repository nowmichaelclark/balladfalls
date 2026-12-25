# Lab 152: the rounds

Each round's idea and prediction are written before its figures. DEV mixes and seeds only, until "Final".

## Groundwork: which trait makes a word heard (`slotweights.py`, 1,600 loops)

A word's way put into a loop one trait at a time, read by a ruler taught by one-word loops only. A word alone
reads 36 (of 100, among ten words and none), no word 9. Alone, the style adds 10, the word's own recipe 6, the
tempo 6, the mode 1, and the voices, the texture and the kit 0 to 1. Item 148's lead mix gave the other words
exactly the voice, the texture or the mode: the traits that hardly count.

## Today (500 tracks, DEV)

Off by 32.2 points a track; uneven splits 32.3; largest right 55%, order 13%, lost 42%, slope 0.39, strength 0.51.
A loop with no word at all, scored against the same asks: off by 33.3, largest right 53%, order 6.5%, lost 41%,
slope -0.06. So today's lean is real and weak: on the error alone it is near chance. Mean measured: 50/30/20 reads
41/30/30, 60/30/10 reads 44/31/25, 70/30 reads 58/42. Most lost: adventurous 51%, happy 47%, joyful 46%.
One word a loop (item 148's advice, for the comparison): one loop is off by 36.9; over many loops the mean is right.

## Round 1: whole parts by the shares, the strongest first (`parts`)

Idea: the style, the tempo, the mode, the tune, the kit, the chords and the texture each belong to one word, so that
their worth adds up to the shares. The words' recipes lean by the shares as today.
Prediction: the slope rises well above today's (guess: today 0.3, this 0.6), the strength from about 0.5 to 0.7. The
error stays over 15, because one part is worth more than the smallest share, and which picture wins is a matter of luck.
Result: off by 27.4 (today 32.2), order 23.5%, lost 34.5%, slope 0.51, strength 0.76. By the sound alone no gain
(34.4). KEEP as an ingredient only: far from the target.

## Round 2: many candidates, keep the nearest (`parts` x 40, `keep.py`)

Idea: 40 loops for each mix, each with its own ways, deal and seed. A steering ruler (notes only, taught on seeds of
its own) keeps the one whose shares are nearest to the asked ones, with strength.
Prediction: the largest gain of the rounds inside one loop: the error falls by a third by the notes, and less by the sound.
Result (300 tracks): off by 14.4, uneven 12.5, largest right 81%, order 57%, lost 14%, slope 0.93, strength 0.88. But
the half of the ruler that reads the sound sees no gain: off by 32.4, slope 0.50. The steering ruler reads notes, so
the choice pleased the notes half, not the ears. From here on a method must also pass by the sound alone: its error at
most 17 on uneven splits (the sound half's own error on known mixes is 15.9). This makes the target harder, not easier.
DROP as a way of its own; choosing among candidates stays useful where the sound follows.

## Round 3: the share as time (`time`)

Idea: a word gets its share of the track's time, as one of its ways. One tune, one key, one pulse (each word plays at
the tempo, at half or at double), joined on phrase lines by the core's own change of loop. The largest word is home: the
track leaves it for each visit and comes back.
Prediction: near the ruler's own error on known mixes (5 points), because that is how the ruler was set. The price is
unity. Sections side by side lie about 0.31 apart in the app's own long pieces (`piece.py`; 1 = sections of different
tracks). A few trial tracks of this kind read 0.99. If it stays over 0.8, this is a playlist and not a piece, and round
4 must bring it down.

Result (200 tracks): off by 10.6, uneven 10.0, largest right 82%, order 71%, lost 8%, slope 0.86, strength 0.89. The
sound alone agrees this time: 34.4 (today) to 19.5. Neighbors 0.93 apart: a playlist, as feared. KEEP the time, fix the unity.

## Round 4: threads (`threadV`, `threadVV`, `threadT`, `threadA`; 80 tracks each, the same mixes as round 3's first 80)

Idea: a voice hardly tells a word (groundwork: 0 to 1 of 27 points), but it tells the ear "the same piece". So the
sections of round 3 keep home's tune voice (V), also its chord and bass voices (VV), also its tone (T), also its air
and its kit (A).
Prediction: V and VV bring neighbors from about 0.95 to 0.75 apart at a cost under 2 points. T and A bring them
to 0.6, and make home too large, because the tone and the kit do tell words.
Result, on the same 80 mixes (round 3 there: off by 9.7, uneven 9.6, sound 20.0, neighbors 0.93):
V 10.6, uneven 10.0, sound 22.0, neighbors 0.86. VV 12.0, uneven 11.1, sound 23.7, neighbors 0.82, order 56%.
T and A were read by the notes only: 16.4 and 18.2 off, slope 1.4 to 1.5, 20 to 23% lost, so they were not rendered.
Half of the prediction was wrong: voices bring the parts of a track only a little nearer. What sets two sections apart
is the style, the tempo and the mode, which are the same traits that tell the words. KEEP the voices (cheap), DROP T and A.

## Round 5: loops that get along (`pool.mjs`, `choose.py`)

Three things found so far go together. (1) Home's tune, chord and bass voices run through the track. (2) Only the three
clearest ways of each word, where clearest is by the sound and the notes on loops no ruler was taught on (`clear.py`:
"Open road" tells adventurous at 94 of 100, "Into the unknown" at 40). (3) 30 candidates a mix. The steering ruler reads
each word's loop once, the times move by whole phrases (a word keeps 0.7 to 1.4 of its asked time), and the kept track
has the least error plus UNITY x the distance of its neighbors' notes. Two arms: UNITY 0.1 with a crossfade of 1 s, and
0.4 with 4 s.
Prediction: by both halves 6 to 7 points, by the sound alone 17 (from 19.5). Neighbors 0.8 (arm 1) and 0.7 (arm 2).
Result of arm 1 (80 mixes): off by 4.7, uneven 5.0, largest right 98%, order 94%, lost 0.4%, slope 1.11, strength 0.97,
neighbors 0.76. By the sound alone 18.1, uneven 19.0: still over the line of 17. Why: in round 3 a visit reads by the
sound 61% as itself and 22% as home. With home's tune voice it reads 50 and 30. With home's three voices 48 and 32. So the
groundwork's "a voice tells nothing" is true for the notes half only. To the sound a shared voice pulls a visit to home.

## Round 6: no shared voices, the tune kept in every part (`sung`)

Idea: the parts share the tune itself, its key, its metre and its pulse, and whether there is a tune at all (in round 5,
17 to 22% of the parts had none). Each word keeps its own voices. Loops that get along (UNITY 0.3) do the rest. The second
arm (`r6ts`) keeps home's tune voice too, for the comparison. Crossfade 4 s in both.
Prediction: `r6s` by the sound 16 on uneven splits, by both under 6, neighbors 0.80. `r6ts` 18 and 0.72.
Result of round 5's other arms: UNITY 0.4 with a 4 s crossfade: off by 6.9, by the sound 22.3, neighbors 0.70. No choice among
candidates (`clear`: the three clearest ways and the asked times as they are): 9.7, uneven 8.7, sound 19.1, neighbors 0.84.
Result of round 6 (80 mixes): `r6s` off by 4.4, uneven 4.2, largest right 96%, order 88%, lost 1%, slope 0.92, strength 0.98,
neighbors 0.83. By the sound alone 16.5, uneven 19.2, slope 0.58; a visit now reads 71% as itself and 16% as home. On known
mixes the sound half itself is off by 14.7, uneven 15.9, slope 0.60: so this is near the most that it can say. `r6ts` 5.4,
uneven 5.7, sound 19.4, neighbors 0.77. KEEP `sung`, DROP the shared voices.
The yardstick (`yard.py`, 48 of the app's own long pieces): neighbors 0.27 apart, step 0.9 dB (worst tenth 3.2), hole -8.5 dB
(worst tenth -40). So the holes at our joins (-8.0, worst tenth -28) are no fault. The steps (1.6, worst tenth 6.3) are larger.

## Round 7: sound first, and each part at its own measured level (new mixes: 120, seed 152160)

Idea: weigh the clear ways more (CLEARW 0.5, from 0.15), choose from 60 candidates, UNITY 0.2. Every loop of the track is
measured ahead, as the app does (`--ahead`), so that the level steps less at a join. `r7a` is round 6 as it was, on the
same new mixes; `r7b` is the new form.
Prediction: `r7b` by the sound 16 on uneven splits against 18 for `r7a`; by both the same (about 4.5); steps near 1.2 dB.
Result (120 new tuning mixes). `r7a`, round 6 again: off by 5.2, uneven 5.1, order 83%, sound 17.8 (uneven 18.3), neighbors
0.80. `r7b`: off by 3.9, uneven 3.8, largest right 96%, order 94%, lost 0.6%, slope 0.98, strength 0.99; by the sound alone
14.3, uneven 13.4, order 63%; neighbors 0.82; variety 0.98; under 120 Hz -6.57 dB (today -5.96). KEEP: every share target and
the added sound line pass on the tuning mixes. The second judge (`judge2.py`: another kind, never used to choose) agrees:
notes 9.0 (its own error on known mixes is 8.7), sound 17.0 (its own 14.5); it reads today at 32.8 and 33.4.

## Final (unseen triples, pairs and seeds; written before the run)

The form is frozen: `sung`, the three clearest ways of a word, 60 candidates, UNITY 0.2, CLEARW 0.5, crossfade 4 s, measured
ahead. 200 tracks (seed 152200), beside `today` and `plain` (no candidates, no steering, the asked times) on the same mixes.
Mikey's two mixes: 30 tracks each (seed 152201), beside today's.
Prediction: 1 point worse than the tuning mixes.
Result, the frozen run (`final`, 199 of 200 tracks; today on the same mixes in brackets): off by 4.0 (30.9), uneven 4.1 (33.0),
largest right 97% (50), order 95% (14), lost 0.2% (37.5), slope 1.03 (0.15), strength 0.98 (0.51). By the sound alone 13.0 (34.8),
uneven 12.6. The second judge: notes 7.5 (32.2), sound 12.4 (33.9). Variety 0.95. Under 120 Hz -6.27 dB (-6.03). Neighbors 0.87
apart, loudness over a join 0.8 LU (worst tenth 3.1). At every join the metre, the home note and the pulse hold.
`plain`: 8.7, uneven 9.5, largest right 81%, order 66%, lost 5%, slope 0.80, strength 0.91, sound 14.3.
Mikey's mixes: glacial/merry/happy 50/30/20 reads 51/32/17, off by 3.3 (28.8), largest right in 30 of 30; the equal mix reads
36/34/29, off by 5.6 (32.5). Their neighbors are 0.96 apart.
The prediction (1 point worse than the tuning mixes) was right for the error: 3.9 to 4.0.

The track that failed (mix 136): its last part was gone. The test renderer was asked for each change half a bar before the
phrase line, and at 24 kHz it then missed the line in 14 of 29 joins, so the track slid by one phrase. Asked 1.5 s before,
it missed none of 29. `final2`, `fplain2` and `fmikey2` are the same tracks with that timing (results/final2.txt). Mikey's
clips are rendered at 48 kHz, where no join was late: the clips came out the same to the byte with the new timing.

## Where it stops

The share targets are met on the unseen set, so the rounds stop here. Not met: unity (target 6). What tells two words apart,
the style, the tempo and the mode, is also what sets two parts apart. Mikey's ears decide if it is one piece.

After the end, with no change to the form:
- `final2` (the timing fixed, 200 of 200 whole): off by 3.1, uneven 3.4, sound alone 12.7. The frozen run stays the main figure.
- The second judge learned from the ruler's own loops, so it is another method and not other data. `judge3.py` learned from 1,500
  loops that the ruler never learned from (results/third-judge.txt): notes 33.0 today, 9.8 plain, 5.0 full; sound 34.9, 15.6, 14.0.
  The table of clear ways was scored in part on those loops.
- The choice among 60 costs about 1.2 s a track on one core here, and the steering ruler is 360 MB as it is.
- A blend inside one loop is not measured: the ruler cannot read one. Rounds 1 and 2 do not show that blends fail.
- Mikey's page: today's clips now play as long as the new clip of the same mix (107 to 123 s, 901 s in all).
- The mix check on 24 full renders of each kind (results/mixcheck.txt, today then the form): bass against the mids 14.7 and 13.4 dB,
  low mids 12.2 and 11.5 dB, low hits -0.5 and 0.4 dB, clicks 6 in 2 tracks and 6 in 4. One of the form's six clicks is on a join, at -69 dB.

# Phase 2: one piece, for the plain form (120 tuning mixes, seed 152170; the plain form there: neighbors 0.93, uneven 7.9, sound 15.5)

## Round 8: one tempo (`onetempo`)

Result: neighbors 0.81 (nearer in 68% of the mixes). Error 13.2, uneven 12.8, largest right 89%, lost 14%, sound 19.7. The prediction
(0.88 and 14) was right about the shares and too careful about the parts. DROP as it is: error and lost words are over the floor.
Where it breaks: where the tempo lies inside every way's band the error is 10.2, and where it lies 0.12 octaves off or more, 17.1. And
the vague ways: "Out to sea" loses its word in 67% of its visits (clearness 0.63), "Late-night keys", "Far-off pulse", "Ocarina by the
fire" and "Under the water" in 33 to 42%. The ways with a clearness of 0.75 or more hold.

## Round 9: near ways from a fixed table (`near`)

Result: neighbors 0.83 (0.10 nearer, 95% range 0.07 to 0.13; nearer in 63% of the mixes, the same in 12%). Error 8.8, uneven 9.1,
largest right 86%, lost 4.5%, slope 0.95, sound 16.4. Better than the prediction (0.87 and 10). KEEP: it meets every target.

## Round 10: one layer that holds (`holdair`, `holdbass`)

Result, texture: neighbors 0.88 (0.045 nearer, 95% range 0.03 to 0.07; nearer in 56%, the same in 18%). Error 8.1, uneven 8.2, lost 3.9%, sound
16.4. Alone it is short of "clearly better", but it costs nothing. KEEP. Bass: neighbors 0.92 (the range touches zero), and 0.7 dB
more energy under 120 Hz. DROP. The prediction was right for the texture and too hopeful for the bass.
One tempo was also tried on top of the near ways, on paper only: joins that change tempo fall from 41 to 40 or 42%, because slow words and fast
words have no band in common. Not rendered.

## What passed, together (`nearair`): near ways, and home's texture through the track
Prediction, before it was heard: neighbors 0.80, uneven 9.5, sound 17.

Result: neighbors 0.78 (nearer in 78% of the mixes), error 9.3, uneven 9.5, lost 6.2%. But by the sound alone 17.9 against 15.5 for plain, 2.4
points worse, and the plan allows 2. So it fails by the plan's own rule, narrowly. The form that goes on is `near` alone: it passed every line.

## The last run on the FINAL groups (written before it)

`near` is the form, beside `p0`: 200 mixes, seed 152210; Mikey's two mixes, 30 each, seed 152211. `nearair` runs on the same 200 for the
comparison only, and it cannot become the form by this run. Prediction for `near`: neighbors 0.84 against 0.93, uneven 10, largest right 80%, lost 6%.
Result on 200 unseen mixes (plain in brackets): neighbors 0.87 (0.94), 0.07 nearer (95% range 0.05 to 0.10); nearer in 59% of the mixes, the
same in 14%. Error 8.6 (7.2), uneven 8.7 (7.2), largest right 87% (88), order 65% (68), lost 6.1% (4.5). Sound alone 15.3 (13.0).
By the plan's rule it is NOT clearly better. The gain is real, and every share floor holds. But three lines are missed, each narrowly: 0.87 where
0.85 was asked, nearer in 59% where 60% was asked, and the sound 2.3 points worse where 2 were allowed. The tuning mixes flattered it (0.83).
So there is no second page for Mikey. `album2.mjs` and `page2.html` can make it, if he asks. The plain form stays as it is, and near
ways are a small option for item 149: a fixed table, no ruler.
Mikey's two mixes (60 tracks): neighbors 0.95 against 1.00 for plain, error 6.0, the largest word right in all of them. The third judge agrees on the
shares: plain 8.1 by the notes and 14.2 by the sound, near ways 9.5 and 16.2 (results/final-near.txt).
`nearair` on the same 200, for the comparison only: neighbors 0.84, nearer in 76% of the mixes, uneven 8.9, lost 6.2%, sound alone 16.6 (plain 13.0). It
meets the unity target and fails the sound line by more (3.6 points, 2 allowed). So closer parts cost clear words by the sound, each time.
Phase 2 ends here.
