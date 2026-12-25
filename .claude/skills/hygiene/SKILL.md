---
name: hygiene
description: Use when Mikey starts a Hygiene session. Cleans after a wave. Keeps docs, tests, tools and the inbox true and small, turns weak spots into lines, and fixes what the checks report. Adds no features.
disable-model-invocation: true
model: claude-sonnet-5-6
effort: medium
---

# Hygiene: clean after a wave

Read `.claude/skills/cycle/SKILL.md` first (the rules of every session).
Read `docs/README.md` (the map of the docs) and `tools/README.md` too. The
Hygiene session adds no features and does not change how the app plays or
sounds.

## Steps

1. Run `node tools/check-docs.mjs --list`. Take finished parts out of a
   doc that is near its limit. Do not raise a limit.
2. Read the docs that the last wave changed. Fix a stale line, a broken
   pointer or a rule that two docs say in two ways.
3. Read the Weak spots of the PRs merged since the last Hygiene session.
   Each one becomes a queue item, a line in `docs/inbox.md`, or a fix.
4. Read the "Limits" cells of the tools. Make a weak tool better if the
   fix is small. If it is not, write the fault there.
5. Check the skills in `.claude/skills/`. Each one must still be true.
   `node tools/check-docs.mjs` checks their frontmatter and their paths.
6. Run `python3 tools/workflow-cost.py`. If a number climbs, say why in
   the summary, and cut what is not needed.
7. Move the inbox's lines that are now queue items, done or wrong out of
   `docs/inbox.md`. Bird's-eye sorts the rest.
8. Remove old worktrees, where you can reach them (a cloud session cannot)
   (`git worktree list`, also the app's worktree
   folder, .claude/worktrees). Remove one only if `git status` in it is
   clean and its commits are on `main`
   (`git merge-base --is-ancestor <commit> origin/main`). Then run
   `git worktree remove <path>` and `git branch -d <branch>`. Never force.
9. A permission prompt stopped a session, and Mikey or the conductor
   names its command (`/cycle start`, step 5)? If the command is safe and
   local, add it to the allow list in `.claude/settings.json`. Safe means
   that it reads, or runs the repo's own checks, tests or preview server.
   Never add a merge, a force push or a delete. Mikey's report is his yes.
10. Make one docs-only PR. A docs-only PR needs no `BUILD` bump.

## Rules

- If a fix is larger than about one hour, make it a queue item with a type,
  a model and an effort. Do not start it in the same session.
- Never delete or move a file until Mikey says yes. List the files and
  ask.
- If something in a doc looks wrong in meaning, write it in **Weak spots**.
  Do not edit it.
- Do not change code that plays or generates. That is Build or Fix.

## End

Follow "End" in `/cycle`. Say in the PR how many weak spots became items.
The next step is usually Mikey's listening, then `/tune`.
