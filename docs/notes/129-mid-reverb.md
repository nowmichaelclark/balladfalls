# 129: the mid reverb's allpasses stop at the long pieces' step check

Item 129 asked for two changes to the mid reverb: the side's four allpasses
after the mid's six combs (a denser tail), and a comb lowpass with no peak
(no ring near its corner). The lowpass alone shipped in #71 (v236), was
reverted (v237) when CI's full table found one more arc past the step, and
ships again in v238 under item 130's margin (Mikey, 2026-12-06). The
allpasses lose the step check in every form tried (below), and wait for
Mikey's ears. The full form is on the branch `claude/129-full-form`
(commit 317958d).

## The numbers

The tail: `cargo test --lib -- --nocapture reverb_tail` in `core/`, the
mid reverb's impulse response at the middle space (feedback 0.74, lowpass
2.7 kHz), full quality. Echo density is Abel and Huang's (1 is as dense as
noise), early 0.05 to 0.15 s, late 0.15 to 0.4 s. T60 is in seconds.

| Form | Density early / late | T60 300 Hz | 1 kHz | 1.8 kHz | 2.3 kHz |
|---|---|---|---|---|---|
| main (Q 1 dB, bare combs) | 0.03 / 0.24 | 1.4 | 2.0 | 3.4 | 3.5 |
| shipped: Q flat (Butterworth) | 0.09 / 0.16 | 1.2 | 1.1 | 0.8 | 0.7 |
| full: Q flat and four allpasses | 0.45 / 0.96 | 1.2 | 1.1 | 1.0 | 0.8 |

The step check: `arcChecks` with wander 0, run locally on each build (the
same figures as CI's table). "No step past 2 LU between neighboring units
of the loop's own notes, 3 LU between any". Each cell is own / any, in LU.

| Form | 1877895177, 64 bars | 176315227, 1024 bars |
|---|---|---|
| main | 1.97 / 1.97 | 1.95 / 2.99 |
| Q flat (shipped) | 1.97 / 1.97 | 1.94 / 2.99 |
| full | 1.97 / 1.97 | 1.99 / **3.28** |
| allpasses alone (Q 1 dB) | | 1.99 / **3.27** |
| Q flat, allpasses at half gain | | 2.01 / **3.23** |
| Q flat, allpasses at gain 0 (a 49 ms delay) | | 1.98 / **3.16** |

Bold fails. These two arcs were run locally. CI's full table (run
47613743585, on `main` at e1f9a8b with the lowpass alone) lost the check on
one more: 2541830973 at 256 bars, 2.02 LU against the 2 LU limit for the
loop's own notes, which `main` at 4b953c0 kept. So even the lowpass alone
crosses the step, as item 126's 4 dB and item 127's shelf did.

The step is unit 65 to 66 of 176315227: unit 65 sits 3.3 LU
under the loop as itself on `main`. Any change to the reverb's timing moves
each unit by about 0.1 LU, and here that crosses the limit. The same arc
stopped item 127.

The cost on Lite: 12 corpus loops of 60 s, one core, three runs each. Main
took 16.8 to 17.8 s, the full form 17.0 to 17.6 s. The four allpasses cost
less than this timing resolves. The lowpass alone adds no work.

## The decision for Mikey

Item 130's margin (0.3 LU over main's own step) lets the lowpass ship. The
full form steps 3.28 LU on 176315227 at 1024 bars, within main's 2.99 +
0.3, but its other arcs are not measured. If Mikey hears C as better, a
Build session ships it from `claude/129-full-form` and reads CI's table.

Clips: `~/Music/Ballad Falls clips/mix 4 mid reverb 2026-12-06/`
(`index.md` there).
