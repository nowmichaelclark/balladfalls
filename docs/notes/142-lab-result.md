# Item 142: the same sound with less work on phones (a Lab, lost)

Research, lab mode, 2026-12-25. This note is the record of the result. It
moves to the wiki as `Experiments/Less work on phones, the same sound` when a
session can reach the hub. This session could not: auto mode refused to
attach `nowmichaelclark/hub`.

## Decision

**The idea loses.** The hypothesis was: the full-quality render costs at
least 5% less, with the same bits. All the bits are the same. The player's
time for a block fell 4.0%, under the 5% line.

## Where it is

Branch `lab/142-phone-work`, from `main` at `ba80479`. It never merges.
Item 146 changes the core later, so compare with `ba80479`.

1. `58020fc`: `Up::process` sums four outputs at a time
   (`core/src/resample.rs`).
2. `a37e7d9`: the downsampler's FFT takes its bit reversal from a table and
   runs its butterflies over split slices.
3. `f2c14c1`: each envelope segment's step is worked out once and kept
   (`core/src/param.rs`, `Param::fill`).

## Same bits

Each of the three changes, and all together, gave the same hashes as
`ba80479` on the wasm player:

- the 21 golden lists, mono and stereo.
- corpus 20261009, loops 0 to 39, 45 s each: full mono, full stereo and lite.

All three together also gave:

- the 21 golden lists native on x86_64, mono and stereo.
- the core baseline's `loops`, `stereo` and `player` parts: nothing moved.
- `cargo test --release --locked`: passed.

Not run: the other golden targets, the voices and refusals parts of the
baseline, `clippy`.

## Time for a block

Measured in a **cloud container** (4 vCPU Xeon at 2.1 GHz), not moose, with
Node 22.24.0. `tools/lab142-bench.mjs` (on the lab branch) plays each loop
on each build in turn. It keeps each block's least time.

```sh
node tools/lab142-bench.mjs base=base.wasm base2=base2.wasm sat=sat.wasm all=all.wasm --n 12 --runs 9
```

| Full quality, corpus 20261009:12, 45 s, 9 runs | us a block | change |
|---|---|---|
| `ba80479` | 94.6 | |
| a copy of `ba80479` (the control) | 94.6 | +0.1% |
| both saturator changes | 91.3 | -3.4% |
| all three | 90.7 | -4.0% |

The control stayed within 0.8% on every loop. All three saved 2.2% to 6.2%
loop by loop (median 4.65%). Two of the 12 loops reached 5%.

A first pass with 5 runs gave each change alone. It had no control, and
single loops swung by up to 9%, so read it roughly:

| Full quality, 5 runs | change |
|---|---|
| upsampler alone | -1.8% |
| FFT alone | -1.3% |
| both saturator changes | -4.2% |
| envelopes alone | -0.4% |
| all three | -4.6% |

Lite does not use the saturator. With 5 runs, envelopes alone gave -1.3% and
all three -0.5%. That is inside the noise: no gain on Lite was shown.

## Instructions

Native x86_64, `dlrender --corpus 20261009:6 --seconds 20` under callgrind.
The counts do not depend on the machine's load.

| | `ba80479` | all three |
|---|---|---|
| the whole run | 41.06 G | 39.01 G (-4.98%) |
| the saturator (up and down) | 4.63 G | 2.82 G (-39%) |
| `pow`, all callers | 0.49 G | 0.30 G |
| `Param::fill`, its own | 3.35 G | 3.37 G |

## Why

- **The saturator** did get cheaper, by about 39% of its instructions. But it
  was only 11% of a render.
- **The envelopes** have little to save. A block still works out its first
  value with `pow` or `exp`, or the bits would change. Only the step's call
  goes: under 0.5% of instructions.
- `Param::fill` is 9% of a render with what it calls. Most of it is the loop
  over the samples, not the step. That is a new lead (`docs/inbox.md`).

## Limits

- No phone was measured. `speed.html` on the Moto was for a win only.
- The wasm file grows by 2.7 KB with all three (1,135,254 to 1,137,985
  bytes).
- The saturator changes are exact and save 3 to 4% of a full render. They
  are on the branch if a later item wants them.
