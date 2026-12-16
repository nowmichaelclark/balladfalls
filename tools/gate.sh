#!/bin/sh
# The fast gate: the checks that hold a merge, in parts that CI runs side by side
# (.github/workflows/core.yml) and a session runs here before it pushes.
#
#   tools/gate.sh                 every part, one after another
#   tools/gate.sh core            the committed .wasm is its source; the
#                                 core's tests (and the dummy build's); the
#                                 generator's wasm build compiles;
#                                 clippy pedantic at zero
#   tools/gate.sh sketch          the same tests and clippy, sketch build
#   tools/gate.sh node            the Node tests, the generation goldens,
#                                 the balance lock and the voices' loudness
#                                 table, on the core's generator
#                                 (the tools' and the dummy builds: it makes them first)
#   tools/gate.sh baseline [PARTS]
#                                 the core against its baseline ("nothing
#                                 moved"); PARTS as baseline.mjs --only takes
#                                 them, so CI can run them side by side
#   tools/gate.sh flac            the FLAC writer on real renders against
#                                 the reference decoder (tools/flac.mjs; needs flac or ffmpeg), and
#                                 the app's audio export (tools/export.mjs: its files decode and null
#                                 against straight renders, and its sizes)
#   tools/gate.sh level           the export's level (item 124c, tools/export.mjs --level 10;
#                                 needs ffmpeg)
#   tools/gate.sh docs            the live docs' sizes, and that sw.js
#                                 lists every file that the app loads
#
# What is not here runs nightly (.github/workflows/nightly.yml) and never
# holds a merge: every target's golden renders, Endless for 24 hours,
# rendering ahead's sweep and the other sample rates. A red nightly is fixed
# by the next session that sees it.
#
# Nothing here needs a browser: the baseline plays the player in Node.

set -eu

root=$(cd "$(dirname "$0")/.." && pwd)
cd "$root"

core() {
  tools/build-core.sh --check
  (cd core && cargo test --locked)
  # The generator's wasm build (tools/gen-core.sh, nightly only) leaves
  # the player out: it must compile on its own (queue K4).
  (cd core && cargo check -q --lib --locked --target wasm32-unknown-unknown --no-default-features --features generator)
  # Additions leave old codes as they sound: the dummy
  # build's members at a later version move no golden.
  (cd core && cargo test --locked --features dummy --test dummy)
  (cd core && rustup component add clippy >/dev/null 2>&1 || true
   cargo clippy --all-targets --locked -- -W clippy::pedantic -D warnings
   cargo clippy --lib --locked --features capi -- -W clippy::pedantic -D warnings
   cargo clippy --lib --locked --features tools -- -W clippy::pedantic -D warnings
   cargo clippy --all-targets --locked --features dummy -- -W clippy::pedantic -D warnings)
}

sketch() {
  (cd core && cargo test --locked --features sketch)
  (cd core && rustup component add clippy >/dev/null 2>&1 || true
   cargo clippy --all-targets --locked --features sketch -- -W clippy::pedantic -D warnings)
}

node_part() {
  # The tools' build: the generator's parts, for the tests and tools that
  # read them (tools/gen-lib.mjs).
  tools/build-core.sh --tools
  # The dummy build (a later version), which test/versions.test.mjs plays
  # the 1.0 codes on.
  tools/build-core.sh --dummy
  for t in test/*.test.mjs; do
    echo "gate: node $t"
    node "$t"
  done
  node tools/gen-golden.mjs --check
  node tools/stats.mjs --check
  node tools/unasked.mjs --check
  # Each voice's loudness, as the joins and the level estimate read it
  # (data/longform.txt's [longform loudness]): a change to a voice's sound
  # must measure its line again in the same PR. Nightly only until
  # 2026-12-15, when item 128 moved two lines and nothing held the merge.
  node tools/voice-loudness.mjs --check
}

baseline() {
  if [ -n "${1:-}" ]; then
    node tools/baseline.mjs --only "$1"
  else
    node tools/baseline.mjs
  fi
}

docs() {
  node tools/check-docs.mjs
  node tools/sw-files.mjs
}

flac_part() {
  node tools/flac.mjs
  node tools/export.mjs
}

# The export's level (item 124c): ffmpeg reads every file.
level_part() {
  node tools/export.mjs --level 10
}

case "${1:-all}" in
  core) core ;;
  sketch) sketch ;;
  node) node_part ;;
  baseline) baseline "${2:-}" ;;
  docs) docs ;;
  flac) flac_part ;;
  level) level_part ;;
  all) docs; core; sketch; node_part; flac_part; level_part; baseline ;;
  *) echo "usage: tools/gate.sh [core | sketch | node | baseline [PARTS] | flac | level | docs]" >&2; exit 2 ;;
esac
echo "gate: ${1:-all} passed"
