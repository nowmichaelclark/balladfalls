//! breathTempo (queue item 146; Ears 145a's sketch, approved by Mikey
//! 2026-12-25): the tempo leans in and relaxes, every layer together, and
//! its mean stays the loop's own.
//!
//! When a step falls is one function of the loop's seed and the step's
//! number (`Breath::offset`, `Clock`), so playing, a jump, a track's end, the
//! next loop and an export all read the same time, and step one billion costs
//! what step one does. Nothing is walked and nothing is kept.
//!
//! **A breath** lasts about eight bars. The lines between breaths sit near an
//! even grid, each moved a little by a draw of its own, so finding the breath
//! a step is in is one division and a look at its two lines. In a breath the
//! steps come early, by a smooth bump that is 0 at both of its lines: the
//! tempo leans in while the bump grows and relaxes as it falls. So the mean
//! tempo holds over each breath, and the tempo itself has no jump at a line.
//! Each breath draws how long it is, how deep it leans and which half of it
//! is the quicker one, so no two are the same.
//!
//! The choice moves when a step falls and nothing else. Every number is
//! `[setting breathtempo]`'s (`data/choices.txt`).

use super::data::BREATHTEMPO as B;
use super::js;
use crate::math;
use crate::rng::{Key, salt, unit};

/// How a loop's tempo breathes. All zeros (`STEADY`): it does not.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Breath {
    seed: u32,
    /// The most a breath of the middle depth leans, as a share of the tempo;
    /// 0 for a steady loop.
    lean: f64,
    /// The steps of a breath, before its lines move.
    steps: f64,
    /// The most a line moves either way, in steps.
    apart: f64,
}

impl Breath {
    /// A steady tempo: every loop without the choice.
    pub const STEADY: Breath = Breath { seed: 0, lean: 0.0, steps: 0.0, apart: 0.0 };

    /// The breath of the loop of `seed` that plays breathTempo's `option`,
    /// in bars of `spb` steps; steady for today's option, or none.
    #[must_use]
    pub fn of(seed: u32, option: Option<&str>, spb: f64) -> Self {
        Self::with(seed, Self::lean_of(option), spb)
    }

    /// How far breathTempo's `option` leans either way, as a share of the
    /// tempo; 0 for today's, or none.
    #[must_use]
    pub fn lean_of(option: Option<&str>) -> f64 {
        match option {
            Some("gentle") => B.gentle,
            Some("deep") => B.deep,
            _ => 0.0,
        }
    }

    /// `of`, by how far it leans (`lean_of`): what the page asks with.
    #[must_use]
    pub fn with(seed: u32, lean: f64, spb: f64) -> Self {
        if lean > 0.0 && lean < 0.5 && spb >= 1.0 {
            Breath { seed, lean, steps: B.bars * spb, apart: B.apart * spb }
        } else {
            Self::STEADY
        }
    }

    /// Whether the tempo never moves.
    #[must_use]
    pub fn steady(&self) -> bool {
        self.lean == 0.0
    }

    /// Breath `k`'s draw `which`, -1 to 1.
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)] // a whole number, not negative
    fn draw(&self, k: f64, which: u32) -> f64 {
        let k = k as u64;
        let key = Key { seed: self.seed, pass: k as u32, step: (k >> 32) as u32, ord: 0 };
        unit(key, 0, salt::BREATH_TEMPO, which) * 2.0 - 1.0
    }

    /// The step breath `k` begins on (not a whole one): the first on the
    /// loop's first step, each other near its even place.
    #[must_use]
    pub fn line(&self, k: f64) -> f64 {
        if k <= 0.0 { 0.0 } else { k * self.steps + self.draw(k, 0) * self.apart }
    }

    /// How far step `step` from the load falls from its even place, in
    /// steps: 0 or less, as every breath leans in first. A steady loop's is
    /// 0 throughout.
    #[must_use]
    pub fn offset(&self, step: f64) -> f64 {
        if self.steady() || !(step > 0.0) {
            return 0.0;
        }
        // A line moves less than half a breath, so the step is in the breath
        // its even place says, the one before or the one after.
        let mut k = js::floor(step / self.steps);
        let (mut from, mut to) = (self.line(k), self.line(k + 1.0));
        if step < from {
            k -= 1.0;
            to = from;
            from = self.line(k);
        } else if step >= to {
            k += 1.0;
            from = to;
            to = self.line(k + 1.0);
        }
        let length = to - from;
        let u = (step - from) / length;
        let skew = self.draw(k, 2) * B.skew;
        let [low, high] = B.depth;
        let depth = low + (self.draw(k, 1) + 1.0) * 0.5 * (high - low);
        // The bump's place, its middle moved by the skew: the quicker half
        // leans further, so the whole is held to the depth drawn.
        let w = u + skew * u * (1.0 - u);
        let s = math::sin(core::f64::consts::PI * w);
        -self.lean * depth * length / (core::f64::consts::PI * (1.0 + js::abs(skew) * 0.5)) * s * s
    }
}

/// The most steps `Clock::settle` moves an even answer, either way: more than
/// any breath moves a step.
const SETTLE: u32 = 64;

/// When a loop's steps fall: its even step in seconds at the tempo playing,
/// and its breath. For a steady loop each answer is the even arithmetic's, to
/// the bit.
#[derive(Clone, Copy, Debug)]
pub struct Clock {
    /// The even step, in seconds: the mean.
    pub sd: f64,
    breath: Breath,
}

impl Clock {
    /// A clock of even steps `sd` seconds long, breathing as `breath` does.
    #[must_use]
    pub fn new(sd: f64, breath: Breath) -> Self {
        Clock { sd, breath }
    }

