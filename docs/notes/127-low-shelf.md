# 127: the master's low shelf stops at the long pieces' step check

Item 127 asked for one low shelf on the master, about -3 dB below 350 Hz.
The shelf is built (PR #68, a draft): Chromium's low shelf after the bus
compressor and before the trim. It does not merge, because no depth of 1 dB
or more keeps the long pieces' table. Mikey decides (below).

## The numbers

Arcs: `arcChecks` with wander 0, run locally on each build (the same figures
as CI's table at -2 dB). The check: "no step past 2 LU between neighboring
units of the loop's own notes, 3 LU between any". Each cell is own / any,
in LU. Trim: fusk-thouth (corpus 20261009 #59), off its target in LU, limit
2. Low mids: `mixreview.mjs --corpus 20261009:64`, dB against the mids
(Mikey's records: -2.0).

| Shelf | 1877895177, 64 bars | 176315227, 256 | 176315227, 1024 | 2541830973, 1024 | fusk-thouth | Low mids |
|---|---|---|---|---|---|---|
| main (0 dB) | 1.97 / 1.97 | 1.95 / 2.61 | 1.95 / 2.99 | 1.80 / 1.80 | -0.30 | 12.8 |
| -1.0 dB | **2.06** / 2.06 | 1.93 / **3.01** | 1.93 / **3.37** | 1.93 / 1.93 | -1.05 | 12.1 |
| -1.5 dB | **2.10** / 2.10 | 1.92 / **3.22** | 1.97 / **3.58** | 2.00 / 2.00 | -1.44 | 11.8 |
| -2.0 dB | **2.15** / 2.15 | 1.91 / **3.45** | **2.09** / **3.79** | **2.06** / 2.06 | -1.82 | 11.4 |
| -3.0 dB | **2.26** / 2.26 | 1.89 / **3.92** | **2.35** / **4.24** | **2.19** / 2.19 | **-2.57** | 10.7 |

Bold fails. CI's table at -2 dB (PR #68) lost the check on 4 of 47 arcs.
The steps grow with the depth. On `main`, 176315227 at 1024 bars is already
2.99 LU against the 3 LU limit, so any cut of the low end crosses it. At -3
dB the trim fails too (fusk-thouth's late floor opens at 63 s, after the
render ahead's window).

## Why the steps grow

The shelf takes more from units with the bass and the kick than from units
without them. So the spread between units widens. The check was written for
what a loop plays (notes, hits). The rules do not ask a tone change to pass
it, but CI's table holds the merge on any lost check.

## The decision for Mikey

1. Keep the check as it is for a tone change: item 127 does not ship.
2. Let a tone change widen the step. For example, set the "any" limit to
   4 LU, or judge the check against `main` with a margin. Then -2 dB ships,
   or -3 dB with a change to the trim's window.

Clips for the ears: `~/Music/Ballad Falls clips/mix 2 low shelf
2026-12-06 (2 dB)/` (A as now, B -2 dB, D -3 dB, C -5 dB as 2B).
