# Start mode: keep two or three sessions running

Mikey starts it with `/cycle start`, or `/cycle start <types>` (for example
`/cycle start fix research`). He can also say "continue the queue" or
"keep going". This session is the conductor. It starts the
sessions as fresh sessions, watches them and reports. It does no work of a
type itself. It works only in the Claude desktop app, which can start
sessions. If you cannot start a session, say so, and give Mikey the
commands to type.

## The rules (Mikey, 2026-11-29, `docs/DECISIONS.md`)

- **Two or three sessions at once** (Mikey, 2026-11-30). Two when one of
  them is heavy, three when all are light. A heavy session builds or
  renders: `/build`, `/fix`, `/tune`, `/paint`, or a `/research lab`. The
  other `/research` and `/hygiene` sessions are light.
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
  limit on the number of sessions. When a session ends, start the next
  safe one yourself.

## Steps

1. Run `git fetch origin`. If this branch is behind `origin/main`, run
   `git pull --rebase origin main`. Read `docs/QUEUE.md` down to "Work".
2. Pick the sessions. If Mikey named types, use them, if the rules allow
   it. If not, take the first ready line, then add one or two that can run
   beside it and have ready work. Name the item of each one.
3. Show Mikey a short table: each session, its item, its model and effort
   (the table in `SKILL.md`), and why it is safe beside the others. Say that
   each session uses usage. Then start them. Do not wait for an answer,
   because Mikey asked for the start.
4. Start each one as a fresh session in its own worktree, with the model
   and the effort of the table. Give it this brief, filled in:
   "You are a <type> session for <item>. Read
   `.claude/skills/<type>/SKILL.md` and follow it. Other sessions run at the
   same time: <types and their files>. Do not change their files. Change
   only your own line of the queue's "Work" table. Do not end your turn
   while CI runs. If you need Mikey, ask him in your own session."
5. Wait, and make sure that you wake again. A note from a session means
   only that its turn ended, not that the session is done.
   - On every note, read the session's PR and its checks yourself
     (`gh pr checks <n>`). If the checks of the merge policy are green
     and the PR is not merged, tell the session to merge. This also holds
     when the checks were green on an earlier commit and the commits since
     then change only docs. Do not ask Mikey first.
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
     (`find <worktree> -newermt '-15 minutes' -not -path '*/.git/*' | head -1`)
     or a running process of the session. If a session shows none for
     about 15 minutes, tell Mikey at once. Say that it probably waits on
     a permission prompt, and link the session. Do not
     investigate further, and do not wait longer. If the prompt is for a
     safe local command, a `/hygiene` session adds it to the allow list
     in `.claude/settings.json`. Then it does not stop the next run.
   When a session ends, check its result yourself: its PR, its CI and the
   merge. A session's own summary is not proof. Tell Mikey in one or two
   lines. If a session waits for Mikey, tell him which one.
6. Keep going. When a session ends, check its result. If it is good, pick
   the next safe session as in step 2. Tell Mikey in one line, and start it.
   Do not wait for an answer. Run until Mikey stops you. Only these change
   what you start:
   - A session waits for Mikey, or its result does not check out. Tell
     Mikey. Start no session that depends on it.
   - A `/birdseye` session is next. Start no new session. When the others
     end, start it alone.
   - No session type has ready work that the rules allow. Then do step 7
     and stop.
7. When all the sessions end, give the summary: each session, its PR, what
   is left, and **Weak spots**. Remove the worktrees that are clean and on
   `main` (the `/hygiene` rule). Offer to archive the finished sessions.
