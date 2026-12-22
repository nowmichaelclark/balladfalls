# Inbox

Write ideas for later here, one line for each idea. A session that has an
idea outside its item writes it here and goes on. Bird's-eye sorts the lines:
an idea becomes a queue item, or it stays, or it leaves. This file follows
Broken Friends' `plan/inbox.md`.

- Open and full chords that take turns in one loop, and the same for the bass (Mikey, 2026-12-21, "perhaps maybe", when a loop is long enough). After items 136 and 137.
- chordPulse only in minimal loops (Mikey, 2026-12-21: no for now): he "could see it maybe" where a slow pulse is the focus and little else plays.
- highPedal for a moment only (Mikey, 2026-12-21: no for now): "super sparingly", or for a bit in the middle or at the end, held and never through a whole loop.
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
- `dlrender --pin sketch.<setting>` does nothing and does not say so (item 135, 2026-12-21): a pin changes only a setting that the loop sends. Make it send the sketch's own settings, or refuse the pin.
- More loops on one chord (item 135, 2026-12-21): 17 tracks on 8 of the 19 moose records hold one chord for 70% of the time or more. `longChords` has it ("the whole loop"), so this is a weight for a Tune session, not a new sound. Mikey (2026-12-21): later, after items 136 and 137.
- `tools/wait-ci.sh` does not work in cloud sessions (item 136, 2026-12-22): it uses `gh pr checks` (GraphQL), and only REST (`gh api`) works there. Read `commits/<sha>/check-runs` or `actions/runs?head_sha=<sha>` instead, for every session.
- `test/jump.test.mjs` failed once in 8 runs in a cloud session (item 136, 2026-12-22). It failed again in item 137, once in 6 runs, while two other tests ran beside it: "176315227 full: no late note, none missed; its busiest block 3336 us", late 0, missed 0. So the check that failed is the block's time, not a note. For a Fix session.
- openFifths moves another layer's level in 9 of 57 loops, with the same notes (item 136, corpus 20261009): under 0.01 LU for most, 1.9 LU for one texture (#26). The shared voice budget is the likely cause [unverified].
- About one in five loops that draw swellBass (42 of 189, corpus 20261009, item 137) has no bass note of 0.5 s or more, so it sounds as before and still counts as one of the loop's changes. The item said "any loop with a bass line". To fix it, let only a loop with a long bass note have it (`render.rs`, `eligible`). That moves loops, so decide before version 3 is released.
