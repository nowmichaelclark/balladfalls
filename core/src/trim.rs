//! The trim (queue item 124b): one fixed gain a loop, after the bus
//! compressor and before the limiter, that puts every loop at one level
//! (`data/loudness.txt`, `[loudness trim]`). It never rides the music: the
//! dynamics inside a loop stay as they are.
//!
//! - **A loop's level** is the loudness it plays at with no trim, in LUFS.
//!   The player sends it at the loop's first step (`TRIM`): its first
//!   seconds measured by a render ahead, where the host made one (a second
//!   core, `player::Player::set_measured`), else its level by its notes
//!   (`generator::level`). The trim is the target less that, from the
//!   loop's first step. A loop change glides from the old trim to the new
//!   one over the change (`TRIM`'s `tau`).
//! - **The budget.** The trim keeps the loop's true peak (`TRIM_PEAK`, at no
//!   trim) within `budget` dB over the limiter's ceiling: the limiter takes
//!   at most that much off. A loop that needs more gets `held_budget` dB
//!   (on the peakiest loops the limiter worked most of the time, and
//!   narrowed their loudness range), and plays under the target by the
//!   difference (its own target, `TRIM_TARGET`).
//! - **A render ahead that comes late.** Where the loop starts on its notes'
//!   level and its measured level arrives while it plays (a page's Worker
//!   on a slow device), the trim glides there once, at `rate` dB a second
//!   at most (`TRIM_LATE`). Then it holds for the rest of the loop, so long
//!   pieces and Endless keep their arcs.
//!
//! - **An export** (queue item 124c) is measured whole before it is
//!   written, so its trim is exact and fixed: `[loudness export]`'s target
//!   less its level, its peak held to the export's own budget, with no held
//!   budget (`set_export`, `TRIM_EXPORT`).
//!
//! The readings (`TRIM_DB` and the rest) go to the page (Diagnostics, item
//! 124c). It allocates nothing.

// Frame counts cross between ints and floats on purpose.
#![allow(clippy::cast_possible_truncation, clippy::cast_precision_loss, clippy::cast_sign_loss)]

use crate::blocks::limiter::LIMITER;
use crate::math;
use crate::QUANTUM;

/// What the trim reads out (`Core::trim`, the hosts').
pub const TRIM_DB: u32 = 0;
pub const TRIM_LEVEL: u32 = 1;
pub const TRIM_MEASURED: u32 = 2;
pub const TRIM_AIM: u32 = 3;
pub const TRIM_TARGET: u32 = 4;

