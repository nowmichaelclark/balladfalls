//! The trim (queue item 124b): one fixed gain a loop, after the bus
//! compressor and before the limiter, that puts the loop at -14 LUFS
//! (`data/loudness.txt`, `[loudness trim]`). It never rides the music: the
//! dynamics inside a loop stay as they are.
//!
//! - **At load** the player sends the loop's level from its notes
//!   (`generator::level`, `TRIM`): the loudness it will play at with no
//!   trim. The trim is the target less that, held to its range, from the
//!   loop's first step. A loop change glides from the old trim to the new
//!   one over the change (`TRIM`'s `tau`).
//! - **The correction.** The trim meters the first `window` seconds of the
//!   loop as it leaves the limiter (the meter's 400 ms blocks, gated as
//!   BS.1770-4 gates them, each block divided by the trim it was played
//!   at), and makes one correction: the loop's level, measured, in place
//!   of its estimate. The correction glides at `rate` dB a second at most.
//!   After it the trim holds for the rest of the loop, so long pieces and
//!   Endless keep their arcs.
//! - **The budget.** The correction keeps the loudest peak of the window
//!   (its sample peak, before the limiter, with no trim) within `budget` dB
//!   over the limiter's ceiling: the limiter takes at most that much off,
//!   and a loop that needs more plays under the target by the difference.
//! - **What the window plays.** A loop whose floor comes in late
//!   (lateFloor) plays its window without it. The player sends what the
//!   notes say the window plays against the whole loop (`TRIM_EARLY`), and
//!   the correction reads the window against that, so the trim is the
//!   whole loop's.
//!
//! The readings (`TRIM_DB` and the rest) go to the page (Diagnostics, item
//! 124c). It allocates nothing.

// Frame counts cross between ints and floats on purpose.
#![allow(clippy::cast_possible_truncation, clippy::cast_precision_loss, clippy::cast_sign_loss)]

use crate::blocks::limiter::LIMITER;
use crate::math;
use crate::QUANTUM;

/// The most 400 ms blocks the window holds: one a 100 ms hop, for up to 64
/// seconds.
const BLOCKS: usize = 640;
/// The meter's gates: absolute (LUFS) and relative (LU).
const GATE: f64 = -70.0;
const RELATIVE: f64 = -10.0;

/// What the trim reads out (`Core::trim`, the hosts').
pub const TRIM_DB: u32 = 0;
pub const TRIM_ESTIMATE: u32 = 1;
pub const TRIM_MEASURED: u32 = 2;
pub const TRIM_AIM: u32 = 3;
pub const TRIM_TARGET: u32 = 4;

/// LUFS from a mean square (`-0.691 + 10 log10 z`).
fn lufs(z: f64) -> f64 {
    if z > 0.0 { -0.691 + 10.0 * math::log10(z) } else { f64::NEG_INFINITY }
}

/// The trim. All zeros, as the master that holds it; `init` builds it.
#[derive(Clone)]
pub struct Trim {
    rate: f64,
    /// The trim now, in dB, and the glide it is on: from `from` at frame
    /// `start` to `to` at `end`.
    db: f64,
    from: f64,
    to: f64,
    start: u64,
    end: u64,
    /// A loop's level sent ahead of its first step: its frame, its
    /// estimate, its window against the whole, and its glide in frames.
    pending: bool,
    at: u64,
    next_estimate: f64,
    next_early: f64,
    next_glide: u64,
    next_peak: f64,
    early: f64,
    peak_ahead: f64,
    /// The loop playing: its estimate and its window against the whole,
    /// in dB.
    estimate: f64,
    window_early: f64,
    /// The window: from frame `window_from`, its blocks' mean squares at
    /// no trim, how many, and its loudest sample before the limiter at no
    /// trim; whether it is still being read, and what it read.
    window_from: u64,
    energies: [f32; BLOCKS],
    count: usize,
    peak: f32,
    measuring: bool,
    measured: f64,
    /// The meter's hops seen.
    hops: u64,
    /// The loop's own target, in LUFS: the target, or under it by what the
    /// budget holds back.
    target: f64,
}

impl Trim {
    /// All zeros; `init` builds it.
    #[must_use]
    pub const fn new() -> Self {
        Trim {
            rate: 0.0,
            db: 0.0,
            from: 0.0,
            to: 0.0,
            start: 0,
            end: 0,
            pending: false,
            at: 0,
            next_estimate: 0.0,
            next_early: 0.0,
            next_glide: 0,
            next_peak: 0.0,
            early: 0.0,
            peak_ahead: 0.0,
            estimate: 0.0,
            window_early: 0.0,
            window_from: 0,
            energies: [0.0; BLOCKS],
            count: 0,
            peak: 0.0,
            measuring: false,
            measured: 0.0,
            hops: 0,
            target: 0.0,
        }
    }

