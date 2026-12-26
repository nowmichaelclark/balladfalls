# Lab 152: do the shares of a mix sound true?

A lab branch. It never merges. `PLAN.md` has the question, the ruler, the controls and the target, written before any
result. `ROUNDS.md` has each round: idea, prediction, result, keep or drop. `results/` has the output. The article is in
the wiki: "Ballad Falls/Experiments/Do the shares of a mix sound true".

The files, in the order of the work (DIR is a scratch folder for jobs, sound measures and rulers):

| File | What it does |
|---|---|
| `sets.mjs` | the ten words, the splits, the tuning set (DEV), the unseen set (FINAL), Mikey's two mixes |
| `teach-jobs.mjs`, `parts.mjs`, `notes-jobs.mjs` | loops with known words, to teach and to prove a ruler |
| `notes.mjs`, `ears.py`, `hear.py`, `hear-tracks.py` | the notes and the sound of a loop or a track as numbers |
| `slots.mjs`, `slotweights.py` | which trait of a way makes its word heard |
| `ruler.py`, `ruler2.py`, `prove2.py`, `freeze.py` | the ruler, its proof and its frozen form |
| `judge2.py` | a second judge of another kind, never used to choose anything |
| `methods.mjs`, `mix-jobs.mjs` | the ways to make a mix |
| `clear.py`, `pool.mjs`, `choose.py` | the clearest ways, the candidates, the choice and the times |
| `measure.py`, `quick.py`, `noword.py`, `jumps.py`, `tunes.mjs`, `yard.py` | the figures |

The core has lab changes that must not merge as they are: `mix=` and `by.LAYER=` in a request, and `--then` and `--cross` in
`dlrender` (a track of loops that follow each other, each measured ahead with `--ahead`).

`album-key.json` is the key of Mikey's page (he answered all eight clips on 2026-12-26). `basses.mjs` lists the bass voices that the clips
played, from dlrender's `--calls` (results/page1-basses.txt).
