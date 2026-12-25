//! `render`: the layers drawn over the plan, then the
//! entry schedules and their repairs, the gaps, the per-loop choices
//! (`drawChoices`, which the pedal needs), the pedal, the register work,
//! the spellings, the long chords' octave, the slurs, the strums, the
//! ornaments and the harmony line, as `js/generator.js` does them, in its
//! order. The goldens hash what comes out as `form`, each layer's events,
//! `meta` and `choices`.

use super::canon::{Sink, Writer};
use super::choices::lean_of;
use super::color::{self, Colors};
use super::data::{self, CHOICES, MAX_BARS, PADSWEEP, PEDAL};
use super::js;
use super::kit;
use super::planing;
use super::layers::{self, Bass, BassEvent, BassOut, DrumEvent, Drums, DrumsOut, PedalOut, Texture, TextureEvent};
use super::list::{List, Maybe, Word};
use super::melody::{self, Depth, Melody, MelodyOut, Over};
use super::open;
use super::plan::{self, CHORD_EVENTS_MAX, ChordEvent, Cx, Form, Gap, Harmony, Plan};
use super::rng::Rng;
use super::spec::Metre;
use super::{LAYERS, Layer};

/// A layer's own length in bars (`layerSpec(spec, layer).bars`).
#[must_use]
pub fn layer_bars(cx: &Cx, layer: Layer) -> f64 {
    match cx.spec.cycles.of(layer as usize) {
        Some(cyc) if cyc != 0.0 => js::max(1.0, js::round(cyc / cx.spb)),
        _ => cx.spec.bars,
    }
}

/// The chords layer's events.
pub type Chords = List<ChordEvent, CHORD_EVENTS_MAX>;

/// The most choices there can be: room past today's sixteen,
/// so a seventeenth is a line of data.
const CHOICES_MAX: usize = 32;

/// `Render::forced`'s mark for a choice nothing forces: zero, so that a render
/// of nothing is all zero bytes; a forced option is stored
/// as its number plus one.
#[cfg(feature = "sketch")]
const NOT_FORCED: u8 = 0;

/// The salt of a choice's own option stream (`Render::own_option`),
/// plus the choice's place.
const OWN_OPTION_SALT: u32 = 0x4f50_5400;
/// The salt of a choice drawn alone (`alone`), plus its
/// place.
const ALONE_SALT: u32 = 0x414c_4e00;

/// How many parts `Render::run` is made of (`Render::part`).
pub const PARTS: usize = 5;

/// A loop rendered: `render(spec)`'s return, as far as the goldens hash it.
pub struct Render {
    pub harmony: Harmony,
    pub drums: Drums,
    pub bass: Bass,
    pub chords: Chords,
    pub melody: Melody,
    pub texture: Texture,
    pub form: Maybe<Form>,
    pub gaps: List<Gap, 3>,
    pub quiet: List<usize, MAX_BARS>,
    /// Each choice's option, in `CHOICES`' order.
    pub choices: List<Word, CHOICES_MAX>,
    /// Choices a clip forces (`dlrender --force`): each
    /// choice's option number, or `NOT_FORCED`. The sketch build only.
    #[cfg(feature = "sketch")]
    forced: [u8; CHOICES_MAX],
    pub bass_out: BassOut,
    pub pedal: Option<(PedalOut, f64)>,
    pub drums_out: DrumsOut,
    pub melody_out: MelodyOut,
    pub texture_kind: Word,
    pub depth: Depth,
    /// Whether `depth` was decided (a developing loop's melody); a flag
    /// beside it, not an `Option`, so that a render of nothing is all zero
    /// bytes.
    pub depth_made: bool,
    /// The octave (in semitones) the chords take, decided from the
    /// progression once the melody is drawn (`chordsOctave`),
    /// and applied by the register work; less than an octave down
    /// where a whole one would leave them too far under the tune (`lower`).
    pub chord_shift: f64,
    /// An octave decided elsewhere, on today's chord lengths (`Generator`
    /// plans and draws those first for a loop with held chords); taken by
    /// the next melody part in place of its own reading.
    pub register_given: Option<f64>,
    /// colorTone's held colors, where the loop drew it:
    /// made once the chords' octave is taken (`color::colors`).
    pub colors: Colors,
    // Working room: the pedal's notes, a developing loop's sections.
    pedal_notes: Bass,
    a_notes: Melody,
    section_notes: Melody,
}

/// How near under the tune the chords go where a whole octave down would
/// leave them more than an octave under it: a fifth, from
/// the tune's centre to theirs. For Mikey's ears: nearer than this, the
/// chords' top notes start to meet the tune's low ones.
pub const NEAR: f64 = 7.0;

/// How much deeper than `NEAR` a loop with held chords goes:
/// its octave is read on today's chord lengths (`Render::held_octave`),
/// whose tune can sit a few semitones from its own.
pub const HELD: f64 = 2.0;

/// Whether `by` moves a chord whole (whole octaves, or nothing) rather than
/// only its top notes.
fn whole_octaves(by: f64) -> bool {
    by % 12.0 == 0.0 || !(by > -12.0 && by < 0.0)
}

/// The line over which a chord's notes go an octave down for a move of
/// less than an octave down: its top notes, as many as take
/// its centre at least `by` down (each moves it an octave over the chord's
/// size), so the chord keeps its notes and changes its inversion. `None`
/// for a chord of no notes.
#[must_use]
pub fn line(chord: &[i16], by: f64) -> Option<i16> {
    let mut sorted: List<i16, { plan::NOTES_MAX }> = List::new();
    for &n in chord.iter().take(plan::NOTES_MAX) {
        sorted.push(n);
    }
    sorted.sort_unstable();
    let size = js::num(sorted.len());
    let down = js::index(js::clamp(js::ceil(size * -by / 12.0), 1.0, size));
    sorted.len().checked_sub(down).and_then(|i| sorted.get(i).copied())
}

/// A chord's notes moved by `by` semitones, as the chords' octave moves
/// them: whole octaves move every note; less than
/// an octave down moves every note at or over `over`'s line (`line`: the
/// chord as the progression voices it, which the layer's notes may
/// arpeggiate) an octave down. The notes stay in their places in the list
/// (the wander opens a chord a ninth over its first).
pub fn lower(notes: &mut [i16], over: &[i16], by: f64) {
    if whole_octaves(by) {
        #[allow(clippy::cast_possible_truncation)] // whole octaves
        let by = by as i16;
        for n in notes.iter_mut() {
            *n += by;
        }
    } else if let Some(at) = line(over, by).or_else(|| line(notes, by)) {
        for n in notes.iter_mut().filter(|n| **n >= at) {
            *n -= 12;
        }
    }
}

impl Render {
    /// Nothing rendered.
    #[must_use]
    pub const fn new() -> Self {
        Render {
            harmony: Harmony::new(),
            drums: List::new(),
            bass: List::new(),
            chords: List::new(),
            melody: List::new(),
            texture: List::new(),
            form: Maybe::NONE,
            gaps: List::new(),
            quiet: List::new(),
            choices: List::new(),
            #[cfg(feature = "sketch")]
            forced: [NOT_FORCED; CHOICES_MAX],
            bass_out: BassOut { style: Word::EMPTY, voice: Word::EMPTY },
            pedal: None,
            drums_out: DrumsOut { kit: Word::EMPTY, written: 0 },
            melody_out: MelodyOut { voice: Word::EMPTY, motif: List::new(), cell: None, centre: None },
            texture_kind: Word::EMPTY,
            depth: Depth { answer: None, shift: None },
            depth_made: false,
            chord_shift: 0.0,
            register_given: None,
            colors: List::new(),
            pedal_notes: List::new(),
            a_notes: List::new(),
            section_notes: List::new(),
        }
    }

    /// How many items its lists dropped (0).
    #[must_use]
    pub fn lost(&self) -> usize {
        self.harmony.lost()
            + self.drums.lost()
            + self.bass.lost()
            + self.chords.lost()
            + self.melody.lost()
            + self.texture.lost()
            + self.pedal_notes.lost()
            + self.a_notes.lost()
            + self.section_notes.lost()
            + self.choices.lost()
            + self.colors.lost()
    }

