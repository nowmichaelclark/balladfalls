# Lab 148: several ways for each word, and a better mix (never merges)

The result is in the wiki: "Ballad Falls/Experiments/Several ways for each word". `PLAN.md` was
written before any result. From this branch's root, after `tools/build-core.sh --tools` and
`cargo build --release --example dlrender --locked` in `core/`:

1. `node lab148/faults.mjs happy,joyful 300`: the faults, and how often a recipe reaches its way.
2. `node lab148/jobs.mjs jobs.jsonl`, then `CLAPLIB=lab148 python lab148/hear.py jobs.jsonl heard DLRENDER 0/4`
   (and 1/4, 2/4, 3/4). It needs torch, transformers, librosa, scikit-learn, and the model's files in `lab148/clap`.
3. `ARMS="today ways both" MIX=1 python lab148/judge.py jobs.jsonl heard`, and `noleak.py`: the judges on sound.
   Judge 3 in `judge.py` ("taught by today") leaks: the arms share seeds. Read `noleak.py`'s figures.
4. `node lab148/dialmix.mjs 0/2 a.jsonl`, `dialmix2.mjs`, then `dialmix.py`: the mixes on the ten dials.
   `soft` and `one` in `dialmix2.mjs` were added after the first results.
5. `node lab148/album.mjs`: the ten loops for Mikey. `album-key.json` is the key.

What was heard: 2,216 loops. The `leans` arm has 20 loops a word on sound, not 40. The renders are not kept.
`data/vibes.txt` has 42 more recipes here, only to test the `leans` arm.
