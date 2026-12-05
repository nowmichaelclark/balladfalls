#!/bin/sh
# The core, native, on a headless emulator:
# installs the app and its instrumented tests and runs them
# (app/src/androidTest/kotlin/app/loops/NativeCoreTest.kt): the golden loop's
# samples (and the web's line, if given) rendered through the JNI, a device
# change, and five minutes of a seed on an AAudio stream with no underrun and
# nothing late; the render ahead read as dlrender reads it, and the audio
# thread with it idle and measuring. What CI's `native` job runs.
#
#   android/emulator-native.sh APP.apk TEST.apk [SUMMARY.md]
#
# WASM_LINE, if set, is a line tools/player-wasm.mjs printed (the web's
# module), held to the native render too. AHEAD_LINES, if set, are the lines
# android/ahead-lines.sh printed: each loop's render ahead, read natively,
# reads as dlrender read it (queue item 124d). SECONDS_PLAYED (300) is how long
# the play test plays. PAIRS (3) is the render ahead test's pairs of phases;
# CONTROL=1 keeps the render ahead idle in both phases of each pair, to
# measure the emulator's own noise (queue item K3). SUMMARY, if given, gets
# the figures as Markdown.
#
# The emulator plays into the host's sound server: run one first (CI starts
# PulseAudio with a null sink, which takes the samples at the real rate).

set -eu

apk=${1:?usage: android/emulator-native.sh APP.apk TEST.apk [SUMMARY.md]}
test_apk=${2:?usage: android/emulator-native.sh APP.apk TEST.apk [SUMMARY.md]}
summary=${3:-}
here=$(cd "$(dirname "$0")" && pwd)
. "$here/emulator-lib.sh"
boot_emulator

id=$(sed -n 's/^driftloom\.applicationId=//p' "$here/gradle.properties")
adb install -r "$apk"
adb install -r "$test_apk"
echo "audio: $(adb shell dumpsys media.audio_flinger 2>/dev/null | grep -m3 -iE 'output thread|sample rate|hal frame' | tr -d '\r' | tr '\n' ';')"

out=$(mktemp)
wasm=$(printf '%s' "${WASM_LINE:-}" | tr ' ' '_')
# Only the words a line's job needs, spaces as `_` and lines apart by `@`.
ahead=$(printf '%s\n' "${AHEAD_LINES:-}" | awk '/ahead=/ { s = ""; for (i = 1; i <= NF; i++) if ($i ~ /^(seed|quality|layout|rate|wander|ahead)=/) s = s (s == "" ? "" : "_") $i; printf "%s%s", (n++ ? "@" : ""), s }')
set -- -e seconds "${SECONDS_PLAYED:-300}"
[ -n "$wasm" ] && set -- "$@" -e wasm "$wasm"
[ -n "$ahead" ] && set -- "$@" -e ahead "$ahead"
[ -n "${PAIRS:-}" ] && set -- "$@" -e pairs "$PAIRS"
[ "${CONTROL:-}" = 1 ] && set -- "$@" -e control 1
adb shell am instrument -w -r "$@" "$id.test/androidx.test.runner.AndroidJUnitRunner" | tr -d '\r' | tee "$out"

# The figures the tests reported (INSTRUMENTATION_STATUS: key=value).
figure() { sed -n "s/^INSTRUMENTATION_STATUS: $1=//p" "$out" | tail -1; }
if [ -n "$summary" ]; then
  {
    echo "### The core, native, on the emulator"
    echo
    echo "- golden line: \`$(figure line0)\`"
    [ -n "$wasm" ] && echo "- the web's line, rendered natively: \`$(figure line1)\`"
    for i in 0 1 2 3 4 5; do
      [ -n "$(figure "ahead$i")" ] && echo "- the render ahead: $(figure "ahead$i")"
    done
    for q in full lite; do
      if [ "${CONTROL:-}" = 1 ]; then
        echo "- the audio thread on $q, idle against idle (control): $(figure "idle-$q"); $(figure "control-$q"); ratio $(figure "ratio-$q")"
      else
        echo "- the audio thread on $q, the render ahead idle: $(figure "idle-$q"); measuring: $(figure "measuring-$q"); ratio $(figure "ratio-$q")"
      fi
    done
    echo "- a device change: \`$(figure reopen)\`"
    echo "- five minutes: underruns $(figure underruns), busiest callback $(figure busiest) of its deadline, mean $(figure mean) (an emulator's: it says nothing about a phone)"
    echo "- all of it: \`$(figure played)\`"
  } >>"$summary"
fi
grep -q '^OK (' "$out" || { echo "the native tests failed" >&2; exit 1; }