    /// Render the loop of `cx` over `plan` (made with the same `cx`): every
    /// part of it, in order.
    pub fn run(&mut self, cx: &Cx, plan: &Plan) {
        for part in 0..PARTS {
            self.part(part, cx, plan);
        }
    }

    /// Part `part` of `run` (0 to `PARTS` - 1, each after the one before):
    /// the bass; the melody; the drums, the texture and the entry
    /// schedules, their repairs and the gaps; the choices and the pedal; the
    /// register work, the spellings, the slurs, the strums and the
    /// ornaments. A load spread across audio blocks runs one a block (the
    /// player).
    #[allow(clippy::too_many_lines)] // render's steps, in order
    pub fn part(&mut self, part: usize, cx: &Cx, plan: &Plan) {
        let bass_bars = layer_bars(cx, Layer::Bass);
        match part {
            0 => {
                self.harmony = plan.harmony;
                self.bass_out = layers::gen_bass(cx, bass_bars, &self.harmony.slots, &mut self.bass);
            }
            1 => self.melody_part(cx, plan),
            2 => self.form_part(cx, plan),
            3 => self.choices_part(cx, bass_bars),
            _ => self.finish_part(cx),
        }
    }

    fn melody_part(&mut self, cx: &Cx, plan: &Plan) {
        let spec = cx.spec;
        self.depth_made = false;
        if let Some(dev) = plan.development.as_ref() {
            let (out, depth) = melody::develop_melody(cx, &plan.sections, dev, &mut self.melody, &mut self.a_notes, &mut self.section_notes);
            self.melody_out = out;
            self.depth = depth;
            self.depth_made = true;
        } else {
            let over = Over { slots: &self.harmony.slots, cycle_steps: self.harmony.cycle_steps, events: &self.harmony.events };
            self.melody_out =
                melody::gen_melody(cx, layer_bars(cx, Layer::Melody), spec.layer_seed(Layer::Melody), &over, None, &mut self.melody);
        }
        // Read here, from the whole tune before form, rests and gaps touch it.
        self.chord_shift = self.register_given.take().map_or_else(|| self.chords_octave(cx), Self::held_octave);
    }

    /// The loop's tune made again as another tune's (a long
    /// piece's second theme or its own answered): `cx`'s spec is the loop's
    /// with the tune to hold (`Spec::tune`, the request's theme machinery),
    /// so the notes are drawn exactly as the loop's own
    /// were, over the same chords, around the other figure. Into `out`;
    /// nothing of the loop moves (the working lists apart).
    pub fn second_melody(&mut self, cx: &Cx, plan: &Plan, out: &mut Melody) {
        if let Some(dev) = plan.development.as_ref() {
            melody::develop_melody(cx, &plan.sections, dev, out, &mut self.a_notes, &mut self.section_notes);
        } else {
            let over = Over { slots: &self.harmony.slots, cycle_steps: self.harmony.cycle_steps, events: &self.harmony.events };
            melody::gen_melody(cx, layer_bars(cx, Layer::Melody), cx.spec.layer_seed(Layer::Melody), &over, None, out);
        }
    }

    /// A second tune finished as the loop's own is (`finish_part`): held
    /// out of the bars the loop's own tune is held out of (its entry, a
    /// gap), spelled over the chords, its slides, its ornaments and its
    /// harmony line.
    pub fn second_finish(&self, cx: &Cx, out: &mut Melody) {
        let spb = cx.spb;
        let mut bars = [(false, false); MAX_BARS];
        for e in self.melody.iter() {
            if let Some(b) = bars.get_mut(js::index(js::floor(e.step / spb))) {
                *b = (true, b.1 || e.vel != 0.0);
            }
        }
        let gaps = &self.gaps;
        for e in out.iter_mut() {
            let held = bars.get(js::index(js::floor(e.step / spb))).is_some_and(|b| b.0 && !b.1);
            if held || gaps.iter().any(|g| e.step >= g.start && e.step < g.start + g.len) {
                e.vel = 0.0;
            }
        }
        if self.harmony.slots.iter().any(|s| s.steps.is_some()) {
            Self::spell_tune(&self.harmony, cx, out);
        }
        // The chords' octave was read against the loop's own tune:
        // a second tune whose centre sits within five semitones
        // of the chords' moves an octave away from them, where it has room.
        let centre = |sum: f64, n: usize| (n > 0).then(|| sum / js::num(n));
        let chords = centre(self.chords.iter().flat_map(|e| e.notes.iter()).map(|&n| f64::from(n)).sum(), self.chords.iter().map(|e| e.notes.len()).sum());
        let tune = centre(out.iter().map(|e| e.midi).sum(), out.len());
        if let (Some(c), Some(t), None) = (chords, tune, cx.choir) {
            let (lo, hi) = out.iter().fold((f64::INFINITY, f64::NEG_INFINITY), |(lo, hi), e| (js::min(lo, e.midi), js::max(hi, e.midi)));
            let by = if t >= c { 12.0 } else { -12.0 };
            if js::abs(t - c) < 5.0 && lo + by >= 55.0 && hi + by <= 95.0 {
                out.iter_mut().for_each(|e| e.midi += by);
            }
        }
        // As loud as the loop's own tune: its notes' mean velocity the
        // loop's tune's (a quieter second theme sat a role that should
        // rise 2 LU under the theme before it, as measured).
        let level = |m: &Melody| centre(m.iter().filter(|e| e.vel != 0.0).map(|e| e.vel).sum(), m.iter().filter(|e| e.vel != 0.0).count());
        if let (Some(own), Some(other)) = (level(&self.melody), level(out)) {
            let by = js::clamp(own / other, 0.5, 2.0);
            for e in out.iter_mut() {
                e.vel = js::min(1.0, e.vel * by);
                e.vel0 = e.vel;
            }
        }
        // No clash added: a note that starts a semitone over a tone of the
        // chord sounding under it takes that tone (where the tune and the
        // chords turn together, on the loop's own cycle).
        let together = |l: Layer| cx.spec.cycles.of(l as usize).is_none_or(|c| c == 0.0 || c == cx.spec.bars * spb);
        if together(Layer::Melody) && together(Layer::Chords) {
            for e in out.iter_mut().filter(|e| e.vel != 0.0) {
                let over = |c: &ChordEvent| c.vel != 0.0 && c.step <= e.step && e.step < c.step + c.dur && c.notes.iter().any(|&n| ((e.midi - f64::from(n)) % 12.0 + 12.0) % 12.0 == 1.0);
                if self.chords.iter().any(over) {
                    e.midi -= 1.0;
                }
            }
        }
        let cycle = cx.spec.cycles.of(Layer::Melody as usize).filter(|&c| c != 0.0).unwrap_or(cx.spec.bars * spb);
        Self::annotate_prev(cx, cycle, out);
        if cx.choir.is_none() {
            Self::ornament(cx, out);
            Self::harmonize(cx, out);
        }
    }

    /// The chords' octave the progression and the tune ask for, without
    /// building the rest of the loop: the harmony of `plan` and the melody
    /// over it. `Generator` uses it on today's chord
    /// lengths, for a loop with held chords.
    pub fn register_of(&mut self, cx: &Cx, plan: &Plan) -> f64 {
        self.harmony = plan.harmony;
        self.register_given = None;
        self.melody_part(cx, plan);
        self.chord_shift
    }

