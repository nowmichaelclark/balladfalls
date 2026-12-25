# Listening albums

The app's **Paste a code** button takes an album code and imports every
loop in order. Bird's-eye builds an album for what changed. Mikey listens
when he has time, and his verdicts become new queue items.

## Make an album

1. Make the specs and the code in Node. `js/share.js` exports
   `encodeAlbum(title, specs)` and `decodeAlbum`.
2. Make the specs with `newSpec(seed, request)` and `render(spec)` from
   `tools/gen-lib.mjs`. Run `tools/build-core.sh --tools` first. Filter on
   `meta` and `choices`. Or use `decodeSong(code)`.
3. To render what the app plays, use `player` and `render` from
   `tools/play-lib.mjs`.
4. Encode the album. Then decode it again to check the order.
5. Never type a code by hand. Print it in the output of a tool and copy it
   from there. Decode what you are about to send. A code that a session
   made from nothing was plausible, and the app's checksum refused it.
6. Put an album that is out for listening in `docs/ALBUMS.md`, with the way
   to read its key.

## Kinds of album

- **Labeled albums** (keep, tune or drop) are for new sounds.
- **Blind A/Bs** are for a change that alters sounds that Mikey already
  likes. Shuffle with a fixed seed. Prefer albums whose key the code
  shows: the mood, the voice, the profile or the development of the loop.
  Then nothing needs to be stored.
- Add a control track that did not change. It measures how much his
  ratings vary on their own.
- **Never write a key into a public file before Mikey answers.**
- He rates each track in one word, and he describes freely when asked.

## A listening page

When a session needs answers from Mikey's ears, it gives him a page, not loose files
(Mikey, 2026-12-25). `tools/listening-page/index.html` is the page of items 148 and 153.

1. Copy it. Change `WORDS`, `ITEMS`, the questions and the text. Put MP3 files in
   `clips/` with neutral names and no tags. Do not write the key in the page.
2. Render each clip with `dlrender --ahead`. Without it the level is a guess from the
   notes, not the app's level, and the loudest clip sounds "too heavy" (item 153).
   Shuffle the letters of versions of one loop, and check that the files differ.
   In a blind test, all clips have one length, or the length gives the kind away.
3. Create it as a private artifact and declare the `db` capability. The answers are in
   the collection `answers`: read them with `db_list`.
4. Test it in a browser first: play, switch, tap, reload.

## Previews, for an A/B

- Every PR gets preview deploys. The Cloudflare bot's comment on the PR has
  the branch and the **commit** preview URLs. Use the commit URL, because
  it never moves. If the bot does not comment, the check run "Workers
  Builds" has the URL.
- An old commit's preview stays live. So you can play the same album on two
  commit previews, labeled X and Y at random.
- If the change touches only the synth, both previews render the same
  loops.
- Preview URLs are on workers.dev. If your session cannot reach one, say so
  and use the browser tool, or ask Mikey.