    /// Build it at `rate`: no loop yet, the trim at rest (`[loudness trim]
    /// rest`) until the first loop's level arrives.
    pub fn init(&mut self, rate: f64) {
        *self = Trim::new();
        self.rate = rate;
        self.db = LIMITER.rest;
        self.from = self.db;
        self.to = self.db;
        self.estimate = f64::NAN;
        self.measured = f64::NAN;
        self.peak_ahead = f64::NAN;
        self.target = LIMITER.target;
    }

    /// The loop starting at `time` (seconds on the core's clock) plays at
    /// `estimate` LUFS with no trim, by its notes; its window at `early`
    /// dB against that (`set_early`, sent first). The trim glides there
    /// over `glide` seconds from `time`, and the window starts at `time`.
    pub fn set_loop(&mut self, estimate: f64, time: f64, glide: f64) {
        self.pending = true;
        self.at = self.frame(time);
        self.next_estimate = estimate;
        self.next_early = self.early;
        self.next_glide = self.frame(glide.max(0.0));
        self.next_peak = self.peak_ahead;
        self.early = 0.0;
        self.peak_ahead = f64::NAN;
    }

    /// The next loop's true peak by its notes, in dBTP with no trim, for the
    /// next `set_loop`: the trim at load keeps it within the budget.
    pub fn set_peak(&mut self, peak: f64) {
        self.peak_ahead = peak;
    }

    /// The trim the loudness `level` and the true peak `peak` (no trim)
    /// ask for: the target's, held to the budget (a NaN peak holds nothing),
    /// and the loop's own target that leaves.
    fn budgeted(level: f64, peak: f64) -> (f64, f64) {
        let free = Self::aim_for(level);
        let room = LIMITER.ceiling + LIMITER.budget - peak;
        let aim = if room < free { room.max(LIMITER.low) } else { free };
        (aim, LIMITER.target - (free - aim))
    }

    /// What the next loop's window plays against the whole loop, in dB (0
    /// or less), for the next `set_loop`.
    pub fn set_early(&mut self, early: f64) {
        self.early = early.min(0.0);
    }

    fn frame(&self, seconds: f64) -> u64 {
        if seconds > 0.0 { math::round(seconds * self.rate) as u64 } else { 0 }
    }

    /// The trim the loudness `level` (LUFS, no trim) asks for, held to the
    /// range.
    fn aim_for(level: f64) -> f64 {
        let aim = LIMITER.target - level;
        if aim.is_finite() { aim.clamp(LIMITER.low, LIMITER.high) } else { LIMITER.rest }
    }

    /// Where the glide has the trim at `frame`. A glide of no frames is a
    /// step at its frame: the block it falls in moves across its frames.
    fn at_frame(&self, frame: u64) -> f64 {
        if frame <= self.start && (frame < self.start || self.end > self.start) {
            self.from
        } else if frame >= self.end {
            self.to
        } else {
            let k = (frame - self.start) as f64 / (self.end - self.start) as f64;
            self.from + (self.to - self.from) * k
        }
    }

    /// Glide from where it is at `frame` to `to` over `frames`.
    fn glide(&mut self, frame: u64, to: f64, frames: u64) {
        self.from = self.at_frame(frame);
        self.to = to;
        self.start = frame;
        self.end = frame + frames;
    }

    /// The trim's gain over the block from `frame`, frame by frame, into
    /// `gains`; a loop's level taken where it starts in it.
    pub fn fill(&mut self, frame: u64, gains: &mut [f32; QUANTUM]) {
        let last = frame + QUANTUM as u64;
        if self.pending && self.at < last {
            self.pending = false;
            let at = self.at.max(frame);
            self.estimate = self.next_estimate;
            self.window_early = self.next_early;
            let (to, target) = Self::budgeted(self.estimate, self.next_peak);
            self.target = target;
            self.glide(at, to, self.next_glide);
            self.window_from = at;
            self.count = 0;
            self.peak = 0.0;
            self.measuring = self.estimate.is_finite();
            self.measured = f64::NAN;
        }
        // Still: one gain for the block. Moving: a pow at each end, and
        // the frames between them by a step that multiplies (the glide is
        // straight in dB).
        let a = self.at_frame(frame);
        let b = self.at_frame(last);
        let ga = math::pow(10.0, a / 20.0);
        self.db = b;
        if (a - b).abs() < 1e-12 {
            gains.fill(ga as f32);
            return;
        }
        let k = math::pow(10.0, (b - a) / 20.0 / QUANTUM as f64);
        let mut g = ga;
        for x in gains.iter_mut() {
            *x = g as f32;
            g *= k;
        }
    }

