//! The loudness meter (queue item 124a): what a loop measures as it
//! leaves the master chain, in the units the platforms ask for.
//!
//! - **Loudness** (ITU-R BS.1770-4). Each channel through the K-weighting
//!   (a high shelf, then the RLB highpass, from their analogue prototypes
//!   at the core's rate, as `tools/meter.mjs` has them), squared and summed
//!   over the channels at weight 1. The sum is kept in hops of 100 ms, and
//!   every reading is a whole number of them: momentary (400 ms), short-term
//!   (3 s), and integrated, the mean of the 400 ms blocks that pass the
//!   absolute gate (-70 LUFS) and then the relative one (10 LU under the
//!   mean of those). Before a window is full, its missing hops count as
//!   silence, as ffmpeg's `ebur128` does.
//! - **True peak.** Each channel 4x oversampled (`Interp`), the largest
//!   magnitude seen since the last reset.
//!
//! It allocates nothing. The integrated reading keeps no list of blocks:
//! each block's energy goes into a histogram of `BINS` steps of `STEP` LU,
//! each step keeping the exact sum of its blocks' energies and their count.
//! Only the step the relative gate falls in is taken whole or not at all,
//! which moves the reading by far less than 0.01 LU.
//!
//! A meter adds nothing to the sound. The master runs one on what leaves
//! the limiter, before the listener's volume, so it reads the loop as it
//! is exported (`master`, `Core::meter`).

// Frame counts and sample values cross between ints and floats on purpose.
#![allow(clippy::cast_possible_truncation, clippy::cast_precision_loss, clippy::cast_sign_loss)]

use crate::math;
use crate::QUANTUM;

/// The most channels a meter reads: a stereo render's two.
pub const CHANNELS: usize = 2;

/// The interpolator's taps a phase, at most.
pub const TAPS: usize = 12;
/// The oversampling: four points an input sample.
const PHASES: usize = 4;

/// The integrated reading's histogram: from the absolute gate, -70 LUFS,
/// in steps of `STEP` LU, the last step holding everything louder.
const BINS: usize = 1600;
const STEP: f64 = 0.05;
const GATE: f64 = -70.0;
/// The relative gate, under the mean of the blocks past the absolute one.
const RELATIVE: f64 = -10.0;
/// Hops in a momentary window (400 ms) and a short-term one (3 s).
const MOMENTARY: usize = 4;
const SHORT: usize = 30;

/// What `Meter::read` reads, by number (`Core::meter`, the hosts').
pub const MOMENTARY_LUFS: u32 = 0;
pub const SHORT_LUFS: u32 = 1;
pub const INTEGRATED_LUFS: u32 = 2;
pub const TRUE_PEAK_DB: u32 = 3;
pub const SHORT_MAX_LUFS: u32 = 4;
pub const MOMENTARY_MAX_LUFS: u32 = 5;

/// A 4x interpolator: a windowed sinc cut into four phases of `taps` taps.
/// Phase 0 is the input sample itself (the sinc is 0 at every other whole
/// sample), so only phases 1 to 3 are worked out. Each phase sums to 1.
///
/// With 12 taps and a Kaiser window (beta 7), a sine from 100 Hz to 18 kHz
/// at 44.1 kHz reads within 0.005 dB of the most that its 4x points reach.
/// With 8 taps and a Kaiser window (beta 4; `Interp::cheap`, a Lite
/// limiter's) it reads up to 0.13 dB high and never more than 0.005 dB low
/// of them, so a limiter that uses it only presses a little early. (Any 4x
/// reading can fall short of a sine's crest that lands between its points:
/// by up to 0.17 dB at a quarter of the rate, where a test holds it.)
#[derive(Clone, Copy)]
pub struct Interp {
    /// The phases 1 to 3, tap `j` multiplying the sample `j` frames back.
    h: [[f32; TAPS]; PHASES - 1],
    taps: usize,
    /// The most any phase can make of samples no larger than 1 (the
    /// largest sum of a phase's magnitudes): a bound that lets a quiet
    /// block skip the work.
    gain: f32,
}

