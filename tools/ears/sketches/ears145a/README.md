# Ears 145a sketch (piles 14 and 15)

One sketch from the nine cards of piles 14 and 15 (queue item 145a), never in
the app. The wiki's "Ballad Falls/What the ears found/The third synthesis",
"Piles 14 and 15", has the evidence and the measurements.

**breathTempo**: every layer leans in and relaxes together. The mean tempo
stays the same. With the lever off, the build plays the app's sound bit for bit.

| `"set"` | What |
|---|---|
| `"tempo.BREATH": 0.02` | how far the tempo leans either way: 0.02 is the gentle clip, 0.04 the deep one |
| `"tempo.BREATH_BARS": 8` | the bars of one lean and its return. Eight is a guess, not measured |

Rebuild the clips as `../ears135b/README.md` says, with this folder's patch,
`jobs/breathTempo.json` and `clip_plan.json`.

**In the app since item 146** (`core/src/generator/breath.rs`), where no two
breaths are the same. `jobs/breathTempo-core.json` has the clips from the core
itself: one loop for 2:32 each, gentle, deep and without. It needs no patch.

**A limit:** only the beat moves. Note lengths and the echo keep the steady
tempo. `player/mod.rs` still works out a jump, a track's end and the next loop
from an even step. A build must handle those.
