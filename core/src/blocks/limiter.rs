//! The master's last stage (queue item 124a): a lookahead limiter that
//! holds the true peak at its ceiling (-1.0 dBTP, `data/loudness.txt`).
//!
//! - **The detector.** It aims a margin under the ceiling (0.1 dB), for
//!   the crests that fall between its points. Each channel 4x oversampled (`meter::Interp`, the
//!   meter's on full quality, a cheaper one on Lite that reads a little
//!   high),
//!   so a peak between two samples counts. Each sample asks for the gain
//!   that brings the larger of the peaks either side of it to the ceiling,
//!   or 1.
//! - **The gain.** The least gain asked for over the lookahead window,
//!   then a release that climbs back towards 1 with its time constant and
//!   falls at once, then the mean over the same window. The mean of a
//!   window that holds a peak's sample is never more than that sample
//!   asks for, so the gain is there in time, and it moves in straight lines
//!   with no step: no click, and no gain that rides a single wave.
//! - **The lookahead.** The signal is delayed by the detector's lag and the
//!   window less one frame: together the old ceiling's 6 ms pre-delay
//!   (`PRE_DELAY` in `compressor`, rounded as it rounds), so the latency
//!   stays what it was.
//! - **Stereo.** One gain for both sides, from the louder, as the
//!   compressors share theirs.
//!
//! Below the ceiling it asks for 1 everywhere, the mean is exactly 1, and
//! the output is the input, delayed, to the bit. It allocates nothing; the
//! rings are sized for `crate::MAX_RATE`.

// Frame counts and sample values cross between ints and floats on purpose.
#![allow(clippy::cast_possible_truncation, clippy::cast_precision_loss, clippy::cast_sign_loss)]

use crate::block::{Block, Context, Probe, Signal};
use crate::blocks::meter::{Interp, TAPS};
use crate::math;
use crate::QUANTUM;

/// The most channels: a stereo render's two.
pub const CHANNELS: usize = 2;
/// The rings: room for 6 ms at the highest rate, and a power of two.
const RING: usize = 2048;
const MASK: usize = RING - 1;
/// The latency, in seconds: the old ceiling's pre-delay.
const LATENCY: f32 = 0.006;

/// What sets it: the ceiling in dBTP, the margin it aims under it in dB,
/// and the release's time constant in seconds (`data/loudness.txt`), and
/// whether the cheap detector is used.
#[derive(Clone, Copy, Debug)]
pub struct Settings {
    pub ceiling: f64,
    pub margin: f64,
    pub release: f64,
    pub cheap: bool,
}

/// The master's limiter and trim (`data/loudness.txt`, queue item 124).
#[derive(Clone, Copy, Debug)]
pub struct Loudness {
    /// The limiter's ceiling, in dBTP (`[loudness limiter]`), and how far
    /// under it, in dB, it aims (its detector's margin).
    pub ceiling: f64,
    pub margin: f64,
    /// The limiter's release, its time constant in seconds.
    pub release: f64,
    /// The trim (`[loudness trim]`, `trim`): the level every loop plays at,
    /// in LUFS; how far over the ceiling, in dB, the loudest peak may reach
    /// before the limiter (what it may take off), and for a loop that needs
    /// more than that, the less it gets; the trim's range, in dB;
    /// the trim before any loop's level arrives; the seconds a render ahead
    /// measures (at full quality, and on Lite), the latest a late floor may come in for it to measure from
    /// there, and the dB its true peak is taken higher; and the fastest a
    /// level measured late is glided to, in dB a second.
    pub target: f64,
    pub budget: f64,
    pub held_budget: f64,
    pub low: f64,
    pub high: f64,
    pub rest: f64,
    pub ahead: f64,
    pub ahead_lite: f64,
    pub open_most: f64,
    pub ahead_margin: f64,
    pub rate: f64,
    /// An export's level (`[loudness export]`, queue item 124c): the level
    /// a file plays at, in LUFS, and the most the limiter may take off its
    /// loudest peak, in dB. A file is measured whole first, so it has one
    /// exact trim, and no held budget.
    pub export_target: f64,
    pub export_budget: f64,
}

