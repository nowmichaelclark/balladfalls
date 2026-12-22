# Item 137 (swellBass): one long piece past the step check

PR #108 is built, and its CI is green. It is not merged, because one piece
does not pass the arc's step check as the merge policy states it.

- **The piece:** corpus 20261009 #10, doan-kaith, as an arc of 64 bars
  (`GJgm7vBF_BHAI1`). The step is at 2:23, where the release goes into the
  return.
- **The numbers:** `main` steps 1.97 LU there. With swellBass it steps
  2.14 LU. The fixed limit is 2 LU. Item 130's margin (main's step plus
  0.3 LU) would allow 2.27 LU.
- **Why the margin does not apply:** it asks for the same notes hash. The
  hash reads every value of a note, and the rise is one of them. All 929
  notes have the same time, pitch, length and velocity as on `main`. Only
  the rise of 90 bass notes differs.
- **Why the table's job is green:** the step check already fails on one raw
  piece on `main` (seed 2541830973, 256 bars), so the job does not count the
  check as lost. The log names this piece under "past the margin".

**The decision (Mikey):** is the step in the clip fine? If yes, a rise
counts as a tone change, and the margin applies. Then merge PR #108, and
make the hash in `tools/longform-played.mjs` (`arcChecks`) leave out the
rise in a PR of its own. If no, the bass keeps its strike in that place, or
the return comes in louder.