/// `I0`, the modified Bessel function of the first kind, by its series.
fn bessel_i0(x: f64) -> f64 {
    let (mut sum, mut term) = (1.0, 1.0);
    let half = x / 2.0;
    for k in 1..40 {
        let r = half / f64::from(k);
        term *= r * r;
        sum += term;
        if term < sum * 1e-17 {
            break;
        }
    }
    sum
}

impl Interp {
    /// All zeros: no taps, until `build`.
    #[must_use]
    pub const fn new() -> Self {
        Interp { h: [[0.0; TAPS]; PHASES - 1], taps: 0, gain: 0.0 }
    }

    /// The meter's: 12 taps a phase, Kaiser window (beta 7).
    pub fn build(&mut self) {
        self.design(TAPS, 7.0);
    }

    /// A cheaper one: 8 taps a phase, Kaiser window (beta 4).
    pub fn cheap(&mut self) {
        self.design(8, 4.0);
    }

    /// The frames the interpolated points lag the newest sample: the point
    /// `k / 4` past the sample this many frames back.
    #[must_use]
    pub fn lag(&self) -> usize {
        self.taps / 2
    }

    /// Taps a phase.
    #[must_use]
    pub fn taps(&self) -> usize {
        self.taps
    }

    /// The bound on what a phase makes of samples no larger than 1.
    #[must_use]
    pub fn gain(&self) -> f32 {
        self.gain
    }

    fn design(&mut self, taps: usize, beta: f64) {
        let taps = taps.min(TAPS);
        self.taps = taps;
        self.h = [[0.0; TAPS]; PHASES - 1];
        let half = taps as f64 / 2.0;
        let lag = (taps / 2) as f64;
        let mut gain = 1.0f32;
        for (p, phase) in self.h.iter_mut().enumerate() {
            let point = (p + 1) as f64 / PHASES as f64;
            let mut raw = [0.0f64; TAPS];
            for (j, tap) in raw.iter_mut().enumerate().take(taps) {
                // How far tap j's sample is from the point, in samples.
                let off = j as f64 - lag + point;
                let arg = core::f64::consts::PI * off;
                let sinc = if off == 0.0 { 1.0 } else { math::sin(arg) / arg };
                let edge = (off / half).clamp(-1.0, 1.0);
                let window = bessel_i0(beta * math::sqrt(1.0 - edge * edge)) / bessel_i0(beta);
                *tap = sinc * window;
            }
            let sum: f64 = raw.iter().sum();
            let mut l1 = 0.0f32;
            for (tap, &x) in phase.iter_mut().zip(raw.iter()) {
                *tap = (x / sum) as f32;
                l1 += tap.abs();
            }
            gain = gain.max(l1);
        }
        self.gain = gain;
    }

    /// The largest magnitude of the interpolated points of `input`, whose
    /// first `taps - 1` samples are the ones before the block: for each
    /// later sample, the point at it and the three after it (towards the
    /// next). `peaks` gets one value a block frame: the most over the
    /// sample `lag` frames back and the three points after it.
    pub fn peaks(&self, input: &[f32], peaks: &mut [f32]) {
        let taps = self.taps;
        if taps == 0 {
            return;
        }
        let lag = self.lag();
        for (i, out) in peaks.iter_mut().enumerate() {
            // The newest sample of this frame's window is input[i + taps - 1].
            let Some(window) = input.get(i..i + taps) else { break };
            let mut m = window.get(taps - 1 - lag).map_or(0.0, |x| x.abs());
            for phase in &self.h {
                let mut acc = 0.0f32;
                // Tap j is the sample j frames back from the newest.
                for (c, x) in phase.iter().take(taps).zip(window.iter().rev()) {
                    acc += c * x;
                }
                m = m.max(acc.abs());
            }
            *out = m;
        }
    }
}