    fn form_part(&mut self, cx: &Cx, plan: &Plan) {
        let spb = cx.spb;
        self.drums_out = layers::gen_drums(cx, layer_bars(cx, Layer::Drums), &mut self.drums);
        self.texture_kind =
            layers::gen_texture(cx, layer_bars(cx, Layer::Texture), &self.harmony.slots, self.harmony.cycle_steps, &mut self.texture).into();
        self.chords.clear();
        for e in self.harmony.events.iter() {
            self.chords.push(ChordEvent { vel0: e.vel, alias: true, ..*e });
        }
        self.form = plan.form;
        self.gaps = plan.gaps;
        self.quiet.clear();
        if self.form.is_some() {
            if let (Some(dev), Some(form)) = (plan.development.as_ref(), self.form.as_mut()) {
                let sched = &mut form[Layer::Melody as usize];
                let n = sched.len().max(1);
                for s in dev.sections.iter().filter(|s| s.role == 'B') {
                    let mut bar = s.at;
                    while bar < s.at + s.bars {
                        if let Some(x) = sched.get_mut(js::index(bar) % n) {
                            *x = true;
                        }
                        bar += 1.0;
                    }
                }
            }
            for layer in LAYERS {
                self.apply_form(layer, spb);
            }
            let max_rest = js::max(1.0, js::round(1.0 + cx.c.airy.unwrap_or(0.25) * 2.0));
            let counts = self.limit_silence(cx, max_rest);
            for (bar, &n) in counts.iter().enumerate() {
                if n == 0.0 {
                    self.quiet.push(bar);
                }
            }
        }
        if !self.gaps.is_empty() {
            let gaps = self.gaps;
            let in_gap = |step: f64| gaps.iter().any(|g| step >= g.start && step < g.start + g.len);
            for e in self.drums.iter_mut().filter(|e| in_gap(e.step)) {
                e.vel = 0.0;
            }
            for e in self.bass.iter_mut().filter(|e| in_gap(e.step)) {
                e.vel = 0.0;
            }
            for e in self.chords.iter_mut().filter(|e| in_gap(e.step)) {
                e.vel = 0.0;
                e.alias = false;
            }
            for e in self.melody.iter_mut().filter(|e| in_gap(e.step)) {
                e.vel = 0.0;
            }
            for e in self.texture.iter_mut().filter(|e| in_gap(e.step)) {
                e.vel = 0.0;
            }
        }
    }

    fn choices_part(&mut self, cx: &Cx, bass_bars: f64) {
        let spb = cx.spb;
        self.draw_choices(cx);

        self.pedal = None;
        if self.choice("pedalBass") == Some("on") {
            let out = layers::pedal_bass(cx, bass_bars, &self.bass, self.bass_out.voice.get(), &mut self.pedal_notes);
            let mut on = [false; 4 * MAX_BARS];
            for e in self.bass.iter().filter(|e| e.vel != 0.0) {
                if let Some(x) = on.get_mut(js::index(js::floor(e.step / spb))) {
                    *x = true;
                }
            }
            let n0 = js::num(self.bass.len());
            let gaps = self.gaps;
            self.bass = self.pedal_notes;
            for e in self.bass.iter_mut() {
                let bar_on = on.get(js::index(js::floor(e.step / spb))).copied().unwrap_or(false);
                let in_gap = gaps.iter().any(|g| e.step >= g.start && e.step < g.start + g.len);
                if !bar_on || in_gap {
                    e.vel = 0.0;
                }
            }
            self.pedal = Some((out, n0));
            // swellBass was drawn on the bass the pedal replaced: a pedal of
            // short notes has none that rises.
            if !self.bass_rises(cx)
                && let Some(x) = CHOICES.iter().position(|c| c.id == "swellBass").and_then(|i| self.choices.get_mut(i))
            {
                *x = "today".into();
            }
        }
        self.kit_choices(cx);
    }

    /// Batch 6's kits (`kit`), where the loop drew them:
    /// the kit rewritten once the choices are drawn and the pedal made, on
    /// today's kit, so every draw before is as it was. A hit written where the kit is
    /// silent (its entry's bars, a gap) is silent, as the loop's own are.
    fn kit_choices(&mut self, cx: &Cx) {
        let triplet = self.choice("tripletKit") == Some("on");
        let dotted = match self.choice("dottedPulse") {
            Some("pulse") => Some(kit::Dotted::Pulse),
            Some("kick332") => Some(kit::Dotted::Kick332),
            _ => None,
        };
        if !triplet && dotted.is_none() {
            return;
        }
        let spb = cx.spb;
        let total = layer_bars(cx, Layer::Drums) * spb;
        let form = self.form;
        let gaps = self.gaps;
        let sounds = |step: f64| {
            let on = form.as_ref().is_none_or(|f| {
                let sched = &f[Layer::Drums as usize];
                sched.is_empty() || sched.get(js::index(js::floor(step / spb)) % sched.len()).copied().unwrap_or(false)
            });
            on && !gaps.iter().any(|g| step >= g.start && step < g.start + g.len)
        };
        let own = self.drums.len();
        if triplet {
            kit::triplet_kit(&mut self.drums, total, cx.spec.swing, cx.spec.seed, sounds);
        } else if let Some(which) = dotted {
            let bass = &self.bass;
            let cycle = layer_bars(cx, Layer::Bass) * spb;
            let bass_in = |from: f64, to: f64| {
                let (a, b) = (from % cycle, (from % cycle) + (to - from));
                bass.iter().any(|e| e.vel != 0.0 && e.step >= a && e.step < b)
            };
            kit::dotted_pulse(&mut self.drums, which, total, cx.spec.seed, self.drums_out.kit == "hand", (data::DOTTEDPULSE.pulse, data::DOTTEDPULSE.low), sounds, bass_in);
        }
        self.drums_out.written = if self.drums.len() > own { own } else { 0 };
    }

    fn finish_part(&mut self, cx: &Cx) {
        let spec = cx.spec;
        let spb = cx.spb;
        if self.chord_shift != 0.0 {
            self.shift_chords(self.chord_shift);
        }
        // openFifths: the chords layer opened where the
        // chords' octave put it, the harmony as it was.
        if self.choice("openFifths") == Some("on") {
            open::open_chords(&self.harmony, spec, &mut self.chords);
        }
        if self.harmony.slots.iter().any(|s| s.steps.is_some()) {
            self.spell_over(cx);
        }
        self.colors.clear();
        if self.choice("colorTone") == Some("on") {
            color::colors(&self.harmony.slots, &self.chords, spec, self.chord_shift, &mut self.colors);
        }

        let cycle = spec.cycles.of(Layer::Melody as usize).filter(|&c| c != 0.0).unwrap_or(spec.bars * spb);
        Self::annotate_prev(cx, cycle, &mut self.melody);

        let beat = if cx.metre == Metre::SixEight { 6.0 } else { 4.0 };
        for (i, e) in self.chords.iter_mut().enumerate() {
            if e.voice == "nylon" {
                let strum = if (e.step % spb) % beat == 0.0 { "down" } else { "up" };
                e.strum = Some(strum);
                if e.alias
                    && let Some(h) = self.harmony.events.get_mut(i)
                {
                    h.strum = Some(strum);
                }
            }
        }

        if cx.choir.is_none() {
            Self::ornament(cx, &mut self.melody);
            Self::harmonize(cx, &mut self.melody);
        } else {
            for e in self.texture.iter_mut() {
                if e.vel != 0.0 {
                    e.vel *= 0.4;
                }
            }
        }
    }

    /// Move every chord, in the harmony and in the layer, by `shift`
    /// semitones (`lower`): whole octaves move every note; less than an
    /// octave down, each chord's notes go by its slot's chord (`line`), so
    /// an arpeggio moves as its chord does.
    pub fn shift_chords(&mut self, shift: f64) {
        let h = &mut self.harmony;
        for i in 0..h.events.len() {
            let Some(step) = h.events.get(i).map(|e| e.step) else { break };
            let over = h.slot_at(step).notes;
            if let Some(e) = h.events.get_mut(i) {
                lower(&mut e.notes, &over, shift);
            }
        }
        for e in self.chords.iter_mut() {
            lower(&mut e.notes, &h.slot_at(e.step).notes, shift);
        }
    }

    fn apply_form(&mut self, layer: Layer, spb: f64) {
        let Some(form) = self.form.as_ref() else { return };
        let sched = &form[layer as usize];
        // A layer re-rolled has no schedule and plays throughout
        // (`applyForm(events, null)`).
        if sched.is_empty() {
            return;
        }
        let n = sched.len().max(1);
        let off = |step: f64| !sched.get(js::index(js::floor(step / spb)) % n).copied().unwrap_or(false);
        match layer {
            Layer::Drums => self.drums.iter_mut().filter(|e| off(e.step)).for_each(|e| e.vel = 0.0),
            Layer::Bass => self.bass.iter_mut().filter(|e| off(e.step)).for_each(|e| e.vel = 0.0),
            Layer::Chords => self.chords.iter_mut().filter(|e| off(e.step)).for_each(|e| {
                e.vel = 0.0;
                e.alias = false;
            }),
            Layer::Melody => self.melody.iter_mut().filter(|e| off(e.step)).for_each(|e| e.vel = 0.0),
            Layer::Texture => self.texture.iter_mut().filter(|e| off(e.step)).for_each(|e| e.vel = 0.0),
        }
    }

