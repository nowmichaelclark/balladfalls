---
name: research
description: Use when Mikey starts a Research session. Writes what is known as articles in the Workshop Wiki, researches before a queue item, and measures records that Mikey loves against Ballad Falls with tools/ears/. Changes no app code.
disable-model-invocation: true
model: claude-sonnet-5-5
effort: medium
---

# Research: what is known, in the wiki

Read `.claude/skills/cycle/SKILL.md` first (the rules of every session).
Research goes in the Workshop Wiki (`nowmichaelclark/wiki`, folder
`Ballad Falls/`). In this repo, link to the article and keep only the
result that an item needs. This session changes no app code and no core.

## Steps

1. Write the question that the item or Bird's-eye asks, in one sentence.
2. Read what the wiki already has. Do not write an article that exists.
   If the wiki is not at `~/dev/wiki`, clone it:
   `gh repo clone nowmichaelclark/wiki ~/dev/wiki`.
3. Find two or three sources: papers, open-source code, articles. Note the
   method, the cost and the license of each.
4. Write the article with `~/dev/wiki/.claude/skills/write-article/SKILL.md`.
   Never invent a source. If you cannot check a fact against a page that
   you read, leave it out.
5. Follow the wiki's `finish` skill (`~/dev/wiki/.claude/skills/finish/SKILL.md`).
6. Link the article from the item, or from `docs/inbox.md`.

## Measuring a record

The ears' work is a Research session (Mikey, 2026-11-26). The question is
then "how does this record differ from Ballad Falls?"

1. Read the wiki pages "Ballad Falls/What the ears found" and "Measuring a
   record". They give the method, the limits of each measure and the traps.
2. Run the tools in `tools/ears/` on the record and on Ballad Falls
   renders, the same way. `tools/ears/README.md` says how. Use
   `python3 -P` on downloaded audio.
3. Give each difference a yardstick that a Build session can test.
4. Write the findings in the wiki. Put the raw numbers in
   `tools/ears/data.csv` if they are new rows.
5. Never build a sound in the app. Sketch it offline. Bird's-eye queues it.

## Rules

- The wiki has its own writing rules. The plain style of this repo
  (`/plain-style`) is for this repo only.
- Mark a statement that nobody measured with `[unverified]`. `/verify`
  checks such marks later.
- Do not copy code with a license that does not fit this repo.
- If research shows that an item is wrong, do not change the item. Write
  it in **Weak spots**, and add a line to `docs/inbox.md`.

## End

Follow "End" in `/cycle`. Name the new articles in the PR body.
