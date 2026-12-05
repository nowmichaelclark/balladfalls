# 128: a gentler FM attack (lab, 2026-12-05)

Each FM note rises exponentially from 0.0001 to its peak in 3 to 6 ms. The
rise ends in a sharp corner, and the mix hears the corner as a click
(`core/src/blocks/fm.rs`, `strike`). A straight ramp cut the clicks, but
Mikey preferred 1A, as it plays now. This lab keeps the fast exponential
rise and rounds only its top. No app code changed.

## For Mikey's ears

The clips are in `~/Music/Ballad Falls clips/fm attack 2026-12-05/`, with
an `index.md`. Three loops, three clips each, all at the same loudness:

1. **koath-kui** (#22), 16 s. The mix review's click is at about 6.5 s.
2. **woth-rul** (#14), 32 s. Strummed FM chords. Clicks at about 3.7 s,
   6.6 s and 29.7 s.
3. **mu-meth** (#3), 30 s. The kalimba. Do its plucks keep their snap?

In each set, A is the loop as it plays now. B rounds the top of the rise.
C rounds it a little more. For each set, say A, B, C or "same". A Build
item follows your pick.

## The shapes

Every shape rises along the same exponential curve as now. "Round" leaves
the curve at half the peak. Then it follows a parabola that starts with
the curve's slope and ends flat at the peak, so there is no corner.
"Rounder" leaves the curve at 0.3 of the peak. "Long" is today's curve
over twice the time. "Longround" is both.

| Shape | Peak (attack 3 ms) | 90% of peak | Peak (attack 6 ms) | 90% of peak |
|---|---|---|---|---|
| now | 3.0 ms | 3.0 ms | 6.0 ms | 5.9 ms |
| round (B) | 3.5 ms | 3.2 ms | 7.0 ms | 6.3 ms |
| rounder (C) | 4.4 ms | 3.7 ms | 8.7 ms | 7.3 ms |
| long | 6.0 ms | 5.9 ms | 12.0 ms | 11.8 ms |
| longround | 7.0 ms | 6.3 ms | 14.1 ms | 12.7 ms |

Computed for velocity 0.8. The times scale with the attack.

## What was measured

Each shape has a scratch build of `dlrender` (branch `lab/128-fm-attack`,
built in `core/` with `FM_SHAPE=<shape> cargo build --release --features
sketch --example dlrender`). The same 24 corpus loops for each:

```sh
node tools/mixreview.mjs --corpus 20261009:24 --seconds 40 --stems --attacks --jobs 4 --dlrender <bin>
```

The corner of each note start (the `--attacks` ratio: a smooth start reads
1 to 5), median and 90th percentile:

| Voice (notes) | now | round | rounder | long | longround |
|---|---|---|---|---|---|
| fm (2207) | 12.6 / 41.0 | 3.5 / 6.6 | 3.2 / 5.5 | 9.1 / 25.9 | 3.0 / 5.7 |
| kalimba (90) | 40.6 / 71.3 | 8.1 / 24.7 | 6.4 / 24.1 | 15.8 / 60.8 | 5.8 / 14.1 |
| knock (178) | 41.6 / 76.1 | 7.7 / 11.8 | 6.0 / 9.3 | 24.3 / 62.4 | 5.7 / 7.8 |
| lowbell (34) | 5.8 / 33.0 | 5.2 / 7.5 | 5.2 / 7.5 | 5.8 / 16.8 | 5.2 / 7.5 |

The other voices did not change. The mix review's straight ramp took fm
from 12.1 / 39.7 to 4.2 / 9.8 on 12 loops. By this measure, "round" is
as smooth.

The fidelity scanner (`tools/fidelity.mjs --corpus 20261009:N --seconds
30` or `40`):

- koath-kui (#22): now one click, ratio 15.9 at 20.536 s. Every other
  shape: no click.
- woth-rul (#14): now three clicks, ratio 12.1 to 13.2, after FM chord
  notes. Round: no click.
- #6, #11, #13 and #20: no click now or with round.

The "now" build renders koath-kui as the mix review's 1A did. The two
clips differ by at most 1.2e-7, which is the 24-bit rounding of the FLAC.

## Decision

"Long" loses: a longer exponential ramp keeps its corner (fm p90 25.9), and
it delays every note by 3 to 6 ms. "Longround" is no smoother than "round"
for fm, and twice as slow. "Round" and "rounder" both remove the corner and
keep the timing within 0.2 to 1.4 ms of now. They wait for Mikey's ears:
B is the closest to the sound he chose.

## For the Build item

- The change is in `strike` only: one exponential ramp, then eight linear
  ramps along the parabola. The envelope then needs 14 events, so it becomes
  a `Param<16>`, and `release` must take that size. The kalimba and the
  knock share `strike`, so they change too.
- The decay ramp after the peak starts later by the extra time. The lab
  keeps it at least 10 ms after the peak.
- Not measured here: the cost on a phone (eight more events for each FM
  note), the voice loudness check, and the goldens. Every FM render
  changes, so the goldens need a new reference.
- The wiki article is "Ballad Falls/Experiments/A gentler FM attack".