    /// Each layer's (step, sounding, sounding as generated), in a callback.
    fn each(&self, layer: Layer, mut f: impl FnMut(f64, bool, bool)) {
        match layer {
            Layer::Drums => self.drums.iter().for_each(|e| f(e.step, e.vel != 0.0, e.vel0 > 0.0)),
            Layer::Bass => self.bass.iter().for_each(|e| f(e.step, e.vel != 0.0, e.vel0 > 0.0)),
            Layer::Chords => self.chords.iter().for_each(|e| f(e.step, e.vel != 0.0, e.vel0 > 0.0)),
            Layer::Melody => self.melody.iter().for_each(|e| f(e.step, e.vel != 0.0, e.vel0 > 0.0)),
            Layer::Texture => self.texture.iter().for_each(|e| f(e.step, e.vel != 0.0, e.vel0 > 0.0)),
        }
    }

    fn audible_per_bar(&self, cx: &Cx, bars: usize) -> [f64; MAX_BARS] {
        let spb = cx.spb;
        let mut counts = [0.0; MAX_BARS];
        for layer in LAYERS {
            let cb = js::index(plan::local_bars(cx.spec, layer)).clamp(1, 4 * MAX_BARS);
            let mut per = [0.0; 4 * MAX_BARS];
            self.each(layer, |step, sounding, _| {
                if sounding && let Some(x) = per.get_mut(js::index(js::floor(step / spb)) % cb) {
                    *x += 1.0;
                }
            });
            for (b, c) in counts.iter_mut().enumerate().take(bars) {
                *c += per[b % cb];
            }
        }
        counts
    }

    fn limit_silence(&mut self, cx: &Cx, max_rest: f64) -> List<f64, MAX_BARS> {
        let spb = cx.spb;
        let bars = js::index(cx.spec.bars).min(MAX_BARS);
        let mut counts = self.audible_per_bar(cx, bars);
        let mut run = 0.0;
        for bar in 0..bars {
            if counts[bar] > 0.0 {
                run = 0.0;
                continue;
            }
            run += 1.0;
            if run <= max_rest {
                continue;
            }
            let mut repaired = false;
            for layer in [Layer::Chords, Layer::Bass, Layer::Texture, Layer::Melody, Layer::Drums] {
                let cb = js::index(plan::local_bars(cx.spec, layer)).max(1);
                let local = bar % cb;
                let in_bar = |step: f64| js::index(js::floor(step / spb)) % cb == local;
                let mut any = false;
                self.each(layer, |step, _, raw| any |= raw && in_bar(step));
                if !any {
                    continue;
                }
                match layer {
                    Layer::Drums => self.drums.iter_mut().filter(|e| in_bar(e.step)).for_each(|e| e.vel = e.vel0),
                    Layer::Bass => self.bass.iter_mut().filter(|e| in_bar(e.step)).for_each(|e| e.vel = e.vel0),
                    Layer::Chords => self.chords.iter_mut().filter(|e| in_bar(e.step)).for_each(|e| {
                        e.vel = e.vel0;
                        e.alias = false;
                    }),
                    Layer::Melody => self.melody.iter_mut().filter(|e| in_bar(e.step)).for_each(|e| e.vel = e.vel0),
                    Layer::Texture => self.texture.iter_mut().filter(|e| in_bar(e.step)).for_each(|e| e.vel = e.vel0),
                }
                if let Some(form) = self.form.as_mut()
                    && let Some(x) = form[layer as usize].get_mut(local)
                {
                    *x = true;
                }
                repaired = true;
                break;
            }
            if !repaired {
                continue;
            }
            counts = self.audible_per_bar(cx, bars);
            run = 0.0;
        }
        let mut out = List::new();
        for &c in &counts[..bars] {
            out.push(c);
        }
        out
    }

