#!/bin/sh
# The render ahead's readings by dlrender (`--ahead`), for the native core
# to read the same (queue item 124d): six corpus loops, at a phone's
# 48 kHz in stereo on full and on Lite, and one at 44.1 kHz in mono. Each
# line ends with dlrender's `ahead=LEVEL,PEAK`. CI's build job hands them
# to the native crate's tests (`DL_AHEAD_LINES`) and to the instrumented
# tests on the emulator (`AHEAD_LINES`, android/emulator-native.sh).
#
#   android/ahead-lines.sh [DLRENDER]
#
# DLRENDER is a built dlrender; without one, it is built (core/, release).

set -eu

here=$(cd "$(dirname "$0")" && pwd)
dlrender=${1:-}
if [ -z "$dlrender" ]; then
  (cd "$here/../core" && cargo build --release --example dlrender >&2)
  dlrender="$here/../core/target/release/examples/dlrender"
fi
"$dlrender" --corpus 20261009:3 --seconds 0.1 --rate 48000 --stereo --ahead --meter
"$dlrender" --corpus 20261009:2 --seconds 0.1 --rate 48000 --stereo --lite --ahead --meter
"$dlrender" --corpus 20261009:1 --seconds 0.1 --rate 44100 --ahead --meter
