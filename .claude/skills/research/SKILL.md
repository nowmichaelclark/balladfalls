---
name: research
description: Use when Mikey starts a Research session. Writes what is known as articles in the Workshop Wiki, researches before a queue item, and measures records that Mikey loves against Ballad Falls with tools/ears/. With lab, tests one idea with a prototype and a measurement. With scout, looks for new techniques, math and tools that could beat what the app does now. Changes no app code.
argument-hint: "[a question, scout [area], or lab [idea]]"
disable-model-invocation: true
model: claude-sonnet-5-5
effort: medium
---

# Research: what is known, in the wiki

Read `.claude/skills/cycle/SKILL.md` first (the rules of every session).
Research goes in the Workshop Wiki (`nowmichaelclark/hub`, folder
`wiki/Ballad Falls/`). In this repo, link to the article and keep only the
result that an item needs. This session changes no app code and no core.

## Scout mode

If Mikey starts the session with `scout` (`/research scout`, or
`/research scout <area>`), follow `.claude/skills/research/scout.md`
instead of the steps below. Read "Find what is new" first.

## Lab mode

If Mikey starts the session with `lab` (`/research lab`, with or without an
idea), follow `.claude/skills/research/lab.md` instead of the steps below.
A row or item whose name starts with "Lab:" or "Scout:" uses that mode.

## Steps

1. Write the question that the item or Bird's-eye asks, in one sentence.
2. Read what the wiki already has. Do not write an article that exists.
   If the hub (the wiki's repo) is not at `~/dev/hub`, clone it:
   `gh repo clone nowmichaelclark/hub ~/dev/hub`.
3. Find two or three sources: papers, open-source code, articles. Note the
   method, the cost and the license of each.
4. Write the article with `~/dev/hub/.claude/skills/write-article/SKILL.md`.
   Never invent a source. If you cannot check a fact against a page that
   you read, leave it out.
5. Follow the wiki's `finish` skill (`~/dev/hub/.claude/skills/finish/SKILL.md`).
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

## Find what is new

Your training data stops months before today. Never trust memory for what
is current. Look at the sources themselves. Search results can be days
behind, so go to the place where news first appears:

- **The platform.** Use `gh` for the specs and tools that the app stands
  on: the Web Audio API (`WebAudio/web-audio-api`), WebAssembly
  (`WebAssembly/proposals`) and Rust (`rust-lang/rust`). Read the newest
  releases, merged changes and open proposals: `gh release list -R <repo>`,
  `gh pr list -R <repo> --state merged`. Read the newest release notes of
  Chrome, Firefox and Safari for audio, AudioWorklet and WebAssembly.
- **If `gh` fails** (a cloud session often has no access to other
  repos), use the public REST API with `curl`. It allows about 60 calls an
  hour, so keep them few:
  `https://api.github.com/repos/<owner>/<repo>/releases?per_page=5`, and
  `.../pulls?state=closed&sort=updated&direction=desc&per_page=30` (keep
  the ones with a recent `merged_at`). `git ls-remote --tags <url>` also
  works. Crates: `curl -A research https://crates.io/api/v1/crates/<name>`.
  Papers: `https://export.arxiv.org/api/query?search_query=cat:<cat>&sortBy=submittedDate&sortOrder=descending`.
- **The craft.** For a sound or a method, read the newest papers (arXiv
  `cs.SD` and `eess.AS`, DAFx, ISMIR) and the posts and talks of the people
  who make it.
- **Recent code.** Search GitHub for new repos and commits that solve the
  same problem (`gh search repos <words> --sort updated`).
- **Fresh search.** Use extended web search with the year and the month
  in the query, and look at the date of each result.

Write the date of each new fact. A fact from a preprint, a pull request
or a blog post is new, not settled. Mark it `[unverified]` until a test or
a render in this repo shows it. A new method goes to the queue only as an
item with checks. Background articles in the wiki use settled sources only
(`write-article`). Put new findings in the project article, with dates.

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
