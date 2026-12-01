---
name: cycle
description: Use at the start of a session, or when Mikey asks which session type is next. Picks the next type from "Next session" in docs/QUEUE.md and holds the cycle, the rules every session follows, and the model and effort table. With start, or when Mikey says "continue the queue" or "keep going", keeps two or three safe sessions running as fresh sessions until Mikey stops it.
argument-hint: "[start [types]]"
---

# The cycle and the rules of every session

A session is one Claude Code session in `~/dev/balladfalls`. Each session
has one type. The type says what to do and what not to do. One session
runs at a time, or two or three when `/cycle start` starts them.

## Pick the next type

1. Run `git fetch origin`. If this branch is behind `origin/main`, run
   `git pull --rebase origin main`. The branch has no work of its own yet,
   so the rebase is safe. After you push, never rebase: merge `main` in
   (`.claude/skills/build/rules.md`, "The PR").
2. Read "Next session" in `docs/QUEUE.md`. It names the item and its
   type.
3. Tell Mikey in a few lines what is done and which type is next.
4. Tell Mikey to type `/<type>` (the table below). Each type sets its own
   model and effort. You cannot start it yourself.

If Mikey names a type, use that type.

## Start mode

If Mikey types `/cycle start` (or `/cycle start <types>`), or says
"continue the queue" or "keep going", follow
`.claude/skills/cycle/start.md`. It keeps two or three sessions running as
fresh sessions, under Mikey's rules there, until Mikey stops it.

## The types

| Type | Job | Model, effort | Queue "Type" |
|---|---|---|---|
| `/build` | Does one queue item: code, checks, PR, merge | Opus 5.5, medium | Build |
| `/fix` | Finds, shows and fixes one known issue or a red nightly | Opus 5.5, medium | Fix |
| `/tune` | Turns Mikey's listening notes into data and defaults | Sonnet 5.5, medium | Tune |
| `/hygiene` | Docs, tests, CI, tools, weak spots | Sonnet 5.5, medium | Hygiene |
| `/research` | Wiki articles, research for an item, records measured | Sonnet 5.5, medium | Research |
| `/paint` | Brings a design into the app (`docs/PAINTER.md`) | Opus 5.5, medium | Paint |
| `/birdseye` | Checks results, red-teams, builds albums, writes the queue | Opus 5.5, high | none |

The model and the effort are in the `model` and `effort` lines of each
skill. They apply to the turn that the command starts. If you change this
table, change those lines too. A Build item for `core/` can ask for a
higher effort in its queue line. Then tell Mikey, so that he can change
it.

## The cycle

1. **Build:** the ready items of the queue, one PR each.
2. **Fix:** the known issues and a red nightly, before Mikey listens.
3. **Hygiene:** clean after the wave: docs, tools, the inbox's new lines.
4. **Mikey listens:** Bird's-eye builds an album from `docs/DONE.md`.
   Mikey listens when he likes. Nothing waits on him.
5. **Tune:** turn his notes into changes. A note that is a bug becomes a
   known issue for Fix.
6. **Bird's-eye:** every week, or after Mikey listens. It checks the
   results, sorts the inbox and writes the next items.

Research has no fixed place. Run it before an item that needs it, or while
the cycle waits for Mikey. Paint has no fixed place either. Run it when
Mikey brings a design. A session can stop early. Then it writes in the
queue's "Next session" which type is next.

## Rules of every session

**Start.**

1. Read `AGENTS.md`, the queue down to "Work", the standing rules (`.claude/skills/build/rules.md`), and the skill
   of your type. If you touch `core/`, read `core/AGENTS.md` too.
2. List `docs/notes/`. A note is named `<item>-<name>.md`. Read only the
   notes of your item. Read `docs/notes/for-mikey.md` only when your work
   needs Mikey's ears, phone or accounts. Read the last lines of
   `docs/DONE.md`.
3. Look at the latest `nightly.yml` run on `main`. A red nightly with a
   reason in the code comes first (`.claude/skills/build/rules.md`, "Before you start").

**Work.**

- Do the work of your type only. Write ideas for later in `docs/inbox.md`,
  one line each. If you find work for a different type, add a line there or
  an item to the queue's "Work" table.
- Look in `tools/README.md` before you check a thing by hand. Make a tool
  when you do a check the second time.
- Write a skill when you follow the same procedure of several steps the
  second time. Do the same when Mikey corrects how a kind of job is done
  the second time. If a skill for that job exists, add the steps to it. A
  skill is `.claude/skills/<name>/SKILL.md`, with a `name` and a
  `description` that says when to use it. Run `node tools/check-docs.mjs`.
  Name new or changed skills in your summary. A skill that both projects
  need is a `/workflow` session in `~/dev`.
- Ask Mikey only about listening and taste (`AGENTS.md`, "How Claude talks
  to Mikey"). Ask him before you delete or move a file.
- Wait in a safe way. For CI, use `tools/wait-ci.sh` (`/finish`). For a
  long local run, start the run itself as a background command. You wake
  when it ends. If a loop must wait for a process, keep its PID (`$!`) and
  test it with `kill -0 "$pid"`. Never wait in a loop on `pgrep -f
  <pattern>`. The loop's own command line holds the pattern, so pgrep finds
  the loop and the wait never ends. This cost item 124c almost two hours.
  Give every wait loop a time limit.
- Do not change the permission settings. If many prompts slow the work,
  tell Mikey which commands repeat, and let him decide. Only `/hygiene`
  adds a safe command that stopped a session (its step 9).
- The docs stay small. `node tools/check-docs.mjs` gives each doc a size
  limit. If a doc is over its limit, take out the finished parts. Do not
  raise the limit.

**End.**

1. Write "Next session" and "Work" in the queue again: the line of your
   item changes or leaves. Name the next type in "Next session".
2. In the PR body, write one line "Model check". Give the model and the
   effort of the session. Say if each was enough, too weak, or more than
   the work needed. Bird's-eye reads these lines and changes the table
   above.
3. Follow `/finish` for the PR and the merge.
4. Tell Mikey to type `/<type>` for the next session.
