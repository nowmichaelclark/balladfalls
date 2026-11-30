---
name: fix
description: Use when Mikey starts a Fix session. Finds one known issue or a red nightly, shows it, fixes the cause, and keeps it fixed. Can run at any time, with an issue name (/fix K1) or a bug in Mikey's words.
disable-model-invocation: true
model: claude-opus-5-5
effort: medium
argument-hint: "[K1, or a bug in one line]"
---

# Fix: one known issue, shown and fixed

Read `.claude/skills/cycle/SKILL.md` first (the rules of every session).
The Fix session does one issue. It comes from "Known issues" in
`docs/QUEUE.md`, from a Fix line of "Work", or from Mikey's arguments.
A bug is a thing that is wrong, not a thing that sounds wrong. Taste goes to
`/tune`.

## Read first

Read the queue down to "Work", its "Known issues", and the issue that you
fix. Look at the latest `nightly.yml` run on `main`. A red nightly with a
reason in the code comes first.

## Steps

1. Show the issue before you fix it: a test, the output of a tool or a
   render that fails. If the test is fast, add it to the suite.
2. Find the cause. "A flake" is not a cause. If you cannot show the
   issue, say so in a note and stop. Do not change code on a guess.
3. Fix the cause in one PR. The test of step 1 now passes.
4. Keep it fixed. Ask why no tool found the issue. If a tool was wrong or
   weak, make it better and write it in `tools/README.md`.
5. If the fix moves the sound, follow `.claude/skills/build/rules.md`, "The sound". They
   name the baseline, the long pieces and the stored render hashes.
6. Take the issue out of "Known issues". Follow `/finish` for the rest.

## Do not

- Do not skip, disable or loosen a test to get green.
- Do not fix two issues in one PR.
- Do not tune values that Mikey did not name.

## End

Follow "End" in `/cycle`. In the PR body, write the issue, its cause and
the check that now finds it.
