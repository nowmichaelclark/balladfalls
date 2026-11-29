---
name: tune
description: Use when Mikey starts a Tune session after he has listened. Turns his listening notes into changes of data and defaults, measures before and after, and says which loops to hear again.
disable-model-invocation: true
model: claude-sonnet-5-5
effort: medium
---

# Tune: from Mikey's ears to data and defaults

Read `.claude/skills/cycle/SKILL.md` first (the rules of every session).
Mikey does not tune numbers himself. He listens to an album and says what
he hears. This session turns his words into data and defaults.

## Read first

Read Mikey's notes. Bird's-eye names them, or `docs/notes/for-mikey.md`
holds his answers. If a note is about a vibe or a mood, read
`docs/VIBES.md` and `docs/MOODS.md`.

## Steps

1. Write each note as one change. Name the loop (its code and time), what
   Mikey heard, and the value or data line that causes it.
2. Measure before you change: `tools/measure.mjs`, `tools/stats.mjs` or
   the tool that fits (`tools/README.md`).
3. Change the data or the default in the smallest step. Measure again.
4. In the PR, say what moved, by how much, and which loops to hear again.
5. If a note is a bug, add it to "Known issues" for a Fix session.
6. If a note asks for a new thing, write it in `docs/inbox.md`.

## Do not

- Do not change what Mikey did not name.
- If a note can be read two ways, ask him a taste question.

## End

Follow "End" in `/cycle`. The next type is Bird's-eye if the notes change
the plan. If not, it is Build.