/// The trim. All zeros, as the master that holds it; `init` builds it.
#[derive(Clone, Copy)]
#[allow(clippy::struct_excessive_bools, reason = "four flags of four separate events, not one state")]
pub struct Trim {
    rate: f64,
    /// The trim now, in dB, and the glide it is on: from `from` at frame
    /// `start` to `to` at `end`.
    db: f64,
    from: f64,
    to: f64,
    start: u64,
    end: u64,
    /// A loop's level sent ahead of its first step: its frame, its level,
    /// its peak and its glide in frames.
    pending: bool,
    at: u64,
    next_level: f64,
    next_peak: f64,
    next_glide: u64,
    /// Whether that level is an export's, measured whole (`set_export`).
    next_export: bool,
    /// The peak for the next `set_loop`.
    peak_ahead: f64,
    /// A measured level that came while the loop plays, for the next block.
    late: bool,
    late_level: f64,
    late_peak: f64,
    /// The loop playing: the level the trim reads, whether it was measured,
    /// and its own target.
    level: f64,
    measured: bool,
    target: f64,
    /// The gain of the last still block, and its trim in dB: a trim that
    /// holds costs no `pow` a block.
    still_db: f64,
    still_gain: f32,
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
            next_level: 0.0,
            next_peak: 0.0,
            next_glide: 0,
            next_export: false,
            peak_ahead: 0.0,
            late: false,
            late_level: 0.0,
            late_peak: 0.0,
            level: 0.0,
            measured: false,
            target: 0.0,
            still_db: 0.0,
            still_gain: 0.0,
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
        self.level = f64::NAN;
        self.peak_ahead = f64::NAN;
        self.target = LIMITER.target;
    }

    /// The loop starting at `time` (seconds on the core's clock) plays at
    /// `level` LUFS with no trim; `measured` if a render ahead read it. The
    /// trim glides there over `glide` seconds from `time`, its peak held to
    /// the budget (`set_peak`, sent first).
    pub fn set_loop(&mut self, level: f64, measured: bool, time: f64, glide: f64) {
        self.pending = true;
        self.at = self.frame(time);
        self.next_level = level;
        self.next_peak = self.peak_ahead;
        self.next_glide = self.frame(glide.max(0.0));
        self.measured = measured;
        self.next_export = false;
        self.peak_ahead = f64::NAN;
    }

    /// An export's piece, measured whole at `level` LUFS with no trim
    /// (its peak sent first, `set_peak`): from `time`, the trim is the
    /// export's target less that, its peak held to the export's budget, at
    /// once.
    pub fn set_export(&mut self, level: f64, time: f64) {
        self.set_loop(level, true, time, 0.0);
        self.next_export = true;
    }

    /// The next loop's true peak, in dBTP with no trim, for the next
    /// `set_loop` (NaN: none known).
    pub fn set_peak(&mut self, peak: f64) {
        self.peak_ahead = peak;
    }

    /// The peak sent for what comes next (`set_peak`), taken.
    pub fn take_peak(&mut self) -> f64 {
        let p = self.peak_ahead;
        self.peak_ahead = f64::NAN;
        p
    }

    /// The loop playing measured late (a render ahead that came after its
    /// first step): `level` LUFS and its true peak `peak` dBTP, at no trim.
    /// The trim glides there from the next block at `rate` dB a second.
    pub fn set_late(&mut self, level: f64, peak: f64) {
        self.late = true;
        self.late_level = level;
        self.late_peak = peak;
    }

    fn frame(&self, seconds: f64) -> u64 {
        if seconds > 0.0 { math::round(seconds * self.rate) as u64 } else { 0 }
    }

    /// The trim the loudness `level` and the true peak `peak` (no trim)
    /// ask for: the target's, held to the range and to the budget (a NaN
    /// peak holds nothing; a loop the budget holds back gets the held
    /// budget), and the loop's own target that leaves.
    fn budgeted(level: f64, peak: f64, export: bool) -> (f64, f64) {
        if export {
            let wanted = LIMITER.export_target - level;
            if !wanted.is_finite() {
                return (LIMITER.rest, LIMITER.export_target);
            }
            let free = wanted.clamp(LIMITER.low, LIMITER.high);
            let room = LIMITER.ceiling + LIMITER.export_budget - peak;
            let aim = if room < free { room.max(LIMITER.low) } else { free };
            return (aim, LIMITER.export_target - (free - aim));
        }
        let wanted = LIMITER.target - level;
        if !wanted.is_finite() {
            return (LIMITER.rest, LIMITER.target);
        }
        let free = wanted.clamp(LIMITER.low, LIMITER.high);
        let room = LIMITER.ceiling + LIMITER.budget - peak;
        let aim = if room < free { (LIMITER.ceiling + LIMITER.held_budget - peak).max(LIMITER.low) } else { free };
        (aim, LIMITER.target - (free - aim))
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
            self.late = false;
            let at = self.at.max(frame);
            self.level = self.next_level;
            let (to, target) = Self::budgeted(self.level, self.next_peak, self.next_export);
            self.target = target;
            self.glide(at, to, self.next_glide);
        }
        if self.late && !self.pending {
            self.late = false;
            self.level = self.late_level;
            self.measured = true;
            let (to, target) = Self::budgeted(self.level, self.late_peak, false);
            self.target = target;
            let now = self.at_frame(frame);
            // (Rounded up, so the glide is never faster than `rate`.)
            let frames = math::ceil((to - now).abs() / LIMITER.rate * self.rate) as u64;
            self.glide(frame, to, frames);
        }
        // Still: one gain for the block. Moving: a pow at each end, and
        // the frames between them by a step that multiplies (the glide is
        // straight in dB).
        let a = self.at_frame(frame);
        let b = self.at_frame(last);
        self.db = b;
        if (a - b).abs() < 1e-12 {
            #[allow(clippy::float_cmp, reason = "the very trim it was worked out for, or not")]
            let kept = self.still_db == a && self.still_gain > 0.0;
            if !kept {
                self.still_db = a;
                self.still_gain = math::pow(10.0, a / 20.0) as f32;
            }
            gains.fill(self.still_gain);
            return;
        }
        let ga = math::pow(10.0, a / 20.0);
        let k = math::pow(10.0, (b - a) / 20.0 / QUANTUM as f64);
        let mut g = ga;
        for x in gains.iter_mut() {
            *x = g as f32;
            g *= k;
        }
    }

    /// A reading by number (`TRIM_DB` and the rest), in dB or LUFS; NaN
    /// for none: the trim now; the level it reads (LUFS at no trim); that
    /// level if a render ahead measured it (NaN if it is the notes'); the
    /// trim it glides to; and the loop's own target (LUFS: the target, or
    /// lower where the budget holds the trim back).
    #[must_use]
    pub fn read(&self, which: u32) -> f64 {
        match which {
            TRIM_DB => self.db,
            TRIM_LEVEL => self.level,
            TRIM_MEASURED => if self.measured { self.level } else { f64::NAN },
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

    fn built() -> Trim {
        let mut t = Trim::new();
        t.init(RATE);
        t
    }

    /// The trim at each block's start, over `blocks` blocks from `from`.
    fn play(t: &mut Trim, from: u64, blocks: u64) -> Vec<f64> {
        let mut g = [0.0f32; QUANTUM];
        (0..blocks)
            .map(|b| {
                t.fill(from + b * QUANTUM as u64, &mut g);
                20.0 * f64::from(g[0]).log10()
            })
            .collect()
    }

    #[test]
    fn at_rest_until_a_loop_arrives() {
        let mut t = built();
        assert!(play(&mut t, 0, 10).iter().all(|&d| (d - LIMITER.rest).abs() < 1e-6));
        assert!(t.read(TRIM_LEVEL).is_nan());
    }

    #[test]
    fn a_loop_takes_its_trim_on_its_first_step() {
        let mut t = built();
        let level = LIMITER.target - 10.0;
        t.set_loop(level, false, 0.5, 0.0);
        let got = play(&mut t, 0, 400);
        let start = (0.5 * RATE / QUANTUM as f64).ceil() as usize;
        assert!((got[start - 1] - LIMITER.rest).abs() < 1e-6, "before its first step: {}", got[start - 1]);
        assert!((got[start + 1] - 10.0).abs() < 1e-4, "after it: {}", got[start + 1]);
        assert!((t.read(TRIM_TARGET) - LIMITER.target).abs() < 1e-9);
        assert!(t.read(TRIM_MEASURED).is_nan());
    }

    #[test]
    fn a_change_glides_straight_in_db() {
        let mut t = built();
        t.set_loop(LIMITER.target - 10.0, false, 0.0, 0.0);
        play(&mut t, 0, 10);
        t.set_loop(LIMITER.target - 6.0, true, 10.0 * QUANTUM as f64 / RATE, 2.0);
        let got = play(&mut t, 10 * QUANTUM as u64, 1000);
        let per_block = 4.0 * QUANTUM as f64 / (2.0 * RATE);
        for w in got.windows(2).take(740) {
            assert!(w[1] <= w[0] + 1e-9 && w[0] - w[1] <= per_block + 1e-6, "{} to {}", w[0], w[1]);
        }
        assert!((got[999] - 6.0).abs() < 1e-4, "it ends at 6 dB: {}", got[999]);
        assert!((t.read(TRIM_MEASURED) - (LIMITER.target - 6.0)).abs() < 1e-9);
    }

    #[test]
    fn a_late_level_glides_once_at_the_rate() {
        let mut t = built();
        t.set_loop(LIMITER.target - 10.0, false, 0.0, 0.0);
        play(&mut t, 0, 10);
        // Measured 3 dB softer than its notes said.
        t.set_late(LIMITER.target - 13.0, f64::NAN);
        let blocks = (8.0 * RATE / QUANTUM as f64) as u64;
        let got = play(&mut t, 10 * QUANTUM as u64, blocks);
        // Over each second (a block's step is near the gain's f32 grain).
        let second = (RATE / QUANTUM as f64) as usize;
        let fastest = got.windows(second + 1).map(|w| (w[second] - w[0]).abs()).fold(0.0, f64::max) * RATE / (second * QUANTUM) as f64;
        assert!(fastest <= LIMITER.rate + 1e-6, "{fastest} dB a second");
        assert!((got[got.len() - 1] - 13.0).abs() < 1e-3, "it ends at 13 dB: {}", got[got.len() - 1]);
    }

    #[test]
    fn the_budget_holds_the_peak() {
        let mut t = built();
        // At the target its peak would reach the ceiling plus the budget
        // plus 1 dB: it gets the held budget.
        let level = LIMITER.target - 10.0;
        let peak = LIMITER.ceiling + LIMITER.budget + 1.0 - 10.0;
        t.set_peak(peak);
        t.set_loop(level, true, 0.0, 0.0);
        let got = play(&mut t, 0, 10);
        let want = LIMITER.ceiling + LIMITER.held_budget - peak;
        assert!((got[5] - want).abs() < 1e-4, "{} against {want}", got[5]);
        assert!((t.read(TRIM_TARGET) - (LIMITER.target - (10.0 - want))).abs() < 1e-9);
        // A peak that fits the budget is left alone.
        let mut t = built();
        t.set_peak(peak - 1.5);
        t.set_loop(level, true, 0.0, 0.0);
        let got = play(&mut t, 0, 10);
        assert!((got[5] - 10.0).abs() < 1e-4, "{}", got[5]);
    }

    #[test]
    fn an_export_takes_its_own_target_and_budget() {
        // A piece measured whole 12 dB under the export's target, its peak
        // 1 dB inside the export's budget there: the whole 12 dB, at once.
        let mut t = built();
        let level = LIMITER.export_target - 12.0;
        let peak = LIMITER.ceiling + LIMITER.export_budget - 1.0 - 12.0;
        t.set_peak(peak);
        t.set_export(level, 0.0);
        let got = play(&mut t, 0, 10);
        assert!((got[1] - 12.0).abs() < 1e-4, "{}", got[1]);
        assert!((t.read(TRIM_TARGET) - LIMITER.export_target).abs() < 1e-9);
        // 1 dB over the export's budget: no held budget, it lands 1 dB under.
        let mut t = built();
        t.set_peak(peak + 2.0);
        t.set_export(level, 0.0);
        let got = play(&mut t, 0, 10);
        assert!((got[1] - 11.0).abs() < 1e-4, "{}", got[1]);
        assert!((t.read(TRIM_TARGET) - (LIMITER.export_target - 1.0)).abs() < 1e-9);
        // A loop after it (the wander's) is not an export's unless sent so.
        t.set_loop(LIMITER.target - 10.0, true, 1.0, 0.0);
        play(&mut t, 10 * QUANTUM as u64, 400);
        assert!((t.read(TRIM_TARGET) - LIMITER.target).abs() < 1e-9);
    }
}
