//! Ears 135 sketch: chordPulse, the chord layer pulsing in time.
//!
//! On six records of piles 10 and 11 the held chords swing in level once,
//! twice or four times a beat, steady to the tempo (the wiki's "The third
//! synthesis"): *Largo* four to a beat and 20% deep, *Es war einmal* two and
//! 26%, *Zum Wohl* 18%. No block of the core does it.
//!
//! A whole-channel processor on the chords channel (`where.txt`): a smooth
//! level swing, loudest on the beat, `rate` in Hz (the loop's beats a second
//! times 2 or 4: the job's `set` gives `pulse.RATE`), its deepest dip `depth` of the level, and
//! `at` the loop's start in seconds. The layer's power stays what it was.

use crate::block::{Block, Channel, Context, Probe, Setting, Signal};
use crate::math;

/// How the pulse is set.
#[derive(Clone, Copy)]
pub struct Settings {
    /// Pulses a second.
    pub rate: f64,
    /// How far each dips, 0 to 1.
    pub depth: f64,
    /// When the loop starts, in seconds.
    pub at: f64,
}

/// The settings the registry starts it with.
pub const REST: Settings = Settings { rate: 4.0, depth: 0.4, at: 0.05 };

/// The pulse: only its settings, since the time tells it where it is.
pub struct Sketch {
    s: Settings,
}

impl Sketch {
    /// At rest, all zeros.
    #[must_use]
    pub const fn new() -> Self {
        Sketch { s: Settings { rate: 0.0, depth: 0.0, at: 0.0 } }
    }
}

impl Default for Sketch {
    fn default() -> Self {
        Self::new()
    }
}

impl Block for Sketch {
    type Settings = Settings;

    const PROBES: &'static [Probe<Settings>] = &[
        Probe { name: "eighths", settings: REST },
        Probe { name: "sixteenths", settings: Settings { rate: 6.0, depth: 0.35, at: 0.05 } },
    ];

    const INPUT: bool = true;

    const SETTINGS: &'static [Setting] =
        &[Setting { name: "rate", probe: 6.0 }, Setting { name: "depth", probe: 0.6 }, Setting { name: "at", probe: 0.05 }];

    fn start(&mut self, s: &Settings, _: &Context) {
        self.s = *s;
    }

    fn span(&self) -> (u64, u64) {
        (0, u64::MAX)
    }

    fn set(&mut self, setting: usize, value: f64, _: f64, _: &Context) {
        match setting {
            0 => self.s.rate = value.clamp(0.0, 20.0),
            1 => self.s.depth = value.clamp(0.0, 1.0),
            _ => self.s.at = value,
        }
    }

    #[allow(clippy::cast_possible_truncation, clippy::cast_precision_loss)]
    fn render(&mut self, block: u64, cx: &Context, signal: &mut Signal) {
        let Settings { rate, depth, at } = self.s;
        let rate = crate::tuning::get("pulse.RATE", rate);
        let depth = crate::tuning::get("pulse.DEPTH", depth);
        // The mean of the swing's square, taken back.
        let level = 1.0 / math::sqrt((1.0 - depth / 2.0) * (1.0 - depth / 2.0) + depth * depth / 8.0);
        let first = block as f64; // the block's first frame
        for (i, x) in signal.iter_mut().enumerate() {
            let t = (first + i as f64) / cx.rate - at;
            let dip = 0.5 - 0.5 * math::cos(core::f64::consts::TAU * rate * t);
            *x *= ((1.0 - depth * dip) * level) as f32;
        }
    }
}

// It works on everything its channel plays.
impl Channel for Sketch {
    const WHOLE: bool = true;
}
