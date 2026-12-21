# Ears 135b sketch (batch two of the third synthesis)

One sketch from batch two's 12 cards (queue item 135b), never in the app. The
wiki's "Ballad Falls/What the ears found/The third synthesis", "Batch two",
has the evidence and the measurements.

**highPedal**: one high note stays while the chords change under it. It is the
key's fifth or its tonic, whichever is in the chords for longer. It lies in the
lowest octave over the chords' top note. A chord with a note a semitone from it
goes without. The note plays on colorTone's block, so it takes no voice, and it
replaces colorTone's colors.

| `"set"` | What |
|---|---|
| `"color.PEDAL": 1` | turns it on |
| `"color.PEDAL_REL": 1.1` | its level against the chord layer. 1.1 puts it 8 to 11 dB under the layer (the records' middle is 9) |
| `"color.PEDAL_BEAT": seconds` | 0 holds it. Else it is struck again at this interval. The clips use two beats |

`jobs/` has the job list and `clip_plan.json` the clips.

## Rebuild the clips

Work in a copy of the repo, so that the patch never lands in a branch:

```sh
mkdir -p ~/ears135b/sk ~/ears135b/r && git archive HEAD | tar x -C ~/ears135b/sk
(cd ~/ears135b/sk && patch -p1 < tools/ears/sketches/ears135b/ears135b-sketch.patch)
(cd ~/ears135b/sk/core && cargo build --release --locked --features sketch --example dlrender)
node tools/clips.mjs tools/ears/sketches/ears135b/jobs/highPedal.json ~/ears135b/r/highPedal --bin ~/ears135b/sk/core/target/release/examples/dlrender
python3 -P tools/ears/sketches/ears13/make_clips.py tools/ears/sketches/ears135b/clip_plan.json ~/ears135b/r CLIPDIR
```

## Two traps

- **Choose a loop by what plays, not by its progression.** In corpus loop 184
  the chords play in 2 of 8 bars, so the note was silent for 31 of 45 seconds.
- **A level against the chord layer is not a level in the mix.** In loops 154
  and 144 the note was 21 and 25 LU under the mix, because their chords are
  quiet there.
