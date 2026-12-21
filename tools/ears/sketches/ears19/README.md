# Ears 135 sketches (the third synthesis)

Three sketches from the 19 moose cards (queue item 135), never in the app.
The wiki's "Ballad Falls/What the ears found/The third synthesis" has the
evidence and the measurements.

| Sketch | What | Where it is |
|---|---|---|
| openFifths | the chords that sound are root, fifth and octave (a 9 for a fourth note), no third. The slot keeps its thirds, so the tune, the bass and the texture do not move | `ears135-sketch.patch`, `"set": {"chords.OPEN": 1}` |
| swellBass | a bass note of 0.5 s or more rises in a straight line over 0.36 s, or 45% of the note if that is shorter. Chugs keep the strike. The `fifths` and `rhodesbass` voices do not change | the patch, `"set": {"bass.SWELL": 0.36}` |
| chordPulse | the whole chord layer swings in level, loudest on the beat | `chordPulse/`, `"sketch": true` with `"set": {"pulse.RATE": Hz, "pulse.DEPTH": 0.57}`. It needs the patch's constants |

`jobs/` has the job lists and `clip_plan.json` the clips.

## Rebuild the clips

Work in a copy of the repo, so that the patch never lands in a branch:

```sh
mkdir -p ~/ears135/sk && git archive HEAD | tar x -C ~/ears135/sk
(cd ~/ears135/sk && patch -p1 < tools/ears/sketches/ears19/ears135-sketch.patch)
cp tools/ears/sketches/ears19/chordPulse/{block.rs,where.txt} ~/ears135/sk/core/sketch/
(cd ~/ears135/sk/core && cargo build --release --locked --features sketch --example dlrender)
node tools/clips.mjs tools/ears/sketches/ears19/jobs/openFifths.json ~/ears135/r/openFifths --bin ~/ears135/sk/core/target/release/examples/dlrender
python3 -P tools/ears/sketches/ears13/make_clips.py tools/ears/sketches/ears19/clip_plan.json ~/ears135/r CLIPDIR
```

Run the second command for each of the four job lists first. Render to the
disk, not to `/tmp`: `/tmp` is in RAM, and 1.6 GB of renders there pushed
the swap over 4 GB.

## Two traps

- **`--pin sketch.<setting>` does nothing.** A pin only changes a setting that
  the loop sends, and no loop sends a sketch's own settings. `dlrender` does
  not say so. Use a constant (`core/src/tuning.rs`, `"set"`), as here.
- **The tune follows the chord's notes.** A sketch that changes the slot's
  notes changes the melody too, and then the A/B compares two tunes.
