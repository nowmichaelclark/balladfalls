---
name: build
description: Use when Mikey starts a Build session. Does one queue item, with the code, the checks, one PR and the merge. With no argument it takes the first ready Build line of the queue. With an item (/build 75) it does that item.
disable-model-invocation: true
model: claude-opus-5-5
effort: medium
argument-hint: "[item number, for example 75]"
---

# Build: one queue item

Read `.claude/skills/cycle/SKILL.md` first (the rules of every session).
The arguments of this command are the item, if Mikey gave one. If he gave
none, take the first ready Build line in "Work" of `docs/QUEUE.md`.

## Read first

Read the full text of your item in `docs/QUEUE.md`. If the item touches
`core/`, read `core/AGENTS.md`. Then read only the code that you will
change. The standing rules (`.claude/skills/build/rules.md`: the sound, the PR) apply to the
item.

## Steps

1. Write the checks of the item again in your own words. If the item has
   no checks, stop and leave a note (`docs/notes/<item>-<name>.md`).
2. Look for what is known before you code. Read the wiki's `Ballad Falls/`
   pages, and the tools in `tools/README.md`.
3. Build in small steps. After each step, run the tests that the change
   touches. `tools/README.md` has the commands.
4. Keep tuning values as data (`data/*.txt`) where the core already reads
   data. Do not add a constant where a data line fits.
5. If the item leaves a musical choice open, take the conservative option.
   Mark it "for Mikey's ears" in the PR.
6. Follow `/finish`: one PR from the latest `main`, the merge, the queue
   and `docs/DONE.md`.

## Done when

- Every check of the item passes. A test or a printed number shows it.
- CI's gate is green on the last commit of the PR, or on an earlier commit
  with only docs commits after it (the merge policy).
- The queue's "Next session" and "Work", `docs/DONE.md` and the item's text are up to date.

## Do not

- Do not plan past your item. Write ideas in `docs/inbox.md`.
- Do not ask Mikey technical questions. Read Diagnostics and the tools.

## End

Follow "End" in `/cycle`. The next type is usually Fix or Hygiene.
