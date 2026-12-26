//! Named constants a clip can move, in the `sketch` build
//! only.
//!
//! The A/B clips of Bird's-eye and Research change one number and nothing else:
//! the bass layer's lift, say, at 3 dB and at 5.5. In the app that number is
//! a `const`, and moving it meant editing the source and rebuilding. Here
//! the places that matter read it through [`get`], with the `const` as the
//! default, and `dlrender --set bass.LIFT_DB=3` sets it ([`set`]). With the
//! feature off none of this exists, so the app's build is the same bytes.
//!
//! To make a constant movable: add its name to [`NAMES`], and where the
//! core reads it write `#[cfg(feature = "sketch")] let x = tuning::get(NAME,
//! x);` before the first use. A name is `block.CONSTANT`, ASCII.
//!
//! The values are process-wide: a render sets them before it starts and
//! leaves them alone, so two renders at once with different values would
//! trample each other. Each clip is its own process.

use core::sync::atomic::{AtomicU64, Ordering};

/// The constants that can move: their names, as `--set` spells them. A
/// constant is in this list or it cannot be set.
///
/// - `bass.LIFT_DB`: the bass layer's lift.
/// - `latefloor.SECONDS_MAX`: the longest wait lateFloor draws, in seconds
///   (the data's is 30); lets the wait run past it, as a slow opening's does.
///   The draw stays what it is for the same seed, spread
///   over the wider range (`choices::late_floor_of`).
/// - `latefloor.FADE`: seconds the kit and the bass take to rise to their
///   level after they arrive (0, the data's, is at once); a velocity ramp on
///   each from its arrival (`Sequencer::schedule_step`).
/// - `master.CENTS`: the whole loop's tuning against A440, in cents; every
///   pitched voice reads it where a note becomes Hz (`blocks::midi_to_freq`).
///   The kick's own tuned pitch and the noise voices keep theirs.
/// - `chords.RETUNE`: 1 sends the chords channel a retune to the whole chord
///   at every chord of the progression, where today it hears one only while
///   the organ plays (0, the default). A chord sketch (`HEARS` a retune)
///   needs no silent organ with it, and sees an arpeggio's chord whole
///   (`Sequencer::retune_chords`). A loop with the organ keeps the organ's
///   own.
/// - `chords.DIP_DB`: the chords' dip under the bass, in dB
///   (`player::synth::CHORDS_DIP_DB`, -3.5); 0 plays the chords as they were
///   before queue item 126.
/// - `bass.PLUCK_TAIL`: 1 lets a plucked bass's soft harmonics go when the
///   pluck does, 0.3 s in at the latest; 0 (the default, today's) holds them
///   for the note's whole length, over a note that is gone (item 153).
/// - `bass.SUB_SOFT`: 1 plays the `sub` bass's filtered sawtooth as a
///   triangle with nearly the same fundamental (0.5 dB up), so without the saw's high overtones
///   (item 153); 0, the default, is today's.
pub const NAMES: [&str; 8] = ["bass.PLUCK_TAIL", "bass.SUB_SOFT", "bass.LIFT_DB", "latefloor.SECONDS_MAX", "latefloor.FADE", "master.CENTS", "chords.RETUNE", "chords.DIP_DB"];

/// The bits of NaN, which means "not set" (every real value is a finite
/// number, which `set` insists on).
const UNSET: u64 = 0x7ff8_0000_0000_0000;

static VALUES: [AtomicU64; NAMES.len()] = [const { AtomicU64::new(UNSET) }; NAMES.len()];

/// Move the constant `name` to `value` for the rest of the process. False,
/// and nothing moves, for a name that is not in [`NAMES`] or a value that is
/// not a finite number.
pub fn set(name: &str, value: f64) -> bool {
    let Some(i) = NAMES.iter().position(|n| *n == name) else { return false };
    if !value.is_finite() {
        return false;
    }
    VALUES[i].store(value.to_bits(), Ordering::Relaxed);
    true
}

/// The constant `name`: the value `set` gave it, or `default` if none was
/// (or the name is not in [`NAMES`]).
#[must_use]
pub fn get(name: &str, default: f64) -> f64 {
    let Some(i) = NAMES.iter().position(|n| *n == name) else { return default };
    let bits = VALUES[i].load(Ordering::Relaxed);
    if bits == UNSET { default } else { f64::from_bits(bits) }
}
