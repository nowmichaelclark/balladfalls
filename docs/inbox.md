# Inbox

Write ideas for later here, one line for each idea. A session that has an
idea outside its item writes it here and goes on. Bird's-eye sorts the lines:
an idea becomes a queue item, or it stays, or it leaves. This file follows
Broken Friends' `plan/inbox.md`.

- Each sound's share, vibe by vibe (Mikey, 2026-11-17, after the Batch 6 Album): tune how often a sound plays mood by mood across the vibes, some leaning into it (the soft twang, say) and some away. The real share of loops then follows. Not before the vibes are looked at one by one.
- 84b's 88 far-off held chords: maybe a later item, maybe never ("having differing kinds of music is okay"). If it is ever wanted, find a flip-free way to read their octave.
- More nuance in the fiddle, accordion and drone (Mikey liked them as they are). Not now.
- New instruments are welcome again (Mikey, 2026-10-09). Build the ears-approved sounds in the core one at a time, with the refusal and level checks (`docs/BIRDSEYE.md`, State). Take inspiration only from wholesome, comforting music.
- SIMD in the core (brain, 2026-11-02): four samples at once in the voices, filters and mix, in wasm (SIMD128) and natively (NEON, SSE2), for promise 2 and the weaker phones. Bit-identity holds only with the same operations in the same order per lane (no fused multiply-add, no reordered sums), proven on the goldens on every target. Worth an item once phase 3 is done, or sooner if a phone needs it.
- A native Android app's own audio (AAudio through Oboe, a fast core, a high priority) belongs to its platform phase.
- The melody twang (Mikey, 2026-11-11: after 1.0): batch 6's twang voice playing the tune, beside session 09's chord twang.
- A sketch voice for a layer (`docs/archive/notes/83-sketch-voice.md`): option 1, sketches stay channel sources until an ears session needs a voice's note-by-note play (brain, 2026-10-31).
- Stems for video makers (2026-11-30, from item 124): an export of each layer on its own, so an editor can duck the tune under speech. The export can already mute each of the five layers, but the master's compressor hears the whole mix, so the stems would not sum to the full mix exactly.
- An "unmastered" 24-bit export for film mixers (2026-11-30, from item 124): no trim and no limiter, with headroom. Only if someone asks; the -14 LUFS file limits peaks by 2 dB at most (item 124c).
- The meter's comments name ITU-R BS.1770-4 (`core/src/blocks/meter.rs`, `core/README.md`). BS.1770-5 is the version in force (approved 2023-11-22, https://www.itu.int/rec/R-REC-BS.1770-5-202311-I). For mono and stereo, its Annex 1 and 2 state what meter.rs does. That is 400 ms blocks with 75% overlap, gates at -70 LKFS and 10 LU under, and 4x oversampling for the true peak. Its new parts are for BS.2051 layouts and object audio. -5 lists no changes from -4, so the delta is not checked. A core session can update the comments (verify, 2026-12-13).
