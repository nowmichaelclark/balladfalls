//! A loop's level from its notes alone (queue item 124b): how loud the
//! mix will play, worked out at load, before a sample of it is rendered.
//! The player's trim (`player::trim`) starts from it, so a loop plays near
//! its level from its first note, and the meter corrects it once.
//!
//! Each layer's mean power over its own cycle: every note's loudness over
//! its life (`[longform loudness]`, the table a long piece's joins read,
//! `heard`), at its velocity squared, every note of a chord, for as long as
//! it sounds, over the cycle's length. A layer the loop asks off counts
//! nothing. The wander, the reverb, the echo and the master chain are left
//! to the fit that turns these powers into a level (`data/loudness.txt`,
//! `[loudness estimate]`).

// Steps are whole numbers far below 2^53.
#![allow(clippy::cast_precision_loss)]

use super::data::LOUDNESS;
use super::layers::bass_line;
use super::load::Load;
use crate::blocks::limiter::ESTIMATE;
use super::js;
use super::render::Render;
use super::spec::Spec;
use super::{LAYERS, Layer};

/// The spans of a note's life the table reads, in seconds (`heard`'s).
const EDGES: [f64; 8] = [0.0, 0.125, 0.25, 0.5, 1.0, 2.0, 4.0, 8.0];
/// How long a kit hit, or a swelling texture, sounds: the table's four
/// seconds.
const LIFE: f64 = 4.0;
/// How long a note sounds past its end (its release), in seconds.
const RELEASE: f64 = 0.1;
/// The textures that swell over however long they are held.
const SWELLING: [&str; 3] = ["swell", "wind", "waves"];

/// A voice's loudness over its life, as powers: `name`'s line of `layer`'s
/// table, or the layer's first where it has none.
fn table(layer: Layer, name: &str) -> [f64; 7] {
    let t = LOUDNESS[layer as usize];
    let db = t.iter().find(|e| e.0 == name).or(t.first()).map_or([-99.0; 7], |e| e.1);
    db.map(|x| if x <= -99.0 { 0.0 } else { crate::math::pow(10.0, x / 10.0) })
}

/// The energy of a note of loudness `p` (powers, `EDGES`' spans) from `x`
/// to `y` seconds of its life.
fn life(p: &[f64; 7], x: f64, y: f64) -> f64 {
    let mut e = 0.0;
    for k in 0..7 {
        if EDGES[k] >= y {
            break;
        }
        let (lo, hi) = (js::max(x, EDGES[k]), if k == 6 { y } else { js::min(y, EDGES[k + 1]) });
        if hi > lo {
            e += (hi - lo) * p[k];
        }
    }
    e
}

