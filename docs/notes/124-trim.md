# 124b: the trim stops at its checks

Item 124b says: "If the estimate cannot meet the 10-second check, stop.
Leave a note with the numbers." It cannot. Two other checks also cannot
hold under the standard as decided. The code is in the draft PR, not
merged.

## What is built (the draft PR)

- **The trim** (`core/src/trim.rs`): one fixed gain a loop, after the bus
  compressor and before the limiter. It meters the first 60 s of the loop,
  then corrects once, at 0.5 dB a second at most, and holds. It keeps the
  loudest peak within the 3 dB budget. All its numbers are in
  `data/loudness.txt`.
- **The estimate at load** (`core/src/generator/level.rs`): each layer's
  power from its notes (the `[longform loudness]` table), weighted. It
  also predicts the peak against the level. It was fitted on 329 loops of
  corpus seeds 1 to 6 (`tools/trim-fit.py`), not on the checks' corpus.
- **The readings** go to the page: `Core::trim`, `dl_trim`,
  `dl_player_trim`, and the worklet's `pong` (`loudness`).
- **The checks** are a tool: `node tools/trim.mjs --check`.

## What was measured

Corpus 20261009, 100 loops, 2 minutes each, stereo, full quality, with
ffmpeg `ebur128=peak=true`. "Exact" is an experiment. Each loop was
rendered twice, the second time with the trim from the first pass. A
render ahead, or 124c's first pass, gives this. "First 10 s" is the mean
short-term loudness from 3 s to 10 s (full windows only). It is read
against the loop's level over its 2 minutes.

| Check | Asked | The estimate (this PR) | Exact |
|---|---|---|---|
| Within 1.0 LU of the loop's target | 95% | 55% | 98% |
| Within 2 LU | all | 88% | 98% |
| First 10 s within 2 LU | 90% | 67% | 80% |
| The limiter takes 3 dB at most | all | 69 loops pass | 53 loops pass |
| The median loop limited | 5% of the time at most | 83% | 100% |
| Loudness range within 0.5 LU of `main` | all | 48 loops pass | 80 loops pass |
| The trim's fastest move | 0.5 dB/s | 0.500 | 0.500 |
| True peak | -1.0 dBTP at most | -1.091 | -1.091 |

The estimate against the first minute measured: sd 1.6 dB in this run.
At no trim, on the 329 fit loops, its sd is 1.0 dB. Per-voice offsets,
the bass lift, the loop's extra parts (organ, wash, glass, bells) and the
tempo did not make it better out of sample.

## Why the checks fail

1. **The estimate is about 1 dB off (sd).** So the first minute plays off
   its level. Then the correction moves the level inside the loop. That
   raises the loudness range (up to 3 LU over 2 minutes).
2. **The first 10 s is quieter than the loop on 20% of loops, even with an
   exact trim.** Late floors (the drums and bass arrive after up to two
   minutes) and sparse openings play under the loop's level. One fixed
   gain a loop cannot change that, and the item says the dynamics stay.
3. **The limiter cannot rest on most loops at -14 LUFS.** On `main`'s 100
   loops the median true peak is 15.4 dB over the level. The 10th to the
   90th percentile is 12.0 to 17.6 dB. Under a -1.0 dBTP ceiling, -14
   LUFS leaves 13 dB. So 76 loops of 100 need the limiter on their peaks,
   and 42 need more than the 3 dB budget. The limiter rests on 24 loops at
   -14 LUFS, 42 at -16 and 81 at -18.
4. **The correction can break the budget.** The first minute's peaks are
   not always the loop's loudest. A correction can raise the trim from
   them. Then a later peak takes the limiter past 3 dB (47 loops in the
   exact run).

## What needs a decision (Mikey)

- **The limiter, against the target.** At -14 LUFS the limiter takes up to
  3 dB off the peaks of three loops in four. Is that the sound you want?
  The other choice is a lower target, so that the limiter rests more often.
  This is a listening question: it needs an album at -14 against the same
  loops at -16.
- **The first 10 seconds.** One loop in five opens quieter than it plays
  later (a late floor, a sparse start). Is that the loop's own build, as
  it is now? Or must a loop open at its full level for the listener who
  presses next?

## What is left after the decision (technical)

- A render ahead for the live app. The core makes the same samples each
  time, so a second core can measure the loop's first seconds before the
  loop starts. The weakest device (the Lenovo tablet) renders Lite at 2.0
  to 3.1 times real time. So 10 s of audio costs it about 3 to 5 s. A Worker can
  measure the next loop while this one plays.
- With an exact level, the 60 s correction is not needed, and it only
  harms (points 1 and 4). It can go.
- The baseline, the goldens and the seeds are not updated in the draft:
  the trim moves every render's level, so their hashes move.
