---
name: finish
description: Use at the end of every queue item, before the final summary. Runs the gate, updates the queue and docs/DONE.md, bumps BUILD and CACHE on app changes, opens one PR, merges it on green CI, and ends with Weak spots.
---

# Finish: the end of every item

1. Run the checks of the item (`.claude/skills/build/rules.md`). For a docs
   change, run `node tools/check-docs.mjs`. CI's run is the gate (Mikey,
   2026-11-17). Run a part of `tools/gate.sh` locally only to find a
   failure. Never run two heavy checks at once (about 7 GB).
2. If the change is to the app, bump `BUILD` in `js/main.js` and `CACHE` in
   `sw.js`. Use the same next version in both, from the latest `main`. A PR
   that changes only docs or tools needs no bump.
3. Update the queue. Write "Next session" and "Work" again: the line of
   your item leaves, or changes. Take the finished item out of `docs/QUEUE.md`.
4. Make one PR for each item, from the latest `main`. Before you merge,
   merge the latest `main` into your branch. Never rebase: force-pushes are
   refused on Mikey's machine. If `js/dlplayer.wasm` or `BUILD` and `CACHE`
   conflict, take the version of `main`, rebuild with `tools/build-core.sh`,
   and take the next version.
5. Add the item's line to `docs/DONE.md`: the PR number, the commit preview
   URL, and what the ears should listen for. A sound item names two corpus
   loops with a time (`.claude/skills/build/rules.md`, "The sound").
6. Write the PR body in the plain style (`/plain-style`). Say what moved,
   and what is "for Mikey's ears". End it with **Weak spots**.
7. Merge when CI is green on the last commit and every check that the item
   names passes (`.claude/skills/finish/merge-policy.md`). Green means the `core`
   and `docs` workflows. A PR that touches them also needs `fdroid` and
   `android`. A PR that moves what a loop plays needs `longform`. Nothing
   slow holds a merge: not the nightly, not the `long` job of `export`.
   Claude Code can warn "merge without review". The merge policy is the
   answer. If a check is red or not finished, do not merge. Say what is
   failing. One exception: CI was green on an earlier commit, and the
   commits since then change only docs. Then merge now, and say why in
   the PR (the merge policy, "a check that does not apply"). Do not ask
   Mikey.
   **Wait for CI in the background.** Start `tools/wait-ci.sh <n>` as a
   background command (Bash with `run_in_background`). It waits only for
   the checks of the merge policy, and the session wakes when they end.
   Do not end your turn while a check that the merge needs still runs.
   A session that ends its turn with nothing running in the background
   does not wake again. Do not write your own wait loop on `pgrep -f`
   (`/cycle`, "Rules of every session").
   **Re-run a red job once at most.** First read its log and name the
   cause (the merge policy, "Re-run a failed job only for a named cause").
   **A comment from `cloudflare-workers-and-pages[bot]`** only gives the
   preview's address. Do not read anything for it. Answer in one line,
   "Cloudflare's preview, nothing to do", and go on.
8. If a check cannot be met, or a decision is needed, stop. Leave a note in
   `docs/notes/<item>-<name>.md` and say so in the PR. If something needs
   Mikey's ears, phone or accounts, add one line to
   `docs/notes/for-mikey.md` and go on.
9. At the end of your summary, write **Weak spots**: the real problems that
   you found, or "none". Do not write a fixed number. A count makes a
   session find problems that are not there.

If a session does more than one item, do all of these steps at the end of
each item. Do them before you start the next item.

Write the summary in the plain style (`/plain-style`).