    /// After the block from `frame`: its loudest sample before the limiter
    /// (`peak`), and the meter, whose newest 400 ms block (`momentary`, a
    /// mean square) is read when its `hops` move. `lanes` is 1 for a mono
    /// render. At the window's end, the one correction.
    pub fn observe(&mut self, frame: u64, peak: f32, hops: u64, momentary: f64, lanes: usize) {
        if !self.measuring {
            self.hops = hops;
            return;
        }
        let g = math::pow(10.0, self.db / 20.0) as f32;
        if g > 0.0 {
            self.peak = self.peak.max(peak / g);
        }
        // A block of the meter's that lies whole in the window.
        let block = math::round(0.4 * self.rate) as u64;
        if hops != self.hops && frame + QUANTUM as u64 >= self.window_from + block && self.count < BLOCKS {
            let speakers = if lanes == 1 { 2.0 } else { 1.0 };
            let z = momentary * speakers / f64::from(g * g);
            if let Some(e) = self.energies.get_mut(self.count) {
                *e = z as f32;
            }
            self.count += 1;
        }
        self.hops = hops;
        if frame + QUANTUM as u64 >= self.window_from + self.frame(LIMITER.window) {
            self.correct(frame + QUANTUM as u64);
        }
    }

    /// The window's level, gated, and the trim it asks for, glided to at
    /// `rate` dB a second from `frame`.
    fn correct(&mut self, frame: u64) {
        self.measuring = false;
        let blocks = self.energies.get(..self.count).unwrap_or(&[]);
        let mean = |floor: f64| {
            let (mut sum, mut n) = (0.0, 0u32);
            for &z in blocks {
                if lufs(f64::from(z)) > floor {
                    sum += f64::from(z);
                    n += 1;
                }
            }
            if n > 0 { sum / f64::from(n) } else { 0.0 }
        };
        let first = mean(GATE);
        let level = lufs(mean(lufs(first) + RELATIVE));
        self.measured = level;
        if !level.is_finite() {
            return;
        }
        // The whole loop's level, read from its window.
        let whole = level - self.window_early;
        let peak = if self.peak > 0.0 { 20.0 * math::log10(f64::from(self.peak)) } else { f64::NAN };
        let (aim, target) = Self::budgeted(whole, peak);
        self.target = target;
        let now = self.at_frame(frame);
        // (Rounded up, so the glide is never faster than `rate`.)
        let frames = math::ceil((aim - now).abs() / LIMITER.rate * self.rate) as u64;
        self.glide(frame, aim, frames);
    }

    /// A reading by number (`TRIM_DB` and the rest), in dB or LUFS; NaN
    /// for none: the trim now, the loop's estimate (LUFS at no trim), its
    /// window measured (the same, NaN until the correction), the trim it
    /// is gliding to, and the loop's own target (LUFS: the target, or
    /// lower where the budget holds the trim back).
    #[must_use]
    pub fn read(&self, which: u32) -> f64 {
        match which {
            TRIM_DB => self.db,
            TRIM_ESTIMATE => self.estimate,
            TRIM_MEASURED => self.measured,
            TRIM_AIM => self.to,
            TRIM_TARGET => self.target,
            _ => f64::NAN,
        }
    }
}

impl Default for Trim {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const RATE: f64 = 48_000.0;

    fn built() -> Box<Trim> {
        let mut t = Box::new(Trim::new());
        t.init(RATE);
        t
    }

    fn db(g: f32) -> f64 {
        20.0 * f64::from(g).log10()
    }

    /// Run `t` over `blocks` blocks from `from`, its meter reading a steady
    /// `lufs` (at no trim: what it plays at is that plus the trim) with a
    /// sample peak `peak_db` at no trim; the trim at each block's start.
    fn play(t: &mut Trim, from: u64, blocks: u64, lufs: f64, peak_db: f64) -> Vec<f64> {
        let hop = (RATE / 10.0).round() as u64;
        let mut out = Vec::new();
        let mut g = [0.0f32; QUANTUM];
        for b in 0..blocks {
            let frame = from + b * QUANTUM as u64;
            t.fill(frame, &mut g);
            out.push(db(g[0]));
            let gain = f64::from(g[QUANTUM - 1]);
            let z = 10f64.powf((lufs + 0.691) / 10.0) * gain * gain;
            let hops = (frame + QUANTUM as u64) / hop;
            let peak = (10f64.powf(peak_db / 20.0) * gain) as f32;
            t.observe(frame, peak, hops, z, 2);
        }
        out
    }

    #[test]
    fn at_rest_until_a_loop_arrives() {
        let mut t = built();
        let got = play(&mut t, 0, 10, -30.0, -20.0);
        assert!(got.iter().all(|&d| (d - LIMITER.rest).abs() < 1e-6));
        assert!(t.read(TRIM_ESTIMATE).is_nan());
    }