impl Default for Interp {
    fn default() -> Self {
        Self::new()
    }
}

/// A second-order section in 64 bits, direct form I.
#[derive(Clone, Copy)]
struct Section {
    b: [f64; 3],
    a: [f64; 2],
    x: [f64; 2],
    y: [f64; 2],
}

impl Section {
    const fn new() -> Self {
        Section { b: [0.0; 3], a: [0.0; 2], x: [0.0; 2], y: [0.0; 2] }
    }

    fn step(&mut self, x: f64) -> f64 {
        let [b0, b1, b2] = self.b;
        let [a1, a2] = self.a;
        let y = b0 * x + b1 * self.x[0] + b2 * self.x[1] - a1 * self.y[0] - a2 * self.y[1];
        self.x = [x, self.x[0]];
        self.y = [math::flush(y), self.y[0]];
        y
    }
}

/// The K-weighting at `rate`: the shelf, then the highpass. The standard
/// publishes 48 kHz coefficients only; these are its analogue prototypes
/// through the bilinear transform, which give the published figures at
/// 48 kHz (a test holds them) and hold at every other rate.
fn k_weighting(rate: f64) -> [Section; 2] {
    let tan = |x: f64| math::sin(x) / math::cos(x);
    let pi = core::f64::consts::PI;
    let mut shelf = Section::new();
    let k = tan(pi * 1_681.974_450_955_533 / rate);
    let q = 0.707_175_236_955_419_6;
    let vh = math::pow(10.0, 3.999_843_853_973_347 / 20.0);
    let vb = math::pow(vh, 0.499_666_774_154_541_6);
    let a0 = 1.0 + k / q + k * k;
    shelf.b = [(vh + vb * k / q + k * k) / a0, 2.0 * (k * k - vh) / a0, (vh - vb * k / q + k * k) / a0];
    shelf.a = [2.0 * (k * k - 1.0) / a0, (1.0 - k / q + k * k) / a0];
    let mut high = Section::new();
    let k = tan(pi * 38.135_470_876_024_44 / rate);
    let q = 0.500_327_037_323_877_3;
    let a0 = 1.0 + k / q + k * k;
    high.b = [1.0, -2.0, 1.0];
    high.a = [2.0 * (k * k - 1.0) / a0, (1.0 - k / q + k * k) / a0];
    [shelf, high]
}

/// LUFS from a mean square (`-0.691 + 10 log10 z`), `-inf` for silence.
fn lufs(z: f64) -> f64 {
    if z > 0.0 { -0.691 + 10.0 * math::log10(z) } else { f64::NEG_INFINITY }
}

/// The meter. All zeros, as the master that holds it; `init` builds it.
#[derive(Clone)]
pub struct Meter {
    /// Frames a hop (100 ms, rounded), and how far into this one.
    hop: u32,
    into_hop: u32,
    weighting: [[Section; 2]; CHANNELS],
    /// This hop's weighted energy, summed over its frames and channels.
    sum: f64,
    /// The last `SHORT` hops' mean squares, the newest at `at`.
    hops: [f64; SHORT],
    at: usize,
    /// Hops done since the start.
    done: u64,
    momentary: f64,
    short: f64,
    momentary_max: f64,
    short_max: f64,
    /// The 400 ms blocks past the absolute gate: their energies summed and
    /// counted, and by loudness (`BINS`).
    gated_sum: f64,
    gated_count: u64,
    bin_sum: [f64; BINS],
    bin_count: [u32; BINS],
    interp: Interp,
    /// Each channel's last `TAPS - 1` samples, the oldest first.
    history: [[f32; TAPS]; CHANNELS],
    peak: f32,
}