    /// The loop's option for the choice `id` (`render(spec).choices[id]`).
    #[must_use]
    pub fn choice(&self, id: &str) -> Option<&'static str> {
        CHOICES.iter().position(|c| c.id == id).and_then(|i| self.choices.get(i).map(|w| w.get()))
    }

    /// Force the choice `id` to the option `option` in every loop made from
    /// now on, whatever it drew and whether or not the loop is eligible for
    /// it: a clip's lever (`dlrender --force lateFloor=on`),
    /// at the end of `drawChoices`.
    /// `option` `None` lifts the force. An error naming what is wrong, in
    /// plain ASCII, if the choice or the option does not exist. The sketch
    /// build only.
    ///
    /// # Errors
    /// The choice or the option is not in the data.
    #[cfg(feature = "sketch")]
    pub fn force(&mut self, id: &str, option: Option<&str>) -> Result<(), &'static str> {
        let Some(i) = CHOICES.iter().position(|c| c.id == id) else { return crate::levers::force(id, option) };
        let Some(name) = option else {
            self.forced[i] = NOT_FORCED;
            return Ok(());
        };
        let o = CHOICES[i].options.iter().position(|o| o.0 == name).ok_or("no such option")?;
        self.forced[i] = u8::try_from(o + 1).map_err(|_| "no such option")?;
        Ok(())
    }

    /// `drawChoices(spec.seed, ctx, vibes, CHOICES, spec.pins)`.
    fn draw_choices(&mut self, cx: &Cx) {
        let spec = cx.spec;
        let v = spec.vibes.as_ref();
        self.choices.clear();
        for c in CHOICES {
            self.choices.push(c.options.first().map_or("", |o| o.0).into());
        }
        if CHOICES.is_empty() {
            return;
        }
        // The choices drawn alone (`alone`), each on a
        // stream of its own, before the list so it knows how many there are;
        // in their order, as dottedPulse's eligibility reads tripletKit's.
        // No choice in the list reads one of them.
        let mut alone = 0;
        // A choice that joined after the loop's version is never drawn, nor
        // counted against its changes.
        let there = |c: &data::Choice| data::there(data::CODE_CHOICES, c.id, spec.version);
        for (i, c) in CHOICES.iter().enumerate() {
            let Some(share) = c.alone else { continue };
            if !there(c) || !self.eligible(cx, c.id) {
                continue;
            }
            #[allow(clippy::cast_possible_truncation)] // a choice's place, under CHOICES_MAX
            let mut r = Rng::new(js::salted(spec.seed, ALONE_SALT + i as u32, 1));
            let leaned = share * lean_of(c.vibes, v);
            if r.f() * (1.0 - share + leaned) < leaned {
                let pick = if c.own_stream { self.own_option(cx, i) } else { c.options.get(1).map_or("", |o| o.0) };
                if let Some(x) = self.choices.get_mut(i) {
                    *x = pick.into();
                }
                alone += 1;
            }
        }
        let mut r = Rng::new(js::salted(spec.seed, 0x4348_4f49, 1));
        // How many changes the loop gets, less those batch 6's own draws
        // give it (Mikey 2026-11-17): the choices drawn
        // alone and the four settings drawn outside the list. The list fills
        // only what they leave, so most loops still get one or two.
        let count = r.weighted(data::CHANGE_COUNTS).unwrap_or(0.0) - js::num(alone) - js::num(self.settings_changes(cx));
        let mut pool: List<(usize, f64), CHOICES_MAX> = List::new();
        for (i, c) in CHOICES.iter().enumerate() {
            if c.alone.is_none() && there(c) && self.eligible(cx, c.id) {
                pool.push((i, c.weight.unwrap_or(1.0) * lean_of(c.vibes, v)));
            }
        }
        let mut k = 0.0;
        while k < count && !pool.is_empty() {
            let Some(i) = r.weighted(&pool) else { break };
            pool.retain(|x| x.0 != i);
            let c = &CHOICES[i];
            let others = options_at(c, spec.version);
            let pick = if c.own_stream {
                self.own_option(cx, i)
            } else if others.len() == 1 {
                others[0].0
            } else {
                let mut leaned: List<(&'static str, f64), 8> = List::new();
                for &(o, w) in others.iter() {
                    leaned.push((o, w * lean_of(data::table_named(c.option_vibes, o), v)));
                }
                r.weighted(&leaned).unwrap_or("")
            };
            if let Some(x) = self.choices.get_mut(i) {
                *x = pick.into();
            }
            k += 1.0;
        }
        // The request's pins, laid over the draws once they
        // are all made: today's option always, another where the loop is
        // eligible for it, and today's where it is not (a loop not eligible
        // for the choice drew today's already; one that may play the choice
        // but not this option, padSweep's fast with no kit, plays today's
        // rather than what it drew).
        for (i, c) in CHOICES.iter().enumerate() {
            let Some(o) = spec.pins.choice(i) else { continue };
            let Some(&(name, _)) = c.options.get(o) else { continue };
            let allowed = o == 0 || self.eligible(cx, c.id) && self.option_eligible(c.id, name);
            if let Some(x) = self.choices.get_mut(i) {
                *x = if allowed { name } else { c.options.first().map_or("", |t| t.0) }.into();
            }
        }
        #[cfg(feature = "sketch")]
        for (i, c) in CHOICES.iter().enumerate() {
            let forced = self.forced.get(i).copied().unwrap_or(NOT_FORCED);
            let option = usize::from(forced).checked_sub(1).and_then(|o| c.options.get(o));
            if let (Some(o), Some(x)) = (option, self.choices.get_mut(i)) {
                *x = o.0.into();
            }
        }
    }

    /// How many of the four settings drawn outside the list of choices the
    /// loop plays: tuningOffset, planingSevenths, lowBell
    /// (dropSpotlight with it, a kind of its bell) and twang, each as load
    /// draws it, from the loop as it stands before its choices. twang's kit
    /// is the kit before the choices add to it (tripletKit, dottedPulse), so
    /// in a loop they make busy it is counted where load then refuses it.
    fn settings_changes(&self, cx: &Cx) -> usize {
        let spec = cx.spec;
        let (v, p, version) = (spec.vibes.as_ref(), &spec.pins, spec.version);
        let chord = self.plays_chord();
        // A setting that joined after the loop's version draws nothing
        // (`data::drawn_at`), so it isn't counted; a new one is counted here.
        [
            super::choices::tuning_of(spec.seed, v, p, version) != 0.0,
            cx.planing,
            super::choices::low_bell_of(spec.seed, chord, v, p, version) != 0,
            super::choices::twang_of(spec.seed, chord && self.soft_kit(cx), v, p, version) != 0,
            #[cfg(feature = "dummy")]
            super::choices::dummy_of(spec.seed, p, version),
        ]
        .iter()
        .filter(|&&b| b)
        .count()
    }

    /// Whether the loop plays a chord: one with a note, heard.
    #[must_use]
    pub fn plays_chord(&self) -> bool {
        self.chords.iter().any(|e| e.vel != 0.0 && !e.notes.is_empty())
    }

    /// Whether the kit is no busier than twang's soft one:
    /// its hits a second over the kit's own cycle, `[setting twang] kitMost`
    /// or fewer (no kit at all among them).
    #[must_use]
    pub fn soft_kit(&self, cx: &Cx) -> bool {
        let spec = cx.spec;
        let step = 60.0 / spec.bpm / 4.0;
        let total = spec.bars * cx.spb;
        let cycle = spec.cycles.of(Layer::Drums as usize).filter(|&c| c > 0.0).unwrap_or(total);
        let hits = self.drums.iter().filter(|e| e.vel != 0.0).count();
        js::num(hits) <= data::TWANG.kit_most * cycle * step + 1e-9
    }

    /// The option choice number `i` plays once picked, for a choice whose
    /// option is drawn on a stream of its own (`ownStream`):
    /// one draw on the loop's seed salted by the choice's place, among the
    /// options other than today's that the loop may play
    /// (`option_eligible`), each leaned by its vibes. The choices' own
    /// stream is left as a choice with one option leaves it, so adding
    /// options to a choice moves no other choice's draw.
    fn own_option(&self, cx: &Cx, i: usize) -> &'static str {
        let c = &CHOICES[i];
        let v = cx.spec.vibes.as_ref();
        let others = options_at(c, cx.spec.version);
        let mut leaned: List<(&'static str, f64), 8> = List::new();
        for &(o, w) in others.iter().filter(|&&(o, _)| self.option_eligible(c.id, o)) {
            leaned.push((o, w * lean_of(data::table_named(c.option_vibes, o), v)));
        }
        #[allow(clippy::cast_possible_truncation)] // a choice's place, under CHOICES_MAX
        let mut r = Rng::new(js::salted(cx.spec.seed, OWN_OPTION_SALT + i as u32, 1));
        r.weighted(&leaned).or_else(|| others.first().map(|o| o.0)).unwrap_or("")
    }

    /// Whether a loop may play option `option` of choice `id`, beside the
    /// choice's own test (`eligible`): wideSweep's fast swing only on a loop
    /// with a kit. Every other option, wherever its choice
    /// may go.
    fn option_eligible(&self, id: &str, option: &str) -> bool {
        match (id, option) {
            ("padSweep", "fast") => self.drums.iter().any(|e| e.vel != 0.0),
            // A 3-3-2 kick only where the kit has a kick to write it with.
            ("dottedPulse", "kick332") => self.drums.iter().any(|e| e.vel != 0.0 && kit::is_kick(e.inst.get())),
            _ => true,
        }
    }

    /// A choice's eligibility test (`ELIGIBLE` in `js/choices.js`).
    fn eligible(&self, cx: &Cx, id: &str) -> bool {
        let plays_chords = self.chords.iter().any(|e| e.vel != 0.0 && !e.notes.is_empty());
        let has_kick = self.drums.iter().any(|e| e.vel != 0.0 && (e.inst == "kick" || e.inst == "softkick"));
        let has_bass = self.bass.iter().any(|e| e.vel != 0.0);
        let has_drums = self.drums.iter().any(|e| e.vel != 0.0);
        match id {
            "glass" => self.chords.iter().any(|e| {
                e.vel != 0.0 && {
                    let mut distinct = 0;
                    for (i, n) in e.notes.iter().enumerate() {
                        if !e.notes[..i].contains(n) {
                            distinct += 1;
                        }
                    }
                    distinct >= 2
                }
            }),
            "dubStab" => plays_chords && has_drums && self.notes_per_second(cx) >= 7.0,
            // padWow and widePad: any loop that plays a chord
            // .
            "organ" | "padWow" | "widePad" => plays_chords,
            // colorTone: a chord that can take a color.
            "colorTone" => color::colorable(&self.harmony.slots, &self.chords, cx.spec),
            // openFifths: any loop that plays a chord, but not over
            // colorTone's colors (drawn first), which bring a third back.
            "openFifths" => plays_chords && self.choice("colorTone") != Some("on"),
            // swellBass: a loop with a bass note that would rise, by the
            // rule the player plays by (its voice, no chug, its seconds).
            "swellBass" => self.bass_rises(cx),
            // breathTempo: any loop but one whose kit drives with a steady
            // kick, which a leaning tempo would pull about.
            "breathTempo" => !self.steady_kick(cx),
            "wash" | "arc" => true,
            // tripletKit: any loop with a kit, but in 6/8,
            // whose beat's thirds are the eighths it already plays.
            "tripletKit" => has_drums && cx.metre != Metre::SixEight,
            // dottedPulse: a kit in a bar of 16 steps (4/4,
            // where the sketch was heard), not one in threes (tripletKit is
            // drawn first).
            "dottedPulse" => has_drums && cx.spb == 16.0 && cx.metre != Metre::SixEight && self.choice("tripletKit") != Some("on"),
            "tunedKick" => has_kick,
            "subDuck" => has_kick && has_bass,
            "lateFloor" => {
                let step = 60.0 / cx.spec.bpm / 4.0;
                let first = |s: f64| s * step < data::LATEFLOOR.first;
                (has_drums || has_bass)
                    && (self.chords.iter().any(|e| e.vel != 0.0 && first(e.step))
                        || self.melody.iter().any(|e| e.vel != 0.0 && first(e.step))
                        || self.texture.iter().any(|e| e.vel != 0.0 && first(e.step)))
            }
            "floorDrop" => cx.spec.bars >= 4.0 && (has_drums || has_bass),
            "pedalBass" => PEDAL.styles.contains(&self.bass_out.style.get()) && has_bass,
            "padSweep" => self.chords.iter().any(|e| e.vel != 0.0 && PADSWEEP.sustained.contains(&e.voice.get())),
            #[cfg(feature = "dummy")] "dummyAlone" => true,
            _ => false,
        }
    }

    /// Whether a bass note that sounds would rise in a loop that plays
    /// swellBass (`layers::bass_rise`): with none, the choice changes nothing.
    fn bass_rises(&self, cx: &Cx) -> bool {
        let step = 60.0 / cx.spec.bpm / 4.0;
        self.bass.iter().any(|e| e.vel != 0.0 && layers::bass_rise(e.voice.get(), e.dur * step, e.chug) > 0.0)
    }

    /// Whether the kit drives with a steady kick: a kick on `[setting
    /// breathtempo] steadyKick` of the beats or more, over the bars of the
    /// kit's own cycle in which it plays (a bar the form leaves out is no
    /// beat missed). A roll's hits are not on a beat.
    fn steady_kick(&self, cx: &Cx) -> bool {
        let spec = cx.spec;
        let beat = if cx.metre == Metre::SixEight { 6.0 } else { 4.0 };
        let cycle = spec.cycles.of(Layer::Drums as usize).filter(|&c| c > 0.0).unwrap_or(spec.bars * cx.spb);
        let hits = || self.drums.iter().filter(|e| e.vel != 0.0);
        let (mut beats, mut kicks) = (0.0, 0.0);
        let mut bar = 0.0;
        while bar < cycle {
            let end = js::min(bar + cx.spb, cycle);
            if hits().any(|e| e.step >= bar && e.step < end) {
                let mut at = bar;
                while at < end {
                    beats += 1.0;
                    if hits().any(|e| e.step == at && !e.roll && kit::is_kick(e.inst.get())) {
                        kicks += 1.0;
                    }
                    at += beat;
                }
            }
            bar += cx.spb;
        }
        beats > 0.0 && kicks >= data::BREATHTEMPO.steady_kick * beats
    }

    /// `notesPerSecond(spec, tracks)`: how many notes a second the loop
    /// plays, every layer, as heard.
    #[must_use]
    pub fn notes_per_second(&self, cx: &Cx) -> f64 {
        let seconds = cx.spec.bars * cx.spb * (60.0 / cx.spec.bpm / 4.0);
        let mut n = 0.0;
        for layer in LAYERS {
            self.each(layer, |_, sounding, _| {
                if sounding {
                    n += 1.0;
                }
            });
        }
        n / seconds
    }

    /// The progression's pooled notes and the whole tune (spelled over its
    /// chords) the chords' octave is read from: the tune's centre, the
    /// chords', and the chords' lowest and highest notes. `None` where
    /// either has no notes.
    fn centres(&self, cx: &Cx) -> Option<[f64; 4]> {
        let mut sum = 0.0;
        let mut n = 0usize;
        let (mut lowest, mut highest) = (f64::INFINITY, f64::NEG_INFINITY);
        for sl in self.harmony.slots.iter() {
            for &x in sl.notes.iter() {
                let x = f64::from(x);
                sum += x;
                n += 1;
                lowest = js::min(lowest, x);
                highest = js::max(highest, x);
            }
        }
        let mut msum = 0.0;
        let mut mn = 0usize;
        for e in self.melody.iter().filter(|e| e.vel != 0.0) {
            msum += self.spelled_midi(cx, e.midi, e.step);
            mn += 1;
        }
        (n > 0 && mn > 0).then(|| [msum / js::num(mn), sum / js::num(n), lowest, highest])
    }

    /// A loop with held chords takes the octave read on today's lengths
    /// (`by`): whole octaves, or none, as they are. Less
    /// than an octave down is read there for a tune that
    /// may sit a few semitones from the loop's own, so it goes `HELD` deeper,
    /// never past an octave: still read only on today's lengths, so nothing
    /// the chords' lengths follow (a tempo, a pin) can move it.
    fn held_octave(by: f64) -> f64 {
        if whole_octaves(by) { by } else { js::max(-12.0, by - HELD) }
    }

    /// `chordsOctave(harmony, melodyEvents, spec, choir)`: how many
    /// semitones the chords move, from the progression's voicing and the
    /// whole tune (spelled over its chords), not from what sounds.
    fn chords_octave(&self, cx: &Cx) -> f64 {
        let Some([melody_centre, chord_centre, lowest, highest]) = self.centres(cx) else { return 0.0 };
        let room = |sh: f64| lowest + sh >= 33.0 && highest + sh <= 96.0;
        let gap = |sh: f64| js::abs(melody_centre - (chord_centre + sh));
        let mut shift = 0.0;
        if cx.choir.is_some() {
            for sh in [-12.0, 12.0, -24.0] {
                if room(sh) && gap(sh) < gap(shift) {
                    shift = sh;
                }
            }
        } else if gap(0.0) < 5.0 {
            let down: List<f64, 2> = [-12.0, -24.0].into_iter().filter(|&sh| room(sh)).fold(List::new(), |mut l, x| {
                l.push(x);
                l
            });
            shift = if let Some(&sh) = down.iter().find(|&&sh| gap(sh) >= 5.0) {
                sh
            } else if down.len() == 2 && gap(down[1]) > gap(down[0]) {
                down[1]
            } else {
                down.first().copied().unwrap_or(0.0)
            };
            // A whole octave down from a centre already
            // under the tune's leaves the chords more than an octave under
            // it (Mikey's blind album preferred them nearer). They go down
            // only as far as a fifth under the tune (`NEAR`), their top
            // notes an octave down (`lower`): the same chords, another
            // inversion. Room holds, as the whole octave had it (nothing
            // goes lower than it would have).
            let under = melody_centre - chord_centre;
            if shift == -12.0 && under > 0.0 {
                shift = under - NEAR;
            }
        }
        shift
    }

    /// `spelledMidi`: the pitch `spellOver` gives a note.
    fn spelled_midi(&self, cx: &Cx, midi: f64, step: f64) -> f64 {
        let slot = self.harmony.slot_at(step);
        let Some(st) = &slot.steps else { return midi };
        let scale = cx.spec.steps();
        let p = (((midi - cx.spec.root) % 12.0) + 12.0) % 12.0;
        match scale.iter().position(|&x| x == p) {
            Some(i) => midi + ((st[i] - scale[i] + 18.0) % 12.0) - 6.0,
            None if cx.planing => planing::snap(midi, cx.spec.root, slot),
            None => midi,
        }
    }

    /// `spellOver`, on the melody and then the bass; a planed loop's held
    /// textures too (`plane_texture`).
    fn spell_over(&mut self, cx: &Cx) {
        Self::spell_tune(&self.harmony, cx, &mut self.melody);
        for e in self.bass.iter_mut() {
            Self::respell(&self.harmony, cx, &mut e.midi, &mut e.steps, e.step, false);
        }
        if cx.planing {
            Self::plane_texture(&self.harmony, cx, &mut self.texture);
        }
    }

    /// A planed loop's pitched textures: a swell, a bell
    /// or a chime sounds its chord's own notes, and where it would ring on
    /// into a chord whose scale lacks one of them (planed chords move a step
    /// or a minor third, so most of a two-bar swell's second bar would rub)
    /// it ends where that chord comes in. One that fits the next chord rings
    /// on as it did.
    fn plane_texture(h: &plan::Harmony, cx: &Cx, texture: &mut Texture) {
        let pc = |x: f64| ((x % 12.0) + 12.0) % 12.0;
        let root = cx.spec.root;
        let cycle = h.cycle_steps;
        for e in texture.iter_mut().filter(|e| !e.notes.is_empty()) {
            let s = h.slot_at(e.step);
            let into = if cycle == 0.0 { e.step } else { ((e.step % cycle) + cycle) % cycle } - s.start_step;
            let mut at = e.step - into + s.length_steps;
            while s.length_steps > 0.0 && at < e.step + e.dur {
                let next = h.slot_at(at);
                let fits = next.steps.as_ref().is_some_and(|st| e.notes.iter().all(|&n| st.contains(&pc(f64::from(n) - root))));
                if !fits || next.length_steps <= 0.0 {
                    e.dur = at - e.step;
                    break;
                }
                at += next.length_steps;
            }
        }
    }

    /// `spellOver`'s respelling of one note over the chord at its step,
    /// along the mode's steps. Over a planed chord a note
    /// of the bass (`tune` false), and any outside the mode, goes to the
    /// nearest note of the chord's scale instead (`planing::snap`): the
    /// bass plays the planed roots, not the mode's degrees.
    fn respell(h: &plan::Harmony, cx: &Cx, midi: &mut f64, steps: &mut Option<List<f64, 7>>, step: f64, tune: bool) {
        let spec = cx.spec;
        let scale = spec.steps();
        let slot = h.slot_at(step);
        let Some(st) = &slot.steps else { return };
        if cx.planing && (!tune || !scale.contains(&((((*midi - spec.root) % 12.0) + 12.0) % 12.0))) {
            *midi = planing::snap(*midi, spec.root, slot);
            *steps = Some(*st);
            return;
        }
        let p = (((*midi - spec.root) % 12.0) + 12.0) % 12.0;
        if let Some(i) = scale.iter().position(|&x| x == p) {
            *midi += ((st[i] - scale[i] + 18.0) % 12.0) - 6.0;
        }
        *steps = Some(*st);
    }

    /// `spellOver`, on a tune.
    fn spell_tune(h: &plan::Harmony, cx: &Cx, m: &mut Melody) {
        for e in m.iter_mut() {
            Self::respell(h, cx, &mut e.midi, &mut e.steps, e.step, true);
        }
    }

    /// `annotatePrev`: the pitch each melody note slides from.
    fn annotate_prev(cx: &Cx, cycle: f64, m: &mut Melody) {
        let sd = 60.0 / cx.spec.bpm / 4.0;
        let mut order: List<usize, { melody::MELODY_MAX }> = List::new();
        for (i, e) in m.iter().enumerate() {
            if e.vel != 0.0 {
                order.push(i);
            }
        }
        order.sort_stable_by(|&a, &b| m[a].step < m[b].step);
        if order.len() < 2 {
            return;
        }
        let joined = |from_end: f64, to_start: f64| (to_start - from_end) * sd <= 0.12;
        for k in 1..order.len() {
            let (p, c) = (m[order[k - 1]], order[k]);
            if joined(p.step + p.dur, m[c].step) {
                m[c].prev = Some(p.midi);
            }
        }
        let (first, last) = (order[0], m[order[order.len() - 1]]);
        if cycle != 0.0 && joined(last.step + last.dur - cycle, m[first].step) {
            m[first].prev = Some(last.midi);
        }
    }

    /// `ornament`: cuts and turns.
    fn ornament(cx: &Cx, m: &mut Melody) {
        let Some(p) = cx.c.ornament.filter(|&p| p != 0.0) else { return };
        let spb = cx.spb;
        let beat = if cx.metre == Metre::SixEight { 6.0 } else { 4.0 };
        let sd = 60.0 / cx.spec.bpm / 4.0;
        let mut r = Rng::new(js::salted(cx.spec.layer_seed(Layer::Melody), 0x0a11_e7ed, 1));
        for e in m.iter_mut() {
            if e.vel == 0.0 || (e.step % spb) % beat != 0.0 {
                continue;
            }
            if e.dur < 2.0 || e.dur * sd < 0.15 {
                continue;
            }
            if !r.chance(p) {
                continue;
            }
            e.orn = Some(if e.dur >= 4.0 && r.chance(0.25) { "turn" } else { "cut" });
        }
    }

    /// `harmonize`: a line in thirds or sixths on the held notes.
    fn harmonize(cx: &Cx, m: &mut Melody) {
        let Some(p) = cx.c.harmonize.filter(|&p| p != 0.0) else { return };
        let mut r = Rng::new(js::salted(cx.spec.layer_seed(Layer::Melody), 0x7417_d5e5, 1));
        if !r.chance(p) {
            return;
        }
        let kind = r.weighted(&[("third", 2.0), ("sixth", 1.0)]).unwrap_or("third");
        // The last note of each phrase (the first of the latest, by step).
        let mut last: List<(f64, usize), { melody::MELODY_MAX }> = List::new();
        let mut sounding = 0;
        let mut held = 0;
        for (i, e) in m.iter().enumerate().filter(|(_, e)| e.vel != 0.0) {
            sounding += 1;
            if e.dur >= 6.0 {
                held += 1;
            }
            match last.iter_mut().find(|x| x.0 == e.phrase) {
                Some(x) => {
                    if e.step > m[x.1].step {
                        x.1 = i;
                    }
                }
                None => last.push((e.phrase, i)),
            }
        }
        let only_ends = held * 2 > sounding;
        let chosen = |i: usize, e: &melody::MelodyEvent| {
            e.vel != 0.0 && (last.iter().any(|x| x.1 == i) || (!only_ends && e.dur >= 6.0))
        };
        let size = m.iter().enumerate().filter(|(i, e)| chosen(*i, e)).count();
        if size >= sounding {
            return;
        }
        let marks: List<usize, { melody::MELODY_MAX }> =
            m.iter().enumerate().filter(|(i, e)| chosen(*i, e)).map(|(i, _)| i).fold(List::new(), |mut l, i| {
                l.push(i);
                l
            });
        for &i in marks.iter() {
            m[i].harm = Some(kind);
        }
    }

    // ------------------------------------------------- canonical texts

    /// `form`'s text: what render decides besides the layers' notes.
    pub fn write_form<S: Sink>(&self, w: &mut Writer<S>, cx: &Cx, plan: &Plan) {
        w.obj();
        w.key("cycles");
        write_cycles(w, cx);
        w.key("form");
        plan::write_form(w, self.form.as_ref());
        w.key("gaps");
        plan::write_gaps(w, &self.gaps);
        w.key("harmony");
        self.write_harmony(w, plan);
        w.key("silentBars");
        self.write_silent_bars(w);
        w.key("stepsPerBar");
        w.num(cx.spb);
        w.key("totalSteps");
        w.num(cx.spec.bars * cx.spb);
        w.end_obj();
    }

    /// The harmony's text (with a developing loop's sections).
    pub fn write_harmony<S: Sink>(&self, w: &mut Writer<S>, plan: &Plan) {
        plan::write_harmony(w, &self.harmony, plan.development.is_some().then_some(&plan.sections));
    }

    /// The bars where nothing plays (`silentBars`).
    pub fn write_silent_bars<S: Sink>(&self, w: &mut Writer<S>) {
        w.list();
        for &b in self.quiet.iter() {
            w.num(js::num(b));
        }
        w.end_list();
    }

    /// A layer's events' text.
    pub fn write_layer<S: Sink>(&self, w: &mut Writer<S>, layer: Layer) {
        w.list();
        match layer {
            Layer::Drums => self.drums.iter().for_each(|e| write_drum(w, e)),
            Layer::Bass => self.bass.iter().for_each(|e| write_bass(w, e)),
            Layer::Chords => self.chords.iter().for_each(|e| plan::write_chord(w, e, None)),
            Layer::Melody => self.melody.iter().for_each(|e| write_melody(w, e)),
            Layer::Texture => self.texture.iter().for_each(|e| write_texture(w, e)),
        }
        w.end_list();
    }

    /// `meta`'s text.
    pub fn write_meta<S: Sink>(&self, w: &mut Writer<S>, cx: &Cx, plan: &Plan) {
        w.obj();
        w.key("bassStyle");
        w.str(if self.pedal.is_some() { "pedal" } else { self.bass_out.style.get() });
        w.key("bassVoice");
        w.str(self.bass_out.voice.get());
        if let Some(ch) = cx.choir {
            w.key("choir");
            w.obj();
            w.key("keysDetune");
            w.num(ch.keys_detune);
            w.key("melodyDetune");
            w.num(ch.melody_detune);
            w.key("voice");
            w.str(ch.voice);
            w.end_obj();
        }
        if !self.colors.is_empty() {
            w.key("colors");
            w.list();
            for c in self.colors.iter() {
                w.obj();
                w.key("dur");
                w.num(c.dur);
                w.key("midi");
                w.num(f64::from(c.midi));
                w.key("step");
                w.num(c.step);
                w.end_obj();
            }
            w.end_list();
        }
        if let (Some(dev), true) = (plan.development.as_ref(), self.depth_made) {
            let depth = &self.depth;
            w.key("depth");
            w.obj();
            w.key("answer");
            match depth.answer {
                Some(a) => w.str(a),
                None => w.null(),
            }
            w.key("form");
            let mut roles = [0u8; 4];
            let n = dev.sections.len().min(4);
            for (r, s) in roles.iter_mut().zip(dev.sections.iter()) {
                *r = u8::try_from(u32::from(s.role)).unwrap_or(b'?');
            }
            w.str(core::str::from_utf8(&roles[..n]).unwrap_or(""));
            w.key("shift");
            match depth.shift {
                Some(s) => w.num(s),
                None => w.null(),
            }
            w.end_obj();
        }
        w.key("kit");
        w.str(self.drums_out.kit.get());
        w.key("melodyCell");
        match self.melody_out.cell {
            Some(c) => w.str(c),
            None => w.null(),
        }
        w.key("melodyVoice");
        w.str(self.melody_out.voice.get());
        if let Some((p, n0)) = &self.pedal {
            w.key("pedal");
            w.obj();
            w.key("n0");
            w.num(*n0);
            w.key("nb");
            w.num(p.nb);
            w.key("rhythm");
            w.str(p.rhythm);
            w.key("share");
            w.num(fixed3(p.share));
            w.key("was");
            w.str(self.bass_out.style.get());
            w.end_obj();
        }
        w.key("textureKind");
        w.str(self.texture_kind.get());
        w.end_obj();
    }

    /// `choices`' text: the choices there at the loop's `version`
    /// (a choice that joined later is no part of an older code's
    /// loop).
    pub fn write_choices<S: Sink>(&self, w: &mut Writer<S>, version: u32) {
        let mut order: List<usize, CHOICES_MAX> = List::new();
        for i in 0..self.choices.len() {
            if CHOICES.get(i).is_some_and(|c| data::there(data::CODE_CHOICES, c.id, version)) {
                order.push(i);
            }
        }
        order.sort_stable_by(|&a, &b| CHOICES[a].id < CHOICES[b].id);
        w.obj();
        for &i in order.iter() {
            w.key_any(CHOICES[i].id);
            w.str(self.choices[i].get());
        }
        w.end_obj();
    }
}

