# Start mode: keep two or three sessions running

Mikey starts it with `/cycle start`, or `/cycle start <types>` (for example
`/cycle start fix research`). He can also say "continue the queue" or
"keep going".

**This session is the conductor.** That is the name of the session that
runs `/cycle start`. It starts the other sessions as fresh sessions,
sends each one "go" when its turn comes, watches them, sees that their
PRs merge, and reports. It does no work of a
type itself. It needs a place that can start sessions: the Claude desktop
app, or a cloud session with the `create_session` tool. If you cannot
start a session, say so, and give Mikey the commands to type.

**Start sessions only on Mikey's own turn.** The app refuses to start a
session on a turn that a background command or a session's note began.
A message to a running session still works. So start every session of
the run on Mikey's turn. The later ones wait for your "go" (step 4).

## The rules (Mikey, 2026-11-29, `docs/DECISIONS.md`)

- **Two or three sessions at once** (Mikey, 2026-11-30). Two when one of
  them is heavy, three when all are light. A heavy session builds or
  renders: `/build`, `/fix`, `/tune`, `/paint`, or a `/research lab`. The
  other `/research` and `/hygiene` sessions are light, except an ears run
  on moose (Demucs): it is heavy, and no other heavy job runs beside it.
- **One code session at most.** `/build`, `/fix`, `/tune` and `/paint`
  change the app, the core or the data, and bump `BUILD` and `CACHE`. Only
  one of them runs at a time.
- **`/research` and `/hygiene` can run beside it.** Research writes the
  wiki and sketches offline. Beside a code session, Hygiene changes docs
  and tools only, not the app, the core or the data.
- **`/birdseye` runs alone.** It is a talk with Mikey, and it changes the
  queue that the others read.
- **No shared files.** Before you start two sessions, write down the
  files that each one will change. If they share one, start only the first.
  Each session opens its own PR from the latest `main`.
- **Keep going until Mikey stops it** (Mikey, 2026-11-30). A run has no
  limit on the number of sessions. When a session ends, send "go" to the
  next safe one yourself.

## Steps

1. Run `git fetch origin`. If this branch is behind `origin/main`, run
   `git pull --rebase origin main`. Read `docs/QUEUE.md` down to "Work".
2. Pick the run. If Mikey named types, use them, if the rules allow it.
   If not, take the first ready line, then add one or two that can run
   beside it and have ready work. Then add the next ready lines in order:
   they wait. Name the item of each one.
3. Show Mikey a short table: each session, its item, its model and effort
   (the table in `SKILL.md`), "now" or the session that it waits for, and
   why it is safe beside the others. Say that each session uses usage.
   Then start them. Do not wait for an answer, because Mikey asked for the
   start.
4. Start every session of the run now, each as a fresh session in its own
   worktree, with the model and the effort of the table. From a cloud
   session, each one gets its own container and clone instead, "go" goes
   by `send_message`, and the brief also asks for a message back at each
   PR, merge and wait for Mikey. Give it this brief, filled in:
   "You are a <type> session for <item>. Read
   `.claude/skills/<type>/SKILL.md` and follow it. Other sessions run at the
   same time: <types and their files>. Do not change their files. Change
   only your own line of the queue's "Work" table. Do not end your turn
   while CI runs. If you need Mikey, ask him in your own session."
   A session that waits gets the same brief, after this first line:
   "WAIT FIRST: reply 'Waiting for the conductor's go.' and end your turn.
   On 'go', run `git fetch origin && git rebase origin/main`, then begin."
   It has no work yet, so the rebase is safe.
   **If a start fails with "Workspace requires trust approval"**, do not
   try again. Tell Mikey at once: in that session, press "Try again", then
   "Trust workspace". Only he can do it. Start the other sessions.
5. Wait, and make sure that you wake again. A note from a session means
   only that its turn ended, not that the session is done.
   - On every note, read the session's PR and its checks yourself
     (`tools/wait-ci.sh <n> 0` reads them once, also in the cloud, where
     `gh pr` commands are refused). If the checks of the merge policy are green
     and the PR is not merged, tell the session to merge. This also holds
     when the checks were green on an earlier commit and the commits since
     then change only docs. Do not ask Mikey first. A red job is re-run
     once at most, and only for a named cause (`merge-policy.md`).
   - **Do Mikey's exceptions yourself.** If Mikey makes an exception to the
     merge policy ("Merge now"), merge the PR yourself and write a PR
     comment with his words. Do not pass it on: the session's permission
     check refuses an approval that comes from another session (PR #50).
   - When a session opens its PR, start `tools/wait-ci.sh <n>` as a
     background command. You then wake when its CI ends, even if the app
     holds the session's notes.
   - While any session runs, keep `sleep 900` running as a background
     command. Then you wake at least every 15 minutes. On each wake,
     look at each session.
   - **A quiet session waits on a prompt.** A permission prompt does not
     show in the session's transcript, so you cannot see it. On each
     wake, look for activity in each session's worktree: a new commit
     (`git -C <worktree> log -1 --format=%cr`), a changed file
     (`find <worktree> -mmin -15 -not -path '*/.git/*' | head -1`)
     or a running process of the session. If a session shows none for
     about 15 minutes, tell Mikey at once. From a cloud session there is
     no worktree to see: read `get_session`, `list_events` and the branches
     on GitHub (`git ls-remote`). There, a session that waits on its own
     background run also reads as idle, so look for that run in its events
     first. A session that waits for your
     "go" is not quiet. Say that it probably waits on
     a permission prompt, and link the session. Do not
     investigate further, and do not wait longer. If the prompt is for a
     safe local command, a `/hygiene` session adds it to the allow list
     in `.claude/settings.json`. Then it does not stop the next run.
   When a session ends, check its result yourself: its PR, its CI and the
   merge. A session's own summary is not proof. Tell Mikey in one or two
   lines. If a session waits for Mikey, tell him which one.
6. Keep going. When a session ends, check its result. If it is good, send
   "go" to the next waiting session that the rules allow now. Tell Mikey in
   one line. Do not wait for an answer. When no session waits and the
   queue has ready work, you cannot start one from this turn. Tell Mikey
   in one line to say "keep going". On his turn, do steps 2 to 4 again.
   Run until Mikey stops you. Only these change what you start:
   - A session waits for Mikey, or its result does not check out. Tell
     Mikey. Start no session that depends on it.
   - A `/birdseye` session is next. Send no new "go". When the others
     end, send it "go" alone.
   - No session type has ready work that the rules allow. Then do step 7
     and stop.
7. When all the sessions end, give the summary: each session, its PR, what
   is left, and **Weak spots**. Remove the worktrees that are clean and on
   `main` (the `/hygiene` rule). Offer to archive the finished sessions.
