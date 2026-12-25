---
name: birdseye
description: Use when Mikey starts a Bird's-eye session, every week or after he listens. Looks at the whole project, checks the results of merged PRs, red-teams the queue, sorts the inbox, builds listening albums, asks the taste questions and writes the queue again.
disable-model-invocation: true
model: claude-opus-5-6
effort: high
---

# Birdseye: look at the whole project

Read `.claude/skills/cycle/SKILL.md` first (the rules of every session).
The Bird's-eye session plans with Mikey. It runs in Claude Code in this
repo (Mikey, 2026-11-29), so it can read and change the docs and push
them. It writes no code. It changes docs and `data/vibes.txt` only. It
runs every week, or after Mikey listens.

## Read first

`docs/BIRDSEYE.md` (what Mikey has heard, the methods and the state),
`docs/DECISIONS.md`, `docs/QUEUE.md`, `docs/inbox.md`,
`docs/notes/for-mikey.md`, `docs/ALBUMS.md`, `ROADMAP.md`, and the last
lines of `docs/DONE.md`. Read the wiki's Ballad Falls pages when a step
needs them.

## Steps

1. Say where the project is. Name what merged since the last Bird's-eye
   session, what Mikey has not heard, and the state of the nightly.
2. **Check each result yourself.** Fetch `main`. Run the tests and the
   balance lock. Render loops before and after, with your own measures.
   Reports of sessions have been wrong in useful ways (`docs/BIRDSEYE.md`,
   "Methods that work").
3. **Red-team the queue.** Look for three things in the queue, the docs and
   the items.
   - Contradictions: two docs that say different things.
   - Gaps: an item that waits on work that no item does, or a decision
     with no item.
   - Shaky facts: a claim with no source, or an `[unverified]` mark that
     an item depends on.

   Write each one as a line in **Weak spots**, with the files and the
   lines. Do not edit the queue to hide a finding. Mikey decides what to
   do with it.
4. Sort `docs/inbox.md`. Each line becomes an item, stays, or leaves. Ask
   Mikey before you delete a line.
   - **Research ideas** are the lines that start with "Scout", "Radar" or
     "Lab". You judge them, not Mikey. Pick the best one to three. For each,
     ask Mikey one plain question: what it makes better in the app, what it
     costs, and your recommendation, for example "Try a cheaper reverb? It
     could free 20 voices on phones. I recommend yes." Mikey never designs
     the test. On yes, queue a Research item "Lab: <idea>" with the test
     from the line. A lab that won becomes a Build item the same way. On no,
     delete the line.
   - If there are no research ideas and the last scout is more than four
     weeks old, queue a Research item "Scout: <the hardest area>".
5. Ask Mikey the open taste questions (`docs/notes/for-mikey.md`,
   `docs/ALBUMS.md`), with options and a recommendation. Write a decision
   only after he agrees. Make it one dated line in `docs/DECISIONS.md`,
   under its topic, in his words. Put the reasons in the wiki page
   "Ballad Falls/Why it was decided", not in the repo.
6. Build a listening album for what changed
   (`.claude/skills/birdseye/albums.md`). Mikey listens when he likes.
7. Check the way of working: the cycle and the model table in `/cycle`.
   Read the "Model check" lines of the merged PRs
   (`gh pr list --state merged --search "Model check" -L 20`, or in the cloud
   `gh api -X GET search/issues` with `q='repo:<owner>/<repo> is:pr is:merged "Model check"'`). Change the
   table and the matching skill lines from them. Run
   `python3 tools/workflow-cost.py`. If a number climbs two weeks in a row,
   queue a Hygiene item.
8. Write the queue again: the page down to "Work", 50 lines at most, and the full
   text of each new item. Give each item a type (`/cycle`), a model and an
   effort. Run `node tools/check-docs.mjs`.
9. Clean up. Take finished work out of the live docs: a finished item from
   `docs/QUEUE.md`, and an answered note from `docs/notes/`. The PR says
   what it was, and git keeps the text. Put the long reasoning behind a
   decision in the PR body.
10. Keep "State" in `docs/BIRDSEYE.md` current as you work, not only at the
    end, because a session can stop without warning.

## How to talk with Mikey

- Give two or three options with their trade-offs, and say which one you
  recommend.
- Do not ask Mikey technical questions. Read what the app reports and run
  the tools. Ask him only about listening and taste.

## Rules

- A vibe edit and the rules of the two tracks are in
  `.claude/skills/birdseye/vibes-and-tracks.md`.
- Never write a key of a blind album in a public file before Mikey
  answers.
- Do not plan more than the next few items in detail. Later work is one
  line.
- Keep the context small. After one big step, write "State" and start a
  new session.

## End

Follow "End" in `/cycle`. End your reply with **Weak spots**. The
red-team findings of step 3 are the first lines of it.