/// Choice `c`'s options other than today's that had joined by `version`,
/// in their order: an option added later moves no older
/// code's draw.
fn options_at(c: &data::Choice, version: u32) -> List<(&'static str, f64), { data::WORDS_MOST }> {
    data::joined_of(c.options.get(1..).unwrap_or(&[]), data::options_of(c.id), version)
}

impl Default for Render {
    fn default() -> Self {
        Self::new()
    }
}

/// Each layer's own cycle in steps (`cycles`).
pub fn write_cycles<S: Sink>(w: &mut Writer<S>, cx: &Cx) {
    let spec = cx.spec;
    let full = spec.bars * cx.spb;
    w.obj();
    for (key, layer) in [("bass", Layer::Bass), ("chords", Layer::Chords), ("drums", Layer::Drums), ("melody", Layer::Melody), ("texture", Layer::Texture)] {
        w.key(key);
        w.num(spec.cycles.of(layer as usize).filter(|&c| c != 0.0).unwrap_or(full));
    }
    w.end_obj();
}

/// A drum hit's text.
pub fn write_drum<S: Sink>(w: &mut Writer<S>, e: &DrumEvent) {
    w.obj();
    w.key("inst");
    w.str(e.inst.get());
    if let Some(m) = e.micro {
        w.key("micro");
        w.num(m);
    }
    if e.roll {
        w.key("roll");
        w.bool(true);
    }
    w.key("step");
    w.num(e.step);
    w.key("vel");
    w.num(e.vel);
    w.end_obj();
}