    /// The seconds `steps` steps take from step `from` (from the load; part
    /// steps too, and back from it where `steps` is under 0).
    #[must_use]
    pub fn span(&self, from: f64, steps: f64) -> f64 {
        if self.breath.steady() {
            return steps * self.sd;
        }
        (steps + self.breath.offset(from + steps) - self.breath.offset(from)) * self.sd
    }

    /// The seconds from step `from` to step `to`.
    #[must_use]
    pub fn between(&self, from: f64, to: f64) -> f64 {
        self.span(from, to - from)
    }

    /// The last step from the load that falls by `seconds` after the first.
    #[must_use]
    pub fn step_by(&self, seconds: f64) -> f64 {
        self.settle(js::floor(seconds / self.sd).max(0.0), |k| self.between(0.0, k + 1.0) > seconds)
    }

    /// `time`, when step `step` falls, as the even clock would have it: what
    /// a rule that counts seconds between two chords reads, so a breath
    /// never changes which notes play.
    #[must_use]
    pub fn even(&self, step: f64, time: f64) -> f64 {
        if self.breath.steady() { time } else { time - self.breath.offset(step) * self.sd }
    }

    /// The first whole number of steps (0 or more) that `reached` holds for,
    /// from `even`, the even clock's own answer: that answer for a steady
    /// loop, and a few steps' look either side of it for one that breathes.
    /// `reached` holds for every number past the first it holds for.
    #[must_use]
    pub fn settle(&self, even: f64, reached: impl Fn(f64) -> bool) -> f64 {
        let mut k = even;
        if self.breath.steady() || !k.is_finite() {
            return k;
        }
        for _ in 0..SETTLE {
            if !(k >= 1.0 && reached(k - 1.0)) {
                break;
            }
            k -= 1.0;
        }
        for _ in 0..SETTLE {
            if reached(k) {
                break;
            }
            k += 1.0;
        }
        k
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const SEEDS: [u32; 6] = [1, 7, 77, 20_261_009, 0xdead_beef, u32::MAX];

    #[test]
    fn a_steady_loop_is_the_even_clock_to_the_bit() {
        let c = Clock::new(60.0 / 77.0 / 4.0, Breath::STEADY);
        for n in [0.0, 1.0, 17.0, 12_345.0, 1e9] {
            assert_eq!(c.span(3.0, n).to_bits(), (n * c.sd).to_bits());
            assert_eq!(c.even(n, 9.25).to_bits(), 9.25f64.to_bits());
            assert_eq!(c.settle(n, |_| false).to_bits(), n.to_bits());
        }
        assert_eq!(Breath::of(5, Some("today"), 16.0), Breath::STEADY);
        assert_eq!(Breath::of(5, None, 16.0), Breath::STEADY);
    }

    #[test]
    fn a_breath_leans_as_far_as_its_option_and_comes_back() {
        for (option, lean) in [("gentle", B.gentle), ("deep", B.deep)] {
            for spb in [12.0, 16.0, 20.0] {
                for seed in SEEDS {
                    let b = Breath::of(seed, Some(option), spb);
                    let (mut least, mut most) = (0.0f64, 0.0f64);
                    for k in 0..200 {
                        let (from, to) = (b.line(f64::from(k)), b.line(f64::from(k + 1)));
                        let bars = (to - from) / spb;
                        assert!(bars >= B.bars - 2.0 * B.apart && bars <= B.bars + 2.0 * B.apart, "a breath of {bars} bars");
                        // On its even place at both lines: the mean tempo holds.
                        assert!(b.offset(from).abs() < 1e-9 && b.offset(to).abs() < 1e-9);
                        let mut n = js::ceil(from);
                        while n + 1.0 < to {
                            let rate = b.offset(n + 1.0) - b.offset(n);
                            assert!(b.offset(n) <= 0.0);
                            (least, most) = (least.min(rate), most.max(rate));
                            n += 1.0;
                        }
                    }
                    let bound = lean * B.depth[1] * 1.05;
                    assert!(least >= -bound && most <= bound, "{option}: {least} to {most}");
                    assert!(least < -lean && most > lean, "{option}: {least} to {most}");
                }
            }
        }
    }

    #[test]
    fn no_two_breaths_are_the_same() {
        let b = Breath::of(77, Some("deep"), 16.0);
        let mut seen: Vec<[i64; 3]> = Vec::new();
        for k in 0..500 {
            let k = f64::from(k);
            let (from, to) = (b.line(k), b.line(k + 1.0));
            // Its length, and how early its quarter and its middle come.
            #[allow(clippy::cast_possible_truncation)]
            let x = [to - from, b.offset(from + (to - from) * 0.25), b.offset(from + (to - from) * 0.5)].map(|x| (x * 1000.0) as i64);
            assert!(!seen.contains(&x), "breath {k} came before");
            seen.push(x);
        }
    }

    #[test]
    fn the_tempo_never_jumps() {
        for seed in SEEDS {
            let b = Breath::of(seed, Some("deep"), 12.0);
            for n in 1..20_000 {
                let n = f64::from(n);
                let turn = b.offset(n + 1.0) - 2.0 * b.offset(n) + b.offset(n - 1.0);
                assert!(turn.abs() < 0.008, "step {n}: the step's length moves by {turn}");
            }
        }
    }

    #[test]
    fn a_step_is_found_from_its_time_near_and_far() {
        let c = Clock::new(0.17, Breath::of(9, Some("deep"), 16.0));
        for from in [0.0, 500.0, 1e9, 4e12] {
            for k in 0..600 {
                let k = f64::from(k);
                let at = c.span(from, k) - 1e-6;
                assert!((c.settle(js::ceil(at / c.sd).max(0.0), |k| c.span(from, k) >= at) - k).abs() < 0.5, "{k} from {from}");
            }
        }
    }
}