/// A loop's level from its notes (`[loudness estimate]`,
/// `generator::level::estimate`): each layer's weight in dB, in the
/// generator's layer order (drums, bass, chords, melody, texture), then
/// the offset in dB to LUFS at no trim, and the dB a whole unit of the
/// tone's space adds; the true peak over the level, in dB, and what each
/// of the drums', the bass's, the chords' and the tune's share of the
/// power adds to it; and the margin over that peak the trim at load
/// keeps within the budget.
#[derive(Clone, Copy, Debug)]
pub struct Estimate {
    pub weights: [f64; 5],
    pub offset: f64,
    pub space: f64,
    pub peak: f64,
    pub peaks: [f64; 4],
    pub margin: f64,
}

/// A number from its bits, as build.rs writes every number.
const fn f(bits: u64) -> f64 {
    f64::from_bits(bits)
}

// The table, written by build.rs: every number by its bits.
#[allow(clippy::unreadable_literal)]
mod table {
    use super::{Estimate, Loudness, f};
    include!(concat!(env!("OUT_DIR"), "/gen_loudness.rs"));
}
pub use table::{ESTIMATE, LIMITER};

/// The settings the master starts with (`data/loudness.txt`).
pub const REST: Settings = Settings { ceiling: LIMITER.ceiling, margin: LIMITER.margin, release: LIMITER.release, cheap: false };

/// The limiter. All zeros, as the master that holds it; `init` builds it.
#[derive(Clone)]
pub struct Limiter {
    ceiling: f32,
    /// How far the release climbs towards 1 each frame.
    climb: f32,
    interp: Interp,
    /// The frames of the window (the least, then the mean) and of the
    /// whole delay.
    window: usize,
    delay: usize,
    /// Frames seen since the start.
    t: u64,
    /// Each channel's detector history (the last `TAPS - 1` samples).
    history: [[f32; TAPS]; CHANNELS],
    /// Each channel's delayed signal.
    line: [[f32; RING]; CHANNELS],
    /// The peak of the interval before this one.
    before: f32,
    /// The window's least: a ring of rising gains and when each was asked.
    least: [f32; RING],
    when: [u64; RING],
    head: usize,
    len: usize,
    /// The release's gain.
    released: f32,
    /// The mean: the window's gains and their sum.
    gains: [f32; RING],
    sum: f64,
    /// The last frame's gain, and the least since `deepest` was asked.
    gain: f32,
    lowest: f32,
}

impl Limiter {
    /// All zeros; `init` builds it.
    #[must_use]
    pub const fn new() -> Self {
        Limiter {
            ceiling: 0.0,
            climb: 0.0,
            interp: Interp::new(),
            window: 0,
            delay: 0,
            t: 0,
            history: [[0.0; TAPS]; CHANNELS],
            line: [[0.0; RING]; CHANNELS],
            before: 0.0,
            least: [0.0; RING],
            when: [0; RING],
            head: 0,
            len: 0,
            released: 0.0,
            gains: [0.0; RING],
            sum: 0.0,
            gain: 0.0,
            lowest: 0.0,
        }
    }

    /// Build it at `rate` with `s`, and start from silence.
    pub fn init(&mut self, rate: f64, s: &Settings) {
        self.ceiling = math::pow(10.0, (s.ceiling - s.margin) / 20.0) as f32;
        self.climb = (1.0 - math::exp(-1.0 / (s.release.max(1e-3) * rate))) as f32;
        if s.cheap {
            self.interp.cheap();
        } else {
            self.interp.build();
        }
        // The old ceiling's pre-delay, in frames, as Chromium rounds it.
        let delay = ((LATENCY * rate as f32) as usize).clamp(self.interp.lag() + 1, RING - 1);
        self.delay = delay;
        self.window = delay + 1 - self.interp.lag();
        self.reset();
    }