/// A bass note's text.
pub fn write_bass<S: Sink>(w: &mut Writer<S>, e: &BassEvent) {
    w.obj();
    if e.chug {
        w.key("chug");
        w.bool(true);
    }
    w.key("dur");
    w.num(e.dur);
    w.key("glide");
    w.bool(e.glide);
    w.key("midi");
    w.num(e.midi);
    w.key("step");
    w.num(e.step);
    if let Some(s) = &e.steps {
        w.key("steps");
        w.nums(s);
    }
    w.key("vel");
    w.num(e.vel);
    w.key("voice");
    w.str(e.voice.get());
    w.end_obj();
}

/// A melody note's text.
pub fn write_melody<S: Sink>(w: &mut Writer<S>, e: &melody::MelodyEvent) {
    w.obj();
    w.key("degree");
    w.num(e.degree);
    if let Some(d) = e.detune {
        w.key("detune");
        w.num(d);
    }
    w.key("dur");
    w.num(e.dur);
    if let Some(h) = e.harm {
        w.key("harm");
        w.str(h);
    }
    w.key("midi");
    w.num(e.midi);
    if let Some(o) = e.orn {
        w.key("orn");
        w.str(o);
    }
    w.key("phrase");
    w.num(e.phrase);
    if let Some(p) = e.prev {
        w.key("prev");
        w.num(p);
    }
    w.key("step");
    w.num(e.step);
    if let Some(s) = &e.steps {
        w.key("steps");
        w.nums(s);
    }
    w.key("vel");
    w.num(e.vel);
    w.key("voice");
    w.str(e.voice.get());
    w.key("vowel");
    w.str(e.vowel.get());
    w.end_obj();
}