impl Meter {
    /// All zeros; `init` builds it.
    #[must_use]
    pub const fn new() -> Self {
        Meter {
            hop: 0,
            into_hop: 0,
            weighting: [[Section::new(); 2]; CHANNELS],
            sum: 0.0,
            hops: [0.0; SHORT],
            at: 0,
            done: 0,
            momentary: 0.0,
            short: 0.0,
            momentary_max: 0.0,
            short_max: 0.0,
            gated_sum: 0.0,
            gated_count: 0,
            bin_sum: [0.0; BINS],
            bin_count: [0; BINS],
            interp: Interp::new(),
            history: [[0.0; TAPS]; CHANNELS],
            peak: 0.0,
        }
    }

    /// Build it at `rate`, and start from nothing.
    pub fn init(&mut self, rate: f64) {
        self.hop = math::round(rate / 10.0).max(1.0) as u32;
        let weighting = k_weighting(rate);
        self.weighting = [weighting; CHANNELS];
        self.interp.build();
        self.reset();
    }

    /// Start again from nothing: every reading and the filters' memory.
    pub fn reset(&mut self) {
        self.into_hop = 0;
        for channel in &mut self.weighting {
            for s in channel.iter_mut() {
                s.x = [0.0; 2];
                s.y = [0.0; 2];
            }
        }
        self.sum = 0.0;
        self.hops = [0.0; SHORT];
        self.at = 0;
        self.done = 0;
        self.momentary = 0.0;
        self.short = 0.0;
        self.momentary_max = 0.0;
        self.short_max = 0.0;
        self.gated_sum = 0.0;
        self.gated_count = 0;
        self.bin_sum = [0.0; BINS];
        self.bin_count = [0; BINS];
        self.history = [[0.0; TAPS]; CHANNELS];
        self.peak = 0.0;
    }

    /// Read one block, `channels` of `lanes` (1 or 2).
    pub fn process(&mut self, lanes: &[[f32; QUANTUM]; CHANNELS], channels: usize) {
        let n = channels.clamp(1, CHANNELS);
        self.true_peak(lanes, n);
        let mut i = 0;
        while i < QUANTUM {
            let left = (self.hop - self.into_hop) as usize;
            let run = left.min(QUANTUM - i);
            for (lane, filters) in lanes.iter().zip(self.weighting.iter_mut()).take(n) {
                let [shelving, highpass] = filters;
                let mut sum = 0.0;
                for &x in lane.iter().skip(i).take(run) {
                    let y = highpass.step(shelving.step(f64::from(x)));
                    sum += y * y;
                }
                self.sum += sum;
            }
            i += run;
            self.into_hop += run as u32;
            if self.into_hop == self.hop {
                self.end_hop();
            }
        }
    }

    fn end_hop(&mut self) {
        let z = self.sum / f64::from(self.hop);
        self.sum = 0.0;
        self.into_hop = 0;
        self.at = (self.at + 1) % SHORT;
        if let Some(h) = self.hops.get_mut(self.at) {
            *h = z;
        }
        self.done += 1;
        let back = |k: usize| self.hops.get((self.at + SHORT - k) % SHORT).copied().unwrap_or(0.0);
        let momentary = (0..MOMENTARY).map(back).sum::<f64>() / MOMENTARY as f64;
        let short = (0..SHORT).map(back).sum::<f64>() / SHORT as f64;
        self.momentary = momentary;
        self.short = short;
        self.momentary_max = self.momentary_max.max(momentary);
        self.short_max = self.short_max.max(short);
        // A 400 ms block every hop, once there are four.
        if self.done >= MOMENTARY as u64 {
            let l = lufs(momentary);
            if l > GATE {
                self.gated_sum += momentary;
                self.gated_count += 1;
                let bin = (((l - GATE) / STEP) as usize).min(BINS - 1);
                if let (Some(s), Some(c)) = (self.bin_sum.get_mut(bin), self.bin_count.get_mut(bin)) {
                    *s += momentary;
                    *c += 1;
                }
            }
        }
    }