    /// Start from silence, at rest.
    pub fn reset(&mut self) {
        self.t = 0;
        self.history = [[0.0; TAPS]; CHANNELS];
        self.line = [[0.0; RING]; CHANNELS];
        self.before = 0.0;
        self.least = [0.0; RING];
        self.when = [0; RING];
        self.head = 0;
        self.len = 0;
        self.released = 1.0;
        self.gains = [1.0; RING];
        self.sum = self.window as f64;
        self.gain = 1.0;
        self.lowest = 1.0;
    }

    /// The latency, in frames.
    #[must_use]
    pub fn delay(&self) -> usize {
        self.delay
    }

    /// Carry the first channel's memory into the second, as when the
    /// render goes from one lane to two; the gain goes on as it was.
    pub fn widen(&mut self) {
        let [first, second] = &mut self.line;
        second.copy_from_slice(first);
        let [first, second] = &mut self.history;
        second.copy_from_slice(first);
    }

    /// The gain of the last frame, in dB (0 at rest).
    #[must_use]
    pub fn reduction(&self) -> f32 {
        20.0 * math::log10f(self.gain.max(1e-6))
    }

    /// The least gain since this was last asked, in dB.
    pub fn deepest(&mut self) -> f32 {
        let db = 20.0 * math::log10f(self.lowest.max(1e-6));
        self.lowest = self.gain;
        db
    }

    /// One block of `channels` of `lanes`, in place.
    pub fn process(&mut self, lanes: &mut [[f32; QUANTUM]; CHANNELS], channels: usize) {
        let n = channels.clamp(1, CHANNELS);
        // The peak around each frame, the louder channel's.
        let mut peaks = [0.0f32; QUANTUM];
        let taps = self.interp.taps();
        let keep = taps.saturating_sub(1);
        for (lane, history) in lanes.iter().zip(self.history.iter_mut()).take(n) {
            let mut input = [0.0f32; TAPS - 1 + QUANTUM];
            if let (Some(old), Some(new)) = (input.get_mut(..keep), history.get(..keep)) {
                old.copy_from_slice(new);
            }
            if let Some(now) = input.get_mut(keep..keep + QUANTUM) {
                now.copy_from_slice(lane);
            }
            // Nothing in reach can reach the ceiling: the peaks stay 0, and
            // every frame asks for 1.
            let most = input.iter().take(keep + QUANTUM).fold(0.0f32, |a, &x| a.max(x.abs()));
            if most * self.interp.gain() > self.ceiling {
                let mut these = [0.0f32; QUANTUM];
                self.interp.peaks(input.get(..keep + QUANTUM).unwrap_or(&[]), &mut these);
                for (p, &x) in peaks.iter_mut().zip(these.iter()) {
                    *p = p.max(x);
                }
            }
            if let (Some(h), Some(tail)) = (history.get_mut(..keep), input.get(QUANTUM..QUANTUM + keep)) {
                h.copy_from_slice(tail);
            }
        }
        let window = self.window as u64;
        let delay = self.delay;
        let ceiling = self.ceiling;
        let w = self.window as f64;
        for (i, &p) in peaks.iter().enumerate() {
            let t = self.t;
            // The gain the frame asks for: its peak and the one before.
            let around = p.max(self.before);
            self.before = p;
            let ask = if around > ceiling { ceiling / around } else { 1.0 };
            // The least over the window: drop the larger gains behind it,
            // and the one that has left the window.
            while self.len > 0 {
                let last = (self.head + self.len - 1) & MASK;
                if self.least.get(last).is_some_and(|&g| g >= ask) {
                    self.len -= 1;
                } else {
                    break;
                }
            }
            let slot = (self.head + self.len) & MASK;
            if let (Some(g), Some(at)) = (self.least.get_mut(slot), self.when.get_mut(slot)) {
                *g = ask;
                *at = t;
            }
            self.len += 1;
            if self.when.get(self.head).is_some_and(|&at| at + window <= t) {
                self.head = (self.head + 1) & MASK;
                self.len -= 1;
            }
            let least = self.least.get(self.head).copied().unwrap_or(1.0);
            // The release: down at once, back up smoothly.
            let up = self.released + (1.0 - self.released) * self.climb;
            self.released = least.min(up);
            // The mean over the window.
            let slot = (t as usize) & MASK;
            let gone = (t.wrapping_sub(window) as usize) & MASK;
            let old = self.gains.get(gone).copied().unwrap_or(1.0);
            self.sum += f64::from(self.released) - f64::from(old);
            if let Some(g) = self.gains.get_mut(slot) {
                *g = self.released;
            }
            let gain = if self.sum >= w { 1.0 } else { (self.sum / w) as f32 };
            self.gain = gain;
            self.lowest = self.lowest.min(gain);
            // The signal, delayed, through the gain.
            let write = (t as usize) & MASK;
            let read = (t as usize).wrapping_sub(delay) & MASK;
            for (lane, line) in lanes.iter_mut().zip(self.line.iter_mut()).take(n) {
                let out = line.get(read).copied().unwrap_or(0.0) * gain;
                if let (Some(x), Some(cell)) = (lane.get_mut(i), line.get_mut(write)) {
                    *cell = *x;
                    *x = out;
                }
            }
            self.t += 1;
        }
    }
}

