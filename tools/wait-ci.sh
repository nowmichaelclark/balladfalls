#!/usr/bin/env bash
# Wait until the checks that a merge needs end on a PR, then exit.
#
# Run it as a background command (Claude Code: Bash with
# run_in_background), so that the session wakes when CI ends. A session
# that ends its turn with no background command still running does not
# wake again by itself.
#
# Usage: tools/wait-ci.sh <pr> [minutes]   (minutes: default 60)
# Exit:  0 green, 1 red or cancelled, 2 time limit.
#
# It waits only for the workflows of the merge policy
# (.claude/skills/finish/merge-policy.md): core, docs, longform, fdroid
# and android, and the export workflow's jobs except `long` (its rows), where
# the PR runs them. It does not wait for export's `long` job or the nightly.
# Needs gh.
set -u
pr=${1:?usage: tools/wait-ci.sh <pr> [minutes]}
limit=${2:-60}
need='^(core|docs|longform|fdroid|android)$'
end=$(( $(date +%s) + limit * 60 ))
rows=
while :; do
  # gh exits non-zero while checks are pending or red, so read stdout only.
  rows=$(gh pr checks "$pr" --json workflow,name,bucket \
    --jq ".[] | select((.workflow | test(\"$need\")) or (.workflow == \"export\" and .name != \"long\")) | \"\(.bucket)\t\(.workflow) / \(.name)\"" \
    2>/dev/null) || true
  # core and docs run on every PR. Until both show, CI has not started.
  if grep -q $'\tcore / ' <<<"$rows" && grep -q $'\tdocs / ' <<<"$rows" \
    && ! grep -q '^pending' <<<"$rows"; then
    break
  fi
  if (( $(date +%s) >= end )); then
    echo "PR $pr: still running after $limit min:"
    printf '%s\n' "$rows" | sort
    exit 2
  fi
  sleep 30
done
printf '%s\n' "$rows" | sort
if grep -qE '^(fail|cancel)' <<<"$rows"; then
  echo "PR $pr: RED. Do not merge."
  exit 1
fi
echo "PR $pr: green. The merge policy's checks passed."
