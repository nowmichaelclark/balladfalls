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
# Needs gh. A failed API call reads as "not started", so it waits on.
set -u
pr=${1:?usage: tools/wait-ci.sh <pr> [minutes]}
limit=${2:-60}
need='^(core|docs|longform|fdroid|android)$'
end=$(( $(date +%s) + limit * 60 ))
rows=
# REST only: a cloud session refuses GraphQL, which `gh pr checks` uses.
api() { gh api "repos/{owner}/{repo}/$1" "${@:2}"; }
ok='IN("success", "neutral", "skipped")'
state="if .status != \"completed\" then \"pending\" elif (.conclusion | $ok) then \"pass\" else \"fail\" end"
# One line for each check of the PR's last commit: "bucket<TAB>workflow / name".
list() {
  local sha runs id name bucket
  sha=$(api "pulls/$pr" --jq .head.sha) || return
  # The newest run of each workflow and event.
  runs=$(api "actions/runs?head_sha=$sha&per_page=100" --jq "
    [.workflow_runs[] | select((.name | test(\"$need\")) or .name == \"export\")]
    | group_by([.name, .event]) | map(max_by(.run_number))[]
    | \"\(.id) \(.name) \($state)\"") || return
  while read -r id name bucket; do
    [[ -n $id ]] || continue
    if [[ $name != export ]]; then
      printf '%s\t%s / run %s\n' "$bucket" "$name" "$id"
    else
      api "actions/runs/$id/jobs?per_page=100" \
        --jq ".jobs[] | select(.name != \"long\") | \"\($state)\texport / \(.name)\"" || return
    fi
  done <<<"$runs"
}
while :; do
  rows=$(list 2>/dev/null) || true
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
if grep -qE '^fail' <<<"$rows"; then
  echo "PR $pr: RED. Do not merge."
  exit 1
fi
echo "PR $pr: green. The merge policy's checks passed."