impl Default for Limiter {
    fn default() -> Self {
        Self::new()
    }
}

impl Block for Limiter {
    type Settings = Settings;

    // The kit's signal peaks under -1 dBTP, so `press` lowers the ceiling
    // until the limiter works on it.
    const PROBES: &'static [Probe<Settings>] = &[Probe { name: "ceiling", settings: REST }, Probe { name: "press", settings: Settings { ceiling: -12.0, ..REST } }];

    const INPUT: bool = true;

    fn start(&mut self, s: &Settings, cx: &Context) {
        self.init(cx.rate, s);
    }

    fn span(&self) -> (u64, u64) {
        (0, u64::MAX)
    }

    fn render(&mut self, _: u64, _: &Context, signal: &mut Signal) {
        let mut lanes = [*signal, [0.0; QUANTUM]];
        self.process(&mut lanes, 1);
        *signal = lanes[0];
    }
}

#[cfg(test)]
// The test signals are written and read frame by frame, both channels.
#[allow(clippy::needless_range_loop)]
mod tests {
    use super::*;
    use crate::blocks::meter::{Meter, TRUE_PEAK_DB};

    fn built(rate: f64, cheap: bool) -> Box<Limiter> {
        let mut l = Box::new(Limiter::new());
        l.init(rate, &Settings { ceiling: -1.0, margin: 0.1, release: 0.1, cheap });
        l
    }

    /// `blocks` blocks of a sine of `amp` at `hz` on the left, and `right`
    /// times it on the right, through `l`: the output, and the gain the
    /// right side got, frame by frame.
    fn run(l: &mut Limiter, rate: f64, hz: f64, amp: f64, right: f32, blocks: usize) -> (Vec<[f32; 2]>, Vec<f32>) {
        let mut out = Vec::new();
        let mut input = Vec::new();
        for b in 0..blocks {
            let mut lanes = [[0.0f32; QUANTUM]; CHANNELS];
            for i in 0..QUANTUM {
                let t = (b * QUANTUM + i) as f64 / rate;
                let x = (amp * math::sin(core::f64::consts::TAU * hz * t + 0.3)) as f32;
                lanes[0][i] = x;
                lanes[1][i] = x * right;
                input.push(x * right);
            }
            l.process(&mut lanes, 2);
            for i in 0..QUANTUM {
                out.push([lanes[0][i], lanes[1][i]]);
            }
        }
        // What the right side got against what went in, delayed.
        let d = l.delay();
        let right_gain = out.iter().enumerate().skip(d).map(|(n, o)| if input[n - d].abs() > 1e-3 { o[1] / input[n - d] } else { f32::NAN }).collect();
        (out, right_gain)
    }