    fn true_peak(&mut self, lanes: &[[f32; QUANTUM]; CHANNELS], n: usize) {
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
            // Nothing in reach can pass the peak so far: skip the work.
            let most = input.iter().take(keep + QUANTUM).fold(0.0f32, |a, &x| a.max(x.abs()));
            if most * self.interp.gain() > self.peak {
                let mut peaks = [0.0f32; QUANTUM];
                self.interp.peaks(input.get(..keep + QUANTUM).unwrap_or(&[]), &mut peaks);
                self.peak = peaks.iter().fold(self.peak, |a, &p| a.max(p));
            }
            if let (Some(h), Some(tail)) = (history.get_mut(..keep), input.get(QUANTUM..QUANTUM + keep)) {
                h.copy_from_slice(tail);
            }
        }
    }

    /// The gated integrated loudness so far, in LUFS (`-inf` before a block
    /// passes the absolute gate).
    #[must_use]
    pub fn integrated(&self) -> f64 {
        if self.gated_count == 0 {
            return f64::NEG_INFINITY;
        }
        let gate = lufs(self.gated_sum / self.gated_count as f64) + RELATIVE;
        let (mut sum, mut count) = (0.0, 0u64);
        for (i, (&s, &c)) in self.bin_sum.iter().zip(self.bin_count.iter()).enumerate() {
            // A step whose middle is past the gate counts whole.
            let middle = GATE + (i as f64 + 0.5) * STEP;
            if c > 0 && middle > gate {
                sum += s;
                count += u64::from(c);
            }
        }
        if count == 0 { f64::NEG_INFINITY } else { lufs(sum / count as f64) }
    }

    /// The 100 ms hops read since the start: a reader that keeps the
    /// count knows when a new 400 ms block has ended.
    #[must_use]
    pub fn hops(&self) -> u64 {
        self.done
    }

    /// The newest 400 ms block's mean square, K-weighted and summed over
    /// the channels (its momentary loudness, as energy).
    #[must_use]
    pub fn momentary_energy(&self) -> f64 {
        self.momentary
    }

    /// The true peak so far, in dBTP (`-inf` for silence).
    #[must_use]
    pub fn true_peak_db(&self) -> f64 {
        if self.peak > 0.0 { 20.0 * math::log10(f64::from(self.peak)) } else { f64::NEG_INFINITY }
    }

    /// A reading by number (`MOMENTARY_LUFS` and the rest); NaN for none.
    #[must_use]
    pub fn read(&self, which: u32) -> f64 {
        match which {
            MOMENTARY_LUFS => lufs(self.momentary),
            SHORT_LUFS => lufs(self.short),
            INTEGRATED_LUFS => self.integrated(),
            TRUE_PEAK_DB => self.true_peak_db(),
            SHORT_MAX_LUFS => lufs(self.short_max),
            MOMENTARY_MAX_LUFS => lufs(self.momentary_max),
            _ => f64::NAN,
        }
    }
}

impl Default for Meter {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
// The test signals are written frame by frame into both channels; the
// cases are a table read in one place.
#[allow(clippy::needless_range_loop, clippy::type_complexity)]
mod tests {
    use super::*;

    /// A sine of `db` dBFS at `hz` on both channels (or the first only),
    /// starting at `phase` degrees, for `seconds`, through `m`.
    fn tone(m: &mut Meter, rate: f64, parts: &[(f64, f64)], hz: f64, phase: f64, channels: usize) {
        let mut n = 0u64;
        for &(db, seconds) in parts {
            let amp = math::pow(10.0, db / 20.0);
            let frames = math::round(seconds * rate) as u64;
            let mut done = 0;
            while done < frames {
                let mut block = [[0.0f32; QUANTUM]; CHANNELS];
                let take = (frames - done).min(QUANTUM as u64) as usize;
                for i in 0..take {
                    let t = (n + i as u64) as f64 / rate;
                    let x = (amp * math::sin(core::f64::consts::TAU * hz * t + phase.to_radians())) as f32;
                    block[0][i] = x;
                    block[1][i] = x;
                }
                // A partial last block: the meter reads whole blocks, so the
                // rest is silence, as at a render's end.
                m.process(&block, channels);
                n += take as u64;
                done += take as u64;
            }
        }
    }