    #[test]
    fn a_loop_takes_its_trim_on_its_first_step() {
        let mut t = built();
        t.set_loop(-24.0, 0.5, 0.0);
        let got = play(&mut t, 0, 400, -24.0, -20.0);
        let start = (0.5 * RATE / QUANTUM as f64).ceil() as usize;
        assert!((got[start - 1] - LIMITER.rest).abs() < 1e-6, "before its first step: {}", got[start - 1]);
        assert!((got[start + 1] - 10.0).abs() < 1e-4, "after it: {}", got[start + 1]);
        assert!((t.read(TRIM_TARGET) - LIMITER.target).abs() < 1e-9);
    }

    #[test]
    fn a_change_glides_straight_in_db() {
        let mut t = built();
        t.set_loop(-24.0, 0.0, 0.0);
        play(&mut t, 0, 10, -24.0, -20.0);
        t.set_loop(-20.0, 10.0 * QUANTUM as f64 / RATE, 2.0);
        let got = play(&mut t, 10 * QUANTUM as u64, 1000, -20.0, -20.0);
        let per_block = 4.0 * QUANTUM as f64 / (2.0 * RATE);
        for w in got.windows(2).take(740) {
            assert!(w[1] <= w[0] + 1e-9 && w[0] - w[1] <= per_block + 1e-6, "{} to {}", w[0], w[1]);
        }
        assert!((got[999] - 6.0).abs() < 1e-4, "it ends at 6 dB: {}", got[999]);
    }

    #[test]
    fn the_window_corrects_once_at_half_a_db_a_second() {
        let mut t = built();
        // The notes said -24; the loop plays at -27.
        t.set_loop(-24.0, 0.0, 0.0);
        let seconds = LIMITER.window + 20.0;
        let blocks = (seconds * RATE / QUANTUM as f64) as u64;
        let got = play(&mut t, 0, blocks, -27.0, -20.0);
        assert!((t.read(TRIM_MEASURED) + 27.0).abs() < 0.01, "measured {}", t.read(TRIM_MEASURED));
        // Over each second (a block's step is near the gain's f32 grain).
        let second = (RATE / QUANTUM as f64) as usize;
        let fastest = got.windows(second + 1).map(|w| (w[second] - w[0]).abs()).fold(0.0, f64::max) * RATE / (second * QUANTUM) as f64;
        assert!(fastest <= LIMITER.rate + 1e-6, "{fastest} dB a second");
        assert!((got[got.len() - 1] - 13.0).abs() < 1e-3, "it ends at 13 dB: {}", got[got.len() - 1]);
        // Once corrected, it holds.
        let held = play(&mut t, blocks * QUANTUM as u64, 1000, -35.0, -20.0);
        assert!(held.iter().all(|&d| (d - 13.0).abs() < 1e-3));
    }

    #[test]
    fn the_budget_holds_the_loudest_peak() {
        let mut t = built();
        // A peak 4 dB under the loudness's +16: at -14 it would reach
        // +3 dBTP, a dB over the budget's reach.
        t.set_loop(-24.0, 0.0, 0.0);
        let blocks = ((LIMITER.window + 30.0) * RATE / QUANTUM as f64) as u64;
        let got = play(&mut t, 0, blocks, -24.0, -7.0);
        let want = LIMITER.ceiling + LIMITER.budget + 7.0;
        assert!((got[got.len() - 1] - want).abs() < 1e-3, "{} against {want}", got[got.len() - 1]);
        assert!((t.read(TRIM_TARGET) - (LIMITER.target - (10.0 - want))).abs() < 1e-6);
    }

    #[test]
    fn a_late_floor_is_read_against_the_whole() {
        let mut t = built();
        // The window plays 3 dB under the whole loop, by its notes; the
        // loop plays as its notes say.
        t.set_early(-3.0);
        t.set_loop(-24.0, 0.0, 0.0);
        let blocks = ((LIMITER.window + 30.0) * RATE / QUANTUM as f64) as u64;
        let got = play(&mut t, 0, blocks, -27.0, -20.0);
        assert!((got[got.len() - 1] - 10.0).abs() < 1e-3, "{}", got[got.len() - 1]);
    }

    #[test]
    fn a_peak_by_the_notes_holds_the_trim_at_load() {
        let mut t = built();
        t.set_peak(-6.0);
        t.set_loop(-24.0, 0.0, 0.0);
        let got = play(&mut t, 0, 10, -24.0, -20.0);
        let want = LIMITER.ceiling + LIMITER.budget + 6.0;
        assert!((got[5] - want).abs() < 1e-4, "{} against {want}", got[5]);
    }
}
