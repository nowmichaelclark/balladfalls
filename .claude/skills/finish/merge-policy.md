# Merge policy

`/finish` and `/birdseye` merge by these rules. They were in `docs/QUEUE.md`
until 2026-11-30.

Mikey decides this section.

- (yes, from Mikey) When CI is green and every check of the item passes (`.claude/skills/build/rules.md`), Claude
  Code merges its own PR and starts the next item.
- (Mikey, 2026-11-10; kept past 1.0 on 2026-11-25) "CI is green" means the
  fast gate: the `core` and `docs` workflows (locally `tools/gate.sh`). The
  nightly's slow renders (`nightly.yml`) never hold a merge. The next session
  that sees a red nightly fixes it.
- (Mikey, 2026-11-17) The gate is read from CI: green `core` and `docs`
  workflows on the PR's last commit are the gate. `tools/gate.sh` locally is
  not required (CI runs the same script, in parallel, in about five minutes).
  Run a part locally only to find a failure. The long pieces' full check is
  read from CI too: on a PR that moves what a loop plays, the `longform`
  workflow must be green on the last commit, with its table job saying that it
  kept every check that main kept. Never run heavy checks side by side on
  Mikey's machine (about 7 GB).
- (Mikey, 2026-12-06) The arc's step check ("no step past 2 LU between
  neighboring units of the loop's own notes, 3 LU between any") is judged
  against main, piece by piece. A piece passes within the limits, or, when
  it plays the same notes as on main (the table's notes hash), within main's
  own step for that piece plus 0.3 LU. A piece whose notes changed keeps the
  fixed limits. A bass note that only starts slower (swellBass) is the same
  note (Mikey, 2026-12-23, PR #108). `tools/longform-margin.mjs` holds the rule, and the table job
  prints each piece that passes only by the margin.
- (Mikey, 2026-11-18) The `export` workflow is not part of the gate, but the
  hands usually wait for it to pass before they merge. They can merge without
  it when the PR is docs-only or a minor change. Say so in the PR.
- (Mikey, 2026-11-18) The brain may merge any hands PR, not only a docs-only
  one, once CI is green on its last commit and it matches its prompt.
- (Mikey, 2026-11-18) Do not wait for the `export` workflow's `long` job:
  merge once every other check is green on the last commit (the export rows
  included).
- (Mikey, 2026-11-25, at 1.0) Save every long run for the nightly: "can we
  skip any long waits and save those for nightly checks?" Nothing that takes
  more than about 30 minutes holds a merge, now or after 1.0: not the
  nightly's renders, not the export workflow's `long` job, and not its ten
  rows. A merge waits for the gate (`core`, `docs`) and, on a PR that touches
  them, the `fdroid` and `android` workflows.
- (Mikey, 2026-11-30 and 2026-12-01) Do not wait for a check that does not
  apply to the change. A docs-only PR waits only for the `docs` workflow.
  If CI was green on an earlier commit of the PR, look at the commits since
  then. If each one changes only docs (`*.md`, `docs/`), or only files that
  no pending check covers, merge now. A check covers a file when its
  workflow's `paths` list matches it, or the workflow has no `paths` list.
  Do not ask Mikey. Say why in a PR comment, for example: "The commits since
  <sha> change only docs. CI was green on <sha>." A change to code, data,
  the core, tools or workflows still waits for its checks.
- (Mikey, 2026-12-01, "Merge now", PR #50) The common case: the last commit
  only adds the item's line in `docs/DONE.md` (or another docs change), and
  the commit before it, with the same code, passed every check. That last
  commit needs no CI rerun of its own. Do not wait for it (a full rerun takes
  about an hour). Check it with
  `gh api repos/<owner>/<repo>/compare/<green>...<head> --jq '.files[].filename'`:
  merge only if each file it lists is docs (`*.md`, `docs/`). The `docs`
  workflow on the last commit must still be green.
- (Mikey, 2026-12-01, the lessons of the `/cycle start` run) **Mikey's
  exceptions.** Mikey can make an exception to this policy, for example
  "Merge now" while a check is red or not finished. Then the session that
  he told carries it out itself. It writes a PR comment with his words and
  the date. A `/cycle start` conductor does not pass the exception on to
  another session. That session's permission check refuses an approval
  that comes from another session, because the message is not from the
  user (PR #50). The conductor merges the PR itself.
- (Mikey, 2026-12-01, the same lessons) **Re-run a failed job only for a
  named cause.** Read its log first. Re-run it once only for a cause that you
  can name. That is a network or runner fault (for example, Maven did not
  serve a plugin), or a known noisy check below. Say the cause in a PR comment.
  Never re-run the same failure twice. A failure with no named cause is a
  bug: find it and fix it. Item 124b re-ran a red `android` job as
  "flaky". But two new `js/` files were missing from `sw.js`, and the APK
  got a 404. Now `tools/sw-files.mjs` checks it.

## Known noisy checks

A check here can fail on a correct change. Re-run it once when its log
shows the pattern below. If it fails again, it is a real failure.

- **CI's timings:** the two timing checks of `docs/QUEUE.md`, "Known
  issues" ("CI's timings"). Re-run them once.