    fn built(rate: f64) -> Box<Meter> {
        let mut m = Box::new(Meter::new());
        m.init(rate);
        m
    }

    #[test]
    fn the_k_weighting_is_the_published_one_at_48k() {
        let [shelf, high] = k_weighting(48_000.0);
        let ours = [shelf.b[0], shelf.b[1], shelf.b[2], shelf.a[0], shelf.a[1], high.a[0], high.a[1]];
        let published = [1.535_124_859_586_97, -2.691_696_189_406_38, 1.198_392_810_852_85, -1.690_659_293_182_41, 0.732_480_774_215_85, -1.990_047_454_833_98, 0.990_072_250_366_21];
        for (o, p) in ours.iter().zip(published.iter()) {
            assert!((o - p).abs() < 1e-8, "{o} against {p}");
        }
    }

    /// EBU Tech 3341's tests 1 to 5 (stereo 1 kHz tones, whose answers are
    /// -23 LUFS where the text gives no other) and its constancy tests for
    /// the momentary and short-term windows (tests 9 and 12), made here, at
    /// 48 and 44.1 kHz. The standard allows 0.1 LU.
    #[test]
    fn it_reads_ebu_tech_3341() {
        for rate in [48_000.0, 44_100.0] {
            let cases: [(&str, &[(f64, f64)], u32, f64); 7] = [
                ("1: -23 dBFS, 20 s", &[(-23.0, 20.0)], INTEGRATED_LUFS, -23.0),
                ("2: -33 dBFS, 20 s", &[(-33.0, 20.0)], INTEGRATED_LUFS, -33.0),
                ("3: -36/-23/-36", &[(-36.0, 10.0), (-23.0, 60.0), (-36.0, 10.0)], INTEGRATED_LUFS, -23.0),
                ("4: -72/-36/-23/-36/-72", &[(-72.0, 10.0), (-36.0, 10.0), (-23.0, 60.0), (-36.0, 10.0), (-72.0, 10.0)], INTEGRATED_LUFS, -23.0),
                ("5: -26/-20/-26", &[(-26.0, 20.0), (-20.0, 20.1), (-26.0, 20.0)], INTEGRATED_LUFS, -23.0),
                ("1, short-term", &[(-23.0, 20.0)], SHORT_LUFS, -23.0),
                ("1, momentary", &[(-23.0, 20.0)], MOMENTARY_LUFS, -23.0),
            ];
            for (name, parts, which, want) in cases {
                let mut m = built(rate);
                tone(&mut m, rate, parts, 1000.0, 0.0, 2);
                let got = m.read(which);
                assert!((got - want).abs() <= 0.1, "{rate} Hz, test {name}: {got}");
            }
            // 9: 1.34 s at -20 and 1.66 s at -30 dBFS, five times: every
            // short-term window reads -23.
            let mut m = built(rate);
            let parts: Vec<(f64, f64)> = (0..5).flat_map(|_| [(-20.0, 1.34), (-30.0, 1.66)]).collect();
            tone(&mut m, rate, &parts, 1000.0, 0.0, 2);
            assert!((m.read(SHORT_MAX_LUFS) + 23.0).abs() <= 0.1, "{rate} Hz, test 9: {}", m.read(SHORT_MAX_LUFS));
            // 12: 0.18 s at -20 and 0.22 s at -30 dBFS, 25 times: every
            // momentary window reads -23.
            let mut m = built(rate);
            let parts: Vec<(f64, f64)> = (0..25).flat_map(|_| [(-20.0, 0.18), (-30.0, 0.22)]).collect();
            tone(&mut m, rate, &parts, 1000.0, 0.0, 2);
            assert!((m.read(MOMENTARY_MAX_LUFS) + 23.0).abs() <= 0.1, "{rate} Hz, test 12: {}", m.read(MOMENTARY_MAX_LUFS));
        }
    }

