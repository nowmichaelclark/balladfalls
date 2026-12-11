# For Claude Code sessions

This repo is **Ballad Falls**. It is a loop machine at
<https://balladfalls.com/>. It makes relaxing, nostalgic loops in the
browser and plays them forever. A loop is a seed and a request. A Rust
audio core (`core/`, built to the committed `js/dlplayer.wasm`) generates
it and plays it in an AudioWorklet. The page sends commands and draws
events (`js/player.js`). It reads a loop's record and notes from the same
module (`js/gen.js`).

The page has no build step and no dependencies. It deploys as static files
(`wrangler.jsonc`). A push to `main` deploys. A browser that cannot run the
core gets one plain line. Mikey (nowmichaelclark) owns the app. His ears
decide if a change to the sound is right.

## Start of every session

1. Read `docs/QUEUE.md` down to "Work": the phase, the next session,
   what waits on Mikey and the work. The rules of a code session are in
   `.claude/skills/build/rules.md`, and the merge policy in
   `.claude/skills/finish/merge-policy.md`. "Run item 75" means that item
   of the queue.
2. Use the skill of the session type (the list below). Mikey starts it
   with `/<type>`.
3. If you touch `core/`, read `core/AGENTS.md` too.
4. A Painter session (the look and the screens) starts with `/paint`,
   which reads `docs/PAINTER.md`.
5. `docs/README.md` maps all the docs. `tools/README.md` has the toolbox
   and the build and test commands.

## Rules that hold everywhere

- **Merge policy** (Mikey: yes). You merge your own PR when CI is green and
  every check of the item passes (`.claude/skills/finish/merge-policy.md`).
  If a check is red or not finished, do not merge. Say what is failing. Nothing
  slow holds a merge, and a check that does not apply to the change does not
  hold it (for example, a docs-only commit after green CI).
- **Never write a token anywhere.** Do not put one in a file, a commit, a
  PR, a note or a memory. If Mikey pastes one in the first message, use it
  and do not keep it.
- **American English** in new comments, docs and PR text. Do not rename
  identifiers or spec fields for spelling, because share codes depend on
  them.
- **Plain ASCII from the core.** Everything that the core emits (names,
  codes, errors, logs) is ASCII.
- **BUILD and CACHE together.** On every app change, bump `BUILD` in
  `js/main.js` and `CACHE` in `sw.js` to the same next version. Take it
  from the latest `main`.
- **One PR for each item**, from the latest `main`. If a musical choice is
  open, take the conservative option and mark it "for Mikey's ears". If a
  check cannot be met or you need a decision, stop and leave a note in
  `docs/notes/<item>-<name>.md`.
- **Keep the docs small.** A live doc holds what is live. Finished items
  and answered notes leave, and git keeps them. `node tools/check-docs.mjs`
  checks the sizes and the pointers.
- **Make and use tools and skills.** `tools/README.md` lists the tools.
  Look there first. Make a tool when you do a check the second time, and a
  skill when you do a procedure the second time.
- **Ask before you delete or move a file.**
- **End a session's summary with Weak spots:** the real problems that you
  found, or "none". Do not write a fixed number.

## How Claude talks to Mikey

These rules are the same in Broken Friends and Bent Fables (their
`CLAUDE.md`), so that the projects feel like one workflow.

- **Ask Mikey only about listening and taste.** Do not ask him
  technical questions. Read what the app already reports (Diagnostics,
  the measuring tools). If the data you need is not there, add a probe
  or a check. Add a line to `docs/notes/for-mikey.md` only for what
  needs his ears, his phone or his accounts.
- **Report facts that you checked.** Say what you ran, read or
  measured, and what it showed. If you did not check a statement,
  mark it `[unverified]`.
- **A behavior that agrees with the queue or a decision is not a weak
  spot.** If you think that the item or the decision is wrong, ask
  Mikey about it as a taste question.
- **If you cannot tell if a behavior is intended, say so.** Name the
  item or the decision that does not answer it.

## Writing style

Write prose about 80% of the way to Simplified Technical English
(ASD-STE100). Use short sentences (25 words at most, 20 in a step), the
active voice and simple words. The rules and a scanner are in the
`/plain-style` skill.

## Skills (`.claude/skills/`)

Session types. Mikey starts each one. The model and effort are in the skill.

- `/cycle`: pick the next type from the queue's "Next session". It holds the cycle
  and the rules of every session. `/cycle start` (or
  "continue the queue") keeps two or three running.
- `/build`: do one queue item: code, checks, PR, merge.
- `/fix`: show and fix one known issue or a red nightly.
- `/tune`: turn Mikey's listening notes into data and defaults.
- `/hygiene`: clean the docs, tests, tools and the inbox.
- `/research`: write wiki articles, research for an item, measure records.
- `/paint`: bring a design into the app, or restyle a screen that is
  built plain.
- `/birdseye`: look at the whole project, red-team the queue, build
  listening albums, write the queue.

Helpers. A session can use these on its own.

- `/finish`: the end of every item (the gate, the PR, the merge).
- `/plain-style`: the writing style, and a scanner for `.md` files.
- `/verify`: check `[unverified]` claims against primary sources.

What waits for Mikey's ears, phone or accounts is in `docs/QUEUE.md`,
"Waits on Mikey". The steps are in `docs/notes/for-mikey.md`.
