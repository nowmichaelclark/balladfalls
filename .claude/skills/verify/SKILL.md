---
name: verify
description: Use to check claims marked [unverified] in the docs and the queue against primary sources (official docs, the project's own repo or release notes). Records the version of each source. Never marks a claim true from memory.
---

# Verify: check the facts

A claim that nobody checked has `[unverified]` after it (`AGENTS.md`, "How
Claude talks to Mikey"). This skill clears those marks, or proves them
wrong. A model that checks facts from its own memory does not verify. You
need web access (WebFetch or WebSearch), or docs that Mikey saved.

## Steps

1. List the open claims: `grep -rn "\[unverified" docs core android tools
   README.md ROADMAP.md AGENTS.md`. Take them in order of the work that
   waits on them. Stop after about 15, so the session stays small. If
   Mikey names a file or a claim, do that first.
2. For each claim, find a **primary source**. Use the official docs of the
   platform (Web Audio, Android, Cloudflare), the crate's own docs, or a
   release note. Use a forum post only when nothing better
   exists, and say so. A wiki article of this project is not a primary
   source. Follow its link to the source.
3. Note the **version** that the source applies to (the crate version, the
   Android level, the date of the page). A fact about an old version may be
   false in the pinned one. The pinned versions are in
   `core/rust-toolchain.toml`, `core/Cargo.toml` and
   `android/gradle.properties`.
4. Write the result in the doc, next to the claim.
   - True: replace `[unverified]` with `[checked: <source title and URL>,
     <name and version>, YYYY-MM-DD]`.
   - False: rewrite the sentence to what is true, add `(corrected)`, and
     write the consequence in **Weak spots**. If the fix needs a design
     change, do not make it. Add a line to `docs/inbox.md`.
   - Unclear: keep `[unverified]`, and add what you found and the next
     step.
5. Never mark a claim true from memory. If you find no source, the claim
   stays `[unverified]`.
6. A claim about speed needs a measurement (`tools/perf.mjs`, and the
   devices of Mikey). No document proves it. Leave the mark, and add a line
   to `docs/inbox.md`.
7. If the facts are research for an item, put the source in the wiki
   article too.

Follow `/finish` for the PR. Write the summary in the plain style
(`/plain-style`), and end with **Weak spots**.