    /// One channel at weight 1 reads 3 dB under two, as ffmpeg's does.
    #[test]
    fn one_channel_reads_three_db_under_two() {
        let mut m = built(48_000.0);
        tone(&mut m, 48_000.0, &[(-23.0, 20.0)], 1000.0, 0.0, 1);
        assert!((m.read(INTEGRATED_LUFS) + 26.01).abs() <= 0.1, "{}", m.read(INTEGRATED_LUFS));
    }

    /// True peaks between the samples: a quarter of the rate at -6 dBFS,
    /// started 45 degrees round, has every sample at -9 dBFS and its crest
    /// at -6 (EBU Tech 3341's true-peak tests have this shape, and allow
    /// +0.2 and -0.4 dB: a tone switched on at once rings a little past its
    /// crest, and a 4x reading can fall short of one); and sines from 100 Hz
    /// to 15 kHz read their crest within 0.1 dB.
    #[test]
    fn it_reads_the_true_peak_between_samples() {
        for rate in [44_100.0, 48_000.0, 96_000.0] {
            for phase in [0.0, 45.0, 60.0, 67.5] {
                let mut m = built(rate);
                tone(&mut m, rate, &[(-6.0, 1.0)], rate / 4.0, phase, 2);
                let tp = m.read(TRUE_PEAK_DB);
                assert!((-6.4..=-5.8).contains(&tp), "{rate} Hz, phase {phase}: {tp}");
            }
            for hz in [100.0, 997.0, 5000.0, 10_000.0, 15_000.0] {
                let mut m = built(rate);
                tone(&mut m, rate, &[(-1.0, 1.0)], hz, 30.0, 1);
                let tp = m.read(TRUE_PEAK_DB);
                assert!((tp + 1.0).abs() <= 0.1, "{rate} Hz, {hz} Hz: {tp}");
            }
        }
    }

    #[test]
    fn silence_reads_nothing_and_a_reset_forgets() {
        let mut m = built(44_100.0);
        assert_eq!(m.read(INTEGRATED_LUFS), f64::NEG_INFINITY);
        assert_eq!(m.read(TRUE_PEAK_DB), f64::NEG_INFINITY);
        assert!(m.read(99).is_nan());
        tone(&mut m, 44_100.0, &[(-20.0, 2.0)], 1000.0, 0.0, 2);
        assert!(m.read(INTEGRATED_LUFS) > -25.0);
        m.reset();
        assert_eq!(m.read(INTEGRATED_LUFS), f64::NEG_INFINITY);
        assert_eq!(m.read(TRUE_PEAK_DB), f64::NEG_INFINITY);
    }

    /// The cheap interpolator reads high, never low, by 0.15 dB at most.
    #[test]
    fn the_cheap_interpolator_reads_high() {
        let (mut good, mut cheap) = (Interp::new(), Interp::new());
        good.build();
        cheap.cheap();
        let rate = 44_100.0;
        for hz in [200.0, 3000.0, 6000.0, 10_000.0, 12_000.0, 15_000.0] {
            for phase in [0.0, 17.0, 45.0, 81.0] {
                let input: Vec<f32> = (0..512).map(|n| math::sin(core::f64::consts::TAU * hz * f64::from(n) / rate + f64::to_radians(phase)) as f32).collect();
                let most = |i: &Interp| {
                    let mut peaks = [0.0f32; 400];
                    i.peaks(&input[50..50 + 400 + i.taps() - 1], &mut peaks);
                    peaks.iter().fold(0.0f32, |a, &p| a.max(p))
                };
                let (g, c) = (most(&good), most(&cheap));
                let db = 20.0 * f64::from(c / g).log10();
                assert!((-0.01..=0.15).contains(&db), "{hz} Hz, {phase}: cheap {c} against {g}");
            }
        }
    }
}