    #[test]
    fn under_the_ceiling_it_is_the_input_delayed_to_the_bit() {
        for rate in [44_100.0, 48_000.0, 96_000.0] {
            let mut l = built(rate, false);
            assert_eq!(l.delay(), (0.006f32 * rate as f32) as usize, "the old ceiling's pre-delay");
            let (out, _) = run(&mut l, rate, 440.0, 0.8, 0.5, 200);
            let d = l.delay();
            for (n, o) in out.iter().enumerate().skip(d) {
                let t = (n - d) as f64 / rate;
                let x = (0.8 * math::sin(core::f64::consts::TAU * 440.0 * t + 0.3)) as f32;
                assert_eq!(o[0].to_bits(), x.to_bits(), "frame {n}");
            }
            assert!(l.reduction().abs() < 1e-6);
        }
    }

    /// Loud sines, and one at a third of the rate whose peaks fall between
    /// the samples, come out at the ceiling's true peak or under, on both
    /// detectors and at three rates; both sides get one gain.
    #[test]
    fn it_holds_the_true_peak_at_the_ceiling() {
        for rate in [44_100.0, 48_000.0, 96_000.0] {
            for cheap in [false, true] {
                for (hz, amp) in [(110.0, 2.0), (1000.0, 1.5), (rate / 3.0 - 7.0, 1.2), (5000.0, 4.0)] {
                    let mut l = built(rate, cheap);
                    let (out, right_gain) = run(&mut l, rate, hz, amp, 0.25, 400);
                    let mut m = Box::new(Meter::new());
                    m.init(rate);
                    for chunk in out.chunks(QUANTUM) {
                        let mut lanes = [[0.0f32; QUANTUM]; CHANNELS];
                        for (i, o) in chunk.iter().enumerate() {
                            lanes[0][i] = o[0];
                            lanes[1][i] = o[1];
                        }
                        m.process(&lanes, 2);
                    }
                    let tp = m.read(TRUE_PEAK_DB);
                    assert!(tp <= -1.0, "{rate} Hz, cheap {cheap}, {hz} Hz at {amp}: {tp}");
                    assert!(tp > -2.0, "{rate} Hz, cheap {cheap}, {hz} Hz at {amp}: pressed too far, {tp}");
                    // The quiet side is turned down as much as the loud one.
                    let last = right_gain.iter().rev().find(|g| g.is_finite()).copied().unwrap_or(1.0);
                    assert!(last < 0.9 && (last - l.gain).abs() < 1e-3, "{rate} Hz: right {last}, gain {}", l.gain);
                }
            }
        }
    }

    /// The gain moves by at most one window's share a frame: no step, and
    /// a single full-scale click is held too.
    #[test]
    fn the_gain_has_no_step_and_a_click_is_held() {
        let rate = 48_000.0;
        let mut l = built(rate, false);
        let window = l.window as f32;
        let mut last = 1.0f32;
        let mut most = 0.0f32;
        let mut worst_step = 0.0f32;
        for b in 0..800 {
            let mut lanes = [[0.0f32; QUANTUM]; CHANNELS];
            if b == 10 {
                lanes[0][5] = 1.0;
            }
            l.process(&mut lanes, 1);
            worst_step = worst_step.max((l.gain - last).abs());
            last = l.gain;
            most = lanes[0].iter().fold(most, |a, &x| a.max(x.abs()));
        }
        assert!(most <= 0.881_06, "the click came out at {most}: aimed at -1.1 dBTP");
        assert!(worst_step <= QUANTUM as f32 / window + 1e-4, "a block's step {worst_step}");
        // The click asked for about -1 dB, and 800 blocks later the release
        // has long brought the gain back.
        assert!(l.deepest() < -0.9);
        assert!(l.deepest() > -0.01, "deepest forgets once read");
    }
}