/// Each layer's mean power over its cycle (`LAYERS`' order), as the loop
/// is composed: the sum of its notes' energies over the cycle's seconds.
#[must_use]
pub fn powers(spec: &Spec, base: &Render) -> [f64; 5] {
    let mut out = [0.0; 5];
    let step = 15.0 / spec.bpm;
    let total = spec.bars * spec.steps_per_bar;
    if !(step > 0.0 && total > 0.0) {
        return out;
    }
    let cycle = |layer: Layer| spec.cycles.of(layer as usize).filter(|&c| c > 0.0).unwrap_or(total);
    // A held note: its life to its end and its release.
    let held = |p: &[f64; 7], dur: f64| life(p, 0.0, dur * step + RELEASE);
    let mut sums = [0.0; 5];
    for e in base.drums.iter().filter(|e| e.vel > 0.0) {
        sums[Layer::Drums as usize] += e.vel * e.vel * life(&table(Layer::Drums, e.inst.get()), 0.0, LIFE);
    }
    // (A loop that plays swellBass reads its long notes as they rise.)
    let swells = base.choice("swellBass") == Some("on");
    for e in base.bass.iter().filter(|e| e.vel > 0.0) {
        let name = if swells { bass_line(e.voice.get(), e.dur * step, e.chug) } else { e.voice.get() };
        sums[Layer::Bass as usize] += e.vel * e.vel * held(&table(Layer::Bass, name), e.dur);
    }
    for e in base.chords.iter().filter(|e| e.vel > 0.0) {
        let n = e.notes.len() as f64;
        sums[Layer::Chords as usize] += n * e.vel * e.vel * held(&table(Layer::Chords, e.voice.get()), e.dur);
    }
    let own = base.melody.iter().map(|e| e.voice.get()).next().unwrap_or("");
    for e in base.melody.iter().filter(|e| e.vel > 0.0) {
        let name = if e.voice.get().is_empty() { own } else { e.voice.get() };
        sums[Layer::Melody as usize] += e.vel * e.vel * held(&table(Layer::Melody, name), e.dur);
    }
    for e in base.texture.iter().filter(|e| e.vel > 0.0) {
        let k = e.kind.get();
        let p = table(Layer::Texture, k);
        let e2 = e.vel * e.vel;
        sums[Layer::Texture as usize] += if SWELLING.contains(&k) && e.dur > 0.0 {
            // Its life is its note's: the table's four seconds, stretched.
            let n = js::max(1.0, e.notes.len() as f64);
            let r = LIFE / (e.dur * step);
            n * e2 * life(&p, 0.0, LIFE) / r
        } else {
            e2 * held(&p, e.dur)
        };
    }
    for layer in LAYERS {
        let l = layer as usize;
        if spec.layers_off & (1 << l) == 0 {
            out[l] = sums[l] / (cycle(layer) * step);
        }
    }
    out
}

/// The loop's level by its notes (`[loudness estimate]`, fitted by
/// `tools/trim-fit.py`), as the trim takes it (`TRIM`, `TRIM_EARLY`,
/// `TRIM_PEAK`).
#[derive(Clone, Copy, Debug)]
pub struct Level {
    /// In LUFS, as the master's meter reads it with no trim (a mono render
    /// as two speakers hear it); NaN for a loop with no notes.
    pub level: f64,
    /// What a render ahead's first `ahead` seconds play against it, in dB:
    /// 0, or less where a late floor leaves them without its drums or its
    /// bass.
    pub early: f64,
    /// Its true peak, in dBTP with no trim, with the margin.
    pub peak: f64,
}

/// The loop's level by its notes: its layers' powers (`powers`), weighted;
/// `ahead`, the seconds a render ahead measures from its first step.
#[must_use]
pub fn estimate(spec: &Spec, base: &Render, settings: &Load, ahead: f64) -> Level {
    let e = &ESTIMATE;
    let p = powers(spec, base);
    let weighted: [f64; 5] = core::array::from_fn(|l| crate::math::pow(10.0, e.weights[l] / 10.0) * p[l]);
    let whole: f64 = weighted.iter().sum();
    if !(whole > 0.0) {
        return Level { level: f64::NAN, early: 0.0, peak: f64::NAN };
    }
    let gain = crate::master::VOLUME * settings.level.get();
    let space = spec.tone[1];
    let level = 10.0 * crate::math::log10(whole) + e.offset + e.space * space + 20.0 * crate::math::log10(gain.max(1e-6));
    // A late floor: the share of the window each of its parts plays.
    let early = settings.late.map_or(0.0, |late| {
        let step = 15.0 / spec.bpm;
        let window = ahead.max(1.0);
        let share = |arrives: f64| {
            let from = arrives * step + 0.5 * late.fade;
            js::clamp((window - from) / window, 0.0, 1.0)
        };
        let mut kept = whole;
        kept -= weighted[Layer::Drums as usize] * (1.0 - share(late.drums));
        kept -= weighted[Layer::Bass as usize] * (1.0 - share(late.bass));
        if kept > 0.0 { js::min(0.0, 10.0 * crate::math::log10(kept / whole)) } else { -20.0 }
    });
    let ratio = e.peak + (0..4).map(|l| e.peaks[l] * weighted[l] / whole).sum::<f64>();
    Level { level, early, peak: level + ratio + e.margin }
}