/// A texture event's text.
pub fn write_texture<S: Sink>(w: &mut Writer<S>, e: &TextureEvent) {
    w.obj();
    if let Some(b) = e.band {
        w.key("band");
        w.num(b);
    }
    w.key("dur");
    w.num(e.dur);
    w.key("kind");
    w.str(e.kind.get());
    w.key("notes");
    w.list();
    for &n in e.notes.iter() {
        w.num(f64::from(n));
    }
    w.end_list();
    w.key("step");
    w.num(e.step);
    w.key("vel");
    w.num(e.vel);
    w.end_obj();
}

/// `+x.toFixed(3)`: `x` at three decimals, as JavaScript writes it (the
/// decimal nearest the double's exact value, the larger of two equally
/// near), read back.
#[must_use]
#[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss, clippy::cast_precision_loss, clippy::cast_possible_wrap)]
pub fn fixed3(x: f64) -> f64 {
    if !x.is_finite() || x.abs() >= 1e15 {
        return x;
    }
    let neg = x < 0.0;
    let a = x.abs();
    let bits = a.to_bits();
    let exp = ((bits >> 52) & 0x7ff) as i32;
    let frac = bits & ((1u64 << 52) - 1);
    let (m, e) = if exp == 0 { (frac, -1074) } else { (frac | (1u64 << 52), exp - 1075) };
    // a = m * 2^e. n/1000 nearest a: compare |n * 2^k - 1000 m| with k = -e.
    let n = if e >= 0 {
        (a * 1000.0) as u128
    } else {
        let k = -e;
        if k > 100 {
            0
        } else {
            let scaled = u128::from(m) * 1000;
            let guess = scaled >> k;
            let dist = |n: u128| (n << k).abs_diff(scaled);
            if dist(guess + 1) <= dist(guess) { guess + 1 } else { guess }
        }
    };
    let v = n as f64 / 1000.0;
    if neg { -v } else { v }
}

#[cfg(test)]
mod tests {
    use super::fixed3;

    #[test]
    fn to_fixed_rounds_as_javascript_does() {
        // Each checked against Node's `x.toFixed(3)`: 0.1235 is just under
        // the half as a double, 0.0005 and 0.2225 just over.
        for (x, want) in [(0.1234, 0.123), (0.1235, 0.123), (1.0005, 1.0), (0.25, 0.25), (0.0005, 0.001), (0.1625, 0.163), (0.2225, 0.223)] {
            assert_eq!(fixed3(x), want, "{x}");
        }
    }
}
